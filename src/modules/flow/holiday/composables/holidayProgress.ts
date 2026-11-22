/**
 * 休假流程：填写进度判定、动态分态底部提示与展示层标题收敛纯函数
 * 说明：
 * - hasNonEmptyHolidayValue：防后端 Jackson null -> "" 陷阱（数字 0 视为有值，纯空格串视为空）
 * - resolveHolidayProgress：实时产出 FlowShell :section-status、分节待填数与分态 :save-hint
 * - formatDisplayHolidayWfTitle：仅用于展示层/占位符收敛新建空段 __，严禁改动提交载荷 wfTitle 拼接协议
 */

import type { FlowSectionItem, FlowSectionStatusMap, FlowState } from '@/flow/types'
import type { HolidayFormData } from '../types'

/** 请假申请表单分节定义 */
export const HOLIDAY_FLOW_SECTIONS: FlowSectionItem[] = [
  { id: 'section-base', number: '01', title: '流程基础信息', subtitle: '包含流程标题与紧急程度' },
  {
    id: 'section-holiday',
    number: '02',
    title: '休假基本信息',
    subtitle: '休假时间、类型与折算天数'
  },
  { id: 'section-attach', number: '03', title: '附件区域', subtitle: '相关证明材料上传与查看' }
]

/** 必须上传附件的请假类型（病假3、产假4、婚假6、冬休假7、丧假9、路程假13） */
export const HOLIDAY_ATTACH_REQUIRED_TYPES = new Set(['3', '4', '6', '7', '9', '13'])

/** 判定必填字段是否已填（数字 0 如外派人员 isExpatriate=0 视为有效值；"" / 纯空格 / null / undefined 视为空） */
export function hasNonEmptyHolidayValue(value: unknown): boolean {
  if (value === null || value === undefined) return false
  if (typeof value === 'number') return Number.isFinite(value)
  if (typeof value === 'string') return value.trim() !== ''
  return true
}

/** 判定当前请假类型是否要求必须提供附件 */
export function isHolidayAttachRequired(holidayType: HolidayFormData['holidayType']): boolean {
  if (!hasNonEmptyHolidayValue(holidayType)) return false
  return HOLIDAY_ATTACH_REQUIRED_TYPES.has(String(holidayType).trim())
}

/**
 * 展示层默认标题收敛（仅用于 placeholder 与只读兜底展示，不改动提交载荷 buildDefaultHolidayWfTitle）
 * 过滤掉暂未填写的空字段段，消除新建态连续下划线（___）与孤立“天”字
 */
export function formatDisplayHolidayWfTitle(params: {
  applyManName?: string
  tripReason?: string
  holidayTypeName?: string
  totalDays?: string | number
}): string {
  const segments: string[] = []
  if (hasNonEmptyHolidayValue(params.applyManName)) {
    segments.push(String(params.applyManName).trim())
  }
  if (hasNonEmptyHolidayValue(params.tripReason)) {
    segments.push(String(params.tripReason).trim())
  }
  if (hasNonEmptyHolidayValue(params.holidayTypeName)) {
    segments.push(String(params.holidayTypeName).trim())
  }
  if (hasNonEmptyHolidayValue(params.totalDays)) {
    segments.push(`${String(params.totalDays).trim()}天`)
  }
  segments.push('请假申请')
  return segments.join('_')
}

/** 分态动态底部提示文案（编辑态缺失必填项 / 审批办理态 / 已归档态 / 只读查阅态） */
export function resolveHolidaySaveHint(
  state: Pick<FlowState, 'isFormEdit' | 'isOprate' | 'isH'>,
  missingLabels: ReadonlyArray<string>
): string {
  if (!state.isFormEdit) {
    if (state.isOprate && !state.isH) {
      return '当前为审批办理态，可填写处理意见后办理或回退。'
    }
    if (state.isH) {
      return '当前为已归档只读查阅态，仅支持流转查阅与打印。'
    }
    return '当前为只读查阅态，仅支持流转查阅与打印。'
  }
  if (missingLabels.length === 0) {
    return '必填信息已完整，可保存或提交申请。'
  }
  return `还差 ${missingLabels.length} 项必填：${missingLabels.join('、')}`
}

export interface HolidayProgressSnapshot {
  holidayMissingLabels: string[]
  holidayPendingCount: number
  attachRequired: boolean
  attachMissing: boolean
  attachSectionStatusText?: string
  sectionStatus: FlowSectionStatusMap
  saveHint: string
}

/** 实时计算休假表单各分节填写状态与底部动态提示 */
export function resolveHolidayProgress(params: {
  form: HolidayFormData
  attachCount: number
  state: Pick<FlowState, 'isFormEdit' | 'isOprate' | 'isH'>
}): HolidayProgressSnapshot {
  const { form, attachCount, state } = params
  const holidayMissingLabels: string[] = []

  const hasType = hasNonEmptyHolidayValue(form.holidayType)
  const hasBegin =
    hasNonEmptyHolidayValue(form.beginDate) && hasNonEmptyHolidayValue(form.beginHour)
  const hasEnd = hasNonEmptyHolidayValue(form.endDate) && hasNonEmptyHolidayValue(form.endHour)
  const hasExpatriate = !state.isFormEdit || hasNonEmptyHolidayValue(form.isExpatriate)
  const hasReason = hasNonEmptyHolidayValue(form.tripReason)

  if (!hasType) holidayMissingLabels.push('请假类型')
  if (!hasBegin) holidayMissingLabels.push('请假开始时间')
  if (!hasEnd) holidayMissingLabels.push('请假结束时间')
  if (!hasExpatriate) holidayMissingLabels.push('岗位类别')

  if (hasBegin && hasEnd && hasExpatriate) {
    const daysNum = hasNonEmptyHolidayValue(form.totalDays) ? Number(form.totalDays) : NaN
    if (!(daysNum > 0)) {
      holidayMissingLabels.push('请假天数')
    }
  }

  if (!hasReason) holidayMissingLabels.push('请假事由')

  const attachRequired = isHolidayAttachRequired(form.holidayType)
  const attachMissing = attachRequired && attachCount <= 0

  const allMissingLabels = attachMissing
    ? [...holidayMissingLabels, '证明附件']
    : holidayMissingLabels

  const sectionStatus: FlowSectionStatusMap = {
    'section-base': hasNonEmptyHolidayValue(form.importance) ? 'done' : 'todo',
    'section-holiday': holidayMissingLabels.length === 0 ? 'done' : 'todo',
    'section-attach': attachRequired ? (attachCount > 0 ? 'done' : 'todo') : 'optional'
  }

  const attachSectionStatusText = attachRequired
    ? attachCount > 0
      ? '已完成'
      : '待传附件'
    : undefined

  return {
    holidayMissingLabels,
    holidayPendingCount: holidayMissingLabels.length,
    attachRequired,
    attachMissing,
    attachSectionStatusText,
    sectionStatus,
    saveHint: resolveHolidaySaveHint(state, allMissingLabels)
  }
}
