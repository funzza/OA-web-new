/**
 * 绩效 V2 周期选择状态与计算属性（T-0035 移植）
 *
 * 自旧 `periodDiscoveryMixin.js`（只读参照 76d3468 基准）data（旧 :57-94）
 * 与 computed（旧 :96-176）的等价改写：Vue3 无 mixin，reactive 状态与
 * computed 由工厂函数按调用方实例隔离，行为零改动。
 */
import { computed, reactive } from 'vue'
import type { ComputedRef } from 'vue'
import {
  HANDLING_PERIOD_UNAVAILABLE_MESSAGE,
  findDiscoveredPeriod,
  handlingTypeUnavailableMessage,
  isPeriodConfigWritable,
  pinnedHandlingPeriod
} from './periodDiscovery'
import type { DiscoveredPeriod, PeriodIdentity } from './periodDiscoveryTypes'

/** 同页月/季切换可用性目录（读自最近一次无过滤 HANDLING 发现，绝不从时钟推导） */
export interface HandlingTypeCatalog {
  MONTHLY: boolean
  QUARTERLY: boolean
}

/** 周期发现状态（选择器数据，非页面授权）（旧 :60-84 data 口径） */
export interface PeriodDiscoveryState extends Record<string, unknown> {
  loading: boolean
  error: string | null
  items: DiscoveredPeriod[]
  serverDefault: DiscoveredPeriod | null
  /** fail-closed 权威态（仅 HANDLING）：发现成功但后端办理周期缺失/不可用 */
  authorityUnavailable: boolean
  authorityUnavailableReason: string | null
  authorityUnavailableMessage: string | null
  /** 最近一次 HANDLING 发现钉死的后端权威办理周期身份，绝不本地重算 */
  handlingPeriod: PeriodIdentity | null
  /** 同页月/季切换态：目录/进行中标记/单调序号防过期响应回填 */
  handlingTypeCatalog: HandlingTypeCatalog | null
  handlingTypeSwitching: boolean
  handlingTypeSwitchSeq: number
  periodGeneration: number
  discovered: boolean
}

/** 当前选中周期（仅来自发现结果）（旧 :86-89） */
export interface SelectedPeriodState {
  periodType: string | null
  periodKey: string | null
}

/** 创建渲染器/页面实例专属的周期发现状态 */
export function createPeriodDiscoveryState(): PeriodDiscoveryState {
  return reactive<PeriodDiscoveryState>({
    loading: false,
    error: null,
    items: [],
    serverDefault: null,
    authorityUnavailable: false,
    authorityUnavailableReason: null,
    authorityUnavailableMessage: null,
    handlingPeriod: null,
    handlingTypeCatalog: null,
    handlingTypeSwitching: false,
    handlingTypeSwitchSeq: 0,
    periodGeneration: 0,
    discovered: false
  })
}

export function createSelectedPeriodState(): SelectedPeriodState {
  return reactive<SelectedPeriodState>({ periodType: null, periodKey: null })
}

/** 无过滤 HANDLING 发现项 → 同页类型可用性目录（旧 :49-54 私有函数） */
export function handlingTypeCatalogFromItems(items: DiscoveredPeriod[]): HandlingTypeCatalog {
  return {
    MONTHLY: items.some(function (item) {
      return item.periodType === 'MONTHLY'
    }),
    QUARTERLY: items.some(function (item) {
      return item.periodType === 'QUARTERLY'
    })
  }
}

/** 9 个计算属性（旧 :96-176 语义一一对应） */
export interface PeriodComputeds {
  /** 选择器已成功加载（无能力语义） */
  periodReady: ComputedRef<boolean>
  /** 发现成功但未列出任何周期（显式空态） */
  noPeriodsAvailable: ComputedRef<boolean>
  /** HANDLING 权威不可用态（非破坏性、可重试） */
  periodAuthorityUnavailable: ComputedRef<boolean>
  /** 当前是否已选中发现周期 */
  hasValidPeriod: ComputedRef<boolean>
  /** 钉死权威的周期类型；未钉死（初始加载/切换在途/失败）为 null */
  activeHandlingType: ComputedRef<string | null>
  /** 任一发现（初始加载或类型切换）在途 */
  handlingTypeBusy: ComputedRef<boolean>
  /** 当前不可选办理类型的诚实解释文案 */
  handlingTypeUnavailableText: ComputedRef<string>
  /** 当前选中周期的完整发现项，或 null */
  selectedPeriodItem: ComputedRef<DiscoveredPeriod | null>
  /** 域事实：选中周期的周期状态允许配置写（configWritable，legacy 回退） */
  selectedPeriodWritable: ComputedRef<boolean>
}

export function createPeriodComputeds(
  state: PeriodDiscoveryState,
  selectedPeriod: SelectedPeriodState
): PeriodComputeds {
  const periodReady = computed(() => state.discovered && !state.error)

  const noPeriodsAvailable = computed(
    () => state.discovered && !state.error && state.items.length === 0
  )

  const periodAuthorityUnavailable = computed(
    () => state.discovered && !state.error && state.authorityUnavailable === true
  )

  const hasValidPeriod = computed(() =>
    Boolean(selectedPeriod.periodType && selectedPeriod.periodKey)
  )

  const activeHandlingType = computed(() => {
    const pinned = pinnedHandlingPeriod(state)
    return pinned ? pinned.periodType : null
  })

  const handlingTypeBusy = computed(
    () => state.loading === true || state.handlingTypeSwitching === true
  )

  const handlingTypeUnavailableText = computed(() => {
    if (periodAuthorityUnavailable.value) {
      return state.authorityUnavailableMessage || HANDLING_PERIOD_UNAVAILABLE_MESSAGE
    }
    const catalog = state.handlingTypeCatalog
    if (!catalog) return ''
    if (!catalog.QUARTERLY) return handlingTypeUnavailableMessage('QUARTERLY')
    if (!catalog.MONTHLY) return handlingTypeUnavailableMessage('MONTHLY')
    return ''
  })

  const selectedPeriodItem = computed(() => findDiscoveredPeriod(state.items, selectedPeriod))

  const selectedPeriodWritable = computed(() => isPeriodConfigWritable(selectedPeriodItem.value))

  return {
    periodReady,
    noPeriodsAvailable,
    periodAuthorityUnavailable,
    hasValidPeriod,
    activeHandlingType,
    handlingTypeBusy,
    handlingTypeUnavailableText,
    selectedPeriodItem,
    selectedPeriodWritable
  }
}
