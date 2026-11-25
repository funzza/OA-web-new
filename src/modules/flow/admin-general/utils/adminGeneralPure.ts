/**
 * 行政后勤流程表单共享纯函数（任务卡 T-0050）
 * 收口日期/时间戳、必填与正数校验、金额汇总、所在地名称、请款单标题与各表单 wfTitle 生成式。
 * 日期展示与标题收敛已接入 @/core/utils/dateFormat 与 @/flow/utils/flowProgress。
 */

import type { FlowState } from '@/flow/types'
import { formatDisplayWfTitle } from '@/flow/utils/flowProgress'
import { formatDateYmd } from '@/core/utils/dateFormat'
import { isEmptyScalar } from '@/core/utils/valueGuards'
import { FIN_PAY_ATTACH_TYPES } from '../types'

/** 只读/已归档态统一底部操作提示 */
export const READONLY_SAVE_HINT = '当前为只读/已归档查看态，仅支持打印与流转查阅'

/** 审批办理态统一底部操作提示 */
export const OPERATE_SAVE_HINT = '当前为审批办理态，填写意见后可执行办理或回退。'

/** 非空文本/键值守卫（防御后端 Jackson2Object null -> ""，保留数字 0） */
export function hasNonEmptyText(value: unknown): boolean {
  return !isEmptyScalar(value)
}

/**
 * 行政办公流程动态底部提示文案
 * - 编辑态：有缺填项时按顺序列出缺失必填项，全部就绪后给出可保存/提交提示
 * - 审批办理态（非归档且 isOprate）：提示填写意见后办理或回退
 * - 只读/已归档态：统一提示仅支持打印与流转查阅
 */
export function buildAdminGeneralSaveHint(
  state: Pick<FlowState, 'isFormEdit' | 'isH' | 'isOprate'>,
  missingLabels: ReadonlyArray<string>,
  readyText = '必填信息已完整，可保存或提交申请。'
): string {
  if (state.isFormEdit) {
    if (missingLabels.length === 0) return readyText
    return `还差 ${missingLabels.length} 项必填：${missingLabels.join('、')}`
  }
  if (!state.isH && state.isOprate) {
    return OPERATE_SAVE_HINT
  }
  return READONLY_SAVE_HINT
}

/**
 * 流程标题纯展示归一化
 * 仅用于表单只读标题展示槽，严禁回写 form.wfTitle（提交载荷严格保持既有拼接协议）：
 * 收敛空段拼接产生的连续双下划线及首尾悬空下划线。
 */
export function formatWfTitleDisplay(raw: string | null | undefined): string {
  return formatDisplayWfTitle(raw)
}

/**
 * 日期值安全格式化为 YYYY-MM-DD
 * 兼容：'' / null / undefined → ''；Date；13 位毫秒串或数字；10 位秒级；日期字符串
 */
export function formatDateStr(value: unknown): string {
  return formatDateYmd(value)
}

/**
 * 日期值转毫秒时间戳
 * 空值或无法解析返回 ''，保持与后端空值契约一致
 */
export function toTimestampMs(value: unknown): number | string {
  if (value === null || value === undefined || value === '') return ''
  const date = value instanceof Date ? value : new Date(String(value))
  const time = date.getTime()
  return Number.isNaN(time) ? '' : time
}

/** 当前日期 YYYY-MM-DD */
export function buildNowDate(): string {
  return formatDateYmd(new Date())
}

/** 是否空值（严格不 trim，对齐旧 validator.js 判空语义：仅 null/undefined/'' 视为空，0 与纯空格串非空） */
export function isEmptyValue(value: unknown): boolean {
  return value === null || value === undefined || value === ''
}

/** 必填校验（对齐旧 validator.js:88-95 required 在提交链路的语义） */
export function isRequiredValue(value: unknown): boolean {
  return !isEmptyValue(value)
}

/**
 * 非负数字校验（复刻旧 validator.js:54,84-86 is_positive）
 * 旧语义：匹配 positive 正则或与 0 松等（空串 '' == 0 为 true，按旧行为放行；
 * null/undefined 不放行）
 */
const POSITIVE_PATTERN = /^([1-9]\d*(\.\d*[1-9])?)|(0\.\d*[1-9])$/

export function isPositiveValue(value: unknown): boolean {
  if (value === null || value === undefined) return false
  return POSITIVE_PATTERN.test(String(value)) || Number(value) === 0
}

/**
 * 明细金额汇总并保留两位小数（复刻旧 PurchaseApply.vue:396-403 totalMoney）
 * 逐行 Number(account) 累加后 toFixed(2)
 */
export function sumAmountFixed2<K extends string = 'account'>(
  items: ReadonlyArray<Partial<Record<K, number | string | null | undefined>>>,
  key: K = 'account' as K
): string {
  let total = 0
  for (const item of items) {
    total += Number(item?.[key])
  }
  return total.toFixed(2)
}

/** 选项标签回显（按 String(value) 匹配 options，未命中返回 ''） */
export function resolveOptionLabel(
  options: ReadonlyArray<{ label: string; value: string | number }>,
  value: unknown
): string {
  if (value === null || value === undefined || value === '') return ''
  const match = options.find((opt) => String(opt.value) === String(value))
  return match ? match.label : ''
}

/** 车辆所在地名称（复刻旧 CarSpotting.vue:803-813 formlocation） */
export function resolveCarLocationName(value: unknown): string {
  switch (Number(value)) {
    case 1:
      return '公司总部'
    case 2:
      return '分公司'
    case 3:
      return '项目部'
    default:
      return ''
  }
}

/**
 * 请款单流程标题（复刻旧 FinancialInvitationApply.vue:592-600 flow_title）
 * payType == 1 为“自营项目支付请款单”，其余为“自营项目管理费用支付请款单”
 */
export function resolveFinPayFlowTitle(payType: unknown): string {
  return String(payType) === '1' ? '自营项目支付请款单' : '自营项目管理费用支付请款单'
}

/** 请款单附件类型标签（旧 FinancialInvitationApply.vue:198-291 分区文案） */
export function resolveFinPayAttachTypeLabel(type: unknown): string {
  const match = FIN_PAY_ATTACH_TYPES.find((item) => item.type === Number(type))
  return match ? match.label : ''
}

/* ------------------------------------------------------------------ */
/* 流程标题生成式（复刻旧各表单 computed 副作用式生成，新实现显式调用） */
/* ------------------------------------------------------------------ */

/** 用车申请标题 */
export function buildUseCarWfTitle(userName: string, useReason: string): string {
  return `${userName}_${useReason}_用车申请`
}

/** 办公用品领取标题 */
export function buildOfficeToolWfTitle(userName: string): string {
  return `${userName}_办公用品领用登记`
}

/** 车辆调配申请标题（旧 CarSpotting.vue:507 defWfTitle，取申请人姓名） */
export function buildCarSpottingWfTitle(applyManName: string): string {
  return `${applyManName}_车辆调配用审批申请表`
}

/** 入退宿申请标题 */
export function buildStayWfTitle(userName: string): string {
  return `${userName}_入退宿申请单`
}

/** 采购申请标题（旧 PurchaseApply.vue:377-386；isProject==1 带项目名，否则清空项目关联） */
export function buildPurchaseWfTitle(params: {
  userName: string
  isProject: unknown
  projectName: string
  reason: string
}): string {
  if (String(params.isProject) === '1') {
    return `${params.userName}_${params.projectName}_采购申请_采购原因:_${params.reason}`
  }
  return `${params.userName}_采购申请_采购原因:_${params.reason}`
}

/** 请款单标题 */
export function buildFinPayWfTitle(params: {
  userName: string
  depositDisplay: unknown
  orgname: string
  flowTitle: string
}): string {
  return `${params.userName}_申请金额:  ${params.depositDisplay ?? ''}(元)_转出账号名称:  ${
    params.orgname
  }_${params.flowTitle}`
}

/**
 * 详情对象按表单已声明键合并（复刻旧 getDetail 的 hasOwnProperty 守卫，零弱类型）
 */
export function mergeDetailFields<T extends object>(
  form: T,
  ...sources: Array<object | undefined | null>
): void {
  for (const src of sources) {
    if (!src) continue
    for (const key of Object.keys(src) as Array<keyof T & keyof typeof src>) {
      if (Object.prototype.hasOwnProperty.call(form, key)) {
        form[key] = src[key] as T[keyof T & keyof typeof src]
      }
    }
  }
}

/**
 * FlowFieldGrid 单键原地写回助手（保持同一 reactive form 引用，零弱类型）
 */
export function assignFormField<T extends object>(form: T, key: string, value: unknown): void {
  if (Object.prototype.hasOwnProperty.call(form, key)) {
    const typedKey = key as keyof T
    form[typedKey] = value as T[keyof T]
  }
}
