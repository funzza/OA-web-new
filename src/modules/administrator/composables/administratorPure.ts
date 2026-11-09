/**
 * 行政后勤与快递收发管理模块纯函数（任务卡 T-0026 §3.2）
 * 全部为无副作用纯函数，供视图与弹窗组件复用，便于单测
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95
 *
 * LI-101 落实：
 * - ③ 日期范围与查询参数统一经纯函数组装，查询/切页签的 pageNo 重置由视图层负责；
 * - ④ 导出参数经 buildDownloadParams 组装后交 Blob 下载，不再拼明文 token URL。
 */

import type {
  AdminVegetablesPageParams,
  AdminVegetablesPayload,
  ParcelAdminSignPayload,
  ParcelClientPostPayload,
  ParcelClientSignPayload,
  ParcelEnteringPayload,
  ParcelPageParams,
  ParcelVerifyPayload
} from '@/api/administrator'
import {
  DEFAULT_MY_EXPRESS_QUERY,
  DEFAULT_MY_PARCEL_QUERY,
  DEFAULT_MY_RECEIVE_QUERY,
  DEFAULT_PARCEL_PAGE_QUERY,
  DEFAULT_VEGETABLES_QUERY
} from '../types'

/** 表单校验结果 */
export interface FieldCheckResult {
  valid: boolean
  message: string
}

/** 空值判定（null / undefined / 纯空白串均为空；数字 0 不视为空） */
function isEmptyValue(value: unknown): boolean {
  if (value === null || value === undefined) return true
  if (typeof value === 'string') return value.trim() === ''
  return false
}

/** 数字补零 */
function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

/* ------------------------------------------------------------------ */
/* 一、食堂菜系（LI-101-③）                                             */
/* ------------------------------------------------------------------ */

/**
 * 菜系弹窗表单校验（纯函数，提交前调用）
 * 旧版 validateForm 因 formData 各字段未声明 rules 而恒为 true（旧 validator.js:486-488），
 * 实际零校验；新实现按任务卡 §3.2 要求补最小必填校验（菜系1），后端仍为最终权威
 */
export function validateVegetableForm(form: { vegetablesName1?: string }): FieldCheckResult {
  if (isEmptyValue(form.vegetablesName1)) {
    return { valid: false, message: '菜系1不能为空' }
  }
  return { valid: true, message: '' }
}

/**
 * 构造菜系分页查询参数（对齐旧 vegetableEdit.vue:96-102,286-287）
 * 查询页码重置由视图层负责（LI-101-③）
 */
export function buildVegetablesQuery(
  raw: Partial<AdminVegetablesPageParams>
): AdminVegetablesPageParams {
  return { ...DEFAULT_VEGETABLES_QUERY, ...raw }
}

/**
 * 日期值转保存载荷：'YYYY-MM-DD' → 本地零点毫秒时间戳；空值 → ''
 * 对齐旧 vegetableEdit.vue:268 的 util.formatTimeStamp（旧版入参为 vue-datepicker-local
 * 的 Date 对象，`new Date(dateObj).getTime()` 即本地零点毫秒）
 */
export function toVegetablesDatePayload(value: unknown): number | string {
  if (isEmptyValue(value)) return ''
  const text = String(value)
  const ymd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
  if (ymd) {
    return new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3])).getTime()
  }
  const time = new Date(text).getTime()
  return Number.isNaN(time) ? '' : time
}

/**
 * 菜系日期列展示：'yyyy-MM-dd'
 * 对齐旧 vegetableEdit.vue:39 的 dateFormat('yyyy-MM-dd') 过滤器（旧 filter/time-filter.js:46-75）
 */
export function formatVegetablesDate(value: unknown): string {
  if (isEmptyValue(value)) return ''
  const text = String(value)
  const ymd = /^(\d{4})-(\d{2})-(\d{2})/.exec(text)
  if (ymd) return `${ymd[1]}-${ymd[2]}-${ymd[3]}`
  const time = Number(text)
  if (text.trim() !== '' && !Number.isNaN(time)) {
    const date = new Date(time)
    if (!Number.isNaN(date.getTime())) {
      return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
    }
  }
  return text
}

/** 构造菜系新增/修改请求体（对齐旧 vegetableEdit.vue:261-284 展平后的 dataInfo） */
export function buildVegetablesPayload(form: {
  vegetablesId?: number | string | null
  vegetablesName1?: string
  vegetablesName2?: string
  vegetablesName3?: string
  vegetablesDate?: string
  remark?: string
}): AdminVegetablesPayload {
  return {
    vegetablesId: form.vegetablesId ?? null,
    vegetablesName1: form.vegetablesName1 ?? '',
    vegetablesName2: form.vegetablesName2 ?? '',
    vegetablesName3: form.vegetablesName3 ?? '',
    vegetablesDate: toVegetablesDatePayload(form.vegetablesDate),
    remark: form.remark ?? ''
  }
}

/* ------------------------------------------------------------------ */
/* 二、快递查询参数组装                                                 */
/* ------------------------------------------------------------------ */

/** 构造我的快递查询参数（对齐旧 MyParcel.vue:126-137,253-258） */
export function buildMyParcelQuery(raw: Partial<ParcelPageParams>): ParcelPageParams {
  return { ...DEFAULT_MY_PARCEL_QUERY, ...raw }
}

/** 构造行政收件/寄件查询参数（对齐旧 Receive.vue:254-266 与 Express.vue:227-239） */
export function buildParcelPageQuery(raw: Partial<ParcelPageParams>): ParcelPageParams {
  return { ...DEFAULT_PARCEL_PAGE_QUERY, ...raw }
}

/** 构造个人收件查询参数（对齐旧 MyReceive.vue:176-187） */
export function buildMyReceiveQuery(raw: Partial<ParcelPageParams>): ParcelPageParams {
  return { ...DEFAULT_MY_RECEIVE_QUERY, ...raw }
}

/** 构造个人寄件查询参数（对齐旧 MyExpress.vue:154-167） */
export function buildMyExpressQuery(raw: Partial<ParcelPageParams>): ParcelPageParams {
  return { ...DEFAULT_MY_EXPRESS_QUERY, ...raw }
}

/**
 * 构造导出查询参数：透传当前查询对象全量（含 pageNo/pageSize）
 * 等价旧 util.obj2String(this.param)（旧 Receive.vue:513 / Express.vue:477）
 */
export function buildDownloadParams(query: Record<string, unknown>): Record<string, unknown> {
  return { ...query }
}

/* ------------------------------------------------------------------ */
/* 三、快递录入 / 代签 / 核实 / 签收 / 寄件载荷                        */
/* ------------------------------------------------------------------ */

/** 构造行政收件录入载荷（对齐旧 Receive.vue:581-605 展平后的 parcelInfo） */
export function buildParcelEnteringPayload(form: {
  seqId?: number | string | null
  expressNumber?: string
  owner?: number | string
  ownerName?: string
  department?: number | string
  departmentName?: string
  type?: number | string
  payer?: string
  payType?: number | string
  remark?: string
}): ParcelEnteringPayload {
  return {
    seqId: form.seqId ?? '',
    expressNumber: form.expressNumber ?? '',
    owner: form.owner ?? '',
    ownerName: form.ownerName ?? '',
    department: form.department ?? '',
    departmentName: form.departmentName ?? '',
    type: form.type ?? '',
    payer: form.payer ?? '',
    payType: form.payType ?? '',
    remark: form.remark ?? ''
  }
}

/** 构造行政寄件录入载荷（对齐旧 Express.vue:544-570 展平后的 parcelInfo） */
export function buildParcelPostPayload(form: {
  seqId?: number | string | null
  expressNumber?: string
  owner?: number | string
  ownerName?: string
  department?: number | string
  departmentName?: string
  type?: number | string
  payer?: string
  payType?: number | string
  remark?: string
}): ParcelEnteringPayload {
  return buildParcelEnteringPayload(form)
}

/** 构造个人寄件发起载荷（对齐旧 MyExpress.vue:462-488 展平后的 parcelInfo） */
export function buildClientPostPayload(form: {
  seqId?: number | string | null
  expressNumber?: string
  owner?: number | string
  ownerName?: string
  department?: number | string
  departmentName?: string
  type?: number | string
}): ParcelClientPostPayload {
  return {
    seqId: form.seqId ?? '',
    expressNumber: form.expressNumber ?? '',
    owner: form.owner ?? '',
    ownerName: form.ownerName ?? '',
    department: form.department ?? '',
    departmentName: form.departmentName ?? '',
    type: form.type ?? ''
  }
}

/** 构造行政代签收载荷（对齐旧 Receive.vue:641-646） */
export function buildAdminSignPayload(form: {
  seqId?: number | string | null
  outMan?: number | string
  payer?: string
  payType?: number | string
  remark?: string
}): ParcelAdminSignPayload {
  return {
    seqId: form.seqId ?? '',
    userId: form.outMan ?? '',
    payer: form.payer ?? '',
    payType: form.payType ?? '',
    remark: form.remark ?? ''
  }
}

/** 构造行政寄件核实载荷（对齐旧 Express.vue:600-604） */
export function buildVerifyPayload(form: {
  seqId?: number | string | null
  payer?: string
}): ParcelVerifyPayload {
  return { seqId: form.seqId ?? '', payer: form.payer ?? '' }
}

/** 构造个人签收载荷（对齐旧 MyReceive.vue:364-371） */
export function buildClientSignPayload(form: {
  seqId?: number | string | null
  payer?: string
  payType?: number | string
  remark?: string
}): ParcelClientSignPayload {
  return {
    seqId: form.seqId ?? '',
    payer: form.payer ?? '',
    payType: form.payType ?? '',
    remark: form.remark ?? ''
  }
}

/**
 * 快递录入表单校验（行政收件录入 / 行政寄件录入 / 个人寄件发起共用）
 * 必填项与提示文案逐字对齐后端 DefParcelInfoDto.java:17-26 的 @NotNull 注解
 */
export function validateParcelEntryForm(form: {
  expressNumber?: string
  owner?: number | string
  department?: number | string
  type?: number | string
}): FieldCheckResult {
  if (isEmptyValue(form.expressNumber)) {
    return { valid: false, message: '单号不能为空' }
  }
  if (isEmptyValue(form.owner)) {
    return { valid: false, message: '用户ID不能为空' }
  }
  if (isEmptyValue(form.department)) {
    return { valid: false, message: '部门ID不能为空' }
  }
  if (isEmptyValue(form.type)) {
    return { valid: false, message: '包裹类型不能为空' }
  }
  return { valid: true, message: '' }
}

/** 行政代签收表单校验：取件人必填（后端 ExpressTransceiverController.java:99-101 缺 userId 报“缺少参数”） */
export function validateAdminSignForm(form: { outMan?: number | string }): FieldCheckResult {
  if (isEmptyValue(form.outMan)) {
    return { valid: false, message: '请选择取件人' }
  }
  return { valid: true, message: '' }
}

/* ------------------------------------------------------------------ */
/* 四、状态与空值映射                                                   */
/* ------------------------------------------------------------------ */

/** 包裹类型文案：0 文件 / 1 物品 / 其余空串（对齐旧 Receive.vue:91-94 等） */
export function formatParcelTypeText(value: unknown): string {
  if (value === 0 || value === '0') return '文件'
  if (value === 1 || value === '1') return '物品'
  return ''
}

/** 收件包裹状态文案：0 未取件 / 1 已取件（对齐旧 Receive.vue:96-99） */
export function formatReceiveStateText(value: unknown): string {
  if (value === 0 || value === '0') return '未取件'
  if (value === 1 || value === '1') return '已取件'
  return ''
}

/** 寄件包裹状态文案：0 未确认 / 1 已确认（对齐旧 Express.vue:96-99） */
export function formatExpressStateText(value: unknown): string {
  if (value === 0 || value === '0') return '未确认'
  if (value === 1 || value === '1') return '已确认'
  return ''
}

/** 付费模式文案：0 寄付 / 1 到付 / 其余 '/'（对齐旧 Receive.vue:115-119） */
export function formatPayTypeText(value: unknown): string {
  if (value === 0 || value === '0') return '寄付'
  if (value === 1 || value === '1') return '到付'
  return '/'
}

/**
 * 空值单元格文案：空值 → '/'，其余原样返回
 * 后端 Jackson2Object.java:20-25 把 null 序列化为 ''，与旧模板
 * `v-if="!data.item.outMan"` / `v-if="data.item.payer === ''"` 行为一致
 */
export function formatCellText(value: unknown): string {
  if (isEmptyValue(value)) return '/'
  return String(value)
}

/**
 * 行操作可用性：state !== 1 时可代取件/删除（收件）或确认/取消（寄件）
 * 对齐旧 Receive.vue:128-129 与 Express.vue:123-124 的 :disabled="data.item.state === 1"
 */
export function canOperateParcelRow(row: { state?: number | string } | null | undefined): boolean {
  if (!row) return false
  return !(row.state === 1 || row.state === '1')
}

/**
 * 序号列赋值（对齐旧各页 `parcelList[i].serialNumber = i + 1` 的页内序号语义）
 * 返回新数组，不修改入参
 */
export function assignSerialNumbers<T extends Record<string, unknown>>(
  list: T[] | null | undefined
): Array<T & { serialNumber: number }> {
  const rows = Array.isArray(list) ? list : []
  return rows.map((item, index) => ({ ...item, serialNumber: index + 1 }))
}
