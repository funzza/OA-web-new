/**
 * 请假时刻字符串解析与格式化叶子纯函数（供 useHolidayCalc 与 holidayValidationPure 单向共用）
 */

/**
 * 剥离末尾“时”字，规范为 "HH:mm"
 */
export function normalizeHourValue(hour: string | null | undefined): string {
  if (!hour) return ''
  return hour.replace(/时$/, '').trim()
}

/**
 * 确保时刻带“时”字，如 "08:30时"
 */
export function formatHourDisplay(hour: string | null | undefined): string {
  if (!hour) return ''
  const clean = normalizeHourValue(hour)
  return clean ? `${clean}时` : ''
}

/**
 * 解析 "HH:mm" 为数值小时与分钟
 */
export function parseTimeString(timeString: string): { hours: number; minutes: number } {
  const clean = normalizeHourValue(timeString)
  const [hours = 0, minutes = 0] = clean.split(':').map(Number)
  return { hours, minutes }
}
