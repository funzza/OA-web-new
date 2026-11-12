/**
 * T-0037 result-progress 组 —— 绩效汇总表纯逻辑单测
 * 对照旧 src/views/performance/resultManagement/Summary.vue（只读基准 76d3468）：
 * ag-grid colDef → el-table 列配置转换（LI-119/D6.6，含薪酬列显隐两分支与
 * 等级制切换）、批次评价方式解析、薪酬权限（LI-014）、查询/导出参数。
 */
import { describe, expect, it } from 'vitest'
import { getSummaryColumnDefs, EVALUATION_TYPE } from '@/modules/performance-shared'
import {
  buildExportParams,
  buildSummaryParams,
  hasSalaryAuthFor,
  resolveBatchEvaluationType,
  toSummaryTableColumns
} from '@/modules/performance-v1/composables/summaryPure'

describe('列转换（LI-119/D6.6：ag-grid colDef → el-table 列配置）', () => {
  it('字段逐一映射 {headerName,field,width} → {label,prop,width} 且全列本地排序', () => {
    const columns = toSummaryTableColumns(
      getSummaryColumnDefs({ hasSalaryAuth: false, evaluationType: EVALUATION_TYPE.SCORE })
    )
    expect(columns.every((col) => col.sortable === true)).toBe(true)
    expect(columns.map((col) => col.prop)).toEqual([
      'index',
      'staffName',
      'stationName',
      'kpiScore',
      'cpiScore',
      'otherScore',
      'totalScore',
      'performanceCoefficient',
      'remark'
    ])
    expect(columns[0]).toEqual({ prop: 'index', label: '序号', width: 80, sortable: true })
    expect(columns.find((col) => col.prop === 'remark')?.width).toBe(350)
  })

  it('薪酬分支：hasSalaryAuth=true 时薪酬 3 列位于姓名/岗位之后、分数列之前（旧 :292）', () => {
    const columns = toSummaryTableColumns(
      getSummaryColumnDefs({ hasSalaryAuth: true, evaluationType: EVALUATION_TYPE.SCORE })
    )
    expect(columns.map((col) => col.prop)).toEqual([
      'index',
      'staffName',
      'stationName',
      'performancePayStandard',
      'performancePayReal',
      'rewardAndPunish',
      'kpiScore',
      'cpiScore',
      'otherScore',
      'totalScore',
      'performanceCoefficient',
      'remark'
    ])
    expect(columns.find((col) => col.prop === 'performancePayReal')?.label).toBe(
      '实发绩效工资（元）'
    )
  })

  it('等级制切换：gradeName 替代 kpi/cpi/other/total 分数列（旧 :288-290）', () => {
    const gradeColumns = toSummaryTableColumns(
      getSummaryColumnDefs({ hasSalaryAuth: true, evaluationType: EVALUATION_TYPE.GRADE })
    )
    const props = gradeColumns.map((col) => col.prop)
    expect(props).toContain('gradeName')
    expect(props).not.toContain('kpiScore')
    expect(props).not.toContain('totalScore')
    expect(props).toContain('performanceCoefficient')
  })
})

describe('批次评价方式解析（旧 :176-182）', () => {
  it('存在等级制员工 → 等级制；否则/空数据回落分数制', () => {
    expect(resolveBatchEvaluationType([{ evaluationType: 0 }, { evaluationType: 1 }])).toBe(
      EVALUATION_TYPE.GRADE
    )
    expect(resolveBatchEvaluationType([{ evaluationType: 0 }])).toBe(EVALUATION_TYPE.SCORE)
    expect(resolveBatchEvaluationType([])).toBe(EVALUATION_TYPE.SCORE)
  })

  it('evaluationType 缺失时按 templateType=3 兜底判定（旧 performanceStatus.js:162-168）', () => {
    expect(resolveBatchEvaluationType([{ templateType: 3 }])).toBe(EVALUATION_TYPE.GRADE)
    expect(resolveBatchEvaluationType([{ templateType: 4 }])).toBe(EVALUATION_TYPE.SCORE)
  })
})

describe('薪酬权限（LI-014：仅前端显隐保持，数据仍随接口返回）', () => {
  it('String(roleId) ∈ {"1","2"} 可见，其余/null/undefined 不可见（旧 :144-149）', () => {
    expect(hasSalaryAuthFor('1')).toBe(true)
    expect(hasSalaryAuthFor(1)).toBe(true)
    expect(hasSalaryAuthFor('2')).toBe(true)
    expect(hasSalaryAuthFor('3')).toBe(false)
    expect(hasSalaryAuthFor(0)).toBe(false)
    expect(hasSalaryAuthFor(null)).toBe(false)
    expect(hasSalaryAuthFor(undefined)).toBe(false)
  })
})

describe('查询与导出参数（旧 :167-173 / :189-196）', () => {
  it('汇总查询：选中月份才携带 monthYear', () => {
    expect(buildSummaryParams(8, '')).toEqual({ orgId: 8 })
    expect(buildSummaryParams(8, '2026-05')).toEqual({ orgId: 8, monthYear: '2026-05' })
  })

  it('导出：未选部门 orgId 传空字符串，未选月份不传 monthYear（旧 :190-195）', () => {
    expect(buildExportParams(null, '')).toEqual({ orgId: '' })
    expect(buildExportParams(8, '2026-05')).toEqual({ orgId: 8, monthYear: '2026-05' })
    expect(buildExportParams('9', '')).toEqual({ orgId: '9' })
  })
})
