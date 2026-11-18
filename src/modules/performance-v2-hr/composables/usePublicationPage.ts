/**
 * 结果待发布页面组装（T-0040）
 *
 * 移植自旧 `Publication.vue`（:424-1020，行为零改动）的组装层：
 * - 共享 usePeriodDiscovery 装配（entryClass=HANDLING，冻结期否决周期切换）；
 * - 读取面：组候选与 ready-set 加载（单调 seq 丢弃过期/跨周期响应）；
 * - 命令面（usePublicationCommands）、计算属性（publicationComputeds）注入装配；
 * - 视图事件桥（换组/换模式/换选择/改原因/重试周期）。
 */
import { ElMessage } from 'element-plus'
import type { LocationQuery } from 'vue-router'
import {
  discoverPublicationPeriods,
  executePublication,
  getPublicationGroupCandidates,
  getPublicationReadySet,
  previewPublication
} from '@/api/performance-v2-hr/publication'
import type { PublicationPreviewBody } from '@/api/performance-v2-hr/publication'
import { formatHandlingPeriodLabel } from '@/modules/performance-shared/periodDiscovery'
import { usePeriodDiscovery } from '@/modules/performance-shared/usePeriodDiscovery'
import {
  PUBLICATION_MODES,
  buildCandidateOptions,
  parseGroupCandidatesEnvelope,
  parseReadySetEnvelope,
  type PublicationReadyItem
} from './publicationModel'
import { isPublicationPermissionError, publicationErrorText } from './publicationRefresh'
import { createPublicationComputeds, createSelectedItems } from './publicationComputeds'
import { createPublicationCommands, type PublicationCommands } from './usePublicationCommands'
import {
  createPublicationPageState,
  type PublicationNotifier,
  type PublicationPageStateReactive
} from './publicationState'

/** usePublicationPage 注入选项 */
export interface UsePublicationPageOptions {
  /** 当前路由（entryClass 解析：/performance/results/publication → HANDLING） */
  route: { path?: string; query?: LocationQuery } | null
  /** 发布权限 perf:publication:publish（页面经 usePermission 注入） */
  canPublish: () => boolean
  /** 消息通知（缺省 ElMessage） */
  notify?: PublicationNotifier
  /** 接口注入（缺省真实 api；单测 mock） */
  api?: {
    discover?: typeof discoverPublicationPeriods
    getGroupCandidates?: typeof getPublicationGroupCandidates
    getReadySet?: typeof getPublicationReadySet
    preview?: typeof previewPublication
    execute?: typeof executePublication
  }
}

/** usePublicationPage 组装入口：状态 + 周期集成 + 计算属性 + 读取面 + 命令面 */
export function usePublicationPage(options: UsePublicationPageOptions) {
  const api = {
    discover: options.api?.discover ?? discoverPublicationPeriods,
    getGroupCandidates: options.api?.getGroupCandidates ?? getPublicationGroupCandidates,
    getReadySet: options.api?.getReadySet ?? getPublicationReadySet,
    preview: options.api?.preview ?? previewPublication,
    execute: options.api?.execute ?? executePublication
  }
  const notify: PublicationNotifier =
    options.notify ??
    ({
      success: (m: string) => ElMessage.success(m),
      warning: (m: string) => ElMessage.warning(m),
      error: (m: string) => ElMessage.error(m),
      info: (m: string) => ElMessage.info(m)
    } as PublicationNotifier)

  const state: PublicationPageStateReactive = createPublicationPageState()

  const period = usePeriodDiscovery({
    discover: (params) => api.discover(params as Parameters<typeof discoverPublicationPeriods>[0]),
    route: options.route,
    // 冻结期否决周期切换（旧 beforePeriodChange :644-647）
    beforePeriodChange: () => !state.unknownCommand && !state.executing,
    onPeriodChanged: handlePeriodChanged,
    unknownCommand: () => Boolean(state.unknownCommand)
  })

  const selectedItems = createSelectedItems(state)
  const computeds = createPublicationComputeds({
    state,
    selectedPeriod: period.selectedPeriod,
    hasValidPeriod: () => period.hasValidPeriod.value,
    canPublish: options.canPublish,
    selectedItems
  })

  // ===== 读取面：组候选与就绪结果 =====
  /** 周期选中变更（旧 :648-656）：递增双 seq 后全清并重载组候选 */
  function handlePeriodChanged() {
    state.groupCandidatesRequestSeq += 1
    state.readySetRequestSeq += 1
    clearGroupCandidateContext()
    if (period.hasValidPeriod.value) {
      void loadGroupCandidates().catch(() => null)
    }
  }

  function resetReadySetContext() {
    state.readySetRequestSeq += 1
    state.readySet = null
    state.readySetError = null
    state.readySetLoading = false
    state.selectedResultIds = []
    state.abnormalReason = ''
    commands.discardPreviewAndAck()
  }

  function resetGroupContext() {
    state.selectedGroupId = null
    resetReadySetContext()
  }

  /** 周期切换全清（旧 :687-696）：组、选择、ready-set、预览、确认逐项清空 */
  function clearGroupCandidateContext() {
    state.groupCandidatesRequestSeq += 1
    state.readySetRequestSeq += 1
    state.selectedGroupId = null
    state.groupCandidates = []
    state.groupCandidatesError = null
    state.groupCandidatesLoading = false
    state.groupCandidatesLoaded = false
    resetReadySetContext()
  }

  function loadGroupCandidates() {
    const periodType = period.selectedPeriod.periodType
    const periodKey = period.selectedPeriod.periodKey
    if (!periodType || !periodKey) {
      clearGroupCandidateContext()
      return Promise.resolve(null)
    }
    // F4：周期自身候选加载前清空旧组/选择/ready-set/预览/确认，绝不跨周期
    state.groupCandidatesRequestSeq += 1
    const seq = state.groupCandidatesRequestSeq
    state.groupCandidatesLoading = true
    state.groupCandidatesError = null
    state.groupCandidates = []
    state.groupCandidatesLoaded = false
    state.selectedGroupId = null
    resetReadySetContext()
    return api
      .getGroupCandidates({ periodType, periodKey })
      .then(function (envelope) {
        if (seq !== state.groupCandidatesRequestSeq) return null
        if (
          period.selectedPeriod.periodType !== periodType ||
          period.selectedPeriod.periodKey !== periodKey
        ) {
          return null
        }
        const parsed = parseGroupCandidatesEnvelope(envelope)
        state.groupCandidates = buildCandidateOptions(parsed.items)
        state.groupCandidatesLoaded = true
        state.groupCandidatesLoading = false
        // 仅一个本人组时安全默认选中；ready-set 仍等显式点击，进页不多读
        if (state.groupCandidates.length === 1) {
          state.selectedGroupId = state.groupCandidates[0].publisherGroupId
        }
        return parsed
      })
      .catch(function (error: unknown) {
        if (seq !== state.groupCandidatesRequestSeq) return Promise.reject(error)
        if (
          period.selectedPeriod.periodType !== periodType ||
          period.selectedPeriod.periodKey !== periodKey
        ) {
          return Promise.reject(error)
        }
        state.groupCandidatesLoading = false
        state.groupCandidatesLoaded = false
        state.groupCandidatesError = isPublicationPermissionError(error)
          ? '无权限获取您负责的发布组，请联系管理员'
          : publicationErrorText(error, '加载发布组失败，请重试')
        return Promise.reject(error)
      })
  }

  function loadReadySet() {
    if (!computeds.canLoadReadySet.value) {
      state.readySetError = '请先选择您的发布组'
      return Promise.resolve(null)
    }
    const groupId = computeds.selectedGroup.value!.publisherGroupId
    const periodType = period.selectedPeriod.periodType
    const periodKey = period.selectedPeriod.periodKey
    state.readySetRequestSeq += 1
    const seq = state.readySetRequestSeq
    state.readySetLoading = true
    state.readySetError = null
    state.readySet = null
    state.selectedResultIds = []
    commands.discardPreview()
    return api
      .getReadySet({ periodType: periodType!, periodKey: periodKey! }, groupId)
      .then(function (envelope) {
        if (seq !== state.readySetRequestSeq) return null
        if (
          period.selectedPeriod.periodType !== periodType ||
          period.selectedPeriod.periodKey !== periodKey
        ) {
          return null
        }
        const parsed = parseReadySetEnvelope(envelope)
        state.readySet = parsed
        state.readySetLoading = false
        state.mode = PUBLICATION_MODES.SELECTED
        state.selectedResultIds = []
        // reviewRequired 原样保留：核对触发的刷新必须冻结到用户重新确认
        return parsed
      })
      .catch(function (error: unknown) {
        if (seq !== state.readySetRequestSeq) return Promise.reject(error)
        if (
          period.selectedPeriod.periodType !== periodType ||
          period.selectedPeriod.periodKey !== periodKey
        ) {
          return Promise.reject(error)
        }
        state.readySetLoading = false
        state.readySetError = isPublicationPermissionError(error)
          ? '无权限访问该发布组的就绪结果（仅本人当期发布组可见）'
          : publicationErrorText(error, '加载就绪结果失败，请重试')
        return Promise.reject(error)
      })
  }

  // ===== 命令面装配（读取面定义完成后注入） =====
  const commands: PublicationCommands = createPublicationCommands({
    state,
    selectedPeriod: period.selectedPeriod,
    notify,
    api: {
      preview: (body: unknown) => api.preview(body as PublicationPreviewBody),
      execute: api.execute
    },
    selectedItems,
    canPreviewButton: () => computeds.canPreviewButton.value,
    canExecuteButton: () => computeds.canExecuteButton.value,
    canLoadReadySet: () => computeds.canLoadReadySet.value,
    loadReadySet,
    resetGroupContext
  })

  // ===== 视图事件桥（旧 @change 处理器） =====
  /** 换组使已加载的 ready-set 失效（旧 :657-660） */
  function onSelectedGroupChanged() {
    resetReadySetContext()
  }
  function onModeChanged() {
    commands.discardPreviewAndAck()
  }
  function onSelectionChange(rows: PublicationReadyItem[]) {
    state.selectedResultIds = (rows || []).map((row) => row.resultId)
    commands.discardPreviewAndAck()
  }
  function onReasonInputChanged() {
    commands.discardPreview()
  }
  /** 冻结期选择框不可勾（旧 :615-621）；ALL_READY 从不使用复选框 */
  function tableItemSelectable() {
    if (state.mode !== PUBLICATION_MODES.SELECTED) return false
    if (state.previewing || state.executing || state.unknownCommand || state.reviewRequired) {
      return false
    }
    return true
  }
  function retryDiscovery() {
    return period.loadDiscoveredPeriods().catch(function (error: unknown) {
      period.periodDiscovery.error = isPublicationPermissionError(error)
        ? '无权限访问发布周期'
        : publicationErrorText(error, '周期发现失败，请稍后重试')
    })
  }
  function onHandlingTypeSwitch(periodType: string) {
    return period.switchHandlingPeriodType(periodType).catch(function (error: unknown) {
      period.periodDiscovery.error = isPublicationPermissionError(error)
        ? '无权限访问发布周期'
        : publicationErrorText(error, '切换考核周期失败，请稍后重试')
    })
  }

  return {
    state,
    period,
    notify,
    ...computeds,
    selectedItems,
    // 周期计算属性透传（视图模板顶层解构使用，与共享 usePeriodDiscovery 同名同义）
    hasValidPeriod: period.hasValidPeriod,
    noPeriodsAvailable: period.noPeriodsAvailable,
    activeHandlingType: period.activeHandlingType,
    handlingTypeBusy: period.handlingTypeBusy,
    handlingTypeUnavailableText: period.handlingTypeUnavailableText,
    formatPeriodLabel: formatHandlingPeriodLabel,
    loadGroupCandidates,
    resetGroupContext,
    loadReadySet,
    retryDiscovery,
    onHandlingTypeSwitch,
    onSelectedGroupChanged,
    onModeChanged,
    onSelectionChange,
    onReasonInputChanged,
    tableItemSelectable,
    ...commands
  }
}
