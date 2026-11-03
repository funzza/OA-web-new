/**
 * 首页列表日期显示：与样板一致取 MM-DD（样板 styles.css:42 .information-item time）
 * 入参形如 "2026-02-23" 或 "2026-02-23 10:30:00"；无法识别时原样返回前 10 位，避免吞掉信息
 */
export function formatMonthDay(dateStr?: string | null): string {
  if (!dateStr) return ''
  const matched = /^\d{4}-(\d{2}-\d{2})/.exec(dateStr.trim())
  return matched ? matched[1] : dateStr.slice(0, 10)
}
