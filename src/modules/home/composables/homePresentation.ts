/**
 * 首页工作台纯展示计算与动效工具
 * 依据：opus-design-system-spec.md §4.5、§4.6、§5.3
 * 约束：全部数值转换经 toSafeNumber 空串守卫；动效严格遵守 prefers-reduced-motion 兜底
 */

import { onBeforeUnmount, ref, toValue, watch } from 'vue'
import type { MaybeRefOrGetter, Ref } from 'vue'
import { formatLocalDate, toSafeNumber } from './usePortalHome'

const WEEKDAY_CHARS = ['日', '一', '二', '三', '四', '五', '六'] as const

export type TaskPriorityLevel = 'urgent' | 'high' | 'normal'
export type CategoryToneIndex = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8

export interface WaitDurationInfo {
  label: string
  isOverdue: boolean
}

export interface MonthDayParts {
  month: string
  day: string
}

export interface WeekDayCell {
  dateStr: string
  weekLabel: string
  dayNum: string
  isToday: boolean
  isSelected: boolean
}

/** 按当前时段生成工作台问候语 */
export function getTimeGreeting(date: Date = new Date()): string {
  const hour = date.getHours()
  if (hour < 6) return '凌晨好'
  if (hour < 11) return '早上好'
  if (hour < 13) return '中午好'
  if (hour < 18) return '下午好'
  return '晚上好'
}

/** 格式化横幅日期（配合 tabular-nums 等宽排印） */
export function formatHeroDate(date: Date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const week = WEEKDAY_CHARS[date.getDay()] ?? '日'
  return `${year} 年 ${month} 月 ${day} 日 · 星期${week}`
}

/** 拆解公告发布日期为日历块所需「月 / 日」 */
export function parseMonthDayParts(dateStr?: string | null): MonthDayParts {
  if (!dateStr) {
    return { month: '公文', day: '--' }
  }
  const matched = /^\d{4}[-/](\d{1,2})[-/](\d{1,2})/.exec(dateStr.trim())
  if (!matched) {
    return { month: '公文', day: '--' }
  }
  const monthNum = Number(matched[1])
  const dayNum = String(Number(matched[2])).padStart(2, '0')
  if (Number.isNaN(monthNum) || monthNum < 1 || monthNum > 12) {
    return { month: '公文', day: '--' }
  }
  return {
    month: `${monthNum}月`,
    day: dayNum
  }
}

/** 解析常见日期时间字符串为本地 Date，规避跨浏览器 YYYY-MM-DD HH:mm:ss 解析差异 */
function parseFlexibleDate(raw?: string | null): Date | null {
  if (!raw || typeof raw !== 'string') return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  const normalized = trimmed.replace(/-/g, '/')
  const parsed = new Date(normalized)
  if (!Number.isNaN(parsed.getTime())) return parsed
  const fallback = new Date(trimmed)
  return Number.isNaN(fallback.getTime()) ? null : fallback
}

/** 计算待办已等待时长；超 48 小时标记 isOverdue 标红 */
export function formatWaitDuration(
  createTime?: string | null,
  now: Date = new Date()
): WaitDurationInfo | null {
  const created = parseFlexibleDate(createTime)
  if (!created) return null

  const diffMs = now.getTime() - created.getTime()
  if (diffMs < 0) return null

  const totalHours = Math.floor(diffMs / 3600000)
  if (totalHours < 1) {
    return { label: '刚刚到达', isOverdue: false }
  }
  if (totalHours < 24) {
    return { label: `已等待 ${totalHours} 小时`, isOverdue: false }
  }
  const days = Math.floor(totalHours / 24)
  const remHours = totalHours % 24
  const durationText = remHours > 0 ? `${days} 天 ${remHours} 时` : `${days} 天`
  return {
    label: `已等待 ${durationText}`,
    isOverdue: totalHours >= 48
  }
}

/** 基于后端 importance 派生待办优先级（防御空串 ""） */
export function resolvePriorityLevel(importance?: number | string): TaskPriorityLevel {
  const num = toSafeNumber(importance)
  if (num === 3) return 'urgent'
  if (num === 2) return 'high'
  return 'normal'
}

/** 按流程分类或名称关键词映射 8 组业务分类色索引（对应 tokens.scss --cat-1..8） */
export function resolveTaskCategoryTone(name?: string): CategoryToneIndex {
  const text = (name ?? '').trim()
  if (!text) return 6
  if (/公章|用印|印章|证照|执照/.test(text)) return 1
  if (/请假|休假|考勤|出差|加班|外出|销假/.test(text)) return 2
  if (/人事|招聘|入职|转正|离职|调动|绩效|劳动合同/.test(text)) return 3
  if (/员工|档案|社保|福利/.test(text)) return 4
  if (/报销|借款|付款|费用|财务|资金|发票|差旅/.test(text)) return 5
  if (/投标|保证金|项目|工程|施工|进度|检测/.test(text)) return 6
  if (/行政|车辆|用车|采购|物资|领用|设备/.test(text)) return 7
  if (/信息|公告|通知|公文|发文/.test(text)) return 8

  let hash = 0
  for (let i = 0; i < text.length; i++) {
    hash = (hash * 31 + text.charCodeAt(i)) % 8
  }
  return ((hash % 8) + 1) as CategoryToneIndex
}

/** 格式化日程起止时刻（HH:mm），兼容毫秒时间戳与日期字符串 */
export function formatScheduleClock(val?: number | string): string {
  if (val === undefined || val === null || val === '') return '--:--'
  let date: Date
  if (typeof val === 'number') {
    date = new Date(val)
  } else if (/^\d{10,13}$/.test(val.trim())) {
    const ms = val.trim().length === 10 ? Number(val) * 1000 : Number(val)
    date = new Date(ms)
  } else {
    date = parseFlexibleDate(val) ?? new Date(val)
  }
  if (Number.isNaN(date.getTime())) return '--:--'
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}

/** 生成 7 日横向周条；选中日在今天起 7 日窗口内时固定以今天为起点，否则以选中日所在周起点对齐 */
export function buildWeekStrip(selectedDay: string, today: Date = new Date()): WeekDayCell[] {
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const todayStr = formatLocalDate(todayStart)
  const parsedSel = parseFlexibleDate(selectedDay)

  let startDate = todayStart
  if (parsedSel) {
    const selStart = new Date(parsedSel.getFullYear(), parsedSel.getMonth(), parsedSel.getDate())
    const diffDays = Math.round((selStart.getTime() - todayStart.getTime()) / 86400000)
    if (diffDays < 0 || diffDays > 6) {
      startDate = new Date(selStart)
      startDate.setDate(selStart.getDate() - 2)
    }
  }

  const cells: WeekDayCell[] = []
  for (let i = 0; i < 7; i++) {
    const current = new Date(startDate)
    current.setDate(startDate.getDate() + i)
    const dateStr = formatLocalDate(current)
    const isToday = dateStr === todayStr
    cells.push({
      dateStr,
      weekLabel: isToday ? '今天' : `周${WEEKDAY_CHARS[current.getDay()] ?? '日'}`,
      dayNum: String(current.getDate()).padStart(2, '0'),
      isToday,
      isSelected: dateStr === selectedDay
    })
  }
  return cells
}

/** 检测用户系统是否开启减弱动效偏好 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return true
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** KPI 数字 950ms 缓出递增（严格尊重 prefers-reduced-motion） */
export function useCountUp(
  target: MaybeRefOrGetter<number>,
  durationMs: number = 950
): Ref<number> {
  const initialVal = Math.max(0, Math.round(toValue(target) || 0))
  const displayValue = ref<number>(initialVal)
  let rafId: number | null = null

  function cancelAnim(): void {
    if (rafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(rafId)
      rafId = null
    }
  }

  function animateTo(nextTarget: number): void {
    cancelAnim()
    const goal = Math.max(0, Math.round(nextTarget || 0))
    const from = displayValue.value
    if (
      goal === from ||
      prefersReducedMotion() ||
      typeof window === 'undefined' ||
      typeof window.requestAnimationFrame !== 'function'
    ) {
      displayValue.value = goal
      return
    }

    const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now()
    const tick = (now: number): void => {
      const elapsed = Math.max(0, now - startTime)
      const progress = Math.min(1, elapsed / durationMs)
      const eased = 1 - Math.pow(1 - progress, 3)
      displayValue.value = Math.round(from + (goal - from) * eased)
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick)
      } else {
        displayValue.value = goal
        rafId = null
      }
    }
    rafId = window.requestAnimationFrame(tick)
  }

  watch(
    () => toValue(target),
    (val) => {
      animateTo(val)
    },
    { immediate: true }
  )

  onBeforeUnmount(() => {
    cancelAnim()
  })

  return displayValue
}
