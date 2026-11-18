/**
 * 员工考核结果查询纯逻辑（T-0037 result-progress 组）
 *
 * 对照旧 src/views/performance/resultManagement/EmployeeAssessmentResult.vue
 * （只读基准 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - DEFAULT_QUERY :164-180 与 initDefaults :247-255 → createDefaultQueryForm
 * - getCurrentYearMonth :257-263 / getCurrentQuarter :265-268 → getCurrentMonthValue / getCurrentQuarter
 * - buildQueryParams :294-330 → buildQueryParams（姓名定位模式 + 周期归一 + 月度参数覆盖）
 * - syncFiltersFromNameQuery :332-339 / syncFiltersFromRecord :341-366 →
 *   shouldSyncFiltersFromNameQuery / syncFiltersFromRecord（纯赋值不二次查询）
 * - onCycleChange :408-426 → buildCycleSwitchPatch
 * - onHeadClicked :386-405 → mapSortChange / clearServerSort
 * - 文案映射 :437-445 → cycleText / contentTypeText / evaluationTypeText
 * - LI-046 回填转换 :540-543 → normalizeGradeFieldValue
 */
import type {
  EmployeeAssessmentResultItem,
  EvaluationFormDataMap,
  PageEmployeeAssessmentResultParams
} from '@/api/performance-v1'
import {
  CONTENT_TYPE_TEXT,
  EVALUATION_TYPE,
  EVALUATION_TYPE_TEXT,
  PERFORMANCE_CYCLE,
  PERFORMANCE_CYCLE_TEXT
} from '@/modules/performance-shared'

/** 筛选表单形状（旧 DEFAULT_QUERY 字段全集 :164-180） */
export interface ResultQueryForm {
  pageNo: number
  pageSize: number
  staffName: string
  orgId: number | string
  performanceCycle: number
  contentType: number | null
  evaluationType: number
  jobLevel: number | null
  resultCategory: string | null
  workLocationType: number | null
  year: number | null
  month: number | null
  quarter: number | null
  sortBy: string | null
  sortOrder: string | null
}

/** 默认筛选表单（旧 DEFAULT_QUERY + initDefaults 合并，:164-180/:247-255） */
export function createDefaultQueryForm(now = new Date()): ResultQueryForm {
  return {
    pageNo: 1,
    pageSize: 20,
    staffName: '',
    orgId: '',
    performanceCycle: PERFORMANCE_CYCLE.MONTHLY,
    contentType: null,
    evaluationType: EVALUATION_TYPE.SCORE,
    jobLevel: null,
    resultCategory: null,
    workLocationType: null,
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    quarter: null,
    sortBy: null,
    sortOrder: null
  }
}

/** 当前月份 yyyy-MM（旧 getCurrentYearMonth :257-263，非 10 月补零） */
export function getCurrentMonthValue(now = new Date()): string {
  const month = now.getMonth() + 1
  return `${now.getFullYear()}-${month < 10 ? '0' + month : month}`
}

/** 当前季度 1~4（旧 getCurrentQuarter :265-268） */
export function getCurrentQuarter(now = new Date()): number {
  return Math.ceil((now.getMonth() + 1) / 3)
}

/** 年份下拉选项：当年/去年/前年（旧 yearOptions computed :231-234） */
export function createYearOptions(now = new Date()): number[] {
  const current = now.getFullYear()
  return [current, current - 1, current - 2]
}

/**
 * 组装查询参数（旧 buildQueryParams :294-330）。
 * 姓名定位模式：trim 非空时仅传 {pageNo,pageSize,staffName}；
 * 否则周期归一（非季度一律月度）、评价方式归一（非等级一律分数制）、
 * 月度以 selectedMonth 覆盖 year/month 并清空季度分类、季度清空 month。
 */
export function buildQueryParams(
  form: ResultQueryForm,
  selectedMonth: string
): PageEmployeeAssessmentResultParams {
  // 归一过程需要给 year/month/quarter 等写 null（清空语义），故内部以
  // ResultQueryForm 为工作副本；PageEmployeeAssessmentResultParams 字段
  // 皆可选且不含 null（axios params 序列化时 null 与 undefined 等价丢弃），
  // 返回前整体断言为接口参数类型，字段值与旧页 buildQueryParams 完全一致。
  const params: ResultQueryForm = { ...form }
  // 姓名定位模式（旧 :296-300）
  const name = (params.staffName || '').trim()
  if (name) {
    return { pageNo: params.pageNo, pageSize: params.pageSize, staffName: name }
  }

  const cycle =
    params.performanceCycle === PERFORMANCE_CYCLE.QUARTERLY
      ? PERFORMANCE_CYCLE.QUARTERLY
      : PERFORMANCE_CYCLE.MONTHLY
  params.performanceCycle = cycle

  if (params.evaluationType !== EVALUATION_TYPE.GRADE) {
    params.evaluationType = EVALUATION_TYPE.SCORE
  }

  // 月度：selectedMonth 为唯一数据源，覆盖 year/month，并清空季度分类（旧 :311-318）
  if (cycle === PERFORMANCE_CYCLE.MONTHLY && selectedMonth) {
    const parts = selectedMonth.split('-')
    params.year = parseInt(parts[0], 10)
    params.month = parseInt(parts[1], 10)
    params.quarter = null
    params.resultCategory = null
  }

  // 季度查询不需要 month（旧 :320-323）
  if (cycle === PERFORMANCE_CYCLE.QUARTERLY) {
    params.month = null
  }

  if (!params.sortBy) {
    params.sortOrder = null
  }

  return params as PageEmployeeAssessmentResultParams
}

/** 是否按首条记录回填筛选栏（旧 syncFiltersFromNameQuery :332-339） */
export function shouldSyncFiltersFromNameQuery(
  staffName: string,
  pageNo: number,
  list: unknown[] | null | undefined
): boolean {
  const isNameQuery = (staffName || '').trim().length > 0
  return isNameQuery && pageNo === 1 && Boolean(list && list.length)
}

/** 回填补丁：筛选栏各字段与月份选择器的目标值 */
export interface SyncedFilters {
  performanceCycle: number
  evaluationType: number
  year: number | null
  month: number | null
  quarter: number | null
  resultCategory: string | null
  selectedMonth: string
}

/** 姓名定位回填记录入参（兼容接口字段与后端 Jackson2Object 空串） */
export interface SyncFilterRecordInput {
  performanceCycle?: number | string | null
  evaluationType?: number | string | null
  year?: number | string | null
  month?: number | string | null
  quarter?: number | string | null
}

/**
 * 枚举/数值字段归一（防御后端 Jackson2Object 全局将 null 序列化为 ""，
 * 避免 Number('') === 0 及字符串 '1' 破坏严格相等或落入默认分支）。
 */
export function normalizeEnumNumber(
  val: number | string | null | undefined,
  fallback: number
): number {
  if (val !== '' && val != null) {
    if (typeof val === 'string' && val.trim() === '') return fallback
    const parsed = Number(val)
    return Number.isFinite(parsed) ? parsed : fallback
  }
  return fallback
}

function parseOptionalNumber(val: number | string | null | undefined): number | null {
  if (val !== '' && val != null) {
    if (typeof val === 'string' && val.trim() === '') return null
    const parsed = Number(val)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

/**
 * 按返回记录回填筛选栏（旧 syncFiltersFromRecord :341-366，纯赋值不二次查询）。
 * 季度：year/quarter 直接取记录值，selectedMonth 置空；
 * 月度：year/month 取记录值，缺失按当前时间兜底，selectedMonth 拼回 yyyy-MM。
 */
export function syncFiltersFromRecord(
  item: EmployeeAssessmentResultItem | SyncFilterRecordInput,
  now = new Date()
): SyncedFilters {
  const performanceCycle = normalizeEnumNumber(item.performanceCycle, PERFORMANCE_CYCLE.MONTHLY)
  const evaluationType = normalizeEnumNumber(item.evaluationType, EVALUATION_TYPE.SCORE)
  if (performanceCycle === PERFORMANCE_CYCLE.QUARTERLY) {
    return {
      performanceCycle,
      evaluationType,
      year: parseOptionalNumber(item.year),
      month: null,
      quarter: parseOptionalNumber(item.quarter),
      resultCategory: null,
      selectedMonth: ''
    }
  }
  const year = normalizeEnumNumber(item.year, now.getFullYear())
  const month = normalizeEnumNumber(item.month, now.getMonth() + 1)
  return {
    performanceCycle,
    evaluationType,
    year,
    month,
    quarter: null,
    resultCategory: null,
    selectedMonth: `${year}-${month < 10 ? '0' + month : month}`
  }
}

/** 周期切换联动补丁（旧 onCycleChange :408-426；undefined 键不覆盖，见视图侧 applyPatch） */
export interface CycleSwitchPatch {
  performanceCycle: number
  evaluationType: number
  year: number | null
  month: number | null
  quarter: number | null
  resultCategory: string | null | undefined
  selectedMonth: string
}

/** 切换考核周期时的联动补丁：季度固定等级制，月度固定分数制（旧怪异行为原样保留） */
export function buildCycleSwitchPatch(cycle: number, now = new Date()): CycleSwitchPatch {
  if (cycle === PERFORMANCE_CYCLE.QUARTERLY) {
    return {
      performanceCycle: PERFORMANCE_CYCLE.QUARTERLY,
      evaluationType: EVALUATION_TYPE.GRADE,
      year: now.getFullYear(),
      month: null,
      quarter: getCurrentQuarter(now),
      // 旧页季度分支不清 resultCategory（undefined = 不覆盖）
      resultCategory: undefined,
      selectedMonth: ''
    }
  }
  const monthValue = getCurrentMonthValue(now)
  const parts = monthValue.split('-')
  return {
    performanceCycle: PERFORMANCE_CYCLE.MONTHLY,
    evaluationType: EVALUATION_TYPE.SCORE,
    year: parseInt(parts[0], 10),
    month: parseInt(parts[1], 10),
    quarter: null,
    resultCategory: null,
    selectedMonth: monthValue
  }
}

/** 排序状态（服务端排序参数，字段名与旧一致） */
export interface SortState {
  sortBy: string | null
  sortOrder: string | null
}

/**
 * el-table @sort-change → 服务端排序参数（旧 onHeadClicked :386-405 的 sortable 分支）。
 * ascending → 'asc'、descending → 'desc'、null（第三态取消）→ 双清空。
 */
export function mapSortChange(
  _prevSortBy: string | null,
  prop: string | null,
  order: string | null
): SortState {
  if (order === 'ascending') return { sortBy: prop, sortOrder: 'asc' }
  if (order === 'descending') return { sortBy: prop, sortOrder: 'desc' }
  return { sortBy: null, sortOrder: null }
}

/**
 * 点击非排序列头：已有服务端排序时清空并触发重查，否则不动（旧 :397-400 else 分支）。
 * 返回 null 表示无需重查。
 */
export function clearServerSort(prevSortBy: string | null): SortState | null {
  if (!prevSortBy) return null
  return { sortBy: null, sortOrder: null }
}

/** LI-046（旧 :540-543）：等级字段 int 与 radio 字符串 value 不匹配不回填，统一转字符串 */
export function normalizeGradeFieldValue(parsedData: EvaluationFormDataMap): void {
  const grade = parsedData.performance_evaluation_grade
  if (grade !== undefined && grade !== null && grade !== '') {
    parsedData.performance_evaluation_grade = String(grade)
  }
}

/** 考核周期文案（旧 cycleText :437-439） */
export function cycleText(val: unknown): string {
  return PERFORMANCE_CYCLE_TEXT[val as number] || '-'
}

/** 内容结构文案（旧 contentTypeText :440-442） */
export function contentTypeText(val: unknown): string {
  return CONTENT_TYPE_TEXT[val as number] || '-'
}

/** 评价方式文案（旧 evaluationTypeText :443-445） */
export function evaluationTypeText(val: unknown): string {
  return EVALUATION_TYPE_TEXT[val as number] || '-'
}
