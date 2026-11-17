/**
 * 考核人评分页总装配 composable（T-0039，/performance/evaluator/score）
 *
 * 装配旧 `EvaluatorScore.vue`（基准 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 的 created 权限四码判定、周期发现接线（HANDLING 权威钉死）、任务面重置、
 * 返回列表守卫与生命周期；页面 API 以 reactive 代理一次性暴露（嵌套 ref
 * 自动解包，视图/子组件访问语义与旧 this.X 一致；类型经
 * UnwrapNestedRefs<ReturnType> 推导，无手工断言）。
 *
 * 周期铁律：本页为 HANDLING 办理页，所有读写的 periodType/periodKey 只能
 * 来自 pinnedHandlingPeriod（GET /periods/discover?entryClass=HANDLING 的
 * serverDefault pin）；路由/query/本地时钟绝不作周期源。
 */
import { inject, provide, reactive, shallowRef, type InjectionKey } from 'vue'
import { useRoute } from 'vue-router'
import type { ComponentPublicInstance } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { UnwrapNestedRefs } from 'vue'
import { discoverPeriods } from '@/api/performance-v2-eval'
import type { DiscoverPeriodsQuery } from '@/api/performance-v2-eval'
import {
  isPermissionError,
  pageErrorText,
  UNRESOLVED_NAME_PLACEHOLDER,
  usePeriodDiscovery
} from '@/modules/performance-shared'
import type { PeriodDiscoveryState } from '@/modules/performance-shared'
import { usePermission } from '@/core/permission'
import { createEvaluatorScoreState } from './evaluatorScoreState'
import { createEvaluatorScoreComputeds, formatDateTime } from './useEvaluatorScoreComputed'
import { useEvaluatorScoreData } from './useEvaluatorScoreData'
import type { RendererLike } from './useEvaluatorScoreData'
import { useEvaluatorScoreAssignments } from './useEvaluatorScoreAssignments'
import { useEvaluatorScoreCommands } from './useEvaluatorScoreCommands'
import { useEvaluatorScoreSubmission } from './useEvaluatorScoreSubmission'
import { useScoreActionBar, attachScoreActionBarLifecycle } from './useScoreActionBar'
import { EVALUATOR_SCORE_ERROR_TEXTS } from './evaluatorScoreTexts'

/** 装配原始返回面（未解包 ref 形态；对外类型经 UnwrapNestedRefs 推导） */
type EvaluatorScorePageRaw = ReturnType<typeof buildEvaluatorScorePage>

/** 页面 API 形状（reactive 解包后的视图/子组件访问面） */
export type EvaluatorScorePageApi = UnwrapNestedRefs<EvaluatorScorePageRaw>

/** 页面 API 注入键：子组件经 provide/inject 取用（避免 prop 深层突变） */
export const EVALUATOR_SCORE_PAGE_KEY: InjectionKey<EvaluatorScorePageApi> =
  Symbol('EvaluatorScorePage')

/** 组件侧取用页面 API（须由视图 provide） */
export function injectEvaluatorScorePage(): EvaluatorScorePageApi {
  const page = inject(EVALUATOR_SCORE_PAGE_KEY)
  if (!page) {
    throw new Error('EvaluatorScorePage API 未由视图 provide')
  }
  return page
}

/** 视图侧 provide 页面 API */
export function provideEvaluatorScorePage(page: EvaluatorScorePageApi): void {
  provide(EVALUATOR_SCORE_PAGE_KEY, page)
}

/** 构建页面原始 API（须在组件 setup 内调用） */
function buildEvaluatorScorePage() {
  const state = createEvaluatorScoreState()
  const route = useRoute()

  // 渲染器/备注输入/页面根与操作栏元素引用（视图经 :ref 函数回填）
  const rendererRef = shallowRef<RendererLike | null>(null)
  const pageRemarkInput = shallowRef<{ focus?: () => void } | null>(null)
  const pageEl = shallowRef<HTMLElement | null>(null)
  const actionBarEl = shallowRef<HTMLElement | null>(null)
  const actionSpacerEl = shallowRef<HTMLElement | null>(null)

  /** assignments staffName 权威解析（旧 staffNameOf :1084-1091），绝不逐行发详情请求 */
  function staffNameOf(staffId: number | null): string {
    if (!state.assignments.value || !Array.isArray(state.assignments.value.items)) return ''
    const item = state.assignments.value.items.find(function (row) {
      return row.staffId === staffId
    })
    return (item && item.staffName) || ''
  }

  /** 列表员工名（旧 formatAssigneeName :1092-1097），未解析显示中性占位 */
  function formatAssigneeName(item: { staffId?: unknown; staffName?: unknown } | null): string {
    if (!item) return ''
    const name =
      (item.staffName as string) || staffNameOf(item.staffId == null ? null : Number(item.staffId))
    return name || UNRESOLVED_NAME_PLACEHOLDER
  }

  /** 重置任务面（旧 resetAssignmentsSurface :1021-1030） */
  function resetAssignmentsSurface(): void {
    state.assignmentsRequestSeq.value += 1
    state.assignments.value = null
    state.assignmentsError.value = null
    state.listFilter.value = 'ALL'
    state.scoreViewOpen.value = false
    state.selectedStaffId.value = null
    state.reviewRequired.value = false
    resetTargetSurface()
  }

  /** 重置详情面（旧 resetTargetSurface :1031-1061）：丢弃中的过期响应由序号检查兜住 */
  function resetTargetSurface(): void {
    state.detailRequestSeq.value += 1
    state.detailLoading.value = false
    state.evaluatorForm.value = null
    state.score.value = null
    state.scoreUnavailable.value = false
    state.templateSnapshot.value = null
    state.snapshotDocument.value = null
    state.renderReady.value = false
    state.rendererGeneration.value = 0
    state.renderFormJson.value = null
    state.formData.value = {}
    state.remark.value = ''
    state.cleanEditableSignature.value = ''
    state.dirty.value = false
    state.preserveDirtyTarget.value = false
    state.closedByServer.value = false
    state.detailError.value = null
    state.detailErrorCode.value = null
    state.applyingForm.value = false
    state.rejectModal.reason = ''
    state.rejectModal.visible = false
    state.submitModal.visible = false
    state.submitModal.confirmed = false
    state.submitBlockers.value = []
    state.serverScoreIssues.value = []
    state.serverValidationDetails.value = []
  }

  // 周期发现（HANDLING 页钩子经晚绑定对象接线，破除 period↔data 循环依赖）
  const hooks: {
    beforePeriodChange?: () => boolean | Promise<boolean>
    onPeriodChanged?: () => void
  } = {}
  const period = usePeriodDiscovery({
    discover: function (params?: DiscoverPeriodsQuery) {
      return discoverPeriods(params)
    },
    route: route,
    beforePeriodChange: function () {
      return hooks.beforePeriodChange ? hooks.beforePeriodChange() : true
    },
    onPeriodChanged: function () {
      if (hooks.onPeriodChanged) hooks.onPeriodChanged()
    },
    unknownCommand: function () {
      return Boolean(state.unknownCommand.value)
    }
  })

  const computeds = createEvaluatorScoreComputeds({
    state: state,
    periodDiscovery: period.periodDiscovery as PeriodDiscoveryState,
    staffNameOf: staffNameOf
  })

  const data = useEvaluatorScoreData({
    state: state,
    computeds: computeds,
    periodDiscovery: period.periodDiscovery as PeriodDiscoveryState,
    getRenderer: function () {
      return rendererRef.value
    },
    resetTargetSurface: resetTargetSurface
  })

  const assignmentsApi = useEvaluatorScoreAssignments({
    state: state,
    periodDiscovery: period.periodDiscovery as PeriodDiscoveryState,
    openAssignment: data.openAssignment,
    resetTargetSurface: resetTargetSurface
  })

  const commands = useEvaluatorScoreCommands({
    state: state,
    computeds: computeds,
    periodDiscovery: period.periodDiscovery as PeriodDiscoveryState,
    loadAssignments: assignmentsApi.loadAssignments,
    openAssignment: data.openAssignment,
    collectWorkingFormData: data.collectWorkingFormData,
    getRenderer: function () {
      return rendererRef.value
    },
    staffNameOf: staffNameOf,
    getRemarkInput: function () {
      return pageRemarkInput.value
    },
    getHighlightRoot: function () {
      return pageEl.value
    }
  })

  const submission = useEvaluatorScoreSubmission({
    state: state,
    computeds: computeds,
    periodDiscovery: period.periodDiscovery as PeriodDiscoveryState,
    loadAssignments: assignmentsApi.loadAssignments,
    commands: commands,
    staffNameOf: staffNameOf
  })

  const actionBar = useScoreActionBar({
    getPageEl: function () {
      return pageEl.value
    },
    getBar: function () {
      return actionBarEl.value
    },
    getSpacer: function () {
      return actionSpacerEl.value
    }
  })

  /** 周期发现失败文案页面自管（旧 retryDiscovery :971-982） */
  function retryDiscovery(): Promise<unknown> {
    return period.loadDiscoveredPeriods().catch(function (error: unknown) {
      if (isPermissionError(error)) {
        period.periodDiscovery.error = '无权限访问评分周期'
        return undefined
      }
      // 原始拒绝记录归属 composable；页面持有面向用户的措辞。
      period.periodDiscovery.error = pageErrorText(
        error,
        EVALUATOR_SCORE_ERROR_TEXTS,
        '周期发现失败，请稍后重试'
      )
      return undefined
    })
  }

  /** 周期切换守卫（旧 beforePeriodChange :983-1006） */
  function beforePeriodChange(): boolean | Promise<boolean> {
    if (state.unknownCommand.value) {
      ElMessage.warning('存在结果未知的操作，请先重试')
      return false
    }
    if (state.saving.value || state.rejecting.value || state.submitting.value) {
      ElMessage.warning('评分操作处理中，请等待完成后再切换考核周期')
      return false
    }
    if (state.dirty.value) {
      // 未保存评分编辑将被切换丢弃：用户必须确认；取消则保留现状。
      return ElMessageBox.confirm(
        '当前评分内容尚未保存，切换考核周期将丢弃未保存的修改，是否继续？',
        '切换考核周期',
        { confirmButtonText: '丢弃并切换', cancelButtonText: '取消', type: 'warning' }
      ).then(
        function () {
          return true
        },
        function () {
          return false
        }
      )
    }
    return true
  }

  /** 月/季类型切换（旧 onHandlingTypeSwitch :1007-1016） */
  function onHandlingTypeSwitch(periodType: string): Promise<unknown> {
    return period.switchHandlingPeriodType(periodType).catch(function (error: unknown) {
      if (isPermissionError(error)) {
        period.periodDiscovery.error = '无权限访问评分周期'
        return undefined
      }
      period.periodDiscovery.error = pageErrorText(
        error,
        EVALUATOR_SCORE_ERROR_TEXTS,
        '切换考核周期失败，请稍后重试'
      )
      return undefined
    })
  }

  /** 周期选中变更（旧 onPeriodChanged :1017-1020）：重置任务面并重读 */
  function onPeriodChanged(): void {
    resetAssignmentsSurface()
    void assignmentsApi.loadAssignments()
  }

  hooks.beforePeriodChange = beforePeriodChange
  hooks.onPeriodChanged = onPeriodChanged

  /** 返回列表（旧 backToList :1601-1625）：unknownCommand/写操作中/dirty 守卫 */
  function backToList(): Promise<boolean | undefined> {
    if (state.unknownCommand.value) {
      ElMessage.warning('存在结果未知的操作，请先重试')
      return Promise.resolve(false)
    }
    if (state.saving.value || state.rejecting.value || state.submitting.value) {
      ElMessage.warning('评分操作处理中，请等待完成后再返回列表')
      return Promise.resolve(false)
    }
    if (state.dirty.value) {
      return ElMessageBox.confirm(
        '当前评分内容尚未保存，返回列表将丢弃未保存的修改，是否继续？',
        '返回列表',
        { type: 'warning' }
      ).then(
        function () {
          leaveScoreView()
          return true
        },
        function () {
          return false
        }
      )
    }
    leaveScoreView()
    return Promise.resolve(true)
  }

  /** 离开评分视图（旧 leaveScoreView :1626-1630） */
  function leaveScoreView(): void {
    state.scoreViewOpen.value = false
    state.selectedStaffId.value = null
    resetTargetSurface()
  }

  // 旧 created（:937-949）：权限四码判定，仅 canRead 发起周期发现
  const permission = usePermission()
  state.canRead.value = permission.hasPermission('perf:score:read')
  state.canSave.value = permission.hasPermission('perf:score:save')
  state.canReject.value = permission.hasPermission('perf:score:reject')
  state.canSubmit.value = permission.hasPermission('perf:score:submit')
  if (state.canRead.value) {
    void retryDiscovery()
  }

  // 旧 mounted/beforeDestroy/updated（:950-959）
  attachScoreActionBarLifecycle(actionBar)

  /** 页面根元素回填（视图根节点 :ref） */
  function setPageRef(el: Element | ComponentPublicInstance | null): void {
    pageEl.value = (el as HTMLElement | null) || null
  }

  return {
    // 状态（模板面）
    canRead: state.canRead,
    canSave: state.canSave,
    canReject: state.canReject,
    canSubmit: state.canSubmit,
    assignmentsLoading: state.assignmentsLoading,
    assignmentsError: state.assignmentsError,
    assignments: state.assignments,
    listFilter: state.listFilter,
    scoreViewOpen: state.scoreViewOpen,
    detailLoading: state.detailLoading,
    detailError: state.detailError,
    detailErrorCode: state.detailErrorCode,
    scoreUnavailable: state.scoreUnavailable,
    evaluatorForm: state.evaluatorForm,
    score: state.score,
    renderReady: state.renderReady,
    rendererGeneration: state.rendererGeneration,
    renderFormJson: state.renderFormJson,
    formData: state.formData,
    optionData: state.optionData,
    remark: state.remark,
    dirty: state.dirty,
    reviewRequired: state.reviewRequired,
    closedByServer: state.closedByServer,
    saving: state.saving,
    rejecting: state.rejecting,
    submitting: state.submitting,
    unknownCommand: state.unknownCommand,
    rejectModal: state.rejectModal,
    submitModal: state.submitModal,
    submitBlockers: state.submitBlockers,
    serverScoreIssues: state.serverScoreIssues,
    serverValidationDetails: state.serverValidationDetails,
    // 周期发现（模板面）
    periodDiscovery: period.periodDiscovery,
    selectedPeriod: period.selectedPeriod,
    hasValidPeriod: period.hasValidPeriod,
    noPeriodsAvailable: period.noPeriodsAvailable,
    periodAuthorityUnavailable: period.periodAuthorityUnavailable,
    activeHandlingType: period.activeHandlingType,
    handlingTypeBusy: period.handlingTypeBusy,
    handlingTypeUnavailableText: period.handlingTypeUnavailableText,
    selectedPeriodItem: period.selectedPeriodItem,
    handlingTypeAvailable: period.handlingTypeAvailable,
    switchHandlingPeriod: period.switchHandlingPeriod,
    retryDiscovery: retryDiscovery,
    onHandlingTypeSwitch: onHandlingTypeSwitch,
    // 计算属性
    ...computeds,
    // 数据/任务/命令/报送（模板面方法）
    openAssignment: data.openAssignment,
    loadTarget: data.loadTarget,
    loadAssignments: assignmentsApi.loadAssignments,
    markDirty: data.markDirty,
    handleFormChange: data.handleFormChange,
    handleSave: commands.handleSave,
    openRejectModal: commands.openRejectModal,
    confirmReject: commands.confirmReject,
    retryUnknownCommand: commands.retryUnknownCommand,
    acknowledgeReview: commands.acknowledgeReview,
    openBlocker: commands.openBlocker,
    openLiveIssue: commands.openLiveIssue,
    openServerIssue: commands.openServerIssue,
    openSubmitModal: submission.openSubmitModal,
    openSingleSubmit: submission.openSingleSubmit,
    toggleSubmitStaff: submission.toggleSubmitStaff,
    toggleAllSubmitStaff: submission.toggleAllSubmitStaff,
    confirmSubmit: submission.confirmSubmit,
    backToList: backToList,
    staffNameOf: staffNameOf,
    formatAssigneeName: formatAssigneeName,
    formatDateTime: formatDateTime,
    // 元素引用（视图/子组件经 :ref 回填）
    rendererRef: rendererRef,
    pageRemarkInput: pageRemarkInput,
    pageEl: pageEl,
    actionBarEl: actionBarEl,
    actionSpacerEl: actionSpacerEl,
    setPageRef: setPageRef
  }
}

export function useEvaluatorScore(): EvaluatorScorePageApi {
  return reactive(buildEvaluatorScorePage())
}
