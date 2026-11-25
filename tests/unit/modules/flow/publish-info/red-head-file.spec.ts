import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { reactive } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import RedHeadFileFlowView from '@/modules/flow/publish-info/views/RedHeadFileFlowView.vue'
import RedHeadFileForm from '@/modules/flow/publish-info/components/RedHeadFileForm.vue'
import RedHeadFileOrgModal from '@/modules/flow/publish-info/components/RedHeadFileOrgModal.vue'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import type { OrgTreeNode } from '@/api/sys/org'
import { createEmptyPageInfoMock, createMockPageResult } from '../../../../helpers'
import {
  resetPlatformAdaptersForTest,
  setupPlatformTestSpies
} from '../../../../helpers/platformStubs'
import * as publishInfoApi from '@/api/flow/publish-info'
import * as infoApi from '@/api/info'
import * as orgApi from '@/api/sys/org'
import * as dictApi from '@/api/sys/dict'
import * as staffApi from '@/api/staff'
import * as instApi from '@/api/flow/inst'
import { BOSS_USER_ID } from '@/modules/flow/publish-info/types'

const routeQuery = reactive<Record<string, string>>({})
const routerBackMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: routerBackMock, push: vi.fn(), replace: vi.fn() })
}))

/** 组织机构树 mock（root 为企业级 orgType=1，子节点为部门 orgType=3） */
const ORG_TREE: OrgTreeNode[] = [
  {
    orgId: 'root',
    orgType: 1,
    fullName: '总公司',
    children: [
      { orgId: '1', orgType: 3, fullName: '部门A', children: [] },
      { orgId: '2', orgType: 3, fullName: '部门B', children: [] }
    ]
  }
]

/** 取内层 RedHeadFileForm 组件实例（薄包装视图本身不含表单内部状态） */
function asVm(wrapper: ReturnType<typeof mount>) {
  return wrapper.findComponent(RedHeadFileForm).vm
}

describe('红头文件流程视图 (RedHeadFileFlowView.vue)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]

    vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue(ORG_TREE)
    vi.spyOn(dictApi, 'getSmDictValByKeyCodeApi').mockResolvedValue([])
    vi.spyOn(infoApi, 'getInfoModApi').mockResolvedValue({
      attachs: [{ fileId: 't1', fileName: '红头模板.docx' }],
      infoDetail: '<p>红头文件发布规范正文</p>'
    })
    vi.spyOn(infoApi, 'pageOfficialWordApi').mockResolvedValue({
      pageInfo: createMockPageResult([
        { seqId: 100, word: '红代字A' },
        { seqId: 200, word: '红代字B' }
      ])
    })
    vi.spyOn(publishInfoApi, 'getPublishInfoApi').mockResolvedValue({})
    vi.spyOn(publishInfoApi, 'submitPublishInfoApi').mockResolvedValue(10)
    vi.spyOn(publishInfoApi, 'generateFullWordApi').mockResolvedValue(null)
    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue(createEmptyPageInfoMock())
    vi.spyOn(instApi, 'finishTaskApi').mockResolvedValue('')
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
    vi.spyOn(instApi, 'cancelProcessApi').mockResolvedValue('')
    vi.spyOn(instApi, 'recallProcessApi').mockResolvedValue('')
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue(createEmptyPageInfoMock())
    vi.spyOn(instApi, 'getRefundableActApi').mockResolvedValue([])
  })

  it('新建态：渲染表单各区域、机关代字下拉、发文字号提示、模板文件与只读规范正文（覆盖 ①②③）', async () => {
    const authStore = useAuthStore()
    const user: UserInfo = {
      userId: 101,
      userName: '张三',
      loginCode: 'zhangsan',
      orgId: 10,
      orgName: '技术部',
      staffId: 1001,
      userType: 3
    }
    authStore.userInfo = user

    const wrapper = mount(RedHeadFileFlowView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 标题与新建态徽标
    expect(wrapper.find('.status-badge').text()).toBe('填写中')
    expect(wrapper.text()).toContain('红头文件')

    // 字段区域（旧 :68-84,115-131,163-187）
    expect(wrapper.text()).toContain('流程标题')
    expect(wrapper.text()).toContain('文件标题')
    expect(wrapper.text()).toContain('选择机关代字')
    expect(wrapper.text()).toContain('发文字号')
    expect(wrapper.text()).toContain('暂无发文字号（董事长审批通过后生成）')
    expect(wrapper.text()).toContain('模板文件')
    expect(wrapper.text()).toContain('红头模板.docx')

    // 只读规范正文：纯 HTML + oa-rich-text-readonly（落实 LI-034，②③）
    const specBody = wrapper.find('.oa-rich-text-readonly')
    expect(specBody.exists()).toBe(true)
    expect(specBody.html()).toContain('红头文件发布规范正文')

    // getWord 映射 pageOfficialWordApi → wordList {text, value}（②）
    const vm = asVm(wrapper)
    expect(vm.wordList).toEqual([
      { text: '红代字A', value: 100 },
      { text: '红代字B', value: 200 }
    ])

    // getMod 模板加载 templateFiles/infoDetail（③）
    expect(vm.templateFiles).toEqual([{ fileId: 't1', fileName: '红头模板.docx' }])

    // 动作栏：有提交申请（isFormEdit）、无保存（showSave 恒 false）
    const actionText = wrapper.find('.form-actions').text()
    expect(actionText).toContain('提交申请')
    expect(actionText).not.toContain('保存')
  })

  it('编辑回填：getPublishInfoApi 回填 word/wordId/fullWord/showSelOrgs/receives（⑧）', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: 999,
      userName: '王五',
      loginCode: 'wangwu',
      userType: 3
    } as UserInfo

    routeQuery.wfInstId = '10'

    vi.spyOn(publishInfoApi, 'getPublishInfoApi').mockResolvedValue({
      info: {
        infoId: '5',
        wfInstId: '10',
        infoTitle: '关于制度修订的红头文件',
        issueMan: '999',
        issueManName: '王五',
        word: '红代字A',
        wordId: 100,
        fullWord: '红发〔2026〕1号',
        promPlatform: ''
      },
      wfBaseMsg: { wfInstId: '10', wfId: '1', importance: '1' },
      orgs: [
        { orgId: '1', orgName: '部门A' },
        { orgId: '2', orgName: '部门B' }
      ],
      receives: [{ userId: '888', staffId: '777', staffName: '赵六' }],
      fileInfos: [{ fileId: 'f1', fileName: '附件.pdf' }]
    })

    const wrapper = mount(RedHeadFileFlowView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const vm = asVm(wrapper)
    expect(vm.form.word).toBe('红代字A')
    expect(vm.form.wordId).toBe(100)
    expect(vm.form.fullWord).toBe('红发〔2026〕1号')
    expect(vm.form.showSelOrgs).toBe('【部门A】【部门B】')
    expect(vm.form.receives).toEqual([{ userId: '888', staffId: '777', staffName: '赵六' }])
    expect(vm.form.applyMan).toBe('999')
    expect(vm.form.applyManName).toBe('王五')

    // 只读态展示机关代字文本与发文字号
    expect(wrapper.text()).toContain('红代字A')
    expect(wrapper.text()).toContain('红发〔2026〕1号')
  })

  it('提交：buildPayload 含 wordId/fullWord 与 defWfTitle 且调起 submitPublishInfoApi（④⑨）', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: 101,
      userName: '张三',
      loginCode: 'zhangsan',
      userType: 3
    } as UserInfo

    const wrapper = mount(RedHeadFileFlowView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const vm = asVm(wrapper)
    vm.form.infoTitle = '关于制度修订的红头文件'
    vm.form.wordId = 100
    vm.form.fullWord = '红发〔2026〕1号'
    await flushPromises()

    const submitBtn = wrapper.find('button.btn-submit')
    expect(submitBtn.exists()).toBe(true)
    await submitBtn.trigger('click')
    await flushPromises()

    expect(publishInfoApi.submitPublishInfoApi).toHaveBeenCalled()
    const payload = vi.mocked(publishInfoApi.submitPublishInfoApi).mock.calls[0][0]
    expect(payload.info?.wordId).toBe(100)
    expect(payload.info?.fullWord).toBe('红发〔2026〕1号')
    // defWfTitle = 申请人_标题_红头文件（旧 :553-561）
    expect(payload.wfBaseMsg?.wfTitle).toBe('张三_关于制度修订的红头文件_红头文件')
    // 不发送 orgs（旧 :955 已注释）
    expect((payload as Record<string, unknown>).orgs).toBeUndefined()
    // receives 仅 {userId, staffId}
    if (payload.receives && payload.receives.length > 0) {
      expect(Object.keys(payload.receives[0]).sort()).toEqual(['staffId', 'userId'])
    }
  })

  it('文件标题空校验：拦截提交并提示“信息标题不能为空”（⑦）', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: 101,
      userName: '张三',
      loginCode: 'zhangsan',
      userType: 3
    } as UserInfo

    const wrapper = mount(RedHeadFileFlowView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const warningSpy = vi.spyOn(ElMessage, 'warning')
    const submitBtn = wrapper.find('button.btn-submit')
    await submitBtn.trigger('click')
    await flushPromises()

    expect(warningSpy).toHaveBeenCalledWith('信息标题不能为空')
    expect(publishInfoApi.submitPublishInfoApi).not.toHaveBeenCalled()
  })

  it('董事长(isBoos)审批确认后生成发文字号 generateFullWordApi（⑤）', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: BOSS_USER_ID,
      userName: '董事长',
      loginCode: 'boss',
      userType: 3
    } as UserInfo

    routeQuery.wfInstId = '10'
    routeQuery.procInstId = '50'
    routeQuery.tacheCode = 'bossCheck'
    routeQuery.userId = String(BOSS_USER_ID)
    routeQuery.taskId = '99'

    vi.spyOn(publishInfoApi, 'getPublishInfoApi').mockResolvedValue({
      info: {
        infoId: '5',
        wfInstId: '10',
        infoTitle: '红头文件',
        issueMan: '888',
        issueManName: '王五'
      },
      wfBaseMsg: { wfInstId: '10', wfId: '1', importance: '1' },
      orgs: [],
      receives: [],
      fileInfos: []
    })

    const wrapper = mount(RedHeadFileFlowView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 办理态徽标
    expect(wrapper.find('.status-badge').text()).toBe('待办理')

    const vm = asVm(wrapper)
    vm.opinion = '同意发布'
    await flushPromises()

    const finishBtn = wrapper.find('button.btn-finish-proc')
    expect(finishBtn.exists()).toBe(true)
    await finishBtn.trigger('click')
    await flushPromises()

    expect(publishInfoApi.generateFullWordApi).toHaveBeenCalledWith('5')
    expect(instApi.finishTaskApi).toHaveBeenCalled()
  })

  it('申请人重办(isReOperation)分支：submit + finishTask 双调用（⑥）', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: 999,
      userName: '王五',
      loginCode: 'wangwu',
      userType: 3
    } as UserInfo

    routeQuery.wfInstId = '10'
    routeQuery.procInstId = '50'
    routeQuery.tacheCode = 'reOperation'
    routeQuery.userId = '999'
    routeQuery.taskId = '99'

    vi.spyOn(publishInfoApi, 'getPublishInfoApi').mockResolvedValue({
      info: {
        infoId: '5',
        wfInstId: '10',
        infoTitle: '红头文件',
        issueMan: '999',
        issueManName: '王五'
      },
      wfBaseMsg: { wfInstId: '10', wfId: '1', importance: '1' },
      orgs: [],
      receives: [],
      fileInfos: []
    })

    const wrapper = mount(RedHeadFileFlowView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const finishBtn = wrapper.find('button.btn-finish-proc')
    expect(finishBtn.exists()).toBe(true)
    // isReOperation 分支不校验意见，直接提交 + 调度
    await finishBtn.trigger('click')
    await flushPromises()

    expect(publishInfoApi.submitPublishInfoApi).toHaveBeenCalled()
    expect(instApi.finishTaskApi).toHaveBeenCalled()
  })

  it('只读 v-html 接入 sanitizeHtml 消除 XSS、跨单切换 route.query.wfInstId 重置残留字段、部门弹窗去重', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: 101,
      userName: '张三',
      loginCode: 'zhangsan',
      userType: 3
    } as UserInfo

    vi.spyOn(infoApi, 'getInfoModApi').mockResolvedValue({
      attachs: [{ fileId: 't1', fileName: '红头模板.docx' }],
      infoDetail:
        '<p class="ql-align-center">红头规范正文</p><script>window.__xss=1</script><img src="x" onerror="window.__xss=2" />'
    })

    routeQuery.wfInstId = '10'
    routeQuery.isH = '1'
    vi.spyOn(publishInfoApi, 'getPublishInfoApi').mockResolvedValue({
      info: {
        infoId: '5',
        wfInstId: '10',
        infoTitle: '第一张红头文件',
        issueMan: '101',
        issueManName: '张三',
        word: '红代字A',
        wordId: 100,
        fullWord: '红发〔2026〕1号',
        promPlatform: ''
      },
      wfBaseMsg: { wfInstId: '10', wfId: '1', importance: '1' },
      orgs: [{ orgId: '1', orgName: '部门A' }],
      receives: [{ userId: '888', staffId: '777', staffName: '赵六' }],
      fileInfos: [{ fileId: 'f1', fileName: '附件1.pdf' }]
    })

    const wrapper = mount(RedHeadFileFlowView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // XSS 净化验证
    const specBody = wrapper.find('.oa-rich-text-readonly')
    expect(specBody.html()).toContain('红头规范正文')
    expect(specBody.html()).toContain('ql-align-center')
    expect(specBody.html()).not.toContain('<script')
    expect(specBody.html()).not.toContain('onerror')

    const vm = asVm(wrapper)
    expect(vm.form.fullWord).toBe('红发〔2026〕1号')
    expect(vm.form.word).toBe('红代字A')

    // 跨单切换到无发文字号的第 2 张单，验证 fullWord / word / receives 被完整重置
    vi.spyOn(publishInfoApi, 'getPublishInfoApi').mockResolvedValue({
      info: {
        infoId: '6',
        wfInstId: '20',
        infoTitle: '第二张红头文件',
        issueMan: '101',
        issueManName: '张三',
        promPlatform: ''
      },
      wfBaseMsg: { wfInstId: '20', wfId: '1', importance: '1' },
      orgs: [],
      receives: [],
      fileInfos: []
    })
    routeQuery.wfInstId = '20'
    await flushPromises()

    expect(vm.form.infoTitle).toBe('第二张红头文件')
    expect(vm.form.fullWord).toBe('')
    expect(vm.form.word).toBe('')
    expect(vm.form.receives).toEqual([])

    // 验证 RedHeadFileOrgModal 对重复 orgId 节点去重
    const modalWrapper = mount(RedHeadFileOrgModal, {
      props: {
        modelValue: true,
        treeData: [
          {
            orgId: 'root',
            orgType: 1,
            fullName: '总公司',
            children: [
              { orgId: '1', orgType: 3, fullName: '部门A', children: [] },
              { orgId: '1', orgType: 3, fullName: '部门A重复', children: [] }
            ]
          }
        ],
        checkedKeys: ['1']
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const confirmBtn = modalWrapper
      .findAll('button')
      .find((b) => b.text().replace(/\s+/g, '') === '确定')
    expect(confirmBtn).toBeTruthy()
    await confirmBtn!.trigger('click')
    const emitted = modalWrapper.emitted('confirm')
    expect(emitted).toBeTruthy()
    const confirmedOrgs = emitted![0][0] as Array<{ orgId: string | number; orgName: string }>
    const orgIds = confirmedOrgs.map((o) => String(o.orgId))
    expect(new Set(orgIds).size).toBe(orgIds.length)
  })

  afterEach(() => {
    resetPlatformAdaptersForTest()
  })

  it('T-0085（SEC-007）：模板下载收口至 openProtectedFilePreview(mode=download) 且不再拼接 token', async () => {
    const spies = setupPlatformTestSpies()
    const authStore = useAuthStore()
    authStore.token = 'secret-token-should-not-leak'
    authStore.userInfo = {
      userId: 101,
      userName: '张三',
      loginCode: 'zhangsan',
      userType: 3
    } as UserInfo

    const wrapper = mount(RedHeadFileFlowView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const downloadBtn = wrapper
      .findAll('.template-item button')
      .find((b) => b.text().trim() === '下载')
    expect(downloadBtn).toBeTruthy()
    await downloadBtn!.trigger('click')
    await flushPromises()

    expect(spies.file.openProtectedFilePreview).toHaveBeenCalledTimes(1)
    expect(spies.file.openProtectedFilePreview).toHaveBeenCalledWith({
      fileId: 't1',
      fileName: '红头模板.docx',
      mode: 'download'
    })
  })
})
