/**
 * 考勤异常申诉纯函数：表单模型、时限校验、字段校验、载荷构建与只读展示派生
 */

import type { UploadedFileItem } from '@/api/file'
import type { AttenSaveSubmitPayload } from '@/api/flow/hr-attendance'
import {
  buildClockTypeOptions,
  formatDateStr,
  getSecondWorkDayOfApplyMonth,
  isLegacyEmpty,
  toMidnight,
  toMs
} from './useAttendanceFlowShared'

/** 考勤异常申诉表单数据模型 */
export type AttendanceUnusualFormData = {
  /** 流程标题输入绑定值；展示与提交一律使用自动生成的 defWfTitle */
  wfTitle: string
  importance: string | number
  applyMan: string | number
  applyManName: string
  applyDate: string
  orgName: string
  /** 未打卡日期：新建态为 ''，编辑态回填 Date 对象（日期选择器），只读态为 yyyy-MM-dd 串 */
  clockDate: string | number | Date
  clockType: string | number
  /**
   * 未打卡类别只读展示名
   * 后端 StmAttenAllegeServiceImpl:133 按 clockType 派生为“上班卡/下班卡”；
   * 前端按同一规则派生以保证编辑态切换后只读展示同步（载荷仍只发送 clockType 原值）
   */
  clockTypeName: string
  clockReason: string
  wfInstId: string | number | null
  wfId: string | number | null
  nextStaffId: string | number | null
}

/** 表单校验结果 */
export interface UnusualValidateResult {
  valid: boolean
  message?: string
}

/** 统一转为 Date 对象（兼容毫秒时间戳、日期字符串与 Date） */
export function toUnusualDateObject(value: string | number | Date): Date {
  if (value instanceof Date) return new Date(value.getTime())
  if (typeof value === 'number') return new Date(value)
  return new Date(value.replace(/-/g, '/'))
}

/** 归一为当地零点 */
function toLocalMidnight(value: string | number | Date | null | undefined): Date {
  return toMidnight(toUnusualDateObject((value ?? '') as string | number | Date))
}

/** 默认流程标题：applyManName + '_' + clockReason + '_考勤异常情况说明表' */
export function buildUnusualDefaultWfTitle(applyManName: string, clockReason: string): string {
  return `${applyManName}_${clockReason}_考勤异常情况说明表`
}

/**
 * 考勤异常申请时限校验（保持接口与文案契约，含 LI-CAND 原样提示语）：
 * - 截止日 = 申请日期所在月第 2 个工作日 23:59:59
 * - applyDate > 截止日 且 clockDate < 当月 1 日 → 已过考勤异常申请时限！
 * - applyDate < 截止日 且 clockDate < 上月 1 日 → 已过考勤异常申请时限！
 * - clockDate 为空 → 请选择未打卡时间！（LI-CAND 原样保留）
 */
export function checkUnusualApplyDeadline(params: {
  applyDate: string | number | Date | null | undefined
  clockDate: string | number | Date | null | undefined
  holidays?: string[]
  workDays?: string[]
}): UnusualValidateResult {
  const { applyDate, clockDate } = params
  if (isLegacyEmpty(clockDate)) {
    return { valid: false, message: '请选择未打卡时间！' }
  }
  const apply = toLocalMidnight(applyDate)
  const clock = toLocalMidnight(clockDate)
  const closingDate = getSecondWorkDayOfApplyMonth(
    apply,
    params.holidays ?? [],
    params.workDays ?? []
  )
  // 极端日历（当月凑不满 2 个工作日）下按不拦截兜底，防止抛错
  if (!closingDate) return { valid: true }
  const firstDayOfMonth = new Date(closingDate.getFullYear(), closingDate.getMonth(), 1)
  const firstDayOfPrevMonth = new Date(closingDate.getFullYear(), closingDate.getMonth() - 1, 1)
  if (apply.getTime() > closingDate.getTime() && clock.getTime() < firstDayOfMonth.getTime()) {
    return { valid: false, message: '已过考勤异常申请时限！' }
  }
  if (apply.getTime() < closingDate.getTime() && clock.getTime() < firstDayOfPrevMonth.getTime()) {
    return { valid: false, message: '已过考勤异常申请时限！' }
  }
  return { valid: true }
}

/** 字段必填校验（clockDate → clockType；clockReason 选填） */
export function validateUnusualFormFields(form: AttendanceUnusualFormData): UnusualValidateResult {
  if (isLegacyEmpty(form.clockDate)) return { valid: false, message: '未打卡日期不能为空' }
  if (isLegacyEmpty(form.clockType)) return { valid: false, message: '未打卡类别不能为空' }
  return { valid: true }
}

/** 保存/提交载荷（wfTitle 一律取自动生成的 defWfTitle） */
export function buildAttenSaveSubmitPayload(params: {
  form: AttendanceUnusualFormData
  attachs: UploadedFileItem[]
  defaultWfTitle: string
  nextStaffId?: string | number | null
}): AttenSaveSubmitPayload {
  const { form, attachs, defaultWfTitle } = params
  return {
    attenAllege: {
      wfInstId: form.wfInstId ?? undefined,
      clockDate: toMs(form.clockDate),
      clockType: form.clockType,
      clockReason: form.clockReason || '',
      applyDate: toMs(form.applyDate)
    },
    wfBaseMsg: {
      wfInstId: form.wfInstId ?? undefined,
      wfId: form.wfId ?? undefined,
      nextStaffId: params.nextStaffId ?? form.nextStaffId ?? null,
      wfTitle: defaultWfTitle,
      importance: form.importance ?? '1'
    },
    attachs
  }
}

/** 未打卡日期只读展示（Date/毫秒 → yyyy-MM-dd，字符串原样） */
export function formatClockDateDisplay(value: string | number | Date | null | undefined): string {
  if (isLegacyEmpty(value)) return '—'
  return value instanceof Date ? formatDateStr(value) : String(value)
}

/**
 * 未打卡类别展示名派生（上班卡 '1' / 下班卡 '2'）
 * 与后端详情派生规则一致（StmAttenAllegeServiceImpl:133）；仅用于只读展示，载荷仍发送 clockType 原值。
 */
export function deriveClockTypeName(
  clockType: string | number | null | undefined,
  options: Array<{ label: string; value: string }> = buildClockTypeOptions()
): string {
  if (isLegacyEmpty(clockType)) return ''
  const match = options.find((item) => item.value === String(clockType))
  return match ? match.label : ''
}
