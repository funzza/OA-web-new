/**
 * 新增日程的纯函数：校验与提交载荷组装
 * 对应旧前端：src/views/personal/show/ScheduleEdit.vue:84-162（校验规则与起止时间联动）
 *            src/views/personal/show/ScheduleEdit.vue:220-250（提交载荷）
 *            src/common/js/utils/validator.js:54（positive 正则）与 :84-86（is_positive）
 */

import type { SchedulePayload } from '@/api'

/** 与旧 validator.js:54 完全一致的正数正则（保留旧表达式的分组优先级） */
const POSITIVE_PATTERN = /^([1-9]\d*(\.\d*[1-9])?)|(0\.\d*[1-9])$/

/**
 * 日程类型校验：旧规则为 is_positive，即正数或 0。
 * 空值返回 false，由 required 规则给出提示。
 */
export function isPositiveValue(value: unknown): boolean {
  const text = String(value ?? '')
  if (text === '') return false
  return POSITIVE_PATTERN.test(text) || text === '0'
}

/**
 * 起止时间联动校验。旧代码在 watch 中分别提示：
 * 开始时间晚于结束时间 → "开始时间不能晚于结束时间"；
 * 结束时间早于开始时间 → "结束时间不能早于开始时间"。
 * 任一字段为空时不做比较（由 required 规则处理）。
 */
export function getTimeOrderError(
  field: 'startTime' | 'endTime',
  startTime: string,
  endTime: string
): string | null {
  if (!startTime || !endTime) return null
  const start = new Date(startTime).getTime()
  const end = new Date(endTime).getTime()
  if (field === 'startTime' && start > end) {
    return '开始时间不能晚于结束时间'
  }
  if (field === 'endTime' && end < start) {
    return '结束时间不能早于开始时间'
  }
  return null
}

export interface ScheduleFormInput {
  schTitle: string
  schRecord: string
  startTime: string
  endTime: string
  schType: string
}

export interface ScheduleOperator {
  userId?: number | string
  userName?: string
}

/**
 * 组装新增日程提交载荷。时间统一转为 13 位毫秒时间戳（旧 util.formatTimeStamp）。
 * 执行人取当前登录用户，与旧 ScheduleEdit.vue:180-181 的默认带入一致。
 */
export function buildSchedulePayload(
  input: ScheduleFormInput,
  operator: ScheduleOperator
): SchedulePayload {
  return {
    schTitle: input.schTitle,
    schRecord: input.schRecord,
    startTime: new Date(input.startTime).getTime(),
    endTime: new Date(input.endTime).getTime(),
    schType: input.schType,
    importance: 1,
    schToUser: operator.userId,
    schToUserName: operator.userName
  }
}
