/**
 * 员工考核配置详情页（EmployeeConfigDetail）纯函数（任务卡 T-0037「settings」分组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * src/views/performance/setting/EmployeeConfigDetail.vue：
 * - contentType 联动 onContentTypeChange :372-378 / normalizeState :347-359
 * - isScoreTableRule :265-267、hasRuleChanges :226-231
 * - isCycleDisabled :233-237、statusText :239-244、statusTagType :246-251
 * - 摘要 jobLevel 文案 :21
 */

import { reactive } from 'vue'
import {
  CONTENT_TYPE,
  CONTENT_TYPE_TEXT,
  CARRY_FORWARD,
  CARRY_FORWARD_TEXT,
  DEFAULT_GRADE_SCALE_CODE,
  EVALUATION_TYPE,
  EVALUATION_TYPE_TEXT
} from '@/modules/performance-shared'

export const CONTENT_TYPE_OPTIONS = [
  { value: CONTENT_TYPE.SCORE_TABLE, label: CONTENT_TYPE_TEXT[CONTENT_TYPE.SCORE_TABLE] },
  { value: CONTENT_TYPE.WORK_PLAN, label: CONTENT_TYPE_TEXT[CONTENT_TYPE.WORK_PLAN] }
]
export const EVALUATION_TYPE_OPTIONS = [
  { value: EVALUATION_TYPE.SCORE, label: EVALUATION_TYPE_TEXT[EVALUATION_TYPE.SCORE] },
  { value: EVALUATION_TYPE.GRADE, label: EVALUATION_TYPE_TEXT[EVALUATION_TYPE.GRADE] }
]
export const CARRY_FORWARD_OPTIONS = [
  { value: CARRY_FORWARD.DISABLED, label: CARRY_FORWARD_TEXT[CARRY_FORWARD.DISABLED] },
  { value: CARRY_FORWARD.ENABLED, label: CARRY_FORWARD_TEXT[CARRY_FORWARD.ENABLED] }
]

/** 考核规则表单字段（旧 :187-192 ruleForm，gradeScaleCode 不纳入可保存字段） */
export interface AssessmentRuleForm {
  staffId: number | string
  contentType: number | string
  evaluationType: number | string
  carryForwardEnabled: number | string
}

/** 详情页 staffInfo 形状（旧 :166-184 data 默认值逐项） */
export interface EmployeeConfigStaffInfo {
  staffId: string | number
  staffName: string
  orgName: string
  stationName: string
  jobLevel: number | string
  disableAssessment: number | string
  performanceCycle: number | string
  formId: string | number
  entId: string | number
  orgId: string | number
  contentType: number | string
  evaluationType: number | string
  carryForwardEnabled: number | string
  gradeScaleCode: string | null
  evaluatorStaff: string
  evaluatorStaffIdList: Array<number | string>
}

/** 详情页 staffInfo 默认纯对象工厂（旧 :167-184 默认值；每次返回新对象便于全量重置） */
export function createInitialStaffInfoDefaults(): EmployeeConfigStaffInfo {
  return {
    staffId: '',
    staffName: '',
    orgName: '',
    stationName: '',
    jobLevel: 0,
    disableAssessment: 0,
    performanceCycle: 0,
    formId: '',
    entId: '',
    orgId: '',
    contentType: 0,
    evaluationType: 0,
    carryForwardEnabled: 0,
    gradeScaleCode: DEFAULT_GRADE_SCALE_CODE,
    evaluatorStaff: '',
    evaluatorStaffIdList: []
  }
}

/** 详情页 staffInfo 工厂（旧 :167-184 默认值；gradeScaleCode 兜底默认等级方案） */
export function createStaffInfoState(): EmployeeConfigStaffInfo {
  return reactive<EmployeeConfigStaffInfo>(createInitialStaffInfoDefaults())
}

/** 考核规则表单默认值工厂（旧 :187-192 ruleForm） */
export function createInitialRuleFormDefaults(): AssessmentRuleForm {
  return {
    staffId: '',
    contentType: CONTENT_TYPE.SCORE_TABLE,
    evaluationType: EVALUATION_TYPE.SCORE,
    carryForwardEnabled: CARRY_FORWARD.DISABLED
  }
}

/** 从接口或缓存行组装考核规则表单字段（兼容 Jackson null -> '' 空串兜底） */
export function resolveRuleFormFields(
  staffId: number | string,
  source: {
    contentType?: number | string | null
    evaluationType?: number | string | null
    carryForwardEnabled?: number | string | null
  }
): AssessmentRuleForm {
  return {
    staffId,
    contentType:
      source.contentType != null && source.contentType !== ''
        ? source.contentType
        : CONTENT_TYPE.SCORE_TABLE,
    evaluationType:
      source.evaluationType != null && source.evaluationType !== ''
        ? source.evaluationType
        : EVALUATION_TYPE.SCORE,
    carryForwardEnabled:
      source.carryForwardEnabled != null && source.carryForwardEnabled !== ''
        ? source.carryForwardEnabled
        : CARRY_FORWARD.DISABLED
  }
}

/** 是否指标评分表内容结构（旧 :265-267） */
export function isScoreTableRule(contentType: number | string | null | undefined): boolean {
  return contentType === CONTENT_TYPE.SCORE_TABLE
}

/**
 * contentType 联动归一（旧 :372-378 与 :347-359 双路同语义）：
 * 指标评分表没有计划续入字段，也不支持等级制评价——强制 evaluationType=SCORE、
 * carryForwardEnabled=DISABLED；工作计划表保持原值。
 */
export function normalizeRuleState(
  rule: Pick<AssessmentRuleForm, 'contentType' | 'evaluationType' | 'carryForwardEnabled'>
): Pick<AssessmentRuleForm, 'contentType' | 'evaluationType' | 'carryForwardEnabled'> {
  if (rule.contentType === CONTENT_TYPE.SCORE_TABLE) {
    return {
      contentType: rule.contentType,
      evaluationType: EVALUATION_TYPE.SCORE,
      carryForwardEnabled: CARRY_FORWARD.DISABLED
    }
  }
  return {
    contentType: rule.contentType,
    evaluationType: rule.evaluationType,
    carryForwardEnabled: rule.carryForwardEnabled
  }
}

/** 规则表单是否有未保存修改（旧 :226-231，逐字段比对快照） */
export function hasRuleChanges(
  current: Pick<AssessmentRuleForm, 'contentType' | 'evaluationType' | 'carryForwardEnabled'>,
  snapshot: Partial<
    Pick<AssessmentRuleForm, 'contentType' | 'evaluationType' | 'carryForwardEnabled'>
  > | null
): boolean {
  if (!snapshot) return false
  return (
    current.contentType !== snapshot.contentType ||
    current.evaluationType !== snapshot.evaluationType ||
    current.carryForwardEnabled !== snapshot.carryForwardEnabled
  )
}

/**
 * 周期操作是否禁用（旧 :233-237）：该员工考核周期对应的全局开关未启用时，
 * 启用/停用考核、周期切换、编辑考核表、修改考核人一律禁用。
 */
export function isCycleDisabled(
  performanceCycle: number | string | null | undefined,
  enableEmployeePerformance: boolean,
  enableManagerPerformance: boolean
): boolean {
  if (performanceCycle == 0 && !enableEmployeePerformance) return true
  if (performanceCycle == 1 && !enableManagerPerformance) return true
  return false
}

/** 详情状态文案（旧 :239-244） */
export function configStatusText(
  staff: {
    disableAssessment?: number | string | null
    formId?: number | string | null
  },
  cycleDisabled: boolean
): string {
  if (staff.disableAssessment == 1) return '已停用'
  if (cycleDisabled) return '周期未启用'
  if (!staff.formId || staff.formId === '') return '未配置考核表'
  return '已启用'
}

/** 详情状态 el-tag 类型（旧 :246-251） */
export function configStatusTagType(
  staff: {
    disableAssessment?: number | string | null
    formId?: number | string | null
  },
  cycleDisabled: boolean
): 'info' | 'warning' | 'success' {
  if (staff.disableAssessment == 1) return 'info'
  if (cycleDisabled) return 'info'
  if (!staff.formId || staff.formId === '') return 'warning'
  return 'success'
}

/** 摘要栏职级文案（旧 :21：==1 管理层，否则基层） */
export function jobLevelBriefText(jobLevel: number | string | null | undefined): string {
  return jobLevel == 1 ? '管理层' : '基层'
}

/**
 * 周期切换确认与成功文案（旧 :453-459）：period 0→「月度考核」，否则「季度考核」。
 * 返回 { confirmSuffix, successSuffix }，调用方按旧格式拼接。
 */
export function cycleSwitchTexts(period: number | string): {
  confirmSuffix: string
  successSuffix: string
} {
  const message = period == 0 ? '月度考核' : '季度考核'
  return { confirmSuffix: message, successSuffix: message }
}
