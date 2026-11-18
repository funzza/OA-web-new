/**
 * 员工考核规则枚举（T-0035 移植）
 *
 * 移植自旧 `src/views/performance/shared/assessmentRule.js`（只读参照
 * 76d3468 基准，307 行，行为零改动）。
 * 将原 templateType 和 performanceCycle 隐含的业务属性拆为独立字段；
 * 枚举数值必须和后端文档一致。
 * 旧文件尾 :302-307 的 RESULT_FIELD_MAP 注释性死代码不移植（核对表六-6）。
 */

/** 内容结构：指标评分表 vs 工作计划表 */
export const CONTENT_TYPE = {
  SCORE_TABLE: 0, // 指标评分表
  WORK_PLAN: 1 // 工作计划表
} as const

/** 评价方式：分数制 vs 等级制 */
export const EVALUATION_TYPE = {
  SCORE: 0, // 分数制
  GRADE: 1 // 等级制
} as const

/** 考核周期：月度 vs 季度 */
export const PERFORMANCE_CYCLE = {
  MONTHLY: 0, // 月度
  QUARTERLY: 1 // 季度
} as const

/** 考核周期显示文案 */
export const PERFORMANCE_CYCLE_TEXT: Record<number, string> = {
  [PERFORMANCE_CYCLE.MONTHLY]: '月度',
  [PERFORMANCE_CYCLE.QUARTERLY]: '季度'
}

/** 员工分类（考核结果筛选项） */
export const RESULT_CATEGORY = {
  OWNED_MANAGEMENT: 'OWNED_MANAGEMENT', // 自营项目管理层员工
  OWNED_GRASSROOTS: 'OWNED_GRASSROOTS', // 自营项目基层员工
  HEADQUARTERS: 'HEADQUARTERS' // 总部员工
} as const

/** 员工分类显示文案 */
export const RESULT_CATEGORY_TEXT: Record<string, string> = {
  [RESULT_CATEGORY.OWNED_MANAGEMENT]: '自营项目管理层员工',
  [RESULT_CATEGORY.OWNED_GRASSROOTS]: '自营项目基层员工',
  [RESULT_CATEGORY.HEADQUARTERS]: '总部员工'
}

/** 上期计划续入：是否从上一期下期计划带入本期计划 */
export const CARRY_FORWARD = {
  DISABLED: 0, // 不续入
  ENABLED: 1 // 上期计划续入
} as const

/** 内容结构显示文案 */
export const CONTENT_TYPE_TEXT: Record<number, string> = {
  [CONTENT_TYPE.SCORE_TABLE]: '指标评分表',
  [CONTENT_TYPE.WORK_PLAN]: '工作计划表'
}

/** 评价方式显示文案 */
export const EVALUATION_TYPE_TEXT: Record<number, string> = {
  [EVALUATION_TYPE.SCORE]: '分数制',
  [EVALUATION_TYPE.GRADE]: '等级制'
}

/** 上期计划续入显示文案 */
export const CARRY_FORWARD_TEXT: Record<number, string> = {
  [CARRY_FORWARD.DISABLED]: '不续入',
  [CARRY_FORWARD.ENABLED]: '上期计划续入'
}

/** 考核规则入参（validateAssessmentRule） */
export interface AssessmentRuleInput {
  formId?: number | string | null
  contentType?: number
  evaluationType?: number
  carryForwardEnabled?: number
}

/** 规则展示行（getResultStateText/getResultTableColumns 的后端数据行口径） */
export interface AssessmentRecordLike {
  id?: number | string | null
  staffId?: number | string | null
  staffName?: string | null
  orgId?: number | string | null
  orgName?: string | null
  stationName?: string | null
  performanceCycle?: number | null
  contentType?: number | null
  evaluationType?: number | null
  resultCategory?: string | null
  resultCategoryName?: string | null
  voidReason?: string | null
  assessmentFinish?: boolean | null
  employeeFormState?: number | string | null
  leaderFormFillInTime?: string | null
  totalScore?: number | string | null
  gradeValue?: number | string | null
  gradeName?: string | null
  displayResult?: string | number | null
  displayCoefficient?: string | number | null
  kpiScore?: number | string | null
  cpiScore?: number | string | null
  otherScore?: number | string | null
  scoreLevel?: string | null
}

/**
 * 前端基础校验：考核规则保存前的校验（后端做最终校验）（旧 :74-85）
 */
export function validateAssessmentRule(params: AssessmentRuleInput): {
  valid: boolean
  message?: string
} {
  const { formId, contentType, evaluationType, carryForwardEnabled } = params
  if (!formId || formId === '' || formId === null) {
    return { valid: false, message: '请先配置考核表' }
  }
  if (contentType === CONTENT_TYPE.SCORE_TABLE && carryForwardEnabled === CARRY_FORWARD.ENABLED) {
    return { valid: false, message: '指标评分表不能开启上期计划续入' }
  }
  if (contentType === CONTENT_TYPE.SCORE_TABLE && evaluationType === EVALUATION_TYPE.GRADE) {
    return { valid: false, message: '指标评分表不能设置为等级制评价' }
  }
  return { valid: true }
}

/** 规则字段展示文案（formatRuleDisplay 返回形状） */
export interface RuleDisplayText {
  contentTypeText: string
  evaluationTypeText: string
  carryForwardText: string
}

/** 格式化规则字段为显示文案（旧 :92-98） */
export function formatRuleDisplay(rule: AssessmentRuleInput): RuleDisplayText {
  return {
    contentTypeText: CONTENT_TYPE_TEXT[rule.contentType as number] || '-',
    evaluationTypeText: EVALUATION_TYPE_TEXT[rule.evaluationType as number] || '-',
    carryForwardText: CARRY_FORWARD_TEXT[rule.carryForwardEnabled as number] || '-'
  }
}

/**
 * 工作计划字段前缀配置（本轮仍使用 legacy 字段名）。
 * 二期字段治理时，只需把字段配置切换为 current/next。
 */
export const LEGACY_PLAN_FIELDS = {
  currentTask: 'main_tasks_qtr_',
  currentDate: 'planned_completion_date_qtr_',
  currentStatus: 'completion_status_qtr_',
  currentDescription: 'description_qtr_',

  adhocTask: 'adhoc_main_tasks_',
  adhocDate: 'adhoc_planned_completion_date_',
  adhocStatus: 'adhoc_completion_status_',
  adhocDescription: 'adhoc_description_',

  nextTask: 'main_tasks_next_qtr_',
  nextDate: 'planned_completion_date_next_qtr_',
  nextDescription: 'description_next_qtr_'
} as const

/**
 * 根据后端返回的员工考核数据判断状态文案（旧 :124-158）。
 * 优先级：配置类原因 > 未完成 > 已报送 > 已评分 > 已提交 > 草稿 > 未完成(fallback)
 */
export function getResultStateText(item: AssessmentRecordLike): string {
  // 1. 配置类原因最优先：未配置考核表、已停用绩效考核、未配置考核人
  const configReasons = ['未配置考核表', '已停用绩效考核', '未配置考核人']
  if (item.voidReason && configReasons.indexOf(item.voidReason) !== -1) {
    return item.voidReason
  }

  // 2. 语义类未完成原因优先于残留结果字段，不显示"未开始"
  const unfinishedReasons = ['未完成', '未开始']
  if (item.voidReason && unfinishedReasons.indexOf(item.voidReason) !== -1) {
    return '未完成'
  }

  // 3. 已报送
  if (item.assessmentFinish) return '已报送'

  // 4. 已评分
  if (
    item.leaderFormFillInTime ||
    (item.totalScore !== null && item.totalScore !== undefined && item.totalScore !== '') ||
    (item.gradeValue !== null && item.gradeValue !== undefined && item.gradeValue !== '')
  ) {
    return '已评分'
  }

  // 5. 已提交
  if (item.employeeFormState === 1) return '已提交'

  // 6. 草稿
  if (item.employeeFormState === 0) return '草稿'

  // 7. voidReason='暂无评分'：填报状态优先，否则按结果页口径显示未完成
  if (item.voidReason === '暂无评分') {
    return '未完成'
  }

  // 8. 未完成（fallback）
  return '未完成'
}

/** 判断是否可以查看考核详情（旧 :166-170） */
export function canViewResultDetail(item: AssessmentRecordLike): boolean {
  return Boolean(
    item.assessmentFinish ||
    (item.employeeFormState !== null &&
      item.employeeFormState !== undefined &&
      item.employeeFormState !== '') ||
    item.leaderFormFillInTime
  )
}

// ===== 员工考核结果查询 - 表格列配置 =====

/** 结果查询表列形状 */
export interface ResultTableColumn {
  key: string
  label: string
  sortable?: boolean
}

// 基础列（所有模式共用）
const BASE_COLUMNS: ResultTableColumn[] = [
  { key: 'orgName', label: '部门', sortable: true },
  { key: 'stationName', label: '岗位' },
  { key: 'staffName', label: '姓名' },
  { key: 'performanceCycle', label: '考核周期' },
  { key: 'contentType', label: '内容结构' },
  { key: 'evaluationType', label: '评价方式' },
  { key: 'resultCategoryName', label: '季度结果分类' },
  { key: 'employeeFormState', label: '状态' },
  { key: 'detail', label: '考核详情' }
]

// 结果列。评价方式已由筛选项固定，因此统一展示评价结果和考核系数。
const RESULT_COLUMNS: ResultTableColumn[] = [
  { key: 'displayResult', label: '评价结果', sortable: true },
  { key: 'displayCoefficient', label: '考核系数', sortable: true }
]

// 指标评分表+分数制 明细列（KPI/CPI/其他/总分/等级）
const SCORE_DETAIL_COLUMNS: ResultTableColumn[] = [
  { key: 'kpiScore', label: 'KPI得分', sortable: true },
  { key: 'cpiScore', label: 'CPI得分', sortable: true },
  { key: 'otherScore', label: '其他得分', sortable: true },
  { key: 'totalScore', label: '总分', sortable: true },
  { key: 'scoreLevel', label: '考核等级', sortable: true }
]

// 工作计划表+分数制 结果列（只有总分和等级，无KPI/CPI拆分）
const WORK_PLAN_SCORE_COLUMNS: ResultTableColumn[] = [
  { key: 'totalScore', label: '总分', sortable: true },
  { key: 'scoreLevel', label: '考核等级', sortable: true }
]

// 等级制 结果列
const GRADE_RESULT_COLUMNS: ResultTableColumn[] = [
  { key: 'gradeName', label: '等级', sortable: true }
]

/** getResultTableColumns 入参 */
export interface ResultTableColumnsOptions {
  evaluationType?: number | null
  performanceCycle?: number | null
  contentType?: number | null
}

/**
 * 根据筛选的评价方式和内容类型返回对应的表格列配置（旧 :221-245）。
 * - 指标评分表+分数制：KPI/CPI/其他/总分/等级 + 考核系数
 * - 工作计划表+分数制：总分/等级 + 考核系数
 * - 等级制：等级 + 考核系数
 */
export function getResultTableColumns(options: ResultTableColumnsOptions): ResultTableColumn[] {
  const { evaluationType, performanceCycle, contentType } = options
  let baseCols =
    evaluationType !== null && evaluationType !== undefined
      ? BASE_COLUMNS.filter((c) => c.key !== 'evaluationType')
      : BASE_COLUMNS.slice()

  if (performanceCycle === PERFORMANCE_CYCLE.MONTHLY) {
    baseCols = baseCols.filter((c) => c.key !== 'resultCategoryName')
  }

  const coefficientCol: ResultTableColumn = {
    key: 'displayCoefficient',
    label: '考核系数',
    sortable: true
  }

  if (evaluationType === EVALUATION_TYPE.SCORE) {
    // contentType 未筛选时也展示完整分数明细列，工作计划表员工的 KPI/CPI 自然为空
    const scoreCols =
      contentType === CONTENT_TYPE.WORK_PLAN ? WORK_PLAN_SCORE_COLUMNS : SCORE_DETAIL_COLUMNS
    return [...baseCols, ...scoreCols, coefficientCol]
  }

  if (evaluationType === EVALUATION_TYPE.GRADE) {
    return [...baseCols, ...GRADE_RESULT_COLUMNS, coefficientCol]
  }

  return [...baseCols, ...RESULT_COLUMNS]
}

// ===== Summary 汇总表 - 列配置 =====

/** 汇总表列形状（AgGridVue columnDefs；T-0037 el-table 改造时消费该数据形状） */
export interface SummaryColumnDef {
  headerName: string
  field: string
  width: number
}

// 薪酬敏感字段列表（需权限控制）
const SALARY_COLUMNS: SummaryColumnDef[] = [
  { headerName: '绩效工资', field: 'performancePayStandard', width: 100 },
  { headerName: '实发绩效工资（元）', field: 'performancePayReal', width: 160 },
  { headerName: '绩效工资奖罚额度（元）', field: 'rewardAndPunish', width: 160 }
]

// 汇总表基础列（所有人可见）
const SUMMARY_BASE_COLUMNS: SummaryColumnDef[] = [
  { headerName: '序号', field: 'index', width: 80 },
  { headerName: '姓名', field: 'staffName', width: 80 },
  { headerName: '岗位', field: 'stationName', width: 100 }
]

// 分数制汇总列（KPI/CPI/其他/总分/系数）
const SUMMARY_SCORE_COLUMNS: SummaryColumnDef[] = [
  { headerName: 'KPI指标', field: 'kpiScore', width: 90 },
  { headerName: 'CPI指标', field: 'cpiScore', width: 90 },
  { headerName: '加减分项', field: 'otherScore', width: 90 },
  { headerName: '加权综合得分', field: 'totalScore', width: 100 },
  { headerName: '绩效系数', field: 'performanceCoefficient', width: 100 }
]

// 等级制汇总列（等级 + 系数）
const SUMMARY_GRADE_COLUMNS: SummaryColumnDef[] = [
  { headerName: '等级', field: 'gradeName', width: 90 },
  { headerName: '绩效系数', field: 'performanceCoefficient', width: 100 }
]

const SUMMARY_REMARK_COLUMN: SummaryColumnDef = { headerName: '备注', field: 'remark', width: 350 }

/** getSummaryColumnDefs 入参 */
export interface SummaryColumnDefsOptions {
  hasSalaryAuth?: boolean
  evaluationType?: number
}

/**
 * 根据权限和评价方式返回汇总表 AgGridVue columnDefs（旧 :287-300）。
 * - hasSalaryAuth 为 false 时剔除薪酬敏感列
 * - 等级制时展示等级列而非 KPI/CPI 分数列
 */
export function getSummaryColumnDefs(options: SummaryColumnDefsOptions = {}): SummaryColumnDef[] {
  const { hasSalaryAuth = false, evaluationType = EVALUATION_TYPE.SCORE } = options
  const scoreCols =
    evaluationType === EVALUATION_TYPE.GRADE ? SUMMARY_GRADE_COLUMNS : SUMMARY_SCORE_COLUMNS

  const salaryCols = hasSalaryAuth ? SALARY_COLUMNS : []

  return [...SUMMARY_BASE_COLUMNS, ...salaryCols, ...scoreCols, SUMMARY_REMARK_COLUMN]
}
