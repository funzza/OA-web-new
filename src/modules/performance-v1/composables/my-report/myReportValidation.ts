/**
 * 我的绩效考核表——提交校验纯函数（T-0037 report 组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * `src/views/performance/myPerformanceManagement/Report.vue:1023-1107`
 * （validateFormData 等级制/分数制）、`:1224-1238`（意见必填与等级合法性）、
 * `:791-932`（checkFormData 工作计划/评分表分支），行为零改动。
 * toast / 弹窗开关副作用由调用方按返回值执行。
 */
import type { EvaluationFormDataMap } from '@/api/performance-v1'
import { LEGACY_PLAN_FIELDS, type GradeOptionItem } from '@/modules/performance-shared'

/** 校验失败结果：message 供 toast；closeConfirmDialog 对应旧 :1090 showModal=false */
export interface FormDataCheckResult {
  isValid: boolean
  message?: string
  closeConfirmDialog?: boolean
}

/** 打分校验结果：isValid 时 cleanedFormData 为数值化后的提交载荷 */
export interface MarkingValidationResult extends FormDataCheckResult {
  cleanedFormData: EvaluationFormDataMap
}

/**
 * 指定等级是否必填考评意见（旧 :1224-1229）：按 gradeOptions.commentRequired
 * 查表；未知等级默认必填（与旧安全兜底一致）。B(value=2) 免填。
 */
export function isCommentRequiredForGrade(
  gradeValue: number | string,
  gradeOptions: GradeOptionItem[]
): boolean {
  const option = gradeOptions.find((g) => Number(g.value) === Number(gradeValue))
  if (!option) return true
  return Boolean(option.commentRequired)
}

/** 等级值是否存在于当前等级方案选项（旧 :1236-1238） */
export function isValidGradeValue(
  gradeValue: number | string,
  gradeOptions: GradeOptionItem[]
): boolean {
  return gradeOptions.some((g) => Number(g.value) === Number(gradeValue))
}

/**
 * 等级制打分校验与清洗（旧 :1025-1049）：
 * 未选/NaN →「必须勾选考评等级!」；不在方案选项 →「所选等级不在当前等级方案
 * 选项中!」；需意见未填 →「请填写考评意见!」；通过时提交 Number(grade)
 * （LI-046 出栈，旧 :1046）与原样意见。
 */
export function validateGradeSubmission(
  formData: EvaluationFormDataMap,
  gradeOptions: GradeOptionItem[]
): MarkingValidationResult {
  const evaluationGrade = formData.performance_evaluation_grade
  const evaluationComments = formData.performance_evaluation_comments
  const gradeValue = Number(evaluationGrade)

  if (
    evaluationGrade === undefined ||
    evaluationGrade === null ||
    evaluationGrade === '' ||
    Number.isNaN(gradeValue)
  ) {
    return { isValid: false, cleanedFormData: {}, message: '必须勾选考评等级!' }
  }
  if (!isValidGradeValue(gradeValue, gradeOptions)) {
    return { isValid: false, cleanedFormData: {}, message: '所选等级不在当前等级方案选项中!' }
  }
  if (
    isCommentRequiredForGrade(gradeValue, gradeOptions) &&
    (evaluationComments == null || evaluationComments == '')
  ) {
    return { isValid: false, cleanedFormData: {}, message: '请填写考评意见!' }
  }

  return {
    isValid: true,
    cleanedFormData: {
      performance_evaluation_grade: Number(evaluationGrade),
      performance_evaluation_comments: evaluationComments
    }
  }
}

/**
 * 分数制打分校验与清洗（旧 :1051-1104）：
 * - leader_all_score_total < 90 或 ≥95 时须存在非空 explanation 键；
 * - 跳过 employee_ 前缀；explanation 键原值保留（不数值化）；
 * - 空值：leader_other_score 前缀补 Number(0)，其余「考核分数不得为空」
 *   并关确认弹窗（旧 :1090 showModal=false 副作用以 closeConfirmDialog 标记）；
 * - score_\d+ 字段校验数值与 -20~100；其余值数值化提交。
 */
export function validateScoreSubmission(formData: EvaluationFormDataMap): MarkingValidationResult {
  const cleanedFormData: EvaluationFormDataMap = {}
  const allScoreTotal = Number(formData.leader_all_score_total)

  if (allScoreTotal < 90 || allScoreTotal >= 95) {
    let haveNote = false
    for (const [key, value] of Object.entries(formData)) {
      if (key.includes('explanation') && value != undefined && value != '') {
        haveNote = true
        break
      }
    }
    if (!haveNote) {
      return {
        isValid: false,
        cleanedFormData: {},
        message: '低于90分或高于95分需填写评分说明!'
      }
    }
  }

  for (const [key, value] of Object.entries(formData)) {
    if (key.startsWith('employee_')) {
      continue
    }
    if (key.includes('explanation')) {
      cleanedFormData[key] = value
      continue
    }
    if (value === undefined || value === null || value === '') {
      if (key.startsWith('leader_other_score')) {
        cleanedFormData[key] = Number(0)
        continue
      }
      return {
        isValid: false,
        cleanedFormData: {},
        message: '考核分数不得为空',
        closeConfirmDialog: true
      }
    }
    if (
      key.match(/.*score_\d+$/) &&
      (Number.isNaN(Number(value)) || Number(value) < -20 || Number(value) > 100)
    ) {
      return { isValid: false, cleanedFormData: {}, message: '考核分数应为有效数字，请检查!' }
    }
    cleanedFormData[key] = Number(value)
  }

  return { isValid: true, cleanedFormData }
}

/** 工作计划三类行字段的最大已填序号（旧 :809-842） */
export interface WorkPlanIndexes {
  mainTasksIndex: number
  adhocMainTasksIndex: number
  mainTasksNextQtrIndex: number
}

/**
 * 按前缀统计已填行序号上限（旧 :817-842）：仅统计值非 undefined/null 的行
 * （严格比较，与旧一致），取最大数字后缀。
 */
export function computeWorkPlanIndexes(formData: EvaluationFormDataMap): WorkPlanIndexes {
  const fields = LEGACY_PLAN_FIELDS
  const indexes: WorkPlanIndexes = {
    mainTasksIndex: 0,
    adhocMainTasksIndex: 0,
    mainTasksNextQtrIndex: 0
  }
  Object.keys(formData).forEach((key) => {
    const match = key.match(/(\d+)$/)
    if (!match) return
    const prefix = key.slice(0, -match[0].length)
    const index = parseInt(match[1], 10)
    const value = formData[key]
    if (value === undefined || value === null) return
    if (prefix === fields.currentTask) {
      indexes.mainTasksIndex = index > indexes.mainTasksIndex ? index : indexes.mainTasksIndex
    } else if (prefix === fields.adhocTask) {
      indexes.adhocMainTasksIndex =
        index > indexes.adhocMainTasksIndex ? index : indexes.adhocMainTasksIndex
    } else if (prefix === fields.nextTask) {
      indexes.mainTasksNextQtrIndex =
        index > indexes.mainTasksNextQtrIndex ? index : indexes.mainTasksNextQtrIndex
    }
  })
  return indexes
}

/**
 * 工作计划表提交校验（旧 :806-904），返回首条违规文案：
 * 下季度计划为空 → 完成情况未勾 → 临时增项时间/情况未选 → 下季完成时间未选。
 */
export function checkWorkPlanFormData(formData: EvaluationFormDataMap): FormDataCheckResult {
  const fields = LEGACY_PLAN_FIELDS
  const indexes = computeWorkPlanIndexes(formData)

  if (indexes.mainTasksNextQtrIndex == 0) {
    return { isValid: false, message: '下季度计划完成工作不得为空，请检查！' }
  }
  for (let i = 1; i <= indexes.mainTasksIndex; i++) {
    if (formData[fields.currentStatus + i] == undefined) {
      return { isValid: false, message: '本季度计划工作完成情况必须勾选，请检查！' }
    }
  }
  for (let i = 1; i <= indexes.adhocMainTasksIndex; i++) {
    if (formData[fields.adhocDate + i] == undefined) {
      return { isValid: false, message: '临时增项工作完成时间必须选择，请检查！' }
    }
    if (formData[fields.adhocStatus + i] == undefined) {
      return { isValid: false, message: '临时增项工作完成情况必须勾选，请检查！' }
    }
  }
  for (let i = 1; i <= indexes.mainTasksNextQtrIndex; i++) {
    if (formData[fields.nextDate + i] == undefined) {
      return { isValid: false, message: '下季度工作计划完成时间必须选择，请检查！' }
    }
  }
  return { isValid: true }
}

/**
 * 指标评分表提交校验（旧 :906-931）：任意 employee 前缀字段为 null/'' 即
 * 「自评部分不得为空，请检查！」（旧失败分支 setTimeout 1500ms 后 resolve(false)
 * 的时延由调用方承接）。
 */
export function checkRegularFormData(formData: EvaluationFormDataMap): FormDataCheckResult {
  let hasEmptyField = false
  Object.keys(formData).forEach((key) => {
    if (key.startsWith('employee')) {
      if (formData[key] == null || formData[key] === '') {
        hasEmptyField = true
      }
    }
  })
  if (hasEmptyField) {
    return { isValid: false, message: '自评部分不得为空，请检查！' }
  }
  return { isValid: true }
}
