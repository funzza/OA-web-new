/**
 * 绩效 V2 幂等键生成（T-0038）
 *
 * 承接旧 `src/api/performanceV2/idempotencyKey.js`（基准 commit 76d3468）：
 * 一个逻辑命令生成一个键；未知结果重放复用同一键。键以 Idempotency-Key
 * 请求头经统一 http 请求通道传输。
 */

/**
 * 生成 UUID v4 幂等键
 * 对照旧 idempotencyKey.js:10-21：优先 crypto.randomUUID，
 * 旧浏览器回退到随机 UUID v4 模板替换。
 */
export function generateIdempotencyKey(): string {
  // 优先使用 crypto.randomUUID（安全上下文，Chrome/Edge 新版均可用）
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  // 旧浏览器回退（语义同旧 idempotencyKey.js:16-20）
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}
