/**
 * 休假流程业务类型定义
 * 对照旧前端：HolidayApply.vue:203-333
 */

/** 请假表单核心数据模型 */
export interface HolidayFormData {
  wfTitle?: string
  importance?: string | number
  applyMan?: string | number
  applyManName?: string
  applyDate?: string
  orgId?: string | number
  orgName?: string
  holidayType?: string | number
  holidayTypeName?: string
  beginDate?: string
  beginHour?: string
  endDate?: string
  endHour?: string
  isExpatriate?: number | ''
  totalDays?: string | number
  tripReason?: string
  wfInstId?: string | number | null
  wfId?: string | number | null
  nextStaffId?: string | number | null
  [key: string]: unknown
}

/** 5 类假期剩余天数 */
export interface VacationResidues {
  annual: number
  award: number
  work: number
  expatriate: number
  monthly: number
}

/** 请假类型字典选项 */
export interface HolidayTypeOption {
  keyValue: string
  valueName: string
  [key: string]: unknown
}

/** 请假类型过滤上下文 (LI-060) */
export interface HolidayFilterContext {
  orgType?: number | string | null
  haveAnnualVacation?: number | string | null
  residues?: Partial<VacationResidues>
}

/** 工时与天数折算入参 */
export interface HolidayCalcInput {
  holidayType?: string | number | null
  beginDate?: string | Date | null
  beginHour?: string | null
  endDate?: string | Date | null
  endHour?: string | null
  isExpatriate?: number | '' | null
  holidays?: string[]
  workDays?: string[]
}

/** 工时与天数折算输出 */
export interface HolidayCalcResult {
  totalDays: string | null
  exceedMaternityLimit: boolean
  message?: string
}

/** 表单校验结果 */
export interface FormValidationResult {
  valid: boolean
  message?: string
}
