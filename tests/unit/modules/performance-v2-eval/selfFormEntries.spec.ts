/**
 * T-0039 员工自评任务投影纯函数单测
 * 对照旧 `selfFormEntries.js`（61 行）逐函数断言。
 */
import { describe, it, expect } from 'vitest'
import type { SelfFormEntry } from '@/api/performance-v2-eval'
import { asDirtyBackendPayload } from '../../../helpers'
import {
  isEntriesPayload,
  isOpenableEntry,
  taskPeriodOf,
  markEntry,
  findEntryByPeriod
} from '@/modules/performance-v2-eval/composables/selfFormEntries'

const entry = {
  periodType: 'MONTHLY',
  periodKey: '2026-10',
  formId: 3,
  state: 'DRAFT',
  selfReportDeadlineAt: '2026-10-31T18:00:00',
  hardLockAt: null,
  readOnlyReason: ''
}

describe('isEntriesPayload（旧 :9-14）', () => {
  it('pending/history/issues 三列表齐备为真', () => {
    expect(isEntriesPayload({ pending: [], history: [], issues: [] })).toBe(true)
  })

  it('缺任一列表或非对象为假', () => {
    expect(isEntriesPayload({ pending: [], history: [] })).toBe(false)
    expect(isEntriesPayload(null)).toBe(false)
    expect(isEntriesPayload({ pending: 'x', history: [], issues: [] })).toBe(false)
  })
})

describe('isOpenableEntry / taskPeriodOf（旧 :16-26）', () => {
  it('仅放行 MONTHLY/QUARTERLY 且 periodKey 非空字符串', () => {
    expect(isOpenableEntry(entry)).toBe(true)
    expect(isOpenableEntry({ ...entry, periodType: 'QUARTERLY', periodKey: '2026-Q4' })).toBe(true)
    expect(isOpenableEntry({ ...entry, periodType: 'WEEKLY' })).toBe(false)
    expect(isOpenableEntry({ ...entry, periodKey: '' })).toBe(false)
    expect(isOpenableEntry({ ...entry, periodKey: null })).toBe(false)
    expect(isOpenableEntry(null)).toBe(false)
  })

  it('taskPeriodOf 返回周期身份，不可打开返回 null', () => {
    expect(taskPeriodOf(entry)).toEqual({ periodType: 'MONTHLY', periodKey: '2026-10' })
    expect(taskPeriodOf({ ...entry, periodKey: '' })).toBeNull()
  })
})

describe('markEntry（旧 :28-39）', () => {
  it('固定形状投影：缺省字段归一 null/空串并标记 listKind', () => {
    const marked = markEntry(
      asDirtyBackendPayload<SelfFormEntry>({
        periodType: 'QUARTERLY',
        periodKey: '2026-Q4',
        formId: null,
        state: undefined,
        selfReportDeadlineAt: undefined,
        hardLockAt: undefined,
        readOnlyReason: 123
      }),
      'pending'
    )
    expect(marked).toEqual({
      periodType: 'QUARTERLY',
      periodKey: '2026-Q4',
      formId: null,
      state: '',
      selfReportDeadlineAt: null,
      hardLockAt: null,
      readOnlyReason: '',
      listKind: 'pending'
    })
  })

  it('history 条目保留 readOnlyReason 文本', () => {
    const marked = markEntry({ ...entry, readOnlyReason: '已提交' }, 'history')
    expect(marked.readOnlyReason).toBe('已提交')
    expect(marked.listKind).toBe('history')
  })
})

describe('findEntryByPeriod（旧 :41-52）', () => {
  it('按周期身份返回第一条匹配', () => {
    const list = [entry, { ...entry, state: 'SUBMITTED' }]
    expect(findEntryByPeriod(list, { periodType: 'MONTHLY', periodKey: '2026-10' })).toBe(entry)
    expect(findEntryByPeriod(list, { periodType: 'MONTHLY', periodKey: '2026-11' })).toBeNull()
    expect(findEntryByPeriod([], null)).toBeNull()
    expect(findEntryByPeriod(null, { periodType: 'MONTHLY', periodKey: '2026-10' })).toBeNull()
  })
})
