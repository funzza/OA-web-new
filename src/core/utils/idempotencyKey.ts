/**
 * RFC 4122 UUID v4 幂等键公共生成器
 *
 * 对照旧 `src/api/performanceV2/idempotencyKey.js:10-21` 并补齐 `crypto.getRandomValues`
 * 二级安全随机降级链路：一个逻辑命令生成一枚幂等键，未知结果重放复用同一键，经
 * `Idempotency-Key` 请求头上行。
 */

/** 生成标准 36 位小写 RFC 4122 UUID v4 幂等键（三级降级） */
export function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16)
    crypto.getRandomValues(bytes)
    // 按 RFC 4122 §4.4 置位 version=4 (0100xxxx) 与 variant=10xxxxxx
    bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40
    bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'))
    return (
      hex.slice(0, 4).join('') +
      '-' +
      hex.slice(4, 6).join('') +
      '-' +
      hex.slice(6, 8).join('') +
      '-' +
      hex.slice(8, 10).join('') +
      '-' +
      hex.slice(10, 16).join('')
    )
  }

  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}
