/**
 * 发布组域保留失败归一化（T-0038 G7）。
 *
 * 旧页面消费的失败形状是 httpAdapter 以裸 Result reject 的对象
 * （旧 `common/js/http/axios.js:58` `Promise.reject(data)`），共享层谓词
 * `reasonOf/isStaleVersionError/isFrozenError/isPermissionError/
 * isUnknownResultError`（performance-shared/resultReasons.ts）按
 * `result.data.reasonCode` 与 `result.code` 判定。
 *
 * 新统一 http 层对保留失败以 `BusinessError` reject（原始 Result 挂在
 * `.raw`，见 src/core/http/instance.ts:166 与 types.ts:35-45），且传输层
 * 失败也统一包成 BusinessError（数值 code）——若直接把 BusinessError 喂给
 * 共享谓词：reasonOf 取不到 reasonCode，且「传输失败业务结果未知→冻结同键
 * 重放」会被误判为已知业务失败。本函数把两类 rejection 归一化回旧页面的
 * 裸 Result 视角：BusinessError 且 .raw 是 Result 形状时取 .raw，否则原样
 * 透传（纯传输失败无数值 code → isUnknownResultError 仍判未知）。行为与
 * 旧页面在旧 http 通道下的分类语义逐项一致。
 */

/** 保留失败 Result 的最小形状（裸 Result：顶层数值 code + data.reasonCode） */
export interface PreservedResultLike {
  code?: unknown
  message?: unknown
  data?: unknown
}

/** 判定一个值是否是裸 Result 形状（顶层对象且带数值 code 字段） */
function isResultLike(value: unknown): value is PreservedResultLike {
  return Boolean(
    value && typeof value === 'object' && typeof (value as { code?: unknown }).code === 'number'
  )
}

/**
 * 把一次请求失败归一化为旧页面视角的保留 Result：
 * - `BusinessError`（新 http 层统一包装）且 `.raw` 为 Result 形状 → 返回 `.raw`；
 * - 已是裸 Result（单测/旧形状直传）→ 原样返回；
 * - 其余（纯传输失败、字符串等）→ 原样透传（由 isUnknownResultError 判未知）。
 */
export function preservedResultOf(error: unknown): unknown {
  if (error && typeof error === 'object' && 'raw' in (error as Record<string, unknown>)) {
    const raw = (error as { raw?: unknown }).raw
    if (isResultLike(raw)) return raw
  }
  return error
}
