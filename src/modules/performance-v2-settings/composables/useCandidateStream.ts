/**
 * 发布组候选流 composable（T-0038 G7 移植）。
 *
 * 统一旧页面里两套平行的候选加载管道（对照旧
 * `src/views/performance/v2/publicationGroups/PublicationGroups.vue`，只读
 * 参照 76d3468 基准）：
 * - 普通编辑器成员/发布人候选（旧 :1388-1515 与 watcher :1151-1159）
 * - 恢复弹窗目标期成员/发布人候选（旧 :1943-2146 与 watcher :1161-1176）
 *
 * 行为取恢复版语义（分页合并、搜索触发全量泵、失败显式重试续页）：
 * - 泵闸门 PumpActive 自首个请求起至整轮投影尝试结束（旧 :2043-2064），
 *   loading 翻边不会重复起泵；
 * - 搜索输入仅在「无错误、泵未运行」时起泵（旧 :2025-2027）；
 * - 重试按最后成功页续拉：首页未成功过则从第 1 页重启，否则恰好续拉缺失页
 *   （旧 :2066-2083）；已载页、选择与草案保持不动；
 * - projectionComplete 只在「成功响应无后页」或「整泵无错且无后页」时置位，
 *   绝不启动前乐观置位（D17 修复：旧 :1476/:1500 先置位后泵且吞错，中途
 *   失败后被误标完成且无重试途径——差异登记，见核对表 G7 差异汇总 2）；
 * - 轮次令牌 roundOf（恢复流程防串扰）：请求发出时取值，响应落地时值已变
 *   则整包丢弃（旧 :1811/:1958/:2050/:2057-2064），loading/error 归属
 *   属主轮次，过期响应不得触碰。
 *
 * 选择状态（编辑器的 staffId 键 map、恢复的组内 ids/rows）归调用方持有，
 * 本流只管「候选数据管道」。API 注入返回新 api 层已解包的分页 data。
 */
import { computed, reactive, ref, watch } from 'vue'
import { isPermissionError, messageOf } from '@/modules/performance-shared'
import {
  mergeCandidatePage,
  parseCandidatePage,
  type CandidateRow
} from '../models/publication-group-core'
import { preservedResultOf } from '../models/publication-group-errors'

/** 旧 CANDIDATE_PAGE_SIZE（PublicationGroups.vue:856） */
export const CANDIDATE_PAGE_SIZE = 20

/** 注入选项 */
export interface UseCandidateStreamOptions {
  /** 分页取数注入：(page, pageSize) => 已解包的分页 data */
  fetchPage: (page: number, pageSize: number) => Promise<unknown>
  /** 权限失败文案（旧「无权限读取发布人候选」/「无权限读取员工候选」） */
  permissionMessage: string
  /** 页大小（缺省 20，旧 CANDIDATE_PAGE_SIZE） */
  pageSize?: number
  /** 轮次令牌：恢复流程传 () => seq；普通编辑器省略（无轮次概念） */
  roundOf?: () => number
}

/** useCandidateStream 返回面（reactive 门面，模板取值免 .value） */
export type CandidateStreamController = ReturnType<typeof useCandidateStream>

export function useCandidateStream(options: UseCandidateStreamOptions) {
  const size = options.pageSize || CANDIDATE_PAGE_SIZE
  const items = ref<CandidateRow[]>([])
  const page = ref(1)
  const total = ref(0)
  const hasNext = ref(false)
  const loading = ref(false)
  const error = ref<string | null>(null)
  /** 完整投影已就绪（搜索过滤覆盖全量候选，无需再泵） */
  const projectionComplete = ref(false)
  /** 首页是否成功加载过（重试续拉的分界，旧 :2073/:2128） */
  const firstPageLoaded = ref(false)
  /** 泵闸门：整轮投影尝试期间常闭（旧 :2046/:2103） */
  const pumpActive = ref(false)
  const keyword = ref('')

  /** 搜索态激活时过滤取代分页（旧 :1014-1020） */
  const searching = computed(() => Boolean(keyword.value))

  /** 响应落地时轮次令牌是否仍属发出时刻（无 roundOf 视为恒真） */
  function roundFresh(round: number | null): boolean {
    if (!options.roundOf) return true
    return options.roundOf() === round
  }

  /**
   * 加载一页（reset=首页 / false=下一页）。旧 :1943-1980（恢复版含轮次
   * 守卫；普通版 :1388-1441 同形）。
   */
  function load(reset: boolean): Promise<unknown> {
    const round = options.roundOf ? options.roundOf() : null
    const nextPage = reset ? 1 : page.value + 1
    loading.value = true
    error.value = null
    return options.fetchPage(nextPage, size).then(
      (envelope) => {
        // 过期轮次响应整包丢弃：loading/error 由属主轮次的请求掌管
        if (!roundFresh(round)) return null
        const parsed = parseCandidatePage(envelope)
        items.value = reset ? parsed.items : mergeCandidatePage(items.value, parsed.items)
        page.value = parsed.page
        total.value = parsed.total
        hasNext.value = parsed.hasNext
        loading.value = false
        if (reset) firstPageLoaded.value = true
        // 成功响应无后页即投影完成，无论该页由泵/重试/普通翻页拉取（旧 :1967-1970）
        if (!parsed.hasNext) projectionComplete.value = true
        return parsed
      },
      (rejection) => {
        if (!roundFresh(round)) return null
        loading.value = false
        error.value = isPermissionError(preservedResultOf(rejection))
          ? options.permissionMessage
          : messageOf(rejection)
        return null
      }
    )
  }

  /** 逐页泵直到无后页或出错；轮次失效即止（旧 :2084-2096/:2137-2146） */
  function pump(round: number | null): Promise<void> {
    return load(false).then(function () {
      if (!roundFresh(round)) return
      if (hasNext.value && !error.value) return pump(round)
      return
    })
  }

  /** 启动全量投影泵（旧 loadAllRecoveryXxx :2038-2064/:2097-2122） */
  function startPump(): Promise<unknown> {
    if (projectionComplete.value || pumpActive.value) return Promise.resolve()
    const round = options.roundOf ? options.roundOf() : null
    pumpActive.value = true
    loading.value = true
    error.value = null
    return pump(round)
      .catch(function () {
        return null
      })
      .then(function () {
        if (!roundFresh(round)) return null
        if (!error.value && !hasNext.value) projectionComplete.value = true
        // 只有属主轮次释放泵闸门：过期泵绝不开新轮次的闸（旧 :2057-2064）
        pumpActive.value = false
        return null
      })
  }

  /** 搜索输入（旧 :2022-2037）：仅安静态起泵 */
  function onSearchInput(): void {
    if (
      keyword.value &&
      !projectionComplete.value &&
      !loading.value &&
      !error.value &&
      !pumpActive.value
    ) {
      startPump()
    }
  }

  /** 显式重试（旧 retryRecoveryXxxProjection :2066-2083/:2123-2136） */
  function retryProjection(): Promise<unknown> {
    if (projectionComplete.value || loading.value) return Promise.resolve()
    const restart = !firstPageLoaded.value
    return load(restart).then(function () {
      if (!error.value && hasNext.value && !projectionComplete.value) return startPump()
      return null
    })
  }

  /** 首页加载（弹窗打开/换期，旧 load(true)） */
  function loadFirst(): Promise<unknown> {
    return load(true)
  }

  /** 关键字回写（组件经方法写入而非直改 prop 内属性） */
  function setKeyword(text: string): void {
    keyword.value = String(text ?? '')
  }

  /** 加载更多（普通翻页，旧 loadMore） */
  function loadMore(): Promise<unknown> {
    return load(false)
  }

  /** 全量复位（旧 resetRecoverySelections 对应段 :1860-1881） */
  function reset(): void {
    items.value = []
    page.value = 1
    total.value = 0
    hasNext.value = false
    loading.value = false
    error.value = null
    projectionComplete.value = false
    firstPageLoaded.value = false
    pumpActive.value = false
    keyword.value = ''
  }

  /**
   * 首页在途时输入关键字：首页落地后自动补泵（旧 watcher :1161-1176；
   * 普通编辑器 watcher :1151-1159 无 error/pumpActive 守卫，按 D17 统一为
   * 恢复版守卫，见差异汇总 2）。
   */
  watch(loading, function (isLoading) {
    if (
      !isLoading &&
      keyword.value &&
      !projectionComplete.value &&
      !error.value &&
      !pumpActive.value
    ) {
      startPump()
    }
  })

  return reactive({
    items,
    page,
    total,
    hasNext,
    loading,
    error,
    projectionComplete,
    firstPageLoaded,
    pumpActive,
    keyword,
    searching,
    loadFirst,
    setKeyword,
    loadMore,
    onSearchInput,
    retryProjection,
    reset
  })
}
