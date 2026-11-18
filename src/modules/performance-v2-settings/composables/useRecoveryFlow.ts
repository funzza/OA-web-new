/**
 * 发布组周期恢复 composable（T-0038 G7 移植）。
 *
 * 对照旧 `src/views/performance/v2/publicationGroups/PublicationGroups.vue`
 * （只读参照 76d3468 基准）恢复段状态/编排 :918-965、:1044-1134、
 * :1787-1934 与 :2148-2240、:2374-2411：
 * - 目标期专用 HISTORY 发现（旧 :858/:1801-1826），recoverySeq 防串扰：
 *   过期响应整包丢弃，只有属主轮次释放闸门/回填状态；
 * - 种子草案 50/页全量翻页（旧 :860/:1899-1934）：草案来自完整列表，绝不
 *   只取第一页；
 * - 预览/执行命令管道在 useRecoveryCommands（内部分解，行为一致）；草案
 *   行纯助手在 models/recovery-draft；
 * - 草案任何变更即失配需重预览（模型 recoveryPreviewMatchesDraft 的 JSON
 *   快照比较语义，保持旧实现）；已成功执行的结果保持展示并锁定。
 * API 注入返回新 api 层已解包 data（形状与旧信封 data 一致）。
 */
import { computed, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { generateIdempotencyKey as defaultGenerateKey } from '@/api/performance-v2-settings'
import type {
  DiscoverPeriodsQuery,
  MemberCandidatesQuery,
  PublicationGroupItem,
  PublicationGroupPageData,
  PublicationGroupQuery,
  PublisherCandidatesQuery,
  RecoveryExecuteBody,
  RecoveryExecuteData,
  RecoveryPreviewBody
} from '@/api/performance-v2-settings'
import { isPermissionError, messageOf, preservedResultOf } from '@/modules/performance-shared'
import {
  recoveryPreviewMatchesDraft,
  type RecoveryPreviewModel,
  type RecoveryPreviewRequestSnapshot
} from '../models/publication-group-recovery'
import {
  createEmptyDraftRow,
  recoveryGroupFromListRow,
  type RecoveryDraftRow
} from '../models/recovery-draft'
import { useRecoveryCandidateArea } from './useRecoveryCandidateArea'
import {
  createRecoveryCommands,
  type RecoveryCommandsPipeline,
  type RecoveryConfirmBox,
  type RecoveryMessager
} from './useRecoveryCommands'

/** 恢复目标期专用发现 entryClass（旧 :858） */
export const RECOVERY_DISCOVERY_ENTRY_CLASS = 'HISTORY'
/** 种子草案页大小（旧 :860） */
export const RECOVERY_SEED_PAGE_SIZE = 50

/**
 * 恢复依据（referencedAs）的业务文案映射（旧 :1781-1786 逐字承接）。
 * T-0038 verify build 缺口补齐：RecoveryPreviewPanel.vue:54/:121 按旧
 * :755 的调用形状引用本函数，交付时漏写导出实现（本函数为纯映射，无
 * 行为分歧空间）；旧 :1775-1780 注释口径：恢复是已合入后端路由上的独立
 * 管理动作，绝不复用普通编辑器状态。
 */
export function formatRecoveryReference(via: unknown): string {
  if (via === 'config') return '配置'
  if (via === 'member') return '成员'
  if (via === 'result') return '结果'
  return '-'
}

/** 目标期发现项（周期身份必在，旧 :1813-1815 过滤后的形状） */
export interface RecoveryPeriodOption {
  periodType: string
  periodKey: string
  periodStatus?: string | null
  configWritable?: boolean | null
  label?: string | null
}

/** 注入选项 */
export interface UseRecoveryFlowOptions {
  api: {
    discoverPeriods: (params?: DiscoverPeriodsQuery) => Promise<unknown>
    listPublicationGroups: (params: PublicationGroupQuery) => Promise<PublicationGroupPageData>
    listMemberCandidates: (params: MemberCandidatesQuery) => Promise<unknown>
    listPublisherCandidates: (params?: PublisherCandidatesQuery) => Promise<unknown>
    previewPublicationGroupRecovery: (body: RecoveryPreviewBody) => Promise<unknown>
    executePublicationGroupRecovery: (body: RecoveryExecuteBody, key?: string) => Promise<unknown>
  }
  /** 执行成功后的列表重载（旧 self.loadList() :2327/:2358） */
  onLoadList: () => void
  /** 幂等键注入（缺省走 api 层 generateIdempotencyKey） */
  generateIdempotencyKey?: () => string
  /** 提示注入（缺省 ElMessage） */
  message?: RecoveryMessager
  /** 确认框注入（缺省 ElMessageBox.confirm） */
  confirm?: RecoveryConfirmBox
}

/** useRecoveryFlow 返回面（reactive 门面） */
export type RecoveryFlowController = ReturnType<typeof useRecoveryFlow>

export function useRecoveryFlow(options: UseRecoveryFlowOptions) {
  const messager = options.message || ElMessage
  const confirmBox: RecoveryConfirmBox =
    options.confirm ||
    function (message, title, opts) {
      return ElMessageBox.confirm(message, title, opts) as Promise<unknown>
    }
  const generateKey = options.generateIdempotencyKey || defaultGenerateKey

  // ===== 弹窗与轮次（旧 data :918-965） =====
  const visible = ref(false)
  const seq = ref(0)
  const periodLoading = ref(false)
  const periods = ref<RecoveryPeriodOption[]>([])
  const periodValue = ref('')
  const periodLoadFailed = ref(false)
  const draft = ref<RecoveryDraftRow[]>([])
  const draftLoading = ref(false)
  const activeGroupIdx = ref(0)
  const errors = ref<string[]>([])
  const errorText = ref<string | null>(null)
  const previewing = ref(false)
  const preview = ref<RecoveryPreviewModel | null>(null)
  const previewRequest = ref<RecoveryPreviewRequestSnapshot | null>(null)
  const executing = ref(false)
  const result = ref<RecoveryExecuteData | null>(null)
  const unknownCommand = ref<{ body: RecoveryExecuteBody; idempotencyKey: string } | null>(null)
  const unknownPending = ref(false)

  // ===== 计算属性（旧 :1044-1134） =====
  const hasRecoveryPeriod = computed(function () {
    const parts = periodValue.value ? periodValue.value.split('|') : []
    return parts.length === 2 && Boolean(parts[0]) && Boolean(parts[1])
  })
  const recoveryPeriod = computed(function () {
    const parts = periodValue.value ? periodValue.value.split('|') : []
    if (parts.length !== 2 || !parts[0] || !parts[1]) return null
    return { periodType: parts[0], periodKey: parts[1] }
  })
  /** 任一恢复请求在途即冻结整弹窗（旧 :1058-1061） */
  const recoveryBusy = computed(
    () =>
      periodLoading.value ||
      draftLoading.value ||
      previewing.value ||
      executing.value ||
      unknownPending.value
  )
  /** busy 或已成功执行时草案锁定（旧 :1063-1065） */
  const recoveryLocked = computed(() => recoveryBusy.value || Boolean(result.value))
  const activeGroup = computed(() => draft.value[activeGroupIdx.value] || null)
  const activeGroupPublishers = computed(() =>
    activeGroup.value ? activeGroup.value.publisherIds : []
  )
  const activeGroupMembers = computed(() => (activeGroup.value ? activeGroup.value.staffIds : []))
  /** 预览可对任意已选期的非空草案请求（旧 :1116-1119） */
  const recoveryCanPreview = computed(
    () => hasRecoveryPeriod.value && !recoveryBusy.value && !result.value && draft.value.length > 0
  )
  /** 已签发预览仍匹配未动过的草案（旧 :1121-1127，JSON 快照比较保持旧语义） */
  const recoveryPreviewMatches = computed(function () {
    return recoveryPreviewMatchesDraft(previewRequest.value, recoveryPeriod.value, draft.value)
  })
  /** 执行要求可执行、未过期的预览绑定当前草案（旧 :1129-1134） */
  const recoveryCanExecute = computed(function () {
    const current = preview.value
    return (
      !recoveryBusy.value &&
      !result.value &&
      Boolean(current && current.executable && current.previewAuthority) &&
      recoveryPreviewMatches.value
    )
  })

  // ===== 目标期候选区（useRecoveryCandidateArea，内部分解） =====
  const area = useRecoveryCandidateArea({
    seq: seq,
    recoveryPeriod: recoveryPeriod,
    activeGroup: activeGroup,
    recoveryLocked: recoveryLocked,
    onDraftChanged: function () {
      recoveryDraftChanged()
    },
    fetchMemberCandidates: function (period, page, pageSize) {
      return options.api.listMemberCandidates({
        periodType: period.periodType,
        periodKey: period.periodKey,
        page: page,
        pageSize: pageSize
      })
    },
    fetchPublisherCandidates: function (page, pageSize) {
      return options.api.listPublisherCandidates({ page: page, pageSize: pageSize })
    }
  })

  // ===== 目标期发现（旧 :1801-1826） =====
  function retryRecoveryPeriods(): Promise<unknown> {
    const round = ++seq.value
    periodValue.value = ''
    periodLoading.value = true
    periodLoadFailed.value = false
    return options.api.discoverPeriods({ entryClass: RECOVERY_DISCOVERY_ENTRY_CLASS }).then(
      function (envelope) {
        // 迟到的发现响应绝不串入新一轮弹窗（旧 :1811）
        if (round !== seq.value) return null
        const data = ((envelope as { data?: { items?: unknown } } | null)?.data || {}) as {
          items?: unknown
        }
        periods.value = (Array.isArray(data.items) ? data.items : []).filter(function (item) {
          const record = item as RecoveryPeriodOption | null
          return Boolean(record && record.periodType && record.periodKey)
        }) as RecoveryPeriodOption[]
        periodLoading.value = false
        return periods.value
      },
      function (error) {
        if (round !== seq.value) return null
        periodLoading.value = false
        periodLoadFailed.value = true
        errorText.value = isPermissionError(preservedResultOf(error))
          ? '无权限读取考核周期'
          : messageOf(error, '读取考核周期失败，请稍后重试')
        return null
      }
    )
  }

  /** 弹窗打开（守卫在视图层）：旧 :1798-1799 的 visible + retryRecoveryPeriods */
  function openDialog(): void {
    visible.value = true
    retryRecoveryPeriods()
  }

  // ===== 换期与草案（旧 :1827-1934） =====
  function invalidateRecoveryPreview(): void {
    preview.value = null
    previewRequest.value = null
  }

  /** 草案任何变更即失效预览；已成功执行的结果保持展示并锁定（旧 :1855-1859） */
  function recoveryDraftChanged(): void {
    if (!result.value) invalidateRecoveryPreview()
  }

  /** 换期：失效预览并重建草案与候选（旧 :1827-1850） */
  function handleRecoveryPeriodChange(): Promise<unknown> {
    invalidateRecoveryPreview()
    result.value = null
    errors.value = []
    errorText.value = null
    draft.value = []
    activeGroupIdx.value = 0
    area.resetStreams()
    if (!hasRecoveryPeriod.value) return Promise.resolve()
    // 一次弹窗轮次拥有全部三路加载；响应互不串扰（旧 :1840-1849）
    const round = ++seq.value
    return Promise.all([
      loadRecoverySeedGroups(round),
      area.memberStream.loadFirst(),
      area.publisherStream.loadFirst()
    ]).then(function () {
      return null
    })
  }

  /** 种子草案：50/页全量翻页（旧 :1899-1934） */
  function loadRecoverySeedGroups(round: number): Promise<unknown> {
    const period = recoveryPeriod.value as { periodType: string; periodKey: string }
    let accumulated: PublicationGroupItem[] = []
    function fetchPage(page: number): Promise<unknown> {
      return options.api
        .listPublicationGroups({
          periodType: period.periodType,
          periodKey: period.periodKey,
          page: page,
          pageSize: RECOVERY_SEED_PAGE_SIZE
        })
        .then(function (envelope) {
          // 过期轮次丢弃（旧 :1911）
          if (round !== seq.value) return null
          const data = (envelope || {}) as PublicationGroupPageData
          accumulated = accumulated.concat(data.items || [])
          if (data.hasNext === true) {
            // 保留每一页事实：草案种子来自完整列表（旧 :1914-1918）
            return fetchPage(page + 1)
          }
          draft.value = accumulated.map(function (row) {
            return recoveryGroupFromListRow(row)
          })
          activeGroupIdx.value = 0
          draftLoading.value = false
          return draft.value
        })
    }
    draftLoading.value = true
    return fetchPage(1).catch(function (error) {
      if (round !== seq.value) return null
      draftLoading.value = false
      errorText.value = isPermissionError(preservedResultOf(error))
        ? '无权限读取目标期发布组'
        : messageOf(error, '读取目标期发布组失败，请稍后重试')
      return null
    })
  }

  // ===== 组与选择动作（旧 :2148-2240；纯助手在 models/recovery-draft） =====
  function selectRecoveryGroup(index: number): void {
    activeGroupIdx.value = index
  }

  function addRecoveryGroup(): void {
    if (recoveryLocked.value) return
    draft.value.push(createEmptyDraftRow())
    activeGroupIdx.value = draft.value.length - 1
    recoveryDraftChanged()
  }

  function removeRecoveryGroup(): void {
    if (recoveryLocked.value || !draft.value.length) return
    draft.value.splice(activeGroupIdx.value, 1)
    activeGroupIdx.value = Math.min(activeGroupIdx.value, Math.max(draft.value.length - 1, 0))
    recoveryDraftChanged()
  }

  // ===== 预览/执行命令管道（useRecoveryCommands，行为见其文件头） =====
  const pipeline: RecoveryCommandsPipeline = createRecoveryCommands({
    api: {
      previewPublicationGroupRecovery: options.api.previewPublicationGroupRecovery,
      executePublicationGroupRecovery: options.api.executePublicationGroupRecovery
    },
    options: { onLoadList: options.onLoadList },
    messager: messager,
    confirmBox: confirmBox,
    generateKey: generateKey,
    seq: seq,
    recoveryPeriod: recoveryPeriod,
    draft: draft,
    errors: errors,
    errorText: errorText,
    previewing: previewing,
    preview: preview,
    previewRequest: previewRequest,
    executing: executing,
    result: result,
    unknownCommand: unknownCommand,
    unknownPending: unknownPending,
    recoveryCanPreview: recoveryCanPreview,
    recoveryCanExecute: recoveryCanExecute,
    invalidateRecoveryPreview: invalidateRecoveryPreview
  })

  // ===== 关闭与复位（旧 :2374-2411） =====
  function closeRecoveryDialog(): void {
    visible.value = false
  }

  /** 关闭守卫：unknown 未决必须先处理；在途执行/预览禁止关闭（旧 :2378-2388） */
  function handleRecoveryClose(): boolean {
    if (unknownPending.value) {
      messager.warning('恢复结果未确认，请先使用相同参数重试')
      return false
    }
    if (executing.value || previewing.value) {
      messager.warning('正在执行，请稍候')
      return false
    }
    return true
  }

  /** 关闭动画后全量复位（守卫保证 unknown 态到不了这里，旧 :2389-2411） */
  function resetRecoveryState(): void {
    seq.value++
    periodValue.value = ''
    periodLoading.value = false
    periods.value = []
    periodLoadFailed.value = false
    draft.value = []
    draftLoading.value = false
    activeGroupIdx.value = 0
    errors.value = []
    errorText.value = null
    previewing.value = false
    preview.value = null
    previewRequest.value = null
    executing.value = false
    result.value = null
    unknownCommand.value = null
    unknownPending.value = false
    area.resetStreams()
  }

  /** 目标期回写（组件经方法写入而非直改 prop 内属性） */
  function setPeriodValue(value: string): void {
    periodValue.value = String(value ?? '')
  }

  /** 当前组名回写并触发草案变更（旧 :580-587 的 v-model + @input） */
  function setActiveGroupName(value: string): void {
    const group = activeGroup.value
    if (!group || recoveryLocked.value) return
    group.name = String(value ?? '')
    recoveryDraftChanged()
  }

  return reactive({
    visible,
    seq,
    periodLoading,
    periods,
    periodValue,
    periodLoadFailed,
    draft,
    draftLoading,
    activeGroupIdx,
    errors,
    errorText,
    previewing,
    preview,
    previewRequest,
    executing,
    result,
    unknownCommand,
    unknownPending,
    recoveryBusy,
    recoveryLocked,
    hasRecoveryPeriod,
    recoveryPeriod,
    activeGroup,
    activeGroupPublishers,
    activeGroupMembers,
    memberStream: area.memberStream,
    publisherStream: area.publisherStream,
    activeGroupPublisherRows: area.activeGroupPublisherRows,
    activeGroupMemberRows: area.activeGroupMemberRows,
    displayPublisherRows: area.displayPublisherRows,
    displayMemberRows: area.displayMemberRows,
    recoveryPublisherSelected: area.recoveryPublisherSelected,
    recoveryMemberSelected: area.recoveryMemberSelected,
    toggleRecoveryPublisher: area.toggleRecoveryPublisher,
    toggleRecoveryMember: area.toggleRecoveryMember,
    removeRecoveryPublisher: area.removeRecoveryPublisher,
    removeRecoveryMember: area.removeRecoveryMember,
    recoveryCanPreview,
    recoveryPreviewMatches,
    recoveryCanExecute,
    openDialog,
    retryRecoveryPeriods,
    handleRecoveryPeriodChange,
    recoveryDraftChanged,
    selectRecoveryGroup,
    addRecoveryGroup,
    removeRecoveryGroup,
    setPeriodValue,
    setActiveGroupName,
    requestRecoveryPreview: pipeline.requestRecoveryPreview,
    confirmRecoveryExecute: pipeline.confirmRecoveryExecute,
    doRecoveryExecute: pipeline.doRecoveryExecute,
    replayRecoveryUnknown: pipeline.replayRecoveryUnknown,
    closeRecoveryDialog,
    handleRecoveryClose,
    resetRecoveryState
  })
}
