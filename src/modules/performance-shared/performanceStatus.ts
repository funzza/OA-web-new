/**
 * 绩效考核状态定义（T-0035 移植）
 *
 * 移植自旧 `src/views/performance/shared/performanceStatus.js`（只读参照
 * 76d3468 基准，372 行，行为零改动）：统一各页面散落的状态判断，
 * 提供枚举和显示文案。
 */
import { EVALUATION_TYPE, PERFORMANCE_CYCLE } from './assessmentRule'

/** 考核周期：从 assessmentRule 导入并重新导出，保持向后兼容 */
export { PERFORMANCE_CYCLE }

/** 考核状态枚举（旧 :12-38，13 态） */
export const PERFORMANCE_STATUS = {
  // 全局/员工维度禁用
  DISABLED_GLOBAL: 'DISABLED_GLOBAL', // 全局考核未启用
  DISABLED_STAFF: 'DISABLED_STAFF', // 该员工考核被禁用
  DISABLED_OUT_OF_CYCLE: 'DISABLED_OUT_OF_CYCLE', // 不在考核周期内

  // 配置缺失
  NOT_CONFIGURED_FORM: 'NOT_CONFIGURED_FORM', // 未配置考核表

  // 时间相关
  NOT_STARTED: 'NOT_STARTED', // 考核尚未开始
  EXPIRED: 'EXPIRED', // 已过截止时间

  // 员工填报状态
  DRAFT: 'DRAFT', // 草稿
  SUBMITTED: 'SUBMITTED', // 已提交（不可再编辑）

  // 领导评分状态
  WAITING_SCORE: 'WAITING_SCORE', // 待评分
  SCORED: 'SCORED', // 已评分

  // 驳回
  REJECTED: 'REJECTED', // 已驳回

  // 报送
  SUBMITTED_PERIOD: 'SUBMITTED_PERIOD' // 已报送本期
} as const

export type PerformanceStatus = (typeof PERFORMANCE_STATUS)[keyof typeof PERFORMANCE_STATUS]

/** 模板类型（旧 :41-45） */
export const TEMPLATE_TYPE = {
  OWNED_MANAGEMENT: 2, // 自营项目管理层员工（分数制）
  OWNED_GRASSROOTS: 3, // 自营项目基层员工/监理工程师（等级制）
  NON_OWNED: 4 // 总部员工（分数制）
} as const

/** 员工表单状态（旧 :48-51） */
export const EMPLOYEE_FORM_STATE = {
  DRAFT: 0, // 草稿
  SUBMITTED: 1 // 已提交
} as const

/** 部门评分等级（旧 :54-59） */
export const DEPARTMENT_LEVEL = {
  EXCELLENT: 0, // 优秀
  GOOD: 1, // 良好
  QUALIFIED: 2, // 合格
  NEEDS_IMPROVEMENT: 3 // 需改进
} as const

/** 部门评分等级选项（用于下拉选择，旧 :62-67） */
export const DEPARTMENT_LEVEL_OPTIONS = [
  { value: 0, text: '优秀', coefficient: '1.2' },
  { value: 1, text: '良好', coefficient: '1' },
  { value: 2, text: '合格', coefficient: '0.9' },
  { value: 3, text: '需改进', coefficient: '0.8' }
]

/** 等级选项（GRADE_OPTIONS 项形状） */
export interface GradeOptionItem {
  value: number
  text: string
  coefficient?: string
  name?: string
  commentRequired?: boolean
  scaleCode?: string
  scaleName?: string
}

/**
 * 等级制评级（基层员工/监理工程师模板使用）（旧 :73-80）。
 * commentRequired 基于 BIZ-04 确认的免填规则：两个体系均 value=2 免填；
 * 后端 gradeScale/options 接口就绪后 commentRequired 从后端动态获取。
 */
export const GRADE_OPTIONS: GradeOptionItem[] = [
  { value: 1, text: 'A', commentRequired: true },
  { value: 2, text: 'B', commentRequired: false },
  { value: 3, text: 'C', commentRequired: true },
  { value: 4, text: 'D', commentRequired: true },
  { value: 5, text: 'E', commentRequired: true },
  { value: 6, text: 'F', commentRequired: true }
]

export const DEFAULT_GRADE_SCALE_CODE = 'DEFAULT_GRADE'

/** 等级方案编码 → 展示文案（旧 :86-89，仅用于渲染，不是员工识别规则） */
export const GRADE_SCALE_CODE_TEXT: Record<string, string> = {
  DEFAULT_GRADE: '默认等级方案',
  COLLECTION_GROUP_GRADE: '催收等级方案'
}

/**
 * 将等级方案编码解析为展示名称（旧 :98-105）。
 * 优先从后端选项列表查找 scaleCode → scaleName，fallback 到 GRADE_SCALE_CODE_TEXT。
 */
export function resolveGradeScaleName(code: unknown, optionsList?: unknown): string {
  if (!code) return '-'
  if (optionsList && Array.isArray(optionsList)) {
    const found = (optionsList as GradeOptionItem[]).find((opt) => opt.scaleCode === code)
    if (found && found.scaleName) return found.scaleName
  }
  return GRADE_SCALE_CODE_TEXT[code as string] || '等级方案(' + code + ')'
}

/** 后端等级选项归一化（旧 :107-118），空时回退 GRADE_OPTIONS（保留 BIZ-04 免填值）。 */
export function normalizeGradeOptions(backendOptions: unknown): GradeOptionItem[] {
  if (!backendOptions || !Array.isArray(backendOptions) || backendOptions.length === 0) {
    return GRADE_OPTIONS.map((g) => ({
      value: g.value,
      text: g.text,
      coefficient: undefined,
      commentRequired: g.commentRequired !== undefined ? g.commentRequired : true
    }))
  }
  return (backendOptions as GradeOptionItem[]).map((opt) => ({
    value: opt.value,
    text: opt.name || opt.text || String(opt.value),
    coefficient: opt.coefficient,
    commentRequired: opt.commentRequired !== undefined ? opt.commentRequired : true
  }))
}

/** resolveGradeDisplay 入参（旧 :120-137） */
export interface GradeDisplayInput {
  displayResult?: unknown
  gradeName?: unknown
  gradeValue?: unknown
  gradeOptions?: unknown
}

/** 等级展示解析：优先 displayResult > gradeName > gradeValue 查表（旧 :120-137）。 */
export function resolveGradeDisplay(input: GradeDisplayInput = {}): unknown {
  const { displayResult, gradeName, gradeValue, gradeOptions } = input
  if (displayResult !== null && displayResult !== undefined && displayResult !== '') {
    return displayResult
  }
  if (gradeName !== null && gradeName !== undefined && gradeName !== '') {
    return gradeName
  }
  if (gradeValue !== null && gradeValue !== undefined && gradeValue !== '') {
    if (gradeOptions && Array.isArray(gradeOptions)) {
      const found = (gradeOptions as GradeOptionItem[]).find(
        (g) => Number(g.value) === Number(gradeValue)
      )
      if (found) return found.text || found.name
    }
    const fallback = GRADE_OPTIONS.find((g) => Number(g.value) === Number(gradeValue))
    if (fallback) return fallback.text
    return gradeValue
  }
  return undefined
}

/**
 * HTML 转义，防止 v-html XSS 注入（旧 :145-153）。
 * 所有通过 v-html 渲染的动态值必须先经过此函数转义。
 */
export function escapeHtml(str: unknown): string {
  if (str == null) return '-'
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** 评价方式判定入参 */
export interface EvaluationTypeItemLike {
  evaluationType?: unknown
  templateType?: unknown
}

/** 评分/等级展示入参 */
export interface ScoreDisplayItemLike extends EvaluationTypeItemLike {
  displayResult?: unknown
  gradeName?: unknown
  gradeValue?: unknown
  totalScore?: unknown
  score?: unknown
  finalScore?: unknown
}

/**
 * 判断员工是否为等级制评价方式（旧 :162-168）。
 * 优先 evaluationType 字段，fallback templateType===3（自营项目基层员工等级制）。
 */
export function isGradeEvaluationType(item: EvaluationTypeItemLike): boolean {
  if (
    item.evaluationType !== null &&
    item.evaluationType !== undefined &&
    item.evaluationType !== ''
  ) {
    return Number(item.evaluationType) === EVALUATION_TYPE.GRADE
  }
  return Number(item.templateType) === TEMPLATE_TYPE.OWNED_GRASSROOTS
}

/**
 * 统一的评分/等级展示函数（旧 :178-189）。
 * 等级制: 优先 displayResult > gradeName > gradeValue(fallback totalScore) > GRADE_OPTIONS > '-'
 * 分数制: 直接展示 totalScore，无值时显示 '-'
 */
export function getScoreDisplay(item: ScoreDisplayItemLike, scoreField?: string): unknown {
  const fieldKey = scoreField || 'totalScore'
  const fieldVal = Reflect.get(item, fieldKey)
  if (isGradeEvaluationType(item)) {
    const display = resolveGradeDisplay({
      displayResult: item.displayResult,
      gradeName: item.gradeName,
      gradeValue: item.gradeValue != null && item.gradeValue !== '' ? item.gradeValue : fieldVal
    })
    return display != null && display !== '' ? display : '-'
  }
  return fieldVal != null && fieldVal !== '' ? fieldVal : '-'
}

/** 状态 → 显示文案映射（旧 :192-205） */
export const STATUS_DISPLAY_TEXT: Record<string, string> = {
  [PERFORMANCE_STATUS.DISABLED_GLOBAL]: '考核未启用',
  [PERFORMANCE_STATUS.DISABLED_STAFF]: '您的考核已被禁用',
  [PERFORMANCE_STATUS.DISABLED_OUT_OF_CYCLE]: '当前不在考核周期内',
  [PERFORMANCE_STATUS.NOT_CONFIGURED_FORM]: '未配置考核表，请联系管理员',
  [PERFORMANCE_STATUS.NOT_STARTED]: '考核尚未开始',
  [PERFORMANCE_STATUS.EXPIRED]: '已过截止时间',
  [PERFORMANCE_STATUS.DRAFT]: '草稿',
  [PERFORMANCE_STATUS.SUBMITTED]: '已提交',
  [PERFORMANCE_STATUS.WAITING_SCORE]: '待评分',
  [PERFORMANCE_STATUS.SCORED]: '已评分',
  [PERFORMANCE_STATUS.REJECTED]: '已驳回',
  [PERFORMANCE_STATUS.SUBMITTED_PERIOD]: '已报送'
}

/** 状态 → Element UI/Plus tag type 映射（旧 :208-221） */
export const STATUS_TAG_TYPE: Record<string, 'info' | 'warning' | 'danger' | 'success'> = {
  [PERFORMANCE_STATUS.DISABLED_GLOBAL]: 'info',
  [PERFORMANCE_STATUS.DISABLED_STAFF]: 'info',
  [PERFORMANCE_STATUS.DISABLED_OUT_OF_CYCLE]: 'info',
  [PERFORMANCE_STATUS.NOT_CONFIGURED_FORM]: 'warning',
  [PERFORMANCE_STATUS.NOT_STARTED]: 'info',
  [PERFORMANCE_STATUS.EXPIRED]: 'danger',
  [PERFORMANCE_STATUS.DRAFT]: 'warning',
  [PERFORMANCE_STATUS.SUBMITTED]: 'success',
  [PERFORMANCE_STATUS.WAITING_SCORE]: 'warning',
  [PERFORMANCE_STATUS.SCORED]: 'success',
  [PERFORMANCE_STATUS.REJECTED]: 'danger',
  [PERFORMANCE_STATUS.SUBMITTED_PERIOD]: 'success'
}

/** 下属考核状态判定入参 */
export interface SubordinateStatusItemLike {
  disableAssessment?: unknown
  formId?: unknown
  leaderFormFillInTime?: unknown
  employeeFormState?: unknown
}

/** 下属考核状态判定（旧 :229-246，从 Score.vue 提取，纯函数无组件 state 依赖）。 */
export function getSubordinateStatus(item: SubordinateStatusItemLike): PerformanceStatus {
  if (item.disableAssessment == 1) {
    return PERFORMANCE_STATUS.DISABLED_STAFF
  }
  if (item.formId == '' || item.formId == undefined || item.formId == null) {
    return PERFORMANCE_STATUS.NOT_CONFIGURED_FORM
  }
  if (item.leaderFormFillInTime != '' && item.leaderFormFillInTime != undefined) {
    return PERFORMANCE_STATUS.SCORED
  }
  if (item.employeeFormState == EMPLOYEE_FORM_STATE.SUBMITTED) {
    return PERFORMANCE_STATUS.WAITING_SCORE
  }
  if (item.employeeFormState == EMPLOYEE_FORM_STATE.DRAFT) {
    return PERFORMANCE_STATUS.DRAFT
  }
  return PERFORMANCE_STATUS.NOT_STARTED
}

/** 部门等级文案映射（旧 :253-259），空值兜底"部门未考核"。 */
export function getOrgPerformanceLevelText(level: unknown): string {
  if (level === '' || level === null || level === undefined) {
    return '部门未考核'
  }
  const option = DEPARTMENT_LEVEL_OPTIONS.find((option) => Number(level) === option.value)
  return option ? option.text : ''
}

/** isSubordinateNotAssessable 入参（旧 :274-303） */
export interface SubordinateAssessableInput {
  haveSubmitted?: boolean
  formId?: number | string | null
  disableAssessment?: number | boolean | null
  selfEvaluation?: unknown
  performanceCycle?: number
  enableSkipSelfEvaluationEmployee?: boolean
  enableSkipSelfEvaluationManager?: boolean
}

/**
 * 下属不可考核判定（旧 :274-303，从 Score.vue 提取，组件 state 显式传入）。
 * 返回 true=不可评分, false=可评分。
 */
export function isSubordinateNotAssessable(params: SubordinateAssessableInput): boolean {
  const { haveSubmitted, formId, disableAssessment, selfEvaluation, performanceCycle } = params
  const { enableSkipSelfEvaluationEmployee, enableSkipSelfEvaluationManager } = params
  if (haveSubmitted) {
    return true
  }
  if (formId == '' || formId == undefined || formId == null) {
    return true
  }
  if (disableAssessment == 1) {
    return true
  }
  if (performanceCycle == PERFORMANCE_CYCLE.MONTHLY && !enableSkipSelfEvaluationEmployee) {
    if (selfEvaluation == '' || selfEvaluation == undefined || selfEvaluation == null) {
      return true
    }
  }
  if (performanceCycle == PERFORMANCE_CYCLE.QUARTERLY && !enableSkipSelfEvaluationManager) {
    if (selfEvaluation == '' || selfEvaluation == undefined || selfEvaluation == null) {
      return true
    }
  }
  return false
}

/** 全局绩效扩展设置最小接口 */
export interface PerformanceSettingsExtendLike {
  enableManagerPerformance?: boolean | number | null
  enableEmployeePerformance?: boolean | number | null
}

/** 员工个人绩效设置最小接口 */
export interface PerformancePersonalSettingLike {
  performanceCycle?: number | null
  disableAssessment?: number | boolean | null
  ratingFormId?: number | string | null
}

/** 考核表单数据状态最小接口 */
export interface PerformanceFormDataLike {
  assessment_finish?: boolean | number | null
  refusal_note?: string | null
  employee_form_state?: number | null
  employee_form_fill_in_time?: string | null
  leader_form_fill_in_time?: string | null
}

/** determinePerformanceStatus 入参（旧 :314-372） */
export interface PerformanceStatusInput {
  settingsExtend?: PerformanceSettingsExtendLike | null
  personalSetting?: PerformancePersonalSettingLike | null
  formData?: PerformanceFormDataLike | null
  isEmployeeMode?: boolean
}

/**
 * 根据考核数据判断当前状态（旧 :314-372）。
 * 全局启用字段按周期区分：季度 enableManagerPerformance / 月度 enableEmployeePerformance。
 */
export function determinePerformanceStatus(params: PerformanceStatusInput): PerformanceStatus {
  const { settingsExtend, personalSetting, formData } = params
  const isEmployeeMode = params.isEmployeeMode === undefined ? true : params.isEmployeeMode

  // 全局未启用：根据考核周期判断启用字段
  if (settingsExtend) {
    const cycle = personalSetting && personalSetting.performanceCycle
    const enableKey =
      cycle === PERFORMANCE_CYCLE.QUARTERLY
        ? 'enableManagerPerformance'
        : 'enableEmployeePerformance'
    if (!settingsExtend[enableKey]) {
      return PERFORMANCE_STATUS.DISABLED_GLOBAL
    }
  }

  // 员工被禁用（disableAssessment == 1）
  if (personalSetting && personalSetting.disableAssessment === 1) {
    return PERFORMANCE_STATUS.DISABLED_STAFF
  }

  // 未配置表单（ratingFormId 为空）
  if (!personalSetting || !personalSetting.ratingFormId) {
    return PERFORMANCE_STATUS.NOT_CONFIGURED_FORM
  }

  // 已报送本期
  if (formData && formData.assessment_finish) {
    return PERFORMANCE_STATUS.SUBMITTED_PERIOD
  }

  if (isEmployeeMode) {
    // 被驳回（有驳回意见且员工尚未重新提交）
    if (
      formData &&
      formData.refusal_note &&
      formData.employee_form_state !== EMPLOYEE_FORM_STATE.SUBMITTED
    ) {
      return PERFORMANCE_STATUS.REJECTED
    }
    // 已提交
    if (formData && formData.employee_form_state === EMPLOYEE_FORM_STATE.SUBMITTED) {
      return PERFORMANCE_STATUS.SUBMITTED
    }
    // 草稿（已有填报时间但未提交）
    if (formData && formData.employee_form_fill_in_time) {
      return PERFORMANCE_STATUS.DRAFT
    }
  } else {
    // 领导模式：已评分 / 员工已提交等待评分
    if (formData && formData.leader_form_fill_in_time) {
      return PERFORMANCE_STATUS.SCORED
    }
    if (formData && formData.employee_form_state === EMPLOYEE_FORM_STATE.SUBMITTED) {
      return PERFORMANCE_STATUS.WAITING_SCORE
    }
  }

  return PERFORMANCE_STATUS.NOT_STARTED
}
