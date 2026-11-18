/**
 * scoreDisplayHelper — 绩效结果页展示辅助函数（T-0035 移植）
 *
 * 移植自旧 `src/views/performance/shared/scoreDisplayHelper.js`（只读参照
 * 76d3468 基准，67 行，行为零改动）。
 * 当前仅包含等级制年度行构建逻辑；分数制 CSS / 图表颜色等逻辑暂不提取
 * （PLAN Phase 2B 仅限 buildGradeAnnualItem）。
 */

/** 后端返回的单条年度绩效记录（对齐 EmployeeAnnualPerformanceByExaminer.java 与 AnnualPerformanceItem） */
export interface AnnualGradeRecord {
  monthlyGradeNames?: Array<string | null>
  monthlyGradeCoefficients?: Array<number | string | null>
  orgName?: string | null
  stationName?: string | null
  staffName?: string | null
  staffId?: number | string | null
  disableAssessment?: number | string | null
  evaluationType?: number | string | null
}

/** 可直接推入 annualGradeList 的年度行对象 */
export interface AnnualGradeItem {
  orgName?: string | null
  stationName?: string | null
  staffName?: string | null
  staffId?: number | string | null
  disableAssessment?: number | string | null
  evaluationType?: number | string | null
  annualGradeSummary?: string
  January?: number | string | null
  February?: number | string | null
  March?: number | string | null
  April?: number | string | null
  May?: number | string | null
  June?: number | string | null
  July?: number | string | null
  August?: number | string | null
  September?: number | string | null
  October?: number | string | null
  November?: number | string | null
  December?: number | string | null
}

/**
 * 构建等级制年度结果行（旧 :19-67）。
 * @param item - 后端单条年度绩效记录（monthlyGradeNames/Coefficients 索引 0 占位）
 * @param monthKeys - 月份英文键名数组，长度 12
 */
export function buildGradeAnnualItem(
  item: AnnualGradeRecord,
  monthKeys: string[]
): AnnualGradeItem {
  const gradeNames = item.monthlyGradeNames || []
  const gradeCoeffs = item.monthlyGradeCoefficients || []
  // 索引 0 为占位符，1-12 为实际月度数据
  const gradeNamesSlice = gradeNames.slice(1, 13)
  const gradeCoeffsSlice = gradeCoeffs.slice(1, 13)

  const annualGradeItem: AnnualGradeItem = {
    orgName: item.orgName,
    stationName: item.stationName,
    staffName: item.staffName,
    staffId: item.staffId,
    disableAssessment: item.disableAssessment,
    evaluationType: item.evaluationType
  }

  // 每月等级字段
  monthKeys.forEach(function (monthName, idx) {
    if (idx < gradeNamesSlice.length) {
      const gradeName = gradeNamesSlice[idx]
      const gradeCoeff = gradeCoeffsSlice[idx]
      if (gradeName != null && gradeName !== '') {
        Reflect.set(
          annualGradeItem,
          monthName,
          gradeCoeff != null && gradeCoeff !== '' ? gradeName + '(' + gradeCoeff + ')' : gradeName
        )
      } else {
        Reflect.set(annualGradeItem, monthName, '-')
      }
    } else {
      Reflect.set(annualGradeItem, monthName, '-')
    }
  })

  // 年度汇总：统计各等级出现次数，格式如 A(1.1)×3 B(1.0)×2
  const gradeCountMap: Record<string, number> = {}
  gradeNamesSlice.forEach(function (name, idx) {
    if (name != null && name !== '') {
      const coeff = gradeCoeffsSlice[idx]
      const key = coeff != null && coeff !== '' ? name + '(' + coeff + ')' : String(name)
      gradeCountMap[key] = (gradeCountMap[key] || 0) + 1
    }
  })
  const summaryParts = Object.keys(gradeCountMap).map(function (key) {
    return key + '×' + gradeCountMap[key]
  })
  annualGradeItem.annualGradeSummary = summaryParts.length > 0 ? summaryParts.join(' ') : '-'

  return annualGradeItem
}
