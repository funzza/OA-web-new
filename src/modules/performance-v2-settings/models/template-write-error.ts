/**
 * 模板/母版写命令错误归一化（T-0041）
 *
 * 问题本体：新统一 http 层（src/core/http/instance.ts:152-211）失败时 reject
 * 的是 `BusinessError{code:number, message:string, raw:unknown}`（原始 Result
 * 信封挂 `.raw`，src/core/http/types.ts:35-45）；而共享层谓词
 * （src/modules/performance-shared/resultReasons.ts）按**旧链路口径**判定——
 * `reasonOf` 读 `x.data.reasonCode`（:105-111），`isUnknownResultError` 要求
 * 「x 不是带数值 code 的对象」（:201-209）。直接把 BusinessError 喂给谓词：
 * reasonOf 恒 null → stale/frozen/inUse/PERF_IDEMPOTENCY_PAYLOAD_MISMATCH
 * 四分支恒不命中；BusinessError.code 恒数值 → 未知结果分支恒不命中；全部落进
 * 最后的「已知失败」else，传输失败后命令不冻结、同键重放安全网失效。
 *
 * 为何不直接复用现成 helper（两条路线均已核实，勿照抄）：
 * - `models/publication-group-errors.ts:preservedResultOf`（T-0038 G7/G3）只
 *   还原 `.raw` 为 Result 形状者；纯传输失败（无响应/非 JSON 体）时 `.raw`
 *   不是 Result 形状 → 原样透传 BusinessError → isUnknownResultError 仍为
 *   false → **不冻结**（不安全方向：用户重试可能重复提交）。
 * - `composables/usePersonalSchemes.ts:174-203 unwrapResultError`（T-0038 G1）
 *   用 `candidate.code >= 400` 判别传输失败，但后端 `BaseExceptionHandler.java:
 *   94/104/119/134/147/157/167/187` 会以 **HTTP 200 + 顶层 code 400/404/405/
 *   500** 发业务失败（`Result.error(HttpStatus.*)`），故该阈值会把合法业务失败
 *   误判为「未知结果」→ **误冻结**。
 *
 * 本函数的判别依据是 `.raw` 的形状，不是 code 量级：`.raw` 是 Result 形状
 * （对象 + 顶层数值 code）即 HTTP 200 业务失败，还原为 `.raw` 供谓词按
 * `data.reasonCode` 分类；`.raw` 非 Result 形状（AxiosError / 无响应体 /
 * 非 Result 体）即传输失败，还原为仅带 message 的 Error，使
 * isUnknownResultError 判为「业务结果未知」→ 冻结同键重放，与旧链路对传输
 * 失败 reject Error 对象的语义一致。
 *
 * 该错位属横切公共层/共享层衔接问题（T-0038 核对表第十二节 #23/#37/#45
 * 同案），统一方案待 T-0043 裁定；本卡只在模块内适配，不碰公共层与
 * performance-shared。
 */

/** 归一化入参的最小视图（新 http 层 BusinessError 信封的鸭子形状） */
interface WriteErrorEnvelope {
  code?: unknown
  message?: unknown
  raw?: unknown
}

/** 传输失败的兜底文案（与共享层 messageOf 的兜底保持一致） */
const TRANSPORT_FALLBACK_MESSAGE = '操作失败，请稍后重试'

/**
 * 把一次写命令失败归一化为旧链路口径（三路径，顺序即优先级）：
 * 1. 非对象、或不含 `raw` 属性（普通 Error / 字符串 / 单测直传的裸 Result）
 *    → 原样返回；
 * 2. 含 `raw` 且 `.raw` 是 Result 形状（对象 + 顶层数值 code）→ 返回 `.raw`
 *    （HTTP 200 业务失败，`data.reasonCode` 可供谓词分类）；
 * 3. 含 `raw` 但 `.raw` 不是 Result 形状（AxiosError / 无响应体 / 非 Result
 *    体）→ 返回 `new Error(<message>)`（仅带 message、不带数值 code），使
 *    isUnknownResultError 判为「业务结果未知」→ 冻结同键重放。
 */
export function normalizeTemplateWriteError(error: unknown): unknown {
  const candidate = error as WriteErrorEnvelope | null
  if (!candidate || typeof candidate !== 'object' || !('raw' in candidate)) {
    return error
  }
  const raw = candidate.raw
  if (raw && typeof raw === 'object' && typeof (raw as WriteErrorEnvelope).code === 'number') {
    return raw
  }
  const message =
    typeof candidate.message === 'string' && candidate.message
      ? candidate.message
      : TRANSPORT_FALLBACK_MESSAGE
  return new Error(message)
}
