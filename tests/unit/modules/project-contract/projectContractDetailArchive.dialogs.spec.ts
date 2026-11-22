/**
 * T-0068 Slice B —— 开票/收款编辑弹窗全字段重置、LI-113 按来源路由返回、LI-117 只读详情弹窗
 * 覆盖：付款/开票编辑弹窗新增→编辑→重开全字段重置（含 id 不残留）、空串金额不变 0、
 * 按来源路由返回与项目跳转、合同登记只读详情弹窗。视图与表格见同目录
 * projectContractDetailArchive.spec.ts。全部接口经 vi.spyOn mock，不依赖真实后端（D19）。
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory, type Router } from 'vue-router'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import type { MessageHandler } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import * as contractApi from '@/api/project/contract'
import type { ConbookTakeItem, RegisterContractItem } from '@/api/project/contract'
import * as dictApi from '@/api/sys/dict'
import { projectContractRoutes } from '@/modules/project-contract/routes'
import { clearDictCache } from '@/components/dict/useDict'
import ProjectTicketDetailView from '@/modules/project-contract/views/ProjectTicketDetailView.vue'
import ProjectInvoiceDetailView from '@/modules/project-contract/views/ProjectInvoiceDetailView.vue'
import ProjectConbookView from '@/modules/project-contract/views/ProjectConbookView.vue'
import ProjectContractStandingView from '@/modules/project-contract/views/ProjectContractStandingView.vue'
import TakeEditDialog from '@/modules/project-contract/components/TakeEditDialog.vue'
import InvoiceEditDialog from '@/modules/project-contract/components/InvoiceEditDialog.vue'
import ContractRegisterEditDialog from '@/modules/project-contract/components/ContractRegisterEditDialog.vue'
import ContractRegisterViewDialog from '@/modules/project-contract/components/ContractRegisterViewDialog.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'

let router: Router

function page<T>(list: T[], total = list.length) {
  return { list, total, pageNo: 1, pageSize: 10, pages: 1 }
}

/** 弹窗标准挂载容器（铁律②：OaDialog 默认 teleport 至 document.body） */
function dialogContainer(): HTMLElement {
  const container = document.createElement('div')
  document.body.appendChild(container)
  return container
}

function dialogMountOptions() {
  return {
    global: { plugins: [ElementPlus, createPinia()] },
    attachTo: dialogContainer()
  }
}

/** 按 el-form-item 标签取弹窗体内输入/文本域（teleport 后经 document.body 定位，includes 兼容必填星号） */
function dialogField(key: string): HTMLInputElement | HTMLTextAreaElement | null {
  const item = Array.from(document.body.querySelectorAll('.el-dialog__body .el-form-item')).find(
    (el) => el.querySelector('.el-form-item__label')?.textContent?.includes(key)
  )
  const field = item?.querySelector('input, textarea')
  return field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement ? field : null
}

function dialogFieldValue(key: string): string {
  return dialogField(key)?.value ?? ''
}

async function setDialogField(key: string, value: string) {
  const field = dialogField(key)
  if (!field) throw new Error(`未找到表单域：${key}`)
  field.value = value
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await flushPromises()
}

function dialogButton(text: string): HTMLButtonElement | undefined {
  return Array.from(
    document.body.querySelectorAll<HTMLButtonElement>('.el-dialog__footer button')
  ).find((btn) => btn.textContent?.trim() === text)
}

function cleanDialogs() {
  document.body.querySelectorAll('.el-dialog, .el-overlay, .v-modal').forEach((el) => el.remove())
}

async function mountView(component: Parameters<typeof mount>[0], path: string) {
  const pinia = createPinia()
  setActivePinia(pinia)
  useAuthStore().authMenuList = [
    { menuId: 1, menuName: '合同项目台账', menuUrl: '/project/contract', state: 1 }
  ]
  router = createRouter({ history: createMemoryHistory(), routes: projectContractRoutes })
  await router.push(path)
  await router.isReady()
  const wrapper = mount(component, {
    global: { plugins: [ElementPlus, pinia, router] }
  })
  await flushPromises()
  return wrapper
}

function findButton(wrapper: ReturnType<typeof mount>, text: string) {
  return wrapper.findAll('button').find((item) => item.text().trim() === text)
}

/**
 * 等待异步路由导航完成：目标为已注册路由时 vue-router 会懒加载对应组件（冷加载为宏任务），
 * 单纯 flushPromises（微任务）不足以等待其落地，故轮询至路径稳定。
 */
async function waitForRoute(path: string) {
  for (let i = 0; i < 50; i += 1) {
    if (router.currentRoute.value.path === path) return
    await flushPromises()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

/** ElMessage 静默桩：返回合法 MessageHandler，不弹真实消息 */
const silentMessageHandler: MessageHandler = { close: () => undefined }

beforeEach(() => {
  vi.clearAllMocks()
  clearDictCache()
  vi.spyOn(ElMessage, 'success').mockReturnValue(silentMessageHandler)
  vi.spyOn(ElMessage, 'warning').mockReturnValue(silentMessageHandler)
  vi.spyOn(ElMessage, 'error').mockReturnValue(silentMessageHandler)
  vi.spyOn(dictApi, 'getSmDictValByKeyCodeApi').mockResolvedValue([
    { keyValue: '1', valueName: '普票' },
    { keyValue: '2', valueName: '专票' }
  ])
  vi.spyOn(dictApi, 'getCustomDictValByKeyCodeApi').mockResolvedValue([
    { keyValue: '1', valueName: '普票' },
    { keyValue: '2', valueName: '专票' }
  ])
})

/* ===================== 懒加载视图预热（LI-113 返回导航目标） ===================== */

describe('模块路由与懒加载视图预热', () => {
  it('返回目标（V1/V2 台账）视图模块已预热，避免返回导航冷加载跨宏任务', () => {
    expect(projectContractRoutes.map((route) => route.path)).toContain('/project/contract')
    expect(projectContractRoutes.map((route) => route.path)).toContain('/project/contractTest')
    expect(ProjectConbookView).toBeTruthy()
    expect(ProjectContractStandingView).toBeTruthy()
  })
})

/* ===================== 开票 / 收款编辑弹窗：全字段重置 + 空串金额 ===================== */

describe('付款信息编辑弹窗：新增→编辑→重开全字段重置（含 id 不残留）', () => {
  it('编辑回填后关闭，切新增重开不得残留主键/账号/金额/收款单位', async () => {
    vi.spyOn(contractApi, 'getTakeApi').mockResolvedValue({ takeId: 5, attach: [] })
    const addSpy = vi.spyOn(contractApi, 'addTakeApi').mockResolvedValue(1)
    const modSpy = vi.spyOn(contractApi, 'modTakeApi').mockResolvedValue(undefined)
    const wrapper = mount(TakeEditDialog, {
      props: { modelValue: false, row: null, conbookId: '5' },
      ...dialogMountOptions()
    })
    await wrapper.setProps({
      modelValue: true,
      row: {
        takeId: 5,
        payAccount: '旧账号',
        payPeople: '旧转款人',
        payee: '旧收款',
        payAmount: '100',
        payDate: '2024-01-01',
        remark: '旧备注'
      }
    })
    await flushPromises()
    expect(dialogFieldValue('付款账号')).toBe('旧账号')
    expect(dialogFieldValue('收款单位')).toBe('旧收款')
    expect(dialogFieldValue('备注')).toBe('旧备注')
    // 编辑态保存走修改接口（含主键）
    dialogButton('确定')?.click()
    await flushPromises()
    expect(modSpy).toHaveBeenCalledTimes(1)
    expect(addSpy).not.toHaveBeenCalled()

    // 关闭后切新增态重开：必须全量重置
    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ row: null, modelValue: true })
    await flushPromises()
    expect(dialogFieldValue('付款账号')).toBe('')
    expect(dialogFieldValue('付款金额')).toBe('')
    expect(dialogFieldValue('转款人')).toBe('')
    expect(dialogFieldValue('收款单位')).toBe('')
    expect(dialogFieldValue('备注')).toBe('')
    // 填齐必填后保存走新增接口（主键已重置，不残留）
    await setDialogField('付款账号', '新账号')
    await setDialogField('转款人', '新转款人')
    await setDialogField('收款单位', '新收款')
    dialogButton('确定')?.click()
    await flushPromises()
    expect(addSpy).toHaveBeenCalledTimes(1)
    expect(addSpy.mock.calls[0][0].takeId).toBeUndefined()
    wrapper.unmount()
    cleanDialogs()
  })

  it('空串付款金额（Jackson null -> ""）回填为空而非 0', async () => {
    vi.spyOn(contractApi, 'getTakeApi').mockResolvedValue({ takeId: 7, attach: [] })
    const wrapper = mount(TakeEditDialog, {
      props: { modelValue: false, row: null, conbookId: '5' },
      ...dialogMountOptions()
    })
    await wrapper.setProps({
      modelValue: true,
      row: {
        takeId: 7,
        payAccount: 'A',
        payPeople: 'B',
        payee: 'C',
        payAmount: '',
        payDate: '',
        remark: ''
      }
    })
    await flushPromises()
    expect(dialogFieldValue('付款金额')).toBe('')
    wrapper.unmount()
    cleanDialogs()
  })

  it('编辑弹窗在途详情响应不得写回重开后的新增表单（T-0068 缺陷 5.1 请求序号守卫）', async () => {
    let releaseDetail: (detail: ConbookTakeItem) => void = () => {}
    vi.spyOn(contractApi, 'getTakeApi').mockReturnValue(
      new Promise<ConbookTakeItem>((resolve) => {
        releaseDetail = resolve
      })
    )
    const wrapper = mount(TakeEditDialog, {
      props: { modelValue: false, row: null, conbookId: '5' },
      ...dialogMountOptions()
    })
    await wrapper.setProps({
      modelValue: true,
      row: {
        takeId: 5,
        payAccount: '旧账号',
        payPeople: '旧转款人',
        payee: '旧收款',
        payAmount: '100',
        payDate: '2024-01-01',
        remark: '旧备注'
      }
    })
    await flushPromises()
    // 关闭并切新增态重开（旧单详情请求仍在途）
    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ row: null, modelValue: true })
    // 旧单附件此时才返回：序号已过期，必须整包丢弃
    releaseDetail({ takeId: 5, attach: [{ fileId: 3, fileName: '旧附件.pdf' }] })
    await flushPromises()
    expect(wrapper.findComponent(OaAttachmentUpload).props('modelValue')).toEqual([])
    wrapper.unmount()
    cleanDialogs()
  })
})

describe('开票信息编辑弹窗：新增→编辑→重开全字段重置（含 id 不残留）', () => {
  it('编辑回填后关闭，切新增重开不得残留主键/货物/代码/单位', async () => {
    const addSpy = vi.spyOn(contractApi, 'addInvoiceApi').mockResolvedValue(1)
    const modSpy = vi.spyOn(contractApi, 'modInvoiceApi').mockResolvedValue(undefined)
    const wrapper = mount(InvoiceEditDialog, {
      props: {
        modelValue: false,
        row: null,
        conbookId: '6',
        invoiceCateOptions: [{ keyValue: '1', valueName: '专票' }]
      },
      ...dialogMountOptions()
    })
    await wrapper.setProps({
      modelValue: true,
      row: {
        invoiceId: 5,
        goodsDesc: '旧货',
        invoiceCode: 'C1',
        invoiceCate: '1',
        invoiceAmount: '100',
        invoiceDate: '2024-01-01',
        invoiceUnit: '旧单位'
      }
    })
    await flushPromises()
    expect(dialogFieldValue('货物名称')).toBe('旧货')
    expect(dialogFieldValue('开票单位')).toBe('旧单位')
    // 编辑态保存走修改接口（含主键）
    dialogButton('确定')?.click()
    await flushPromises()
    expect(modSpy).toHaveBeenCalledTimes(1)
    expect(addSpy).not.toHaveBeenCalled()

    // 关闭后切新增态重开：必须全量重置
    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ row: null, modelValue: true })
    await flushPromises()
    expect(dialogFieldValue('货物名称')).toBe('')
    expect(dialogFieldValue('发票代码')).toBe('')
    expect(dialogFieldValue('开票单位')).toBe('')
    // 填齐必填（含发票种类下拉）后保存走新增接口（主键已重置）
    await setDialogField('货物名称', '新货')
    await setDialogField('发票代码', 'C9')
    await setDialogField('开票金额', '50')
    await setDialogField('开票单位', '新单位')
    wrapper.findAllComponents({ name: 'ElSelect' })[0].vm.$emit('update:modelValue', '1')
    await flushPromises()
    dialogButton('确定')?.click()
    await flushPromises()
    expect(addSpy).toHaveBeenCalledTimes(1)
    expect(addSpy.mock.calls[0][0].invoiceId).toBeUndefined()
    wrapper.unmount()
    cleanDialogs()
  })
})

/* ===================== LI-113：按来源路由返回 + 项目跳转 ===================== */

describe('LI-113：开票/收款详情按来源路由返回与项目跳转', () => {
  beforeEach(() => {
    vi.spyOn(contractApi, 'pageTakeApi').mockResolvedValue(page([]))
    vi.spyOn(contractApi, 'pageInvoiceApi').mockResolvedValue(
      page([{ invoiceId: 1, projectName: '项目X', conbookId: 6 }])
    )
  })

  it('开票详情从 /project/contractTest 进入时返回来源页', async () => {
    const wrapper = await mountView(
      ProjectInvoiceDetailView,
      '/project/invoice?conbookId=6&from=/project/contractTest'
    )
    await findButton(wrapper, '返回')?.trigger('click')
    await waitForRoute('/project/contractTest')
    expect(router.currentRoute.value.path).toBe('/project/contractTest')
    wrapper.unmount()
  })

  it('收款详情无 from 时兜底 /project/contract', async () => {
    const wrapper = await mountView(ProjectTicketDetailView, '/project/ticket?conbookId=5')
    await findButton(wrapper, '返回')?.trigger('click')
    await waitForRoute('/project/contract')
    expect(router.currentRoute.value.path).toBe('/project/contract')
    wrapper.unmount()
  })

  it('开票详情项目名称跳转仅取路由 query.projectId（不再读 row.projectId）', async () => {
    const wrapper = await mountView(
      ProjectInvoiceDetailView,
      '/project/invoice?conbookId=6&projectId=9'
    )
    const link = wrapper.find('.link-text')
    expect(link.exists()).toBe(true)
    await link.trigger('click')
    await waitForRoute('/project/detail')
    expect(router.currentRoute.value.path).toBe('/project/detail')
    expect(router.currentRoute.value.query.projectId).toBe('9')
    wrapper.unmount()
  })
})

/* ===================== T-0068 缺陷 5.2：登记弹窗打开即同步清空 ===================== */

describe('T-0068 缺陷 5.2：合同登记弹窗打开即同步清空上一单合同', () => {
  it('重开后新请求未返回前不残留上一单已上传合同', async () => {
    // 延迟解析：确保「打开瞬间」的同步清空可被确定性地观测
    const releasers: Array<(list: RegisterContractItem[]) => void> = []
    vi.spyOn(contractApi, 'getRegisterContractApi').mockImplementation(
      () =>
        new Promise<RegisterContractItem[]>((resolve) => {
          releasers.push(resolve)
        })
    )
    const wrapper = mount(ContractRegisterEditDialog, {
      props: { modelValue: false, projectId: '1', projectName: '项目甲' },
      ...dialogMountOptions()
    })
    await wrapper.setProps({ modelValue: true, projectId: '1' })
    await flushPromises()
    releasers[0]([{ contractId: 1, type: 0, contractName: '甲合同', fileInfos: [] }])
    await flushPromises()
    expect(document.body.textContent).toContain('甲合同')

    // 关闭后换项目重开：新请求尚未返回即已同步清空（严禁展示上一单合同）
    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ projectId: '2', modelValue: true })
    expect(document.body.textContent).not.toContain('甲合同')

    releasers[1]([{ contractId: 2, type: 1, contractName: '乙合同', fileInfos: [] }])
    await flushPromises()
    expect(document.body.textContent).toContain('乙合同')
    wrapper.unmount()
    cleanDialogs()
  })
})

/* ===================== LI-117：合同登记只读详情弹窗 ===================== */

describe('LI-117：合同登记只读详情弹窗', () => {
  it('按类型分组只读展示合同与附件，无编辑/删除/确定控件', async () => {
    const wrapper = mount(ContractRegisterViewDialog, {
      props: {
        modelValue: true,
        projectName: '项目甲',
        contracts: [
          {
            contractId: 1,
            type: 0,
            contractName: '分包合同',
            fileInfos: [{ fileId: 10, fileName: '扫描件.pdf' }]
          },
          { contractId: 2, type: 1, contractName: '材料合同', fileInfos: [] }
        ]
      },
      ...dialogMountOptions()
    })
    await flushPromises()
    expect(document.body.textContent).toContain('查看项目合同')
    expect(document.body.textContent).toContain('项目甲')
    expect(document.body.textContent).toContain('分包类合同')
    expect(document.body.textContent).toContain('【分包合同】')
    expect(document.body.textContent).toContain('扫描件.pdf')
    // 只读：无确定按钮、无删除/添加控件
    expect(document.body.querySelector('.el-dialog__footer .confirm-btn')).toBeNull()
    expect(document.body.textContent).not.toContain('删除')
    expect(document.body.textContent).not.toContain('添加合同')
    wrapper.unmount()
    cleanDialogs()
  })
})
