/**
 * 配置完整性检查 composable（T-0038 移植）
 *
 * 自旧 `src/views/performance/v2/preflight/Preflight.vue` :247-636 的
 * script 主体（只读参照 76d3468 基准）等价改写：Vue 3 无 mixin，页面状态
 * 与方法收口进本 composable；周期发现/选择/守卫复用
 * `performance-shared/usePeriodDiscovery`（注入 discover，旧 mixin 职责
 * 不在本模块重复移植）；结果面板展示全部委托
 * `../models/completeness-groups`（地基已移植，不复制函数体）。
 * 注入契约与返回面类型拆至 ./preflight-contract（行数门禁）。
 *
 * 关键行为（行号均指旧 Preflight.vue）：
 * - 权限（:384-392）：canRead=perf:progress:read、canRun=perf:preflight:run，
 *   经 usePermission 按码判定，进入页面时一次性判定。
 * - 周期详情（:427-475）：getCycleDetail(periodKey,{periodType})；
 *   cycleVersion=data.version 是唯一 expectedVersion 来源（:453-454 注释，
 *   snapshotVersion 绝不替代）；单调 cycleRequestSeq 丢弃过期响应。
 * - 错误映射：PERF_PREFLIGHT_GLOBAL_BLOCKED→固定文案（:465-467）；周期选择
 *   器族（:613-621）→固定冻结引导（:470/:538-540）；其余 messageOf 兜底。
 * - 执行（:482-542）：确认弹窗后 runPreflight(periodKey, expectedVersion,
 *   idempotencyKey)，body 仅 {expectedVersion}（api 层承接，绝不附加
 *   runMode）；acceptCheckResponse（:549-551）只接受最新且周期仍选中的响应。
 * - 未知结果（:553-589）：命令快照不可变，同参数同幂等键原样重放；输入
 *   变更绝不复用旧键。PERF_STALE_VERSION（:591-594）重置并重读周期。
 * - D17 收敛：旧 :288-289 的 currentIdempotencyKey 与
 *   currentCommand.idempotencyKey 冗余双状态收敛为命令快照单一来源。
 */

import { computed, ref } from 'vue'
import { ElMessageBox } from 'element-plus'
import { usePermission } from '@/core/permission'
import {
  isUnknownResultError,
  messageOf,
  reasonOf,
  usePeriodDiscovery
} from '@/modules/performance-shared'
import type { CycleDetailData } from '@/api/performance-v2-settings'
import {
  UNRESOLVED_ITEM_LABEL,
  UNRESOLVED_ISSUE_LABEL,
  blockedObjectText,
  blockedSubjectTotal,
  checkedAtLabel,
  groupIssues,
  issueTotal,
  runStatusView,
  summaryView,
  unresolvedSubjectNote
} from '../models/completeness-groups'
import type {
  IssueGroup,
  PreflightResultData,
  RunStatusView as ResultRunStatusView,
  SummaryViewModel
} from '../models/completeness-groups'
import type {
  PreflightCommand,
  PreflightPeriodRef,
  UsePreflightOptions,
  UsePreflightReturn
} from './preflight-contract'

// 契约类型对外透传（preflight-contract.ts 仅含类型导出）
export * from './preflight-contract'

/** 周期选择器族固定引导文案（旧 :470/:539 与 :613-621 四码族配套） */
const PERIOD_SELECTOR_GUIDANCE = '该考核周期尚未建立或已不可用，请切换周期或联系管理员'

/** 周期选择器族 reason 码（旧 :613-621；与 shared PERIOD_SELECTOR 集合等值） */
const PERIOD_SELECTOR_REASONS = [
  'PERF_PERIOD_REQUIRED',
  'PERF_INVALID_PERIOD',
  'PERF_PERIOD_NOT_FOUND',
  'PERF_PERIOD_SELECTOR_INVALID'
]

/** Whether a stable reason code belongs to the missing/invalid period family（旧 :613-621）。 */
function isPeriodSelectorReason(code: string | null): boolean {
  return code !== null && PERIOD_SELECTOR_REASONS.indexOf(code) !== -1
}

/** Whether two period identities name the same period（旧 :400-404）。 */
function samePeriod(left: PreflightPeriodRef | null, right: PreflightPeriodRef | null): boolean {
  if (!left || !right) return false
  return left.periodType === right.periodType && left.periodKey === right.periodKey
}

/** 周期标签：月度/季度 + 空格 + periodKey（旧 :394-399，页面级文案）。 */
export function formatPeriodLabel(period: PreflightPeriodRef | null | undefined): string {
  if (!period || !period.periodType) return ''
  const typeLabel =
    period.periodType === 'MONTHLY'
      ? '月度'
      : period.periodType === 'QUARTERLY'
        ? '季度'
        : period.periodType
  return typeLabel + ' ' + period.periodKey
}

/** 生成 UUID v4 幂等键（旧 idempotencyKey.js 原算法；缺省注入用） */
function defaultGenerateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

/**
 * 配置完整性检查状态与方法（旧 script 主体 :247-636 的等价改写）。
 */
export function usePreflight(options: UsePreflightOptions): UsePreflightReturn {
  const generateKey = options.generateIdempotencyKey || defaultGenerateIdempotencyKey
  const confirmFn =
    options.confirm ||
    ((message: string, title: string, confirmOptions?: Record<string, unknown>) =>
      ElMessageBox.confirm(message, title, confirmOptions))

  // 权限（旧 :384-386，进入页面时一次性判定）
  const { hasPermission } = usePermission()
  const canRead = ref(hasPermission('perf:progress:read'))
  const canRun = ref(hasPermission('perf:preflight:run'))

  // 周期详情状态（旧 :274-280）
  const cycleLoading = ref(false)
  const cycleLoaded = ref(false)
  const cycleError = ref<string | null>(null)
  const cycleErrorCode = ref<string | null>(null)
  const cycleDetail = ref<CycleDetailData | null>(null)
  const cycleVersion = ref<number | null>(null)

  // 检查状态（旧 :282-290）
  const preflightLoading = ref(false)
  const preflightResult = ref<PreflightResultData | null>(null)
  const preflightResultPeriod = ref<PreflightPeriodRef | null>(null)
  const preflightError = ref<string | null>(null)
  const preflightErrorCode = ref<string | null>(null)
  const unknownResultPending = ref(false)

  // 命令快照：幂等键与参数的单一来源（旧 :289 currentCommand；:288 的
  // currentIdempotencyKey 冗余双状态按 D17 收敛，不再单设）
  let currentCommand: PreflightCommand | null = null
  // 单调请求序号（旧 :293-294；闭包内非响应式，行为等价）
  let checkRequestSeq = 0
  let cycleRequestSeq = 0

  /** 当前选中周期（调用点均在 hasValidPeriod 守卫内） */
  function currentSelectedPeriod(): { periodType: string; periodKey: string } {
    return {
      periodType: discovery.selectedPeriod.periodType as string,
      periodKey: discovery.selectedPeriod.periodKey as string
    }
  }

  // ===== 周期变更钩子（旧 :413-422） =====
  /** 上一周期结果在新周期加载前丢弃（旧 :414-418）。 */
  function onPeriodChanged(): void {
    resetPreflightState()
    loadCycleDetail()
  }

  /** 未知结果待定时禁止切换周期（旧 :419-422）。 */
  function beforePeriodChange(): boolean {
    return !unknownResultPending.value
  }

  const discovery = usePeriodDiscovery({
    ...options.discovery,
    beforePeriodChange,
    onPeriodChanged
  })

  // ===== 选择器（旧 :298-306、:405-412） =====
  const selectedPeriodValue = computed<string>({
    get: () => {
      const period = discovery.selectedPeriod
      if (!period.periodType) return ''
      return period.periodType + '|' + period.periodKey
    },
    set: () => {
      // 由 handlePeriodChange 处理
    }
  })

  function handlePeriodChange(value: string): void {
    if (unknownResultPending.value) return
    const parts = value.split('|')
    discovery.applyPeriodFromDiscovery({ periodType: parts[0], periodKey: parts[1] })
  }

  function retryDiscovery(): void {
    void discovery.loadDiscoveredPeriods().catch(function () {
      // 错误态由模板渲染
    })
  }

  // ===== 周期详情（旧 :427-475） =====
  function loadCycleDetail(): void {
    if (!discovery.hasValidPeriod.value) return
    const period = currentSelectedPeriod()
    const seq = cycleRequestSeq + 1
    cycleRequestSeq = seq
    cycleLoading.value = true
    cycleLoaded.value = false
    cycleError.value = null
    cycleErrorCode.value = null
    cycleDetail.value = null
    cycleVersion.value = null
    resetPreflightState()

    options.api.getCycleDetail(period.periodKey, { periodType: period.periodType }).then(
      function (data) {
        if (seq !== cycleRequestSeq || !samePeriod(period, discovery.selectedPeriod)) return
        cycleDetail.value = data
        // ONLY the cycle aggregate version is used as expectedVersion（旧 :453-454）
        cycleVersion.value = typeof data.version === 'number' ? data.version : null
        cycleLoaded.value = true
        cycleLoading.value = false
      },
      function (error: unknown) {
        if (seq !== cycleRequestSeq || !samePeriod(period, discovery.selectedPeriod)) return
        cycleLoading.value = false
        cycleLoaded.value = false
        cycleErrorCode.value = reasonOf(error) || 'UNKNOWN'
        if (cycleErrorCode.value === 'PERF_PREFLIGHT_GLOBAL_BLOCKED') {
          // Settings-missing gate：总体配置未保存前检查不可用（旧 :462-467）
          cycleError.value = '未保存总体配置前，配置完整性检查不可用。请先保存总体配置后重试'
        } else if (isPeriodSelectorReason(cycleErrorCode.value)) {
          // 周期缺失/不可用给冻结的可操作引导，选择器仍可切换（旧 :468-470）
          cycleError.value = PERIOD_SELECTOR_GUIDANCE
        } else {
          cycleError.value = messageOf(error)
        }
      }
    )
  }

  // ===== 执行检查（旧 :482-542） =====
  function confirmAndRunPreflight(): void {
    const version = cycleVersion.value
    confirmFn(
      '确认对该周期执行一次完整的配置完整性检查？系统将基于当前配置检查全部员工与部门。',
      '配置完整性检查',
      { confirmButtonText: '确认执行', cancelButtonText: '取消', type: 'info' }
    ).then(
      function () {
        executePreflight(version)
      },
      function () {
        // 用户取消
      }
    )
  }

  function executePreflight(expectedVersion: number | null): void {
    const idempotencyKey = generateKey()
    const period = currentSelectedPeriod()
    const seq = checkRequestSeq + 1
    checkRequestSeq = seq
    currentCommand = {
      periodKey: period.periodKey,
      periodType: period.periodType,
      expectedVersion: expectedVersion,
      idempotencyKey: idempotencyKey
    }
    preflightLoading.value = true
    preflightError.value = null
    preflightErrorCode.value = null
    preflightResult.value = null
    preflightResultPeriod.value = null
    unknownResultPending.value = false

    options.api.runPreflight(period.periodKey, expectedVersion as number, idempotencyKey).then(
      function (data) {
        if (!acceptCheckResponse(seq, period)) return
        preflightLoading.value = false
        preflightResult.value = data as PreflightResultData
        preflightResultPeriod.value = period
        currentCommand = null
      },
      function (error: unknown) {
        if (!acceptCheckResponse(seq, period)) return
        preflightLoading.value = false
        if (isUnknownResultError(error)) {
          // 未知结果：保留不可变命令快照供同键重放（旧 :529-533）
          unknownResultPending.value = true
          return
        }
        // 已知业务错误：清命令快照（旧 :534-540）
        currentCommand = null
        applyCheckError(error)
      }
    )
  }

  /** 已知业务错误的文案分流（旧 :537-540）。 */
  function applyCheckError(error: unknown): void {
    preflightErrorCode.value = reasonOf(error) || 'UNKNOWN'
    preflightError.value = isPeriodSelectorReason(preflightErrorCode.value)
      ? PERIOD_SELECTOR_GUIDANCE
      : messageOf(error)
  }

  /**
   * 仅当请求仍最新且周期仍选中才接受答案（旧 :543-551）：乱序或跨周期答案
   * 静默丢弃，既不能覆盖活动视图，也不会张冠李戴到别的周期名下。
   */
  function acceptCheckResponse(
    seq: number,
    period: { periodType: string; periodKey: string }
  ): boolean {
    return seq === checkRequestSeq && samePeriod(period, discovery.selectedPeriod)
  }

  /** 以完全相同的 method/path/scope/payload/key 原样重放（旧 :552-589）。 */
  function replayUnknownResult(): void {
    if (!currentCommand) return
    const cmd = currentCommand
    const period = { periodType: cmd.periodType, periodKey: cmd.periodKey }
    const seq = checkRequestSeq + 1
    checkRequestSeq = seq
    preflightLoading.value = true
    unknownResultPending.value = false
    preflightError.value = null
    preflightErrorCode.value = null

    options.api.runPreflight(cmd.periodKey, cmd.expectedVersion as number, cmd.idempotencyKey).then(
      function (data) {
        if (!acceptCheckResponse(seq, period)) return
        preflightLoading.value = false
        preflightResult.value = data as PreflightResultData
        preflightResultPeriod.value = period
        currentCommand = null
      },
      function (error: unknown) {
        if (!acceptCheckResponse(seq, period)) return
        preflightLoading.value = false
        if (isUnknownResultError(error)) {
          unknownResultPending.value = true
          return
        }
        currentCommand = null
        applyCheckError(error)
      }
    )
  }

  /** PERF_STALE_VERSION：重置并重读周期，要求重新确认（旧 :590-594）。 */
  function handleStaleVersion(): void {
    resetPreflightState()
    loadCycleDetail()
  }

  /** 作废在途请求使其答案永不被接受，再清空检查态（旧 :595-606）。 */
  function resetPreflightState(): void {
    checkRequestSeq += 1
    preflightLoading.value = false
    preflightResult.value = null
    preflightResultPeriod.value = null
    preflightError.value = null
    preflightErrorCode.value = null
    unknownResultPending.value = false
    currentCommand = null
  }

  // ===== 修复跳转（旧 :622-633） =====
  function navigateToRepair(target: { repairRoute?: string | null } | null | undefined): void {
    const route = target && target.repairRoute
    if (!route || !options.navigate) return
    options.navigate({
      path: route,
      query: {
        periodType: discovery.selectedPeriod.periodType,
        periodKey: discovery.selectedPeriod.periodKey
      }
    })
  }

  // ===== 计算属性（旧 :307-382） =====
  const isCycleFrozen = computed(
    () => Boolean(cycleDetail.value) && cycleDetail.value?.status === 'FROZEN'
  )

  /** 周期状态 tag 类型（收窄到 el-tag 的 type 字面量联合） */
  const cycleStatusTagType = computed<'warning' | 'success' | 'info'>(() => {
    if (!cycleDetail.value) return 'info'
    switch (cycleDetail.value.status) {
      case 'INCOMPLETE':
        return 'warning'
      case 'READY':
        return 'success'
      default:
        return 'info'
    }
  })

  const cycleStatusLabel = computed<string>(() => {
    if (!cycleDetail.value) return ''
    switch (cycleDetail.value.status) {
      case 'INCOMPLETE':
        return '待完善配置'
      case 'READY':
        return '配置就绪'
      case 'FROZEN':
        return '已冻结'
      default:
        return '未知状态'
    }
  })

  /** 错误告警类型（收窄到 el-alert 的 type 字面量联合） */
  const cycleErrorType = computed<'warning' | 'error'>(() =>
    cycleErrorCode.value === 'PERF_PERIOD_FROZEN' || cycleErrorCode.value === 'PERF_HARD_LOCKED'
      ? 'warning'
      : 'error'
  )

  /** 检查错误告警类型（收窄到 el-alert 的 type 字面量联合） */
  const preflightErrorType = computed<'warning' | 'error'>(() => {
    const code = preflightErrorCode.value
    if (code === 'PERF_STALE_VERSION') return 'warning'
    if (code === 'PERF_PERIOD_FROZEN' || code === 'PERF_HARD_LOCKED') return 'warning'
    return 'error'
  })

  // 结果只在属于仍选中的周期时展示（旧 :332-340）
  const hasCurrentResult = computed(
    () =>
      Boolean(preflightResult.value) &&
      samePeriod(preflightResultPeriod.value, discovery.selectedPeriod)
  )

  const resultStatus = computed<ResultRunStatusView>(() =>
    runStatusView(preflightResult.value ? preflightResult.value.status : null)
  )

  const resultPeriodLabel = computed<string>(() =>
    preflightResultPeriod.value ? formatPeriodLabel(preflightResultPeriod.value) : ''
  )

  const resultCheckedAt = computed<string>(() =>
    checkedAtLabel(preflightResult.value ? preflightResult.value.checkedAt : null)
  )

  const resultSummary = computed<SummaryViewModel | null>(() =>
    preflightResult.value ? summaryView(preflightResult.value) : null
  )

  const resultGroups = computed<IssueGroup[]>(() =>
    preflightResult.value ? groupIssues(preflightResult.value.issues) : []
  )

  const resultIssueTotal = computed<number>(() => issueTotal(resultGroups.value))

  const resultBlockedSubjects = computed<number>(() =>
    preflightResult.value ? blockedSubjectTotal(preflightResult.value) : 0
  )

  const resultBlockedObjects = computed<string>(() =>
    preflightResult.value ? blockedObjectText(preflightResult.value.subjects) : ''
  )

  const resultIdentityNote = computed<string>(() => unresolvedSubjectNote())

  return {
    ...discovery,
    canRead,
    canRun,
    cycleLoading,
    cycleLoaded,
    cycleError,
    cycleErrorCode,
    cycleDetail,
    cycleVersion,
    isCycleFrozen,
    cycleStatusTagType,
    cycleStatusLabel,
    cycleErrorType,
    selectedPeriodValue,
    preflightLoading,
    preflightResult,
    preflightResultPeriod,
    preflightError,
    preflightErrorCode,
    unknownResultPending,
    hasCurrentResult,
    resultStatus,
    resultPeriodLabel,
    resultCheckedAt,
    resultSummary,
    resultGroups,
    resultIssueTotal,
    resultBlockedSubjects,
    resultBlockedObjects,
    resultIdentityNote,
    unresolvedItemLabel: UNRESOLVED_ITEM_LABEL,
    unresolvedIssueLabel: UNRESOLVED_ISSUE_LABEL,
    preflightErrorType,
    handlePeriodChange,
    retryDiscovery,
    loadCycleDetail,
    confirmAndRunPreflight,
    replayUnknownResult,
    handleStaleVersion,
    resetPreflightState,
    navigateToRepair,
    formatPeriodLabel
  }
}
