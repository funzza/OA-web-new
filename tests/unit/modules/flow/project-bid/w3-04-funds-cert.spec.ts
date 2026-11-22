/**
 * Wave 3 W3-04 分片 D 专项单测（工程款/资金计划/担保/外经证/开销户/进度 8 张流程视图）
 * 覆盖：
 * - P1-3：8 张视图 `:section-status` 实时计算、动态分态 `:save-hint`、eyebrow 与分节连续编号无跳号
 * - P1-5：7 处选项目触发框编辑态渲染澄空蓝 plain「选择项目」按钮，只读态纯文本回显
 * - P1-6：ProjectFundsAttachPanel 移除重复小标题，+新增迁至 FlowSection #extra 轻量化按钮
 * - P2-2：展示层空段 __ / 前导 _ 收敛，提交态 form.wfTitle 拼接契约零改写（D17）
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import { reactive } from 'vue'
import FlowShell from '@/flow/components/FlowShell.vue'
import ProjectPayApplyView from '@/modules/flow/project-bid/views/ProjectPayApplyView.vue'
import ProjectFundsApplyView from '@/modules/flow/project-bid/views/ProjectFundsApplyView.vue'
import FinMonthPlanView from '@/modules/flow/project-bid/views/FinMonthPlanView.vue'
import ProjectContractApplyView from '@/modules/flow/project-bid/views/ProjectContractApplyView.vue'
import ForeignBusiCertView from '@/modules/flow/project-bid/views/ForeignBusiCertView.vue'
import ForeignBusiCancelView from '@/modules/flow/project-bid/views/ForeignBusiCancelView.vue'
import AccountBusiView from '@/modules/flow/project-bid/views/AccountBusiView.vue'
import ProjectProgressRegistrationView from '@/modules/flow/project-bid/views/ProjectProgressRegistrationView.vue'
import ProjectPickerField from '@/modules/flow/project-bid/components/project-funds/ProjectPickerField.vue'
import ProjectFundsAttachPanel from '@/modules/flow/project-bid/components/project-funds/ProjectFundsAttachPanel.vue'
import {
  hasNonEmptyValue,
  formatDisplayWfTitle,
  resolveFundsCertSaveHint,
  computeProjectPayProgress,
  computeProjectFundsProgress,
  computeFinMonthPlanProgress,
  computeProjectContractProgress,
  computeForeignOperProgress,
  computeAccountBusiProgress,
  computeProjectProgressStatus
} from '@/modules/flow/project-bid/composables/fundsCertProgress'
import { useAuthStore } from '@/stores/auth'
import type { FlowSectionItem } from '@/flow/types'

const routeQuery = reactive<Record<string, string>>({})

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() })
}))

vi.mock('@/api/flow/project-bid', () => ({
  getBidPayApi: vi.fn().mockResolvedValue({}),
  saveBidPayApi: vi.fn().mockResolvedValue(1),
  submitBidPayApi: vi.fn().mockResolvedValue({}),
  getProjectFundsInfoApi: vi.fn().mockResolvedValue({}),
  saveProjectFundsApi: vi.fn().mockResolvedValue(2),
  submitProjectFundsApi: vi.fn().mockResolvedValue({}),
  getFinMonthApi: vi.fn().mockResolvedValue({}),
  saveFinMonthApi: vi.fn().mockResolvedValue(3),
  submitFinMonthApi: vi.fn().mockResolvedValue({}),
  getGuarApi: vi.fn().mockResolvedValue({}),
  saveGuarApi: vi.fn().mockResolvedValue(4),
  submitGuarApi: vi.fn().mockResolvedValue({}),
  getFurtherOperInfoApi: vi.fn().mockResolvedValue({}),
  saveFurtherOperApi: vi.fn().mockResolvedValue(5),
  submitFurtherOperApi: vi.fn().mockResolvedValue({}),
  getBuildProjectDetailApi: vi.fn().mockResolvedValue({}),
  getAccountBusiInfoApi: vi.fn().mockResolvedValue({}),
  saveAccountBusiApi: vi.fn().mockResolvedValue(6),
  submitAccountBusiApi: vi.fn().mockResolvedValue({}),
  getProjectProgressInfoApi: vi.fn().mockResolvedValue({}),
  saveProjectProgressApi: vi.fn().mockResolvedValue(7),
  submitProjectProgressApi: vi.fn().mockResolvedValue({}),
  listBuildRegistrantApi: vi.fn().mockResolvedValue([]),
  pageBuildProjectSelectApi: vi.fn().mockResolvedValue({
    pageInfo: { list: [], total: 0, pageNo: 1, pageSize: 5, pages: 0 }
  })
}))

vi.mock('@/api/sys/dict', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/sys/dict')>()
  return {
    ...actual,
    getDictValuesApi: vi.fn().mockResolvedValue([
      { keyValue: '1', valueName: '测试字典项A' },
      { keyValue: '10', valueName: '注销分公司' }
    ])
  }
})

vi.mock('@/api/flow/inst', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/flow/inst')>()
  return {
    ...actual,
    checkManTaskApi: vi.fn().mockResolvedValue(false),
    finishTaskApi: vi.fn().mockResolvedValue({}),
    cancelProcessApi: vi.fn().mockResolvedValue({}),
    recallProcessApi: vi.fn().mockResolvedValue({}),
    pageProcTaskLogApi: vi.fn().mockResolvedValue({ list: [], total: 0 })
  }
})

vi.mock('@/api/file', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/file')>()
  return { ...actual, uploadAttachmentApi: vi.fn(), getFileNameApi: vi.fn() }
})

const EDIT_STATE = { isFormEdit: true, isOprate: false, isH: false }
const APPROVE_STATE = { isFormEdit: false, isOprate: true, isH: false }
const ARCHIVED_STATE = { isFormEdit: false, isOprate: false, isH: true }

describe('W3-04 分片 D：fundsCertProgress 纯函数', () => {
  it('hasNonEmptyValue 防御 Jackson 空串与纯空格，保留数字 0', () => {
    expect(hasNonEmptyValue('')).toBe(false)
    expect(hasNonEmptyValue('   ')).toBe(false)
    expect(hasNonEmptyValue(null)).toBe(false)
    expect(hasNonEmptyValue(undefined)).toBe(false)
    expect(hasNonEmptyValue([])).toBe(false)
    expect(hasNonEmptyValue(Number.NaN)).toBe(false)
    expect(hasNonEmptyValue(0)).toBe(true)
    expect(hasNonEmptyValue('0')).toBe(true)
    expect(hasNonEmptyValue(['1'])).toBe(true)
  })

  it('formatDisplayWfTitle 收敛展示层空段 __ 与前导 _', () => {
    expect(formatDisplayWfTitle('张三__工程款支付申请')).toBe('张三_工程款支付申请')
    expect(formatDisplayWfTitle('_张三_项目进度登记')).toBe('张三_项目进度登记')
    expect(formatDisplayWfTitle('张三__申请')).toBe('张三_申请')
    expect(formatDisplayWfTitle('张三_福厦高铁_工程款支付申请')).toBe(
      '张三_福厦高铁_工程款支付申请'
    )
    expect(formatDisplayWfTitle('')).toBe('—')
    expect(formatDisplayWfTitle('___')).toBe('—')
  })

  it('resolveFundsCertSaveHint 按编辑/办理/已归档/只读分态输出准确提示', () => {
    expect(resolveFundsCertSaveHint(EDIT_STATE, ['项目名称', '备注说明'])).toBe(
      '还差 2 项必填：项目名称、备注说明'
    )
    expect(resolveFundsCertSaveHint(EDIT_STATE, ['A', 'B', 'C', 'D', 'E'])).toBe(
      '还差 5 项必填：A、B、C 等'
    )
    expect(resolveFundsCertSaveHint(EDIT_STATE, [])).toBe('必填信息已完整，可保存或提交申请。')
    expect(resolveFundsCertSaveHint(APPROVE_STATE, ['项目名称'])).toContain('审批办理态')
    expect(resolveFundsCertSaveHint(ARCHIVED_STATE, ['项目名称'])).toContain('已归档')
    expect(
      resolveFundsCertSaveHint({ isFormEdit: false, isOprate: false, isH: false }, [])
    ).toContain('只读查阅态')
  })

  it('computeAccountBusiProgress 区分普通分支与注销分公司(10)分支必填项', () => {
    const baseFilled = {
      projectName: '测试项目',
      bidDate: '2026-05-01',
      bidPrice: '100',
      projectAddress: '南昌',
      contractor: '李四',
      contractorPhone: '13900139000'
    }
    const normalRes = computeAccountBusiProgress({
      form: { ...baseFilled, accoutTypeList: ['1'] },
      attachCount: 0,
      state: EDIT_STATE
    })
    expect(normalRes.sectionStatus['section-busi']).toBe('todo')
    expect(normalRes.saveHint).toContain('开户银行所在地')

    const cancelRes = computeAccountBusiProgress({
      form: { ...baseFilled, accoutTypeList: ['10'] },
      attachCount: 1,
      state: EDIT_STATE
    })
    expect(cancelRes.sectionStatus['section-busi']).toBe('done')
    expect(cancelRes.sectionStatus['section-attach']).toBe('done')
    expect(cancelRes.saveHint).toBe('必填信息已完整，可保存或提交申请。')
  })

  it('其余 7 张视图进度计算在必填项齐备时全绿，缺项时精准标 todo', () => {
    expect(
      computeProjectPayProgress({ form: {}, attachCount: 0, state: EDIT_STATE }).sectionStatus[
        'section-project'
      ]
    ).toBe('todo')
    expect(
      computeProjectFundsProgress({ form: {}, attachCount: 0, state: EDIT_STATE }).sectionStatus[
        'section-payment'
      ]
    ).toBe('todo')
    expect(
      computeFinMonthPlanProgress({
        form: { applyMonth: '2026-05' },
        attachCount: 0,
        state: EDIT_STATE
      }).sectionStatus['section-base']
    ).toBe('done')
    expect(
      computeProjectContractProgress({ form: {}, attachCount: 0, state: EDIT_STATE }).sectionStatus[
        'section-guarantee'
      ]
    ).toBe('todo')
    expect(
      computeForeignOperProgress({
        form: {
          projectName: '测试项目',
          address: '南昌',
          contractor: '李四',
          bidDate: '2026-05-01',
          bidPrice: '100',
          contractorPhone: '13900139000',
          applyPrice: '500'
        },
        state: EDIT_STATE
      }).sectionStatus['section-project']
    ).toBe('done')
    expect(
      computeProjectProgressStatus({
        form: { projectName: '测试项目', completeProducation: 1000, remark: '正常' },
        attachCount: 0,
        state: EDIT_STATE
      }).sectionStatus
    ).toEqual({
      'section-base': 'done',
      'section-progress': 'done',
      'section-attach': 'optional'
    })
  })
})

describe('W3-04 分片 D：8 张视图挂载验证（进度条、编号连续性、选项目按钮、附件区与展示标题）', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const key of Object.keys(routeQuery)) delete routeQuery[key]
    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: 101,
      userName: '张三',
      loginCode: 'zhangsan',
      orgId: 10,
      orgName: '技术部',
      entId: '1',
      entName: '宏发路桥',
      staffId: 1001,
      userType: 3
    }
  })

  const ALL_VIEWS = [
    { name: 'ProjectPayApplyView', component: ProjectPayApplyView },
    { name: 'ProjectFundsApplyView', component: ProjectFundsApplyView },
    { name: 'FinMonthPlanView', component: FinMonthPlanView },
    { name: 'ProjectContractApplyView', component: ProjectContractApplyView },
    { name: 'ForeignBusiCertView', component: ForeignBusiCertView },
    { name: 'ForeignBusiCancelView', component: ForeignBusiCancelView },
    { name: 'AccountBusiView', component: AccountBusiView },
    { name: 'ProjectProgressRegistrationView', component: ProjectProgressRegistrationView }
  ]

  it.each(ALL_VIEWS)(
    '$name：接入 sectionStatus/saveHint、分节编号连续无幽灵导航、编辑态含选项目按钮且展示标题无 __',
    async ({ component }) => {
      routeQuery.wfId = '99'
      const wrapper = mount(component, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const shell = wrapper.findComponent(FlowShell)
      expect(shell.exists()).toBe(true)

      // 1. eyebrow 非空 & 分节编号严格连续 01..N 且无幽灵 section-logs
      expect(shell.props('eyebrow')).toBeTruthy()
      const sections = (shell.props('sections') ?? []) as FlowSectionItem[]
      expect(sections.length).toBeGreaterThanOrEqual(2)
      sections.forEach((sec, idx) => {
        expect(sec.number).toBe(String(idx + 1).padStart(2, '0'))
        expect(sec.id).not.toBe('section-logs')
      })

      // 2. sectionStatus 覆盖全部分节 & saveHint 动态提示缺项
      const statusMap = shell.props('sectionStatus') as Record<string, string> | undefined
      expect(statusMap).toBeDefined()
      sections.forEach((sec) => {
        expect(['done', 'todo', 'optional']).toContain(statusMap?.[sec.id])
      })
      expect(shell.props('saveHint')).toContain('还差')

      // 3. P1-5 编辑态渲染 ProjectPickerField 与澄空蓝 plain「选择项目」按钮
      const picker = wrapper.findComponent(ProjectPickerField)
      expect(picker.exists()).toBe(true)
      expect(picker.find('.picker-btn').text()).toContain('选择项目')

      // 4. P2-2 展示层 #section-base 文本不含连续 __ 或前导 _
      const baseText = wrapper.find('#section-base').text()
      expect(baseText).not.toContain('__')
      expect(baseText).not.toMatch(/流程标题\s*_/)
    }
  )

  it('ProjectFundsApplyView：P1-6 移除面板重复小标题并将新增类型迁至 FlowSection #extra', async () => {
    routeQuery.wfId = '99'
    const wrapper = mount(ProjectFundsApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const panel = wrapper.findComponent(ProjectFundsAttachPanel)
    expect(panel.find('.panel-title').exists()).toBe(false)

    const extraBtn = wrapper.find('#section-attach .heading-extra button')
    expect(extraBtn.exists()).toBe(true)
    expect(extraBtn.classes()).toContain('el-button--primary')
    expect(extraBtn.classes()).toContain('is-plain')
    expect(extraBtn.text()).toContain('新增类型')
  })

  it('已归档只读态：底部提示切换为归档文案且隐藏选项目按钮仅回显纯文本', async () => {
    routeQuery.wfInstId = '88'
    routeQuery.isH = '1'
    const wrapper = mount(ProjectPayApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const shell = wrapper.findComponent(FlowShell)
    expect(shell.props('saveHint')).toContain('已归档只读查阅态')
    expect(wrapper.findComponent(ProjectPickerField).exists()).toBe(false)
  })
})
