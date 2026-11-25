import { describe, it, expect } from 'vitest'
import {
  formatDateStr,
  toTimestampMs,
  buildNowDate,
  isEmptyValue,
  isRequiredValue,
  isPositiveValue,
  sumAmountFixed2,
  resolveOptionLabel,
  resolveCarLocationName,
  resolveFinPayFlowTitle,
  resolveFinPayAttachTypeLabel,
  buildUseCarWfTitle,
  buildOfficeToolWfTitle,
  buildCarSpottingWfTitle,
  buildStayWfTitle,
  buildPurchaseWfTitle,
  buildFinPayWfTitle
} from '@/modules/flow/admin-general/utils/adminGeneralPure'
import {
  CAR_LOCATION_OPTIONS,
  FIN_PAY_ATTACH_TYPES,
  WF_CODE_CAR_SPOTTING,
  WF_CODE_STATE_OUT_APPLY,
  FIN_PAY_DEPOSIT_TYPE
} from '@/modules/flow/admin-general/types'

describe('行政后勤共享纯函数（adminGeneralPure）', () => {
  describe('日期助手（复刻旧 util.js:117-175 / carQualPure 已验证语义）', () => {
    it('formatDateStr 兼容空值、Date、毫秒/秒级与日期字符串', () => {
      expect(formatDateStr('')).toBe('')
      expect(formatDateStr(null)).toBe('')
      expect(formatDateStr(undefined)).toBe('')
      expect(formatDateStr('2026-03-05')).toBe('2026-03-05')
      expect(formatDateStr('2026-03-05 14:30:00')).toBe('2026-03-05')
      expect(formatDateStr('2026-03-05T14:30:00')).toBe('2026-03-05')
      expect(formatDateStr(1767225600000)).toBe('2026-01-01')
      expect(formatDateStr('1767225600000')).toBe('2026-01-01')
      expect(formatDateStr('1767225600')).toBe('2026-01-01')
      expect(formatDateStr('abc')).toBe('')
      const d = new Date(2026, 2, 5, 14, 30)
      expect(formatDateStr(d)).toBe('2026-03-05')
    })

    it('toTimestampMs 空值与不可解析返回空串，其余返回毫秒时间戳', () => {
      expect(toTimestampMs('')).toBe('')
      expect(toTimestampMs(null)).toBe('')
      expect(toTimestampMs('2026-01-01')).toBe(1767225600000)
      expect(toTimestampMs('abc')).toBe('')
      const d = new Date(2026, 0, 1)
      expect(toTimestampMs(d)).toBe(d.getTime())
    })

    it('buildNowDate 返回当天 yyyy-MM-dd', () => {
      const now = new Date()
      const expected = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
        now.getDate()
      ).padStart(2, '0')}`
      expect(buildNowDate()).toBe(expected)
    })
  })

  describe('校验助手（复刻旧 validator.js:54,84-95,474-476）', () => {
    it('isEmptyValue/isRequiredValue：0、非空串与纯空格串均非空（严格不 trim）', () => {
      expect(isEmptyValue(0)).toBe(false)
      expect(isEmptyValue('0')).toBe(false)
      expect(isEmptyValue('   ')).toBe(false)
      expect(isEmptyValue('')).toBe(true)
      expect(isEmptyValue(null)).toBe(true)
      expect(isEmptyValue(undefined)).toBe(true)
      expect(isRequiredValue('x')).toBe(true)
      expect(isRequiredValue('   ')).toBe(true)
      expect(isRequiredValue('')).toBe(false)
      expect(isRequiredValue(null)).toBe(false)
    })

    it('isPositiveValue 复刻旧 is_positive（空串按旧松等语义放行）', () => {
      expect(isPositiveValue('12.5')).toBe(true)
      expect(isPositiveValue('0')).toBe(true)
      expect(isPositiveValue(0)).toBe(true)
      expect(isPositiveValue('')).toBe(true)
      expect(isPositiveValue('0.5')).toBe(true)
      expect(isPositiveValue('-1')).toBe(false)
      expect(isPositiveValue('abc')).toBe(false)
      expect(isPositiveValue(null)).toBe(false)
      expect(isPositiveValue(undefined)).toBe(false)
    })

    it('isPositiveValue 保真复刻旧正则优先级怪行为（^(A)|(B)$，仅校验首段/尾段）', () => {
      // 旧 validator.js:54 正则为 /^([1-9]\d*(\.\d*[1-9])?)|(0\.\d*[1-9])$/，
      // 交替分组优先级导致等价于「以正整数开头」或「以 0.x 小数结尾」：
      // '1.'、'12abc' 等会被放行——按接口契约零改动原样保留（疑似问题已登记核对表专节）
      expect(isPositiveValue('1.')).toBe(true)
      expect(isPositiveValue('12abc')).toBe(true)
      expect(isPositiveValue('0.5x')).toBe(false)
      expect(isPositiveValue('-1')).toBe(false)
    })
  })

  describe('金额汇总与选项回显', () => {
    it('sumAmountFixed2 逐行 Number 累加并保留两位小数', () => {
      expect(sumAmountFixed2([{ account: '10' }, { account: '5.5' }], 'account')).toBe('15.50')
      expect(sumAmountFixed2([], 'account')).toBe('0.00')
      expect(sumAmountFixed2([{ account: '' }, { account: '2' }], 'account')).toBe('2.00')
    })

    it('resolveOptionLabel 按字符串值匹配，未命中返回空串', () => {
      expect(resolveOptionLabel(CAR_LOCATION_OPTIONS, 2)).toBe('分公司')
      expect(resolveOptionLabel(CAR_LOCATION_OPTIONS, '3')).toBe('项目部')
      expect(resolveOptionLabel(CAR_LOCATION_OPTIONS, '')).toBe('')
      expect(resolveOptionLabel(CAR_LOCATION_OPTIONS, 9)).toBe('')
    })

    it('resolveCarLocationName 复刻旧 formlocation', () => {
      expect(resolveCarLocationName(1)).toBe('公司总部')
      expect(resolveCarLocationName(2)).toBe('分公司')
      expect(resolveCarLocationName(3)).toBe('项目部')
      expect(resolveCarLocationName('')).toBe('')
      expect(resolveCarLocationName(9)).toBe('')
    })

    it('resolveFinPayFlowTitle：payType=1 为支付请款单，其余为管理费用支付请款单', () => {
      expect(resolveFinPayFlowTitle(1)).toBe('自营项目支付请款单')
      expect(resolveFinPayFlowTitle('1')).toBe('自营项目支付请款单')
      expect(resolveFinPayFlowTitle(2)).toBe('自营项目管理费用支付请款单')
      expect(resolveFinPayFlowTitle(undefined)).toBe('自营项目管理费用支付请款单')
    })

    it('resolveFinPayAttachTypeLabel 覆盖 1~5 类附件', () => {
      expect(FIN_PAY_ATTACH_TYPES).toHaveLength(5)
      expect(resolveFinPayAttachTypeLabel(1)).toBe('资金申请单')
      expect(resolveFinPayAttachTypeLabel(5)).toBe('附件上传')
      expect(resolveFinPayAttachTypeLabel(9)).toBe('')
    })
  })

  describe('流程标题生成式（复刻旧各表单 computed）', () => {
    it('用车申请标题', () => {
      expect(buildUseCarWfTitle('张三', '去项目部')).toBe('张三_去项目部_用车申请')
    })

    it('办公用品领取标题', () => {
      expect(buildOfficeToolWfTitle('张三')).toBe('张三_办公用品领用登记')
    })

    it('车辆调配申请标题取申请人姓名', () => {
      expect(buildCarSpottingWfTitle('张三')).toBe('张三_车辆调配用审批申请表')
    })

    it('入退宿申请标题', () => {
      expect(buildStayWfTitle('张三')).toBe('张三_入退宿申请单')
    })

    it('采购申请标题：关联项目带项目名，否则不带', () => {
      expect(
        buildPurchaseWfTitle({
          userName: '张三',
          isProject: '1',
          projectName: '昌九高速',
          reason: '工地缺货'
        })
      ).toBe('张三_昌九高速_采购申请_采购原因:_工地缺货')
      expect(
        buildPurchaseWfTitle({
          userName: '张三',
          isProject: '0',
          projectName: '',
          reason: '办公需要'
        })
      ).toBe('张三_采购申请_采购原因:_办公需要')
    })

    it('请款单标题含金额、转出账号名称与流程标题', () => {
      expect(
        buildFinPayWfTitle({
          userName: '张三',
          depositDisplay: '100',
          orgname: '宏发路桥',
          flowTitle: '自营项目支付请款单'
        })
      ).toBe('张三_申请金额:  100(元)_转出账号名称:  宏发路桥_自营项目支付请款单')
      expect(
        buildFinPayWfTitle({
          userName: '张三',
          depositDisplay: '',
          orgname: '',
          flowTitle: '自营项目管理费用支付请款单'
        })
      ).toBe('张三_申请金额:  (元)_转出账号名称:  _自营项目管理费用支付请款单')
    })
  })

  describe('共享常量', () => {
    it('业务流程编码与 dapay 保证金类型与旧代码一致', () => {
      expect(WF_CODE_CAR_SPOTTING).toBe('carSpotting')
      expect(WF_CODE_STATE_OUT_APPLY).toBe('stateOutApply')
      expect(FIN_PAY_DEPOSIT_TYPE).toBe('4')
    })
  })
})
