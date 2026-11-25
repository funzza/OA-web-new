/**
 * 绩效 V2 幂等键生成（T-0038）
 *
 * 承接旧 `src/api/performanceV2/idempotencyKey.js`（基准 commit 76d3468）：
 * 一个逻辑命令生成一个键；未知结果重放复用同一键。键以 Idempotency-Key
 * 请求头经统一 http 请求通道传输。
 * 统一委托并重导出公共 `@/core/utils/idempotencyKey`。
 */

export { generateIdempotencyKey } from '@/core/utils/idempotencyKey'
