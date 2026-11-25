/**
 * 请假类型不可变过滤、默认标题与表单时序/余额校验纯函数
 * 落实决策：LI-060（不可变类型过滤）
 */

import type {
  FormValidationResult,
  HolidayFilterContext,
  HolidayFormData,
  HolidayTypeOption,
  VacationResidues
} from '../types'
import { normalizeHourValue, parseTimeString } from './holidayTimePure'

/** 请假类型不可变过滤（LI-060） */
export function filterHolidayTypes(
  rawList: HolidayTypeOption[],
  context: HolidayFilterContext
): HolidayTypeOption[] {
  const excludedKeys = new Set<string>()
  const orgType =
    context.orgType !== undefined && context.orgType !== null && context.orgType !== ''
      ? Number(context.orgType)
      : null

  if (orgType === 0 || orgType === 2) {
    excludedKeys.add('7') // 冬休假
    excludedKeys.add('12') // 月休假
    excludedKeys.add('13') // 路程假
  } else if (orgType === 1) {
    excludedKeys.add('12')
  } else if (orgType === 3) {
    excludedKeys.add('5') // 年假
  }

  const haveAnnual =
    context.haveAnnualVacation !== undefined &&
    context.haveAnnualVacation !== null &&
    context.haveAnnualVacation !== ''
      ? Number(context.haveAnnualVacation)
      : null
  const residues = context.residues

  if (haveAnnual !== null && haveAnnual !== 1) {
    excludedKeys.add('5')
  } else if (residues?.annual !== undefined && Number(residues.annual) <= 0) {
    excludedKeys.add('5')
  }

  if (residues?.award !== undefined && Number(residues.award) <= 0) excludedKeys.add('1')
  if (residues?.work !== undefined && Number(residues.work) <= 0) excludedKeys.add('10')
  if (residues?.expatriate !== undefined && Number(residues.expatriate) <= 0) excludedKeys.add('8')
  if (residues?.monthly !== undefined && Number(residues.monthly) <= 0) excludedKeys.add('12')

  return rawList.filter((item) => !excludedKeys.has(String(item.keyValue)))
}

/** 默认流程标题生成 */
export function buildDefaultHolidayWfTitle(params: {
  applyManName?: string
  tripReason?: string
  holidayTypeName?: string
  totalDays?: string | number
}): string {
  const man = params.applyManName || ''
  const reason = params.tripReason || ''
  const typeName = params.holidayTypeName || ''
  const days =
    params.totalDays !== undefined && params.totalDays !== null ? `${params.totalDays}天` : ''
  return `${man}_${reason}_${typeName}_${days}_请假申请`
}

/** 日期归一为当日 00:00:00 */
function toMidnight(d: string | Date): Date {
  const res = typeof d === 'string' ? new Date(d.replace(/-/g, '/')) : new Date(d)
  res.setHours(0, 0, 0, 0)
  return res
}

/** 开始日期防倒签校验 */
export function validateBeginDateChange(
  beginDate: string | Date | null | undefined,
  now = new Date()
): string | null {
  if (!beginDate) return null
  const bDate = toMidnight(beginDate)
  const today = toMidnight(now)
  if (bDate.getTime() < today.getTime()) {
    return '不允许后补请假流程，请确认请假开始时间！'
  }
  return null
}

/** 开始时刻防倒签校验 */
export function validateBeginHourChange(
  beginDate: string | Date | null | undefined,
  beginHour: string | null | undefined,
  now = new Date()
): string | null {
  if (!beginHour) return null
  if (!beginDate) return '请先选择休假开始日期！'

  const bDate = toMidnight(beginDate)
  const today = toMidnight(now)
  if (bDate.getTime() === today.getTime()) {
    const { hours, minutes } = parseTimeString(beginHour)
    const selected = new Date(now)
    selected.setHours(hours, minutes, 0, 0)
    if (selected.getTime() < now.getTime()) {
      return '不允许后补请假流程，请确认请假开始时间！'
    }
  }
  return null
}

/** 结束日期时序校验 */
export function validateEndDateChange(
  beginDate: string | Date | null | undefined,
  beginHour: string | null | undefined,
  endDate: string | Date | null | undefined
): string | null {
  if (!endDate) return null
  if (!beginDate || !beginHour) return '请先选择请假开始时间'
  const bDate = toMidnight(beginDate)
  const eDate = toMidnight(endDate)
  if (eDate.getTime() < bDate.getTime()) {
    return '请假结束日期需晚于请假开始日期'
  }
  return null
}

/** 结束时刻时序校验 */
export function validateEndHourChange(
  beginDate: string | Date | null | undefined,
  beginHour: string | null | undefined,
  endDate: string | Date | null | undefined,
  endHour: string | null | undefined
): string | null {
  if (!endHour) return null
  if (!beginDate || !beginHour) return '请先选择请假开始时间'
  if (!endDate) return '请先选择请假结束日期'

  const bDate = toMidnight(beginDate)
  const eDate = toMidnight(endDate)
  if (bDate.getTime() === eDate.getTime()) {
    const bClean = normalizeHourValue(beginHour)
    const eClean = normalizeHourValue(endHour)
    if (eClean < bClean) {
      return '结束时间不能小于开始时间'
    }
  }
  return null
}

const ATTACH_REQUIRED_TYPES = new Set(['3', '4', '6', '7', '9', '13'])

/** 完整表单 11 步校验（严格保持顺序与文案） */
export function validateHolidayForm(
  form: HolidayFormData,
  attachs: unknown[] = [],
  residues?: Partial<VacationResidues>
): FormValidationResult {
  const typeStr =
    form.holidayType !== undefined && form.holidayType !== null ? String(form.holidayType) : ''
  if (ATTACH_REQUIRED_TYPES.has(typeStr) && attachs.length === 0) {
    return { valid: false, message: '请提供附件！' }
  }
  if (!typeStr) return { valid: false, message: '请选择请假类型！' }
  if (!form.beginDate) return { valid: false, message: '请选择请假开始日期！' }
  if (!form.beginHour) return { valid: false, message: '请选择请假开始时间！' }
  if (!form.endDate) return { valid: false, message: '请选择请假结束日期！' }
  if (!form.endHour) return { valid: false, message: '请选择请假结束时间！' }
  if (form.isExpatriate === '' || form.isExpatriate === null || form.isExpatriate === undefined) {
    return { valid: false, message: '请选择岗位类别！' }
  }
  const daysNum = Number(form.totalDays)
  if (!form.totalDays || isNaN(daysNum) || daysNum <= 0) {
    return { valid: false, message: '请正确填写请假天数！' }
  }
  if (!form.tripReason || !form.tripReason.trim()) {
    return { valid: false, message: '请填写请假事由！' }
  }

  // 非产假跨月检查
  if (typeStr !== '4') {
    const bDate = toMidnight(form.beginDate)
    const eDate = toMidnight(form.endDate)
    if (bDate.getFullYear() !== eDate.getFullYear() || bDate.getMonth() !== eDate.getMonth()) {
      return {
        valid: false,
        message:
          '暂不支持跨月休假，请分批次申请(一条流程内，请假开始日期与结束日期在同一月)，谢谢！'
      }
    }
  }

  // 5 类假期余额超限检查
  const resLimitMap: Record<string, { key: keyof VacationResidues; name: string }> = {
    '1': { key: 'award', name: '评优奖励假' },
    '5': { key: 'annual', name: '年假' },
    '8': { key: 'expatriate', name: '外派调休假' },
    '10': { key: 'work', name: '加班调休假' },
    '12': { key: 'monthly', name: '月休假' }
  }

  const limitConfig = resLimitMap[typeStr]
  if (limitConfig && residues) {
    const maxDays = Number(residues[limitConfig.key] ?? 0)
    if (daysNum > maxDays) {
      return {
        valid: false,
        message: `${limitConfig.name}剩余可休天数为${maxDays}天，当前申请已超出，请重新选择！`
      }
    }
  }

  return { valid: true }
}
