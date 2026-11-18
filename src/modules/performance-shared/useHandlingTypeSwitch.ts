/**
 * HANDLING 页同页月/季切换（T-0035 移植）
 *
 * 自旧 `periodDiscoveryMixin.js` 的 switchHandlingPeriodType（旧 :317-418）
 * 与 handlingTypeAvailable（旧 :288-292）等价改写为独立模块（400 行门禁
 * 拆分）：初始无过滤 serverDefault 语义不动，仅用户显式切换才以
 * entryClass=HANDLING + periodType 过滤重新发现，并只钉死该类型的合法
 * serverDefault。请求前先清空旧权威与全部周期选择，使切换在途时不可能
 * 以旧周期构造请求；单调 seq 丢弃过期/乱序响应。
 *
 * 页面否决钩子（beforePeriodChange）可返回 Promise（如 $confirm 确认丢弃
 * 未保存编辑）；取消的切换保持现状且不发请求。
 */
import {
  HANDLING_PERIOD_UNAVAILABLE_MESSAGE,
  PERIOD_AUTHORITY_UNAVAILABLE,
  handlingTypeUnavailableMessage,
  isHandlingPeriodType,
  parsePeriodDiscovery,
  pinnedHandlingPeriod,
  resolveHandlingPeriod,
  withBoundedTimeout
} from './periodDiscovery'
import { PERIOD_ENTRY_CLASS } from './periodDiscoveryEntryClass'
import type { PeriodEntryClass } from './periodDiscoveryEntryClass'
import type {
  HandlingTypeCatalog,
  PeriodDiscoveryState,
  SelectedPeriodState
} from './periodDiscoveryState'
import type { DiscoveredPeriod, PeriodDiscoveryData } from './periodDiscoveryTypes'

/** 周期发现请求入参（使用 type 别名以同时满足具体 Query 接口与 Record 映射的逆变赋值） */
export type DiscoverPeriodsParams = {
  entryClass?: PeriodEntryClass | string
  periodType?: string
}

/** 周期发现请求函数（业务页注入自身 api 模块的 discoverPeriods） */
export type DiscoverPeriodsFn = (params?: DiscoverPeriodsParams) => Promise<unknown>

/** 页面否决钩子：false / rejection = 取消 */
export type BeforePeriodChangeHook = (period?: unknown) => boolean | Promise<boolean>

/** 类型切换所需依赖（由 usePeriodDiscovery 装配） */
export interface HandlingTypeSwitchDeps {
  state: PeriodDiscoveryState
  selectedPeriod: SelectedPeriodState
  /** 有界超时上限（页可覆盖，旧 periodRequestTimeoutMs） */
  requestTimeoutMs: () => number
  discover: DiscoverPeriodsFn
  beforePeriodChange: BeforePeriodChangeHook
  /** 已获页面守卫放行的内部 apply（跳过二次守卫） */
  applyPeriodFromDiscovery: (period: DiscoveredPeriod) => boolean
  /** 非响应式 _applyingSwitchPin 开关（旧 :380-385） */
  setApplyingSwitchPin: (value: boolean) => void
  discoveryEntryClass: () => PeriodEntryClass | null
}

/** 切换返回：钉死成功为 parsed 负载；守卫拒绝/取消为 false；
 *  fail-closed 为 null；过期响应为 undefined；传输失败 reject。 */
export type SwitchHandlingResult = PeriodDiscoveryData | boolean | null | undefined

/** 当前同页切换是否可提供某周期类型（读自无过滤发现目录；目录未建不可选） */
export function handlingTypeAvailable(state: PeriodDiscoveryState, periodType: string): boolean {
  const catalog = state.handlingTypeCatalog as HandlingTypeCatalog | null
  if (!catalog) return false
  if (periodType === 'MONTHLY') return catalog.MONTHLY === true
  if (periodType === 'QUARTERLY') return catalog.QUARTERLY === true
  return false
}

/**
 * HANDLING 页同页 MONTHLY/QUARTERLY 切换（旧 :317-418，行为零改动）。
 */
export function switchHandlingPeriodType(
  deps: HandlingTypeSwitchDeps,
  periodType: string
): Promise<SwitchHandlingResult> {
  const state = deps.state
  if (!isHandlingPeriodType(periodType)) return Promise.resolve(false)
  if (deps.discoveryEntryClass() !== PERIOD_ENTRY_CLASS.HANDLING) {
    return Promise.resolve(false)
  }
  if (state.loading || state.handlingTypeSwitching) {
    return Promise.resolve(false)
  }
  const pinned = pinnedHandlingPeriod(state)
  if (pinned && pinned.periodType === periodType) return Promise.resolve(true)

  // 守卫拒绝可表现为 resolve false，也可表现为（页面 $confirm 取消的）
  // rejection；两者都取消切换、保持现状、不发请求。
  return Promise.resolve(deps.beforePeriodChange(periodType)).then(
    function (allowed): Promise<SwitchHandlingResult> | boolean {
      if (allowed === false) return false

      const seq = state.handlingTypeSwitchSeq + 1
      state.handlingTypeSwitchSeq = seq
      state.handlingTypeSwitching = true
      // 类型化请求前先清空旧权威与全部周期选择：切换在途时任何请求构造
      // 都无法点名旧周期，页面写保持禁用。
      state.loading = true
      state.error = null
      state.items = []
      state.serverDefault = null
      state.authorityUnavailable = false
      state.authorityUnavailableReason = null
      state.authorityUnavailableMessage = null
      state.handlingPeriod = null
      state.discovered = false
      deps.selectedPeriod.periodType = null
      deps.selectedPeriod.periodKey = null

      return withBoundedTimeout(
        deps.discover({ entryClass: PERIOD_ENTRY_CLASS.HANDLING, periodType }),
        deps.requestTimeoutMs(),
        '周期发现请求超时，请稍后重试'
      ).then(
        function (result): SwitchHandlingResult {
          // 过期响应（更新的切换/加载拥有状态）绝不重钉或覆盖新操作的视图。
          if (seq !== state.handlingTypeSwitchSeq) return null
          const parsed = parsePeriodDiscovery(result, PERIOD_ENTRY_CLASS.HANDLING)
          const resolved = resolveHandlingPeriod(parsed.items, parsed.serverDefault)
          if (resolved.period && resolved.period.periodType === periodType) {
            state.items = parsed.items
            state.serverDefault = parsed.serverDefault
            state.discovered = true
            state.loading = false
            state.handlingTypeSwitching = false
            state.handlingPeriod = {
              periodType: resolved.period.periodType,
              periodKey: resolved.period.periodKey
            }
            // 页面守卫已放行该切换一次；内部 apply 不得二次运行（会重复
            // 确认弹窗，二次拒绝会把钉死悬在选中之前）。
            deps.setApplyingSwitchPin(true)
            try {
              deps.applyPeriodFromDiscovery(resolved.period)
            } finally {
              deps.setApplyingSwitchPin(false)
            }
            return parsed
          }
          // fail closed：过滤响应没有该请求类型的权威周期。无回退选择，写保持禁用。
          state.items = parsed.items
          state.serverDefault = null
          state.discovered = true
          state.loading = false
          state.handlingTypeSwitching = false
          state.authorityUnavailable = true
          state.authorityUnavailableReason = PERIOD_AUTHORITY_UNAVAILABLE
          state.authorityUnavailableMessage = parsed.items.length
            ? HANDLING_PERIOD_UNAVAILABLE_MESSAGE
            : handlingTypeUnavailableMessage(periodType)
          return null
        },
        function (rejection: unknown): Promise<never> | undefined {
          if (seq !== state.handlingTypeSwitchSeq) {
            // 过期失败不覆盖新操作状态，也不得浮出为未处理 rejection。
            return undefined
          }
          state.loading = false
          state.handlingTypeSwitching = false
          state.discovered = true
          state.error =
            (rejection as { message?: string } | null)?.message || '切换考核周期失败，请稍后重试'
          return Promise.reject(rejection)
        }
      )
    },
    function () {
      // 守卫 rejection = 用户取消了丢弃确认。
      return false
    }
  )
}
