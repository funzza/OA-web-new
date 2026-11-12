/**
 * 我的绩效考核表——分数联动纯函数单测（T-0037 report 组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * `src/views/performance/myPerformanceManagement/Report.vue:576-729`
 * （handleFormChange / calculateScoreCount / handleScoreChange）。
 * 依赖说明：纯函数无后端依赖（D19）。
 */
import { describe, expect, it } from 'vitest'
import {
  computeAllScoreTotal,
  computePrefixSubtotal,
  isEmployeeRecordField,
  isExplanationField,
  isInvalidScoreInput,
  mainTasksMaxIndexFromKeys,
  resolveScoreTarget
} from '@/modules/performance-v1/composables/my-report/myReportScoreLinkage'

describe('resolveScoreTarget（六前缀分派，旧 :711-725）', () => {
  it('六前缀字段名解析到对应小计字段与角色', () => {
    expect(resolveScoreTarget('leader_kpi_score_1')).toEqual({
      prefix: 'leader_kpi_score_',
      totalField: 'leader_kpi_score_total',
      role: 'leader'
    })
    expect(resolveScoreTarget('leader_cpi_score_3')?.totalField).toBe('leader_cpi_score_total')
    expect(resolveScoreTarget('leader_other_score_2')?.totalField).toBe('leader_other_score_total')
    expect(resolveScoreTarget('employee_kpi_score_10')?.role).toBe('employee')
    expect(resolveScoreTarget('employee_cpi_score_4')?.totalField).toBe('employee_cpi_score_total')
    expect(resolveScoreTarget('employee_other_score_1')?.totalField).toBe(
      'employee_other_score_total'
    )
  })

  it('非 score_数字 结尾字段返回 null（旧 :711 正则 /.*score_\\d+$/）', () => {
    expect(resolveScoreTarget('employee_kpi_score_total')).toBeNull()
    expect(resolveScoreTarget('leader_all_score_total')).toBeNull()
    expect(resolveScoreTarget('employee_remark')).toBeNull()
    expect(resolveScoreTarget('employee_kpi_score_explanation')).toBeNull()
  })
})

describe('isInvalidScoreInput（非法分数判定，旧 :696）', () => {
  it('isNaN 或越界 -20~100 判非法', () => {
    expect(isInvalidScoreInput('abc')).toBe(true)
    expect(isInvalidScoreInput(undefined)).toBe(true)
    expect(isInvalidScoreInput(-21)).toBe(true)
    expect(isInvalidScoreInput(101)).toBe(true)
  })

  it('边界 -20/100 与常规数值合法，空字符串按 0 合法', () => {
    expect(isInvalidScoreInput(-20)).toBe(false)
    expect(isInvalidScoreInput(100)).toBe(false)
    expect(isInvalidScoreInput('88')).toBe(false)
    expect(isInvalidScoreInput('')).toBe(false)
  })
})

describe('computePrefixSubtotal（前缀小计，旧 :643-671）', () => {
  it('员工侧：累计前缀字段，排除 total 字段本身与 /.*report*./ 键，null 不计', () => {
    const formValues = {
      employee_kpi_score_1: 10,
      employee_kpi_score_2: '5',
      employee_kpi_score_total: 99,
      employee_report_1: 100,
      employee_kpi_score_report_1: 7,
      employee_kpi_score_x: null
    }
    expect(
      computePrefixSubtotal(formValues, {
        prefix: 'employee_kpi_score_',
        totalField: 'employee_kpi_score_total',
        role: 'employee'
      })
    ).toBe(15)
  })

  it('员工侧空字符串按 0 计入（Number("") = 0，与旧一致）', () => {
    expect(
      computePrefixSubtotal(
        { employee_cpi_score_1: '', employee_cpi_score_2: 8 },
        { prefix: 'employee_cpi_score_', totalField: 'employee_cpi_score_total', role: 'employee' }
      )
    ).toBe(8)
  })

  it('领导侧：排除 /.*explanation*./ 键', () => {
    const formValues = {
      leader_kpi_score_1: 8,
      leader_kpi_score_1_explanation: '说明',
      leader_kpi_score_total: 100
    }
    expect(
      computePrefixSubtotal(formValues, {
        prefix: 'leader_kpi_score_',
        totalField: 'leader_kpi_score_total',
        role: 'leader'
      })
    ).toBe(8)
  })
})

describe('computeAllScoreTotal（三小计合计，旧 :653-664 / :677-687）', () => {
  it('仅累计非 undefined 的三小计（undefined 跳过，字符串数值化）', () => {
    expect(
      computeAllScoreTotal(
        {
          employee_kpi_score_total: 10,
          employee_cpi_score_total: '5',
          employee_other_score_total: undefined
        },
        'employee'
      )
    ).toBe(15)
    expect(
      computeAllScoreTotal({ leader_kpi_score_total: 60, leader_other_score_total: 0 }, 'leader')
    ).toBe(60)
  })
})

describe('记录字段判定（旧 :625-629）', () => {
  it('/.*employee.*/ 写 employeeList；/.*explanation.*/ 直接返回', () => {
    expect(isEmployeeRecordField('employee_kpi_score_1')).toBe(true)
    expect(isEmployeeRecordField('leader_note_employee_ref')).toBe(true)
    expect(isEmployeeRecordField('leader_kpi_score_1')).toBe(false)
    expect(isExplanationField('leader_kpi_score_1_explanation')).toBe(true)
    expect(isExplanationField('employee_kpi_score_1')).toBe(false)
  })
})

describe('mainTasksMaxIndexFromKeys（行序上限，旧 :587-594）', () => {
  it('取全部带数字后缀键的最大序号（不限于计划字段）', () => {
    expect(
      mainTasksMaxIndexFromKeys(['adhoc_main_tasks_1', 'main_tasks_qtr_12', 'no_suffix'])
    ).toBe(12)
    expect(mainTasksMaxIndexFromKeys([])).toBe(0)
    expect(mainTasksMaxIndexFromKeys(['x_3', 'y_5', 'z_2'])).toBe(5)
  })
})
