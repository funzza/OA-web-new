/**
 * 绩效 V2 周期选择 composable（T-0035 移植）
 *
 * 自旧 `periodDiscoveryMixin.js`（只读参照 76d3468 基准，605 行）的等价
 * 改写：Vue3 无 mixin，data/computed/methods 面一一对应（状态与计算属性
 * 见 periodDiscoveryState.ts，同页类型切换见 useHandlingTypeSwitch.ts）。
 *
 * GET /periods/discover（items + serverDefault）之上的薄加载/选择器：
 * 仅周期数据管道，不是页面授权门。页面如实渲染加载/空/错误态，并在选中
 * 合法周期前自行暂停周期相关请求。
 *
 * 选中周期永远来自发现项。HISTORY/CONFIG 页路由参数只能还原仍在列表中的
 * 周期，绝不成为周期来源；HANDLING 页独占钉死后端权威办理周期，忽略路由。
 * 绝不猜测当前月/季；HANDLING 权威缺失或不可用时 fail closed。
 *
 * 接口适配（行为等价，核对表五-9）：旧 mixin 内部 import
 * `@/api/performanceV2/schemeApi` 的 discoverPeriods；本 composable 将其
 * 改为必填注入（discover 参数），由业务页传入自身 api 模块函数——本卡不
 * 新增业务接口，api 模块归 T-0037+ 各自交付。路由依赖同理经 route 参数
 * 注入（页面传 useRoute()）。
 */
import {
  HANDLING_PERIOD_UNAVAILABLE_MESSAGE,
  PERIOD_AUTHORITY_UNAVAILABLE,
  PERIOD_REQUEST_TIMEOUT_MS,
  chooseInitialPeriod,
  findDiscoveredPeriod,
  parsePeriodDiscovery,
  pinnedHandlingPeriod,
  resolveHandlingPeriod,
  withBoundedTimeout
} from './periodDiscovery'
import { PERIOD_ENTRY_CLASS, entryClassForPath } from './periodDiscoveryEntryClass'
import type { PeriodEntryClass } from './periodDiscoveryEntryClass'
import {
  createPeriodComputeds,
  createPeriodDiscoveryState,
  createSelectedPeriodState,
  handlingTypeCatalogFromItems
} from './periodDiscoveryState'
import type {
  PeriodComputeds,
  PeriodDiscoveryState,
  SelectedPeriodState
} from './periodDiscoveryState'
import {
  handlingTypeAvailable as handlingTypeAvailableIn,
  switchHandlingPeriodType as switchHandlingPeriodTypeIn
} from './useHandlingTypeSwitch'
import type {
  BeforePeriodChangeHook,
  DiscoverPeriodsFn,
  SwitchHandlingResult
} from './useHandlingTypeSwitch'
import type { DiscoveredPeriod } from './periodDiscoveryTypes'

/** 路由 query 字段值类型（兼容 vue-router LocationQuery 与测试自定义 query） */
export type PeriodRouteQueryValue =
  string | number | boolean | null | undefined | Array<string | null | undefined>

/** 路由 query 映射类型（全部可选字段，兼容 vue-router LocationQuery 与任意路由查询对象） */
export type PeriodRouteQuery = {
  periodType?: PeriodRouteQueryValue | unknown
  periodKey?: PeriodRouteQueryValue | unknown
  year?: PeriodRouteQueryValue | unknown
  periodValue?: PeriodRouteQueryValue | unknown
  cycleType?: PeriodRouteQueryValue | unknown
  handlingType?: PeriodRouteQueryValue | unknown
}

/** 页面注入选项（对应旧 mixin 的 this.$route 与页面覆写钩子） */
export interface UsePeriodDiscoveryOptions {
  /** 周期发现请求函数（业务页注入 `@/api/...` 的 discoverPeriods） */
  discover: DiscoverPeriodsFn
  /** 当前路由（页面传 useRoute()；省略时 entryClass 为 null → 后端 COMPAT） */
  route?: { path?: string; query?: PeriodRouteQuery } | null
  /** 页面否决钩子（旧 beforePeriodChange 覆写）：false/rejection = 取消 */
  beforePeriodChange?: BeforePeriodChangeHook
  /** 周期选中变更回调（旧 onPeriodChanged 覆写） */
  onPeriodChanged?: () => void
  /** 未知命令冻结标志（旧 this.unknownCommand，函数化注入） */
  unknownCommand?: () => boolean
  /** 有界超时上限（旧 periodRequestTimeoutMs 可覆盖） */
  requestTimeoutMs?: number
}

/** usePeriodDiscovery 返回面（旧 mixin 对页面暴露的全部成员） */
export interface UsePeriodDiscoveryReturn extends PeriodComputeds {
  periodDiscovery: PeriodDiscoveryState
  selectedPeriod: SelectedPeriodState
  periodRequestTimeoutMs: number
  discoveryEntryClass(): PeriodEntryClass | null
  loadDiscoveredPeriods(): Promise<unknown>
  handlingTypeAvailable(periodType: string): boolean
  switchHandlingPeriodType(periodType: string): Promise<SwitchHandlingResult>
  applyPeriodFromDiscovery(period: DiscoveredPeriod | null): boolean
  switchHandlingPeriod(period: unknown): Promise<boolean>
  restorePeriodFromRoute(): boolean | Promise<boolean>
  getPeriodParams(): { periodType: string | null; periodKey: string | null }
  beforePeriodChange(period?: unknown): boolean | Promise<boolean>
  onPeriodChanged(): void
}

export function usePeriodDiscovery(options: UsePeriodDiscoveryOptions): UsePeriodDiscoveryReturn {
  const state = createPeriodDiscoveryState()
  const selectedPeriod = createSelectedPeriodState()
  const computeds = createPeriodComputeds(state, selectedPeriod)
  const periodRequestTimeoutMs = options.requestTimeoutMs || PERIOD_REQUEST_TIMEOUT_MS
  // 非响应式内部标志（旧 :380,456,515 的 this._applyingSwitchPin 未在 data
  // 声明直接挂实例；此处改闭包布尔，行为等价，见核对表六-7）
  let applyingSwitchPin = false

  function discoveryEntryClass(): PeriodEntryClass | null {
    return entryClassForPath(options.route && options.route.path)
  }

  /**
   * 加载当前会话可发现的周期（旧 :193-279）。
   */
  function loadDiscoveredPeriods(): Promise<unknown> {
    const entryClass = discoveryEntryClass()
    const previousPeriod =
      selectedPeriod.periodType && selectedPeriod.periodKey
        ? { periodType: selectedPeriod.periodType, periodKey: selectedPeriod.periodKey }
        : null
    state.loading = true
    state.error = null
    state.items = []
    state.serverDefault = null
    state.authorityUnavailable = false
    state.authorityUnavailableReason = null
    state.authorityUnavailableMessage = null
    state.handlingPeriod = null
    state.handlingTypeCatalog = null
    state.handlingTypeSwitching = false
    state.discovered = false
    selectedPeriod.periodType = null
    selectedPeriod.periodKey = null

    return withBoundedTimeout(
      options.discover(entryClass ? { entryClass } : undefined),
      periodRequestTimeoutMs,
      '周期发现请求超时，请稍后重试'
    ).then(
      function (result) {
        let selected: DiscoveredPeriod | null
        let retained: DiscoveredPeriod | null
        const parsed = parsePeriodDiscovery(result, entryClass)
        state.items = parsed.items
        state.serverDefault = parsed.serverDefault
        state.discovered = true
        state.loading = false

        if (entryClass === PERIOD_ENTRY_CLASS.HANDLING) {
          // 无过滤列表是同页类型切换的诚实可用性来源：它点名服务端当前
          // 提供的每个可办理类型。
          state.handlingTypeCatalog = handlingTypeCatalogFromItems(parsed.items)

          // 列表重载时原选择若仍有效可保留，已消失则按合法 serverDefault
          // 重新初始化或明确不可用，绝不带旧期继续写。
          retained =
            previousPeriod &&
            parsed.serverDefault &&
            previousPeriod.periodType === parsed.serverDefault.periodType
              ? findDiscoveredPeriod(parsed.items, previousPeriod)
              : null
          if (retained) {
            selected = retained
          } else {
            selected = resolveHandlingPeriod(parsed.items, parsed.serverDefault).period
          }

          if (selected) {
            state.handlingPeriod = {
              periodType: selected.periodType,
              periodKey: selected.periodKey
            }
            applyPeriodFromDiscovery(selected)
          } else {
            // fail closed：无权威、无回退选择，因此不对其他周期构造当期写请求。
            state.authorityUnavailable = true
            state.authorityUnavailableReason = PERIOD_AUTHORITY_UNAVAILABLE
            state.authorityUnavailableMessage = HANDLING_PERIOD_UNAVAILABLE_MESSAGE
          }
          return parsed
        }

        selected = chooseInitialPeriod(
          parsed.items,
          parsed.serverDefault,
          options.route && options.route.query,
          entryClass
        )
        if (selected) {
          applyPeriodFromDiscovery(selected)
        }

        return parsed
      },
      function (rejection: unknown) {
        state.loading = false
        state.discovered = true
        // 通用路径已下发一个保留失败；选择器在此展示单条错误消息。平台
        // code 1/2 在到达此处前已走旧全局登录/无权限流程。
        state.error =
          (rejection as { message?: string } | null)?.message || '周期发现失败，请稍后重试'
        return Promise.reject(rejection)
      }
    )
  }

  /**
   * 从发现结果应用一个周期（旧 :432-459）。仅发现返回的周期合法。
   */
  function applyPeriodFromDiscovery(period: DiscoveredPeriod | null): boolean {
    if (!period) return false

    // 校验周期在发现列表内
    const found = findDiscoveredPeriod(state.items, period)
    if (!found) return false

    const entryClass = discoveryEntryClass()
    if (entryClass === PERIOD_ENTRY_CLASS.HANDLING) {
      // fail closed：后端办理周期不可用期间完全禁止选择。
      if ((state.authorityUnavailable as boolean) === true) return false
    }

    // 类型化切换已在请求前运行过页面守卫；新钉权威的内部 apply 不得再跑。
    if (!applyingSwitchPin && beforePeriodChange(found) === false) return false
    commitPeriodSelection(found, entryClass)
    return true
  }

  function commitPeriodSelection(
    found: DiscoveredPeriod,
    entryClass: PeriodEntryClass | null
  ): void {
    state.periodGeneration = (state.periodGeneration || 0) + 1
    selectedPeriod.periodType = found.periodType
    selectedPeriod.periodKey = found.periodKey
    if (entryClass === PERIOD_ENTRY_CLASS.HANDLING) {
      state.handlingPeriod = {
        periodType: found.periodType,
        periodKey: found.periodKey
      }
    }
    onPeriodChanged()
  }

  /**
   * 在发现列表内切换办理周期（旧 :479-525），遵循异步 beforePeriodChange
   * 守卫（$confirm 弹窗）与未知命令冻结。
   */
  function switchHandlingPeriod(period: unknown): Promise<boolean> {
    if (!period) return Promise.resolve(false)
    if (state.loading || state.handlingTypeSwitching) {
      return Promise.resolve(false)
    }
    if (options.unknownCommand && options.unknownCommand()) {
      return Promise.resolve(false)
    }
    if ((state.authorityUnavailable as boolean) === true) {
      return Promise.resolve(false)
    }
    const entryClass = discoveryEntryClass()
    if (entryClass === PERIOD_ENTRY_CLASS.HANDLING) {
      if (
        (state.authorityUnavailable as boolean) === true ||
        (!computeds.hasValidPeriod.value && !state.handlingPeriod)
      ) {
        return Promise.resolve(false)
      }
    }
    const found = findDiscoveredPeriod(state.items, period)
    if (!found) return Promise.resolve(false)
    if (
      selectedPeriod.periodType === found.periodType &&
      selectedPeriod.periodKey === found.periodKey
    ) {
      return Promise.resolve(true)
    }
    return Promise.resolve(beforePeriodChange(found)).then(
      function (allowed) {
        if (allowed === false) return false
        if ((state.authorityUnavailable as boolean) === true) return false
        if (options.unknownCommand && options.unknownCommand()) return false
        if (state.loading || state.handlingTypeSwitching) return false
        if (!findDiscoveredPeriod(state.items, found)) return false

        applyingSwitchPin = true
        try {
          commitPeriodSelection(found as DiscoveredPeriod, PERIOD_ENTRY_CLASS.HANDLING)
          return true
        } finally {
          applyingSwitchPin = false
        }
      },
      function () {
        return false
      }
    )
  }

  /**
   * 尝试从路由 query 还原周期（旧 :533-569）。只能还原仍在列表中的周期；
   * HANDLING 下未列出/伪造/畸形值严格拒绝，不改请求参数。
   */
  function restorePeriodFromRoute(): boolean | Promise<boolean> {
    const query = options.route && options.route.query
    let guard: boolean | Promise<boolean>
    const found = findDiscoveredPeriod(state.items, query)
    if (!found) return false
    const entryClass = discoveryEntryClass()
    if (entryClass === PERIOD_ENTRY_CLASS.HANDLING) {
      if ((state.authorityUnavailable as boolean) === true) return false
      if (options.unknownCommand && options.unknownCommand()) return false
      if (!computeds.hasValidPeriod.value && !state.handlingPeriod) return false
      if (selectedPeriod.periodKey) {
        guard = beforePeriodChange(found)
        if (guard === false) return false
        if (guard && typeof (guard as Promise<boolean>).then === 'function') {
          return (guard as Promise<boolean>).then(
            function (allowed) {
              if (allowed === false) return false
              if ((state.authorityUnavailable as boolean) === true) return false
              if (options.unknownCommand && options.unknownCommand()) return false
              if (!findDiscoveredPeriod(state.items, found)) return false
              commitPeriodSelection(found as DiscoveredPeriod, entryClass)
              return true
            },
            function () {
              return false
            }
          )
        }
        commitPeriodSelection(found, entryClass)
        return true
      }
    }
    return applyPeriodFromDiscovery(found) !== false
  }

  /** 页面本地状态需要处理时可阻断选择（默认放行，旧 :572-574）。 */
  function beforePeriodChange(period?: unknown): boolean | Promise<boolean> {
    if (options.beforePeriodChange) return options.beforePeriodChange(period)
    return true
  }

  /** 周期选中变更（默认空实现，页面覆写以触发数据重载，旧 :580-582）。 */
  function onPeriodChanged(): void {
    if (options.onPeriodChanged) options.onPeriodChanged()
  }

  /**
   * 当前周期的请求参数（旧 :593-603）。HANDLING 页独占钉死权威：陈旧
   * selectedPeriod、残留选择器值或路由月份都不能改写请求构造；权威缺失
   * 返回 null 身份，调用方 fail closed，不发当期写请求。
   */
  function getPeriodParams(): { periodType: string | null; periodKey: string | null } {
    let pinned: { periodType: string; periodKey: string } | null
    if (discoveryEntryClass() === PERIOD_ENTRY_CLASS.HANDLING) {
      pinned = pinnedHandlingPeriod(state)
      return pinned || { periodType: null, periodKey: null }
    }
    return {
      periodType: selectedPeriod.periodType,
      periodKey: selectedPeriod.periodKey
    }
  }

  function handlingTypeAvailable(periodType: string): boolean {
    return handlingTypeAvailableIn(state, periodType)
  }

  function switchHandlingPeriodType(periodType: string): Promise<SwitchHandlingResult> {
    return switchHandlingPeriodTypeIn(
      {
        state,
        selectedPeriod,
        requestTimeoutMs: () => periodRequestTimeoutMs,
        discover: options.discover,
        beforePeriodChange,
        applyPeriodFromDiscovery,
        setApplyingSwitchPin(value: boolean) {
          applyingSwitchPin = value
        },
        discoveryEntryClass
      },
      periodType
    )
  }

  return {
    periodDiscovery: state,
    selectedPeriod,
    periodRequestTimeoutMs,
    ...computeds,
    discoveryEntryClass,
    loadDiscoveredPeriods,
    handlingTypeAvailable,
    switchHandlingPeriodType,
    applyPeriodFromDiscovery,
    switchHandlingPeriod,
    restorePeriodFromRoute,
    getPeriodParams,
    beforePeriodChange,
    onPeriodChanged
  }
}
