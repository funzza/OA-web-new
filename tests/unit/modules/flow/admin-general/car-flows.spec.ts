import { describe, it, expect, vi, beforeEach } from 'vitest'
import { reactive } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import UseCarApplyView from '@/modules/flow/admin-general/views/UseCarApplyView.vue'
import CarSpottingView from '@/modules/flow/admin-general/views/CarSpottingView.vue'
import { flowAdminGeneralRoutes } from '@/modules/flow/admin-general/routes'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import type { UploadedFileItem } from '@/api/file'
import * as carApi from '@/api/flow/admin-general'
import * as instApi from '@/api/flow/inst'
import * as orgApi from '@/api/sys/org'
import * as staffApi from '@/api/staff'
import {
  buildCarSpottingPayload,
  buildUseCarPayload,
  checkUseCarBeginTimeLink,
  checkUseCarEndTimeLink,
  checkUseCarExpectBackTimeLink,
  validateCarSpottingForm,
  validateUseCarForm
} from '@/modules/flow/admin-general/composables/carFlowsPure'
import type { CarSpottingFormModel, UseCarFormModel } from '@/modules/flow/admin-general/types'
import { toTimestampMs } from '@/modules/flow/admin-general/utils/adminGeneralPure'

interface UseCarVm {
  form: UseCarFormModel
  useTypeList: Array<{ keyValue: string | number; valueName: string }>
  carList: Array<{ carId?: number | string; carNo?: string }>
  actionController: {
    selDealManVisible: { value: boolean }
    handleStaffConfirmed: (staff: { staffId?: number | string }) => void
  }
}

interface CarSpottingVm {
  form: CarSpottingFormModel
  attaches: UploadedFileItem[]
  defWfTitle: string
  subCompanyOptions: Array<{ label: string; value: string }>
  actionController: {
    selDealManVisible: { value: boolean }
    handleStaffConfirmed: (staff: { staffId?: number | string }) => void
  }
}

const routeQuery = reactive<Record<string, string>>({})
const routerBackMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: routerBackMock, push: vi.fn(), replace: vi.fn() })
}))

/** 构造用车申请表单模型（默认新建态空值） */
function createUseCarForm(overrides: Partial<UseCarFormModel> = {}): UseCarFormModel {
  return {
    wfInstId: null,
    wfId: null,
    wfTitle: '',
    importance: '1',
    nextStaffId: null,
    carId: '',
    carNo: '',
    useType: '',
    useTypeName: '',
    destination: '',
    beginTime: '',
    expectBackTime: '',
    endTime: '',
    beginMiles: '',
    endMiles: '',
    miles: '',
    applyMan: 101,
    applyManName: '张三',
    applyDate: '2026-01-01',
    useReason: '',
    ...overrides
  }
}

/** 构造车辆调配申请表单模型（默认新建态空值） */
function createCarSpottingForm(
  overrides: Partial<CarSpottingFormModel> = {}
): CarSpottingFormModel {
  return {
    nextStaffId: null,
    wfInstId: null,
    wfId: null,
    wfTitle: '',
    importance: '1',
    isHide: '0',
    applyManName: '张三',
    applyMan: 101,
    applyDate: '2026-01-01',
    orgName: '技术部',
    borrower: '',
    recipient: '',
    original: '',
    originalName: '',
    originalCompany: '',
    originalProject: '',
    originalProjectId: '',
    handoverTime: '',
    destination: '',
    destinationName: '',
    destinationCompany: '',
    destinationProject: '',
    destinationProjectId: '',
    licensePlate: '',
    annualInspectionTime: '',
    durationInsurance: '',
    violationNumber: '',
    remark: '',
    ...overrides
  }
}

/** 已填妥校验的车辆调配表单（original/destination 均取公司总部，避开条件分支） */
function createValidCarSpottingForm(
  overrides: Partial<CarSpottingFormModel> = {}
): CarSpottingFormModel {
  return createCarSpottingForm({
    borrower: '李四',
    recipient: '王五',
    original: 1,
    destination: 1,
    handoverTime: '2026-03-05',
    licensePlate: '闽A12345',
    annualInspectionTime: '2026-06-01',
    durationInsurance: '2026-07-01',
    violationNumber: 0,
    remark: '项目借调',
    ...overrides
  })
}

const carList = [
  { carId: 66, carNo: '闽A12345' },
  { carId: 77, carNo: '闽B66890' }
]

describe('车辆类流程纯函数 (carFlowsPure)', () => {
  describe('用车申请载荷组装 (buildUseCarPayload，旧 UseCarApply.vue:554-589)', () => {
    it('carUse 键集完整（模型去掉 applyManName/applyDate），日期转毫秒时间戳', () => {
      const form = createUseCarForm({
        wfInstId: 10,
        wfId: 1,
        wfTitle: '张三_接客户_用车申请',
        useType: '2',
        useTypeName: '外出办事',
        destination: '南昌西站',
        beginTime: '2026-03-01',
        expectBackTime: '2026-03-02',
        endTime: '2026-03-03',
        beginMiles: 100,
        endMiles: 200,
        miles: 100,
        useReason: '接客户'
      })
      const payload = buildUseCarPayload(form, carList)

      expect(Object.keys(payload.carUse).sort()).toEqual(
        [
          'applyMan',
          'beginMiles',
          'beginTime',
          'carId',
          'carNo',
          'destination',
          'endMiles',
          'endTime',
          'expectBackTime',
          'importance',
          'miles',
          'nextStaffId',
          'useReason',
          'useType',
          'useTypeName',
          'wfId',
          'wfInstId',
          'wfTitle'
        ].sort()
      )
      expect(payload.carUse.applyManName).toBeUndefined()
      expect(payload.carUse.applyDate).toBeUndefined()
      expect(payload.carUse.beginTime).toBe(toTimestampMs('2026-03-01'))
      expect(payload.carUse.expectBackTime).toBe(toTimestampMs('2026-03-02'))
      expect(payload.carUse.endTime).toBe(toTimestampMs('2026-03-03'))
      expect(payload.wfBaseMsg).toEqual({
        wfInstId: 10,
        wfId: 1,
        wfTitle: '张三_接客户_用车申请',
        importance: '1',
        nextStaffId: null
      })
    })

    it('carId 命中车辆列表时回填 carNo，未命中保持原值', () => {
      const matched = buildUseCarPayload(createUseCarForm({ carId: 66, carNo: '' }), carList)
      expect(matched.carUse.carNo).toBe('闽A12345')

      const unmatched = buildUseCarPayload(
        createUseCarForm({ carId: 99, carNo: '闽C00001' }),
        carList
      )
      expect(unmatched.carUse.carNo).toBe('闽C00001')

      const noCar = buildUseCarPayload(createUseCarForm({ carId: '', carNo: '' }), carList)
      expect(noCar.carUse.carNo).toBe('')
    })

    it('nextStaffId 入参覆盖表单值并同步进 wfBaseMsg', () => {
      const payload = buildUseCarPayload(createUseCarForm(), carList, 555)
      expect(payload.carUse.nextStaffId).toBe(555)
      expect(payload.wfBaseMsg.nextStaffId).toBe(555)
    })

    it('空日期转空串（旧 util.formatTimeStamp 空值语义）', () => {
      const payload = buildUseCarPayload(createUseCarForm(), carList)
      expect(payload.carUse.beginTime).toBe('')
      expect(payload.carUse.expectBackTime).toBe('')
      expect(payload.carUse.endTime).toBe('')
    })
  })

  describe('用车申请提交校验 (validateUseCarForm，旧 UseCarApply.vue:603-629)', () => {
    it('按必填顺序返回对应旧文案', () => {
      expect(validateUseCarForm(createUseCarForm())).toBe('请选择申请用途')
      expect(validateUseCarForm(createUseCarForm({ useType: '2' }))).toBe('目的地不能为空')
      expect(validateUseCarForm(createUseCarForm({ useType: '2', destination: '南昌西站' }))).toBe(
        '请选择出发时间'
      )
      expect(
        validateUseCarForm(
          createUseCarForm({ useType: '2', destination: '南昌西站', beginTime: '2026-03-01' })
        )
      ).toBe('请选择预计返回时间')
      expect(
        validateUseCarForm(
          createUseCarForm({
            useType: '2',
            destination: '南昌西站',
            beginTime: '2026-03-01',
            expectBackTime: '2026-03-02'
          })
        )
      ).toBe('用车事由不能为空')
    })

    it('多错误并存时按旧 form 声明序取首条：里程校验先于用车事由', () => {
      // 旧 validateForm 按声明序：beginMiles(is_positive) 先于 useReason(required)
      const base = {
        useType: '2',
        destination: '南昌西站',
        beginTime: '2026-03-01',
        expectBackTime: '2026-03-02',
        useReason: '',
        beginMiles: '-1'
      }
      expect(validateUseCarForm(createUseCarForm(base))).toBe('外出公里数必须为有效数字')
    })

    it('里程三项非空时须为有效数字，空值放行（旧 is_positive 语义）', () => {
      const base = {
        useType: '2',
        destination: '南昌西站',
        beginTime: '2026-03-01',
        expectBackTime: '2026-03-02',
        useReason: '接客户'
      }
      expect(validateUseCarForm(createUseCarForm({ ...base, beginMiles: 'abc' }))).toBe(
        '外出公里数必须为有效数字'
      )
      expect(validateUseCarForm(createUseCarForm({ ...base, beginMiles: '-1' }))).toBe(
        '外出公里数必须为有效数字'
      )
      expect(validateUseCarForm(createUseCarForm({ ...base, endMiles: '-2' }))).toBe(
        '返回公里数必须为有效数字'
      )
      expect(validateUseCarForm(createUseCarForm({ ...base, miles: '-8' }))).toBe(
        '实际用车公里数必须为有效数字'
      )
      // 空串与 0 按旧语义放行
      expect(validateUseCarForm(createUseCarForm({ ...base, beginMiles: '', miles: 0 }))).toBeNull()
      expect(
        validateUseCarForm(
          createUseCarForm({ ...base, beginMiles: 100, endMiles: 200, miles: 100 })
        )
      ).toBeNull()
    })
  })

  describe('用车申请日期联动校验（旧 UseCarApply.vue:340-368）', () => {
    it('beginTime 晚于 endTime 时报旧文案“开始时间不能晚于预计返回时间”', () => {
      expect(checkUseCarBeginTimeLink('2026-03-10', '2026-03-01')).toBe(
        '开始时间不能晚于预计返回时间'
      )
      expect(checkUseCarBeginTimeLink('2026-03-01', '2026-03-10')).toBeNull()
      expect(checkUseCarBeginTimeLink('', '2026-03-10')).toBeNull()
      expect(checkUseCarBeginTimeLink('2026-03-10', '')).toBeNull()
    })

    it('endTime 早于 beginTime 时报“返回时间不能早于开始时间”', () => {
      expect(checkUseCarEndTimeLink('2026-03-10', '2026-03-01')).toBe('返回时间不能早于开始时间')
      expect(checkUseCarEndTimeLink('2026-03-01', '2026-03-10')).toBeNull()
      expect(checkUseCarEndTimeLink('2026-03-10', '')).toBeNull()
    })

    it('expectBackTime 早于 beginTime 时报“预计返回时间不能早于开始时间”', () => {
      expect(checkUseCarExpectBackTimeLink('2026-03-10', '2026-03-01')).toBe(
        '预计返回时间不能早于开始时间'
      )
      expect(checkUseCarExpectBackTimeLink('2026-03-01', '2026-03-10')).toBeNull()
      expect(checkUseCarExpectBackTimeLink('2026-03-10', '')).toBeNull()
    })
  })

  describe('车辆调配申请载荷组装 (buildCarSpottingPayload，旧 CarSpotting.vue:815-852)', () => {
    it('键集 = 模型全部键删 applyDate 再加 wfCode，日期转毫秒时间戳，attaches 顶层透传', () => {
      const attaches: UploadedFileItem[] = [{ fileId: 1, fileName: '借调函.pdf' }]
      const form = createValidCarSpottingForm()
      const payload = buildCarSpottingPayload(form, attaches)

      expect(Object.keys(payload.carSpottingExtend).sort()).toEqual(
        [
          'annualInspectionTime',
          'applyMan',
          'applyManName',
          'borrower',
          'destination',
          'destinationCompany',
          'destinationName',
          'destinationProject',
          'destinationProjectId',
          'durationInsurance',
          'handoverTime',
          'importance',
          'isHide',
          'licensePlate',
          'nextStaffId',
          'orgName',
          'original',
          'originalCompany',
          'originalName',
          'originalProject',
          'originalProjectId',
          'recipient',
          'remark',
          'violationNumber',
          'wfCode',
          'wfId',
          'wfInstId',
          'wfTitle'
        ].sort()
      )
      expect(payload.carSpottingExtend.applyDate).toBeUndefined()
      expect(payload.carSpottingExtend.wfCode).toBe('carSpotting')
      expect(payload.carSpottingExtend.handoverTime).toBe(toTimestampMs('2026-03-05'))
      expect(payload.carSpottingExtend.annualInspectionTime).toBe(toTimestampMs('2026-06-01'))
      expect(payload.carSpottingExtend.durationInsurance).toBe(toTimestampMs('2026-07-01'))
      expect(payload.attaches).toEqual(attaches)
    })

    it('wfBaseMsg.wfTitle 取生成式（申请人姓名），wfCode 只在业务实体上', () => {
      const payload = buildCarSpottingPayload(createValidCarSpottingForm(), [], 777)
      // wfInstId/wfId 空值按 ?? undefined 收敛为缺省键（对齐 useHolidayForm 范式与旧 wfId 缺省行为）
      expect(payload.wfBaseMsg).toEqual({
        wfInstId: undefined,
        wfId: undefined,
        wfTitle: '张三_车辆调配用审批申请表',
        importance: '1',
        isHide: '0',
        nextStaffId: 777
      })
      expect(payload.carSpottingExtend.nextStaffId).toBe(777)
    })
  })

  describe('车辆调配申请提交校验 (validateCarSpottingForm，旧 CarSpotting.vue:920-983)', () => {
    it('13 步校验按旧顺序与文案逐条触发', () => {
      expect(validateCarSpottingForm(createCarSpottingForm())).toBe('请填写借用人！')
      expect(validateCarSpottingForm(createCarSpottingForm({ borrower: '李四' }))).toBe(
        '请填写接收人！'
      )
      expect(
        validateCarSpottingForm(createCarSpottingForm({ borrower: '李四', recipient: '王五' }))
      ).toBe('请选择车辆原所在地！')
      expect(
        validateCarSpottingForm(
          createCarSpottingForm({ borrower: '李四', recipient: '王五', original: 2 })
        )
      ).toBe('请选择车辆原所在分公司！')
      expect(
        validateCarSpottingForm(
          createCarSpottingForm({ borrower: '李四', recipient: '王五', original: 3 })
        )
      ).toBe('请选择车辆原所在项目部！')
      expect(
        validateCarSpottingForm(
          createCarSpottingForm({
            borrower: '李四',
            recipient: '王五',
            original: 2,
            originalCompany: '南昌分公司'
          })
        )
      ).toBe('请选择车辆调配目的地！')
      expect(
        validateCarSpottingForm(
          createCarSpottingForm({
            borrower: '李四',
            recipient: '王五',
            original: 2,
            originalCompany: '南昌分公司',
            destination: 2
          })
        )
      ).toBe('请选择车辆调配分公司！')
      expect(
        validateCarSpottingForm(
          createCarSpottingForm({
            borrower: '李四',
            recipient: '王五',
            original: 2,
            originalCompany: '南昌分公司',
            destination: 3
          })
        )
      ).toBe('请选择车辆调配项目部！')
      expect(validateCarSpottingForm(createValidCarSpottingForm({ handoverTime: '' }))).toBe(
        '请填写交接时间！'
      )
      expect(validateCarSpottingForm(createValidCarSpottingForm({ licensePlate: '' }))).toBe(
        '请填写车牌号！'
      )
      expect(
        validateCarSpottingForm(createValidCarSpottingForm({ annualInspectionTime: '' }))
      ).toBe('请填写车辆年检时间！')
      expect(validateCarSpottingForm(createValidCarSpottingForm({ durationInsurance: '' }))).toBe(
        '请填写车辆保险到期时间！'
      )
      expect(validateCarSpottingForm(createValidCarSpottingForm({ remark: '' }))).toBe(
        '请填写借调事由！'
      )
      expect(validateCarSpottingForm(createValidCarSpottingForm())).toBeNull()
    })

    it('原所在地/目的地为公司总部或已补全条件项时不误报', () => {
      expect(
        validateCarSpottingForm(
          createValidCarSpottingForm({ original: 2, originalCompany: '南昌分公司' })
        )
      ).toBeNull()
      expect(
        validateCarSpottingForm(
          createValidCarSpottingForm({ destination: 3, destinationProject: '赣州项目部' })
        )
      ).toBeNull()
    })
  })
})

describe('用车申请视图组件 (UseCarApplyView.vue)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]

    vi.spyOn(carApi, 'listCanUseCarApi').mockResolvedValue(carList)
    vi.spyOn(carApi, 'getCarUserTypeDictApi').mockResolvedValue([
      { keyValue: '1', valueName: '市内办公' },
      { keyValue: '2', valueName: '外出办事' }
    ])
    vi.spyOn(carApi, 'getUseCarInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 10, wfId: 1, wfTitle: '后端标题', importance: '1' },
      carUse: {
        carId: 66,
        carNo: '闽A12345',
        useType: '2',
        useTypeName: '外出办事',
        destination: '南昌西站',
        beginTime: 1767225600000,
        expectBackTime: 1767312000000,
        endTime: '',
        beginMiles: 100,
        endMiles: 200,
        miles: 100,
        applyMan: 101,
        applyManName: '张三',
        applyDate: 1767225600000,
        useReason: '接客户'
      }
    })
    vi.spyOn(carApi, 'saveUseCarApi').mockResolvedValue(999)
    vi.spyOn(carApi, 'submitUseCarApi').mockResolvedValue({ success: true })
    vi.spyOn(carApi, 'getCarSpottingInfoApi').mockResolvedValue({})
    vi.spyOn(carApi, 'saveCarSpottingApi').mockResolvedValue(888)
    vi.spyOn(carApi, 'submitCarSpottingApi').mockResolvedValue({ success: true })
    vi.spyOn(carApi, 'listCarSpottingSubCompanyApi').mockResolvedValue([
      { fullName: '南昌分公司' },
      { fullName: '赣州分公司' }
    ])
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
    // 选办理人/回退公共弹窗打开时拉取的组织与人员列表（FlowShell 内置）
    vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([])
    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(instApi, 'getRefundableActApi').mockResolvedValue([])
  })

  function setUser() {
    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: 101,
      userName: '张三',
      loginCode: 'zhangsan',
      orgId: 10,
      orgName: '技术部',
      userType: 3
    } as UserInfo
  }

  function mountView() {
    return mount(UseCarApplyView, { global: { plugins: [ElementPlus] } })
  }

  it('新建态：渲染标题、徽标、填写中状态与保存/提交按钮，车牌下拉载入 mock 数据', async () => {
    setUser()
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.find('h1').text()).toContain('用车申请')
    expect(wrapper.find('.eyebrow').text()).toBe('ADMINISTRATION')
    expect(wrapper.find('.status-badge').text()).toBe('填写中')

    const actionText = wrapper.find('.form-actions').text()
    expect(actionText).toContain('保存')
    expect(actionText).toContain('提交申请')

    const vm = wrapper.vm as unknown as UseCarVm
    expect(vm.carList.map((item) => item.carNo)).toEqual(['闽A12345', '闽B66890'])
    expect(vm.useTypeList).toEqual([
      { keyValue: '1', valueName: '市内办公' },
      { keyValue: '2', valueName: '外出办事' }
    ])
    // 新建态默认值（旧 UseCarApply.vue:451-457）
    expect(vm.form.applyMan).toBe(101)
    expect(vm.form.applyManName).toBe('张三')
    expect(vm.form.applyDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    // wfTitle 生成式（旧 computed ok()）
    expect(vm.form.wfTitle).toBe('张三__用车申请')
    // 填表说明（旧 UseCarApply.vue:168-175 逐字）
    expect(wrapper.text()).toContain('同行3人以上方可申请用车')
    expect(wrapper.text()).toContain(
      '享受燃油补贴的员工，用车范围在南昌市周边（包括南昌市）不可申请用车'
    )
  })

  it('归档只读态：回显车牌与用途名称，无车时展示“不限”，隐藏保存/提交', async () => {
    setUser()
    routeQuery.wfInstId = '10'
    routeQuery.isH = '1'
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.find('.status-badge').text()).toBe('已归档')
    // 只读态回显（旧 UseCarApply.vue:75,89）
    expect(wrapper.text()).toContain('闽A12345')
    expect(wrapper.text()).toContain('外出办事')

    const actionText = wrapper.find('.form-actions').text()
    expect(actionText).not.toContain('保存')
    expect(actionText).not.toContain('提交申请')
    // canPrint: true 时打印按钮常显（含归档态）
    expect(actionText).toContain('打印')

    const vm = wrapper.vm as unknown as UseCarVm
    vm.form.carNo = ''
    await flushPromises()
    expect(wrapper.text()).toContain('不限')
  })

  it('详情回填：合并 wfBaseMsg+carUse，日期格式化并以生成式覆盖 wfTitle', async () => {
    setUser()
    routeQuery.wfInstId = '10'
    const wrapper = mountView()
    await flushPromises()

    const vm = wrapper.vm as unknown as UseCarVm
    expect(vm.form.destination).toBe('南昌西站')
    expect(vm.form.carNo).toBe('闽A12345')
    expect(vm.form.useType).toBe('2')
    expect(vm.form.useTypeName).toBe('外出办事')
    expect(vm.form.beginTime).toBe('2026-01-01')
    expect(vm.form.expectBackTime).toBe('2026-01-02')
    expect(vm.form.endTime).toBe('')
    expect(vm.form.applyDate).toBe('2026-01-01')
    expect(vm.form.wfTitle).toBe('张三_接客户_用车申请')
    expect(vm.form.wfId).toBe(1)
  })

  it('日期联动 watch：三条规则逐条复刻旧文案并清空对应字段', async () => {
    setUser()
    const warningSpy = vi.spyOn(ElMessage, 'warning')
    const wrapper = mountView()
    await flushPromises()

    const vm = wrapper.vm as unknown as UseCarVm

    // 规则一：beginTime 变更且晚于 endTime（旧 UseCarApply.vue:341-350，文案错位保真）
    vm.form.endTime = '2026-03-01'
    await flushPromises()
    vm.form.beginTime = '2026-03-10'
    await flushPromises()
    expect(warningSpy).toHaveBeenCalledWith('开始时间不能晚于预计返回时间')
    expect(vm.form.beginTime).toBe('')

    // 规则二：endTime 变更且早于 beginTime（旧 UseCarApply.vue:351-359）
    warningSpy.mockClear()
    vm.form.endTime = ''
    await flushPromises()
    vm.form.beginTime = '2026-03-10'
    await flushPromises()
    vm.form.endTime = '2026-03-01'
    await flushPromises()
    expect(warningSpy).toHaveBeenCalledWith('返回时间不能早于开始时间')
    expect(vm.form.endTime).toBe('')

    // 规则三：expectBackTime 变更且早于 beginTime（旧 UseCarApply.vue:360-368）
    warningSpy.mockClear()
    vm.form.expectBackTime = '2026-03-01'
    await flushPromises()
    expect(warningSpy).toHaveBeenCalledWith('预计返回时间不能早于开始时间')
    expect(vm.form.expectBackTime).toBe('')
  })

  it('提交校验失败：预警旧文案且不调用提交接口', async () => {
    setUser()
    const warningSpy = vi.spyOn(ElMessage, 'warning')
    const wrapper = mountView()
    await flushPromises()

    const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交'))
    await submitBtn!.trigger('click')
    await flushPromises()

    expect(warningSpy).toHaveBeenCalledWith('请选择申请用途')
    expect(carApi.submitUseCarApi).not.toHaveBeenCalled()
  })

  it('保存成功：载荷形状符合旧 initformInfo 且回写新 wfInstId', async () => {
    setUser()
    const wrapper = mountView()
    await flushPromises()

    const vm = wrapper.vm as unknown as UseCarVm
    vm.form.useType = '2'
    vm.form.useTypeName = '外出办事'
    vm.form.destination = '南昌西站'
    vm.form.beginTime = '2026-03-01'
    vm.form.expectBackTime = '2026-03-02'
    vm.form.endTime = '2026-03-03'
    vm.form.beginMiles = 100
    vm.form.endMiles = 200
    vm.form.miles = 100
    vm.form.useReason = '接客户'
    vm.form.carId = 66
    await flushPromises()

    const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))
    await saveBtn!.trigger('click')
    await flushPromises()

    expect(carApi.saveUseCarApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(carApi.saveUseCarApi).mock.calls[0][0]
    expect(payload.carUse.carNo).toBe('闽A12345')
    expect(payload.carUse.beginTime).toBe(toTimestampMs('2026-03-01'))
    expect(payload.carUse.expectBackTime).toBe(toTimestampMs('2026-03-02'))
    expect(payload.carUse.endTime).toBe(toTimestampMs('2026-03-03'))
    expect(payload.carUse.applyManName).toBeUndefined()
    expect(payload.carUse.applyDate).toBeUndefined()
    expect(payload.carUse.importance).toBe('1')
    expect(payload.wfBaseMsg.wfTitle).toBe('张三_接客户_用车申请')
    expect(vm.form.wfInstId).toBe(999)
  })

  it('提交成功：checkManTask=false 直接提交并返回', async () => {
    setUser()
    const wrapper = mountView()
    await flushPromises()

    const vm = wrapper.vm as unknown as UseCarVm
    vm.form.useType = '2'
    vm.form.useTypeName = '外出办事'
    vm.form.destination = '南昌西站'
    vm.form.beginTime = '2026-03-01'
    vm.form.expectBackTime = '2026-03-02'
    vm.form.useReason = '接客户'
    vm.form.carId = 66
    await flushPromises()

    const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交'))
    await submitBtn!.trigger('click')
    await flushPromises()

    expect(instApi.checkManTaskApi).toHaveBeenCalled()
    expect(carApi.submitUseCarApi).toHaveBeenCalledTimes(1)
    expect(routerBackMock).toHaveBeenCalled()
  })

  it('提交成功：checkManTask=true 走选人弹窗，确认后携带 nextStaffId 提交', async () => {
    setUser()
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(true)
    const wrapper = mountView()
    await flushPromises()

    const vm = wrapper.vm as unknown as UseCarVm
    vm.form.useType = '2'
    vm.form.useTypeName = '外出办事'
    vm.form.destination = '南昌西站'
    vm.form.beginTime = '2026-03-01'
    vm.form.expectBackTime = '2026-03-02'
    vm.form.useReason = '接客户'
    vm.form.carId = 66
    await flushPromises()

    const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交'))
    await submitBtn!.trigger('click')
    await flushPromises()

    expect(vm.actionController.selDealManVisible.value).toBe(true)
    expect(carApi.submitUseCarApi).not.toHaveBeenCalled()

    vm.actionController.handleStaffConfirmed({ staffId: 555 })
    await flushPromises()

    expect(carApi.submitUseCarApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(carApi.submitUseCarApi).mock.calls[0][0]
    expect(payload.carUse.nextStaffId).toBe(555)
    expect(payload.wfBaseMsg.nextStaffId).toBe(555)
  })
})

describe('车辆调配申请视图组件 (CarSpottingView.vue)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]

    vi.spyOn(carApi, 'listCarSpottingSubCompanyApi').mockResolvedValue([
      { fullName: '南昌分公司' },
      { fullName: '赣州分公司' }
    ])
    vi.spyOn(carApi, 'getCarSpottingInfoApi').mockResolvedValue({})
    vi.spyOn(carApi, 'saveCarSpottingApi').mockResolvedValue(888)
    vi.spyOn(carApi, 'submitCarSpottingApi').mockResolvedValue({ success: true })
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
    // 选办理人/回退公共弹窗打开时拉取的组织与人员列表（FlowShell 内置）
    vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([])
    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(instApi, 'getRefundableActApi').mockResolvedValue([])
  })

  function setUser() {
    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: 101,
      userName: '张三',
      loginCode: 'zhangsan',
      orgId: 10,
      orgName: '技术部',
      userType: 3
    } as UserInfo
  }

  function mountView() {
    return mount(CarSpottingView, { global: { plugins: [ElementPlus] } })
  }

  it('新建态：渲染标题、填写中状态、保存/提交按钮与生成式流程标题', async () => {
    setUser()
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.find('h1').text()).toContain('车辆调配申请')
    expect(wrapper.find('.eyebrow').text()).toBe('ADMINISTRATION')
    expect(wrapper.find('.status-badge').text()).toBe('填写中')

    const actionText = wrapper.find('.form-actions').text()
    expect(actionText).toContain('保存')
    expect(actionText).toContain('提交申请')

    const vm = wrapper.vm as unknown as CarSpottingVm
    expect(vm.defWfTitle).toBe('张三_车辆调配用审批申请表')
    expect(vm.subCompanyOptions).toEqual([
      { label: '南昌分公司', value: '南昌分公司' },
      { label: '赣州分公司', value: '赣州分公司' }
    ])
    expect(vm.form.applyManName).toBe('张三')
    expect(vm.form.orgName).toBe('技术部')
    expect(vm.form.importance).toBe('1')
    expect(vm.form.isHide).toBe('0')
  })

  it('所在地/目的地联动：分公司显示子公司下拉，项目部显示项目选择', async () => {
    setUser()
    const wrapper = mountView()
    await flushPromises()
    const vm = wrapper.vm as unknown as CarSpottingVm

    expect(wrapper.text()).not.toContain('车辆所在分公司')
    expect(wrapper.text()).not.toContain('车辆所在项目部')

    vm.form.original = 2
    await flushPromises()
    expect(wrapper.text()).toContain('车辆所在分公司')
    expect(wrapper.text()).not.toContain('车辆所在项目部')

    vm.form.original = 3
    await flushPromises()
    expect(wrapper.text()).toContain('车辆所在项目部')
    expect(wrapper.text()).not.toContain('车辆所在分公司')

    vm.form.destination = 2
    await flushPromises()
    expect(wrapper.text()).toContain('调配分公司')

    vm.form.destination = 3
    await flushPromises()
    expect(wrapper.text()).toContain('调配项目部')
  })

  it('提交校验失败：按旧 checkForm 顺序预警且不调用提交接口', async () => {
    setUser()
    const warningSpy = vi.spyOn(ElMessage, 'warning')
    const wrapper = mountView()
    await flushPromises()
    const vm = wrapper.vm as unknown as CarSpottingVm

    const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交'))
    await submitBtn!.trigger('click')
    await flushPromises()
    expect(warningSpy).toHaveBeenCalledWith('请填写借用人！')

    vm.form.borrower = '李四'
    vm.form.recipient = '王五'
    vm.form.original = 1
    await flushPromises()
    await submitBtn!.trigger('click')
    await flushPromises()
    expect(warningSpy).toHaveBeenCalledWith('请选择车辆调配目的地！')
    expect(carApi.submitCarSpottingApi).not.toHaveBeenCalled()
  })

  it('保存与提交：载荷含 wfCode、时间戳与 attaches，并回写 wfInstId', async () => {
    setUser()
    const wrapper = mountView()
    await flushPromises()
    const vm = wrapper.vm as unknown as CarSpottingVm

    vm.attaches = [{ fileId: 1, fileName: '借调函.pdf' }]
    vm.form.borrower = '李四'
    vm.form.recipient = '王五'
    vm.form.original = 1
    vm.form.destination = 1
    vm.form.handoverTime = '2026-03-05'
    vm.form.licensePlate = '闽A12345'
    vm.form.annualInspectionTime = '2026-06-01'
    vm.form.durationInsurance = '2026-07-01'
    vm.form.violationNumber = 0
    vm.form.remark = '项目借调'
    await flushPromises()

    const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))
    await saveBtn!.trigger('click')
    await flushPromises()

    expect(carApi.saveCarSpottingApi).toHaveBeenCalledTimes(1)
    const savePayload = vi.mocked(carApi.saveCarSpottingApi).mock.calls[0][0]
    expect(savePayload.carSpottingExtend.wfCode).toBe('carSpotting')
    expect(savePayload.carSpottingExtend.handoverTime).toBe(toTimestampMs('2026-03-05'))
    expect(savePayload.carSpottingExtend.annualInspectionTime).toBe(toTimestampMs('2026-06-01'))
    expect(savePayload.carSpottingExtend.durationInsurance).toBe(toTimestampMs('2026-07-01'))
    expect(savePayload.carSpottingExtend.applyDate).toBeUndefined()
    expect(savePayload.carSpottingExtend.wfTitle).toBe('')
    expect(savePayload.wfBaseMsg.wfTitle).toBe('张三_车辆调配用审批申请表')
    expect(savePayload.attaches).toEqual([{ fileId: 1, fileName: '借调函.pdf' }])
    expect(vm.form.wfInstId).toBe(888)

    const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交'))
    await submitBtn!.trigger('click')
    await flushPromises()

    expect(carApi.submitCarSpottingApi).toHaveBeenCalledTimes(1)
    const submitPayload = vi.mocked(carApi.submitCarSpottingApi).mock.calls[0][0]
    expect(submitPayload.carSpottingExtend.licensePlate).toBe('闽A12345')
    expect(submitPayload.wfBaseMsg.wfTitle).toBe('张三_车辆调配用审批申请表')
    expect(routerBackMock).toHaveBeenCalled()
  })

  it('详情回填：合并 carSpottingExtend、日期格式化与所在地名称映射', async () => {
    setUser()
    routeQuery.wfInstId = '20'
    vi.spyOn(carApi, 'getCarSpottingInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 20, wfId: 2, wfTitle: '后端标题', importance: '1', isHide: '0' },
      carSpottingExtend: {
        borrower: '李四',
        recipient: '王五',
        original: 2,
        originalCompany: '南昌分公司',
        destination: 3,
        destinationProject: '赣州项目部',
        handoverTime: 1767225600000,
        licensePlate: '闽A12345',
        annualInspectionTime: 1767225600000,
        durationInsurance: 1767225600000,
        violationNumber: 1,
        remark: '项目借调'
      },
      attaches: [{ fileId: 2, fileName: '批复.pdf' }]
    })

    const wrapper = mountView()
    await flushPromises()
    const vm = wrapper.vm as unknown as CarSpottingVm

    expect(vm.form.borrower).toBe('李四')
    expect(vm.form.handoverTime).toBe('2026-01-01')
    expect(vm.form.annualInspectionTime).toBe('2026-01-01')
    expect(vm.form.durationInsurance).toBe('2026-01-01')
    expect(vm.form.originalName).toBe('分公司')
    expect(vm.form.destinationName).toBe('项目部')
    expect(vm.attaches).toEqual([{ fileId: 2, fileName: '批复.pdf' }])
    expect(wrapper.text()).toContain('赣州项目部')
  })

  it('归档只读态：所在地名称映射回显，隐藏保存/提交，且无填表说明', async () => {
    setUser()
    routeQuery.wfInstId = '20'
    routeQuery.isH = '1'
    vi.spyOn(carApi, 'getCarSpottingInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 20, wfId: 2, wfTitle: '后端标题', importance: '1', isHide: '0' },
      carSpottingExtend: {
        borrower: '李四',
        recipient: '王五',
        original: 1,
        destination: 3,
        destinationProject: '赣州项目部',
        handoverTime: 1767225600000,
        licensePlate: '闽A12345',
        annualInspectionTime: 1767225600000,
        durationInsurance: 1767225600000,
        remark: '项目借调'
      },
      attaches: []
    })

    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.find('.status-badge').text()).toBe('已归档')
    // 只读态所在地名称映射（旧 CarSpotting.vue:88,121 + formlocation）
    expect(wrapper.text()).toContain('公司总部')
    expect(wrapper.text()).toContain('项目部')
    const actionText = wrapper.find('.form-actions').text()
    expect(actionText).not.toContain('保存')
    expect(actionText).not.toContain('提交申请')
    // 旧 CarSpotting.vue 无填表说明
    expect(wrapper.text()).not.toContain('用表说明')
  })

  it('路由白名单与防回归：6 条 admin-general 路由均配齐 skipMenuAuth: true，用车详情 carId=0 归一化、保留申请人姓名且跨单切换完整重置', async () => {
    expect(flowAdminGeneralRoutes).toHaveLength(6)
    for (const r of flowAdminGeneralRoutes) {
      expect(r.meta?.skipMenuAuth, String(r.path)).toBe(true)
    }

    // 当前登录人为审批人（李四），详情单申请人为王五，且后端 Jackson2Object 拆箱返回 carId: 0
    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: 202,
      userName: '李四',
      loginCode: 'lisi',
      orgId: 10,
      orgName: '技术部',
      userType: 3
    } as UserInfo

    routeQuery.wfInstId = '10'
    vi.spyOn(carApi, 'getUseCarInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 10, wfId: 1, wfTitle: '王五_出差_用车申请', importance: '1' },
      carUse: {
        carId: 0,
        carNo: '',
        useType: 2,
        useTypeName: '外出办事',
        destination: '九江站',
        beginTime: 1767225600000,
        expectBackTime: 1767312000000,
        endTime: '',
        beginMiles: 50,
        endMiles: 120,
        miles: 70,
        applyMan: 303,
        applyManName: '王五',
        applyDate: 1767225600000,
        useReason: '出差'
      }
    })

    const useCarWrapper = mount(UseCarApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    const useCarVm = useCarWrapper.vm as unknown as UseCarVm

    // carId=0 归一化为 ''（匹配“不限”选项），useType 归一化为字符串 '2'，wfTitle 保留原申请人“王五”
    expect(useCarVm.form.carId).toBe('')
    expect(useCarVm.form.useType).toBe('2')
    expect(useCarVm.form.wfTitle).toBe('王五_出差_用车申请')

    // 跨单切换到第 2 张单（无 beginMiles/endMiles/miles），验证旧单残留字段被完整重置
    vi.spyOn(carApi, 'getUseCarInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: 11, wfId: 1, wfTitle: '赵六_市内_用车申请', importance: '1' },
      carUse: {
        carId: 66,
        carNo: '闽A12345',
        useType: '1',
        useTypeName: '市内办公',
        destination: '市政府',
        beginTime: 1767225600000,
        expectBackTime: 1767312000000,
        applyMan: 404,
        applyManName: '赵六',
        applyDate: 1767225600000,
        useReason: '市内'
      }
    })
    routeQuery.wfInstId = '11'
    await flushPromises()

    expect(useCarVm.form.destination).toBe('市政府')
    expect(useCarVm.form.beginMiles).toBe('')
    expect(useCarVm.form.endMiles).toBe('')
    expect(useCarVm.form.miles).toBe('')
    expect(useCarVm.form.wfTitle).toBe('赵六_市内_用车申请')
  })
})
