/**
 * T-0109 专项单元测试：
 * 1. P0-8 高危台账异常态（OaErrorState / OaTable error + retry），杜绝 -1 假空态；
 * 2. P0-5 高发裁切台账：合同白卡骨架与操作列右置、SignRecord/AdminReceive 折叠筛选、StoreRecord 迁 OaTable；
 * 3. 用印统计顶部汇总与环心总数、EvaluatorScoreDetailPanel z-index:35、绩效 V2 精修；
 * 4. 系统管理：用户禁用态去彩虹噪音与行内操作收纳、UserEditDialog sm 尺寸、RoleMenu 徽标与清除权限隔离、Menu 属性预览。
 */
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import ElementPlus from 'element-plus'
import * as financialApi from '@/api/financial'
import * as drpApi from '@/api/drp-material'
import * as contractApi from '@/api/project/contract'
import * as dictApi from '@/api/sys/dict'
import * as statApi from '@/api/stat'
import * as signatureApi from '@/api/signature'
import * as adminApi from '@/api/administrator'
import * as userApi from '@/api/sys/user'
import * as menuApi from '@/api/sys/menu'
import * as roleAuthApi from '@/api/system/roleAuth'
import BankAccountsView from '@/modules/financial/views/BankAccountsView.vue'
import ReimbursementPaymentView from '@/modules/financial/views/ReimbursementPaymentView.vue'
import MaterialSuppliersView from '@/modules/drp-material/views/MaterialSuppliersView.vue'
import StoreRecordView from '@/modules/drp-material/views/StoreRecordView.vue'
import ProjectConbookView from '@/modules/project-contract/views/ProjectConbookView.vue'
import ProjectContractStandingView from '@/modules/project-contract/views/ProjectContractStandingView.vue'
import StatLicenceBackView from '@/modules/stat/views/StatLicenceBackView.vue'
import SealUseStatPanel from '@/modules/stat/components/SealUseStatPanel.vue'
import { useSealUseStat } from '@/modules/stat/composables/useSealUseStat'
import SignRecordView from '@/modules/signature/views/SignRecordView.vue'
import AdminReceiveView from '@/modules/administrator/views/AdminReceiveView.vue'
import SummaryResultTable from '@/modules/performance-v2-hr/components/SummaryResultTable.vue'
import ProgressOverviewCard from '@/modules/performance-v2-hr/components/ProgressOverviewCard.vue'
import ProgressEmployeeTable from '@/modules/performance-v2-hr/components/ProgressEmployeeTable.vue'
import type { EmployeeProgressRow } from '@/modules/performance-v2-hr/composables/progressParse'
import TemplateTable from '@/modules/performance-v2-settings/components/templates/TemplateTable.vue'
import {
  formatAssociatedStaffDisplay,
  formatAuditPersonDisplay
} from '@/modules/performance-v2-settings/models/template-display'
import SystemUserView from '@/modules/system/user/views/SystemUserView.vue'
import UserEditDialog from '@/modules/system/user/components/UserEditDialog.vue'
import RoleMenuAuthView from '@/modules/system/role-auth/views/RoleMenuAuthView.vue'
import SystemMenuView from '@/modules/system/menu/views/SystemMenuView.vue'
import { mockElMessage, mockElMessageBoxConfirm } from '../../helpers'

function makeRouter(initialPath = '/') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:pathMatch(.*)*', component: { template: '<div />' } }]
  })
  void router.push(initialPath)
  return router
}

beforeEach(() => {
  vi.clearAllMocks()
  setActivePinia(createPinia())
  mockElMessage()
  mockElMessageBoxConfirm()
})

afterEach(() => {
  vi.restoreAllMocks()
  document.querySelectorAll('.el-overlay, .el-popper').forEach((node) => node.remove())
})

describe('T-0109 P0-8：高危台账异常态（error + retry 替代假空态）', () => {
  it('BankAccountsView 与 ReimbursementPaymentView 请求失败渲染 OaErrorState 且点击重试再次拉取', async () => {
    const bankSpy = vi
      .spyOn(financialApi, 'pageBankAccountsApi')
      .mockRejectedValueOnce(new Error('服务暂时开小差'))
      .mockResolvedValueOnce({ list: [], total: 0, pageNo: 1, pageSize: 8, pages: 0 })

    const bankWrapper = mount(BankAccountsView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    expect(bankWrapper.find('.oa-error-state').exists()).toBe(true)
    expect(bankWrapper.text()).toContain('服务暂时开小差')
    await bankWrapper.find('.retry-btn').trigger('click')
    await flushPromises()
    expect(bankSpy).toHaveBeenCalledTimes(2)
    expect(bankWrapper.find('.oa-error-state').exists()).toBe(false)
    bankWrapper.unmount()

    const paySpy = vi
      .spyOn(financialApi, 'getReimbursementPaymentApi')
      .mockRejectedValueOnce(new Error('付款接口异常'))
      .mockResolvedValueOnce({ list: [], total: 0, pageNo: 1, pageSize: 10, pages: 0 })

    const payWrapper = mount(ReimbursementPaymentView, {
      global: { plugins: [ElementPlus, makeRouter('/financialManagement/ReimbursementPayment')] }
    })
    await flushPromises()
    expect(payWrapper.find('.oa-error-state').exists()).toBe(true)
    await payWrapper.find('.retry-btn').trigger('click')
    await flushPromises()
    expect(paySpy).toHaveBeenCalledTimes(2)
    expect(payWrapper.find('.oa-error-state').exists()).toBe(false)
    payWrapper.unmount()
  })

  it('MaterialSuppliersView、ProjectConbookView、StatLicenceBackView 异常时展示错误态并可重试', async () => {
    const supSpy = vi
      .spyOn(drpApi, 'pageMaterialSuppliersApi')
      .mockRejectedValueOnce(new Error('供应商异常'))
      .mockResolvedValueOnce({ list: [], total: 0, pageNum: 1, pageSize: 10, pages: 0 })
    const supWrapper = mount(MaterialSuppliersView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    expect(supWrapper.find('.oa-error-state').exists()).toBe(true)
    await supWrapper.find('.retry-btn').trigger('click')
    await flushPromises()
    expect(supSpy).toHaveBeenCalledTimes(2)
    supWrapper.unmount()

    const conbookSpy = vi
      .spyOn(contractApi, 'pageConbookApi')
      .mockRejectedValueOnce(new Error('合同数据异常'))
      .mockResolvedValueOnce({ list: [], total: 0, pageNo: 1, pageSize: 10, pages: 0 })
    const conbookWrapper = mount(ProjectConbookView, {
      global: { plugins: [ElementPlus, makeRouter('/project/contract')] }
    })
    await flushPromises()
    expect(conbookWrapper.find('.oa-search-bar.card').exists()).toBe(true)
    expect(conbookWrapper.find('.oa-error-state').exists()).toBe(true)
    await conbookWrapper.find('.retry-btn').trigger('click')
    await flushPromises()
    expect(conbookSpy).toHaveBeenCalledTimes(2)
    conbookWrapper.unmount()

    vi.spyOn(statApi, 'getSmDictValByKeyCodeApi').mockResolvedValue([])
    vi.spyOn(statApi, 'getLicenceCateTreeApi').mockResolvedValue({
      cateId: 0,
      cateName: 'root',
      subCates: []
    })
    const lbSpy = vi
      .spyOn(statApi, 'pageLicenceBackApi')
      .mockRejectedValueOnce(new Error('返还统计异常'))
      .mockResolvedValueOnce({
        pageInfo: { list: [], total: 0, pageNum: 1, pageSize: 10, pages: 0 }
      })
    const lbWrapper = mount(StatLicenceBackView, {
      global: { plugins: [ElementPlus, makeRouter('/stat/licenceback')] }
    })
    await flushPromises()
    expect(lbWrapper.find('.oa-error-state').exists()).toBe(true)
    expect(lbWrapper.html()).not.toContain('请输入..')
    await lbWrapper.find('.retry-btn').trigger('click')
    await flushPromises()
    expect(lbSpy).toHaveBeenCalledTimes(2)
    lbWrapper.unmount()
  })
})

describe('T-0109 P0-5：合同 V2 右置操作列 + SignRecord/AdminReceive 折叠筛选 + StoreRecord 迁 OaTable', () => {
  it('ProjectContractStandingView 筛选白卡化且操作列归位 fixed=right', async () => {
    vi.spyOn(dictApi, 'getCustomDictValByKeyCodeApi').mockResolvedValue([])
    vi.spyOn(contractApi, 'pageContractApi').mockResolvedValue({
      pageInfo: { list: [], total: 0, pageNo: 1, pageSize: 10, pages: 0 },
      sunContractData: []
    })
    const wrapper = mount(ProjectContractStandingView, {
      global: { plugins: [ElementPlus, makeRouter('/project/contractTest')] }
    })
    await flushPromises()
    expect(wrapper.find('.oa-search-bar.card').exists()).toBe(true)
    const cols = wrapper.findAllComponents({ name: 'ElTableColumn' })
    const actionCol = cols.find((c) => c.props('label') === '操作')
    expect(actionCol?.props('fixed')).toBe('right')
    expect(cols[cols.length - 1]?.props('label')).toBe('操作')
    wrapper.unmount()
  })

  it('SignRecordView 与 AdminReceiveView 接入 OaSearchBar 可折叠筛选并放宽易裁切列', async () => {
    vi.spyOn(signatureApi, 'pageSignRecordApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(signatureApi, 'listOrgApi').mockResolvedValue([])
    const signWrapper = mount(SignRecordView, {
      global: { plugins: [ElementPlus, makeRouter('/signatureManagement/SignRecord')] }
    })
    await flushPromises()
    expect(signWrapper.findComponent({ name: 'OaSearchBar' }).props('collapsible')).toBe(true)
    expect(signWrapper.find('.collapse-toggle-btn').exists()).toBe(true)
    signWrapper.unmount()

    vi.spyOn(adminApi, 'fetchReceivePageApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    const recvWrapper = mount(AdminReceiveView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    expect(recvWrapper.findComponent({ name: 'OaSearchBar' }).props('collapsible')).toBe(true)
    const expressCol = recvWrapper
      .findAllComponents({ name: 'ElTableColumn' })
      .find((c) => c.props('label') === '快递单号')
    expect(Number(expressCol?.props('minWidth'))).toBeGreaterThanOrEqual(180)
    recvWrapper.unmount()
  })

  it('StoreRecordView 迁入 OaTable 且模式切换采用分段控件消除双蓝 CTA 冲突', async () => {
    vi.spyOn(drpApi, 'fetchGoodsTypeTreeApi').mockResolvedValue({
      typeId: 0,
      typeName: '物资类别',
      subTypes: []
    })
    vi.spyOn(drpApi, 'pageInStoreRecordApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNum: 1,
      pageSize: 10,
      pages: 0
    })
    const wrapper = mount(StoreRecordView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    expect(wrapper.findComponent({ name: 'OaTable' }).exists()).toBe(true)
    expect(wrapper.findAll('.mode-seg-btn')).toHaveLength(2)
    expect(wrapper.findAll('.store-record-filter .el-button--primary')).toHaveLength(1)
    wrapper.unmount()
  })
})

describe('T-0109 用印统计与绩效 V2 精修', () => {
  it('SealUseStatPanel 展示顶部标题汇总条与双环图中心总用印次数', async () => {
    vi.spyOn(statApi, 'pageSealUseApi').mockResolvedValue({
      list: [],
      total: 12,
      pageNum: 1,
      pageSize: 10,
      pages: 2
    })
    vi.spyOn(statApi, 'sealStatTrendApi').mockResolvedValue([{ xAxis: '2026-10', yAxis: 12 }])
    vi.spyOn(statApi, 'sealStatTimesApi').mockResolvedValue({
      list: [
        { orgName: '工程部', sealName: '公章', times: 7 },
        { orgName: '行政部', sealName: '合同章', times: 5 }
      ],
      total: 2,
      pageNum: 1,
      pageSize: 10,
      pages: 1
    })
    vi.spyOn(statApi, 'getSmDictValByKeyCodeApi').mockResolvedValue([])
    vi.spyOn(statApi, 'getCustomDictValByKeyCodeApi').mockResolvedValue([])

    const wrapper = mount(SealUseStatPanel, {
      props: { wfCode: 'sealUse' },
      global: {
        plugins: [ElementPlus],
        stubs: {
          OaChart: { template: '<div class="oa-chart-stub" />' }
        }
      }
    })
    await flushPromises()
    expect(wrapper.find('.seal-use-summary-head').text()).toContain('公章使用统计')
    expect(wrapper.find('.seal-use-summary-head').text()).toContain('12')

    wrapper.findComponent({ name: 'ElRadioGroup' }).vm.$emit('update:modelValue', 1)
    await flushPromises()
    const centers = wrapper.findAll('.seal-pie-center')
    expect(centers).toHaveLength(2)
    expect(centers[0].text()).toContain('12')
    wrapper.unmount()
  })

  it('useSealUseStat KPI 取全量口径：statTimes 固定第 1 页、分组数取 total、明细翻页不塌零不跳变', async () => {
    vi.spyOn(statApi, 'pageSealUseApi').mockImplementation(async (params) => ({
      list: [],
      total: 21,
      pageNum: Number(params.pageNo),
      pageSize: 10,
      pages: 3
    }))
    vi.spyOn(statApi, 'sealStatTrendApi').mockResolvedValue([])
    const timesSpy = vi.spyOn(statApi, 'sealStatTimesApi').mockImplementation(async (params) => {
      // 模拟后端 PageHelper.startPage(pageNo, 10)：仅第 1 页有数据；部门 12 组、印章 11 组，Top 页各 10 行
      const isOrg = Number(params.statType) === 1
      const groupTotal = isOrg ? 12 : 11
      const rows =
        Number(params.pageNo) === 1
          ? Array.from({ length: 10 }, (_, i) => ({
              orgName: `部门${i}`,
              sealName: `印章${i}`,
              times: 1
            }))
          : []
      return {
        list: rows,
        total: groupTotal,
        pageNum: Number(params.pageNo),
        pageSize: 10,
        pages: 2
      }
    })

    const stat = useSealUseStat('sealUse')
    await stat.getPageInfo()
    expect(stat.orgCount.value).toBe(12)
    expect(stat.sealCount.value).toBe(11)
    expect(stat.totalSealTimes.value).toBe(21)
    expect(stat.orgEmpty.value).toBe(false)

    stat.changePage({ pageNo: 2, pageSize: 10 })
    await flushPromises()
    for (const call of timesSpy.mock.calls.slice(2)) {
      expect(call[0].pageNo).toBe(1)
    }
    expect(stat.page.value.pageNum).toBe(2)
    expect(stat.orgCount.value).toBe(12)
    expect(stat.sealCount.value).toBe(11)
    expect(stat.totalSealTimes.value).toBe(21)
    expect(stat.orgEmpty.value).toBe(false)
    expect(stat.sealEmpty.value).toBe(false)
  })

  it('useSealUseStat 后端 null→"" 时不误算为 0：total 为空串退回占比求和与列表长度', async () => {
    vi.spyOn(statApi, 'pageSealUseApi').mockResolvedValue(
      JSON.parse('{"list":[],"total":"","pageNum":1,"pageSize":10,"pages":0}')
    )
    vi.spyOn(statApi, 'sealStatTrendApi').mockResolvedValue([])
    vi.spyOn(statApi, 'sealStatTimesApi').mockResolvedValue(
      JSON.parse(
        '{"list":[{"orgName":"工程部","sealName":"公章","times":7},{"orgName":"行政部","sealName":"合同章","times":5}],"total":"","pageNum":1,"pageSize":10,"pages":""}'
      )
    )

    const stat = useSealUseStat('sealUse')
    await stat.getPageInfo()
    expect(stat.totalSealTimes.value).toBe(12)
    expect(stat.orgCount.value).toBe(2)
    expect(stat.sealCount.value).toBe(2)
  })

  it('EvaluatorScoreDetailPanel z-index 收敛为 35 且绩效 V2 雪花 ID 收进提示、进度页柔和色点', async () => {
    const panelSrc = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'src/modules/performance-v2-eval/components/evaluatorScore/EvaluatorScoreDetailPanel.vue'
      ),
      'utf8'
    )
    expect(panelSrc).toContain('z-index: 35;')
    expect(panelSrc).not.toContain('z-index: 1010')

    expect(formatAuditPersonDisplay({ userId: '820116725460992' })).toEqual({
      text: '系统用户',
      tooltip: '操作人编号：820116725460992'
    })
    expect(formatAssociatedStaffDisplay({ staffId: '820116725460992' })).toEqual({
      text: '未维护姓名',
      tooltip: '员工编号：820116725460992'
    })

    const summaryWrapper = mount(SummaryResultTable, {
      props: {
        rows: [
          {
            view: 'PUBLISHED',
            published: true,
            resultId: 1,
            staffId: 820116725460992,
            staffName: '王明',
            status: 'PUBLISHED',
            resultVersion: 1,
            resultRowVersion: 1,
            period: { periodType: 'MONTHLY', periodKey: '2026-10' },
            weightedRawScore: 90,
            personalGrade: 'A',
            personalCoefficient: { displayValue: '1.0', value: 1 },
            department: null,
            comprehensiveReference: null,
            calculationBasis: null,
            evaluators: [],
            evaluatorComments: [],
            personalScheme: null,
            publishedAt: null
          }
        ],
        total: 1,
        pageSize: 10,
        currentPage: 1,
        loading: false,
        formViewLoading: false
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(summaryWrapper.find('.staff-primary-name').text()).toBe('王明')
    expect(summaryWrapper.find('.staff-primary-name').text()).not.toContain('820116725460992')
    summaryWrapper.unmount()

    const tplWrapper = mount(TemplateTable, {
      props: {
        items: [],
        loading: false,
        pagination: { current: 1, pageSize: 10, total: 0 },
        canWrite: true,
        canWriteSelectedPeriod: true,
        rowMoreVisible: () => true,
        rowConfigWriteVisible: () => true,
        rowNewVersionEnableVisible: () => false
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const periodCol = tplWrapper
      .findAllComponents({ name: 'ElTableColumn' })
      .find((c) => c.props('label') === '适用周期')
    expect(Number(periodCol?.props('minWidth'))).toBeGreaterThanOrEqual(140)
    tplWrapper.unmount()

    const rows: EmployeeProgressRow[] = [
      {
        staffId: 1,
        staffName: '张三',
        currentOrgId: 10,
        currentOrgName: '工程部',
        progressStatus: 'COMPLETED',
        configurationComplete: true,
        selfAssessmentState: 'SUBMITTED',
        selfScore: null,
        evaluatorProgress: [],
        pendingReasons: [],
        departmentMutual: null,
        finalResult: null
      },
      {
        staffId: 2,
        staffName: '李四',
        currentOrgId: 10,
        currentOrgName: '工程部',
        progressStatus: 'SELF_PENDING',
        configurationComplete: true,
        selfAssessmentState: 'PENDING',
        selfScore: null,
        evaluatorProgress: [],
        pendingReasons: ['待员工提交自评'],
        departmentMutual: null,
        finalResult: null
      }
    ]
    const overview = mount(ProgressOverviewCard, {
      props: { rows, totalCount: 2 },
      global: { plugins: [ElementPlus] }
    })
    expect(overview.text()).toContain('本期考核完成率进度条总览')
    expect(overview.text()).toContain('50%')
    overview.unmount()

    const progTable = mount(ProgressEmployeeTable, {
      props: {
        rows,
        total: 2,
        pageSize: 10,
        currentPage: 1,
        listLoading: false,
        evaluatorFilterValue: ''
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(progTable.findAll('.status-dot-badge').length).toBeGreaterThanOrEqual(4)
    expect(progTable.findAll('.el-tag')).toHaveLength(0)
    progTable.unmount()
  })
})

describe('T-0109 系统管理三页体验精修', () => {
  it('SystemUserView 禁用态批量操作统一中性灰；UserEditDialog 使用 sm(480px) 且选择员工降为次按钮', async () => {
    vi.spyOn(userApi, 'pageUserApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    const wrapper = mount(SystemUserView, {
      global: { plugins: [ElementPlus, makeRouter('/system/user')] }
    })
    await flushPromises()
    const batchBtns = wrapper.findAll('.batch-action-btn')
    expect(batchBtns).toHaveLength(6)
    for (const btn of batchBtns) {
      expect(btn.classes()).toContain('is-disabled')
      expect(btn.classes()).not.toContain('el-button--danger')
      expect(btn.classes()).not.toContain('el-button--success')
      expect(btn.classes()).not.toContain('el-button--warning')
    }
    wrapper.unmount()

    const dialogWrapper = mount(UserEditDialog, {
      props: { modelValue: true, editingUser: null },
      attachTo: document.body,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(dialogWrapper.findComponent({ name: 'OaDialog' }).props('size')).toBe('sm')
    const userForm = dialogWrapper.findComponent({ name: 'ElForm' })
    expect(userForm.exists()).toBe(true)
    expect(userForm.props('labelWidth')).toBe('100px')
    expect(Number.parseInt(String(userForm.props('labelWidth')), 10)).toBeGreaterThanOrEqual(96)
    const pickBtn = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === '选择员工'
    )
    expect(pickBtn).toBeTruthy()
    expect(pickBtn?.classList.contains('el-button--primary')).toBe(false)
    dialogWrapper.unmount()
  })

  it('RoleMenuAuthView 左分页精简、右栏清除权限降为描边红且物理隔离；SystemMenuView 展示右侧属性预览', async () => {
    vi.spyOn(roleAuthApi, 'pageRoleApi').mockResolvedValue({
      list: [{ roleId: 1, roleName: '测试角色', state: 1 }],
      total: 12,
      pageNo: 1,
      pageSize: 10,
      pages: 2
    })
    vi.spyOn(roleAuthApi, 'listRoleMenuApi').mockResolvedValue([])
    const roleWrapper = mount(RoleMenuAuthView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    expect(roleWrapper.find('.compact-pagination').exists()).toBe(true)
    const clearBtn = roleWrapper.find('.clear-auth-btn')
    expect(clearBtn.classes()).toContain('is-plain')
    expect(roleWrapper.find('.toolbar-right-group .clear-auth-btn').exists()).toBe(true)
    roleWrapper.unmount()

    vi.spyOn(menuApi, 'listSmMenuApi').mockResolvedValue([
      {
        menuId: 11,
        menuName: '系统菜单',
        menuCode: 'sys_menu',
        menuType: 1,
        menuUrl: '/system/menu',
        perms: 'sm:menu:list',
        sort: 5,
        state: 1
      }
    ])
    const menuWrapper = mount(SystemMenuView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    expect(menuWrapper.find('.menu-detail-panel').text()).toContain('未选择菜单项')
    menuWrapper.findComponent({ name: 'ElTree' }).vm.$emit('node-click', {
      menuId: 11,
      menuName: '系统菜单',
      title: '系统菜单',
      menuCode: 'sys_menu',
      menuType: 1,
      menuUrl: '/system/menu',
      perms: 'sm:menu:list',
      sort: 5,
      state: 1
    })
    await flushPromises()
    const detailText = menuWrapper.find('.menu-detail-panel').text()
    expect(detailText).toContain('/system/menu')
    expect(detailText).toContain('sm:menu:list')
    expect(detailText).toContain('菜单项')
    expect(detailText).toContain('已启用')
    menuWrapper.unmount()
  })
})
