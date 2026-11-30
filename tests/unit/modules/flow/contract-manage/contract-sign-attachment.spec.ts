import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, nextTick, ref } from 'vue'
import type { SealSettingItem, SignFlowDetail } from '@/api/signature'
import type { UploadedFileItem } from '@/api/file'
import type { ContractSignAttachItem } from '@/modules/flow/contract-manage/types'
import { ContractFlowSessionGuard } from '@/modules/flow/contract-manage/components/shared'
import ContractSignAttachmentSection from '@/modules/flow/contract-manage/components/shared/ContractSignAttachmentSection.vue'
import { useContractSignAttachment } from '@/modules/flow/contract-manage/components/shared/useContractSignAttachment'

const {
  uploadAttachmentMock,
  getSignFlowByFileIdMock,
  getSignFlowByWfInstIdMock,
  openPreviewMock,
  openExternalUrlMock,
  elMessageErrorMock,
  elMessageWarningMock,
  elMessageSuccessMock
} = vi.hoisted(() => ({
  uploadAttachmentMock: vi.fn(),
  getSignFlowByFileIdMock: vi.fn(),
  getSignFlowByWfInstIdMock: vi.fn(),
  openPreviewMock: vi.fn(),
  openExternalUrlMock: vi.fn(),
  elMessageErrorMock: vi.fn(),
  elMessageWarningMock: vi.fn(),
  elMessageSuccessMock: vi.fn()
}))

vi.mock('@/api/file', () => ({
  uploadAttachmentApi: uploadAttachmentMock
}))

vi.mock('@/api/flow/contract-manage', () => ({
  getContractSignFlowDetailByFileIdApi: getSignFlowByFileIdMock,
  getContractSignFlowDetailByWfInstIdApi: getSignFlowByWfInstIdMock
}))

vi.mock('@/core/platform/file', () => ({
  openProtectedFilePreview: openPreviewMock
}))

vi.mock('@/core/platform/navigation', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/core/platform/navigation')>()
  return {
    ...actual,
    openExternalUrl: openExternalUrlMock
  }
})

vi.mock('element-plus', async (importOriginal) => {
  const actual = await importOriginal<typeof import('element-plus')>()
  return {
    ...actual,
    ElMessage: {
      error: elMessageErrorMock,
      warning: elMessageWarningMock,
      success: elMessageSuccessMock
    }
  }
})

function createDeferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

const SealDialogStub = {
  name: 'ContractSealSelectDialog',
  props: ['modelValue'],
  emits: ['update:modelValue', 'confirm', 'cancel'],
  template: '<div class="seal-dialog-stub" :data-visible="String(modelValue)" />'
}

const SignFlowDetailDialogStub = {
  name: 'ContractSignFlowDetailDialog',
  props: ['modelValue', 'detail', 'loading'],
  emits: ['update:modelValue', 'preview', 'download', 'open-flow'],
  template:
    '<div class="sign-detail-dialog-stub" :data-visible="String(modelValue)" :data-loading="String(loading)" :data-title="detail?.signFlowTitle ?? \'\'" />'
}

const ElButtonStub = {
  emits: ['click'],
  template: '<button type="button" @click="$emit(\'click\', $event)"><slot /></button>'
}

function createAttach(fileId: number, fileName: string): ContractSignAttachItem {
  return {
    fileId,
    fileName,
    disableSignStatus: false,
    corporateSeal: false,
    sealList: []
  }
}

describe('useContractSignAttachment & ContractSignAttachmentSection 切单竞态防御', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    openExternalUrlMock.mockResolvedValue(true)
  })

  it('切单期间延迟上传成功或失败均静默丢弃，不污染新单附件也不干扰新单上传态', async () => {
    const oldUpload = createDeferred<UploadedFileItem[]>()
    const oldFailedUpload = createDeferred<UploadedFileItem[]>()
    const newUpload = createDeferred<UploadedFileItem[]>()
    uploadAttachmentMock
      .mockReturnValueOnce(oldUpload.promise)
      .mockReturnValueOnce(newUpload.promise)
      .mockReturnValueOnce(oldFailedUpload.promise)

    const sessionKey = ref<number | string>('order-A')
    const wfInstId = ref<number | string | null>(1001)
    const list = ref<ContractSignAttachItem[]>([createAttach(1, '旧单原附件.pdf')])
    const emitList = vi.fn((next: ContractSignAttachItem[]) => {
      list.value = next
    })

    const api = useContractSignAttachment(() => list.value, emitList, {
      getSessionKey: () => sessionKey.value,
      getWfInstId: () => wfInstId.value
    })

    // 旧单发起上传
    const oldTask = api.uploadFilesToAttachList([new File(['old'], '旧单上传.pdf')])
    expect(api.uploading.value).toBe(true)

    // 切到新单（sessionKey 与 wfInstId 均切换）
    sessionKey.value = 'order-B'
    wfInstId.value = 2002
    list.value = [createAttach(2, '新单原附件.pdf')]
    expect(api.uploading.value).toBe(false)

    // 新单发起新的上传
    const newTask = api.uploadFilesToAttachList([new File(['new'], '新单上传.pdf')])
    expect(api.uploading.value).toBe(true)

    // 旧单延迟成功返回：严禁写入新单附件、严禁提前清除新单 uploading
    oldUpload.resolve([{ fileId: 901, fileName: '旧单串单附件.pdf', filePath: '/old/901.pdf' }])
    await oldTask
    expect(emitList).not.toHaveBeenCalled()
    expect(list.value.map((i) => i.fileId)).toEqual([2])
    expect(api.uploading.value).toBe(true)

    // 新单上传完成：正常追加并释放 uploading
    newUpload.resolve([{ fileId: 902, fileName: '新单合法附件.pdf', filePath: '/new/902.pdf' }])
    await newTask
    expect(emitList).toHaveBeenCalledTimes(1)
    expect(list.value.map((i) => i.fileId)).toEqual([2, 902])
    expect(api.uploading.value).toBe(false)

    // 再测旧单延迟失败返回：切单后严禁弹错误提示
    const failTask = api.uploadFilesToAttachList([new File(['err'], '将被切单作废.pdf')])
    api.resetSession()
    oldFailedUpload.reject(new Error('network timeout'))
    await failTask
    expect(elMessageErrorMock).not.toHaveBeenCalled()
    expect(api.uploading.value).toBe(false)
  })

  it('切单期间延迟签章流详情响应（按文件/按单据，含失败分支）静默丢弃，不重开弹窗不覆盖新详情', async () => {
    const oldFlowDetail = createDeferred<SignFlowDetail>()
    const newFileDetail = createDeferred<SignFlowDetail>()
    const oldFileFailed = createDeferred<SignFlowDetail>()

    getSignFlowByWfInstIdMock.mockReturnValueOnce(oldFlowDetail.promise)
    getSignFlowByFileIdMock
      .mockReturnValueOnce(oldFileFailed.promise)
      .mockReturnValueOnce(newFileDetail.promise)

    const sessionKey = ref(1)
    const wfInstId = ref<number | string | null>(101)
    const list = ref<ContractSignAttachItem[]>([])
    const api = useContractSignAttachment(
      () => list.value,
      (next) => {
        list.value = next
      },
      {
        getSessionKey: () => sessionKey.value,
        getWfInstId: () => wfInstId.value
      }
    )

    // 旧单打开单据级签章详情
    const oldReq = api.openFlowSignDetail(101)
    expect(api.signFlowDialogVisible.value).toBe(true)
    expect(api.signFlowLoading.value).toBe(true)

    // 切单（sessionKey 与 wfInstId 切换）：立即关闭详情弹窗并清空 loading 与 detail
    sessionKey.value = 2
    wfInstId.value = 202
    expect(api.signFlowDialogVisible.value).toBe(false)
    expect(api.signFlowLoading.value).toBe(false)
    expect(api.signFlowDetail.value).toBeNull()

    // 旧单详情延迟返回：静默丢弃，不重开弹窗、不写入旧详情
    oldFlowDetail.resolve({ signFlowTitle: '旧单签章详情', wfInstId: 101 })
    await oldReq
    expect(api.signFlowDialogVisible.value).toBe(false)
    expect(api.signFlowDetail.value).toBeNull()

    // 新单查询文件签章详情期间再切单并让前次请求报错：不弹错误提示且不干扰新单 loading
    const failReq = api.openFileSignDetail(301)
    sessionKey.value = 3
    const nextReq = api.openFileSignDetail(302)
    expect(api.signFlowDialogVisible.value).toBe(true)
    expect(api.signFlowLoading.value).toBe(true)

    oldFileFailed.reject(new Error('old detail error'))
    await failReq
    expect(elMessageErrorMock).not.toHaveBeenCalled()
    expect(api.signFlowDialogVisible.value).toBe(true)
    expect(api.signFlowLoading.value).toBe(true)

    newFileDetail.resolve({ signFlowTitle: '新单附件签章详情', wfInstId: 202 })
    await nextReq
    expect(api.signFlowLoading.value).toBe(false)
    expect(api.signFlowDetail.value?.signFlowTitle).toBe('新单附件签章详情')
  })

  it('切单立即关闭选章与详情弹窗，旧单选章确认回调失效严禁错改新单，同会话选章正常工作', async () => {
    const staleFlowDetail = createDeferred<SignFlowDetail>()
    getSignFlowByWfInstIdMock.mockReturnValueOnce(staleFlowDetail.promise)

    const orderAAttachs = [createAttach(11, 'A合同.pdf')]
    const orderBAttachs = [createAttach(22, 'B合同.pdf')]

    const wrapper = mount(ContractSignAttachmentSection, {
      props: {
        modelValue: orderAAttachs,
        isFormEdit: true,
        settingEnableStatus: true,
        canShowSignFlow: true,
        canShowFlowSignDetail: true,
        wfInstId: 11,
        sessionKey: 'session-A'
      },
      global: {
        stubs: {
          ContractSealSelectDialog: SealDialogStub,
          ContractSignFlowDetailDialog: SignFlowDetailDialogStub,
          ElButton: ElButtonStub,
          ElIcon: true
        }
      }
    })

    // 在旧单打开“选择我方用印”弹窗与“查看单据签章进度”弹窗
    const pickSealBtn = wrapper.findAll('button').find((b) => b.text().includes('选择我方用印'))
    expect(pickSealBtn).toBeDefined()
    await pickSealBtn?.trigger('click')
    await nextTick()
    expect(wrapper.find('.seal-dialog-stub').attributes('data-visible')).toBe('true')

    const detailBtn = wrapper.findAll('button').find((b) => b.text().includes('查看单据签章进度'))
    expect(detailBtn).toBeDefined()
    await detailBtn?.trigger('click')
    await nextTick()
    expect(wrapper.find('.sign-detail-dialog-stub').attributes('data-visible')).toBe('true')

    // 切到新单 B：两弹窗立即关闭
    await wrapper.setProps({
      modelValue: orderBAttachs,
      wfInstId: 22,
      sessionKey: 'session-B'
    })
    await nextTick()
    expect(wrapper.find('.seal-dialog-stub').attributes('data-visible')).toBe('false')
    expect(wrapper.find('.sign-detail-dialog-stub').attributes('data-visible')).toBe('false')

    // 模拟旧单残留的选章 confirm 回调在切单后触发：严禁 emit 修改新单附件
    const oldSeal: SealSettingItem = { seqId: 77, sealName: '旧单误选印章' }
    wrapper.findComponent(SealDialogStub).vm.$emit('confirm', [oldSeal])
    await nextTick()
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()

    // 旧单签章详情延迟返回也不影响新单
    staleFlowDetail.resolve({ signFlowTitle: '旧单延迟详情' })
    await Promise.resolve()
    await nextTick()
    expect(wrapper.find('.sign-detail-dialog-stub').attributes('data-visible')).toBe('false')
    expect(wrapper.find('.sign-detail-dialog-stub').attributes('data-title')).toBe('')

    // 在新单 B 正常重新打开选章并确认：正确写入 B 合同附件
    const pickSealBtnB = wrapper.findAll('button').find((b) => b.text().includes('选择我方用印'))
    await pickSealBtnB?.trigger('click')
    await nextTick()
    const newSeal: SealSettingItem = { seqId: 88, sealName: '新单合法印章' }
    wrapper.findComponent(SealDialogStub).vm.$emit('confirm', [newSeal])
    await nextTick()

    const emitted = wrapper.emitted('update:modelValue')
    expect(emitted).toHaveLength(1)
    const updatedB = emitted?.[0]?.[0] as ContractSignAttachItem[]
    expect(updatedB[0].fileId).toBe(22)
    expect(updatedB[0].sealList).toEqual([
      expect.objectContaining({ seqId: 88, sealName: '新单合法印章' })
    ])

    // 暴露的 resetSession() 可被父视图手动调用并立即清空打开中的弹窗
    await pickSealBtnB?.trigger('click')
    await nextTick()
    expect(wrapper.find('.seal-dialog-stub').attributes('data-visible')).toBe('true')
    wrapper.vm.resetSession()
    await nextTick()
    expect(wrapper.find('.seal-dialog-stub').attributes('data-visible')).toBe('false')
    wrapper.findComponent(SealDialogStub).vm.$emit('confirm', [newSeal])
    await nextTick()
    expect(wrapper.emitted('update:modelValue')).toHaveLength(1)
  })

  it('带 sessionKey：同单首次保存回填 wfInstId 延续在途上传，随后 sessionKey 递增切单作废上传、详情与选章', async () => {
    const draftUpload = createDeferred<UploadedFileItem[]>()
    const staleUpload = createDeferred<UploadedFileItem[]>()
    const staleDetail = createDeferred<SignFlowDetail>()
    uploadAttachmentMock
      .mockReturnValueOnce(draftUpload.promise)
      .mockReturnValueOnce(staleUpload.promise)
    getSignFlowByWfInstIdMock.mockReturnValueOnce(staleDetail.promise)

    const sessionKey = ref(1)
    const wfInstId = ref<number | string>('')
    const list = ref<ContractSignAttachItem[]>([])
    const emitList = vi.fn((next: ContractSignAttachItem[]) => {
      list.value = next
    })
    const api = useContractSignAttachment(() => list.value, emitList, {
      getSessionKey: () => sessionKey.value,
      getWfInstId: () => wfInstId.value
    })

    // 上传先发起，随后同单首次保存草稿回填 wfInstId（sessionKey 不变）
    const firstTask = api.uploadFilesToAttachList([new File(['draft'], '草稿附件.pdf')])
    expect(api.uploading.value).toBe(true)
    wfInstId.value = '9901'
    expect(api.uploading.value).toBe(true)

    // 上传随后返回：附件成功保留在列表中
    draftUpload.resolve([{ fileId: 991, fileName: '草稿附件.pdf', filePath: '/draft/991.pdf' }])
    await firstTask
    expect(list.value.map((i) => i.fileId)).toEqual([991])
    expect(api.uploading.value).toBe(false)

    // 同单同时存在在途上传、签章详情请求与打开中的选章弹窗
    const staleUploadTask = api.uploadFilesToAttachList([new File(['stale'], '切单作废.pdf')])
    const staleDetailTask = api.openFlowSignDetail('9901')
    api.openSealDialog(0)
    expect(api.uploading.value).toBe(true)
    expect(api.signFlowDialogVisible.value).toBe(true)
    expect(api.sealDialogVisible.value).toBe(true)

    // sessionKey 递增切单：立即重置并作废上述全部状态
    sessionKey.value = 2
    wfInstId.value = '9902'
    list.value = [createAttach(200, '新单附件.pdf')]
    expect(api.uploading.value).toBe(false)
    expect(api.signFlowDialogVisible.value).toBe(false)
    expect(api.sealDialogVisible.value).toBe(false)

    staleUpload.resolve([{ fileId: 992, fileName: '旧单迟到附件.pdf', filePath: '/old/992.pdf' }])
    staleDetail.resolve({ signFlowTitle: '旧单迟到详情', wfInstId: 9901 })
    api.handleSealConfirmed([{ seqId: 66, sealName: '旧单迟到印章' }])
    await Promise.all([staleUploadTask, staleDetailTask])

    expect(list.value).toEqual([createAttach(200, '新单附件.pdf')])
    expect(api.signFlowDialogVisible.value).toBe(false)
    expect(api.signFlowDetail.value).toBeNull()
  })

  it('不带 sessionKey 兜底：首次分配 wfInstId 延续上传，跨单变更或清空 wfInstId 立即作废旧上传', async () => {
    const firstUpload = createDeferred<UploadedFileItem[]>()
    const crossOrderUpload = createDeferred<UploadedFileItem[]>()
    const clearOrderUpload = createDeferred<UploadedFileItem[]>()
    uploadAttachmentMock
      .mockReturnValueOnce(firstUpload.promise)
      .mockReturnValueOnce(crossOrderUpload.promise)
      .mockReturnValueOnce(clearOrderUpload.promise)

    const wfInstId = ref<number | string | null>('')
    const list = ref<ContractSignAttachItem[]>([])
    const api = useContractSignAttachment(
      () => list.value,
      (next) => {
        list.value = next
      },
      { getWfInstId: () => wfInstId.value }
    )

    // '' -> '9901' 首次分配 wfInstId：延续当前在途上传
    const firstTask = api.uploadFilesToAttachList([new File(['a'], '首存上传.pdf')])
    wfInstId.value = '9901'
    expect(api.uploading.value).toBe(true)
    firstUpload.resolve([{ fileId: 501, fileName: '首存上传.pdf', filePath: '/501.pdf' }])
    await firstTask
    expect(list.value.map((i) => i.fileId)).toEqual([501])
    expect(api.uploading.value).toBe(false)

    // '9901' -> '9902' 跨单变更：立即作废旧上传
    const crossTask = api.uploadFilesToAttachList([new File(['b'], '跨单作废.pdf')])
    wfInstId.value = '9902'
    expect(api.uploading.value).toBe(false)
    crossOrderUpload.resolve([{ fileId: 502, fileName: '跨单作废.pdf', filePath: '/502.pdf' }])
    await crossTask
    expect(list.value.map((i) => i.fileId)).toEqual([501])

    // '9902' -> '' 切回新建态：同样立即作废旧上传
    const clearTask = api.uploadFilesToAttachList([new File(['c'], '回新建作废.pdf')])
    wfInstId.value = ''
    expect(api.uploading.value).toBe(false)
    clearOrderUpload.resolve([{ fileId: 503, fileName: '回新建作废.pdf', filePath: '/503.pdf' }])
    await clearTask
    expect(list.value.map((i) => i.fileId)).toEqual([501])
  })
})

describe('ContractFlowSessionGuard 会话隔离守卫', () => {
  it('挂载固化 boundSession，配合 :key 切单重建后新旧实例 boundSession 相互隔离', async () => {
    const directWrapper = mount(ContractFlowSessionGuard, {
      props: { sessionKey: 10 },
      slots: {
        default: (slotProps: { boundSession: number }) => String(slotProps.boundSession)
      }
    })
    expect(directWrapper.text()).toBe('10')
    await directWrapper.setProps({ sessionKey: 20 })
    expect(directWrapper.text()).toBe('10')
    directWrapper.unmount()

    const formSessionKey = ref(1)
    const lateCallbacks = new Map<number, () => void>()
    const acceptedSessions: number[] = []
    const discardedSessions: number[] = []

    const Host = defineComponent({
      components: { ContractFlowSessionGuard },
      setup() {
        const registerLateConfirm = (boundSession: number) => {
          lateCallbacks.set(boundSession, () => {
            if (boundSession === formSessionKey.value) {
              acceptedSessions.push(boundSession)
            } else {
              discardedSessions.push(boundSession)
            }
          })
        }
        return { formSessionKey, registerLateConfirm }
      },
      template: `
        <ContractFlowSessionGuard
          :key="formSessionKey"
          :session-key="formSessionKey"
          v-slot="{ boundSession }"
        >
          <button
            type="button"
            class="guard-slot-btn"
            :data-bound-session="String(boundSession)"
            @click="registerLateConfirm(boundSession)"
          />
        </ContractFlowSessionGuard>
      `
    })

    const wrapper = mount(Host)
    const btn1 = wrapper.find('.guard-slot-btn')
    expect(btn1.attributes('data-bound-session')).toBe('1')
    await btn1.trigger('click')

    formSessionKey.value = 2
    await nextTick()
    const btn2 = wrapper.find('.guard-slot-btn')
    expect(btn2.attributes('data-bound-session')).toBe('2')
    await btn2.trigger('click')

    // 模拟旧实例卸载后滞留异步回调与新实例正常回调
    lateCallbacks.get(1)?.()
    lateCallbacks.get(2)?.()
    expect(discardedSessions).toEqual([1])
    expect(acceptedSessions).toEqual([2])
    wrapper.unmount()
  })
})
