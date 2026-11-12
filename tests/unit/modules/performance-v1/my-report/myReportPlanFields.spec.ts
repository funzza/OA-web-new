/**
 * 我的绩效考核表——工作计划字段分派纯函数单测（T-0037 report 组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * `src/views/performance/myPerformanceManagement/Report.vue:211-224`（12 组
 * 前缀正则）、`:604-621`（分派）、`:1136-1178`（序号解析）。
 */
import { describe, expect, it } from 'vitest'
import { LEGACY_PLAN_FIELDS } from '@/modules/performance-shared'
import {
  buildSupervisorPrefixes,
  parseFieldIndex,
  previousSequentialField,
  resolvePlanFieldAction
} from '@/modules/performance-v1/composables/my-report/myReportPlanFields'

describe('buildSupervisorPrefixes（12 组前缀正则，旧 :211-224）', () => {
  it('共 12 组且按旧顺序（completion_status_next_qtr_ 为第 11 组硬编码）', () => {
    const prefixes = buildSupervisorPrefixes()
    expect(prefixes).toHaveLength(12)
    expect(prefixes[0].test(LEGACY_PLAN_FIELDS.currentTask + '1')).toBe(true)
    expect(prefixes[9].test(LEGACY_PLAN_FIELDS.nextDate + '1')).toBe(true)
    expect(prefixes[10].test('completion_status_next_qtr_1')).toBe(true)
    expect(prefixes[11].test(LEGACY_PLAN_FIELDS.nextDescription + '1')).toBe(true)
    // 带数字后缀才命中
    expect(prefixes[0].test(LEGACY_PLAN_FIELDS.currentTask)).toBe(false)
  })
})

describe('resolvePlanFieldAction（分派表，旧 :604-621）', () => {
  it('本季完成情况/说明 → completionStatus', () => {
    expect(resolvePlanFieldAction('completion_status_qtr_1')).toEqual({ kind: 'completionStatus' })
    expect(resolvePlanFieldAction('description_qtr_2')).toEqual({ kind: 'completionStatus' })
  })

  it('本季/下季主要工作内容 → sequential', () => {
    expect(resolvePlanFieldAction('adhoc_main_tasks_1')).toEqual({ kind: 'sequential' })
    expect(resolvePlanFieldAction('main_tasks_next_qtr_2')).toEqual({ kind: 'sequential' })
  })

  it('其余 adhoc* → 前置校验 adhoc_main_tasks_', () => {
    expect(resolvePlanFieldAction('adhoc_planned_completion_date_1')).toEqual({
      kind: 'preCheck',
      preCheckPrefix: LEGACY_PLAN_FIELDS.adhocTask
    })
    expect(resolvePlanFieldAction('adhoc_completion_status_1')).toEqual({
      kind: 'preCheck',
      preCheckPrefix: LEGACY_PLAN_FIELDS.adhocTask
    })
    expect(resolvePlanFieldAction('adhoc_description_1')).toEqual({
      kind: 'preCheck',
      preCheckPrefix: LEGACY_PLAN_FIELDS.adhocTask
    })
  })

  it('本季日期 → 前置校验 main_tasks_qtr_（旧页分派形态原样保留）', () => {
    expect(resolvePlanFieldAction('planned_completion_date_qtr_1')).toEqual({
      kind: 'preCheck',
      preCheckPrefix: LEGACY_PLAN_FIELDS.currentTask
    })
  })

  it('下季日期/说明/下季完成情况 → 前置校验 main_tasks_next_qtr_', () => {
    expect(resolvePlanFieldAction('planned_completion_date_next_qtr_1')).toEqual({
      kind: 'preCheck',
      preCheckPrefix: LEGACY_PLAN_FIELDS.nextTask
    })
    expect(resolvePlanFieldAction('description_next_qtr_1')).toEqual({
      kind: 'preCheck',
      preCheckPrefix: LEGACY_PLAN_FIELDS.nextTask
    })
    expect(resolvePlanFieldAction('completion_status_next_qtr_1')).toEqual({
      kind: 'preCheck',
      preCheckPrefix: LEGACY_PLAN_FIELDS.nextTask
    })
  })

  it('未命中 12 组前缀返回 null', () => {
    expect(resolvePlanFieldAction('employee_kpi_score_1')).toBeNull()
    expect(resolvePlanFieldAction('main_tasks_qtr_')).toBeNull()
  })
})

describe('序号解析与顺序校验前一行（旧 :1136-1161 / :1177-1178）', () => {
  it('parseFieldIndex 取尾部数字，无后缀为 0', () => {
    expect(parseFieldIndex('completion_status_qtr_3')).toBe(3)
    expect(parseFieldIndex('adhoc_main_tasks_12')).toBe(12)
    expect(parseFieldIndex('remark')).toBe(0)
  })

  it('previousSequentialField：n>1 取 n-1；n=1 返回 null（首行免校验）', () => {
    expect(previousSequentialField('main_tasks_next_qtr_3')).toBe('main_tasks_next_qtr_2')
    expect(previousSequentialField('adhoc_main_tasks_2')).toBe('adhoc_main_tasks_1')
    expect(previousSequentialField('main_tasks_next_qtr_1')).toBeNull()
  })
})
