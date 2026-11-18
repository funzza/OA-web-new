/**
 * T-0043 信封/reason 横切适配单一来源单测（resultEnvelope + 谓词双形态）。
 *
 * 锁定三类契约：
 * 1. `preservedResultOf` / `normalizeWriteError` 的 `.raw` 形状判别三路径；
 * 2. LI-155 #19 两形态——HTTP 200 + 顶层 code≥400 的业务失败按业务失败透传
 *    （不再误判「业务结果未知」），真实传输失败（无 Result 本体）仍判未知；
 * 3. 共享谓词（reasonOf / 各 reason 谓词 / isUnknownResultError）对
 *    BusinessError（.raw 挂 Result）与完整信封/裸 Result 两形态兼容。
 *
 * 全部用例以**真实 BusinessError 形态**造错（src/core/http/types.ts:35-45）。
 */
import { describe, expect, it } from 'vitest'
import { BusinessError } from '@/core/http'
import {
  asEnvelope,
  carriesResultBody,
  failedResultRecordOf,
  normalizeWriteError,
  preservedResultOf
} from '@/modules/performance-shared/resultEnvelope'
import {
  isFrozenError,
  isInUseError,
  isMissingResourceResult,
  isStaleVersionError,
  isUnknownResultError,
  messageOf,
  reasonOf,
  validationDetailsOf
} from '@/modules/performance-shared/resultReasons'

/** 后端保留失败 Result（顶层数值 code + data.reasonCode） */
function failedResult(
  reasonCode: string,
  code = -1,
  message = '后端说不行'
): { code: number; message: string; data: { reasonCode: string; details: unknown[] } } {
  return { code, message, data: { reasonCode, details: [] } }
}

/** 新 http 通道对 HTTP 200 业务失败的 rejection：BusinessError 挂原始 Result */
function businessRejection(reasonCode: string, code = -1, message = '后端说不行'): BusinessError {
  return new BusinessError(code, message, failedResult(reasonCode, code, message))
}

/** 新 http 通道对传输失败的 rejection：.raw 不是 Result 形状 */
function transportRejection(): BusinessError {
  return new BusinessError(-1, '网络请求异常！', new Error('Network Error'))
}

describe('preservedResultOf：BusinessError.raw 形状判别', () => {
  it('BusinessError 且 .raw 为 Result 形状 → 还原 .raw（谓词可按 reasonCode 分类）', () => {
    const error = businessRejection('PERF_STALE_VERSION')
    expect(preservedResultOf(error)).toBe(error.raw)
    expect(reasonOf(preservedResultOf(error))).toBe('PERF_STALE_VERSION')
  })

  it('HTTP 200 + 顶层 code 500 的业务失败同样还原 .raw（code 数值不参与判别）', () => {
    const error = businessRejection('PERF_TEMPLATE_IN_USE', 500, '母版被占用')
    expect(preservedResultOf(error)).toBe(error.raw)
    expect(isUnknownResultError(preservedResultOf(error))).toBe(false)
  })

  it('传输失败（.raw 为 AxiosError）→ 原样透传 BusinessError（未知语义由谓词判别）', () => {
    const error = transportRejection()
    expect(preservedResultOf(error)).toBe(error)
    expect(isUnknownResultError(preservedResultOf(error))).toBe(true)
  })

  it('裸 Result / 普通 Error / 字符串 / null → 原样透传', () => {
    const raw = failedResult('PERF_PERIOD_FROZEN')
    expect(preservedResultOf(raw)).toBe(raw)
    const plain = new Error('网络请求超时！')
    expect(preservedResultOf(plain)).toBe(plain)
    expect(preservedResultOf('超时')).toBe('超时')
    expect(preservedResultOf(null)).toBeNull()
  })
})

describe('normalizeWriteError：写命令错误归一化（unwrapResultError/normalizeTemplateWriteError 后继）', () => {
  it('HTTP 200 业务失败（.raw 为 Result 形状）→ 还原 .raw，谓词按 reasonCode 分类', () => {
    const error = businessRejection('PERF_STALE_VERSION')
    const normalized = normalizeWriteError(error)
    expect(normalized).toBe(error.raw)
    expect(reasonOf(normalized)).toBe('PERF_STALE_VERSION')
    expect(isStaleVersionError(normalized)).toBe(true)
    expect(isUnknownResultError(normalized)).toBe(false)
    expect(messageOf(normalized)).toBe('后端说不行')
  })

  it('LI-155 #19：HTTP 200 + 顶层 code 500 业务失败 → 仍按业务失败（不再误判未知）', () => {
    const error = businessRejection('PERF_TEMPLATE_IN_USE', 500, '母版被占用')
    const normalized = normalizeWriteError(error)
    expect(normalized).toBe(error.raw)
    expect(isInUseError(normalized)).toBe(true)
    expect(isUnknownResultError(normalized)).toBe(false)
    expect(messageOf(normalized)).toBe('母版被占用')
  })

  it('纯传输失败（.raw 为 Error）→ 还原为不带数值 code 的 Error，判未知结果', () => {
    const error = transportRejection()
    const normalized = normalizeWriteError(error)
    expect(normalized).not.toBe(error)
    expect(normalized).toBeInstanceOf(Error)
    expect((normalized as { code?: unknown }).code).toBeUndefined()
    expect(isUnknownResultError(normalized)).toBe(true)
    expect(isStaleVersionError(normalized)).toBe(false)
    expect(messageOf(normalized)).toBe('网络请求异常！')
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

  it('旧形状（普通 Error / 字符串 / 裸 Result / 非对象）→ 原样透传', () => {
    const plain = new Error('network down')
    expect(normalizeWriteError(plain)).toBe(plain)
    expect(normalizeWriteError('网络异常')).toBe('网络异常')
    const raw = failedResult('PERF_STALE_VERSION')
    expect(normalizeWriteError(raw)).toBe(raw)
    expect(normalizeWriteError(null)).toBeNull()
    expect(normalizeWriteError(undefined)).toBeUndefined()
  })
})

describe('asEnvelope / failedResultRecordOf / carriesResultBody', () => {
  it('asEnvelope：剥壳载荷包回信封，解析器按信封契约消费', () => {
    const payload = {
      items: [{ periodType: 'MONTHLY', periodKey: '2026-10' }],
      serverDefault: null
    }
    expect(asEnvelope(payload)).toEqual({ data: payload })
  })

  it('failedResultRecordOf：裸 Result 取自身，BusinessError 取 .raw，无数据面返 null', () => {
    const raw = failedResult('PERF_STALE_VERSION')
    expect(failedResultRecordOf(raw)).toBe(raw)
    const error = businessRejection('PERF_PERIOD_FROZEN')
    expect(failedResultRecordOf(error)).toBe(error.raw)
    expect(failedResultRecordOf(new Error('x'))).toBeNull()
    expect(failedResultRecordOf('timeout')).toBeNull()
    expect(failedResultRecordOf(null)).toBeNull()
    // 传输失败 BusinessError：.raw 无数据面
    expect(failedResultRecordOf(transportRejection())).toBeNull()
  })

  it('carriesResultBody：Result 本体（含 code≥400 业务码）为真，传输失败为假', () => {
    expect(carriesResultBody(failedResult('PERF_STALE_VERSION', 500))).toBe(true)
    expect(carriesResultBody(businessRejection('PERF_STALE_VERSION'))).toBe(true)
    expect(carriesResultBody(transportRejection())).toBe(false)
    expect(carriesResultBody(new Error('x'))).toBe(false)
    expect(carriesResultBody('timeout')).toBe(false)
    expect(carriesResultBody(null)).toBe(false)
  })
})

describe('共享谓词双形态兼容（T-0043 修复核心：直接喂 BusinessError 不再退化）', () => {
  it('reasonOf/validationDetailsOf：BusinessError.raw 与裸 Result 两形态等价', () => {
    const withDetails = {
      code: -1,
      message: '校验失败',
      data: { reasonCode: 'PERF_STALE_VERSION', details: [{ message: '行 2 区间重叠' }] }
    }
    const error = new BusinessError(-1, '校验失败', withDetails)
    expect(reasonOf(error)).toBe('PERF_STALE_VERSION')
    expect(reasonOf(withDetails)).toBe('PERF_STALE_VERSION')
    expect(validationDetailsOf(error)).toEqual(withDetails.data.details)
    expect(validationDetailsOf(withDetails)).toEqual(withDetails.data.details)
    // 完整信封形态（共享层历史入参）保持兼容
    expect(reasonOf({ code: -1, message: 'x', data: { reasonCode: 'PERF_PERIOD_FROZEN' } })).toBe(
      'PERF_PERIOD_FROZEN'
    )
    // 传输失败无数据面
    expect(reasonOf(transportRejection())).toBeNull()
    expect(validationDetailsOf(transportRejection())).toEqual([])
  })

  it('各 reason 谓词对 BusinessError rejection 全部正确触发', () => {
    expect(isStaleVersionError(businessRejection('PERF_STALE_VERSION'))).toBe(true)
    expect(isFrozenError(businessRejection('PERF_PERIOD_FROZEN'))).toBe(true)
    expect(isInUseError(businessRejection('PERF_CONFIG_VERSION_IN_USE'))).toBe(true)
    expect(isMissingResourceResult(businessRejection('PERF_SCHEME_NOT_FOUND'))).toBe(true)
    expect(reasonOf(businessRejection('PERF_IDEMPOTENCY_PAYLOAD_MISMATCH'))).toBe(
      'PERF_IDEMPOTENCY_PAYLOAD_MISMATCH'
    )
    // 未映射 reason 不误触
    expect(isStaleVersionError(businessRejection('PERF_SOMETHING_ELSE'))).toBe(false)
  })

  it('isUnknownResultError：Result 本体为已知、传输失败为未知（两形态锁定）', () => {
    expect(isUnknownResultError(businessRejection('PERF_STALE_VERSION'))).toBe(false)
    expect(isUnknownResultError(businessRejection('PERF_TEMPLATE_IN_USE', 500))).toBe(false)
    expect(isUnknownResultError(transportRejection())).toBe(true)
    expect(isUnknownResultError(failedResult('PERF_STALE_VERSION'))).toBe(false)
    expect(isUnknownResultError(new Error('x'))).toBe(true)
    expect(isUnknownResultError('timeout')).toBe(true)
    expect(isUnknownResultError(null)).toBe(true)
  })
})
