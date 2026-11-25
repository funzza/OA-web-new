/**
 * 行政印章与证照类流程共享日期工具（任务卡 T-0049）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * 兼容时间戳数字、日期字符串与 Date 对象三种形态，展示层统一收敛至 @/core/utils/dateFormat；
 * 字符串按本仓库既有惯例（useHolidayForm）将 '-' 替换为 '/' 后解析，保证 'YYYY-MM-DD' 展示日期不变。
 */

import { formatDateYmd } from '@/core/utils/dateFormat'

/** 将时间戳 / 日期字符串 / Date 对象格式化为 'YYYY-MM-DD' 展示串（空值返回 ''，不可解析时原样回退） */
export function formatDateDisplay(value: unknown): string {
  if (value === null || value === undefined || value === '') return ''
  return formatDateYmd(value, String(value))
}

/**
 * 将 'YYYY-MM-DD' 日期串 / 毫秒时间戳（数字）/ Date 对象转为毫秒时间戳（空值返回 ''）
 * 数字形态按毫秒时间戳原样透传，兼容后端直接返回时间戳数字的详情回填场景
 */
export function formatToTimeStamp(value: unknown): number | '' {
  if (!value) return ''
  let ts: number
  if (value instanceof Date) {
    ts = value.getTime()
  } else if (typeof value === 'number') {
    ts = value
  } else {
    ts = new Date(String(value).replace(/-/g, '/')).getTime()
  }
  return isNaN(ts) ? '' : ts
}

/** 获取当天日期串 'YYYY-MM-DD' */
export function getTodayDateStr(): string {
  return formatDateYmd(new Date())
}
