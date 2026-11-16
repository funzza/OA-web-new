/**
 * T-0041 写命令错误归一化单测（normalizeWriteError）。
 *
 * T-0043 起该适配器收敛至 performance-shared/resultEnvelope.ts 的
 * normalizeWriteError 单一来源（原模块内 models/template-write-error.ts 已删除），
 * 本 spec 随之改测共享实现；10 个用例的语义与断言原样保留——它们锁定的正是
 * `.raw` 形状判别三路径与旧形状透传，共享实现逐条兼容。
 *
 * 背景：新统一 http 层失败时 reject `BusinessError`（原始 Result 挂 `.raw`，
 * src/core/http/instance.ts:152-211 与 types.ts:35-45），而共享层谓词按旧
 * 链路口径（`result.data.reasonCode` + 「非数值 code 即未知」）判定。本 spec
 * 用**真实 BusinessError 形态**造错，锁定三路径归一化与归一化后谓词分类，
 * 以及旧形状（普通 Error / 字符串 / 裸 Result）原样透传的既有语义。
 */
import { describe, expect, it } from 'vitest'
import { BusinessError } from '@/core/http'
import {
  isInUseError,
  isStaleVersionError,
  isUnknownResultError,
  messageOf,
  normalizeWriteError,
  reasonOf
} from '@/modules/performance-shared'

/** 后端保留失败 Result（performance-shared 契约形状：顶层 code + data.reasonCode） */
function failedResult(
  reasonCode: string,
  code = -1,
  message = '后端说不行'
): Record<string, unknown> {
  return { code, message, data: { reasonCode, details: [] } }
}

describe('normalizeWriteError：新 http 通道 BusinessError → 旧链路口径', () => {
  it('HTTP 200 业务失败（.raw 为 Result 形状）→ 还原 .raw，谓词按 reasonCode 分类', () => {
    const error = new BusinessError(
      -1,
      '版本已过期',
      failedResult('PERF_STALE_VERSION', -1, '版本已过期')
    )
    const normalized = normalizeWriteError(error)
    // 还原的正是挂在 .raw 上的原始 Result 信封
    expect(normalized).toBe(error.raw)
    expect(reasonOf(normalized)).toBe('PERF_STALE_VERSION')
    expect(isStaleVersionError(normalized)).toBe(true)
    expect(isUnknownResultError(normalized)).toBe(false)
    expect(messageOf(normalized)).toBe('版本已过期')
  })

  it('BusinessError code 500 但 .raw 为 Result 形状 → 仍还原 .raw（证明不走 code 量级误判）', () => {
    // 后端以 HTTP 200 + 顶层 code 500 发业务失败：raw.code 同为 500
    const error = new BusinessError(
      500,
      '母版被占用',
      failedResult('PERF_TEMPLATE_IN_USE', 500, '母版被占用')
    )
    const normalized = normalizeWriteError(error)
    expect(normalized).toBe(error.raw)
    expect(isInUseError(normalized)).toBe(true)
    // 合法业务失败绝不因 code 量级被误判为「未知结果」
    expect(isUnknownResultError(normalized)).toBe(false)
    expect(messageOf(normalized)).toBe('母版被占用')
  })

  it('纯传输失败（.raw 为 Error）→ 还原为不带数值 code 的 Error，判未知结果', () => {
    const error = new BusinessError(-1, '网络错误', new Error('Network Error'))
    const normalized = normalizeWriteError(error)
    expect(normalized).not.toBe(error)
    expect(normalized).toBeInstanceOf(Error)
    expect(isUnknownResultError(normalized)).toBe(true)
    expect(isStaleVersionError(normalized)).toBe(false)
    expect(messageOf(normalized)).toBe('网络错误')
  })

  it('.raw 为非 Result 体（HTML 网关页）→ 未知结果', () => {
    const normalized = normalizeWriteError(new BusinessError(500, 'html', '<html>oops</html>'))
    expect(isUnknownResultError(normalized)).toBe(true)
    expect(messageOf(normalized)).toBe('html')
  })

  it('.raw 为 null（无响应体）→ 未知结果，文案兜底', () => {
    const normalized = normalizeWriteError(new BusinessError(-1, '', null))
    expect(isUnknownResultError(normalized)).toBe(true)
    expect(messageOf(normalized)).toBe('操作失败，请稍后重试')
  })
})

describe('normalizeWriteError：旧形状原样透传', () => {
  it('普通 Error（旧链路传输失败）→ 原样返回，仍判未知结果', () => {
    const error = new Error('network down')
    expect(normalizeWriteError(error)).toBe(error)
    expect(isUnknownResultError(error)).toBe(true)
    expect(messageOf(error)).toBe('network down')
  })

  it('字符串 rejection → 原样返回，仍判未知结果', () => {
    expect(normalizeWriteError('网络异常')).toBe('网络异常')
    expect(isUnknownResultError('网络异常')).toBe(true)
    expect(messageOf('网络异常')).toBe('网络异常')
  })

  it('裸 Result（单测直传）→ 原样返回，谓词判定保持旧行为', () => {
    const raw = failedResult('PERF_STALE_VERSION')
    expect(normalizeWriteError(raw)).toBe(raw)
    expect(reasonOf(raw)).toBe('PERF_STALE_VERSION')
    expect(isStaleVersionError(raw)).toBe(true)
    expect(isUnknownResultError(raw)).toBe(false)
    expect(messageOf(raw)).toBe('后端说不行')
  })

  it('非对象（null/undefined）→ 原样返回', () => {
    expect(normalizeWriteError(null)).toBeNull()
    expect(normalizeWriteError(undefined)).toBeUndefined()
    expect(isUnknownResultError(null)).toBe(true)
  })
})
