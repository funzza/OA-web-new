/**
 * 员工自评任务投影纯函数（T-0039）
 *
 * 移植自旧 `src/views/performance/v2/selfForm/selfFormEntries.js`（只读参照，
 * 行为零改动）：页面决定何时读写；本模块仅分类固定的 GET /forms/me/entries
 * 负载。周期身份绝不取自 route/query 或本地时钟（旧文件头注释口径原样保留）。
 */
import type { PerfV2Period, SelfFormEntry } from '@/api/performance-v2-eval'

/** 打开的任务条目（markEntry 固定形状 + listKind 归属列表标记） */
export type SelfFormEntryMeta = SelfFormEntry & { listKind: 'pending' | 'history' }

const OPEN_PERIOD_TYPES: Record<string, boolean> = { MONTHLY: true, QUARTERLY: true }

/** entries 负载结构校验：pending/history/issues 三列表齐备（旧 :9-14） */
export function isEntriesPayload(data: unknown): data is {
  pending: SelfFormEntry[]
  history: SelfFormEntry[]
  issues: unknown[]
} {
  const record = data as { pending?: unknown; history?: unknown; issues?: unknown } | null
  return Boolean(
    record &&
    Array.isArray(record.pending) &&
    Array.isArray(record.history) &&
    Array.isArray(record.issues)
  )
}

/** 仅放行 MONTHLY/QUARTERLY 且 periodKey 非空字符串的条目（旧 :16-21） */
export function isOpenableEntry(entry: unknown): entry is PerfV2Period & Record<string, unknown> {
  const record = entry as { periodType?: unknown; periodKey?: unknown } | null
  return Boolean(
    record &&
    OPEN_PERIOD_TYPES[String(record.periodType)] &&
    typeof record.periodKey === 'string' &&
    record.periodKey
  )
}

/** 可打开条目的周期身份；不可打开返回 null（旧 :23-26） */
export function taskPeriodOf(entry: unknown): PerfV2Period | null {
  if (!isOpenableEntry(entry)) return null
  const record = entry as { periodType: string; periodKey: string }
  return { periodType: record.periodType, periodKey: record.periodKey }
}

/** 固定形状任务条目 + listKind（缺省字段归一为 null/''，旧 :28-39） */
export function markEntry(
  entry: SelfFormEntry,
  listKind: 'pending' | 'history'
): SelfFormEntryMeta {
  return {
    periodType: entry.periodType,
    periodKey: entry.periodKey,
    formId: entry.formId == null ? null : entry.formId,
    state: entry.state || '',
    selfReportDeadlineAt: entry.selfReportDeadlineAt == null ? null : entry.selfReportDeadlineAt,
    hardLockAt: entry.hardLockAt == null ? null : entry.hardLockAt,
    readOnlyReason: typeof entry.readOnlyReason === 'string' ? entry.readOnlyReason : '',
    listKind
  }
}

/** 在列表中按周期身份找第一条匹配条目（旧 :41-52） */
export function findEntryByPeriod(
  list: SelfFormEntry[] | null | undefined,
  period: PerfV2Period | null
): SelfFormEntry | null {
  let found: SelfFormEntry | null = null
  if (!Array.isArray(list) || !period) return null
  list.forEach((item) => {
    if (
      !found &&
      item &&
      item.periodType === period.periodType &&
      item.periodKey === period.periodKey
    ) {
      found = item
    }
  })
  return found
}
