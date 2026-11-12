/**
 * 部门正式结果历史状态机 composable（T-0039）
 *
 * 自旧 `DepartmentHistory.vue`（只读参照 76d3468 基准）script 段（:265-528）
 * 的等价移植：周期面复用 performance-shared 的 usePeriodDiscovery（对应旧
 * periodDiscoveryMixin，entryClass=HISTORY 由冻结路由表解析），本文件承接
 * 历史列表自身的四个互斥视图状态（末页/错误/空态/可加载下一页）、游标分页、
 * 竞态防护 historySeq 与错误分类处置，行为零改动。
 *
 * 适配点（契约零改动）：
 * - 新 API 层成功路径解包 Result.data（src/core/http/instance.ts:228），故
 *   以 parseHistoryEnvelope({ data }) 承接旧「envelope.data」读取；
 * - 新传输层以 BusinessError(raw=Result) reject（preserveResultError），
 *   reasonCode 分类经 preservedResultOf 解包 raw 后复用 performance-shared
 *   的 reasonOf / isPermissionError；api 层本地守卫错误直接携带 .data，
 *   解包后原样透传，两类一致。
 */
import { computed, reactive, ref } from 'vue'
import type { ComputedRef, Ref } from 'vue'
import {
  discoverPeriods,
  getDepartmentResultHistory,
  type DepartmentHistoryQuery
} from '@/api/performance-v2-eval'
import { isPermissionError, messageOf, usePeriodDiscovery } from '@/modules/performance-shared'
import type { UsePeriodDiscoveryReturn } from '@/modules/performance-shared'
import {
  HISTORY_PAGE_SIZE,
  historyRowKey,
  isHistoryCursorInvalidError,
  isHistoryPeriodSelectorInvalidError,
  parseHistoryEnvelope
} from './departmentHistoryModel'
import type { DepartmentHistoryItem } from './departmentHistoryModel'

/** 历史列表本地状态（旧 data :283-298；死状态 historyErrorCode 已登记未移植） */
interface DepartmentHistoryState {
  loading: boolean
  error: string | null
  items: DepartmentHistoryItem[]
  nextCursor: string | null
  hasNext: boolean
  needsFirstPage: boolean
  periodSelectorInvalid: boolean
  seq: number
}

function createHistoryState(): DepartmentHistoryState {
  return reactive<DepartmentHistoryState>({
    loading: false,
    error: null,
    items: [],
    nextCursor: null,
    hasNext: false,
    needsFirstPage: false,
    periodSelectorInvalid: false,
    seq: 0
  })
}

/**
 * 解出保留失败 Result：BusinessError 携带 raw=原始 Result（code/message 之外
 * 的 reasonCode 载体），api 层本地守卫错误自身携带 .data，两类统一解包。
 */
export function preservedResultOf(error: unknown): unknown {
  const record = error as { raw?: unknown } | null
  if (record && typeof record === 'object' && record.raw !== undefined) {
    return record.raw
  }
  return error
}

/** 页面注入选项：路由（entryClass 解析与 query 恢复提示） */
export interface UseDepartmentHistoryOptions {
  route?: { path?: string; query?: Record<string, unknown> } | null
}

/** useDepartmentHistory 返回面：周期面 + 历史面（视图与子组件的完整数据源） */
export interface UseDepartmentHistoryReturn extends UsePeriodDiscoveryReturn {
  historyLoading: ComputedRef<boolean>
  historyError: ComputedRef<string | null>
  historyItems: ComputedRef<DepartmentHistoryItem[]>
  /** 周期选择失效态（旧 historyPeriodSelectorInvalid） */
  historyPeriodSelectorInvalid: ComputedRef<boolean>
  /** 游标失效态（旧 historyNeedsFirstPage） */
  historyNeedsFirstPage: ComputedRef<boolean>
  openItem: Ref<DepartmentHistoryItem | null>
  drawerVisible: Ref<boolean>
  selectedPeriodValue: ComputedRef<string>
  drawerTitle: ComputedRef<string>
  readonly historyCursorAlertTitle: string
  readonly historyPeriodSelectorAlertTitle: string
  historyReachedLastPage: ComputedRef<boolean>
  historyErrorVisible: ComputedRef<boolean>
  historyEmptyVisible: ComputedRef<boolean>
  historyCanLoadNext: ComputedRef<boolean>
  retryDiscovery(): Promise<unknown>
  handlePeriodSelectChange(value: unknown): void
  loadHistoryFirstPage(): Promise<unknown>
  loadHistoryNextPage(): Promise<unknown>
  openHistoryItem(item: DepartmentHistoryItem | null): void
  rowKey(row: DepartmentHistoryItem): string
}

export function useDepartmentHistory(
  options: UseDepartmentHistoryOptions
): UseDepartmentHistoryReturn {
  const history = createHistoryState()
  const openItem = ref<DepartmentHistoryItem | null>(null)
  const drawerVisible = ref(false)

  /** 丢弃游标：游标失效/权限失败/续页失败共用（旧 discardHistoryCursor :421-424） */
  function discardHistoryCursor(): void {
    history.nextCursor = null
    history.hasNext = false
  }

  /** 重置全部历史上下文：seq+1 使全部在途响应失效，并关闭抽屉（旧 :409-420） */
  function resetHistoryContext(): void {
    history.seq += 1
    history.items = []
    history.nextCursor = null
    history.hasNext = false
    history.needsFirstPage = false
    history.periodSelectorInvalid = false
    history.error = null
    openItem.value = null
    drawerVisible.value = false
  }

  /** 竞态防护：seq 一致且与当前选中周期双重匹配（旧 isActiveHistorySeq :425-429） */
  function isActiveHistorySeq(seq: number, periodType: unknown, periodKey: unknown): boolean {
    return (
      seq === history.seq &&
      discovery.selectedPeriod.periodType === periodType &&
      discovery.selectedPeriod.periodKey === periodKey
    )
  }

  /** 周期选择器值：periodType|periodKey；set 为空（选择不落 v-model，靠 @change）（旧 :300-306） */
  const selectedPeriodValue = computed<string>({
    get: () => {
      if (!discovery.selectedPeriod.periodType || !discovery.selectedPeriod.periodKey) return ''
      return discovery.selectedPeriod.periodType + '|' + discovery.selectedPeriod.periodKey
    },
    set: () => {
      /* 空实现：旧 :305 set 为空函数 */
    }
  })

  /** 抽屉标题：'部门正式结果历史 - ' + orgName，无行时为页面名（旧 :307-310） */
  const drawerTitle = computed(() =>
    openItem.value ? '部门正式结果历史 - ' + openItem.value.orgName : '部门正式结果历史'
  )

  /** 游标失效告警标题（旧 :311-313 常量 computed） */
  const historyCursorAlertTitle = '历史分页游标已失效，请重新从首页加载'
  /** 周期选择失效告警标题（旧 :314-316 常量 computed） */
  const historyPeriodSelectorAlertTitle = '考核周期选择无效，请重新发现或选择有效周期'

  /**
   * 已到末页：有数据、无 hasNext、无两类失效态、无错误（旧 :317-323）。
   */
  const historyReachedLastPage = computed(
    () =>
      !history.hasNext &&
      history.items.length > 0 &&
      !history.needsFirstPage &&
      !history.periodSelectorInvalid &&
      !history.error
  )

  /** 通用错误态：selectorInvalid 或 needsFirstPage 时隐藏（旧 :324-328） */
  const historyErrorVisible = computed(
    () => Boolean(history.error) && !history.periodSelectorInvalid && !history.needsFirstPage
  )

  /**
   * 权威空态：一次成功响应且 items=0、无 error/selector 失效/游标漂移。
   * 权限、传输、超时、服务端、解析失败绝不落入该空态（旧 :329-341）。
   */
  const historyEmptyVisible = computed(
    () =>
      !history.loading &&
      !history.error &&
      !history.periodSelectorInvalid &&
      !history.needsFirstPage &&
      history.items.length === 0
  )

  /** 可加载下一页：hasNext 且无三类失效态（旧 :342-347） */
  const historyCanLoadNext = computed(
    () =>
      history.hasNext && !history.needsFirstPage && !history.periodSelectorInvalid && !history.error
  )

  /**
   * 拉取一页（旧 fetchHistoryPage :441-519）。沿用旧 .then().catch() 链：
   * parseHistoryEnvelope 的解析异常与请求失败同样进入 catch 分类，与旧页面
   * 「解析错误落通用错误态」的行为一致。api 层同步守卫 throw（周期选择器
   * 非法等）仍按旧同步抛出路径传播，不在此吞并（登记的旧防御缺口，保真不修）。
   */
  function fetchHistoryPage(isContinuation: boolean): Promise<unknown> {
    if (!discovery.hasValidPeriod.value) return Promise.resolve()
    if (history.periodSelectorInvalid) return Promise.resolve()

    const periodType = discovery.selectedPeriod.periodType
    const periodKey = discovery.selectedPeriod.periodKey
    if (!isContinuation) {
      history.seq += 1
      history.items = []
      history.nextCursor = null
      history.hasNext = false
      history.needsFirstPage = false
    }
    const seq = history.seq
    const query: DepartmentHistoryQuery = { pageSize: HISTORY_PAGE_SIZE }
    if (isContinuation) {
      query.cursor = history.nextCursor ?? undefined
    }

    history.loading = true
    history.error = null

    return getDepartmentResultHistory(
      { periodType: periodType as string, periodKey: periodKey as string },
      query
    )
      .then(function (data) {
        // 过期响应：丢弃返回值占位（旧 :471-473，登记的形状不一致仅保真）
        if (!isActiveHistorySeq(seq, periodType, periodKey)) {
          return { items: history.items }
        }
        const parsed = parseHistoryEnvelope({ data })
        if (isContinuation) {
          history.items = history.items.concat(parsed.items)
        } else {
          history.items = parsed.items
        }
        history.nextCursor = parsed.hasNext ? parsed.nextCursor : null
        history.hasNext = parsed.hasNext === true && Boolean(parsed.nextCursor)
        history.needsFirstPage = false
        history.periodSelectorInvalid = false
        history.loading = false
        return parsed
      })
      .catch(function (error: unknown) {
        if (!isActiveHistorySeq(seq, periodType, periodKey)) {
          return Promise.reject(error)
        }
        history.loading = false
        const preserved = preservedResultOf(error)
        if (isHistoryPeriodSelectorInvalidError(preserved)) {
          discardHistoryCursor()
          history.needsFirstPage = false
          history.periodSelectorInvalid = true
          history.error = messageOf(error)
          return Promise.reject(error)
        }
        if (isHistoryCursorInvalidError(preserved)) {
          discardHistoryCursor()
          history.needsFirstPage = true
          history.periodSelectorInvalid = false
          history.error = messageOf(error)
          return Promise.reject(error)
        }
        if (isPermissionError(preserved)) {
          discardHistoryCursor()
          history.items = []
          openItem.value = null
          drawerVisible.value = false
          history.error = '无权限访问当前周期部门正式结果历史'
          return Promise.reject(error)
        }
        if (isContinuation) {
          discardHistoryCursor()
        }
        history.error = messageOf(error)
        return Promise.reject(error)
      })
  }

  /** 首页守卫：selectorInvalid 时直接返回（旧 loadHistoryFirstPage :430-433） */
  function loadHistoryFirstPage(): Promise<unknown> {
    if (history.periodSelectorInvalid) return Promise.resolve()
    return fetchHistoryPage(false)
  }

  /** 续页守卫五条件任一命中即不发请求（旧 loadHistoryNextPage :434-440） */
  function loadHistoryNextPage(): Promise<unknown> {
    if (history.periodSelectorInvalid) return Promise.resolve()
    if (history.needsFirstPage) return Promise.resolve()
    if (history.error) return Promise.resolve()
    if (!history.hasNext || !history.nextCursor) return Promise.resolve()
    return fetchHistoryPage(true)
  }

  /** 详情：置行并开抽屉（旧 openHistoryItem :521-525） */
  function openHistoryItem(item: DepartmentHistoryItem | null): void {
    if (!item) return
    openItem.value = item
    drawerVisible.value = true
  }

  /** 表格行键（旧 rowKey :383-385） */
  function rowKey(row: DepartmentHistoryItem): string {
    return historyRowKey(row)
  }

  /**
   * 周期变更回调（usePeriodDiscovery 的 onPeriodChanged 注入点，旧 :403-408）：
   * 重置历史上下文，选中有效周期时立即拉首页。旧页同样忽略该返回 Promise 的
   * reject 分支（失败态已在 fetchHistoryPage 的 catch 内部落定），此处挂 noop
   * catch 仅消除等价的未处理 Promise 控制台噪音，UI 行为零差异。
   */
  function onHistoryPeriodChanged(): void {
    resetHistoryContext()
    if (discovery.hasValidPeriod.value) {
      loadHistoryFirstPage().catch(function () {
        /* 失败态已落 historyError，无需上抛 */
      })
    }
  }

  const discovery = usePeriodDiscovery({
    discover: discoverPeriods,
    route: options.route ?? null,
    onPeriodChanged: onHistoryPeriodChanged
  })

  /** 历史状态只读视图：reactive 属性以 computed 暴露，避免解构丢失响应性 */
  const historyLoading = computed(() => history.loading)
  const historyError = computed(() => history.error)
  const historyItems = computed(() => history.items)
  const historyPeriodSelectorInvalid = computed(() => history.periodSelectorInvalid)
  const historyNeedsFirstPage = computed(() => history.needsFirstPage)

  /** 重新发现周期：先重置历史上下文再发现（旧 retryDiscovery :389-392） */
  function retryDiscovery(): Promise<unknown> {
    resetHistoryContext()
    return discovery.loadDiscoveredPeriods()
  }

  /** 选择器 @change：按 '|' 拆分为候选周期后经发现列表校验应用（旧 :393-402） */
  function handlePeriodSelectChange(value: unknown): void {
    if (!value) return
    const parts = String(value).split('|')
    if (parts.length === 2) {
      const candidate = { periodType: parts[0], periodKey: parts[1] }
      discovery.applyPeriodFromDiscovery(candidate)
    }
  }

  return {
    ...discovery,
    historyLoading,
    historyError,
    historyItems,
    historyPeriodSelectorInvalid,
    historyNeedsFirstPage,
    openItem,
    drawerVisible,
    selectedPeriodValue,
    drawerTitle,
    historyCursorAlertTitle,
    historyPeriodSelectorAlertTitle,
    historyReachedLastPage,
    historyErrorVisible,
    historyEmptyVisible,
    historyCanLoadNext,
    retryDiscovery,
    handlePeriodSelectChange,
    loadHistoryFirstPage,
    loadHistoryNextPage,
    openHistoryItem,
    rowKey
  }
}
