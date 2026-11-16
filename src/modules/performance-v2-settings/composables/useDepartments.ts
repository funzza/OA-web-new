/**
 * 部门考核设置页面主数据流 composable（T-0038 移植）
 *
 * 自旧 `src/views/performance/v2/departments/Departments.vue`（只读参照
 * 76d3468 基准）等价改写：本文件持有页面状态与派生计算、编辑器开合、周期
 * 切换守卫与整体重置；三路并发装载拆至 useDepartmentDataLoader.ts，互评
 * 数据流拆至 useDepartmentRelations.ts，编辑器提交管道拆至
 * useDepartmentEditor.ts。
 *
 * 行为要点（对照旧源码）：
 * - 权限（旧 :510-514）：perf:deptcfg:read/save，读权限才发起周期发现。
 * - canWriteSelectedPeriod（旧 :454-459）：平台授权 + !writeBlockedCode +
 *   hasValidPeriod + selectedPeriodWritable（周期域状态可写）。
 * - displayDepartments（旧 :465-471）：编辑草稿 override 后重新标记层级
 *   冲突；筛选 keyword 匹配 orgName/orgCode + state 四态（旧 :472-485）。
 * - 未知结果悬挂（旧 :537-555）：参与/考评人与互评任一 unknownCommand 存在
 *   时禁止切换周期；切换成功则整体重置（编辑器/写封锁/筛选/互评态）并重载。
 * - 周期发现（旧 mixin 职责由共享层承接）：options.discover 注入本模块
 *   discoverPeriods；api 层解析出完整 Result 信封，共享层 parsePeriodDiscovery
 *   双形态兼容（T-0043），直注入无需再包信封（旧双信封缺陷已修）。
 */
import { computed, ref, type Ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { usePermission } from '@/core/permission'
import { usePeriodDiscovery } from '@/modules/performance-shared'
import { discoverPeriods } from '@/api/performance-v2-settings'
import type { EvaluatorPerson } from '../models/department-shared'
import type { LogicalCommand, ParticipationDraft } from '../models/department-config-validate'
import {
  markHierarchyConflicts,
  schemeNameForVersion,
  type DepartmentConfigItem,
  type DepartmentSchemeRow,
  type DirectoryDetail,
  type DirectoryRow,
  type HierarchyOverride,
  type OrganizationNode
} from '../models/department-config-tree'
import {
  emptyFieldErrors,
  useDepartmentEditor,
  type DepartmentEditorMode
} from './useDepartmentEditor'
import { createDepartmentDataLoader } from './useDepartmentDataLoader'
import { createDepartmentRelations, type RelationMatrixExpose } from './useDepartmentRelations'

// 矩阵面板方法面（模板 ref 类型）转发给视图与测试
export type { RelationMatrixExpose }

/**
 * 周期展示文案（旧 :519-525 formatPeriodLabel）：label 优先，MONTHLY/
 * QUARTERLY 补类型后缀，其余原样 periodKey。
 */
export function formatPeriodLabel(
  period:
    | {
        label?: unknown
        periodType?: string | null
        periodKey?: string | null
      }
    | null
    | undefined
): string {
  if (!period) return ''
  if (period.label) return String(period.label)
  if (period.periodType === 'MONTHLY') return (period.periodKey || '') + '（月度）'
  if (period.periodType === 'QUARTERLY') return (period.periodKey || '') + '（季度）'
  return period.periodKey || ''
}

export interface UseDepartmentsOptions {
  /** 互评矩阵面板模板 ref（stale 分流后回调 showStaleDialog，旧 :736-740） */
  relationMatrixRef: Ref<RelationMatrixExpose | null>
}

export function useDepartments(options: UseDepartmentsOptions) {
  const route = useRoute()
  const { hasPermission } = usePermission()

  // ===== 权限（旧 :510-514 created；权限码与旧页逐字符一致） =====
  const canRead = ref(hasPermission('perf:deptcfg:read'))
  const canWrite = ref(hasPermission('perf:deptcfg:save'))

  // ===== 页面数据状态（旧 :399-412） =====
  const readPermissionDenied = ref(false)
  const pageLoading = ref(false)
  const loadError = ref<string | null>(null)
  const treeError = ref<string | null>(null)
  const schemeLoadError = ref<string | null>(null)
  const writeBlockedCode = ref<string | null>(null)
  const writeBlockedMessage = ref<string | null>(null)
  const configItems = ref<DepartmentConfigItem[]>([])
  const schemes = ref<DepartmentSchemeRow[]>([])
  const departments = ref<DirectoryRow[]>([])
  const organizationTree = ref<OrganizationNode | OrganizationNode[] | null>(null)
  const detailByOrgId = ref<Record<string, DirectoryDetail | null>>({})
  const activeView = ref<DepartmentEditorMode | 'relations'>('participation')
  const filters = ref({ keyword: '', state: '' })

  // ===== 编辑器可见态（旧 :413-421；提交管道状态在 useDepartmentEditor） =====
  const editorVisible = ref(false)
  const editorMode = ref<DepartmentEditorMode>('participation')
  const editorRow = ref<DirectoryRow | null>(null)
  const editorDraft = ref<ParticipationDraft | null>(null)
  const editorSeedDraft = ref<ParticipationDraft | null>(null)
  const editorSaving = ref(false)
  const editorErrors = ref<string[]>([])
  const editorFieldErrors = ref(emptyFieldErrors())
  const unknownCommand = ref<LogicalCommand | null>(null)

  /** 当前周期定位（CONFIG 页：取选中周期，hasValidPeriod 由调用方保证） */
  function currentPeriod(): { periodType: string; periodKey: string } {
    return {
      periodType: period.selectedPeriod.periodType as string,
      periodKey: period.selectedPeriod.periodKey as string
    }
  }

  // ===== 编辑器开合（旧 :802-829） =====
  function openEditor(
    row: DirectoryRow,
    mode: DepartmentEditorMode,
    seedDraft?: ParticipationDraft | null
  ): void {
    if (!row || !canEditRow(row)) return
    if (mode === 'evaluators' && !row.enabled) return
    editorMode.value = mode
    editorRow.value = row
    editorDraft.value = null
    editorSeedDraft.value = seedDraft || null
    editorErrors.value = []
    editorFieldErrors.value = emptyFieldErrors()
    unknownCommand.value = null
    editorVisible.value = true
  }

  function closeEditor(): void {
    editorVisible.value = false
    editorRow.value = null
    editorDraft.value = null
    editorSeedDraft.value = null
    editorErrors.value = []
    editorFieldErrors.value = emptyFieldErrors()
    editorSaving.value = false
  }

  function handleEditorDraftChange(draft: ParticipationDraft): void {
    editorDraft.value = draft
    // unknown 期间保留错误展示（旧 :823-829）
    if (!unknownCommand.value) {
      editorErrors.value = []
      editorFieldErrors.value = emptyFieldErrors()
    }
  }

  // ===== 周期切换守卫与整体重置（旧 :537-568） =====
  function beforePeriodChange(): boolean {
    if (unknownCommand.value || relations.relationUnknownCommand.value) {
      ElMessage.warning('保存结果仍未知，请先重试原请求或完成权威刷新')
      return false
    }
    return true
  }

  function onPeriodChanged(): void {
    if (unknownCommand.value || relations.relationUnknownCommand.value) {
      // 防御性二道检查（beforePeriodChange 已在 commit 前拦截，保守保留，旧 :545-548）
      ElMessage.warning('保存结果仍未知，不能切换考核周期')
      return
    }
    closeEditor()
    writeBlockedCode.value = null
    writeBlockedMessage.value = null
    filters.value = { keyword: '', state: '' }
    relations.resetRelationState()
    void dataLoader.loadPageData()
  }

  // ===== 周期发现（旧 mixin 职责由共享层承接，discover 注入本模块 api） =====
  const period = usePeriodDiscovery({
    // T-0043 横切修复：api 层 discoverPeriods 解析出完整 Result 信封
    // （httpClient.request → response.data，src/api/performance-v2-settings/
    // scheme.ts:54-72），共享层 parsePeriodDiscovery 现双形态兼容（剥壳载荷
    // 或信封），直注入即可。旧代码在此再 asEnvelope 包一层（双信封）曾导致
    // 解析抛「周期发现响应无效」，页面周期发现运行期必败，已移除。
    discover: discoverPeriods,
    route: route,
    unknownCommand: function () {
      return Boolean(unknownCommand.value || relations.relationUnknownCommand.value)
    },
    beforePeriodChange: beforePeriodChange,
    onPeriodChanged: onPeriodChanged
  })

  // ===== 页面数据装载（旧 :569-662,774-784，拆至 useDepartmentDataLoader） =====
  const dataLoader = createDepartmentDataLoader({
    hasValidPeriod: function () {
      return period.hasValidPeriod.value
    },
    currentPeriod: currentPeriod,
    getPeriodParams: function () {
      return period.getPeriodParams()
    },
    pageLoading: pageLoading,
    loadError: loadError,
    treeError: treeError,
    schemeLoadError: schemeLoadError,
    readPermissionDenied: readPermissionDenied,
    organizationTree: organizationTree,
    detailByOrgId: detailByOrgId,
    configItems: configItems,
    schemes: schemes,
    departments: departments
  })

  // ===== 互评关系数据流（旧 :431-443,663-773，拆至 useDepartmentRelations） =====
  const relations = createDepartmentRelations({
    hasValidPeriod: function () {
      return period.hasValidPeriod.value
    },
    currentPeriod: currentPeriod,
    departments: departments,
    writeBlockedCode: writeBlockedCode,
    writeBlockedMessage: writeBlockedMessage,
    relationMatrixRef: options.relationMatrixRef
  })

  // ===== 编辑器提交管道（旧 :830-993，拆至 useDepartmentEditor） =====
  const editor = useDepartmentEditor({
    selectedPeriod: period.selectedPeriod,
    schemes: schemes,
    departments: departments,
    configItems: configItems,
    organizationTree: organizationTree,
    detailByOrgId: detailByOrgId,
    editorVisible: editorVisible,
    editorMode: editorMode,
    editorRow: editorRow,
    editorDraft: editorDraft,
    editorSaving: editorSaving,
    editorErrors: editorErrors,
    editorFieldErrors: editorFieldErrors,
    unknownCommand: unknownCommand,
    schemeLoadError: schemeLoadError,
    writeBlockedCode: writeBlockedCode,
    writeBlockedMessage: writeBlockedMessage,
    pageLoading: pageLoading,
    loadError: loadError,
    closeEditor: closeEditor,
    openEditor: openEditor,
    reloadConfigOnly: dataLoader.reloadConfigOnly,
    schemeName: schemeName
  })

  // ===== 派生计算（旧 :446-509 computed） =====
  const canWriteSelectedPeriod = computed(function () {
    return (
      canWrite.value &&
      !writeBlockedCode.value &&
      period.hasValidPeriod.value &&
      period.selectedPeriodWritable.value
    )
  })

  const writeStateMessage = computed(function (): string {
    if (writeBlockedCode.value) return writeBlockedMessage.value || '当前周期只读'
    if (!canWrite.value) return '当前账号没有部门配置保存权限'
    return '当前周期只读'
  })

  /** 编辑草稿 override 后重新标记层级冲突（旧 :465-471） */
  const displayDepartments = computed(function (): DirectoryRow[] {
    let override: HierarchyOverride | null = null
    if (
      editorVisible.value &&
      editorMode.value === 'participation' &&
      editorRow.value &&
      editorDraft.value
    ) {
      override = { orgId: editorRow.value.orgId, enabled: editorDraft.value.enabled === true }
    }
    return markHierarchyConflicts(departments.value, override)
  })

  /** keyword 匹配 orgName/orgCode + state 四态（旧 :472-485） */
  const filteredDepartments = computed(function (): DirectoryRow[] {
    const keyword = filters.value.keyword.trim().toLowerCase()
    const state = filters.value.state
    return displayDepartments.value.filter(function (row) {
      const matchesKeyword =
        !keyword ||
        row.orgName.toLowerCase().indexOf(keyword) !== -1 ||
        String(row.orgCode || '')
          .toLowerCase()
          .indexOf(keyword) !== -1
      const matchesState =
        !state ||
        (state === 'enabled' && row.enabled) ||
        (state === 'unconfigured' && !row.persisted) ||
        (state === 'conflict' && row.conflictOrgIds.length > 0) ||
        (state === 'unavailable' && !row.selectable)
      return matchesKeyword && matchesState
    })
  })

  const summary = computed(function () {
    return {
      total: displayDepartments.value.length,
      enabled: displayDepartments.value.filter(function (row) {
        return row.enabled
      }).length,
      unconfigured: displayDepartments.value.filter(function (row) {
        return !row.persisted
      }).length,
      conflicts: displayDepartments.value.filter(function (row) {
        return row.conflictOrgIds.length > 0
      }).length
    }
  })

  const unknownDirectoryCount = computed(function (): number {
    return departments.value.filter(function (row) {
      return !row.directoryKnown
    }).length
  })

  const selectedPeriodValue = computed(function (): string {
    return period.hasValidPeriod.value
      ? (period.selectedPeriod.periodType || '') + '|' + (period.selectedPeriod.periodKey || '')
      : ''
  })

  // ===== 展示辅助（旧 :785-801） =====
  function schemeName(schemeId: unknown): string {
    // 持久化行的 schemeId 是启用版本 id，按 enabledVersionId 匹配（旧 :786-790）
    const name = schemeNameForVersion(schemes.value, schemeId)
    return name || '方案 ' + String(schemeId)
  }

  /** 考评人摘要（旧 :791-795）：≤2 人全列，>2 人前 2 名 + 等 N 人 */
  function evaluatorSummary(evaluators: EvaluatorPerson[]): string {
    const names = evaluators.map(function (item) {
      return item.name || '员工 ' + String(item.staffId)
    })
    if (names.length <= 2) return names.join('、')
    return names.slice(0, 2).join('、') + ' 等 ' + names.length + ' 人'
  }

  function canEditRow(row: DirectoryRow): boolean {
    return canWriteSelectedPeriod.value && row.selectable && !unknownCommand.value
  }

  function canEditEvaluators(row: DirectoryRow): boolean {
    return canEditRow(row) && row.enabled
  }

  function handlePeriodChange(value: string): void {
    if (!value) return
    const parts = value.split('|')
    period.applyPeriodFromDiscovery({ periodType: parts[0], periodKey: parts[1] })
  }

  function retryDiscovery(): void {
    void period.loadDiscoveredPeriods().catch(function () {})
  }

  // ===== created（旧 :510-514）：读权限才发起周期发现 =====
  if (canRead.value) void period.loadDiscoveredPeriods().catch(function () {})

  return {
    canRead,
    canWrite,
    periodDiscovery: period.periodDiscovery,
    selectedPeriod: period.selectedPeriod,
    periodReady: period.periodReady,
    noPeriodsAvailable: period.noPeriodsAvailable,
    hasValidPeriod: period.hasValidPeriod,
    selectedPeriodWritable: period.selectedPeriodWritable,
    selectedPeriodValue,
    handlePeriodChange,
    retryDiscovery,
    readPermissionDenied,
    pageLoading,
    loadError,
    treeError,
    schemeLoadError,
    writeBlockedCode,
    writeBlockedMessage,
    writeStateMessage,
    canWriteSelectedPeriod,
    unknownDirectoryCount,
    summary,
    loadPageData: dataLoader.loadPageData,
    reloadConfigOnly: dataLoader.reloadConfigOnly,
    departments,
    schemes,
    configItems,
    activeView,
    filters,
    filteredDepartments,
    schemeName,
    evaluatorSummary,
    canEditRow,
    canEditEvaluators,
    editorVisible,
    editorMode,
    editorRow,
    editorSeedDraft,
    editorSaving,
    editorErrors,
    editorFieldErrors,
    unknownCommand,
    openEditor,
    closeEditor,
    handleEditorDraftChange,
    submitEditor: editor.submitEditor,
    retryUnknownCommand: editor.retryUnknownCommand,
    refreshAfterUnknown: editor.refreshAfterUnknown,
    staleReview: editor.staleReview,
    staleDraftSummary: editor.staleDraftSummary,
    reviewLatestAfterStale: editor.reviewLatestAfterStale,
    relationLoading: relations.relationLoading,
    relationLoadError: relations.relationLoadError,
    relationPermissionDenied: relations.relationPermissionDenied,
    relationParticipants: relations.relationParticipants,
    relationItems: relations.relationItems,
    relationCompleteness: relations.relationCompleteness,
    relationVersion: relations.relationVersion,
    relationIsFirstCreate: relations.relationIsFirstCreate,
    relationSaving: relations.relationSaving,
    relationUnknownCommand: relations.relationUnknownCommand,
    relationLoaded: relations.relationLoaded,
    loadMutualRelations: relations.loadMutualRelations,
    handleRelationSave: relations.handleRelationSave,
    retryRelationUnknown: relations.retryRelationUnknown,
    refreshRelationUnknown: relations.refreshRelationUnknown,
    resetRelationState: relations.resetRelationState
  }
}

export type UseDepartmentsReturn = ReturnType<typeof useDepartments>
