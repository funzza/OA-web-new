/**
 * T-0035 periodDiscovery + periodDiscoveryEntryClass + resultReasons 差分单测
 */
import { describe, expect, it, vi } from 'vitest'
import {
  HANDLING_PERIOD_UNAVAILABLE_MESSAGE,
  HANDLING_PERIOD_TYPES,
  PERIOD_AUTHORITY_UNAVAILABLE,
  PERIOD_REQUEST_TIMEOUT_MS,
  assessmentPeriodForConfig,
  chooseInitialPeriod,
  formatConfigServiceHint,
  formatHandlingPeriodLabel,
  handlingTypeUnavailableMessage,
  isHandlingPeriodType,
  isPeriodConfigWritable,
  parsePeriodDiscovery,
  pinnedHandlingPeriod,
  resolveHandlingPeriod,
  withBoundedTimeout
} from '@/modules/performance-shared/periodDiscovery'
import {
  PERIOD_ENTRY_CLASS,
  entryClassForPath
} from '@/modules/performance-shared/periodDiscoveryEntryClass'
import {
  isObjectionHandleRefreshError,
  isPermissionError,
  isPublicationPausedError,
  isStaleVersionError,
  isUnknownResultError,
  messageOf,
  actionableValidationDetails,
  pageErrorText,
  reasonOf
} from '@/modules/performance-shared/resultReasons'

const items = [
  { periodType: 'MONTHLY', periodKey: '2026-09', periodStatus: 'OPEN' },
  { periodType: 'MONTHLY', periodKey: '2026-10', periodStatus: 'DRAFT', configWritable: true },
  { periodType: 'QUARTERLY', periodKey: '2026-Q3', periodStatus: 'PREFLIGHTED' }
]

describe('T-0035 entryClassForPath 精确段匹配', () => {
  it('三类路径归类；子路由覆盖；共享前缀不误判；未归类 null', () => {
    expect(entryClassForPath('/performance/settings/templates')).toBe(PERIOD_ENTRY_CLASS.CONFIG)
    expect(entryClassForPath('/performance/settings/employees/42')).toBe(PERIOD_ENTRY_CLASS.CONFIG)
    expect(entryClassForPath('/performance/evaluator/score')).toBe(PERIOD_ENTRY_CLASS.HANDLING)
    expect(entryClassForPath('/performance/results/publication')).toBe(PERIOD_ENTRY_CLASS.HANDLING)
    expect(entryClassForPath('/performance/summaries')).toBe(PERIOD_ENTRY_CLASS.HISTORY)
    // settings 前缀相近但不属于任何表项的路径
    expect(entryClassForPath('/performance/settings2/general')).toBeNull()
    expect(entryClassForPath('/other/settings/templates')).toBeNull()
    expect(entryClassForPath('')).toBeNull()
  })
})

describe('T-0035 周期身份与 fail-closed 解析', () => {
  it('resolveHandlingPeriod：权威缺失/不在列表 → PERIOD_AUTHORITY_UNAVAILABLE', () => {
    expect(resolveHandlingPeriod(items, { periodType: 'MONTHLY', periodKey: '2026-09' })).toEqual({
      period: items[0],
      unavailable: false,
      reason: null
    })
    expect(resolveHandlingPeriod(items, null)).toEqual({
      period: null,
      unavailable: true,
      reason: PERIOD_AUTHORITY_UNAVAILABLE
    })
    expect(resolveHandlingPeriod(items, { periodType: 'MONTHLY', periodKey: '2099-01' })).toEqual({
      period: null,
      unavailable: true,
      reason: PERIOD_AUTHORITY_UNAVAILABLE
    })
  })

  it('pinnedHandlingPeriod：无效 pin 返回 null', () => {
    expect(
      pinnedHandlingPeriod({ handlingPeriod: { periodType: 'MONTHLY', periodKey: '2026-09' } })
    ).toEqual({
      periodType: 'MONTHLY',
      periodKey: '2026-09'
    })
    expect(pinnedHandlingPeriod({ handlingPeriod: null })).toBeNull()
    expect(pinnedHandlingPeriod(null)).toBeNull()
  })

  it('parsePeriodDiscovery：HANDLING 坏 serverDefault 降级 null，其他 entryClass 抛错', () => {
    const badDefault = { data: { items, serverDefault: { periodType: 'MONTHLY' } } }
    expect(parsePeriodDiscovery(badDefault, PERIOD_ENTRY_CLASS.HANDLING)).toEqual({
      items,
      serverDefault: null
    })
    expect(() => parsePeriodDiscovery(badDefault, PERIOD_ENTRY_CLASS.HISTORY)).toThrow(
      '默认考核周期标识无效'
    )
    // 不在列表中的 serverDefault 同理
    const offList = {
      data: { items, serverDefault: { periodType: 'MONTHLY', periodKey: '2099-01' } }
    }
    expect(parsePeriodDiscovery(offList, PERIOD_ENTRY_CLASS.HANDLING).serverDefault).toBeNull()
    expect(() => parsePeriodDiscovery(offList, PERIOD_ENTRY_CLASS.CONFIG)).toThrow(
      '默认考核周期不在当前可读周期中'
    )
    // items 含无效项抛错
    expect(() =>
      parsePeriodDiscovery(
        { data: { items: [...items, { periodType: 'MONTHLY' }], serverDefault: null } },
        null
      )
    ).toThrow('周期发现响应包含无效周期')
    // items 非数组抛错
    expect(() => parsePeriodDiscovery({ data: {} }, null)).toThrow('周期发现响应无效，请稍后重试')
  })
})

describe('T-0035 chooseInitialPeriod 三入口', () => {
  it('HANDLING：仅认 serverDefault 权威（fail closed null）', () => {
    expect(
      chooseInitialPeriod(
        items,
        { periodType: 'MONTHLY', periodKey: '2026-09' },
        null,
        PERIOD_ENTRY_CLASS.HANDLING
      )
    ).toEqual(items[0])
    expect(chooseInitialPeriod(items, null, null, PERIOD_ENTRY_CLASS.HANDLING)).toBeNull()
  })
  it('CONFIG：configWritable 优先，serverDefault 仅在可写项间破平', () => {
    expect(
      chooseInitialPeriod(
        items,
        { periodType: 'MONTHLY', periodKey: '2026-09' },
        null,
        PERIOD_ENTRY_CLASS.CONFIG
      )
    ).toEqual(items[1])
  })
  it('HISTORY/默认：serverDefault 优先，route 兜底', () => {
    expect(
      chooseInitialPeriod(
        items,
        { periodType: 'MONTHLY', periodKey: '2026-09' },
        null,
        PERIOD_ENTRY_CLASS.HISTORY
      )
    ).toEqual(items[0])
    expect(
      chooseInitialPeriod(
        [],
        null,
        { periodType: 'QUARTERLY', periodKey: '2026-Q3' },
        PERIOD_ENTRY_CLASS.HISTORY
      )
    ).toBeNull()
    expect(
      chooseInitialPeriod(
        items,
        null,
        { periodType: 'QUARTERLY', periodKey: '2026-Q3' },
        PERIOD_ENTRY_CLASS.HISTORY
      )
    ).toEqual(items[2])
  })
  it('isPeriodConfigWritable：事实优先，legacy 回退，未知 fail closed', () => {
    expect(isPeriodConfigWritable({ configWritable: true, periodStatus: 'OPEN' })).toBe(true)
    expect(isPeriodConfigWritable({ configWritable: false, periodStatus: 'DRAFT' })).toBe(false)
    expect(isPeriodConfigWritable({ periodStatus: 'DRAFT' })).toBe(true)
    expect(isPeriodConfigWritable({ periodStatus: 'OPEN' })).toBe(false)
    expect(isPeriodConfigWritable(null)).toBe(false)
  })
})

describe('T-0035 周期标签与配置服务口径', () => {
  it('formatHandlingPeriodLabel：2026-08 → 2026年8月考核；2026-Q3 → 2026年第3季度考核', () => {
    expect(formatHandlingPeriodLabel({ periodType: 'MONTHLY', periodKey: '2026-08' })).toBe(
      '2026年8月考核'
    )
    expect(formatHandlingPeriodLabel({ periodType: 'QUARTERLY', periodKey: '2026-Q3' })).toBe(
      '2026年第3季度考核'
    )
    expect(
      formatHandlingPeriodLabel({ periodType: 'MONTHLY', periodKey: 'bad', label: '自定义' })
    ).toBe('自定义')
    expect(formatHandlingPeriodLabel(null)).toBe('')
  })
  it('assessmentPeriodForConfig：月度 M→M-1 含跨年；季度同季；非法月份空', () => {
    expect(assessmentPeriodForConfig({ periodType: 'MONTHLY', periodKey: '2026-10' })).toEqual({
      periodType: 'MONTHLY',
      periodKey: '2026-09'
    })
    expect(assessmentPeriodForConfig({ periodType: 'MONTHLY', periodKey: '2027-01' })).toEqual({
      periodType: 'MONTHLY',
      periodKey: '2026-12'
    })
    expect(assessmentPeriodForConfig({ periodType: 'QUARTERLY', periodKey: '2026-Q3' })).toEqual({
      periodType: 'QUARTERLY',
      periodKey: '2026-Q3'
    })
    expect(assessmentPeriodForConfig({ periodType: 'MONTHLY', periodKey: '2026-13' })).toBeNull()
  })
  it('formatConfigServiceHint 拼接配置→服务文案', () => {
    expect(formatConfigServiceHint({ periodType: 'MONTHLY', periodKey: '2026-10' })).toBe(
      '2026年10月配置用于2026年9月考核'
    )
    expect(formatConfigServiceHint({ periodType: 'MONTHLY', periodKey: 'x' })).toBe('')
  })
  it('isHandlingPeriodType 与类型不可用文案', () => {
    expect(isHandlingPeriodType(HANDLING_PERIOD_TYPES.MONTHLY)).toBe(true)
    expect(isHandlingPeriodType('WEEKLY')).toBe(false)
    expect(handlingTypeUnavailableMessage(HANDLING_PERIOD_TYPES.QUARTERLY)).toBe(
      '当前没有可办理的季度考核周期'
    )
    expect(handlingTypeUnavailableMessage('x')).toBe(HANDLING_PERIOD_UNAVAILABLE_MESSAGE)
  })
})

describe('T-0035 withBoundedTimeout 竞速', () => {
  it('请求先落定时清定时器；超界以可重试 Error 拒绝', async () => {
    vi.useFakeTimers()
    const fast = withBoundedTimeout(Promise.resolve('ok'), 1000)
    await vi.runAllTimersAsync()
    await expect(fast).resolves.toBe('ok')

    const slow = new Promise<string>(() => {})
    const bounded = withBoundedTimeout(slow, 20)
    const assertion = expect(bounded).rejects.toThrow('请求超时，请稍后重试')
    await vi.runAllTimersAsync()
    await assertion
    vi.useRealTimers()
  })
  it('常量口径：默认 20s 与稳定原因码', () => {
    expect(PERIOD_REQUEST_TIMEOUT_MS).toBe(20000)
    expect(PERIOD_AUTHORITY_UNAVAILABLE).toBe('PERIOD_AUTHORITY_UNAVAILABLE')
  })
})

describe('T-0035 resultReasons 谓词与文案兜底', () => {
  const fail = (reasonCode: string) => ({ code: -1, message: '后端 message', data: { reasonCode } })

  it('reasonOf 读取稳定域原因，结构缺失返回 null', () => {
    expect(reasonOf(fail('PERF_STALE_VERSION'))).toBe('PERF_STALE_VERSION')
    expect(reasonOf(null)).toBeNull()
    expect(reasonOf({ data: null })).toBeNull()
  })
  it('权限/陈旧/暂停谓词按 REASON_SETS 分组判定', () => {
    expect(isPermissionError(fail('PERF_DATA_SCOPE_DENIED'))).toBe(true)
    expect(isPermissionError(fail('PERF_STALE_VERSION'))).toBe(false)
    expect(isStaleVersionError(fail('PERF_PREVIEW_EXPIRED'))).toBe(true)
    expect(isPublicationPausedError(fail('PERF_PUBLICATION_PAUSED'))).toBe(true)
    expect(isObjectionHandleRefreshError(fail('PERF_OBJECTION_NOT_OVERDUE'))).toBe(true)
  })
  it('isUnknownResultError：非数值 code Result 即传输失败', () => {
    expect(isUnknownResultError('timeout')).toBe(true)
    expect(isUnknownResultError(new Error('x'))).toBe(true)
    expect(isUnknownResultError({ code: -1, data: {} })).toBe(false)
  })
  it('messageOf：Result.message 优先，字符串次之，兜底文案', () => {
    expect(messageOf(fail('X'))).toBe('后端 message')
    expect(messageOf('直接字符串')).toBe('直接字符串')
    expect(messageOf(undefined)).toBe('操作失败，请稍后重试')
    expect(messageOf(undefined, '页面兜底')).toBe('页面兜底')
  })
  it('pageErrorText：映射命中出中文引导，未映射 fail 到兜底并 console.warn', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const texts = { PERF_STALE_VERSION: '数据已更新，请刷新后重试' }
    expect(pageErrorText(fail('PERF_STALE_VERSION'), texts, '页面兜底')).toBe(
      '数据已更新，请刷新后重试'
    )
    expect(pageErrorText(fail('PERF_UNKNOWN'), texts, '页面兜底')).toBe('页面兜底')
    expect(pageErrorText(fail('PERF_UNKNOWN'), texts)).toBe('后端 message')
    expect(warnSpy).toHaveBeenCalled()
    warnSpy.mockRestore()
  })
  it('actionableValidationDetails：字符串直接出、对象取 message、异常形状落日志', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const result = {
      code: -1,
      data: { reasonCode: 'X', details: ['第一行', { message: '第二行' }, { weird: true }, 42] }
    }
    expect(actionableValidationDetails(result)).toEqual(['第一行', '第二行'])
    expect(actionableValidationDetails({ data: {} })).toEqual([])
    expect(warnSpy).toHaveBeenCalled()
    warnSpy.mockRestore()
  })
})
