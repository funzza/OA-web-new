/**
 * 部门最终评定 —— 页面编排 composable（T-0039）
 *
 * 对照旧 `FinalRating.vue` script（旧 :446-933）等价改写（Vue3 composable）：
 * - 权限三码（perf:final:read/save/submit）经 usePermission 判定，无 canRead
 *   不发起任何周期请求；
 * - 周期发现经 usePeriodDiscovery({ discover }) 注入 api 层 discoverPeriods，
 *   HANDLING 页初始周期只来自 pinned serverDefault（忽略路由 query）；
 * - 目标列表 / 详情 / 保存 / 提交竞态三重防护：targetsRequestSeq/
 *   draftRequestSeq 单调 seq + 响应落地时 periodType/periodKey 复核 + 详情
 *   加载时 periodGeneration 复核，过期响应一律丢弃；
 * - 按钮门与只读判定全部走 finalRatingGates 纯函数（接口契约零改动，
 *   expectedVersion/draftVersion 来源见 finalRatingGates 头注）。
 * - 入口链路异常降级（T-0057 · DEFECT-03）：周期发现与目标列表的 fire-and-forget
 *   调用一律 `.catch` 收敛——业务错误（如账号非任何部门最终评定人的
 *   PERF_DATA_SCOPE）落页面错误态（el-alert + 重试）而绝不泄漏为未捕获
 *   pageerror；loadTargets 的 reject 语义保持不变（保存/提交成功后的刷新失败
 *   仍需进入命令层 catch 做未知结果冻结，见 useFinalRatingCommands）。
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { discoverPeriods, getAllFinalTargets, getFinalDraft } from '@/api/performance-v2-eval'
import type { PerfV2Period } from '@/api/performance-v2-eval'
import {
  formatHandlingPeriodLabel,
  isPermissionError,
  messageOf,
  pageErrorText,
  usePeriodDiscovery
} from '@/modules/performance-shared'
import { usePermission } from '@/core/permission'
import { parseFinalDraftEnvelope } from './finalRatingDraftModel'
import { preservedResultOf } from './finalRatingErrors'
import { parseFinalTargetsEnvelope } from './finalRatingModel'
import { canSaveDraftNow, canSubmitFinalNow, isTargetReadOnly } from './finalRatingGates'
import { createFinalRatingPageState } from './finalRatingPageState'
import { useFinalRatingCommands } from './useFinalRatingCommands'
import type { FinalTargetsParsed, FinalTargetItem } from './finalRatingModel'

export function useFinalRating() {
  const route = useRoute()
  const state = createFinalRatingPageState()

  // 权限同步（旧 created → syncPermissions；checkCurrActionAuthed 的接替面）
  const { hasPermission } = usePermission()
  state.canRead = hasPermission('perf:final:read')
  state.canSave = hasPermission('perf:final:save')
  state.canSubmit = hasPermission('perf:final:submit')

  /**
   * 周期身份复核：响应落地时选中周期必须仍与请求时一致（旧 :612-615/675-677）。
   */
  function periodIdentityChanged(requestPeriod: {
    periodType: string | null
    periodKey: string | null
  }): boolean {
    return (
      period.selectedPeriod.periodType !== requestPeriod.periodType ||
      period.selectedPeriod.periodKey !== requestPeriod.periodKey
    )
  }

  function beforePeriodChange(): boolean | Promise<boolean> {
    if (state.unknownCommand) {
      ElMessage.warning('存在结果未知的命令，请先重试原请求')
      return false
    }
    if (state.savingDraft || state.submitting) {
      ElMessage.warning('最终评定操作处理中，请等待完成后再切换考核周期')
      return false
    }
    if (state.isDrawerDirty) {
      // 未保存的最终评定编辑会被切换丢弃：必须确认丢弃才放行，取消保持现状
      return ElMessageBox.confirm(
        '当前最终评定内容尚未保存，切换考核周期将丢弃未保存的修改，是否继续？',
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

  /** 周期选中变更（旧 :570-587）：递增双 seq 清空旧态后按新周期重拉列表 */
  function onPeriodChanged(): void {
    state.targetsRequestSeq += 1
    state.draftRequestSeq += 1
    state.targets = []
    state.targetsError = null
    state.openDraft = null
    state.lastTarget = null
    state.formLevelCode = ''
    state.formComment = ''
    state.isDrawerDirty = false
    state.drawerVisible = false
    state.drawerLoading = false
    state.drawerError = null
    state.reviewRequired = false
    if (period.hasValidPeriod.value) {
      // DEFECT-03（T-0057）：失败态已由 targetsError 承载，此处仅止住未捕获拒绝，
      // 避免入口业务错误（PERF_DATA_SCOPE 等）成为 pageerror
      loadTargets().catch(function (error) {
        console.warn('[perf-v2-final] 目标列表读取失败:', error)
      })
    }
  }

  const period = usePeriodDiscovery({
    discover: discoverPeriods,
    route: route,
    beforePeriodChange: beforePeriodChange,
    onPeriodChanged: onPeriodChanged,
    unknownCommand: function () {
      return Boolean(state.unknownCommand)
    }
  })

  /** 加载目标部门全量队列（旧 :588-638）：seq + 周期身份双重防陈旧 */
  function loadTargets(): Promise<unknown> {
    if (!period.hasValidPeriod.value) return Promise.resolve()

    // 响应只允许落回它被请求时的周期：类型切换/新加载会清除或替换选择，
    // 旧响应绝不回填视图。
    const requestPeriod = {
      periodType: period.selectedPeriod.periodType,
      periodKey: period.selectedPeriod.periodKey
    }
    state.targetsRequestSeq += 1
    const seq = state.targetsRequestSeq
    state.targetsLoading = true
    state.targetsError = null

    return getAllFinalTargets(period.selectedPeriod as PerfV2Period).then(
      function (data) {
        if (seq !== state.targetsRequestSeq) return undefined
        if (periodIdentityChanged(requestPeriod)) return undefined
        const parsed = parseFinalTargetsEnvelope(data)
        state.targets = parsed.items
        state.targetsLoading = false
        return parsed
      },
      function (error) {
        if (seq !== state.targetsRequestSeq) return undefined
        if (periodIdentityChanged(requestPeriod)) {
          // 该拒绝属于已被放弃的周期；新周期自己的加载负责错误展示
          return undefined
        }
        state.targetsLoading = false
        state.targetsError = messageOf(error)
        // 新 core 下发 BusinessError{code,message,raw}：解 raw 后再喂旧谓词
        if (isPermissionError(preservedResultOf(error))) {
          state.targetsError = '无权限访问当前周期最终评定目标'
        }
        return Promise.reject(error)
      }
    )
  }

  /** 打开目标详情（旧 :639-708）：seq + periodGeneration + 周期身份三重防陈旧 */
  function openTargetDetail(target: { orgId?: number | null } | null): Promise<unknown> {
    if (!target || !target.orgId) return Promise.resolve()
    state.drawerVisible = true
    state.drawerLoading = true
    state.drawerError = null
    state.openDraft = null
    state.formLevelCode = ''
    state.formComment = ''
    state.isDrawerDirty = false

    state.draftRequestSeq += 1
    const seq = state.draftRequestSeq
    const periodGen =
      typeof period.periodDiscovery.periodGeneration === 'number'
        ? period.periodDiscovery.periodGeneration
        : null

    const currentTarget =
      state.targets.find(function (item) {
        return item.orgId === target.orgId
      }) || (target as FinalTargetItem)
    state.lastTarget = currentTarget
    const requestPeriod = {
      periodType: period.selectedPeriod.periodType,
      periodKey: period.selectedPeriod.periodKey
    }

    return getFinalDraft(target.orgId, period.selectedPeriod as PerfV2Period).then(
      function (data) {
        if (seq !== state.draftRequestSeq) return undefined
        if (periodGen !== null && period.periodDiscovery.periodGeneration !== periodGen)
          return undefined
        if (periodIdentityChanged(requestPeriod)) return undefined
        const parsed = parseFinalDraftEnvelope(data, currentTarget)
        state.openDraft = parsed
        // 回填顺序（旧 :679-688）：currentDraft 优先，其次已生效正式结果，否则空串
        if (parsed.currentDraft) {
          state.formLevelCode = parsed.currentDraft.levelCode || ''
          state.formComment = parsed.currentDraft.comment || ''
        } else if (parsed.officialResult && parsed.officialResult.exists) {
          state.formLevelCode = parsed.officialResult.levelCode || ''
          state.formComment = parsed.officialResult.comment || ''
        }
        state.isDrawerDirty = false
        state.drawerLoading = false
        return parsed
      },
      function (error) {
        if (seq !== state.draftRequestSeq) return undefined
        if (periodGen !== null && period.periodDiscovery.periodGeneration !== periodGen)
          return undefined
        if (periodIdentityChanged(requestPeriod)) return undefined
        state.drawerLoading = false
        state.drawerError = messageOf(error)
        // 新 core 下发 BusinessError{code,message,raw}：解 raw 后再喂旧谓词
        if (isPermissionError(preservedResultOf(error))) {
          state.drawerError = '无权限访问该部门最终评定详情'
        }
        return Promise.reject(error)
      }
    )
  }

  /** 模板事件入口：打开目标详情并收敛未捕获拒绝（错误态由 drawerError 承载） */
  function openTargetDetailAction(target: { orgId?: number | null } | null): void {
    openTargetDetail(target).catch(function (error) {
      console.warn('[perf-v2-final] 评定详情读取失败:', error)
    })
  }

  /** 抽屉错误「重试」（旧 :710-714）：优先按 openDraft，首次失败时回退 lastTarget 重开详情 */
  function reloadOpenDraft(): void {
    const retryTarget =
      state.openDraft && state.openDraft.orgId ? state.openDraft : state.lastTarget
    if (retryTarget && retryTarget.orgId) {
      openTargetDetail(retryTarget).catch(function (error) {
        console.warn('[perf-v2-final] 评定详情重试失败:', error)
      })
    }
  }

  /** 保存/提交成功后的联动（旧 :715-730）：重拉列表并按 orgId 重开详情 */
  function refreshTargetsAndOpenDraft(orgId?: number | null): Promise<unknown> {
    const targetOrgId = orgId || (state.openDraft && state.openDraft.orgId)
    return loadTargets().then(function (parsed) {
      const items = (parsed as FinalTargetsParsed | undefined)?.items
      if (targetOrgId) {
        const updatedTarget = items
          ? items.find(function (item) {
              return item.orgId === targetOrgId
            })
          : null
        if (updatedTarget) {
          return openTargetDetail(updatedTarget)
        } else if (state.openDraft && state.openDraft.orgId === targetOrgId) {
          // 目标行已从列表消失（如已生效被后端摘除时）仍按 openDraft 重开
          return openTargetDetail(state.openDraft)
        }
      }
      return parsed
    })
  }

  /** 表单任一输入触发 dirty（旧 :731-733） */
  function onFormInputChanged(): void {
    state.isDrawerDirty = true
  }

  /** 抽屉关闭守卫（旧 :734-753，before-close）：dirty 时确认丢弃，关闭前递增 seq 使在途 GET 失效 */
  function handleDrawerClose(done: () => void): void {
    if (state.isDrawerDirty && !state.savingDraft && !state.submitting) {
      ElMessageBox.confirm('当前评定修改尚未保存，确认关闭吗？', '提示', {
        confirmButtonText: '确定关闭',
        cancelButtonText: '继续编辑',
        type: 'warning'
      })
        .then(function () {
          state.draftRequestSeq += 1
          state.isDrawerDirty = false
          state.openDraft = null
          state.lastTarget = null
          done()
        })
        .catch(function () {})
    } else {
      state.draftRequestSeq += 1
      state.isDrawerDirty = false
      state.openDraft = null
      state.lastTarget = null
      done()
    }
  }

  /**
   * 周期发现失败页面级兜底（T-0057 · DEFECT-03，对齐 useOfficialResultPage
   * recoverDiscoveryFailure）：T-0035 共享适配器成功处理器内的解析异常不进入其
   * 失败处理器（页面会卡「加载周期信息...」），此兜底对齐旧 mixin catch 行为
   * （旧 periodDiscoveryMixin.js:212-278：loading 复位、discovered 置真、error
   * 落地）；共享层已正确落 error 态时为幂等重设。
   */
  function recoverDiscoveryFailure(error: unknown) {
    const discovery = period.periodDiscovery
    if (!discovery.error) {
      discovery.loading = false
      discovery.discovered = true
      discovery.error = messageOf(error, '周期发现失败，请稍后重试')
    }
    console.warn('[perf-v2-final] 周期发现失败:', error)
  }

  /** 周期发现失败「重试」（旧 :533-535）：同样收敛未捕获拒绝 */
  function retryDiscovery(): void {
    period.loadDiscoveredPeriods().catch(function (error: unknown) {
      recoverDiscoveryFailure(error)
    })
  }

  /** 目标列表失败「重试/刷新」（DEFECT-03）：错误态由 targetsError 承载，止住未捕获拒绝 */
  function retryLoadTargets(): void {
    loadTargets().catch(function (error) {
      console.warn('[perf-v2-final] 目标列表重试失败:', error)
    })
  }

  /** 同页月/季切换（旧 :536-545）：失败映射权限文案或页面兜底文案 */
  function onHandlingTypeSwitch(periodType: string): Promise<unknown> {
    return period.switchHandlingPeriodType(periodType).catch(function (error) {
      // 新 core 下发 BusinessError{code,message,raw}：解 raw 后再喂旧谓词
      const preserved = preservedResultOf(error)
      if (isPermissionError(preserved)) {
        period.periodDiscovery.error = '无权限访问部门最终评定周期'
        return
      }
      period.periodDiscovery.error = pageErrorText(preserved, null, '切换考核周期失败，请稍后重试')
    })
  }

  // 门禁计算属性（与旧 computed 一一对应）
  const drawerTitle = computed(function () {
    if (!state.openDraft) return '部门最终评定'
    return '部门最终评定 - ' + state.openDraft.orgName
  })
  const isTargetReadOnlyForm = computed(function () {
    if (!state.openDraft) return true
    return isTargetReadOnly(state.openDraft, state.canSave)
  })
  const canSaveDraftButton = computed(function () {
    if (!state.openDraft) return false
    return canSaveDraftNow(
      state.openDraft,
      state.canSave,
      period.selectedPeriod,
      state.savingDraft || state.submitting
    )
  })
  const canSubmitFinalButton = computed(function () {
    if (!state.openDraft) return false
    return canSubmitFinalNow(
      state.openDraft,
      state.canSubmit,
      period.selectedPeriod,
      state.isDrawerDirty,
      state.savingDraft || state.submitting,
      state.openDraft.currentDraft
    )
  })
  const reviewRefreshInFlight = computed(function () {
    return state.targetsLoading || state.drawerLoading
  })
  const reviewRefreshFailed = computed(function () {
    return Boolean(state.targetsError || state.drawerError)
  })
  const reviewConfirmEnabled = computed(function () {
    return state.reviewRequired && !reviewRefreshInFlight.value && !reviewRefreshFailed.value
  })
  /** 选中周期展示标签（提交弹窗与页头共用） */
  const periodLabel = computed(function () {
    return formatHandlingPeriodLabel(period.selectedPeriod)
  })

  const commands = useFinalRatingCommands(state, {
    selectedPeriod: period.selectedPeriod,
    canSaveDraftButton: function () {
      return canSaveDraftButton.value
    },
    canSubmitFinalButton: function () {
      return canSubmitFinalButton.value
    },
    refreshTargetsAndOpenDraft: refreshTargetsAndOpenDraft
  })

  // 旧 created：仅当 canRead 才发起周期发现（无权限不发任何周期请求）
  // DEFECT-03（T-0057）：入口发现失败（如账号数据范围拒绝）落页面错误态 + 重试，
  // 绝不泄漏为未捕获 pageerror
  if (state.canRead) {
    period.loadDiscoveredPeriods().catch(function (error: unknown) {
      recoverDiscoveryFailure(error)
    })
  }

  return {
    state: state,
    ...period,
    drawerTitle: drawerTitle,
    isTargetReadOnlyForm: isTargetReadOnlyForm,
    canSaveDraftButton: canSaveDraftButton,
    canSubmitFinalButton: canSubmitFinalButton,
    reviewRefreshInFlight: reviewRefreshInFlight,
    reviewRefreshFailed: reviewRefreshFailed,
    reviewConfirmEnabled: reviewConfirmEnabled,
    periodLabel: periodLabel,
    loadTargets: loadTargets,
    retryLoadTargets: retryLoadTargets,
    openTargetDetail: openTargetDetail,
    openTargetDetailAction: openTargetDetailAction,
    reloadOpenDraft: reloadOpenDraft,
    refreshTargetsAndOpenDraft: refreshTargetsAndOpenDraft,
    retryDiscovery: retryDiscovery,
    onHandlingTypeSwitch: onHandlingTypeSwitch,
    handleDrawerClose: handleDrawerClose,
    onFormInputChanged: onFormInputChanged,
    ...commands
  }
}

export type FinalRatingPage = ReturnType<typeof useFinalRating>
