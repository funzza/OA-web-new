/**
 * 绩效域信封/reason 横切适配单一来源（T-0043）
 *
 * 背景（新仓横切错位，T-0038/T-0041 核对表 #23/#37/#45 同案）：统一 http 层
 * （src/core/http）成功时经 `http.request` 剥壳返回 `Result.data` 本体
 * （instance.ts:229），失败时 reject `BusinessError{code,message,raw}`——原始
 * Result 信封挂 `.raw`（types.ts:35-45）；而 T-0035 共享层按旧链路口径消费
 * （旧 httpAdapter 以裸 Result reject）：`resultReasons` 谓词读
 * `x.data.reasonCode`，`periodDiscovery` 解析器读 `result.data`。各业务分组
 * 因此在模块内各自桥接（`preservedResultOf` 重复定义两处、`asEnvelope`、
 * `unwrapResultError`、`normalizeTemplateWriteError` 四处并存），直接以
 * rejection 喂谓词的路径运行期 reason 分流退化。
 *
 * 本模块把四适配器收敛为共享层单一来源，判别依据一律是 **`.raw` 的形状**
 * （Result 本体 vs 原始传输错误），绝不照抄 code 量级：
 * - 后端 `BaseExceptionHandler` 会以 HTTP 200 + 顶层 code 400/404/405/500
 *   发业务失败（`Result.error(HttpStatus.*)`），凡按 `code>=400` 判别传输
 *   失败的实现都会把合法业务失败误判为「业务结果未知」（LI-155 #19）。
 * - 凡携带 Result 本体的 rejection（无论 code 数值）按业务失败透传谓词；
 *   仅无 Result 本体的原始错误保留「业务结果未知」语义（转移弹窗
 *   transportUnknown 阶段依赖它）。
 */

import { extractOaFailedResult, isOaFailedResult, type OaFailedResult } from '@/types/api'

/** 保留失败 Result 的最小形状（宽松口径：适配器需容忍任意入参） */
export interface PreservedFailedResultLike {
  code?: unknown
  message?: unknown
  data?: unknown
}

/** 新 http 层 BusinessError 信封的鸭子形状（原始 Result 或传输错误挂 `.raw`） */
interface FailureEnvelopeLike {
  code?: unknown
  message?: unknown
  raw?: unknown
}

/** 传输失败还原为普通 Error 时的兜底文案（与共享层 messageOf 兜底一致） */
const TRANSPORT_FALLBACK_MESSAGE = '操作失败，请稍后重试'

/** 判定一个值是否是 Result 本体形状（对象 + 顶层数值 code，优先复用 T-0076 isOaFailedResult） */
function isResultLike(value: unknown): value is PreservedFailedResultLike {
  if (isOaFailedResult(value)) return true
  return Boolean(
    value && typeof value === 'object' && typeof (value as { code?: unknown }).code === 'number'
  )
}

/**
 * 是否携带 Result 本体：裸 Result / 客户端拒绝错误自身带数值 code，或
 * BusinessError 的 `.raw` 为 Result 形状。携带者即「已知业务失败」；纯传输
 * 失败（`.raw` 为 AxiosError / 无响应体 / 非 Result 体）不携带。
 */
export function carriesResultBody(rejection: unknown): boolean {
  if (extractOaFailedResult(rejection) !== null) return true
  if (!rejection || typeof rejection !== 'object') return false
  if (!isResultLike(rejection)) return false
  if ('raw' in rejection) {
    return isResultLike((rejection as { raw?: unknown }).raw)
  }
  return true
}

/**
 * 取「携带失败数据面」的记录：完整信封/裸 Result 自身（`.data` 为对象），
 * 否则 BusinessError 挂载的原始 Result（`.raw.data` 为对象）；两者皆无返
 * null。供 resultReasons 的 reasonOf/validationDetailsOf 双形态读取。
 */
export function failedResultRecordOf(
  value: unknown
): PreservedFailedResultLike | OaFailedResult | null {
  if (!value || typeof value !== 'object') return null
  const record = value as PreservedFailedResultLike & FailureEnvelopeLike
  if (record.data && typeof record.data === 'object') return record
  const raw = record.raw
  if (raw && typeof raw === 'object') {
    const rawRecord = raw as PreservedFailedResultLike
    if (rawRecord.data && typeof rawRecord.data === 'object') return rawRecord
  }
  const extracted = extractOaFailedResult(value)
  if (extracted && extracted.data && typeof extracted.data === 'object') {
    return extracted
  }
  return null
}

/**
 * 把一次请求失败归一化为旧页面视角的保留 Result（读路径与写路径共用）：
 * - BusinessError 且 `.raw` 为 Result 形状 → 返回 `.raw`（HTTP 200 业务失败，
 *   `data.reasonCode` 可供谓词分类，无论顶层 code 数值）；
 * - 已是裸 Result（单测/旧形状直传）→ 原样返回；
 * - 其余（纯传输失败、字符串、普通 Error）→ 原样透传（共享层
 *   isUnknownResultError 经 `.raw` 形状判别仍判「业务结果未知」）。
 */
export function preservedResultOf(error: unknown): unknown {
  if (error && typeof error === 'object' && 'raw' in error) {
    const raw = (error as { raw?: unknown }).raw
    if (isResultLike(raw)) return raw
  }
  return error
}

/**
 * 把一次写命令失败归一化为旧链路口径（`unwrapResultError` 与
 * `normalizeTemplateWriteError` 的公共后继实现，三路径顺序即优先级）：
 * 1. 非对象、或不含 `raw` 属性（普通 Error / 字符串 / 单测直传的裸 Result）
 *    → 原样返回；
 * 2. 含 `raw` 且 `.raw` 是 Result 形状（对象 + 顶层数值 code）→ 返回 `.raw`
 *    （HTTP 200 业务失败，`data.reasonCode` 可供谓词分类；**code 数值不参与
 *    判别**，LI-155 #19 修正口径）；
 * 3. 含 `raw` 但 `.raw` 不是 Result 形状（AxiosError / 无响应体 / 非 Result
 *    体）→ 返回 `new Error(<message>)`（仅带 message、不带数值 code），使
 *    isUnknownResultError 判为「业务结果未知」→ 冻结同键重放。
 */
export function normalizeWriteError(error: unknown): unknown {
  const candidate = error as FailureEnvelopeLike | null
  if (!candidate || typeof candidate !== 'object' || !('raw' in candidate)) {
    return error
  }
  const raw = candidate.raw
  if (isResultLike(raw)) {
    return raw
  }
  const message =
    typeof candidate.message === 'string' && candidate.message
      ? candidate.message
      : TRANSPORT_FALLBACK_MESSAGE
  return new Error(message)
}

/**
 * api 层 `http.request` 成功时已剥壳返回 `Result.data` 本体
 * （src/core/http/instance.ts:229），而按信封契约的解析器期望完整信封；
 * 调用前包回一层，行为与旧信封链路等价。
 */
export function asEnvelope<T>(payload: T): { data: T } {
  return { data: payload }
}
