/**
 * 系统日志、文件审计记录与开标人员管理纯函数
 * 全部为无副作用纯函数，供视图与组件复用，便于单测（任务卡 T-0017 §3.2）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95
 */

import type {
  LogTypeDictItem,
  SysLogPageParams,
  FileOperationRecordPageParams,
  FileAccessReqRecordPageParams,
  BidOpenManPageParams,
  BidOpenStaffQueryParams
} from '@/api/system/auditBid'
import type { BidOpenStaffFormModel } from '../types'

/** 批量操作前置校验结果（对齐旧 util.js:620-624 的返回值结构） */
export interface BidOpenBatchCheckResult {
  isOk: boolean
  ids: Array<number | string>
  error: string
}

/** 月/日/时/分/秒补零 */
function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

/** Date 格式化为 'YYYY-MM-DD HH:mm:ss'（对齐旧 vue-datepicker-local 的 format） */
function formatDate(value: Date): string {
  const year = value.getFullYear()
  const month = pad2(value.getMonth() + 1)
  const day = pad2(value.getDate())
  const hours = pad2(value.getHours())
  const minutes = pad2(value.getMinutes())
  const seconds = pad2(value.getSeconds())
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`
}

/**
 * 归一化时间值为 'YYYY-MM-DD HH:mm:ss' 字符串
 * 对照旧前端 Log.vue:25,30、FileOperationRecord.vue:25,30、FileAccessReqRecord.vue:16,21
 * （vue-datepicker-local 均配置 format="YYYY-MM-DD HH:mm:ss"）
 * null / undefined / 空串原样返回空串；Date 补零格式化；非空字符串 trim 后原样返回；
 * 其他类型（含 number）无旧版依据，按空值处理
 */
export function normalizeTimeValue(value: Date | string | number | null | undefined): string {
  if (value === null || value === undefined) return ''
  if (value instanceof Date) return formatDate(value)
  if (typeof value === 'string') return value.trim()
  return ''
}

/**
 * 构造系统日志查询参数：归一化 startTime / endTime，其余字段透传
 * 对照旧前端 Log.vue:75-85（paramData）与 Log.vue:187（loadData 直接提交 param）
 */
export function buildSysLogQuery(raw: Partial<SysLogPageParams>): SysLogPageParams {
  return {
    ...raw,
    startTime: normalizeTimeValue(raw.startTime),
    endTime: normalizeTimeValue(raw.endTime)
  }
}

/**
 * 构造文件操作记录查询参数：归一化 startTime / endTime，clientType 缺失时兜底 ''
 * clientType 兜底为 LI-078「clientType 默认值保障」：旧 FileOperationRecord.vue:104-113 的
 * paramData 缺失 clientType，导致重置后查询不带该字段；新实现保证每次查询都携带 clientType
 */
export function buildFileOperationRecordQuery(
  raw: Partial<FileOperationRecordPageParams>
): FileOperationRecordPageParams {
  return {
    ...raw,
    clientType: raw.clientType ?? '',
    startTime: normalizeTimeValue(raw.startTime),
    endTime: normalizeTimeValue(raw.endTime)
  }
}

/**
 * 构造文件权限申请记录查询参数：归一化 startTime / endTime，其余字段透传
 * 对照旧前端 FileAccessReqRecord.vue:117-127（paramData）与 FileAccessReqRecord.vue:246
 */
export function buildFileAccessReqQuery(
  raw: Partial<FileAccessReqRecordPageParams>
): FileAccessReqRecordPageParams {
  return {
    ...raw,
    startTime: normalizeTimeValue(raw.startTime),
    endTime: normalizeTimeValue(raw.endTime)
  }
}

/**
 * 构造开标人员查询参数：deleteMark 缺失兜底 0，isHeadOrg 缺失兜底 null（全部）
 * 对照旧前端 BidOpen.vue:249-255（pageBidOpenUser 固定 deleteMark = 0、isHeadOrg 初值 null）
 */
export function buildBidOpenManQuery(raw: Partial<BidOpenManPageParams>): BidOpenManPageParams {
  return {
    ...raw,
    deleteMark: raw.deleteMark ?? 0,
    isHeadOrg: raw.isHeadOrg ?? null
  }
}

/**
 * 构造开标人员选人查询参数：pageSize 缺失兜底 5
 * 对照旧前端 UserGrid.vue:51-58（paramData.pageSize 固定 5）
 */
export function buildBidOpenStaffQuery(
  raw: Partial<BidOpenStaffQueryParams>
): BidOpenStaffQueryParams {
  return {
    ...raw,
    pageSize: raw.pageSize ?? 5
  }
}

/**
 * 把展示值转成比较用数字：null / undefined / 空串 / 非有限数返回 null（按无匹配处理）
 * 说明：旧模板用宽松 == 比较（如 '' == 0 为真）会导致空值误命中，此处按语义显式收敛
 */
function toDisplayNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

/**
 * 日志类型字典映射：按 keyValue 匹配 valueName，未命中返回 ''
 * 对照旧前端 Log.vue:235-242（getLogType：find(keyValue == val) 后取 valueName || ''）
 */
export function formatLogTypeName(
  dict: LogTypeDictItem[] | undefined | null,
  logType: unknown
): string {
  if (!Array.isArray(dict) || dict.length === 0) return ''
  const target = String(logType)
  const matched = dict.find((item) => String(item.keyValue) === target)
  return matched?.valueName ?? ''
}

/**
 * 文件操作类型文案：0 上传 / 1 下载 / 2 预览 / 3 删除，其他 '-'
 * 对照旧前端 FileOperationRecord.vue:61-66
 */
export function formatFileOperationType(value: unknown): string {
  const num = toDisplayNumber(value)
  if (num === 0) return '上传'
  if (num === 1) return '下载'
  if (num === 2) return '预览'
  if (num === 3) return '删除'
  return '-'
}

/**
 * 文件权限申请状态文案：0 未处理 / 1 允许 / 2 拒绝 / 3 取消 / 4 超时，其他 '-'
 * 对照旧前端 FileAccessReqRecord.vue:64-70
 */
export function formatFileAccessStatus(value: unknown): string {
  const num = toDisplayNumber(value)
  if (num === 0) return '未处理'
  if (num === 1) return '允许'
  if (num === 2) return '拒绝'
  if (num === 3) return '取消'
  if (num === 4) return '超时'
  return '-'
}

/**
 * 文件权限申请是否可处理（同意/拒绝按钮可用性）：仅 toDisplayNumber(value) === 0 可点
 * 对照旧前端 FileAccessReqRecord.vue:77-81（authorized != 0 时禁用同意/拒绝）
 * 铁律四：authorized 空串（Jackson null -> ""）经 toDisplayNumber 回落 null，
 * 严禁裸 Number('') === 0 把空串误判为「未处理」致同意/拒绝按钮可点
 */
export function canHandleFileAccess(value: unknown): boolean {
  return toDisplayNumber(value) === 0
}

/**
 * 文件权限申请类型文案：0 阅览 / 1 下载，其他 '-'
 * 对照旧前端 FileAccessReqRecord.vue:72-75
 */
export function formatFileAccessType(value: unknown): string {
  const num = toDisplayNumber(value)
  if (num === 0) return '阅览'
  if (num === 1) return '下载'
  return '-'
}

/**
 * 是否总公司文案：Number(value) === 1 为 '是'，其他 '否'
 * 对照旧前端 BidOpen.vue:43-46（isHeadOrg == 1 是，否则否）
 */
export function formatIsHeadOrg(value: unknown): string {
  return Number(value) === 1 ? '是' : '否'
}

/**
 * 收集开标人员选中行 seqId：过滤空值并保持顺序
 * 对照旧前端 BidOpen.vue:301-303（data.idName = 'seqId'）与 util.js:599-600（按 idName 取 id）
 */
export function collectBidOpenSeqIds(
  rows: Array<{ seqId?: number | string }> | undefined | null
): Array<number | string> {
  if (!Array.isArray(rows)) return []
  const ids: Array<number | string> = []
  rows.forEach((row) => {
    const seqId = row?.seqId
    if (seqId !== undefined && seqId !== null && seqId !== '') ids.push(seqId)
  })
  return ids
}

/**
 * 开标人员批量操作前置校验：空选中返回 '请选择需要操作的信息！'
 * 对照旧前端 util.js:594-627 checkBatchOption（type 1 删除无状态限制，lists 为空即拦截）
 */
export function checkBidOpenBatchOption(
  rows: Array<{ seqId?: number | string }> | undefined | null
): BidOpenBatchCheckResult {
  const ids = collectBidOpenSeqIds(rows)
  if (ids.length === 0) {
    return { isOk: false, ids: [], error: '请选择需要操作的信息！' }
  }
  return { isOk: true, ids, error: '' }
}

/**
 * 开标人员表单校验：staffName 必填、isHeadOrg 必填
 * 对照旧前端 BidOpen.vue:110-128（postData 的 required 规则与 ruleTexts 文案）
 */
export function validateBidOpenStaffForm(form: BidOpenStaffFormModel): {
  isOk: boolean
  error: string
} {
  if (!form || !String(form.staffName ?? '').trim()) {
    return { isOk: false, error: '开标人员不能为空' }
  }
  if (String(form.isHeadOrg ?? '').trim() === '') {
    return { isOk: false, error: '是否总公司不能为空' }
  }
  return { isOk: true, error: '' }
}
