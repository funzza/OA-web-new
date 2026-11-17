import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage, ElMessageBox, type MessageBoxData } from 'element-plus'
import { reactive, type Ref } from 'vue'
import ForeignBusiCertView from '@/modules/flow/project-bid/views/ForeignBusiCertView.vue'
import ForeignBusiCancelView from '@/modules/flow/project-bid/views/ForeignBusiCancelView.vue'
import AccountBusiView from '@/modules/flow/project-bid/views/AccountBusiView.vue'
import ProjectProgressRegistrationView from '@/modules/flow/project-bid/views/ProjectProgressRegistrationView.vue'
import BuildProjectSelectModal from '@/modules/flow/project-bid/components/shared/BuildProjectSelectModal.vue'
import WanAmountTipDialog from '@/modules/flow/project-bid/components/shared/WanAmountTipDialog.vue'
import SelDealManDialog from '@/flow/components/SelDealManDialog.vue'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import * as projectBidApi from '@/api/flow/project-bid'
import * as dictApi from '@/api/sys/dict'
import * as instApi from '@/api/flow/inst'
import * as staffApi from '@/api/staff'
import * as orgApi from '@/api/sys/org'

/** 视图 VM 探针（composable 暴露的响应式表单与弹窗可见性） */
interface ViewVm {
  form: Record<string, unknown>
  // 视图经 script setup 暴露的顶层 ref 在 vm 代理上已解包，按普通布尔访问与赋值
  projectSelectVisible: boolean
}

const routeQuery = reactive<Record<string, string>>({})
const routerBackMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: routerBackMock, push: vi.fn(), replace: vi.fn() })
}))

/** 构造登录用户 */
function makeUser(overrides: Partial<UserInfo> = {}): UserInfo {
  return {
    userId: 101,
    userName: '张三',
    loginCode: 'zhangsan',
    orgId: 10,
    orgName: '技术部',
    staffId: 1001,
    userType: 3,
    entName: '南昌县分公司',
    ...overrides
  }
}

/** 默认 API Mock（全部接口，不依赖后端） */
function setupApiMocks() {
  // 外经证开具/注销（/busi/furtherOper/*）
  vi.spyOn(projectBidApi, 'getFurtherOperInfoApi').mockResolvedValue({
    wfBaseMsg: {
      wfInstId: 10,
      wfId: 1,
      wfTitle: '张三_测试项目_外地经营证明审批申请',
      importance: '1',
      nextStaffId: ''
    },
    furtherOper: {
      wfInstId: 10,
      projectId: 7,
      projectName: '测试项目',
      applyMan: 101,
      applyManName: '张三',
      applyDate: '2026-05-01',
      bidDate: 1746921600000,
      applyPrice: 1000,
      bidPrice: 500,
      contractor: '李四',
      contractorPhone: '13900139000',
      address: '江西省南昌市'
    },
    attachs: []
  })
  vi.spyOn(projectBidApi, 'saveFurtherOperApi').mockResolvedValue(10)
  vi.spyOn(projectBidApi, 'submitFurtherOperApi').mockResolvedValue({ success: true })

  // 开销续户（/busi/accoutbusi/*，旧路径拼写少一个 n）
  vi.spyOn(projectBidApi, 'getAccountBusiInfoApi').mockResolvedValue({
    wfBaseMsg: { wfInstId: 20, wfId: 2, wfTitle: '张三_项目_开户申请', importance: '1' },
    accoutBusi: {
      wfInstId: 20,
      projectId: 7,
      projectName: '测试项目',
      bidDate: 1746921600000,
      bidPrice: 500,
      contractor: '李四',
      contractorPhone: '13900139000',
      projectAddress: '江西省南昌市',
      openbankAddress: '某银行',
      accoutType: '1,3',
      openType: '1',
      accountDatumList: [1, 2],
      reason: '测试理由'
    },
    attaches: []
  })
  vi.spyOn(projectBidApi, 'saveAccountBusiApi').mockResolvedValue(20)
  vi.spyOn(projectBidApi, 'submitAccountBusiApi').mockResolvedValue({ success: true })

  // 项目进度登记（/busi/projectProgress/*）
  vi.spyOn(projectBidApi, 'getProjectProgressInfoApi').mockResolvedValue({
    wfBaseMsg: { wfInstId: 30, wfId: 3, wfTitle: '测试项目_张三_项目进度登记', importance: '1' },
    stmProjectProgressExtend: {
      wfInstId: 30,
      projectId: 7,
      projectName: '测试项目',
      completeProducation: 1000,
      remark: '进度正常'
    },
    attachList: []
  })
  vi.spyOn(projectBidApi, 'saveProjectProgressApi').mockResolvedValue(30)
  vi.spyOn(projectBidApi, 'submitProjectProgressApi').mockResolvedValue({ success: true })

  // 在建项目选单与详情（/project/build/*）
  vi.spyOn(projectBidApi, 'getBuildProjectDetailApi').mockResolvedValue({
    projectBase: {
      projectId: 7,
      projectName: '测试项目',
      bidDate: 1746921600000,
      bidPrice: 500,
      contractor: '李四',
      contractorPhone: '13900139000',
      provinceName: '江西省',
      cityName: '南昌市'
    }
  })
  vi.spyOn(projectBidApi, 'pageBuildProjectSelectApi').mockResolvedValue({
    pageInfo: { list: [], total: 0, pageNo: 1, pageSize: 5, pages: 0 }
  })
  vi.spyOn(projectBidApi, 'listBuildRegistrantApi').mockResolvedValue([])

  // 数据字典
  vi.spyOn(dictApi, 'getDictValuesApi').mockImplementation((keyCode: string) => {
    if (keyCode === 'accountDatum') {
      return Promise.resolve([
        { keyValue: '1', valueName: '营业执照' },
        { keyValue: '2', valueName: '开户许可证' }
      ])
    }
    if (keyCode === 'openType') {
      return Promise.resolve([
        { keyValue: '1', valueName: '开户' },
        { keyValue: '2', valueName: '销户' }
      ])
    }
    if (keyCode === 'accountType') {
      return Promise.resolve([
        { keyValue: '1', valueName: '开户' },
        { keyValue: '3', valueName: '续户' },
        { keyValue: '10', valueName: '注销分公司' }
      ])
    }
    return Promise.resolve([])
  })

  // 流程公共接口（FlowShell 周边组件与动作控制器）
  vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
  vi.spyOn(instApi, 'finishTaskApi').mockResolvedValue({ success: true })
  vi.spyOn(instApi, 'cancelProcessApi').mockResolvedValue({ success: true })
  vi.spyOn(instApi, 'recallProcessApi').mockResolvedValue({ success: true })
  vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
    list: [],
    total: 0,
    pageNo: 1,
    pageSize: 10,
    pages: 0
  })
  vi.spyOn(instApi, 'getRefundableActApi').mockResolvedValue([])
  vi.spyOn(instApi, 'listBidProcApi').mockResolvedValue([])
  vi.spyOn(instApi, 'listProjectProcApi').mockResolvedValue([])
  vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
    list: [],
    total: 0,
    pageNo: 1,
    pageSize: 10,
    pages: 0
  })
  vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([])
}

/** 审批办理态查询参数（当前登录者为处理人） */
function setApprovalQuery() {
  routeQuery.wfInstId = '10'
  routeQuery.procInstId = '50'
  routeQuery.tacheCode = 'leaderCheck'
  routeQuery.userId = '202'
  routeQuery.taskId = '99'
}

/** 归档态查询参数 */
function setArchivedQuery() {
  routeQuery.wfInstId = '10'
  routeQuery.isH = '1'
}

/** 查找动作栏按钮 */
function findButton(wrapper: ReturnType<typeof mount>, text: string) {
  return wrapper.findAll('button').find((btn) => btn.text().includes(text))
}

describe('外经证开具/注销、开销续户与项目进度登记四表单视图（T-0051 分片 D）', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const key of Object.keys(routeQuery)) delete routeQuery[key]
    setupApiMocks()
  })

  /* ------------------------------------------------------------------ */
  /* 一、外地经营证明开具（ForeignBusiCertView.vue）                      */
  /* ------------------------------------------------------------------ */
  describe('外地经营证明开具申请（ForeignBusiCertView）', () => {
    it('新建态：渲染填写中徽标与保存/提交按钮，无回退/调度按钮', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser()

      const wrapper = mount(ForeignBusiCertView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('填写中')
      expect(wrapper.text()).toContain('外地经营证明审批申请')

      const actionText = wrapper.find('.form-actions').text()
      expect(actionText).toContain('保存')
      expect(actionText).toContain('提交')
      expect(actionText).not.toContain('回退')
      expect(actionText).not.toContain('撤回')
    })

    it('审批办理态：渲染待办理徽标、审批意见框与回退/提交按钮，无保存按钮', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser({ userId: 202, userName: '李领导' })
      setApprovalQuery()

      const wrapper = mount(ForeignBusiCertView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('待办理')
      expect(wrapper.find('#section-opinion').exists()).toBe(true)

      const actionText = wrapper.find('.form-actions').text()
      expect(actionText).toContain('回退')
      expect(actionText).toContain('提交')
      expect(actionText).not.toContain('保存')
    })

    it('归档态：徽标已归档且无任何业务操作按钮', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser()
      setArchivedQuery()

      const wrapper = mount(ForeignBusiCertView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('已归档')
      const actionText = wrapper.find('.form-actions').text()
      expect(actionText).not.toContain('保存')
      expect(actionText).not.toContain('回退')
      expect(actionText).not.toContain('撤销')
    })

    it('提交：载荷含 furtherOper 子实体（wfCode 与 bidDate 毫秒时间戳）与 wfBaseMsg', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser()

      const wrapper = mount(ForeignBusiCertView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const vm = wrapper.vm as unknown as ViewVm
      vm.form.projectName = '测试项目'
      vm.form.projectId = 7
      vm.form.bidDate = '2026-05-01'
      vm.form.applyPrice = '1000'
      vm.form.bidPrice = '500'
      vm.form.contractor = '李四'
      vm.form.contractorPhone = '13900139000'
      vm.form.address = '江西省南昌市'

      const submitBtn = findButton(wrapper, '提交')
      await submitBtn!.trigger('click')
      await flushPromises()

      expect(projectBidApi.submitFurtherOperApi).toHaveBeenCalled()
      const payload = vi.mocked(projectBidApi.submitFurtherOperApi).mock
        .calls[0][0] as unknown as Record<string, Record<string, unknown>>
      expect(payload.furtherOper.wfCode).toBe('furtherOper')
      expect(payload.furtherOper.projectId).toBe(7)
      expect(payload.furtherOper.applyPrice).toBe('1000')
      expect(typeof payload.furtherOper.bidDate).toBe('number')
      expect(payload.furtherOper.bidDate).toBe(new Date('2026-05-01').getTime())
      expect(payload.wfBaseMsg.wfTitle).toBe('张三_测试项目_外地经营证明审批申请')
      expect(payload.wfBaseMsg.importance).toBe('1')
      expect(payload.projectName).toBe('测试项目')
      // 旧代码该表单无附件上传区，载荷不含附件键
      expect(payload.attachs).toBeUndefined()
      expect(payload.attaches).toBeUndefined()
    })

    it('保存：触发保存接口并在保存后回写 wfInstId 重取详情', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser()

      const wrapper = mount(ForeignBusiCertView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const saveBtn = findButton(wrapper, '保存')
      await saveBtn!.trigger('click')
      await flushPromises()

      expect(projectBidApi.saveFurtherOperApi).toHaveBeenCalled()
      const payload = vi.mocked(projectBidApi.saveFurtherOperApi).mock
        .calls[0][0] as unknown as Record<string, Record<string, unknown>>
      expect(payload.furtherOper.wfCode).toBe('furtherOper')
      expect(payload.wfBaseMsg.wfTitle).toContain('外地经营证明审批申请')

      const vm = wrapper.vm as unknown as ViewVm
      // 保存后回写 wfInstId 并重取详情，最终值以后端回写为准（旧 onSave:516-517）
      expect(String(vm.form.wfInstId)).toBe('10')
      // 新建态初始不请求详情；保存后 getBusiCert 重取 1 次（旧 onSave:517）
      expect(projectBidApi.getFurtherOperInfoApi).toHaveBeenCalledTimes(1)
      // 重取后回填项目信息（getProjectMsg）
      expect(vm.form.address).toBe('江西省南昌市')
    })

    it('projectName 必选拦截：未选项目提交被阻断且不调用提交接口', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser()

      const wrapper = mount(ForeignBusiCertView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const warningSpy = vi.spyOn(ElMessage, 'warning')
      const submitBtn = findButton(wrapper, '提交')
      await submitBtn!.trigger('click')
      await flushPromises()

      expect(warningSpy).toHaveBeenCalledWith('请选择项目！')
      expect(projectBidApi.submitFurtherOperApi).not.toHaveBeenCalled()
    })

    it('在建项目选单回填：confirm 后回填 projectId/projectName/bidDate/bidPrice/contractor/contractorPhone/address', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser()

      const wrapper = mount(ForeignBusiCertView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const vm = wrapper.vm as unknown as ViewVm
      vm.projectSelectVisible = true
      await flushPromises()

      const modal = wrapper.findComponent(BuildProjectSelectModal)
      expect(modal.exists()).toBe(true)
      expect(modal.props('flag')).toBe(3)

      await modal.vm.$emit('confirm', {
        projectId: 7,
        projectName: '南昌测试项目',
        bidDate: 1746921600000,
        bidPrice: 3200,
        contractor: '李四',
        contractorPhone: '13900139000',
        provinceName: '江西省',
        cityName: '南昌市'
      })
      await flushPromises()

      expect(vm.form.projectId).toBe(7)
      expect(vm.form.projectName).toBe('南昌测试项目')
      expect(vm.form.bidDate).toBe(1746921600000)
      expect(vm.form.bidPrice).toBe(3200)
      expect(vm.form.contractor).toBe('李四')
      expect(vm.form.contractorPhone).toBe('13900139000')
      expect(vm.form.address).toBe('江西省南昌市')
      expect(vm.projectSelectVisible).toBe(false)
    })
  })

  /* ------------------------------------------------------------------ */
  /* 二、外地经营证明注销（ForeignBusiCancelView.vue）                    */
  /* ------------------------------------------------------------------ */
  describe('外地经营证明注销申请（ForeignBusiCancelView）', () => {
    it('新建态：渲染填写中徽标与保存/提交按钮', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser()

      const wrapper = mount(ForeignBusiCancelView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('填写中')
      expect(wrapper.text()).toContain('外地经营证明注销审批申请')

      const actionText = wrapper.find('.form-actions').text()
      expect(actionText).toContain('保存')
      expect(actionText).toContain('提交')
    })

    it('审批办理态：渲染回退与调度提交按钮', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser({ userId: 202, userName: '李领导' })
      setApprovalQuery()

      const wrapper = mount(ForeignBusiCancelView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('待办理')
      const actionText = wrapper.find('.form-actions').text()
      expect(actionText).toContain('回退')
      expect(actionText).toContain('提交')
      expect(actionText).not.toContain('保存')
    })

    it('归档态：徽标已归档且无业务操作按钮', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser()
      setArchivedQuery()

      const wrapper = mount(ForeignBusiCancelView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('已归档')
      const actionText = wrapper.find('.form-actions').text()
      expect(actionText).not.toContain('保存')
      expect(actionText).not.toContain('回退')
    })

    it('提交：furtherOper 子实体 wfCode 为 furtherOperCancel，wfBaseMsg 标题带注销后缀', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser()

      const wrapper = mount(ForeignBusiCancelView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const vm = wrapper.vm as unknown as ViewVm
      vm.form.projectName = '测试项目'
      vm.form.projectId = 7
      vm.form.bidDate = '2026-05-01'
      vm.form.applyPrice = '1000'
      vm.form.bidPrice = '500'
      vm.form.contractor = '李四'
      vm.form.contractorPhone = '13900139000'
      vm.form.address = '江西省南昌市'

      const submitBtn = findButton(wrapper, '提交')
      await submitBtn!.trigger('click')
      await flushPromises()

      expect(projectBidApi.submitFurtherOperApi).toHaveBeenCalled()
      const payload = vi.mocked(projectBidApi.submitFurtherOperApi).mock
        .calls[0][0] as unknown as Record<string, Record<string, unknown>>
      expect(payload.furtherOper.wfCode).toBe('furtherOperCancel')
      expect(typeof payload.furtherOper.bidDate).toBe('number')
      expect(payload.wfBaseMsg.wfTitle).toBe('张三_测试项目_外地经营证明注销审批申请')
    })

    it('projectName 必选拦截：未选项目提交被阻断', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser()

      const wrapper = mount(ForeignBusiCancelView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const warningSpy = vi.spyOn(ElMessage, 'warning')
      const submitBtn = findButton(wrapper, '提交')
      await submitBtn!.trigger('click')
      await flushPromises()

      expect(warningSpy).toHaveBeenCalledWith('请选择项目！')
      expect(projectBidApi.submitFurtherOperApi).not.toHaveBeenCalled()
    })

    it('在建项目选单回填：confirm 后回填项目基础信息', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser()

      const wrapper = mount(ForeignBusiCancelView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const vm = wrapper.vm as unknown as ViewVm
      vm.projectSelectVisible = true
      await flushPromises()

      const modal = wrapper.findComponent(BuildProjectSelectModal)
      await modal.vm.$emit('confirm', {
        projectId: 9,
        projectName: '注销项目',
        bidDate: 1746921600000,
        bidPrice: 800,
        contractor: '王五',
        contractorPhone: '13700137000',
        provinceName: '江西省',
        cityName: '南昌市'
      })
      await flushPromises()

      expect(vm.form.projectId).toBe(9)
      expect(vm.form.projectName).toBe('注销项目')
      expect(vm.form.address).toBe('江西省南昌市')
      expect(vm.form.contractor).toBe('王五')
    })
  })

  /* ------------------------------------------------------------------ */
  /* 三、项目开销续户（AccountBusiView.vue）                              */
  /* ------------------------------------------------------------------ */
  describe('项目开销续户申请（AccountBusiView）', () => {
    it('新建态：渲染填写中徽标与保存/提交按钮及三组多选字典', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser()

      const wrapper = mount(AccountBusiView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('填写中')
      expect(wrapper.text()).toContain('项目开销续户申请')
      expect(wrapper.text()).toContain('流程类型')
      expect(wrapper.text()).toContain('开户类型')
      expect(wrapper.text()).toContain('所需资料(原件)')

      const actionText = wrapper.find('.form-actions').text()
      expect(actionText).toContain('保存')
      expect(actionText).toContain('提交')
      expect(actionText).not.toContain('回退')
    })

    it('审批办理态：渲染回退与调度提交按钮', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser({ userId: 202, userName: '李领导' })
      setApprovalQuery()

      const wrapper = mount(AccountBusiView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('待办理')
      const actionText = wrapper.find('.form-actions').text()
      expect(actionText).toContain('回退')
      expect(actionText).toContain('提交')
      expect(actionText).not.toContain('保存')
    })

    it('归档态：徽标已归档且无业务操作按钮', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser()
      setArchivedQuery()

      const wrapper = mount(AccountBusiView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('已归档')
      const actionText = wrapper.find('.form-actions').text()
      expect(actionText).not.toContain('保存')
      expect(actionText).not.toContain('回退')
    })

    it('提交：载荷含 accoutBusi 业务体（accoutType/openType 多选转字符串）与 wfBaseMsg、attaches', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser()

      const wrapper = mount(AccountBusiView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const vm = wrapper.vm as unknown as ViewVm
      vm.form.accoutTypeList = ['1', '3']
      vm.form.projectName = '测试项目'
      vm.form.projectId = 7
      vm.form.bidDate = '2026-05-01'
      vm.form.bidPrice = '500'
      vm.form.projectAddress = '江西省南昌市'
      vm.form.contractor = '李四'
      vm.form.contractorPhone = '13900139000'
      vm.form.openbankAddress = '某银行'
      vm.form.openTypeList = ['1']
      vm.form.accountDatumList = ['1', '2']

      const submitBtn = findButton(wrapper, '提交')
      await submitBtn!.trigger('click')
      await flushPromises()

      expect(projectBidApi.submitAccountBusiApi).toHaveBeenCalled()
      const payload = vi.mocked(projectBidApi.submitAccountBusiApi).mock
        .calls[0][0] as unknown as Record<string, Record<string, unknown>>
      expect(payload.accoutBusi.accoutType).toBe('1,3')
      expect(payload.accoutBusi.openType).toBe('1')
      expect(payload.accoutBusi.accountDatumList).toEqual([1, 2])
      expect(payload.accoutBusi.accoutTypeList).toBeUndefined()
      expect(payload.accoutBusi.openTypeList).toBeUndefined()
      expect(payload.accoutBusi.applyManName).toBeUndefined()
      expect(payload.accoutBusi.applyDate).toBeUndefined()
      expect(payload.accoutBusi.projectName).toBe('测试项目')
      expect(payload.wfBaseMsg.wfTitle).toBe('张三_测试项目_开户、续户申请')
      expect(payload.attaches).toEqual([])
    })

    it('保存：触发保存接口并回写 wfInstId', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser()

      const wrapper = mount(AccountBusiView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const saveBtn = findButton(wrapper, '保存')
      await saveBtn!.trigger('click')
      await flushPromises()

      expect(projectBidApi.saveAccountBusiApi).toHaveBeenCalled()
      const vm = wrapper.vm as unknown as ViewVm
      expect(vm.form.wfInstId).toBe('20')
    })

    it('projectName 必选拦截：流程类型已选但未选项目时提交被阻断', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser()

      const wrapper = mount(AccountBusiView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const vm = wrapper.vm as unknown as ViewVm
      vm.form.accoutTypeList = ['1']

      const warningSpy = vi.spyOn(ElMessage, 'warning')
      const submitBtn = findButton(wrapper, '提交')
      await submitBtn!.trigger('click')
      await flushPromises()

      expect(warningSpy).toHaveBeenCalledWith('项目不能为空')
      expect(projectBidApi.submitAccountBusiApi).not.toHaveBeenCalled()
    })

    it('注销分公司分支：accoutTypeList 含 10 时跳过开户银行所在地等三项补充校验', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser()

      const wrapper = mount(AccountBusiView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const vm = wrapper.vm as unknown as ViewVm
      vm.form.accoutTypeList = ['10']
      vm.form.projectName = '测试项目'
      vm.form.bidDate = '2026-05-01'
      vm.form.bidPrice = '500'
      vm.form.projectAddress = '江西省南昌市'
      vm.form.contractor = '李四'
      vm.form.contractorPhone = '13900139000'
      // 故意不填开户银行所在地/开户类型/所需资料

      const submitBtn = findButton(wrapper, '提交')
      await submitBtn!.trigger('click')
      await flushPromises()

      expect(projectBidApi.submitAccountBusiApi).toHaveBeenCalled()
    })

    it('非注销分公司分支：未填开户银行所在地时提交被拦截', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser()

      const wrapper = mount(AccountBusiView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const vm = wrapper.vm as unknown as ViewVm
      vm.form.accoutTypeList = ['1']
      vm.form.projectName = '测试项目'
      vm.form.bidDate = '2026-05-01'
      vm.form.bidPrice = '500'
      vm.form.projectAddress = '江西省南昌市'
      vm.form.contractor = '李四'
      vm.form.contractorPhone = '13900139000'
      vm.form.openTypeList = ['1']
      vm.form.accountDatumList = ['1']

      const warningSpy = vi.spyOn(ElMessage, 'warning')
      const submitBtn = findButton(wrapper, '提交')
      await submitBtn!.trigger('click')
      await flushPromises()

      expect(warningSpy).toHaveBeenCalledWith('请填写开户银行所在地！')
      expect(projectBidApi.submitAccountBusiApi).not.toHaveBeenCalled()
    })

    it('万元金额五位数提示：bidPrice 达到 10000 时弹窗展示', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser()

      const wrapper = mount(AccountBusiView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const dialog = wrapper.findComponent(WanAmountTipDialog)
      expect(dialog.props('visible')).toBe(false)

      const vm = wrapper.vm as unknown as ViewVm
      vm.form.bidPrice = '20000'
      await flushPromises()

      expect(dialog.props('visible')).toBe(true)
      expect(dialog.text()).toContain('万元')

      await dialog.vm.$emit('confirm')
      await flushPromises()
      expect(dialog.props('visible')).toBe(false)
    })

    it('提交需人工选人：确认处理人后载荷业务体与 wfBaseMsg 均携带 nextStaffId', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser()

      vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(true)

      const wrapper = mount(AccountBusiView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const vm = wrapper.vm as unknown as ViewVm
      vm.form.accoutTypeList = ['1']
      vm.form.projectName = '测试项目'
      vm.form.bidDate = '2026-05-01'
      vm.form.bidPrice = '500'
      vm.form.projectAddress = '江西省南昌市'
      vm.form.contractor = '李四'
      vm.form.contractorPhone = '13900139000'
      vm.form.openbankAddress = '某银行'
      vm.form.openTypeList = ['1']
      vm.form.accountDatumList = ['1']

      const submitBtn = findButton(wrapper, '提交')
      await submitBtn!.trigger('click')
      await flushPromises()

      const dealManDialog = wrapper.findComponent(SelDealManDialog)
      expect(dealManDialog.exists()).toBe(true)
      await dealManDialog.vm.$emit('confirm', { staffId: 202, staffName: '李领导' })
      await flushPromises()

      expect(projectBidApi.submitAccountBusiApi).toHaveBeenCalled()
      const payload = vi.mocked(projectBidApi.submitAccountBusiApi).mock
        .calls[0][0] as unknown as Record<string, Record<string, unknown>>
      expect(payload.accoutBusi.nextStaffId).toBe(202)
      expect(payload.wfBaseMsg.nextStaffId).toBe(202)
    })

    it('在建项目选单回填：confirm 后回填项目基础信息（flag=6）', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser()

      const wrapper = mount(AccountBusiView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const vm = wrapper.vm as unknown as ViewVm
      vm.projectSelectVisible = true
      await flushPromises()

      const modal = wrapper.findComponent(BuildProjectSelectModal)
      expect(modal.props('flag')).toBe(6)

      await modal.vm.$emit('confirm', {
        projectId: 7,
        projectName: '南昌测试项目',
        bidDate: 1746921600000,
        bidPrice: 3200,
        contractor: '李四',
        contractorPhone: '13900139000',
        provinceName: '江西省',
        cityName: '南昌市'
      })
      await flushPromises()

      expect(vm.form.projectId).toBe(7)
      expect(vm.form.projectName).toBe('南昌测试项目')
      expect(vm.form.bidPrice).toBe(3200)
      expect(vm.form.projectAddress).toBe('江西省南昌市')
      expect(vm.form.contractor).toBe('李四')
    })
  })

  /* ------------------------------------------------------------------ */
  /* 四、项目进度登记（ProjectProgressRegistrationView.vue）              */
  /* ------------------------------------------------------------------ */
  describe('项目进度登记（ProjectProgressRegistrationView）', () => {
    it('新建态：渲染填写中徽标与保存/提交按钮', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser()

      const wrapper = mount(ProjectProgressRegistrationView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('填写中')
      expect(wrapper.text()).toContain('项目进度登记')
      expect(wrapper.text()).toContain('上报计量产值(元)')

      const actionText = wrapper.find('.form-actions').text()
      expect(actionText).toContain('保存')
      expect(actionText).toContain('提交')
      expect(actionText).not.toContain('回退')
    })

    it('审批办理态：渲染回退与调度提交按钮', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser({ userId: 202, userName: '李领导' })
      setApprovalQuery()

      const wrapper = mount(ProjectProgressRegistrationView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('待办理')
      const actionText = wrapper.find('.form-actions').text()
      expect(actionText).toContain('回退')
      expect(actionText).toContain('提交')
      expect(actionText).not.toContain('保存')
    })

    it('归档态：徽标已归档且无业务操作按钮', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser()
      setArchivedQuery()

      const wrapper = mount(ProjectProgressRegistrationView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('已归档')
      const actionText = wrapper.find('.form-actions').text()
      expect(actionText).not.toContain('保存')
      expect(actionText).not.toContain('回退')
    })

    it('提交：载荷含 stmProjectProgressExtend 业务体（wfCode）与 wfBaseMsg、attachList', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser()

      const wrapper = mount(ProjectProgressRegistrationView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const vm = wrapper.vm as unknown as ViewVm
      vm.form.projectName = '测试项目'
      vm.form.projectId = 7
      vm.form.completeProducation = '1000'
      vm.form.remark = '进度正常'

      const submitBtn = findButton(wrapper, '提交')
      await submitBtn!.trigger('click')
      await flushPromises()

      expect(projectBidApi.submitProjectProgressApi).toHaveBeenCalled()
      const payload = vi.mocked(projectBidApi.submitProjectProgressApi).mock
        .calls[0][0] as unknown as Record<string, Record<string, unknown>>
      expect(payload.stmProjectProgressExtend.wfCode).toBe('ProjectProgressRegistration')
      expect(payload.stmProjectProgressExtend.projectName).toBe('测试项目')
      expect(payload.stmProjectProgressExtend.completeProducation).toBe('1000')
      expect(payload.stmProjectProgressExtend.remark).toBe('进度正常')
      expect(payload.stmProjectProgressExtend.applyManName).toBeUndefined()
      expect(payload.stmProjectProgressExtend.applyDate).toBeUndefined()
      expect(payload.wfBaseMsg.wfTitle).toBe('测试项目_张三_项目进度登记')
      expect(payload.wfBaseMsg.isHide).toBe('0')
      expect(payload.attachList).toEqual([])
    })

    it('保存：触发保存接口并回写 wfInstId', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser()

      const wrapper = mount(ProjectProgressRegistrationView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const saveBtn = findButton(wrapper, '保存')
      await saveBtn!.trigger('click')
      await flushPromises()

      expect(projectBidApi.saveProjectProgressApi).toHaveBeenCalled()
      const vm = wrapper.vm as unknown as ViewVm
      expect(vm.form.wfInstId).toBe('30')
    })

    it('必填拦截：未填写上报计量产值时提交被阻断', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser()

      const wrapper = mount(ProjectProgressRegistrationView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const warningSpy = vi.spyOn(ElMessage, 'warning')
      const submitBtn = findButton(wrapper, '提交')
      await submitBtn!.trigger('click')
      await flushPromises()

      expect(warningSpy).toHaveBeenCalledWith('请填写完成产值')
      expect(projectBidApi.submitProjectProgressApi).not.toHaveBeenCalled()
    })

    it('在建项目选单回填：confirm 后回填 projectId/projectName/projectCode（flag=2）', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser()

      const wrapper = mount(ProjectProgressRegistrationView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const vm = wrapper.vm as unknown as ViewVm
      vm.projectSelectVisible = true
      await flushPromises()

      const modal = wrapper.findComponent(BuildProjectSelectModal)
      expect(modal.props('flag')).toBe(2)

      await modal.vm.$emit('confirm', {
        projectId: 7,
        projectName: '南昌测试项目',
        projectCode: 'XM2026001'
      })
      await flushPromises()

      expect(vm.form.projectId).toBe(7)
      expect(vm.form.projectName).toBe('南昌测试项目')
      expect(vm.form.projectCode).toBe('XM2026001')
    })
  })

  /* ------------------------------------------------------------------ */
  /* 五、跨表单共性流程行为                                              */
  /* ------------------------------------------------------------------ */
  describe('共性流程行为', () => {
    it('提交需人工选人时调起 SelDealManDialog（checkManTask=true）', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser()

      vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(true)

      const wrapper = mount(ForeignBusiCertView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const vm = wrapper.vm as unknown as ViewVm
      vm.form.projectName = '测试项目'
      vm.form.projectId = 7
      vm.form.bidDate = '2026-05-01'
      vm.form.applyPrice = '1000'
      vm.form.bidPrice = '500'
      vm.form.contractor = '李四'
      vm.form.contractorPhone = '13900139000'
      vm.form.address = '江西省南昌市'

      const submitBtn = findButton(wrapper, '提交')
      await submitBtn!.trigger('click')
      await flushPromises()

      expect(instApi.checkManTaskApi).toHaveBeenCalled()
      const controllerVm = wrapper.vm as unknown as {
        actionController: { selDealManVisible: Ref<boolean> }
      }
      expect(controllerVm.actionController.selDealManVisible.value).toBe(true)
      expect(projectBidApi.submitFurtherOperApi).not.toHaveBeenCalled()
    })

    it('可撤回态：渲染撤回按钮并触发撤回确认', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser()

      routeQuery.wfInstId = '10'
      routeQuery.procInstId = '50'
      routeQuery.tacheCode = 'leaderCheck'
      routeQuery.taskId = '99'

      vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as unknown as MessageBoxData)

      const wrapper = mount(ForeignBusiCertView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const recallBtn = findButton(wrapper, '撤回')
      expect(recallBtn).toBeDefined()
      await recallBtn!.trigger('click')
      await flushPromises()

      expect(ElMessageBox.confirm).toHaveBeenCalled()
      expect(instApi.recallProcessApi).toHaveBeenCalledWith({ taskId: '99' })
    })

    it('防回归：开销续户回填去除后端 List.toString() 空格，跨单切换重置旧单状态', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = makeUser()
      routeQuery.wfInstId = '88'
      vi.spyOn(projectBidApi, 'getAccountBusiInfoApi').mockResolvedValueOnce({
        wfBaseMsg: { wfInstId: 88, wfId: 6, wfTitle: '张三_项目A_开户申请' },
        accoutBusi: {
          applyMan: 101,
          applyManName: '张三',
          projectName: '项目A',
          accoutType: '1, 3',
          openType: '1, 2',
          accountDatumList: ['1', ' 2']
        },
        attaches: []
      })

      const wrapper = mount(AccountBusiView, { global: { plugins: [ElementPlus] } })
      await flushPromises()
      const vm = wrapper.vm as unknown as ViewVm
      expect(vm.form.accoutTypeList).toEqual(['1', '3'])
      expect(vm.form.openTypeList).toEqual(['1', '2'])
      expect(vm.form.accountDatumList).toEqual(['1', '2'])

      // 切换至新建态（清空 wfInstId）：旧单数据完整重置
      delete routeQuery.wfInstId
      await flushPromises()
      expect(vm.form.projectName).toBe('')
      expect(vm.form.accoutTypeList).toEqual([])
    })
  })
})
