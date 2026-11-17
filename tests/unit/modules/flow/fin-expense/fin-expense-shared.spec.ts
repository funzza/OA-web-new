import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { reactive } from 'vue'
import { ElMessage } from 'element-plus'
import {
  addAmount,
  subtractAmount,
  floatAdd,
  isRequiredEmpty,
  isValidNumber,
  formatDateDisplay,
  formatMonthDisplay,
  formatDateToTimeStamp,
  toPercent,
  licencePayModeDays,
  computeLicenceDateEnd,
  computeStayDays,
  verifyBankAccount,
  mapCarTypeName,
  mapPublicTransportName,
  formatAmountDisplay,
  amountToChinese,
  readSavedWfInstId
} from '@/modules/flow/fin-expense/utils/finExpensePure'
import {
  assignFinExpenseDetail,
  useFinExpenseBase
} from '@/modules/flow/fin-expense/composables/useFinExpenseBase'
import type { FinExpenseFormBase, HotelExpenseFormModel } from '@/modules/flow/fin-expense/types'
import { useAuthStore } from '@/stores/auth'

const routeQuery: Record<string, string> = {}
const routerBackMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: routerBackMock, push: vi.fn() })
}))

/** 构造一个最小可用的表单基类对象 */
function createForm(): FinExpenseFormBase {
  return reactive({
    wfInstId: '',
    wfId: '',
    wfTitle: '',
    importance: '1',
    isHide: '0',
    nextStaffId: '',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    orgName: '',
    entId: '',
    orgId: ''
  })
}

describe('财务费用流程公共纯函数 (finExpensePure)', () => {
  describe('金额精度运算', () => {
    it('addAmount / subtractAmount 保持两位小数精度', () => {
      expect(addAmount(0.1, 0.2)).toBe(0.3)
      expect(addAmount('1.005', '2.005')).toBe(3.01)
      expect(subtractAmount(1, 0.55)).toBe(0.45)
      expect(addAmount('', 5)).toBe(5)
    })

    it('floatAdd 复刻旧 util.floatAdd，返回两位小数字符串', () => {
      expect(floatAdd(0.1, 0.2)).toBe('0.30')
      expect(floatAdd(1, 2)).toBe('3.00')
      expect(floatAdd('1.5', '2.25')).toBe('3.75')
    })
  })

  describe('必填与数字校验', () => {
    it('isRequiredEmpty 覆盖 null / undefined / 空白串 / 空数组', () => {
      expect(isRequiredEmpty(null)).toBe(true)
      expect(isRequiredEmpty(undefined)).toBe(true)
      expect(isRequiredEmpty('')).toBe(true)
      expect(isRequiredEmpty('   ')).toBe(true)
      expect(isRequiredEmpty([])).toBe(true)
      expect(isRequiredEmpty('x')).toBe(false)
      expect(isRequiredEmpty(0)).toBe(false)
      expect(isRequiredEmpty(['a'])).toBe(false)
    })

    it('isValidNumber 拒绝空值与非有限数字', () => {
      expect(isValidNumber('12.5')).toBe(true)
      expect(isValidNumber(0)).toBe(true)
      expect(isValidNumber('')).toBe(false)
      expect(isValidNumber('abc')).toBe(false)
      expect(isValidNumber(undefined)).toBe(false)
    })
  })

  describe('日期与月份格式化', () => {
    it('formatDateDisplay 支持毫秒时间戳与日期字符串', () => {
      const ts = new Date(2026, 10, 5).getTime()
      expect(formatDateDisplay(ts)).toBe('2026-11-05')
      expect(formatDateDisplay('2026-01-09')).toBe('2026-01-09')
      expect(formatDateDisplay('')).toBe('')
      expect(formatDateDisplay(null)).toBe('')
    })

    it('formatMonthDisplay 输出 YYYY-MM', () => {
      const ts = new Date(2026, 10, 5).getTime()
      expect(formatMonthDisplay(ts)).toBe('2026-11')
      expect(formatMonthDisplay('2026-03-01')).toBe('2026-03')
      expect(formatMonthDisplay('')).toBe('')
    })

    it('formatDateToTimeStamp 空值返回空串，其余返回毫秒时间戳', () => {
      expect(formatDateToTimeStamp('')).toBe('')
      expect(formatDateToTimeStamp(null)).toBe('')
      expect(formatDateToTimeStamp(undefined)).toBe('')
      const ts = new Date(2026, 10, 5).getTime()
      expect(formatDateToTimeStamp(ts)).toBe(ts)
      expect(typeof formatDateToTimeStamp('2026-11-05')).toBe('number')
    })
  })

  describe('百分比与计费周期', () => {
    it('toPercent 复刻旧 toPercent：一位小数加百分号', () => {
      expect(toPercent(0.85)).toBe('85.0%')
      expect(toPercent(1)).toBe('100.0%')
      expect(toPercent(0)).toBe('0.0%')
    })

    it('licencePayModeDays 覆盖月/年/三年/五年与默认分支', () => {
      expect(licencePayModeDays(0)).toBe(30 * 24 * 60 * 60 * 1000)
      expect(licencePayModeDays(1)).toBe(365 * 24 * 60 * 60 * 1000)
      expect(licencePayModeDays(2)).toBe(3 * 365 * 24 * 60 * 60 * 1000)
      expect(licencePayModeDays(3)).toBe(5 * 365 * 24 * 60 * 60 * 1000)
      expect(licencePayModeDays(9)).toBe(24 * 60 * 60 * 1000)
    })

    it('computeLicenceDateEnd 按周期推导结束时间', () => {
      const start = new Date(2026, 0, 1).getTime()
      expect(computeLicenceDateEnd(1, start)).toBe(start + 365 * 24 * 60 * 60 * 1000)
      expect(computeLicenceDateEnd(0, start)).toBe(start + 30 * 24 * 60 * 60 * 1000)
    })

    it('computeLicenceDateEnd 在起始时间或周期缺失时返回 undefined', () => {
      expect(computeLicenceDateEnd(1, '')).toBeUndefined()
      expect(computeLicenceDateEnd('', '2026-01-01')).toBeUndefined()
      expect(computeLicenceDateEnd(null, '2026-01-01')).toBeUndefined()
    })

    it('computeStayDays 计算入住天数（向下取整）', () => {
      expect(computeStayDays('2026-11-01', '2026-11-05')).toBe(4)
      expect(computeStayDays('2026-11-01', '')).toBeUndefined()
      expect(computeStayDays('', '2026-11-05')).toBeUndefined()
    })
  })

  describe('银行账号校验（复刻旧 util.bankAccountVerification）', () => {
    it('19 位合法 Luhn 账号通过', () => {
      // 6222021200018888888 的 Luhn 校验和为 80，模 10 为 0
      expect(verifyBankAccount('6222021200018888888')).toBe(true)
    })

    it('非 19 位直接判否', () => {
      expect(verifyBankAccount('622202120001888888')).toBe(false)
      expect(verifyBankAccount('62220212000188888888')).toBe(false)
      expect(verifyBankAccount('')).toBe(false)
    })

    it('含非数字字符时因旧实现下标左移而判否（复刻旧行为，已登记核对表）', () => {
      // 旧实现在 forEach 回调里 return false 并不能提前终止，
      // 字符被跳过导致后续下标左移、末位取到 undefined，sum 变 NaN 后判否
      expect(verifyBankAccount('6222021x0001888888')).toBe(false)
      expect(verifyBankAccount('6222021200018888888 ')).toBe(false)
    })

    it('Luhn 校验和不符的 19 位数字判否', () => {
      expect(verifyBankAccount('6222021200018888889')).toBe(false)
    })
  })

  describe('枚举名称映射', () => {
    it('mapCarTypeName 映射车辆类型', () => {
      expect(mapCarTypeName('0')).toBe('油车')
      expect(mapCarTypeName('1')).toBe('纯电车')
      expect(mapCarTypeName('2')).toBe('油电混动车')
      expect(mapCarTypeName('')).toBe('')
    })

    it('mapPublicTransportName 映射公共交通有无', () => {
      expect(mapPublicTransportName(0)).toBe('无')
      expect(mapPublicTransportName(1)).toBe('有')
      expect(mapPublicTransportName('0')).toBe('无')
    })
  })

  describe('金额展示与大小写转换', () => {
    it('formatAmountDisplay 输出千分位两位小数', () => {
      expect(formatAmountDisplay(1234.5)).toBe('1,234.50')
      expect(formatAmountDisplay('')).toBe('')
      expect(formatAmountDisplay('abc')).toBe('abc')
    })

    it('amountToChinese 覆盖整数、小数、零与分组场景', () => {
      expect(amountToChinese(0)).toBe('零元整')
      expect(amountToChinese(1234.5)).toBe('壹仟贰佰叁拾肆元伍角')
      expect(amountToChinese(100)).toBe('壹佰元整')
      expect(amountToChinese(105)).toBe('壹佰零伍元整')
      expect(amountToChinese(10000)).toBe('壹万元整')
      expect(amountToChinese(100000005)).toBe('壹亿零伍元整')
      expect(amountToChinese(0.05)).toBe('零元伍分')
      expect(amountToChinese(1.55)).toBe('壹元伍角伍分')
      expect(amountToChinese(1.5)).toBe('壹元伍角')
      expect(amountToChinese(-2)).toBe('负贰元整')
      expect(amountToChinese('abc')).toBe('')
    })
  })
})

describe('详情回填 assignFinExpenseDetail', () => {
  it('按实体键回填，仅覆盖表单已声明的键', () => {
    const form = reactive({
      ...createForm(),
      projectId: '',
      projectName: '',
      location: '',
      expense: ''
    }) as HotelExpenseFormModel

    assignFinExpenseDetail(
      form,
      {
        wfBaseMsg: { wfInstId: 991, wfId: 'wf-1', wfTitle: '张三_住宿费月结费用审批申请表' },
        hotelExpenseExtend: {
          projectId: 'P01',
          projectName: '福厦高铁二标段',
          location: '福州',
          expense: 1200,
          unknownField: '不应入库'
        },
        attaches: [{ fileId: 1, fileName: 'a.pdf' }]
      },
      'hotelExpenseExtend'
    )

    expect(form.wfInstId).toBe(991)
    expect(form.wfId).toBe('wf-1')
    expect(form.wfTitle).toBe('张三_住宿费月结费用审批申请表')
    expect(form.projectId).toBe('P01')
    expect(form.projectName).toBe('福厦高铁二标段')
    expect(form.location).toBe('福州')
    expect(form.expense).toBe(1200)
    expect((form as Record<string, unknown>).unknownField).toBeUndefined()
  })

  it('扁平 DTO（内转资金申请）无实体键时直接遍历响应', () => {
    const form = reactive({
      ...createForm(),
      openAccountName: '',
      inMoney: '',
      remark: ''
    })

    assignFinExpenseDetail(form, {
      wfBaseMsg: { wfInstId: 555, wfTitle: '内转资金申请' },
      applyManName: '张三',
      openAccountName: '甲公司',
      inMoney: 1000,
      remark: '备用金',
      attachs: []
    })

    expect(form.wfInstId).toBe(555)
    expect(form.wfTitle).toBe('内转资金申请')
    expect(form.applyManName).toBe('张三')
    expect(form.openAccountName).toBe('甲公司')
    expect(form.inMoney).toBe(1000)
    expect(form.remark).toBe('备用金')
  })

  it('空响应安全返回', () => {
    const form = createForm()
    expect(() => assignFinExpenseDetail(form, null)).not.toThrow()
    expect(() => assignFinExpenseDetail(form, undefined)).not.toThrow()
  })
})

describe('readSavedWfInstId 保存响应归一（T-0060 修复）', () => {
  it('兼容后端裸数字响应（Result.success(Long)，经 http 剥壳后的真实形状）', () => {
    expect(readSavedWfInstId(753243902255104)).toBe(753243902255104)
    expect(readSavedWfInstId('753243902255104')).toBe('753243902255104')
    expect(readSavedWfInstId(' 88 ')).toBe('88')
  })

  it('兼容 { wfInstId } 对象形状（历史假设，双口径防御）', () => {
    expect(readSavedWfInstId({ wfInstId: 88 })).toBe(88)
    expect(readSavedWfInstId({ wfInstId: '88' })).toBe('88')
  })

  it('空值与无法识别的形状返回空串（调用方保持原值）', () => {
    expect(readSavedWfInstId(null)).toBe('')
    expect(readSavedWfInstId(undefined)).toBe('')
    expect(readSavedWfInstId({})).toBe('')
    expect(readSavedWfInstId({ wfInstId: null })).toBe('')
    expect(readSavedWfInstId({ wfInstId: undefined })).toBe('')
    expect(readSavedWfInstId('   ')).toBe('')
    expect(readSavedWfInstId(NaN)).toBe('')
    expect(readSavedWfInstId({ wfInstId: 'abc' })).toBe('abc')
  })
})

describe('useFinExpenseBase 公共编排', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]

    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: '1001',
      userName: '张三',
      orgId: '2001',
      orgName: '财务部',
      entId: '1',
      userType: 0
    } as never
  })

  it('新建态初始化申请人、部门与申请日期', () => {
    const form = createForm()
    let base!: ReturnType<typeof useFinExpenseBase>
    mount({
      setup() {
        base = useFinExpenseBase(form)
        return () => null
      }
    })

    base.initNewForm()
    expect(form.applyMan).toBe('1001')
    expect(form.applyManName).toBe('张三')
    expect(form.orgName).toBe('财务部')
    expect(form.orgId).toBe('2001')
    expect(form.entId).toBe('1')
    expect(form.applyDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('buildWfBaseMsg 组装六项流程基础信息', () => {
    const form = reactive({
      ...createForm(),
      wfInstId: 77,
      wfId: 'wf-9',
      wfTitle: '原标题',
      importance: '1',
      isHide: '0',
      nextStaffId: 'staff-1'
    })
    let base!: ReturnType<typeof useFinExpenseBase>
    mount({
      setup() {
        base = useFinExpenseBase(form)
        return () => null
      }
    })

    expect(base.buildWfBaseMsg('新标题')).toEqual({
      wfInstId: 77,
      wfId: 'wf-9',
      wfTitle: '新标题',
      importance: '1',
      isHide: '0',
      nextStaffId: 'staff-1'
    })
    expect(base.buildWfBaseMsg().wfTitle).toBe('原标题')
  })

  it('buildWfBaseMsg 支持按旧代码差异剔除键', () => {
    const form = reactive({
      ...createForm(),
      wfInstId: 77,
      wfId: 'wf-9',
      wfTitle: '原标题',
      importance: '1',
      isHide: '0',
      nextStaffId: 'staff-1'
    })
    let base!: ReturnType<typeof useFinExpenseBase>
    mount({
      setup() {
        base = useFinExpenseBase(form)
        return () => null
      }
    })

    // 内转资金申请：旧代码只发 4 项
    expect(base.buildWfBaseMsg('标题', { omit: ['wfInstId', 'isHide'] })).toEqual({
      wfId: 'wf-9',
      wfTitle: '标题',
      importance: '1',
      nextStaffId: 'staff-1'
    })
    // 费用审批单 / 履约出场：旧代码不发 isHide
    expect(base.buildWfBaseMsg('标题', { omit: ['isHide'] })).toEqual({
      wfInstId: 77,
      wfId: 'wf-9',
      wfTitle: '标题',
      importance: '1',
      nextStaffId: 'staff-1'
    })
  })

  it('shellActions 在编辑态显示保存/提交与打印，其他动作隐藏', async () => {
    routeQuery.wfId = 'wf-1'
    routeQuery.tacheCode = 'wfApply'
    const form = reactive({ ...createForm(), applyMan: '1001' })
    let base!: ReturnType<typeof useFinExpenseBase>
    mount({
      setup() {
        base = useFinExpenseBase(form)
        return () => null
      }
    })
    await flushPromises()

    expect(base.flowState.value.isFormEdit).toBe(true)
    expect(base.shellActions.value).toEqual({
      showSave: true,
      showSubmit: true,
      showFinishProc: false,
      showBackDirect: false,
      showRecall: false,
      // 全新表单尚无 wfInstId，撤销四分支均不成立（对齐旧 flow_wfInstId = -1 的口径）
      showCancel: false,
      showPrint: true
    })
  })

  it('发起环节已保存（wfInstId > 0）时可撤销', async () => {
    routeQuery.wfId = 'wf-1'
    routeQuery.tacheCode = 'wfApply'
    const form = reactive({ ...createForm(), applyMan: '1001', wfInstId: 88 })
    let base!: ReturnType<typeof useFinExpenseBase>
    mount({
      setup() {
        base = useFinExpenseBase(form)
        return () => null
      }
    })
    await flushPromises()

    expect(base.shellActions.value.showSave).toBe(true)
    expect(base.shellActions.value.showCancel).toBe(true)
  })

  it('归档态除打印外全部隐藏', async () => {
    routeQuery.isH = '1'
    const form = reactive({ ...createForm(), applyMan: '1001', wfInstId: 5 })
    let base!: ReturnType<typeof useFinExpenseBase>
    mount({
      setup() {
        base = useFinExpenseBase(form)
        return () => null
      }
    })
    await flushPromises()

    expect(base.flowState.value.isH).toBe(true)
    expect(base.shellActions.value).toEqual({
      showSave: false,
      showSubmit: false,
      showFinishProc: false,
      showBackDirect: false,
      showRecall: false,
      showCancel: false,
      showPrint: true
    })
  })

  it('handleSave 保存返回裸数字时回写 form.wfInstId（T-0060：修复前按 { wfInstId } 对象读取恒为空）', async () => {
    const successSpy = vi
      .spyOn(ElMessage, 'success')
      .mockImplementation(() => ({ close: () => {} }) as never)
    routeQuery.wfId = 'wf-1'
    routeQuery.tacheCode = 'wfApply'
    const form = reactive({ ...createForm(), applyMan: '1001' })
    let base!: ReturnType<typeof useFinExpenseBase>
    mount({
      setup() {
        base = useFinExpenseBase(form)
        return () => null
      }
    })
    await flushPromises()

    // 后端 save/submit 均返回 Result.success(Long wfInstId)，http 层剥壳后为裸数字
    await base.handleSave({
      buildPayload: () => ({}),
      saveApi: async () => 753243902255104
    })

    expect(form.wfInstId).toBe(753243902255104)
    // 回写后撤销分支成立（isCancel），用户保存即可直接撤销
    expect(base.shellActions.value.showCancel).toBe(true)
    successSpy.mockRestore()
  })

  it('handleSave 保存返回 { wfInstId } 对象时同样回写（双口径兼容）', async () => {
    const successSpy = vi
      .spyOn(ElMessage, 'success')
      .mockImplementation(() => ({ close: () => {} }) as never)
    routeQuery.wfId = 'wf-1'
    routeQuery.tacheCode = 'wfApply'
    const form = reactive({ ...createForm(), applyMan: '1001' })
    let base!: ReturnType<typeof useFinExpenseBase>
    mount({
      setup() {
        base = useFinExpenseBase(form)
        return () => null
      }
    })
    await flushPromises()

    await base.handleSave({
      buildPayload: () => ({}),
      saveApi: async () => ({ wfInstId: 995253183455232 })
    })

    expect(form.wfInstId).toBe(995253183455232)
    successSpy.mockRestore()
  })
})
