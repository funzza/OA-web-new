/**
 * 行政印章与证照类流程共享日期工具（任务卡 T-0049）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/common/js/utils/util.js:117-141（format：时间转 'yyyy-MM-dd' 展示串）
 * - src/common/js/utils/util.js:172-175（formatTimeStamp：日期串转毫秒时间戳）
 * 兼容旧页面同时传入时间戳数字、日期字符串与 Date 对象三种形态；
 * 字符串按本仓库既有惯例（useHolidayForm）将 '-' 替换为 '/' 后解析，
 * 保证 'YYYY-MM-DD' 展示日期不变（详见核对表「日期转换」条目）。
 */

/** 将时间戳 / 日期字符串 / Date 对象格式化为 'YYYY-MM-DD' 展示串（空值返回 ''） */
export function formatDateDisplay(value: unknown): string {
  if (value === null || value === undefined || value === '') return ''
  let date: Date
  if (value instanceof Date) {
    date = value
  } else if (typeof value === 'number') {
    date = new Date(value)
  } else {
    const normalized = String(value).replace(/-/g, '/').replace(/T|Z/g, ' ').trim()
    date = new Date(normalized)
  }
  if (isNaN(date.getTime())) return String(value)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * 将 'YYYY-MM-DD' 日期串 / 毫秒时间戳（数字）/ Date 对象转为毫秒时间戳（空值返回 ''）
 * 对齐旧 util.formatTimeStamp：假值返回空串，其余取 getTime()；
 * 数字形态按毫秒时间戳原样透传（旧 formatTimeStamp 对数字会走 new Date(String(n)) 失败，
 * 新实现兼容后端直接返回时间戳数字的详情回填场景）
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

/** 获取当天日期串 'YYYY-MM-DD'（对齐旧 util.getNowDate 的新建态默认值） */
export function getTodayDateStr(): string {
  return formatDateDisplay(new Date())
}
