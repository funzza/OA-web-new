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

/** 紧急程度权威选项（对照后端 WfBaseMsg.java:17：1 一般 2 重要 3 紧急；旧前端：正常/重要/紧急） */
export const HOLIDAY_IMPORTANCE_OPTIONS = [
  { label: '正常', value: '1' },
  { label: '重要', value: '2' },
  { label: '紧急', value: '3' }
] as const

/** 紧急程度合法枚举值 */
export type HolidayImportanceValue = (typeof HOLIDAY_IMPORTANCE_OPTIONS)[number]['value']

/** 紧急程度值归一化（兼容后端/历史单据数值型 1/2/3 与 Jackson null -> ""；空值或非法值回退 '1'） */
export function normalizeHolidayImportance(value: unknown): HolidayImportanceValue {
  if (value !== null && value !== undefined && value !== '') {
    const normalized = String(value).trim()
    if (normalized === '1' || normalized === '2' || normalized === '3') {
      return normalized
    }
  }
  return '1'
}

/** 构造新建态默认请假表单数据 */
export function createDefaultHolidayForm(
  wfInstId: string | number | null = null,
  wfId: string | number | null = null
): HolidayFormData {
  return {
    wfTitle: '',
    importance: '1',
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

/** 将后端详情响应回填到表单（兼容数值型 importance 1/2/3 与 Jackson null -> ""） */
export function applyHolidayDetailToForm(params: {
  form: HolidayFormData
  detail: import('@/api/flow/holiday').HolidayDetailResponse
  routeWfId?: string | null
  formatHourDisplay: (hour: string | null | undefined) => string
}): void {
  const { form, detail, routeWfId, formatHourDisplay } = params
  const h = detail.holiday || {}
  const wf = detail.wfBaseMsg || {}

  form.wfTitle = wf.wfTitle || ''
  form.importance = normalizeHolidayImportance(wf.importance)
  form.wfId = (wf.wfId as string) || routeWfId || null
  form.applyMan = h.applyMan ?? ''
  form.applyManName = h.applyManName || ''
  form.orgName = h.orgName || ''
  form.holidayType = h.holidayType != null && h.holidayType !== '' ? String(h.holidayType) : ''
  form.holidayTypeName = h.holidayTypeName || ''
  form.beginDate = formatHolidayDateStr(h.beginDate)
  form.beginHour = formatHourDisplay(h.beginHour)
  form.endDate = formatHolidayDateStr(h.endDate)
  form.endHour = formatHourDisplay(h.endHour)
  form.applyDate = formatHolidayDateStr(h.applyDate)
  form.totalDays = h.totalDays != null && h.totalDays !== '' ? String(h.totalDays) : ''
  form.tripReason = h.tripReason || ''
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
      importance: normalizeHolidayImportance(form.importance),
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
