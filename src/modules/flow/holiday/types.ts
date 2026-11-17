/**
 * 休假流程业务类型定义
 * 对照旧前端：HolidayApply.vue:203-333
 */

/** 请假表单核心数据模型 */
export type HolidayFormData = {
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

/** 构造新建态默认请假表单数据 */
export function createDefaultHolidayForm(
  wfInstId: string | number | null = null,
  wfId: string | number | null = null
): HolidayFormData {
  return {
    wfTitle: '',
    importance: '0',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    orgId: '',
    orgName: '',
    holidayType: '',
    holidayTypeName: '',
    beginDate: '',
    beginHour: '',
    endDate: '',
    endHour: '',
    isExpatriate: '',
    totalDays: '',
    tripReason: '',
    wfInstId,
    wfId,
    nextStaffId: null
  }
}

/** 日期格式化为 YYYY-MM-DD */
export function formatHolidayDateStr(d: unknown): string {
  if (!d) return ''
  const dt = new Date(typeof d === 'string' ? d.replace(/-/g, '/') : (d as number | Date))
  if (isNaN(dt.getTime())) return String(d)
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
}

/** 构造请假保存/提交载荷 */
export function buildHolidaySaveSubmitPayload(params: {
  form: HolidayFormData
  defaultWfTitle: string
  attachs: import('@/api').UploadedFileItem[]
  nextStaffId?: number | string | null
  normalizeHourValue: (hour: string | null | undefined) => string
}) {
  const { form, defaultWfTitle, attachs, nextStaffId, normalizeHourValue } = params
  const toMs = (d?: string) => (d ? new Date(d.replace(/-/g, '/')).getTime() : null)
  return {
    wfBaseMsg: {
      wfInstId: form.wfInstId ?? undefined,
      wfId: form.wfId ?? undefined,
      wfTitle: form.wfTitle?.trim() || defaultWfTitle,
      importance: form.importance ?? '0',
      nextStaffId: nextStaffId ?? form.nextStaffId ?? null
    },
    holiday: {
      wfInstId: form.wfInstId ?? undefined,
      holidayType: form.holidayType ?? null,
      beginDate: toMs(form.beginDate),
      endDate: toMs(form.endDate),
      beginHour: normalizeHourValue(form.beginHour),
      endHour: normalizeHourValue(form.endHour),
      applyDate: toMs(form.applyDate),
      totalDays: form.totalDays ? Number(form.totalDays) : null,
      tripReason: form.tripReason || ''
    },
    attachs
  }
}
