/**
 * 行政后勤流程表单共享纯函数（任务卡 T-0050）
 * 复刻旧前端工具函数行为（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - util.js:117-141（format）、util.js:172-175（formatTimeStamp）、util.js:544-556（getNowDate）
 * - validator.js:54,84-95,474-476（is_positive / required / isEmpty）
 * - PurchaseApply.vue:396-403（totalMoney 汇总）
 * - CarSpotting.vue:803-813（所在地名称）、FinancialInvitationApply.vue:592-600（请款单标题）
 * - 各表单 wfTitle 生成式（UseCarApply.vue:373、OfficeToolApply.vue:308、
 *   CarSpotting.vue:507、PurchaseApply.vue:377-386、FinancialInvitationApply.vue:573、
 *   StateOutApply.vue:340）
 * 日期助手语义与 T-0025 已合入的 carQualPure.formatDateSafe/toTimestampMs 保持一致
 * （兼容 Date、13 位毫秒、10 位秒、日期字符串；旧 util.format 仅支持字符串）。
 * 本文件为主 Agent 冻结的共享实现，各分片 Subagent 只读。
 */

import { FIN_PAY_ATTACH_TYPES } from '../types'

/** 补零 */
function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value)
}

/**
 * 日期值安全格式化为 yyyy-MM-dd（复刻旧 util.format 输出口径）
 * 兼容：'' / null / undefined → ''；Date；13 位毫秒串或数字；10 位秒级；日期字符串
 */
export function formatDateStr(value: unknown): string {
  if (value === null || value === undefined || value === '') return ''
  let date: Date | null = null
  if (value instanceof Date) {
    date = value
  } else if (typeof value === 'number') {
    date = new Date(value > 1e11 ? value : value * 1000)
  } else {
    const text = String(value).trim()
    if (/^\d{13}$/.test(text)) {
      date = new Date(Number(text))
    } else if (/^\d{10}$/.test(text)) {
      date = new Date(Number(text) * 1000)
    } else if (text) {
      date = new Date(text.replace(/-/g, '/').replace(/T|Z/g, ' ').trim())
    }
  }
  if (!date || Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

/**
 * 日期值转毫秒时间戳（复刻旧 util.formatTimeStamp，util.js:172-175）
 * 空值 → ''；无法解析 → ''（旧实现返回 NaN，JSON 序列化为 null，等价空值语义）
 */
export function toTimestampMs(value: unknown): number | string {
  if (value === null || value === undefined || value === '') return ''
  const date = value instanceof Date ? value : new Date(String(value))
  const time = date.getTime()
  return Number.isNaN(time) ? '' : time
}

/** 当前日期 yyyy-MM-dd（复刻旧 util.getNowDate，util.js:544-556） */
export function buildNowDate(): string {
  const now = new Date()
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`
}

/**
 * 是否空值（对齐旧 validator.js:474-476 isEmpty：0 与非空串均非空）
 * 旧 validateForm 对 required 字段即按此判定
 */
export function isEmptyValue(value: unknown): boolean {
  if (value === 0) return false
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
/* 流程标题生成式（复刻旧各表单 computed 副作用式生成，新实现显式调用）      */
/* ------------------------------------------------------------------ */

/** 用车申请标题（旧 UseCarApply.vue:373） */
export function buildUseCarWfTitle(userName: string, useReason: string): string {
  return `${userName}_${useReason}_用车申请`
}

/** 办公用品领取标题（旧 OfficeToolApply.vue:308） */
export function buildOfficeToolWfTitle(userName: string): string {
  return `${userName}_办公用品领用登记`
}

/** 车辆调配申请标题（旧 CarSpotting.vue:507 defWfTitle，取申请人姓名） */
export function buildCarSpottingWfTitle(applyManName: string): string {
  return `${applyManName}_车辆调配用审批申请表`
}

/** 入退宿申请标题（旧 StateOutApply.vue:340） */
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

/** 请款单标题（旧 FinancialInvitationApply.vue:573） */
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
