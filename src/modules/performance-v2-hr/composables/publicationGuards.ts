/**
 * 结果待发布公共守卫谓词与错误类（T-0040，自旧 publicationModel.js 提取）
 *
 * 旧文件内私有的参数/形状谓词、信封读取工具与两个错误类
 * （:86-127,190-235 零改动提取），供 model / receipts / commands /
 * blockers 共用，避免 400 行门禁下重复定义；依赖保持单向（本文件不引
 * 其他 publication 模块）。
 */
import type { PublicationPeriodIdentity } from '@/api/performance-v2-hr/publication'

/** 解析失败（旧 :86-91 invalidPublicationResponse） */
export class PublicationResponseError extends Error {
  readonly code: string

  constructor(message: string) {
    super(message)
    this.name = 'PublicationResponseError'
    this.code = 'PERF_INTERNAL_ERROR'
  }
}

/** 携带稳定域 reason 的业务拒绝（旧 :93-97 codedError） */
export class PublicationCodedError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'PublicationCodedError'
    this.code = code
  }
}

export function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value > 0
}

export function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value >= 0
}

export function isNonblankString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

export function trimNonblank(value: unknown): string {
  if (value == null) return ''
  return String(value).trim()
}

/** 周期身份谓词（旧 :99-102 isPeriodIdentity） */
export function isPeriodIdentity(value: unknown): value is PublicationPeriodIdentity {
  const period = value as PublicationPeriodIdentity | null | undefined
  return Boolean(
    period &&
    typeof period.periodType === 'string' &&
    period.periodType &&
    typeof period.periodKey === 'string' &&
    period.periodKey
  )
}

/** 携带能力字段的响应对象 */
export interface PublicationCapabilityCarrier {
  publicationContractVersion?: unknown
  publicationEnabled?: unknown
}

/** 读取信封 data（旧 parse 均读 envelope.data；兼容已剥壳对象，缺有效对象即解析失败） */
export function envelopeData<T extends object = object>(envelope: unknown): T {
  if (!envelope || typeof envelope !== 'object' || Array.isArray(envelope)) {
    throw new PublicationResponseError('发布响应无效，请稍后重试')
  }
  const record = envelope as {
    data?: unknown
    publisherGroupId?: unknown
    schemaVersion?: unknown
    executable?: unknown
    committed?: unknown
  }
  const data =
    'data' in record
      ? record.data
      : 'publisherGroupId' in record ||
          'schemaVersion' in record ||
          'executable' in record ||
          'committed' in record
        ? record
        : undefined
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new PublicationResponseError('发布响应无效，请稍后重试')
  }
  return data as T
}

/** 能力字段宽松读取（旧 :225-235 capabilityValueOf） */
export function capabilityValueOf(
  data: PublicationCapabilityCarrier,
  key: 'publicationContractVersion' | 'publicationEnabled'
): string | boolean | null {
  if (!Object.prototype.hasOwnProperty.call(data, key)) return null
  const value = data[key]
  if (key === 'publicationEnabled') {
    return value === true || value === false ? value : null
  }
  return isNonblankString(value) ? value : null
}
