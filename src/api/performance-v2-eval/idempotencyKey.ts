/**
 * 绩效 V2 幂等键生成（任务卡 T-0039）
 *
 * 依据：旧 src/api/performanceV2/idempotencyKey.js:10-21。一个逻辑命令生成
 * 一把键；未知结果重放复用同一把键，经 Idempotency-Key 请求头上行。
 * 统一委托并重导出公共 `@/core/utils/idempotencyKey`。
 */

export { generateIdempotencyKey } from '@/core/utils/idempotencyKey'
