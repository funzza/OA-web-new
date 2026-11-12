/**
 * 我的绩效考核表——数据提取与 LI-046 等级往返单测（T-0037 report 组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * `src/views/performance/myPerformanceManagement/Report.vue:965-999`（提取）、
 * `:504-507`（String 回填）与 `:1046`（Number 提交）。
 * LI-046 裁定见 docs/legacy-issues.md（等级 int 存储与 radio 字符串 value
 * 契约不一致）；fixture 取 tests/unit/flow/dynamic-form/fixtures/mixed-v1-style.json
 * 锁定 radio optionItems 的字符串 value 形态。
 */
import { describe, expect, it } from 'vitest'
import mixedV1StyleDoc from '../../../../unit/flow/dynamic-form/fixtures/mixed-v1-style.json'
import {
  backfillGradeAsString,
  extractRegularEmployeeReportData,
  extractSupervisionEngineerReportData,
  parseContentFormData
} from '@/modules/performance-v1/composables/my-report/myReportFormData'

/** mixed-v1-style.json 的最小化形状声明（表格单元格内字段 widget） */
interface V1StyleFixtureWidget {
  options: { name: string; optionItems?: Array<{ value: string }> }
}
interface V1StyleFixtureCol {
  widgetList: V1StyleFixtureWidget[]
}
interface V1StyleFixtureRow {
  cols: V1StyleFixtureCol[]
}
interface V1StyleFixtureDoc {
  widgetList: Array<{ rows: V1StyleFixtureRow[] }>
}

describe('extractRegularEmployeeReportData（旧 :965-983）', () => {
  it('仅取 employee_ 前缀字段，值原样拷贝', () => {
    const formValues = {
      employee_kpi_score_1: 90,
      employee_self_comment: '自评',
      employee_form_state: 0,
      leader_kpi_score_1: 95,
      leader_all_score_total: 95,
      remark: '备注'
    }
    expect(extractRegularEmployeeReportData(formValues)).toEqual({
      employee_kpi_score_1: 90,
      employee_self_comment: '自评',
      employee_form_state: 0
    })
  })
})

describe('extractSupervisionEngineerReportData（工作计划提取，旧 :985-999）', () => {
  it('命中 12 组前缀且值非 null/undefined 才收；employee_/其他键不收', () => {
    const formValues = {
      main_tasks_qtr_1: '本季工作',
      planned_completion_date_qtr_1: '2026-09-30',
      completion_status_qtr_1: 1,
      description_qtr_1: '说明',
      adhoc_main_tasks_1: '临时增项',
      adhoc_planned_completion_date_1: '2026-08-01',
      adhoc_completion_status_1: 0,
      adhoc_description_1: null,
      main_tasks_next_qtr_1: '下季工作',
      planned_completion_date_next_qtr_1: '2026-12-31',
      completion_status_next_qtr_1: undefined,
      description_next_qtr_1: '下季说明',
      employee_kpi_score_1: 90,
      employee_form_state: 0,
      remark: '备注'
    }
    expect(extractSupervisionEngineerReportData(formValues)).toEqual({
      main_tasks_qtr_1: '本季工作',
      planned_completion_date_qtr_1: '2026-09-30',
      completion_status_qtr_1: 1,
      description_qtr_1: '说明',
      adhoc_main_tasks_1: '临时增项',
      adhoc_planned_completion_date_1: '2026-08-01',
      adhoc_completion_status_1: 0,
      main_tasks_next_qtr_1: '下季工作',
      planned_completion_date_next_qtr_1: '2026-12-31',
      description_next_qtr_1: '下季说明'
    })
  })
})

describe('backfillGradeAsString（LI-046 回填 String(grade)，旧 :504-507）', () => {
  it('数字等级转字符串；字符串保持；空值不动', () => {
    expect(
      backfillGradeAsString({ performance_evaluation_grade: 2 }).performance_evaluation_grade
    ).toBe('2')
    expect(
      backfillGradeAsString({ performance_evaluation_grade: '3' }).performance_evaluation_grade
    ).toBe('3')
    const untouchedNull = backfillGradeAsString({ performance_evaluation_grade: null })
    expect(untouchedNull.performance_evaluation_grade).toBeNull()
    const untouchedEmpty = backfillGradeAsString({})
    expect('performance_evaluation_grade' in untouchedEmpty).toBe(false)
  })

  it('LI-046 往返锁定：int 回填 String 后与模板 radio 字符串 value 对齐，提交再 Number 化', () => {
    // 模板 radio optionItems 的 value 为字符串（fixture mixed-v1-style.json）
    const gradeWidget = JSON.stringify(mixedV1StyleDoc)
    expect(gradeWidget).toContain('"performance_evaluation_grade"')
    const doc = mixedV1StyleDoc as unknown as V1StyleFixtureDoc
    const optionValues: string[] = []
    doc.widgetList.forEach((widget) =>
      widget.rows.forEach((row) =>
        row.cols.forEach((col) =>
          col.widgetList.forEach((child) => {
            if (child.options.name === 'performance_evaluation_grade') {
              child.options.optionItems?.forEach((item) => optionValues.push(item.value))
            }
          })
        )
      )
    )
    expect(optionValues).toEqual(['1', '2', '3', '4'])

    // 后端存量 int 2 → 回填 String '2'（与 radio value '2' 对齐可回显）
    const stored = backfillGradeAsString({ performance_evaluation_grade: 2 })
    expect(stored.performance_evaluation_grade).toBe('2')
    expect(optionValues).toContain(stored.performance_evaluation_grade as string)
    // 领导打分提交出栈 Number('2') = 2（旧 :1046，配套断言见 myReportValidation.spec）
  })
})

describe('parseContentFormData（旧 :485-494）', () => {
  it('JSON 字符串解析并拆出状态量；leader_form_fill_in_time 缺省为空串', () => {
    const parsed = parseContentFormData(
      JSON.stringify({
        employee_form_state: 0,
        refusal_note: '请补充',
        main_tasks_qtr_1: 'x'
      })
    )
    expect(parsed).not.toBeNull()
    expect(parsed?.employeeFormState).toBe(0)
    expect(parsed?.refusalNote).toBe('请补充')
    expect(parsed?.leaderFormFillInTime).toBe('')
    expect(parsed?.contentFormData.main_tasks_qtr_1).toBe('x')
  })

  it('leader_form_fill_in_time 存在时回填', () => {
    const parsed = parseContentFormData(
      JSON.stringify({ employee_form_state: 1, leader_form_fill_in_time: '2026-01-02 10:00:00' })
    )
    expect(parsed?.leaderFormFillInTime).toBe('2026-01-02 10:00:00')
  })

  it("''/null 返回 null（旧 `res.data != '' && res.data != null` 判空）", () => {
    expect(parseContentFormData('')).toBeNull()
    expect(parseContentFormData(null)).toBeNull()
  })
})
