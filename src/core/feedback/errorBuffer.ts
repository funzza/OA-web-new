/**
 * 纯内存脱敏报错环形缓存（T-0074）
 * 固定容量 5 条，FIFO 淘汰最旧记录，仅存内存不落盘，自动跳过反馈接口自身避免递归。
 */

import { sanitizeDiagnosticText, stripUrlQuery } from './sanitizer'
import type { DiagnosticErrorRecord, RecordDiagnosticErrorInput } from './types'

export const DIAGNOSTIC_ERROR_BUFFER_CAPACITY = 5
export const FEEDBACK_ENDPOINT_PATH = '/msg/feedBack'
const MAX_ERROR_MESSAGE_LENGTH = 240

const errorRingBuffer: DiagnosticErrorRecord[] = []

function pad2(num: number): string {
  return String(num).padStart(2, '0')
}

function formatLocalTimestamp(date: Date = new Date()): string {
  const year = date.getFullYear()
  const month = pad2(date.getMonth() + 1)
  const day = pad2(date.getDate())
  const hour = pad2(date.getHours())
  const minute = pad2(date.getMinutes())
  const second = pad2(date.getSeconds())
  return `${year}-${month}-${day} ${hour}:${minute}:${second}`
}

/**
 * 判断请求地址是否为反馈提交接口本身（避免提交失败时自递归记录）
 */
export function isFeedbackEndpoint(rawUrl?: string): boolean {
  const pathname = stripUrlQuery(rawUrl).toLowerCase()
  if (!pathname) {
    return false
  }
  const normalized = pathname.startsWith('/') ? pathname : `/${pathname}`
  return (
    normalized === FEEDBACK_ENDPOINT_PATH.toLowerCase() ||
    normalized.endsWith(FEEDBACK_ENDPOINT_PATH.toLowerCase())
  )
}

/**
 * 向纯内存环形缓存写入一条已脱敏的诊断错误
 * - 跳过 /msg/feedBack 自身
 * - 绝不接收/存储 body/header/token/params 明文
 * - 超过 5 条自动 FIFO 淘汰最旧记录
 */
export function recordDiagnosticError(
  input: RecordDiagnosticErrorInput
): DiagnosticErrorRecord | null {
  const cleanPath = input.pathname ? stripUrlQuery(input.pathname) : ''

  if (input.source === 'http' && isFeedbackEndpoint(cleanPath)) {
    return null
  }

  const sanitizedMsg = sanitizeDiagnosticText(input.message, MAX_ERROR_MESSAGE_LENGTH) || '未知异常'

  const record: DiagnosticErrorRecord = {
    source: input.source,
    timestamp: input.timestamp || formatLocalTimestamp(),
    message: sanitizedMsg
  }

  if (input.method) {
    record.method = input.method.toUpperCase()
  }
  if (cleanPath) {
    record.pathname = cleanPath
  }
  if (typeof input.statusCode === 'number' && Number.isFinite(input.statusCode)) {
    record.statusCode = input.statusCode
  }
  if (typeof input.bizCode === 'number' && Number.isFinite(input.bizCode)) {
    record.bizCode = input.bizCode
  }

  if (errorRingBuffer.length >= DIAGNOSTIC_ERROR_BUFFER_CAPACITY) {
    errorRingBuffer.shift()
  }
  errorRingBuffer.push(record)

  return { ...record }
}

/**
 * 获取近期脱敏报错列表（返回浅拷贝，避免外部篡改内部缓存）
 */
export function getRecentDiagnosticErrors(): DiagnosticErrorRecord[] {
  return errorRingBuffer.map((item) => ({ ...item }))
}

/**
 * 清空内存报错环形缓存
 */
export function clearDiagnosticErrors(): void {
  errorRingBuffer.length = 0
}
