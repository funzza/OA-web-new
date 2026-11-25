/**
 * 出差申请纯函数：日期解析合成、默认标题、同行人员拼接与提交/起止时间校验
 */

import { formatDateStr, formatDateToHHmm, isLegacyEmpty } from './useAttendanceFlowShared'
import type { WorkTravelFormData } from '../types'

/** 归一化日期解析：兼容毫秒时间戳 / Date / 'yyyy-MM-dd' / ISO 字符串 */
export function parseTravelDate(value: unknown): Date | null {
  if (value == null || value === '') return null
  if (value instanceof Date) return new Date(value)
  if (typeof value === 'number') return new Date(value)
  const dt = new Date(String(value).replace(/-/g, '/').replace(/T|Z/g, ' ').trim())
  return isNaN(dt.getTime()) ? null : dt
}

/** 日期显示格式化：withTime=false → yyyy-MM-dd；true → yyyy-MM-dd hh:mm */
export function formatTravelDate(value: unknown, withTime = false): string {
  const dt = parseTravelDate(value)
  if (!dt) return ''
  const date = formatDateStr(dt)
  return withTime ? `${date} ${formatDateToHHmm(dt)}` : date
}

/** 日期 + 时刻合成为毫秒时间戳 */
export function combineTravelDateAndHour(
  dateValue: string | number | null | undefined,
  hourValue: string | null | undefined
): number | null {
  const dt = parseTravelDate(dateValue)
  if (!dt) return null
  if (hourValue) {
    const [hours = 0, minutes = 0] = String(hourValue).split(':').map(Number)
    dt.setHours(hours, minutes, 0, 0)
  }
  return dt.getTime()
}

/**
 * 默认流程标题生成（保留各 staffName 末尾分号契约）：
 * 有同行人员：applyManName_tripReason_出差申请_同行人员:xxx;_天数：totalDays
 * 否则：applyManName_tripReason_出差申请_天数：totalDays
 */
export function buildTravelWfTitle(params: {
  applyManName?: string
  tripReason?: string
  togetherNames?: string[]
  totalDays?: string | number | null
}): string {
  const man = params.applyManName || ''
  const reason = params.tripReason || ''
  const days = params.totalDays == null ? '' : String(params.totalDays)
  const names = params.togetherNames || []
  if (names.length > 0) {
    const together = names.map((name) => `${name};`).join('')
    return `${man}_${reason}_出差申请_同行人员:${together}_天数：${days}`
  }
  return `${man}_${reason}_出差申请_天数：${days}`
}

/** 同行人员 staffId 串（含末尾分号契约） */
export function buildTogetherIdString(togethers: Array<{ staffId?: number | string }>): string {
  return togethers.map((item) => `${item.staffId};`).join('')
}

type ValidateResult = { valid: boolean; message?: string }

type TravelValidateInput = Partial<
  Pick<WorkTravelFormData, 'dest' | 'vehicle' | 'beginDate' | 'endDate' | 'tripReason'>
>

/** 提交表单校验：按契约顺序校验 dest → vehicle → beginDate → endDate → tripReason */
export function validateTravelForm(form: TravelValidateInput): ValidateResult {
  if (isLegacyEmpty(form.dest)) return { valid: false, message: '目的地不能为空' }
  if (isLegacyEmpty(form.vehicle)) return { valid: false, message: '请选择交通工具' }
  if (isLegacyEmpty(form.beginDate)) return { valid: false, message: '请选择出差开始日期' }
  if (isLegacyEmpty(form.endDate)) return { valid: false, message: '请选择出差结束日期' }
  if (isLegacyEmpty(form.tripReason)) return { valid: false, message: '出差理由不能为空' }
  return { valid: true }
}

/** 结束日期联动校验 */
export function validateTravelEndDateChange(
  beginDate: string | null | undefined,
  beginHour: string | null | undefined,
  endDate: string | null | undefined
): string | null {
  if (!endDate) return null
  if (!beginDate || !beginHour) return '请先选择出差开始时间'
  const b = parseTravelDate(beginDate)
  const e = parseTravelDate(endDate)
  if (b && e && b.getTime() > e.getTime()) return '出差结束日期需晚于出差开始日期'
  return null
}

/** 结束时刻联动校验 */
export function validateTravelEndHourChange(
  beginDate: string | null | undefined,
  beginHour: string | null | undefined,
  endDate: string | null | undefined,
  endHour: string | null | undefined
): string | null {
  if (!endHour) return null
  if (!beginDate || !beginHour) return '请先选择出差开始时间'
  if (!endDate) return '请先选择出差结束日期'
  const b = parseTravelDate(beginDate)
  const e = parseTravelDate(endDate)
  if (b && e && b.getTime() === e.getTime() && String(endHour) < String(beginHour)) {
    return '结束时间不能小于开始时间'
  }
  return null
}
