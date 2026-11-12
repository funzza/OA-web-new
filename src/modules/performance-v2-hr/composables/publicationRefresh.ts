/**
 * 结果待发布错误文案与零发布刷新判定（T-0040，自旧 publicationModel.js 拆分 3/3）
 *
 * - PUBLICATION_ERROR_TEXTS：旧 Publication.vue:400-418 的自有流程失败 →
 *   准确中文引导映射，逐条承接；其余（未映射 reason、英文后端 message、
 *   传输失败）落到页面兜底文案，技术原文永不进 UI。
 * - asPreservedResult：新 core/http 以 BusinessError reject（.raw 承载原始
 *   Result），此处还原为旧「保留失败 Result」形状（.data.reasonCode），
 *   使共享 resultReasons 谓词零改动可用；传输级失败（HTTP 非 2xx / 网络 /
 *   超时）还原为无数值 code 载体，保持 isUnknownResultError 的旧语义
 *   （旧 http.js 对非 200 以字符串/axiosError reject）。
 * - isPublicationRefreshError：零发布刷新错误家族（旧 :799-811），命中即
 *   触发页面「冻结重核对」（重取 ready-set + 重新预览，绝不自动重试）。
 */
import {
  isPermissionError,
  isUnknownResultError,
  pageErrorText,
  reasonOf
} from '@/modules/performance-shared/resultReasons'

/** 自有流程失败 → 准确中文引导（旧 Publication.vue:400-418 逐条承接） */
export const PUBLICATION_ERROR_TEXTS: Record<string, string> = {
  PERF_STALE_VERSION: '发布组数据已被更新，请刷新后重新预览',
  PERF_PREVIEW_STALE: '预览已过期，请重新预览后再发布',
  PERF_PREVIEW_EXPIRED: '预览已过期，请重新预览后再发布',
  PERF_PUBLICATION_SET_MISMATCH: '就绪结果集合已变化，请刷新后重新预览',
  PERF_PREVIEW_CONTRACT_MISMATCH:
    '预览的发布后影响与本期发布要求不一致，未发布任何结果，请重新预览后再确认',
  PERF_OPERATION_IN_PROGRESS: '操作进行中，请稍候再试',
  PERF_RESULT_NOT_READY: '仍有结果未就绪，不能发布；请刷新后重试',
  PERF_ABNORMAL_REASON_REQUIRED: '所选员工包含异常发布，请填写异常发布原因',
  PERF_ALREADY_PUBLISHED: '所选结果已发布过，请刷新后核对',
  PERF_CROSS_GROUP_PUBLISH: '只能发布本人当期发布组的结果',
  PERF_HARD_LOCKED: '本期考核已锁定，不能发布',
  PERF_PERIOD_REQUIRED: '请选择考核周期后重试',
  PERF_INVALID_PERIOD: '考核周期无效，请重新选择',
  PERF_PERIOD_NOT_FOUND: '考核周期不存在或不可用，请重新选择',
  PERF_PUBLICATION_PAUSED: '发布功能暂不可用，请稍后再试',
  PERF_FORBIDDEN: '您没有执行该操作的权限',
  PERF_DATA_SCOPE_DENIED: '您没有执行该操作的权限'
}

/** BusinessError 形状（core/http/types.ts；仅按结构识别，不 import 类避免层次反向） */
interface BusinessErrorLike {
  code?: unknown
  message?: unknown
  raw?: unknown
}

/**
 * 把 http 层 rejection 还原为旧「保留失败 Result」形状：
 * - 业务失败（HTTP 200 + code 非 0/1/2）：还原 .raw（完整 Result，
 *   .data.reasonCode 可读，.code 数值 → 已知结果）；
 * - 传输级失败（HTTP 非 2xx，code>=400）：还原为无数值 code 载体，
 *   保持 isUnknownResultError=true（必须保留命令与幂等键同键重放）；
 * - 网络层失败（raw=axiosError，code 为字符串）：原样透传 axiosError。
 */
export function asPreservedResult(error: unknown): unknown {
  if (!error || typeof error !== 'object' || !('raw' in error)) return error
  const business = error as BusinessErrorLike
  const isTransportLevel = typeof business.code === 'number' && business.code >= 400
  const raw = business.raw
  if (!isTransportLevel && raw && typeof raw === 'object') {
    return raw
  }
  if (isTransportLevel) {
    return { message: business.message }
  }
  return raw
}

/**
 * 零发布刷新错误家族（旧 publicationModel.js:799-811）：命中即丢弃在途
 * 命令、冻结页面重核对（重取 ready-set → 重新预览 → 用户重新确认），
 * 绝无部分成功、绝不止重试失败条目。
 */
export function isPublicationRefreshError(error: unknown): boolean {
  const reason = reasonOf(asPreservedResult(error))
  if (!reason) return false
  return (
    reason === 'PERF_ALREADY_PUBLISHED' ||
    reason === 'PERF_PUBLICATION_SET_MISMATCH' ||
    reason === 'PERF_RESULT_NOT_READY' ||
    reason === 'PERF_ABNORMAL_REASON_REQUIRED' ||
    reason === 'PERF_PREVIEW_STALE' ||
    reason === 'PERF_PREVIEW_EXPIRED' ||
    reason === 'PERF_STALE_VERSION' ||
    reason === 'PERF_HARD_LOCKED' ||
    reason === 'PERF_CROSS_GROUP_PUBLISH'
  )
}

/** 自有流程失败文案（旧 pageErrorText(error, PUBLICATION_ERROR_TEXTS, fallback)） */
export function publicationErrorText(error: unknown, fallback?: string): string {
  return pageErrorText(asPreservedResult(error), PUBLICATION_ERROR_TEXTS, fallback)
}

/** 平台/数据范围权限拒绝（旧 isPermissionError，经信封还原适配） */
export function isPublicationPermissionError(error: unknown): boolean {
  return isPermissionError(asPreservedResult(error))
}

/** 提交后业务结果未知：必须保留确切命令与幂等键同键重放（旧 isUnknownResultError） */
export function isUnknownPublicationResultError(error: unknown): boolean {
  return isUnknownResultError(asPreservedResult(error))
}
