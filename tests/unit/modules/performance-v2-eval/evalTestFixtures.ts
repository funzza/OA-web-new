/**
 * 绩效 V2 考评域强类型测试夹具工厂（任务卡 T-0079 Slice C）
 *
 * 为 tests/unit/modules/performance-v2-eval/** 提供可复用的强类型 DTO、
 * 响应体与业务失败信封构造器，彻底消除单测中的暴力类型强转。
 */

import { reactive } from 'vue'
import type {
  CorrectionPreviewData,
  DepartmentHistoryData,
  DepartmentHistoryRow,
  OfficialResultRow,
  OfficialResultsData,
  PerfV2DiscoveredPeriod,
  PerfV2DiscoveryResult,
  PerfV2Period,
  ScoreAssignmentItem,
  ScoreAssignmentsData,
  SelfFormSaveBody,
  WithdrawPreviewData,
  WithdrawalTargetRow,
  WithdrawalTargetsData
} from '@/api/performance-v2-eval'
import { BusinessError } from '@/core/http'
import type { OaFailedResult } from '@/types/api'
import type { OfficialItemRow } from '@/modules/performance-v2-eval/composables/officialResultModel'
import type { OfficialResultPage } from '@/modules/performance-v2-eval/composables/useOfficialResultPage'
import type {
  ConfirmationProjection,
  PublishedDisplay
} from '@/modules/performance-v2-eval/composables/personalResultModel'

export const DEFAULT_EVAL_PERIOD: PerfV2Period = {
  periodType: 'MONTHLY',
  periodKey: '2026-09'
}

/** 构造强类型周期发现响应 PerfV2DiscoveryResult */
export function createDiscoveryResult(
  items: PerfV2DiscoveredPeriod[] = [{ periodType: 'MONTHLY', periodKey: '2026-09' }],
  serverDefault: PerfV2DiscoveredPeriod | null = items[0] ?? null
): PerfV2DiscoveryResult {
  return {
    code: 0,
    data: {
      items,
      serverDefault
    }
  }
}

/** 构造符合 T-0076 OaFailedResult 契约的保留失败 Result 信封 */
export function createPreservedFailedResult(
  reasonCode: string,
  message: string = '业务拒绝',
  details: unknown[] = []
): OaFailedResult {
  return {
    code: -1,
    message,
    data: { reasonCode, details }
  }
}

/** 构造新 core preserveResultError 形态的 BusinessError(raw=OaFailedResult) */
export function createPerfV2BusinessError(
  reasonCode: string,
  message: string = '业务拒绝',
  details: unknown[] = []
): BusinessError {
  const raw = createPreservedFailedResult(reasonCode, message, details)
  return new BusinessError(-1, message, raw)
}

/** 构造标准自评保存请求体 SelfFormSaveBody */
export function createSelfFormSaveBody(overrides?: Partial<SelfFormSaveBody>): SelfFormSaveBody {
  return {
    period: { ...DEFAULT_EVAL_PERIOD },
    templateVersion: 1,
    kpiItems: [],
    bonus: 0,
    bonusReason: null,
    deduction: 0,
    deductionReason: null,
    remark: null,
    expectedVersion: 1,
    ...overrides
  }
}

/** 构造强类型考核人评分任务行 ScoreAssignmentItem */
export function createScoreAssignmentItem(
  overrides?: Partial<ScoreAssignmentItem>
): ScoreAssignmentItem {
  return {
    staffId: 42,
    staffName: '张三',
    employeeFormState: 'SUBMITTED',
    employeeSubmittedAt: '2026-10-12T09:30:00',
    scoreCopyId: 7,
    status: 'DRAFT',
    expectedVersion: 3,
    requiredForCurrentSubmission: true,
    ...overrides
  }
}

/** 构造强类型考核人评分任务目录 ScoreAssignmentsData */
export function createScoreAssignmentsData(
  items: ScoreAssignmentItem[] = [createScoreAssignmentItem()],
  overrides?: Partial<Omit<ScoreAssignmentsData, 'items'>>
): ScoreAssignmentsData {
  return {
    assignmentSetVersion: '18446744073709551615',
    assignmentSetHash: 'set-hash-1',
    items,
    ...overrides
  }
}

/** 构造强类型部门正式结果历史行 DepartmentHistoryRow */
export function createDepartmentHistoryRow(
  overrides?: Partial<DepartmentHistoryRow>
): DepartmentHistoryRow {
  return {
    period: { periodType: 'MONTHLY', periodKey: '2026-08' },
    orgId: 12,
    orgName: '工程一部',
    status: 'EFFECTIVE',
    deptResultVersion: 3,
    versionNo: 2,
    regime: 'CURRENT',
    ...overrides
  }
}

/** 构造强类型部门正式结果历史页 DepartmentHistoryData */
export function createDepartmentHistoryData(
  items: DepartmentHistoryRow[] = [],
  overrides?: Partial<Omit<DepartmentHistoryData, 'items'>>
): DepartmentHistoryData {
  return {
    items,
    pageSize: 20,
    nextCursor: null,
    hasNext: false,
    ...overrides
  }
}

/** 构造强类型互评撤回目标行 WithdrawalTargetRow */
export function createWithdrawalTargetRow(
  overrides?: Partial<WithdrawalTargetRow>
): WithdrawalTargetRow {
  return {
    evaluatingOrgId: 11,
    evaluatingOrgName: '技术一部',
    evaluatorId: 22,
    evaluatorName: '考评人甲',
    batchId: 33,
    batchState: 'SUBMITTED',
    batchVersion: 7,
    deptPeriod: { id: 5, version: 9 },
    stageState: 'MUTUAL_OPEN',
    memberCount: 6,
    ...overrides
  }
}

/** 构造强类型互评撤回目标列表页 WithdrawalTargetsData */
export function createWithdrawalTargetsData(
  items: WithdrawalTargetRow[] = [createWithdrawalTargetRow()],
  overrides?: Partial<Omit<WithdrawalTargetsData, 'items'>>
): WithdrawalTargetsData {
  return {
    items,
    total: items.length,
    page: 1,
    pageSize: 50,
    hasNext: false,
    ...overrides
  }
}

/** 构造强类型互评撤回预览响应 WithdrawPreviewData */
export function createWithdrawPreviewData(
  overrides?: Partial<WithdrawPreviewData>
): WithdrawPreviewData {
  return {
    executable: true,
    reasonCode: null,
    scope: { evaluatingOrgId: 11, evaluatorId: 22 },
    sourceVersions: { deptPeriodVersion: 9, batchVersion: 7, currentItemVersions: [101, 102] },
    affectedCount: 2,
    deptCompletionStateBefore: 'IN_PROGRESS',
    previewAuthority: {
      ref: 'pv-1',
      action: 'MUTUAL_WITHDRAW',
      expiresAt: '2026-11-30'
    },
    safePostStateSummary: {
      batchStateAfter: 'DRAFT',
      deptCompletionStateAfter: null,
      withdrawnItemCount: 3,
      obligationGenerationAction: 'NONE'
    },
    ...overrides
  }
}

/** 构造强类型部门正式结果行 OfficialResultRow */
export function createOfficialResultRow(overrides?: Partial<OfficialResultRow>): OfficialResultRow {
  return {
    orgId: 101,
    orgName: '工程一部',
    levelCode: 'B',
    levelName: '良好',
    rawCoefficient: '1.0',
    category: '施工',
    streakCount: 3,
    comment: '稳健',
    status: 'EFFECTIVE',
    deptResultVersion: 7,
    versionNo: 2,
    mutualEvidence: { submittedCards: [], missingSources: [] },
    ...overrides
  }
}

/** 构造强类型部门正式结果列表页 OfficialResultsData */
export function createOfficialResultsData(
  items: OfficialResultRow[] = [createOfficialResultRow()],
  overrides?: Partial<Omit<OfficialResultsData, 'items'>>
): OfficialResultsData {
  return {
    items,
    total: items.length,
    page: 1,
    pageSize: Math.max(items.length, 1),
    hasNext: false,
    ...overrides
  }
}

/** 构造强类型更正预览响应 CorrectionPreviewData */
export function createCorrectionPreviewData(
  overrides?: Partial<CorrectionPreviewData>
): CorrectionPreviewData {
  return {
    executable: true,
    reasonCode: null,
    sourceVersions: {
      deptPeriodVersion: 42,
      sourceResultVersion: 7,
      streakVersion: 3,
      affectedEmployeeResultVersions: []
    },
    affectedSet: { affectedCount: 5 },
    publicationGroups: [],
    confirmations: [],
    hardLockConflictSummary: { lockedCount: 0, anyLocked: false },
    previewAuthority: { ref: 'auth-ref-1' },
    safePostStateSummary: { nextDeptResultVersion: 8, streakAfter: null },
    ...overrides
  }
}

/** 构造强类型确认投影 ConfirmationProjection */
export function createConfirmationProjection(
  overrides?: Partial<ConfirmationProjection>
): ConfirmationProjection {
  return {
    confirmationId: 55,
    roundNo: 1,
    status: 'PUBLISHED_PENDING_CONFIRMATION',
    confirmationDeadlineAt: null,
    interactionDeadlineAt: null,
    applicableDeadline: null,
    resultDataLocked: false,
    hardLockAt: null,
    confirmedAt: null,
    confirmedByStaffId: null,
    ...overrides
  }
}

/** 构造强类型个人已发布考核结果展示投影 PublishedDisplay */
export function createPublishedDisplay(overrides?: Partial<PublishedDisplay>): PublishedDisplay {
  return {
    resultId: 12,
    status: 'PUBLISHED_PENDING_CONFIRMATION',
    published: true,
    resultVersion: 99,
    resultRowVersion: 7,
    evaluators: [],
    weightedRawScore: null,
    personalGrade: null,
    personalScheme: null,
    personalCoefficient: null,
    department: null,
    comprehensiveReference: null,
    publishedAt: null,
    confirmation: createConfirmationProjection(),
    objections: [],
    actions: {
      canConfirm: true,
      canObject: true,
      deadline: '2026-11-05T18:00:00',
      closedReason: null
    },
    ...overrides
  }
}

/** 构造强类型 OfficialResultPage 响应式对象（供弹层组件表面单测直接注入，零强转） */
export function createFakeOfficialResultPage(
  defaultRow: OfficialItemRow,
  overrides?: Partial<OfficialResultPage>
): OfficialResultPage {
  const base: OfficialResultPage = {
    openItem: defaultRow,
    canRead: true,
    canCorrect: true,
    canPreviewButton: false,
    canExecuteButton: false,
    preview: null,
    previewRequest: null,
    previewSeq: 0,
    previewing: false,
    executing: false,
    reviewRequired: false,
    unknownCommand: null,
    officials: [defaultRow],
    officialsError: null,
    officialsLoading: false,
    drawerVisible: true,
    drawerLoading: false,
    drawerError: null,
    gradeOptions: [
      { code: 'A', name: '优秀', category: '', coefficient: '1.2', description: '' },
      { code: 'B', name: '良好', category: '', coefficient: '1.0', description: '' }
    ],
    gradeOptionsError: null,
    executeModal: { visible: false, confirmed: false },
    formLevelCode: '',
    formComment: '',
    formReason: '',
    selectedPeriod: { periodType: 'MONTHLY', periodKey: '2026-09' },
    hasValidPeriod: true,
    periodDiscovery: {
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
      discovered: true
    },
    periodReady: true,
    noPeriodsAvailable: false,
    selectedPeriodValue: 'MONTHLY|2026-09',
    drawerTitle: '部门正式结果 - ' + defaultRow.orgName,
    reviewRefreshInFlight: false,
    reviewRefreshFailed: false,
    reviewConfirmEnabled: false,
    loadOfficials: () => Promise.resolve(),
    openOfficialItem: () => Promise.resolve(null),
    resetCorrectionContext: () => {},
    clearMissingOfficialTarget: () => {},
    abandonPreviewRequest: () => {},
    discardPreviewAuthority: () => {},
    isActivePreviewSeq: () => true,
    isPreviewRequestCurrent: () => true,
    setDrawerVisible: () => {},
    setExecuteModalVisible: () => {},
    setExecuteConfirmed: () => {},
    setFormLevelCode: () => {},
    setFormComment: () => {},
    setFormReason: () => {},
    retryDiscovery: () => {},
    retryLoadOfficials: () => {},
    handlePeriodSelectChange: () => {},
    formatPeriodLabel: () => '2026-09 (月度)',
    formatGradeOptionLabel: (opt) => (opt && (opt.name || opt.code)) || '',
    reloadOpenItem: () => Promise.resolve(null),
    onCorrectionInputChanged: () => {},
    previewAction: () => undefined,
    openExecuteModalAction: () => {},
    confirmExecuteAction: () => undefined,
    retryUnknownCommand: () => undefined,
    acknowledgeReview: () => {},
    handleStaleCorrection: () => Promise.resolve(),
    refreshOfficialsAndOpenItem: () => Promise.resolve(),
    ...overrides
  }
  return reactive(base)
}
