/**
 * 加班申请纯函数：表单模型、时长计算、起止时间联动校验、提交载荷与只读时间格式化
 */

import type { OvertimeSaveSubmitPayload } from '@/api/flow/hr-attendance'
import { pad2 } from '@/core/utils/dateFormat'
import { formatDateStr, isLegacyEmpty, toMs } from './useAttendanceFlowShared'

/** 加班申请表单数据模型 */
export type WorkOvertimeFormData = {
  wfTitle: string
  importance: string | number
  applyMan: string | number
  applyManName: string
  applyDate: string
  orgName: string
  /** 是否法定假日加班：是 '1' / 否 '0'，默认 '0' */
  isHoliday: string | number
  /** 是否法定假日加班只读展示名 */
  isHolidayName: string
  /** 加班开始时间：编辑态为 Date 对象，只读态为 yyyy-MM-dd hh:mm 字符串 */
  beginTime: string | number | Date
  /** 加班结束时间：编辑态为 Date 对象，只读态为 yyyy-MM-dd hh:mm 字符串 */
  endTime: string | number | Date
  workHours: string | number
  workReason: string
  wfInstId: string | number | null
  wfId: string | number | null
  nextStaffId: string | number | null
}

/** 表单校验结果 */
export interface OvertimeValidateResult {
  valid: boolean
  message?: string
}

/** 起止时间联动结果 */
export interface OvertimeTimeChangeResult {
  message?: string
  clearFields: Array<'beginTime' | 'endTime' | 'workHours'>
  workHours?: string
}

/** 统一转为 Date 对象（兼容毫秒时间戳、日期字符串与 Date） */
export function toOvertimeDateObject(value: string | number | Date): Date {
  if (value instanceof Date) return new Date(value.getTime())
  if (typeof value === 'number') return new Date(value)
  return new Date(value.replace(/-/g, '/'))
}

/** 默认流程标题：applyManName + '_' + workReason + '_加班申请' */
export function buildOvertimeDefaultWfTitle(applyManName: string, workReason: string): string {
  return `${applyManName}_${workReason}_加班申请`
}

/** 是否法定假日加班展示名派生（isHoliday == 1 → '是'，否则 '否'） */
export function deriveIsHolidayName(isHoliday: string | number | null | undefined): string {
  if (isLegacyEmpty(isHoliday)) return ''
  return String(isHoliday) === '1' ? '是' : '否'
}

/**
 * 加班时长自动计算：(endTime - beginTime) / 3600000 保留 2 位小数
 * D17.1 防错显：任一端为空或非法日期时直接返回 ''，杜绝界面出现 'NaN'
 */
export function calcOvertimeWorkHours(
  beginTime: string | number | Date | null | undefined,
  endTime: string | number | Date | null | undefined
): string {
  const from = toMs(beginTime)
  const to = toMs(endTime)
  if (from === null || to === null || !Number.isFinite(from) || !Number.isFinite(to)) {
    return ''
  }
  const hours = (to - from) / 3600000
  return Number.isFinite(hours) ? hours.toFixed(2) : ''
}

/**
 * 起止时间变化联动：
 * - 仅在对端时间已选时生效
 * - 开始大于结束 → 警告并清空开始时间与加班时长
 * - 结束小于开始 → 警告并清空结束时间与加班时长
 * - 加班时长仅新建态（无 wfInstId）自动重算，任一端为空/非法返回 '' 杜绝 'NaN'
 */
export function resolveOvertimeTimeChange(params: {
  changed: 'beginTime' | 'endTime'
  beginTime: string | number | Date | null | undefined
  endTime: string | number | Date | null | undefined
  hasWfInstId: boolean
}): OvertimeTimeChangeResult {
  const { changed, beginTime, endTime, hasWfInstId } = params
  if (changed === 'beginTime' && isLegacyEmpty(endTime)) return { clearFields: [] }
  if (changed === 'endTime' && isLegacyEmpty(beginTime)) return { clearFields: [] }

  const from = toMs(beginTime)
  const to = toMs(endTime)
  if (from === null || to === null) {
    return !hasWfInstId ? { clearFields: [], workHours: '' } : { clearFields: [] }
  }
  if (from > to) {
    return changed === 'beginTime'
      ? { message: '开始时间不能大于结束时间！', clearFields: ['beginTime', 'workHours'] }
      : { message: '结束时间不能小于开始时间！', clearFields: ['endTime', 'workHours'] }
  }
  if (!hasWfInstId) {
    return { clearFields: [], workHours: calcOvertimeWorkHours(beginTime, endTime) }
  }
  return { clearFields: [] }
}

/** 字段必填校验（按契约顺序：workHours → isHoliday → workReason → beginTime → endTime） */
export function validateOvertimeFormFields(form: WorkOvertimeFormData): OvertimeValidateResult {
  if (isLegacyEmpty(form.workHours)) return { valid: false, message: '请填写加班总小时数' }
  if (isLegacyEmpty(form.isHoliday)) return { valid: false, message: '请选择是否法定假日加班' }
  if (isLegacyEmpty(form.workReason)) return { valid: false, message: '加班事由不能为空' }
  if (isLegacyEmpty(form.beginTime)) return { valid: false, message: '请选择休假开始时间' }
  if (isLegacyEmpty(form.endTime)) return { valid: false, message: '请选择休假结束时间' }
  return { valid: true }
}

/** 保存/提交载荷（无附件；wfTitle 一律取自动生成的 defWfTitle） */
export function buildOvertimeSaveSubmitPayload(params: {
  form: WorkOvertimeFormData
  defaultWfTitle: string
  nextStaffId?: string | number | null
}): OvertimeSaveSubmitPayload {
  const { form, defaultWfTitle } = params
  return {
    overtime: {
      wfInstId: form.wfInstId ?? undefined,
      beginTime: toMs(form.beginTime),
      endTime: toMs(form.endTime),
      workHours: form.workHours,
      isHoliday: form.isHoliday,
      workReason: form.workReason || '',
      applyDate: toMs(form.applyDate),
      applyMan: form.applyMan
    },
    wfBaseMsg: {
      wfInstId: form.wfInstId ?? undefined,
      wfId: form.wfId ?? undefined,
      wfTitle: defaultWfTitle,
      importance: form.importance ?? '1',
      nextStaffId: params.nextStaffId ?? form.nextStaffId ?? null
    }
  }
}

/** 加班起止时间只读展示（兼容 Date / 毫秒时间戳 / 日期字符串；无法解析时回退原值） */
export function formatOvertimeTimeDisplay(
  value: string | number | Date | null | undefined
): string {
  const ms = toMs(value)
  if (ms === null || isNaN(ms)) return isLegacyEmpty(value) ? '—' : String(value)
  const date = new Date(ms)
  return `${formatDateStr(date)} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}
