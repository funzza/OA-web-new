/**
 * 流程审批日志时间轴纯函数工具（T-0104 / D28）
 * - 正序排序、节点视觉状态分类、意见空值/"无" 过滤、流转概要与悬浮提示计算；
 * - 防御后端 Jackson2Object 全局 `null -> ""` 陷阱。
 */

import type { FlowTaskLogItem } from '@/api/flow/inst'

export type TimelineNodeVariant = 'completed' | 'returned' | 'recalled' | 'pending'

export interface FlowLogSummary {
  initiator: string
  startTime: string
  currentStatus: string
  totalDuration: string
}

const RETURNED_KEYWORDS = ['退回', '回退', '驳回', '打回', '拒绝']
const RECALLED_KEYWORDS = ['撤回', '撤销', '取消', '作废']
const PENDING_KEYWORDS = ['待办', '待处理', '处理中', '审批中', '待审', '进行中']

function isBlank(val: unknown): boolean {
  return val === undefined || val === null || String(val).trim() === ''
}

function parseTimestamp(raw?: string | null): number | null {
  if (isBlank(raw)) return null
  const normalized = String(raw).trim().replace(/-/g, '/')
  const ms = Date.parse(normalized)
  return Number.isFinite(ms) ? ms : null
}

/**
 * 分类时间轴节点语义状态：
 * - returned（红点）：退回 / 驳回
 * - recalled（灰点）：撤回 / 撤销 / 取消
 * - pending（描边圆环 + 品牌色）：待办理 / 无操作时间且未完成
 * - completed（实心绿底带勾）：提交 / 同意 / 审核通过 / 办结等已完成节点
 */
export function classifyLogNodeVariant(item: FlowTaskLogItem): TimelineNodeVariant {
  const action = String(item.actionName ?? '').trim()
  if (action && RETURNED_KEYWORDS.some((kw) => action.includes(kw))) {
    return 'returned'
  }
  if (action && RECALLED_KEYWORDS.some((kw) => action.includes(kw))) {
    return 'recalled'
  }
  if (
    (action && PENDING_KEYWORDS.some((kw) => action.includes(kw))) ||
    (isBlank(item.dealTime) && !action)
  ) {
    return 'pending'
  }
  if (isBlank(item.dealTime) && !isBlank(item.createTime) && action === '') {
    return 'pending'
  }
  return 'completed'
}

/**
 * 过滤无意义审批意见：空串、全空白或字面 "无" 时返回 null（时间轴整块隐藏气泡）。
 */
export function normalizeLogSuggest(suggest?: string | null): string | null {
  if (isBlank(suggest)) return null
  const trimmed = String(suggest).trim()
  if (trimmed === '' || trimmed === '无') {
    return null
  }
  return trimmed
}

/** 提取姓名首字作为时间轴圆形头像文字 */
export function getAvatarInitial(name?: string | null): string {
  if (isBlank(name)) return '系'
  const trimmed = String(name).trim()
  return Array.from(trimmed)[0] || '系'
}

/**
 * 将审批日志按时间正序排列（与流程图从左到右阅读方向一致），待办节点排在末尾。
 * 不修改输入数组。
 */
export function sortLogsChronologically(items: readonly FlowTaskLogItem[]): FlowTaskLogItem[] {
  if (items.length <= 1) return [...items]

  return items
    .map((item, index) => ({
      item,
      index,
      variant: classifyLogNodeVariant(item),
      ts: parseTimestamp(item.createTime) ?? parseTimestamp(item.dealTime)
    }))
    .sort((a, b) => {
      if (a.variant === 'pending' && b.variant !== 'pending') return 1
      if (a.variant !== 'pending' && b.variant === 'pending') return -1
      if (a.ts !== null && b.ts !== null && a.ts !== b.ts) {
        return a.ts - b.ts
      }
      return a.index - b.index
    })
    .map((entry) => entry.item)
}

function formatDurationMs(diffMs: number): string {
  if (!Number.isFinite(diffMs) || diffMs < 0) return '—'
  if (diffMs < 60000) {
    return `${Math.max(0, Math.floor(diffMs / 1000))}秒`
  }
  const totalMinutes = Math.floor(diffMs / 60000)
  const days = Math.floor(totalMinutes / (24 * 60))
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60)
  const minutes = totalMinutes % 60
  const parts: string[] = []
  if (days > 0) parts.push(`${days}天`)
  if (hours > 0) parts.push(`${hours}小时`)
  if (minutes > 0 && days === 0) parts.push(`${minutes}分钟`)
  return parts.join('') || '0秒'
}

/**
 * 构造「流转概要」四项核心指标：发起人、发起时间、当前状态、总耗时。
 * 支持传入第 1 页缓存的全流程首条日志 `cachedFirstLog`，防止翻至第 2+ 页时发起人与总耗时起点跳变失真。
 */
export function buildFlowLogSummary(
  sortedItems: readonly FlowTaskLogItem[],
  cachedFirstLog?: FlowTaskLogItem | null
): FlowLogSummary {
  if (sortedItems.length === 0) {
    return {
      initiator: '—',
      startTime: '—',
      currentStatus: '—',
      totalDuration: '—'
    }
  }

  const first = cachedFirstLog ?? sortedItems[0]
  const last = sortedItems[sortedItems.length - 1]
  const isSinglePageSingleItem = !cachedFirstLog && sortedItems.length === 1
  const initiator = !isBlank(first.dealUserName) ? String(first.dealUserName).trim() : '—'
  const startTimeRaw = !isBlank(first.createTime)
    ? String(first.createTime).trim()
    : !isBlank(first.dealTime)
      ? String(first.dealTime).trim()
      : '—'

  const lastVariant = classifyLogNodeVariant(last)
  const lastAction = !isBlank(last.actionName) ? String(last.actionName).trim() : ''
  const lastActName = !isBlank(last.actName) ? String(last.actName).trim() : ''
  const currentStatus =
    lastVariant === 'pending'
      ? lastAction || (lastActName ? `待办理 · ${lastActName}` : '待办理')
      : lastAction || lastActName || '已处理'

  const startMs = parseTimestamp(first.createTime) ?? parseTimestamp(first.dealTime)
  const endMs = parseTimestamp(last.dealTime) ?? parseTimestamp(last.createTime)
  let totalDuration = '—'
  if (startMs !== null && endMs !== null && endMs >= startMs) {
    totalDuration =
      isSinglePageSingleItem && !isBlank(first.useTime)
        ? String(first.useTime).trim()
        : formatDurationMs(endMs - startMs)
  } else if (isSinglePageSingleItem && !isBlank(first.useTime)) {
    totalDuration = String(first.useTime).trim()
  }

  return {
    initiator,
    startTime: startTimeRaw,
    currentStatus,
    totalDuration
  }
}

/** 构造单节点悬浮提示文本（承载接收时间与耗时，避免挤压时间轴主视觉） */
export function formatLogTooltip(item: FlowTaskLogItem): string {
  const segments: string[] = []
  if (!isBlank(item.createTime)) {
    segments.push(`接收时间：${String(item.createTime).trim()}`)
  }
  if (!isBlank(item.useTime)) {
    segments.push(`耗时：${String(item.useTime).trim()}`)
  }
  return segments.join(' · ')
}
