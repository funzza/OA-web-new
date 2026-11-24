/**
 * 绩效 V2 域错误原因谓词（T-0035 移植）
 *
 * 移植自旧 `src/views/performance/v2/shared/resultReasons.js`（只读参照
 * 76d3468 基准，362 行，行为零改动）。
 *
 * 后端经通用 Result 出口对每条命令返回一个结构化失败：HTTP 200、顶层
 * 数值 code（-1 为绩效域失败）、可展示 message 在顶层，稳定域 reason 与
 * 批量校验 details 在 `data` 内：
 *
 *   { code: -1, message: '可直接展示的一条错误说明',
 *     data: { reasonCode: 'PERF_STALE_VERSION', details: [] } }
 *
 * 仅声明真实页面恢复流程会消费的原因，不是后端全量错误登记表，也不携带
 * 展示文案：`Result.message` 是唯一的面向用户文本。
 *
 * 所有谓词接受通用请求路径下发的保留失败 Result
 * （`preserveResultError: true`）；不是此类 Result 的 rejection（网络/超时
 * 以字符串或 axios 错误 reject）业务结果未知，由 `isUnknownResultError` 判别。
 *
 * 双形态兼容（T-0043 横切统一）：新 http 层失败 rejection 为 `BusinessError`，
 * 原始 Result 挂 `.raw`（src/core/http/types.ts:35-45）。谓词经
 * `failedResultRecordOf` 同时读取两形态——完整信封/裸 Result 自身 `.data` 与
 * BusinessError 的 `.raw.data`；`isUnknownResultError` 经 `carriesResultBody`
 * 按 `.raw` 形状判别「Result 本体 vs 原始传输错误」，不按 code 量级。
 * 判别与还原的单一来源在 `resultEnvelope.ts`。
 */
import { extractOaFailedResult, extractOaFailureReason } from '@/types/api'
import { carriesResultBody, failedResultRecordOf } from './resultEnvelope'

/** 保留失败 Result 的形状（宽松口径：谓词需容忍任意入参） */
export interface PreservedFailedResult {
  code?: unknown
  message?: unknown
  data?: { reasonCode?: unknown; details?: unknown } | null
}

const REASON_SETS: Record<string, string[]> = {
  PERMISSION: ['PERF_FORBIDDEN', 'PERF_DATA_SCOPE_DENIED'],
  STALE_VERSION: [
    'PERF_STALE_VERSION',
    'PERF_CONCURRENT_UPDATE',
    'PERF_PREVIEW_STALE',
    'PERF_PREVIEW_EXPIRED',
    'PERF_WITHDRAW_SET_MISMATCH',
    'PERF_SUBMISSION_SET_MISMATCH'
  ],
  CONCURRENT_UPDATE: ['PERF_CONCURRENT_UPDATE'],
  FROZEN: [
    'PERF_PERIOD_FROZEN',
    'PERF_HARD_LOCKED',
    'PERF_STAGE_CLOSED',
    'PERF_STAGE_NOT_OPEN',
    'PERF_STAGE_NOT_CLOSED'
  ],
  IN_USE: ['PERF_CONFIG_VERSION_IN_USE', 'PERF_SCHEME_IN_USE', 'PERF_TEMPLATE_IN_USE'],
  MISSING_RESOURCE: [
    'PERF_SCHEME_NOT_FOUND',
    'PERF_TEMPLATE_NOT_FOUND',
    'PERF_FORM_NOT_FOUND',
    'PERF_NOT_ASSIGNED_EVALUATOR',
    'PERF_FINAL_EVALUATOR_REQUIRED',
    'PERF_TARGET_NOT_ASSIGNED',
    'PERF_WITHDRAW_SELECTOR_INVALID',
    'PERF_OBJECTION_NOT_ASSIGNED'
  ],
  PERSONAL_RESULT_PERIOD: ['PERF_PERIOD_REQUIRED', 'PERF_INVALID_PERIOD', 'PERF_PERIOD_NOT_FOUND'],
  PERSONAL_RESULT_CONFIRM_REFRESH: [
    'PERF_STALE_VERSION',
    'PERF_CONFIRM_DEADLINE',
    'PERF_ALREADY_CONFIRMED',
    'PERF_HARD_LOCKED',
    'PERF_RESULT_NOT_PUBLISHED'
  ],
  PERSONAL_RESULT_OBJECTION_REFRESH: [
    'PERF_OBJECTION_REASON_REQUIRED',
    'PERF_EVALUATOR_NOT_IN_SNAPSHOT',
    'PERF_DEPARTMENT_OBJECTION_FORBIDDEN',
    'PERF_OBJECTION_DEADLINE',
    'PERF_ALREADY_CONFIRMED',
    'PERF_STALE_VERSION',
    'PERF_RESULT_NOT_PUBLISHED',
    'PERF_HARD_LOCKED'
  ],
  OBJECTION_HANDLE_REFRESH: [
    'PERF_OBJECTION_NOT_ASSIGNED',
    'PERF_RESOLUTION_NOTE_REQUIRED',
    'PERF_CORRECTION_FIELD_FORBIDDEN',
    'PERF_HARD_LOCKED',
    'PERF_STALE_VERSION',
    'PERF_OBJECTION_NOT_OVERDUE'
  ],
  PERIOD_SELECTOR: [
    'PERF_PERIOD_REQUIRED',
    'PERF_INVALID_PERIOD',
    'PERF_PERIOD_NOT_FOUND',
    'PERF_PERIOD_SELECTOR_INVALID'
  ],
  REMINDER_DISPATCH_REFRESH: ['PERF_REMINDER_EVENT_INVALID'],
  /**
   * 简单发布暂停（API-P0-V2-SIMPLE-PUBLICATION-MASTER-20260905-V1 §4.2）：
   * 兼容后端在该原因下拒绝一切新 preview/execute，直至 BE-ACTIVE 部署。
   * 这是阶段状态，绝不是“尚未发布”，也绝不属于刷新周期。
   */
  PUBLICATION_PAUSED: ['PERF_PUBLICATION_PAUSED'],
  /**
   * 本轮结果工作流停用（§7）：任意新旧结果上的 confirm / objection /
   * objection-handling / late-note 新命令都返回该原因，历史事实保持可读。
   */
  RESULT_WORKFLOW_DISABLED: ['PERF_RESULT_WORKFLOW_DISABLED']
}

/**
 * 读取保留失败 Result 的稳定域 reason，缺省返回 null。
 * 双形态（T-0043 + T-0076）：优先通过统一守卫 extractOaFailureReason 读取，
 * 并兼容历史缺少顶层 code 的单测夹具。
 */
export function reasonOf(result: unknown): string | null {
  const extracted = extractOaFailureReason(result)
  if (extracted) return extracted
  const record = failedResultRecordOf(result)
  if (!record) return null
  const data = record.data as { reasonCode?: unknown } | null | undefined
  if (!data || typeof data !== 'object') return null
  return typeof data.reasonCode === 'string' && data.reasonCode !== '' ? data.reasonCode : null
}

function hasReasonIn(setName: string, result: unknown): boolean {
  const reason = reasonOf(result)
  if (!reason) return false
  return REASON_SETS[setName].indexOf(reason) !== -1
}

/**
 * 读取失败的唯一面向用户文本。后端 `Result.message` 是唯一展示文案；
 * 兜底覆盖完全不携带 Result 的传输失败。
 */
export function messageOf(rejection: unknown, fallback?: string): string {
  const record = rejection as { message?: unknown } | null
  if (
    record &&
    typeof record === 'object' &&
    typeof record.message === 'string' &&
    record.message
  ) {
    return record.message
  }
  if (typeof rejection === 'string' && rejection) {
    return rejection
  }
  return fallback || '操作失败，请稍后重试'
}

/**
 * 自有流程失败的面向用户文案。页面声明的稳定域 reason 映射到准确中文引导；
 * 其余（未映射 reason、英文后端 message、传输失败）失败到页面兜底，
 * 原始技术文案永不进 UI。技术 reason/message 始终保留在开发者日志中。
 */
export function pageErrorText(
  error: unknown,
  textsByReason: Record<string, string> | null | undefined,
  fallback?: string
): string {
  const reason = reasonOf(error)
  if (typeof console !== 'undefined' && typeof console.warn === 'function') {
    console.warn(
      '[perf-v2] failure reason:',
      reason || '(none)',
      'message:',
      (error as { message?: unknown } | null)?.message
    )
  }
  const mapped = Boolean(reason && textsByReason && typeof textsByReason[reason] === 'string')
  if (mapped) {
    return (textsByReason as Record<string, string>)[reason as string]
  }
  return fallback || messageOf(error)
}

/**
 * 平台权限由旧 OA 链路判定（顶层 code 1/2），保留 Result 只承载业务身份拒绝。
 */
export function isPermissionError(result: unknown): boolean {
  return hasReasonIn('PERMISSION', result)
}

/** 触发刷新流程的陈旧版本 / 并发冲突 / 预览漂移家族。 */
export function isStaleVersionError(result: unknown): boolean {
  return hasReasonIn('STALE_VERSION', result)
}

/** 并发更新冲突。 */
export function isConcurrentUpdateError(result: unknown): boolean {
  return hasReasonIn('CONCURRENT_UPDATE', result)
}

/** 冻结/关闭/完结状态，页面转入只读处理。 */
export function isFrozenError(result: unknown): boolean {
  return hasReasonIn('FROZEN', result)
}

/** 资源被占用；刷新后只读处理。 */
export function isInUseError(result: unknown): boolean {
  return hasReasonIn('IN_USE', result)
}

/** 资源缺失/不可见家族：页面提示一条消息后刷新列表，不重试命令。 */
export function isMissingResourceResult(result: unknown): boolean {
  return hasReasonIn('MISSING_RESOURCE', result)
}

/**
 * 提交后的传输失败业务结果未知：必须保留确切命令与其 Idempotency-Key
 * 以便同键重放。判别依据是「是否携带 Result 本体」（T-0043）：裸 Result /
 * 客户端拒绝错误自身带数值 code，或 BusinessError 的 `.raw` 为 Result 形状
 * （无论 code 数值，HTTP 200 + 顶层 code≥400 的业务失败亦属此类）→ 已知
 * 业务失败；纯传输失败（`.raw` 为 AxiosError / 无响应体 / 非 Result 体）与
 * 普通 Error/字符串 rejection → 业务结果未知。绝不按 code 量级判别
 * （LI-155 #19：后端以 HTTP 200 + 顶层 code 400/404/405/500 发业务失败）。
 */
export function isUnknownResultError(rejection: unknown): boolean {
  return !carriesResultBody(rejection)
}

/** 员工自助个人结果读取缺少或非法显式周期。 */
export function isPersonalResultPeriodError(result: unknown): boolean {
  return hasReasonIn('PERSONAL_RESULT_PERIOD', result)
}

/** 员工自助个人结果拒绝读取使用相同 fail-closed 码。 */
export function isPersonalResultDeniedError(result: unknown): boolean {
  return hasReasonIn('PERMISSION', result)
}

/**
 * 必须丢弃在途命令、刷新 GET /results/me 且绝不宣称成功的确认写入结果。
 * 未知传输情形被刻意排除：保留确切命令以同键重放。
 */
export function isPersonalResultConfirmRefreshError(result: unknown): boolean {
  return hasReasonIn('PERSONAL_RESULT_CONFIRM_REFRESH', result)
}

/**
 * 必须丢弃在途命令、刷新 GET /results/me 且绝不宣称成功的异议写入结果。
 * 未知传输情形被刻意排除：保留确切命令以同键重放。
 */
export function isPersonalResultObjectionRefreshError(result: unknown): boolean {
  return hasReasonIn('PERSONAL_RESULT_OBJECTION_REFRESH', result)
}

/**
 * 必须丢弃在途命令、刷新 GET /objections 且绝不宣称成功的考核人异议处理
 * 写入结果。未知传输情形被刻意排除：保留确切 method/path/payload 与
 * Idempotency-Key 以同键重放。
 */
export function isObjectionHandleRefreshError(result: unknown): boolean {
  return hasReasonIn('OBJECTION_HANDLE_REFRESH', result)
}

/** HR 结果查询拒绝读取使用相同 fail-closed 权限码。 */
export function isResultQueryDeniedError(result: unknown): boolean {
  return hasReasonIn('PERMISSION', result)
}

/** HR 结果查询读取缺少/非法显式周期或选择器。 */
export function isResultQueryPeriodError(result: unknown): boolean {
  return hasReasonIn('PERIOD_SELECTOR', result)
}

/** HR 当期进度拒绝读取使用相同 fail-closed 码。 */
export function isProgressDeniedError(result: unknown): boolean {
  return hasReasonIn('PERMISSION', result)
}

/** HR 进度读取缺少/非法显式周期或选择器。 */
export function isProgressPeriodError(result: unknown): boolean {
  return hasReasonIn('PERIOD_SELECTOR', result)
}

/**
 * 必须丢弃在途命令、刷新进度读取且绝不宣称成功的 HR 人工催办派发结果。
 * 未知传输情形被刻意排除：保留确切命令以同键重放。
 */
export function isReminderDispatchRefreshError(result: unknown): boolean {
  return hasReasonIn('REMINDER_DISPATCH_REFRESH', result)
}

/** HR 当期汇总拒绝读取使用相同 fail-closed 码。 */
export function isSummaryDeniedError(result: unknown): boolean {
  return hasReasonIn('PERMISSION', result)
}

/** HR 汇总读取缺少/非法显式周期或选择器。 */
export function isSummaryPeriodError(result: unknown): boolean {
  return hasReasonIn('PERIOD_SELECTOR', result)
}

/**
 * 发布能力被兼容后端暂停：页面展示冻结的暂停文案，不得发送任何新
 * preview 或 execute 命令。
 */
export function isPublicationPausedError(result: unknown): boolean {
  return hasReasonIn('PUBLICATION_PAUSED', result)
}

/**
 * 本轮结果确认/异议/补录说明工作流对任意新旧结果停用：页面展示冻结的
 * 停用文案并保留历史读取面。
 */
export function isResultWorkflowDisabledError(result: unknown): boolean {
  return hasReasonIn('RESULT_WORKFLOW_DISABLED', result)
}

/**
 * 读取失败 Result 携带的批量校验 details，缺省返回 []。
 * 双形态（T-0043 + T-0076）：优先走统一守卫 extractOaFailedResult，
 * 并兼容历史缺少顶层 code 的单测夹具。
 */
export function validationDetailsOf(result: unknown): unknown[] {
  const failed = extractOaFailedResult(result)
  if (
    failed &&
    failed.data &&
    typeof failed.data === 'object' &&
    Array.isArray(failed.data.details)
  ) {
    return failed.data.details
  }
  const record = failedResultRecordOf(result)
  if (!record) return []
  const data = record.data as { details?: unknown } | null | undefined
  if (data && typeof data === 'object' && Array.isArray(data.details)) {
    return data.details as unknown[]
  }
  return []
}

/**
 * 把失败 Result 的结构化校验 details 渲染为面向用户的纯文本行。字符串项
 * 直接展示；对象项存在 `message` 文本时经其展示；其余落入开发者日志——
 * 原始堆栈、凭据或未知形状永不进 UI。冻结的后端 v2 错误契约当前不携带
 * details（`data.details` 缺省）；该防御性渲染器仅在将来契约填充时生效，
 * 无需前端代码变更。
 */
export function actionableValidationDetails(result: unknown): string[] {
  const lines: string[] = []
  validationDetailsOf(result).forEach((entry, index) => {
    let text = ''
    if (typeof entry === 'string' && entry) {
      text = entry
    } else if (
      entry &&
      typeof entry === 'object' &&
      typeof (entry as { message?: unknown }).message === 'string' &&
      (entry as { message: string }).message
    ) {
      text = (entry as { message: string }).message
    }
    if (text) {
      lines.push(text)
    } else if (typeof console !== 'undefined' && typeof console.warn === 'function') {
      console.warn('[perf-v2] unrenderable validation detail at index', index, entry)
    }
  })
  return lines
}

/** 旧 default 汇总导出对象（旧 :335-362，保形） */
export const resultReasons = {
  reasonOf,
  messageOf,
  pageErrorText,
  isPermissionError,
  isStaleVersionError,
  isConcurrentUpdateError,
  isFrozenError,
  isInUseError,
  isMissingResourceResult,
  isUnknownResultError,
  isPersonalResultPeriodError,
  isPersonalResultDeniedError,
  isPersonalResultConfirmRefreshError,
  isPersonalResultObjectionRefreshError,
  isObjectionHandleRefreshError,
  isResultQueryDeniedError,
  isResultQueryPeriodError,
  isProgressDeniedError,
  isProgressPeriodError,
  isReminderDispatchRefreshError,
  isSummaryDeniedError,
  isSummaryPeriodError,
  isPublicationPausedError,
  isResultWorkflowDisabledError,
  validationDetailsOf,
  actionableValidationDetails
}
