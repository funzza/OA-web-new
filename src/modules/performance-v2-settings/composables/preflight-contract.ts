/**
 * 配置完整性检查 composable 的注入契约与返回面类型（T-0038）
 *
 * 自 usePreflight.ts 拆出（D18 max-lines 400 门禁）；行为实现见
 * usePreflight.ts。类型面与旧 Preflight.vue（只读参照 76d3468 基准）
 * script 主体 :247-636 的 data/computed/methods 一一对应。
 */

import type { ComputedRef, Ref } from 'vue'
import type {
  UsePeriodDiscoveryOptions,
  UsePeriodDiscoveryReturn
} from '@/modules/performance-shared'
import type {
  CycleDetailData,
  CycleDetailQuery,
  PreflightResultData as PreflightResultPayload
} from '@/api/performance-v2-settings'
import type {
  IssueGroup,
  PreflightResultData,
  RunStatusView as ResultRunStatusView,
  SummaryViewModel
} from '../models/completeness-groups'

/** 周期身份（periodType + periodKey 双键；宽松承接 null 的选中态） */
export interface PreflightPeriodRef {
  periodType?: string | null
  periodKey?: string | null
}

/** 完整性检查命令快照（重放期间不可变；幂等键单一来源，D17 收敛） */
export interface PreflightCommand {
  periodKey: string
  periodType: string
  expectedVersion: number | null
  idempotencyKey: string
}

/** 注入的完整性检查 api 面（签名同 @/api/performance-v2-settings 对应函数） */
export interface PreflightApi {
  getCycleDetail(periodKey: string, params?: CycleDetailQuery): Promise<CycleDetailData>
  runPreflight(
    periodKey: string,
    expectedVersion: number,
    idempotencyKey: string
  ): Promise<PreflightResultPayload>
}

/** 确认弹窗选项 */
export interface PreflightConfirmOptions {
  confirmButtonText?: string
  cancelButtonText?: string
  type?: 'warning' | 'info' | 'success' | 'error'
}

/** 确认弹窗注入面（结构兼容 ElMessageBox.confirm，便于单测注入 spy） */
export type PreflightConfirm = (
  message: string,
  title: string,
  options?: PreflightConfirmOptions
) => Promise<unknown>

/** 修复跳转注入面（旧 this.$router.push；页面传 router.push） */
export type PreflightNavigate = (location: {
  path: string
  query: Record<string, string | null>
}) => void

/** 注入选项 */
export interface UsePreflightOptions {
  /** 周期发现选项（discover 必填；route 等透传 usePeriodDiscovery） */
  discovery: Omit<UsePeriodDiscoveryOptions, 'beforePeriodChange' | 'onPeriodChanged'>
  /** 完整性检查 api（业务页注入自身 api 模块函数） */
  api: PreflightApi
  /** 确认弹窗（缺省 ElMessageBox.confirm；单测注入 spy） */
  confirm?: PreflightConfirm
  /** 修复跳转（缺省不跳转；页面传 router.push） */
  navigate?: PreflightNavigate
  /** 幂等键生成注入（缺省 api 层 generateIdempotencyKey） */
  generateIdempotencyKey?: () => string
}

/** usePreflight 返回面（旧 mixin 面 + 页面状态与方法） */
export interface UsePreflightReturn extends UsePeriodDiscoveryReturn {
  /** 页面读权限（perf:progress:read） */
  canRead: Ref<boolean>
  /** 执行权限（perf:preflight:run） */
  canRun: Ref<boolean>
  cycleLoading: Ref<boolean>
  cycleLoaded: Ref<boolean>
  cycleError: Ref<string | null>
  cycleErrorCode: Ref<string | null>
  cycleDetail: Ref<CycleDetailData | null>
  /** 周期聚合 version：expectedVersion 的唯一来源（旧 :453-454） */
  cycleVersion: Ref<number | null>
  isCycleFrozen: ComputedRef<boolean>
  /** 收窄到 el-tag 的 type 字面量联合 */
  cycleStatusTagType: ComputedRef<'warning' | 'success' | 'info'>
  cycleStatusLabel: ComputedRef<string>
  /** 收窄到 el-alert 的 type 字面量联合 */
  cycleErrorType: ComputedRef<'warning' | 'error'>
  /** 选择器绑定值（'periodType|periodKey'；set 空操作，由 handlePeriodChange 处理） */
  selectedPeriodValue: ComputedRef<string>
  preflightLoading: Ref<boolean>
  preflightResult: Ref<PreflightResultData | null>
  preflightResultPeriod: Ref<PreflightPeriodRef | null>
  preflightError: Ref<string | null>
  preflightErrorCode: Ref<string | null>
  unknownResultPending: Ref<boolean>
  hasCurrentResult: ComputedRef<boolean>
  resultStatus: ComputedRef<ResultRunStatusView>
  resultPeriodLabel: ComputedRef<string>
  resultCheckedAt: ComputedRef<string>
  resultSummary: ComputedRef<SummaryViewModel | null>
  resultGroups: ComputedRef<IssueGroup[]>
  resultIssueTotal: ComputedRef<number>
  resultBlockedSubjects: ComputedRef<number>
  resultBlockedObjects: ComputedRef<string>
  resultIdentityNote: ComputedRef<string>
  unresolvedItemLabel: string
  unresolvedIssueLabel: string
  /** 收窄到 el-alert 的 type 字面量联合 */
  preflightErrorType: ComputedRef<'warning' | 'error'>
  /** 选择器变更（旧 :405-412） */
  handlePeriodChange(value: string): void
  /** 发现错误重试（旧 :423-425） */
  retryDiscovery(): void
  /** 加载周期详情（旧 :427-475） */
  loadCycleDetail(): void
  /** 确认并执行检查（旧 :482-495） */
  confirmAndRunPreflight(): void
  /** 同参数同幂等键原样重放（旧 :553-589） */
  replayUnknownResult(): void
  /** PERF_STALE_VERSION：重置并重读周期（旧 :591-594） */
  handleStaleVersion(): void
  /** 清空检查态并作废在途请求（旧 :595-606） */
  resetPreflightState(): void
  /** 修复跳转：repairRoute 原样 push + query 携带当前周期（旧 :623-633） */
  navigateToRepair(target: { repairRoute?: string | null } | null | undefined): void
  /** 周期标签（旧 :394-399） */
  formatPeriodLabel(period: PreflightPeriodRef | null | undefined): string
}
