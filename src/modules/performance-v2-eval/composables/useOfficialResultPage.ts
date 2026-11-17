/**
 * 部门正式结果页面状态编排（T-0039 移植）
 *
 * 自旧 `src/views/performance/v2/officialResult/OfficialResult.vue`（只读参照
 * 76d3468 基准，1019 行）的 Options API 组件改写为组合式编排：权限自校验、
 * 周期发现（HISTORY 入口类）、正式列表聚合读取、条目抽屉与等级选项、
 * 预览授权生命周期（任一输入变更即弃权）与执行确认框状态。
 *
 * 预览/执行命令流程与陈旧版本族处理见 useOfficialResultCorrection.ts
 * （createOfficialCorrectionActions 注入本编排返回对象）。
 *
 * 权限模型：无路由级权限码，页面内读权限 perf:final:read、更正权限
 * perf:final:correct 仅在 created 同步一次（旧 :511-521），无存储变化监听。
 */
import { computed, reactive, toRefs } from 'vue'
import { useRoute } from 'vue-router'
import { usePermission } from '@/core/permission'
import {
  discoverPeriods,
  getAllOfficialResults,
  getOfficialDraftReference
} from '@/api/performance-v2-eval'
import { isPermissionError, messageOf, usePeriodDiscovery } from '@/modules/performance-shared'
import {
  formatGradeOptionLabel,
  formatPeriodLabel,
  parseGradeOptionsFromDraftEnvelope,
  parseOfficialResultsEnvelope,
  type GradeOption,
  type OfficialItemRow,
  type ParsedPreview
} from './officialResultModel'
import {
  canExecuteNow,
  canPreviewNow,
  preservedResultOf,
  previewRequestMatchesPage,
  type PreviewRequestContext,
  type UnknownCorrectionCommand
} from './officialResultCommand'
import { createOfficialCorrectionActions } from './useOfficialResultCorrection'
import type {
  OfficialCorrectionActions,
  OfficialCorrectionHost,
  OfficialPageExtras
} from './useOfficialResultCorrection'

/** 页面编排返回对象类型（视图与子组件消费） */
export type OfficialResultPage = OfficialCorrectionHost &
  OfficialPageExtras &
  OfficialCorrectionActions

export function useOfficialResultPage(): OfficialResultPage {
  const route = useRoute()
  const permission = usePermission()

  const period = usePeriodDiscovery({
    discover: discoverPeriods,
    route: route,
    beforePeriodChange: () => beforePeriodChange(),
    onPeriodChanged: () => onPeriodChanged()
  })

  const state = reactive({
    canRead: false,
    canCorrect: false,
    officialsLoading: false,
    officialsError: null as string | null,
    officials: [] as OfficialItemRow[],
    openItem: null as OfficialItemRow | null,
    formLevelCode: '',
    formComment: '',
    formReason: '',
    gradeOptions: [] as GradeOption[],
    gradeOptionsError: null as string | null,
    preview: null as ParsedPreview | null,
    previewRequest: null as PreviewRequestContext | null,
    previewSeq: 0,
    draftSeq: 0,
    previewing: false,
    executing: false,
    reviewRequired: false,
    unknownCommand: null as UnknownCorrectionCommand | null,
    drawerVisible: false,
    drawerLoading: false,
    drawerError: null as string | null,
    executeModal: {
      visible: false,
      confirmed: false
    }
  })

  const selectedPeriodValue = computed(() => {
    if (!period.selectedPeriod.periodType || !period.selectedPeriod.periodKey) return ''
    return period.selectedPeriod.periodType + '|' + period.selectedPeriod.periodKey
  })
  const drawerTitle = computed(() => {
    if (!state.openItem) return '部门正式结果'
    return '部门正式结果 - ' + state.openItem.orgName
  })
  const canPreviewButton = computed(() =>
    canPreviewNow(
      state.openItem,
      state.canCorrect,
      period.selectedPeriod,
      state.previewing || state.executing,
      state.formLevelCode,
      state.formComment,
      state.formReason
    )
  )
  const canExecuteButton = computed(() =>
    canExecuteNow(
      state.openItem,
      state.canCorrect,
      period.selectedPeriod,
      state.previewing || state.executing,
      state.formLevelCode,
      state.formComment,
      state.formReason,
      state.preview
    )
  )
  const reviewRefreshInFlight = computed(() => state.officialsLoading || state.drawerLoading)
  const reviewRefreshFailed = computed(() => Boolean(state.officialsError || state.drawerError))
  const reviewConfirmEnabled = computed(
    () => state.reviewRequired && !reviewRefreshInFlight.value && !reviewRefreshFailed.value
  )

  function syncPermissions() {
    state.canRead = permission.hasPermission('perf:final:read')
    state.canCorrect = permission.hasPermission('perf:final:correct')
  }

  /**
   * 周期发现失败页面级兜底（复核修正项）：T-0035 共享适配器成功处理器内的
   * 解析异常不进入其失败处理器（页面会卡「加载周期信息...」），此兜底对齐
   * 旧 mixin catch 行为（旧 periodDiscoveryMixin.js:212-278：loading 复位、
   * discovered 置真、error 落地）；共享层已正确落 error 态时为幂等重设。
   * 共享层缺陷本体需主控/Owner 另行裁定（AGENTS §4）。
   */
  function recoverDiscoveryFailure(error: unknown) {
    const discovery = period.periodDiscovery
    if (!discovery.error) {
      discovery.loading = false
      discovery.discovered = true
      discovery.error = messageOf(error, '周期发现失败，请稍后重试')
    }
    console.warn('[perf-v2-official] 周期发现失败:', error)
  }
  function retryDiscovery() {
    period.loadDiscoveredPeriods().catch((error: unknown) => recoverDiscoveryFailure(error))
  }
  function retryLoadOfficials(): void {
    loadOfficials().catch((error: unknown) =>
      console.warn('[perf-v2-official] 正式结果列表重试失败:', error)
    )
  }
  function handlePeriodSelectChange(value: string) {
    if (!value) return
    const parts = value.split('|')
    if (parts.length === 2) {
      const candidate = { periodType: parts[0], periodKey: parts[1] }
      period.applyPeriodFromDiscovery(candidate)
    }
  }
  function beforePeriodChange(): boolean {
    if (state.unknownCommand || state.executing) return false
    resetCorrectionContext()
    return true
  }
  function onPeriodChanged(): void {
    resetCorrectionContext()
    if (period.hasValidPeriod.value) {
      // 失败态已由 officialsError 承载，这里仅记录（旧样为未处理 rejection 噪声）
      loadOfficials().catch((error: unknown) =>
        console.warn('[perf-v2-official] 正式结果列表读取失败:', error)
      )
    }
  }

  /**
   * 聚合读取当前周期全部生效正式结果（旧 :562-596）。周期身份竞态守卫：
   * 请求前后 selectedPeriod 不一致时丢弃响应（成功分支回 {items: officials}，
   * 失败分支原样 reject）。
   */
  function loadOfficials(): Promise<{ items?: OfficialItemRow[] } | void> {
    if (!period.hasValidPeriod.value) return Promise.resolve()
    const periodType = period.selectedPeriod.periodType
    const periodKey = period.selectedPeriod.periodKey
    state.officialsLoading = true
    state.officialsError = null
    return getAllOfficialResults(period.selectedPeriod as { periodType: string; periodKey: string })
      .then((envelope) => {
        if (
          period.selectedPeriod.periodType !== periodType ||
          period.selectedPeriod.periodKey !== periodKey
        ) {
          return { items: state.officials }
        }
        const parsed = parseOfficialResultsEnvelope(envelope)
        state.officials = parsed.items
        state.officialsLoading = false
        return parsed
      })
      .catch((error: unknown) => {
        if (
          period.selectedPeriod.periodType !== periodType ||
          period.selectedPeriod.periodKey !== periodKey
        ) {
          return Promise.reject(error)
        }
        state.officialsLoading = false
        state.officialsError = messageOf(error)
        // 新 core 业务失败 reject 为 BusinessError{raw=Result}，先解 raw 再按
        // reasonCode 判权限族（复核修正项）
        if (isPermissionError(preservedResultOf(error))) {
          state.officialsError = '无权限访问当前周期正式部门结果'
        }
        return Promise.reject(error)
      })
  }

  function discardPreviewAuthority() {
    state.preview = null
    state.previewRequest = null
  }
  function abandonPreviewRequest() {
    state.previewSeq += 1
    state.previewing = false
    discardPreviewAuthority()
  }
  function isActivePreviewSeq(seq: number) {
    return seq === state.previewSeq
  }
  /** 抽屉关闭动作（子组件经动作方法改状态，避免模板直接改 prop 链） */
  function setDrawerVisible(value: boolean) {
    state.drawerVisible = value
  }
  function setExecuteModalVisible(value: boolean) {
    state.executeModal.visible = value
  }
  function setExecuteConfirmed(value: unknown) {
    state.executeModal.confirmed = value === true
  }
  /** 更正输入 setter：赋值后立即弃预览授权（旧 v-model + onCorrectionInputChanged） */
  function setFormLevelCode(value: unknown) {
    state.formLevelCode = String(value == null ? '' : value)
    abandonPreviewRequest()
  }
  function setFormComment(value: unknown) {
    state.formComment = String(value == null ? '' : value)
    abandonPreviewRequest()
  }
  function setFormReason(value: unknown) {
    state.formReason = String(value == null ? '' : value)
    abandonPreviewRequest()
  }
  function isActiveDraftRequest(
    seq: number,
    periodType: string | null,
    periodKey: string | null,
    orgId: number,
    resultVersionId: number
  ) {
    return (
      seq === state.draftSeq &&
      Boolean(state.openItem) &&
      state.openItem?.orgId === orgId &&
      state.openItem?.deptResultVersion === resultVersionId &&
      period.selectedPeriod.periodType === periodType &&
      period.selectedPeriod.periodKey === periodKey
    )
  }
  /** 切换周期/重开前的更正上下文全量重置（旧 resetCorrectionContext，:618-634） */
  function resetCorrectionContext() {
    state.openItem = null
    state.formLevelCode = ''
    state.formComment = ''
    state.formReason = ''
    state.gradeOptions = []
    state.gradeOptionsError = null
    abandonPreviewRequest()
    state.drawerVisible = false
    state.drawerLoading = false
    state.drawerError = null
    state.executeModal = {
      visible: false,
      confirmed: false
    }
    state.reviewRequired = false
  }
  function clearMissingOfficialTarget() {
    resetCorrectionContext()
  }
  function isPreviewRequestCurrent(requestContext: PreviewRequestContext | null) {
    return previewRequestMatchesPage(
      requestContext,
      period.selectedPeriod,
      state.openItem,
      state.formLevelCode,
      state.formComment,
      state.formReason
    )
  }

  /**
   * 打开正式列表条目抽屉并加载等级选项（旧 openOfficialItem，:648-691）。
   * 默认值：formLevelCode=item.levelCode||''、formComment=item.comment||''、
   * formReason=''；draftSeq+周期+orgId+resultVersionId 四重竞态守卫。
   */
  function openOfficialItem(item: OfficialItemRow | null): Promise<OfficialItemRow | null> {
    if (!item || item.orgId == null || item.deptResultVersion == null) return Promise.resolve(null)
    const periodType = period.selectedPeriod.periodType
    const periodKey = period.selectedPeriod.periodKey
    const orgId = item.orgId
    const resultVersionId = item.deptResultVersion
    abandonPreviewRequest()
    state.draftSeq += 1
    const draftSeq = state.draftSeq
    state.drawerVisible = true
    state.drawerLoading = true
    state.drawerError = null
    state.openItem = item
    state.formLevelCode = item.levelCode || ''
    state.formComment = item.comment || ''
    state.formReason = ''
    state.gradeOptions = []
    state.gradeOptionsError = null

    return getOfficialDraftReference(
      orgId,
      period.selectedPeriod as { periodType: string; periodKey: string }
    )
      .then((envelope) => {
        if (!isActiveDraftRequest(draftSeq, periodType, periodKey, orgId, resultVersionId)) {
          return null
        }
        state.gradeOptions = parseGradeOptionsFromDraftEnvelope(envelope)
        state.drawerLoading = false
        return state.openItem
      })
      .catch((error: unknown) => {
        if (!isActiveDraftRequest(draftSeq, periodType, periodKey, orgId, resultVersionId)) {
          return null
        }
        state.drawerLoading = false
        state.gradeOptionsError = messageOf(error)
        // 新 core 业务失败 reject 为 BusinessError{raw=Result}，先解 raw 再按
        // reasonCode 判权限族（复核修正项）
        if (isPermissionError(preservedResultOf(error))) {
          state.gradeOptionsError = '无权限读取该部门等级选项'
        }
        return state.openItem
      })
  }
  function reloadOpenItem(): Promise<OfficialItemRow | null> {
    if (state.openItem) {
      return openOfficialItem(state.openItem)
    }
    return Promise.resolve(null)
  }

  // 权限仅 created 同步一次；有读权限才加载周期（旧 created，:511-516）
  syncPermissions()
  if (state.canRead) {
    period.loadDiscoveredPeriods().catch((error: unknown) => recoverDiscoveryFailure(error))
  }

  const base = {
    ...toRefs(state),
    periodDiscovery: period.periodDiscovery,
    selectedPeriod: period.selectedPeriod,
    periodReady: period.periodReady,
    noPeriodsAvailable: period.noPeriodsAvailable,
    hasValidPeriod: period.hasValidPeriod,
    selectedPeriodValue,
    drawerTitle,
    canPreviewButton,
    canExecuteButton,
    reviewRefreshInFlight,
    reviewRefreshFailed,
    reviewConfirmEnabled,
    retryDiscovery,
    retryLoadOfficials,
    handlePeriodSelectChange,
    loadOfficials,
    discardPreviewAuthority,
    abandonPreviewRequest,
    isActivePreviewSeq,
    setDrawerVisible,
    setExecuteModalVisible,
    setExecuteConfirmed,
    setFormLevelCode,
    setFormComment,
    setFormReason,
    resetCorrectionContext,
    clearMissingOfficialTarget,
    isPreviewRequestCurrent,
    openOfficialItem,
    reloadOpenItem,
    formatPeriodLabel,
    formatGradeOptionLabel
  }
  const page: OfficialCorrectionHost & OfficialPageExtras = reactive(base)
  const actions = createOfficialCorrectionActions(page)
  return Object.assign(page, actions)
}
