/**
 * 流程审批日志单次共享数据源（T-0112 / D29 #7 #9）
 * 职责：
 * - 在 FlowShell 顶层按有效 procInstId 仅发起 1 次 pageProcTaskLogApi({ procInstId, pageNo: 1, pageSize: 50 })；
 * - 通过 provide/inject 同时供给：① 右栏内嵌审批日志卡、② 页签 3 FlowLogPanel、③ 底部打印审批日志表；
 * - 严格防御后端 Jackson2Object 空串 "" / '0' / NaN 陷阱与异步切换竞态。
 */

import {
  computed,
  provide,
  readonly,
  ref,
  toValue,
  watch,
  type ComputedRef,
  type InjectionKey,
  type MaybeRefOrGetter,
  type Ref
} from 'vue'
import { pageProcTaskLogApi, type FlowTaskLogItem } from '@/api/flow/inst'
import { ensureArray } from '@/core/utils/safeArray'
import {
  isValidProcInstId,
  normalizeProcInstId,
  sortLogsChronologically
} from '../utils/flowLogPure'

/** FlowShell 共享日志首页默认拉取条数 */
export const DEFAULT_SHARED_LOG_PAGE_SIZE = 50

export interface FlowLogsContext {
  /** 当前绑定的流程实例 ID（响应式只读视图） */
  procInstId: ComputedRef<number | string | null | undefined>
  /** 当前 procInstId 归一化后的字符串键 */
  procInstKey: ComputedRef<string>
  /** 当前流程实例 ID 是否有效（严格排除 "" / "0" / 0 / NaN / null / undefined） */
  hasValidProcInstId: ComputedRef<boolean>
  /** 共享首页默认分页大小（50） */
  sharedPageSize: number
  /** 加载中状态 */
  loading: Readonly<Ref<boolean>>
  /** 后端返回的首页原始日志数组 */
  list: ComputedRef<FlowTaskLogItem[]>
  /** 时间正序排好的日志数组（待办节点置末） */
  sortedLogs: ComputedRef<FlowTaskLogItem[]>
  /** 服务端返回的日志总条数 */
  total: Readonly<Ref<number>>
  /** 第 1 页排序后的首条锚点日志（供流转概要锚定发起人/发起时间） */
  firstPageAnchorLog: ComputedRef<FlowTaskLogItem | null>
  /** 当前 procInstId 是否已完成至少一次请求 */
  loaded: Readonly<Ref<boolean>>
  /** 主动重新拉取当前 procInstId 的首页共享日志 */
  refresh: () => Promise<void>
}

export const FLOW_LOGS_CONTEXT_KEY: InjectionKey<FlowLogsContext> = Symbol('oa-flow-logs-context')

export interface UseFlowLogsOptions {
  /** 首页共享拉取条数，默认 50 */
  pageSize?: number
  /** 是否自动向上下文 provide，默认 true */
  autoProvide?: boolean
}

export function useFlowLogs(
  procInstIdSource: MaybeRefOrGetter<number | string | null | undefined>,
  options: UseFlowLogsOptions = {}
): FlowLogsContext {
  const sharedPageSize = options.pageSize ?? DEFAULT_SHARED_LOG_PAGE_SIZE
  const autoProvide = options.autoProvide ?? true

  const procInstId = computed(() => toValue(procInstIdSource))
  const procInstKey = computed(() => normalizeProcInstId(procInstId.value))
  const hasValidProcInstId = computed(() => isValidProcInstId(procInstId.value))

  const loading = ref(false)
  const list = ref<FlowTaskLogItem[]>([])
  const total = ref(0)
  const loaded = ref(false)
  let requestToken = 0

  const readonlyList = computed<FlowTaskLogItem[]>(() => list.value)
  const sortedLogs = computed<FlowTaskLogItem[]>(() => sortLogsChronologically(list.value))
  const firstPageAnchorLog = computed<FlowTaskLogItem | null>(() => sortedLogs.value[0] ?? null)

  async function refresh(): Promise<void> {
    const pid = procInstId.value
    const currentToken = ++requestToken

    if (!isValidProcInstId(pid)) {
      loading.value = false
      list.value = []
      total.value = 0
      loaded.value = false
      return
    }

    loading.value = true
    try {
      const res = await pageProcTaskLogApi({
        procInstId: pid!,
        pageNo: 1,
        pageSize: sharedPageSize
      })
      if (currentToken !== requestToken) return
      const rows = ensureArray<FlowTaskLogItem>(res?.list)
      list.value = rows
      total.value = typeof res?.total === 'number' ? res.total : rows.length
      loaded.value = true
    } catch {
      if (currentToken !== requestToken) return
      list.value = []
      total.value = 0
      loaded.value = true
    } finally {
      if (currentToken === requestToken) {
        loading.value = false
      }
    }
  }

  watch(
    procInstKey,
    () => {
      void refresh()
    },
    { immediate: true }
  )

  const context: FlowLogsContext = {
    procInstId,
    procInstKey,
    hasValidProcInstId,
    sharedPageSize,
    loading: readonly(loading),
    list: readonlyList,
    sortedLogs,
    total: readonly(total),
    firstPageAnchorLog,
    loaded: readonly(loaded),
    refresh
  }

  if (autoProvide) {
    provide(FLOW_LOGS_CONTEXT_KEY, context)
  }

  return context
}
