/**
 * 绩效 V2 幂等键生成（任务卡 T-0039）
 *
 * 依据：旧 src/api/performanceV2/idempotencyKey.js:10-21。一个逻辑命令生成
 * 一把键；未知结果重放复用同一把键，经 Idempotency-Key 请求头上行。
 */

/** 生成 UUID v4 幂等键：crypto.randomUUID 优先，旧浏览器降级 Math.random 拼装 */
export function generateIdempotencyKey(): string {
  // 优先使用原生 crypto.randomUUID
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  // 旧浏览器降级：Math.random 拼 UUID v4 模板
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}
