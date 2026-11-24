/**
 * T-0039 部门正式结果历史 —— 模型纯函数单测
 * 对照旧 departmentHistoryModel.js（76d3468 基准）与旧 DepartmentHistory.vue
 * 的展示函数：响应解析严格校验四连抛、字段归一默认值、游标分页语义、
 * 行键稳定性、缺失来源文案（backend#65 不虚构不隐藏）、周期/状态展示。
 */
import { describe, expect, it } from 'vitest'
import {
  HISTORY_PAGE_SIZE,
  HISTORY_STATUS,
  DepartmentHistoryResponseError,
  formatItemPeriod,
  formatMissingSourceLabel,
  formatPeriodLabel,
  historyRowKey,
  isHistoryCursorInvalidError,
  isHistoryPeriodSelectorInvalidError,
  parseHistoryEnvelope,
  statusLabel,
  statusTagType
} from '@/modules/performance-v2-eval/composables/departmentHistoryModel'

/** 构造一条合法历史行入参 */
function rawRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    period: {
      periodType: 'MONTHLY',
      periodKey: '2026-08',
      businessPeriodStart: '',
      businessPeriodEnd: ''
    },
    orgId: 12,
    orgName: '工程一部',
    status: 'EFFECTIVE',
    deptResultVersion: 3,
    versionNo: 2,
    levelCode: 'A',
    levelName: '优秀',
    rawCoefficient: '1.2',
    category: '连续',
    streakCount: 4,
    comment: '表现稳定',
    regime: 'CURRENT',
    mutualEvidence: { submittedCards: [], missingSources: [] },
    correction: null,
    ...overrides
  }
}

/** 构造一个合法 data 载荷 */
function envelopeOf(items: Record<string, unknown>[], extra: Record<string, unknown> = {}) {
  return { data: { items, pageSize: 20, nextCursor: null, hasNext: false, ...extra } }
}

describe('parseHistoryEnvelope：游标分页语义（无 total）', () => {
  it('固定页大小常量为 20', () => {
    expect(HISTORY_PAGE_SIZE).toBe(20)
  })

  it('hasNext 严格 ===true 才有效；非字符串/空串游标归 null（原样保留不随 hasNext 清除）', () => {
    const truthy = parseHistoryEnvelope(envelopeOf([rawRow()], { nextCursor: 'c2', hasNext: true }))
    expect(truthy.hasNext).toBe(true)
    expect(truthy.nextCursor).toBe('c2')
    // hasNext=1（非严格 true）不算有下一页；解析层原样保留 nextCursor，
    // 「hasNext 不真则清除游标」由装配层完成（旧 DepartmentHistory.vue:480）
    const numeric = parseHistoryEnvelope(envelopeOf([rawRow()], { nextCursor: 'c2', hasNext: 1 }))
    expect(numeric.hasNext).toBe(false)
    expect(numeric.nextCursor).toBe('c2')
    // 空串游标不算有效
    const emptyCursor = parseHistoryEnvelope(
      envelopeOf([rawRow()], { nextCursor: '', hasNext: true })
    )
    expect(emptyCursor.hasNext).toBe(true)
    expect(emptyCursor.nextCursor).toBeNull()
    // 非字符串游标（数字）不算有效
    const numericCursor = parseHistoryEnvelope(
      envelopeOf([rawRow()], { nextCursor: 5, hasNext: true })
    )
    expect(numericCursor.nextCursor).toBeNull()
  })

  it('hasNext=false 时解析层原样保留 nextCursor（清除语义在装配层）', () => {
    const parsed = parseHistoryEnvelope(envelopeOf([], { nextCursor: 'c9', hasNext: false }))
    expect(parsed.hasNext).toBe(false)
    expect(parsed.nextCursor).toBe('c9')
  })

  it('pageSize 为数字时透传，缺失回退 items.length（仅解析未上 UI）', () => {
    expect(parseHistoryEnvelope(envelopeOf([rawRow()])).pageSize).toBe(20)
    const fallback = parseHistoryEnvelope({ data: { items: [rawRow(), rawRow()] } })
    expect(fallback.pageSize).toBe(2)
  })

  it('空 items 是合法权威空页（regime=LEGACY 空页也是合法空态）', () => {
    const legacyEmpty = parseHistoryEnvelope(envelopeOf([], { regime: 'LEGACY' }))
    expect(legacyEmpty.items).toEqual([])
    expect(legacyEmpty.hasNext).toBe(false)
  })
})

describe('parseHistoryEnvelope：响应严格校验四连抛', () => {
  it('data 非对象 →「部门正式结果历史响应无效」', () => {
    expect(() => parseHistoryEnvelope({ data: 'oops' })).toThrow('部门正式结果历史响应无效')
    expect(() => parseHistoryEnvelope(null)).toThrow(DepartmentHistoryResponseError)
  })

  it('items 非数组 →「部门正式结果历史列表无效」', () => {
    expect(() => parseHistoryEnvelope({ data: { items: {} } })).toThrow('部门正式结果历史列表无效')
  })

  it('orgId 非数字 →「历史结果缺少组织标识」', () => {
    expect(() => parseHistoryEnvelope(envelopeOf([rawRow({ orgId: '12' })]))).toThrow(
      '历史结果缺少组织标识'
    )
    expect(() =>
      parseHistoryEnvelope({
        data: { items: [null], pageSize: 20, nextCursor: null, hasNext: false }
      })
    ).toThrow('历史结果缺少组织标识')
  })

  it('deptResultVersion 非正整数 →「历史结果缺少有效的 deptResultVersion」', () => {
    expect(() => parseHistoryEnvelope(envelopeOf([rawRow({ deptResultVersion: 0 })]))).toThrow(
      '历史结果缺少有效的 deptResultVersion'
    )
    expect(() => parseHistoryEnvelope(envelopeOf([rawRow({ deptResultVersion: 1.5 })]))).toThrow(
      '历史结果缺少有效的 deptResultVersion'
    )
    expect(() => parseHistoryEnvelope(envelopeOf([rawRow({ deptResultVersion: '3' })]))).toThrow(
      '历史结果缺少有效的 deptResultVersion'
    )
  })

  it('解析错误携带 name=DepartmentHistoryResponseError 与 code=PERF_INTERNAL_ERROR', () => {
    try {
      parseHistoryEnvelope({ data: 42 })
      expect.unreachable()
    } catch (error) {
      expect((error as DepartmentHistoryResponseError).name).toBe('DepartmentHistoryResponseError')
      expect((error as DepartmentHistoryResponseError).code).toBe('PERF_INTERNAL_ERROR')
    }
  })
})

describe('parseHistoryEnvelope：字段归一默认值', () => {
  it('orgName 缺省「部门 + orgId」，status 缺省空串', () => {
    const parsed = parseHistoryEnvelope(envelopeOf([rawRow({ orgName: '', status: null })]))
    expect(parsed.items[0].orgName).toBe('部门 12')
    expect(parsed.items[0].status).toBe('')
  })

  it('level/系数/类别/评语统一 String 归一且缺省空串', () => {
    const parsed = parseHistoryEnvelope(
      envelopeOf([
        rawRow({
          levelCode: 7,
          levelName: null,
          rawCoefficient: '1.25',
          category: undefined,
          comment: 0
        })
      ])
    )
    const row = parsed.items[0]
    expect(row.levelCode).toBe('7')
    expect(row.levelName).toBe('')
    expect(row.rawCoefficient).toBe('1.25')
    expect(row.category).toBe('')
    expect(row.comment).toBe('0')
  })

  it('versionNo/streakCount 缺省 null，period 四字段缺省空串', () => {
    const parsed = parseHistoryEnvelope(
      envelopeOf([rawRow({ versionNo: null, streakCount: undefined, period: null })])
    )
    const row = parsed.items[0]
    expect(row.versionNo).toBeNull()
    expect(row.streakCount).toBeNull()
    expect(row.period).toEqual({
      periodType: '',
      periodKey: '',
      businessPeriodStart: '',
      businessPeriodEnd: ''
    })
  })

  it('mutualEvidence 非对象给全空默认；卡片字段缺省归一', () => {
    const noEvidence = parseHistoryEnvelope(envelopeOf([rawRow({ mutualEvidence: 'x' })]))
    expect(noEvidence.items[0].mutualEvidence).toEqual({ submittedCards: [], missingSources: [] })

    const withCards = parseHistoryEnvelope(
      envelopeOf([
        rawRow({
          mutualEvidence: {
            submittedCards: [
              { evaluatingOrgName: '工程二部', evaluatorName: '李四', levelCode: 5, comment: 'ok' }
            ],
            missingSources: [null]
          }
        })
      ])
    )
    const card = withCards.items[0].mutualEvidence.submittedCards[0]
    expect(card.evaluatingOrgName).toBe('工程二部')
    expect(card.evaluatorName).toBe('李四')
    expect(card.levelCode).toBe('5')
    expect(card.comment).toBe('ok')
    expect(card.evaluatingOrgId).toBeNull()
    // 非对象卡片 → 全空默认
    const empty = withCards.items[0].mutualEvidence.missingSources[0]
    expect(empty).toEqual({
      evaluatingOrgId: null,
      evaluatingOrgName: '',
      evaluatorStaffId: null,
      evaluatorName: '',
      batchState: '',
      levelCode: '',
      comment: '',
      submittedAt: null,
      reason: ''
    })
  })

  it('correction 非对象回 null；对象时六字段归一', () => {
    const none = parseHistoryEnvelope(envelopeOf([rawRow({ correction: 3 })]))
    expect(none.items[0].correction).toBeNull()

    const present = parseHistoryEnvelope(
      envelopeOf([
        rawRow({
          correction: {
            correctionId: 9,
            correctionType: 'LEVEL',
            reason: '更正等级',
            processedBy: 100,
            previousVersionId: 88,
            createdAt: '2026-08-02T10:00:00Z'
          }
        })
      ])
    )
    expect(present.items[0].correction).toEqual({
      correctionId: 9,
      correctionType: 'LEVEL',
      reason: '更正等级',
      processedBy: 100,
      previousVersionId: 88,
      createdAt: '2026-08-02T10:00:00Z'
    })
  })
})

describe('historyRowKey：行键稳定性', () => {
  it('orgId|deptResultVersion|versionNo|status 字符串拼接', () => {
    const row = { orgId: 12, deptResultVersion: 3, versionNo: 2, status: 'EFFECTIVE' }
    expect(historyRowKey(row)).toBe('12|3|2|EFFECTIVE')
  })

  it('null 段按 String 归一为 "null"（旧 :220 保真）；空入参返回空串', () => {
    expect(historyRowKey({ orgId: 1, deptResultVersion: 1, versionNo: null, status: '' })).toBe(
      '1|1|null|'
    )
    expect(historyRowKey(null)).toBe('')
  })
})

describe('formatMissingSourceLabel：backend#65 不虚构不隐藏', () => {
  it('orgName 优先；evaluatorName 优先', () => {
    expect(
      formatMissingSourceLabel({
        evaluatingOrgName: '工程二部',
        evaluatorName: '李四',
        reason: '未提交'
      })
    ).toBe('工程二部 (李四) - 未提交')
  })

  it('orgName 缺失回退「部门 + orgId」，不虚构「部门 null」', () => {
    expect(formatMissingSourceLabel({ evaluatingOrgId: 33, evaluatorName: '李四' })).toBe(
      '部门 33 (李四)'
    )
    expect(formatMissingSourceLabel({ evaluatingOrgId: null, evaluatorName: '李四' })).toBe(
      '(李四)'
    )
    expect(formatMissingSourceLabel({ evaluatingOrgId: '', evaluatorName: '' })).toBe('')
  })

  it('evaluatorName 缺失回退「evaluatorStaffId: id」，不隐藏 staffId', () => {
    expect(
      formatMissingSourceLabel({
        evaluatingOrgName: '工程二部',
        evaluatorStaffId: 9001,
        reason: '缺'
      })
    ).toBe('工程二部 evaluatorStaffId: 9001 - 缺')
    expect(formatMissingSourceLabel({ evaluatingOrgId: 33, evaluatorStaffId: 9001 })).toBe(
      '部门 33 evaluatorStaffId: 9001'
    )
  })

  it('reason 以「 - 」拼接；无前置段时直接输出 reason；非对象返回空串', () => {
    expect(formatMissingSourceLabel({ reason: '只有原因' })).toBe('只有原因')
    expect(formatMissingSourceLabel(null)).toBe('')
    expect(formatMissingSourceLabel('x')).toBe('')
  })
})

describe('状态与周期展示函数', () => {
  it('statusTagType：EFFECTIVE→success、INVALIDATED→info、未知空', () => {
    expect(statusTagType(HISTORY_STATUS.EFFECTIVE)).toBe('success')
    expect(statusTagType(HISTORY_STATUS.INVALIDATED)).toBe('info')
    // Element Plus 无空串 type 档位：未知状态返回 undefined 落默认档（视觉等价旧空串）
    expect(statusTagType('OTHER')).toBeUndefined()
    expect(statusTagType('')).toBeUndefined()
  })

  it('statusLabel：直接显示英文原值，未知显示原值或 -', () => {
    expect(statusLabel('EFFECTIVE')).toBe('EFFECTIVE')
    expect(statusLabel('INVALIDATED')).toBe('INVALIDATED')
    expect(statusLabel('WEIRD')).toBe('WEIRD')
    expect(statusLabel('')).toBe('-')
    expect(statusLabel(null)).toBe('-')
  })

  it('formatItemPeriod：两段齐全 key / type，否则 key 或 -', () => {
    expect(formatItemPeriod({ periodType: 'MONTHLY', periodKey: '2026-08' })).toBe(
      '2026-08 / MONTHLY'
    )
    expect(formatItemPeriod({ periodType: '', periodKey: '2026-08' })).toBe('2026-08')
    expect(formatItemPeriod({ periodType: 'MONTHLY', periodKey: '' })).toBe('-')
    expect(formatItemPeriod(null)).toBe('-')
  })

  it('formatPeriodLabel：label 优先，其次月度/季度后缀，最后 key', () => {
    expect(
      formatPeriodLabel({ label: '2026年8月', periodType: 'MONTHLY', periodKey: '2026-08' })
    ).toBe('2026年8月')
    expect(formatPeriodLabel({ periodType: 'MONTHLY', periodKey: '2026-08' })).toBe(
      '2026-08 (月度)'
    )
    expect(formatPeriodLabel({ periodType: 'QUARTERLY', periodKey: '2026-Q3' })).toBe(
      '2026-Q3 (季度)'
    )
    expect(formatPeriodLabel({ periodType: 'WEEKLY', periodKey: '2026-W40' })).toBe('2026-W40')
    expect(formatPeriodLabel(null)).toBe('')
  })
})

describe('失效原因谓词：经保留 Result 的 reasonCode 分类', () => {
  it('PERF_CURSOR_INVALID / PERF_PERIOD_SELECTOR_INVALID 各自命中', () => {
    const cursorError = {
      code: -1,
      message: '游标失效',
      data: { reasonCode: 'PERF_CURSOR_INVALID', details: [] }
    }
    const selectorError = {
      code: -1,
      message: '周期失效',
      data: { reasonCode: 'PERF_PERIOD_SELECTOR_INVALID', details: [] }
    }
    expect(isHistoryCursorInvalidError(cursorError)).toBe(true)
    expect(isHistoryCursorInvalidError(selectorError)).toBe(false)
    expect(isHistoryPeriodSelectorInvalidError(selectorError)).toBe(true)
    expect(isHistoryPeriodSelectorInvalidError(cursorError)).toBe(false)
    expect(isHistoryCursorInvalidError(null)).toBe(false)
  })
})
