/**
 * 人工催办响应严格解析（T-0040）
 *
 * 移植旧 progressModel.js 催办解析面（基准 76d3468，:49-81 常量表、
 * :487-604 解析器，行为零改动；从 progressParse.ts 拆出以满足单文件 400 行
 * 门禁）。解析严格 fail-closed：五计数类型错误、异常对象诊断字段残缺/计数
 * 不符/条目损坏一律以 ProgressResponseError 拒绝整包。
 */
import type { ApiResult } from '@/types/api'

/**
 * 催办异常对象六类规范 subjectType（backend API-CONTRACT §5.8 表 519-526 行，
 * PerformanceV2ReminderContract，旧 :49-56）。
 */
export const REMINDER_SUBJECT_TYPES = [
  'PUBLICATION_GROUP_OBLIGATION',
  'CONFIRMATION_ROUND',
  'OBJECTION_ITEM',
  'EMPLOYEE_FORM_SUBMISSION',
  'EVALUATOR_ASSIGNMENT_SET',
  'MUTUAL_BATCH'
] as const

/** 催办异常对象类型中文标签（站内文案，绝不外泄原始 token，旧 :62-69） */
export const REMINDER_SUBJECT_TYPE_LABELS: Record<string, string> = {
  PUBLICATION_GROUP_OBLIGATION: '公示组义务',
  CONFIRMATION_ROUND: '结果确认轮次',
  OBJECTION_ITEM: '异议处理项',
  EMPLOYEE_FORM_SUBMISSION: '员工自评表',
  EVALUATOR_ASSIGNMENT_SET: '考评人评分任务',
  MUTUAL_BATCH: '部门互评批次'
}

/** 催办异常对象两码原因的中文文案（旧 :78-81；原始 PERF_* 码绝不进 UI） */
export const REMINDER_FAILED_SUBJECT_REASONS: Record<string, string> = {
  PERF_REMINDER_SUBJECT_UNREADABLE: '待办对象数据无法读取',
  PERF_REMINDER_RECIPIENT_UNAVAILABLE: '待办对象缺少可用收件人'
}

/** 催办异常对象明细（rootId/subjectId 保持服务端十进制字符串以保大整数精度） */
export interface ReminderFailedSubject {
  rootId: string | null
  subjectId: string | null
  subjectType: string
  code: string
  message: string
}

/** POST /reminders/dispatch 冻结五计数解析结果 */
export interface ReminderDispatchResult {
  businessDate: string
  actualPendingCount: number
  createdOutboxCount: number
  existingSameDayCount: number
  skippedCompletedCount: number
  failedSubjectCount: number
  failedSubjects: ReminderFailedSubject[]
}

/** 严格解析失败错误（与 progressParse.ts 同名同构） */
function invalidEnvelope(message: string): Error {
  const error = new Error(message)
  error.name = 'ProgressResponseError'
  ;(error as { code?: unknown }).code = 'PERF_INTERNAL_ERROR'
  return error
}

/** 是否催办响应严格解析失败（ProgressResponseError） */
export function isProgressResponseError(error: unknown): boolean {
  return Boolean(
    error &&
    typeof error === 'object' &&
    (error as { name?: unknown }).name === 'ProgressResponseError'
  )
}

/** 催办异常对象明细线结构 */
interface ReminderFailedSubjectWire {
  rootId?: unknown
  subjectId?: unknown
  subjectType?: unknown
  code?: unknown
  message?: unknown
}

/** POST /reminders/dispatch data 线结构 */
export interface ReminderDispatchDataWire {
  businessDate?: unknown
  actualPendingCount?: unknown
  createdOutboxCount?: unknown
  existingSameDayCount?: unknown
  skippedCompletedCount?: unknown
  failedSubjectCount?: unknown
  failedSubjects?: unknown
}

/** 可空服务端编号：null、Jackson2Object 空串或十进制字符串（旧 :487-489） */
function isReminderSubjectId(value: unknown): value is string | null {
  return value === null || value === '' || (typeof value === 'string' && /^\d+$/.test(value))
}

function isCanonicalReminderSubjectType(value: unknown): value is string {
  return (
    typeof value === 'string' && (REMINDER_SUBJECT_TYPES as readonly string[]).indexOf(value) !== -1
  )
}

/** 一个规范异常对象类型的站内中文标签：未知值回落，绝不外泄原始 token（旧 :475-478） */
export function reminderSubjectTypeLabel(subjectType: unknown): string {
  if (!subjectType) return '未知对象类型'
  return REMINDER_SUBJECT_TYPE_LABELS[subjectType as string] || '未知对象类型'
}

/** 一个异常对象原因码的业务文案（绝不渲染原始 PERF_* 线值码，旧 :481-484） */
export function reminderFailedSubjectReason(code: unknown): string {
  if (!code) return '未知原因'
  return REMINDER_FAILED_SUBJECT_REASONS[code as string] || '未知原因'
}

/**
 * 归一配对的异常对象诊断（旧 :501-558）：两个字段全有或全无——旧后端两者
 * 皆缺读作 0/[]；只带其一、计数类型错误、明细非数组、计数与明细数不符、
 * 条目损坏都是显式解析失败，绝不静默补零/截断/丢弃。索引遍历而非 forEach：
 * forEach 跳洞会让稀疏数组短于已校验的计数。code 先做 string 类型检查再做
 * 成员测试：hasOwnProperty 会把键参数字符串化，['PERF_..._UNREADABLE']
 * 数组否则会蒙混过关。
 */
function parseReminderFailedSubjects(data: ReminderDispatchDataWire): {
  failedSubjectCount: number
  failedSubjects: ReminderFailedSubject[]
} {
  const seen: ReminderFailedSubject[] = []
  const hasCount =
    Object.prototype.hasOwnProperty.call(data, 'failedSubjectCount') &&
    data.failedSubjectCount !== undefined &&
    data.failedSubjectCount !== null &&
    data.failedSubjectCount !== ''
  const hasSubjects =
    Object.prototype.hasOwnProperty.call(data, 'failedSubjects') &&
    data.failedSubjects !== undefined &&
    data.failedSubjects !== null &&
    data.failedSubjects !== ''
  if (!hasCount && !hasSubjects) {
    return { failedSubjectCount: 0, failedSubjects: [] }
  }
  if (!hasCount || !hasSubjects) {
    throw invalidEnvelope('催办响应的异常对象诊断字段不完整')
  }
  if (
    typeof data.failedSubjectCount !== 'number' ||
    !Number.isInteger(data.failedSubjectCount) ||
    data.failedSubjectCount < 0
  ) {
    throw invalidEnvelope('催办响应的异常对象计数无效')
  }
  if (!Array.isArray(data.failedSubjects)) {
    throw invalidEnvelope('催办响应的异常对象明细无效')
  }
  if (data.failedSubjectCount !== data.failedSubjects.length) {
    throw invalidEnvelope('催办响应的异常对象计数与明细不一致')
  }
  for (let index = 0; index < data.failedSubjects.length; index++) {
    const subject = data.failedSubjects[index] as ReminderFailedSubjectWire | null
    if (!subject || typeof subject !== 'object' || Array.isArray(subject)) {
      throw invalidEnvelope('催办响应的异常对象明细项无效')
    }
    if (!isCanonicalReminderSubjectType(subject.subjectType)) {
      throw invalidEnvelope('催办响应的异常对象类型无效')
    }
    if (
      typeof subject.code !== 'string' ||
      !Object.prototype.hasOwnProperty.call(REMINDER_FAILED_SUBJECT_REASONS, subject.code)
    ) {
      throw invalidEnvelope('催办响应的异常对象原因无效')
    }
    if (typeof subject.message !== 'string' || !subject.message) {
      throw invalidEnvelope('催办响应的异常对象原因说明无效')
    }
    if (!isReminderSubjectId(subject.rootId) || !isReminderSubjectId(subject.subjectId)) {
      throw invalidEnvelope('催办响应的异常对象编号无效')
    }
    seen.push({
      rootId: subject.rootId === '' ? null : subject.rootId,
      subjectId: subject.subjectId === '' ? null : subject.subjectId,
      subjectType: subject.subjectType,
      code: subject.code,
      message: subject.message
    })
  }
  return { failedSubjectCount: data.failedSubjectCount, failedSubjects: seen }
}

/**
 * 解析 POST /reminders/dispatch 冻结五计数响应（旧 :573-604）：计数原样读
 * 取——客户端绝不推导/重算/虚构任何计数；businessDate 是服务端工作日值，
 * 绝非客户端计算。加性异常诊断告知 HR 哪些对象无法催办；它们是同一尝试的
 * 非独占视图（五计数不是它的划分），已知落定的写入结果不因带异常而翻案。
 */
export function parseReminderDispatchEnvelope(
  envelope: ApiResult<unknown> | ReminderDispatchDataWire | null | undefined
): ReminderDispatchResult {
  const rawData =
    envelope && typeof envelope === 'object' && 'data' in envelope
      ? (envelope as ApiResult<unknown>).data
      : envelope
  if (!rawData || typeof rawData !== 'object' || Array.isArray(rawData)) {
    throw invalidEnvelope('催办响应无效，请稍后重试')
  }
  const data = rawData as ReminderDispatchDataWire
  if (typeof data.businessDate !== 'string' || !data.businessDate) {
    throw invalidEnvelope('催办结果缺少业务日期，请稍后重试')
  }
  if (
    typeof data.actualPendingCount !== 'number' ||
    !Number.isInteger(data.actualPendingCount) ||
    data.actualPendingCount < 0
  ) {
    throw invalidEnvelope('催办响应的实际待办计数无效')
  }
  if (
    typeof data.createdOutboxCount !== 'number' ||
    !Number.isInteger(data.createdOutboxCount) ||
    data.createdOutboxCount < 0
  ) {
    throw invalidEnvelope('催办响应的新建提醒计数无效')
  }
  if (
    typeof data.existingSameDayCount !== 'number' ||
    !Number.isInteger(data.existingSameDayCount) ||
    data.existingSameDayCount < 0
  ) {
    throw invalidEnvelope('催办响应的当日已有计数无效')
  }
  if (
    typeof data.skippedCompletedCount !== 'number' ||
    !Number.isInteger(data.skippedCompletedCount) ||
    data.skippedCompletedCount < 0
  ) {
    throw invalidEnvelope('催办响应的跳过已完成计数无效')
  }
  const failures = parseReminderFailedSubjects(data)
  return {
    businessDate: data.businessDate,
    actualPendingCount: data.actualPendingCount,
    createdOutboxCount: data.createdOutboxCount,
    existingSameDayCount: data.existingSameDayCount,
    skippedCompletedCount: data.skippedCompletedCount,
    failedSubjectCount: failures.failedSubjectCount,
    failedSubjects: failures.failedSubjects
  }
}
