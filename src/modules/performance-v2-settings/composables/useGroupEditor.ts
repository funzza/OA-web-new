/**
 * 发布组编辑弹窗 composable（T-0038 G7 移植）。
 *
 * 对照旧 `src/views/performance/v2/publicationGroups/PublicationGroups.vue`
 * （只读参照 76d3468 基准）编辑器段 :1276-1531：
 * - 打开（新建含未分组预填/编辑预置权威发布人与成员，失效者保留并标记，
 *   :1277-1316）、公共打开段与两路候选首页（:1317-1327）；
 * - 关闭守卫与关闭后复位（unknown 态存续直至解决，:1335-1379）；
 * - 候选选择（staffId 键控 map、勾选/移除、展示行与失效发布人警示，
 *   :1387-1531）。
 * 提交/错误映射/stale 刷新链在 useGroupEditorSubmit（内部分解，行为一致）；
 * 候选数据管道在 useCandidateStream。API 注入返回新 api 层已解包 data。
 */
import { computed, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { generateIdempotencyKey as defaultGenerateKey } from '@/api/performance-v2-settings'
import type { PublicationGroupItem } from '@/api/performance-v2-settings'
import {
  candidateRowsForDisplay,
  displayPersonName,
  filterCandidateRowsByKeyword,
  findInvalidConfiguredPublishers,
  toggleCandidateSelection,
  type CandidateRow,
  type CandidateSelection,
  type GroupForm
} from '../models/publication-group-core'
import { isPresentValue } from '../models/valueGuards'
import { useCandidateStream, type CandidateStreamController } from './useCandidateStream'
import {
  createGroupEditorSubmit,
  type EditorConfirmBox,
  type EditorMessager,
  type GroupEditorSubmitPipeline,
  type GroupFieldErrors,
  type UnknownGroupCommand,
  type UseGroupEditorOptions
} from './useGroupEditorSubmit'

/** 提示/确认框/注入选项/未知命令快照的类型载体在 useGroupEditorSubmit */
export type {
  EditorConfirmBox,
  EditorMessager,
  UnknownGroupCommand,
  UseGroupEditorOptions
} from './useGroupEditorSubmit'

/** useGroupEditor 返回面（reactive 门面） */
export type GroupEditorController = ReturnType<typeof useGroupEditor>

const DEFAULT_MESSAGER: EditorMessager = ElMessage

export function useGroupEditor(options: UseGroupEditorOptions) {
  const messager = options.message || DEFAULT_MESSAGER
  const confirmBox: EditorConfirmBox =
    options.confirm ||
    function (message, title, opts) {
      return ElMessageBox.confirm(message, title, opts) as Promise<unknown>
    }
  const generateKey = options.generateIdempotencyKey || defaultGenerateKey

  // ===== 弹窗与编辑态（旧 data :883-893） =====
  const visible = ref(false)
  const mode = ref<'create' | 'update'>('create')
  const row = ref<PublicationGroupItem | null>(null)
  const draft = reactive({ name: '', enabled: true })
  const saving = ref(false)
  const reloading = ref(false)
  const refreshFailed = ref(false)
  const errors = ref<string[]>([])
  const fieldErrors = ref<GroupFieldErrors>({})
  const stale = ref(false)
  const frozen = ref(false)
  const unknownCommand = ref<UnknownGroupCommand | null>(null)
  const unknownResultPending = ref(false)

  // ===== 选择状态（旧 :894-914；键为 String(staffId)） =====
  const memberSelection = ref<CandidateSelection>({})
  const publisherSelection = ref<CandidateSelection>({})

  // ===== 两路候选流（编辑器侧；成员带周期双键、发布人无周期键） =====
  const memberStream: CandidateStreamController = useCandidateStream({
    permissionMessage: '无权限读取员工候选',
    fetchPage: function (page, pageSize) {
      const period = options.getPeriod() as { periodType: string; periodKey: string }
      return options.api
        .listMemberCandidates({
          periodType: period.periodType,
          periodKey: period.periodKey,
          page: page,
          pageSize: pageSize
        })
        .then(function (data) {
          return { data: data }
        })
    }
  })
  const publisherStream: CandidateStreamController = useCandidateStream({
    permissionMessage: '无权限读取发布人候选',
    fetchPage: function (page, pageSize) {
      return options.api
        .listPublisherCandidates({ page: page, pageSize: pageSize })
        .then(function (data) {
          return { data: data }
        })
    }
  })

  // ===== 计算属性（旧 computed :978-1035） =====
  /** 编辑器输入锁定：保存中/刷新中/已 stale/已冻结/unknown 待处理（旧 :979-982） */
  const editorLocked = computed(
    () =>
      saving.value || reloading.value || stale.value || frozen.value || unknownResultPending.value
  )
  const selectedMemberCount = computed(() => Object.keys(memberSelection.value).length)
  const selectedPublisherCount = computed(() => Object.keys(publisherSelection.value).length)
  const selectedMemberRows = computed(() =>
    Object.keys(memberSelection.value).map(function (key) {
      return memberSelection.value[key]
    })
  )
  const selectedPublisherRows = computed(() =>
    Object.keys(publisherSelection.value).map(function (key) {
      return publisherSelection.value[key]
    })
  )
  const displayPublisherRows = computed(function () {
    return filterRows(publisherStream, publisherSelection.value)
  })
  const displayMemberRows = computed(function () {
    return filterRows(memberStream, memberSelection.value)
  })
  /** 授权已失效的已配置发布人（服务端事实保留并标记，旧 :1022-1024） */
  const invalidConfiguredPublishers = computed(function () {
    return findInvalidConfiguredPublishers(selectedPublisherRows.value)
  })

  /** 展示行 = 累计候选 + 缺席已选行，再按关键字过滤（旧 :999-1012） */
  function filterRows(
    stream: CandidateStreamController,
    selection: CandidateSelection
  ): CandidateRow[] {
    const rows = candidateRowsForDisplay(stream.items, selection)
    if (stream.keyword) return filterCandidateRowsByKeyword(rows, stream.keyword)
    return rows
  }

  // ===== 打开/关闭（旧 :1277-1379） =====
  /** 新建（prefillStaffId：未分组员工预分配）。打开闸门（canWriteSelectedPeriod）由视图守卫。 */
  function openCreate(prefillStaffId?: string | number | null): void {
    mode.value = 'create'
    row.value = null
    draft.name = ''
    draft.enabled = true
    resetSelections()
    if (isPresentValue(prefillStaffId)) {
      memberSelection.value = {
        [String(prefillStaffId)]: {
          staffId: prefillStaffId,
          name: staffNameFromChecks(prefillStaffId)
        }
      }
    }
    openEditorCommon()
  }

  /** 编辑：预置权威已配置发布人（失效者保留并标记）与成员（旧 :1291-1316） */
  function openUpdate(target: PublicationGroupItem): void {
    if (!target || !isPresentValue(target.groupId)) return
    mode.value = 'update'
    row.value = target
    draft.name = target.name
    draft.enabled = target.enabled !== false
    resetSelections()
    const nextPublishers: CandidateSelection = {}
    ;(target.publishers || []).forEach(function (publisher) {
      if (!isPresentValue(publisher.staffId)) return
      nextPublishers[String(publisher.staffId)] = {
        staffId: publisher.staffId,
        name: publisher.name,
        publicationPermissionValid: publisher.publicationPermissionValid
      }
    })
    publisherSelection.value = nextPublishers
    const nextMembers: CandidateSelection = {}
    ;(target.members || []).forEach(function (member) {
      if (!isPresentValue(member.staffId)) return
      nextMembers[String(member.staffId)] = { staffId: member.staffId, name: member.name }
    })
    memberSelection.value = nextMembers
    openEditorCommon()
  }

  /** 公共打开段（旧 :1317-1327）：清恢复态并加载两路候选首页 */
  function openEditorCommon(): void {
    errors.value = []
    fieldErrors.value = {}
    stale.value = false
    frozen.value = false
    unknownCommand.value = null
    unknownResultPending.value = false
    visible.value = true
    if (options.getPeriod()) memberStream.loadFirst()
    publisherStream.loadFirst()
  }

  /** 关闭（unknown 态存续直至解决，旧 :1328-1334） */
  function closeEditor(): void {
    visible.value = false
    saving.value = false
    reloading.value = false
    row.value = null
  }

  /**
   * 关闭守卫（旧 :1335-1346）：unknown 未决/保存中拒绝关闭并提示；
   * 返回 true 表示允许关闭。
   */
  function handleEditorClose(): boolean {
    if (unknownResultPending.value) {
      messager.warning('保存结果未确认，请先使用相同参数重试')
      return false
    }
    if (saving.value) {
      messager.warning('正在保存，请稍候')
      return false
    }
    return true
  }

  /** 关闭动画后的复位（旧 :1347-1379；unknown 态保留） */
  function resetEditorState(): void {
    draft.name = ''
    draft.enabled = true
    errors.value = []
    fieldErrors.value = {}
    stale.value = false
    frozen.value = false
    refreshFailed.value = false
    resetSelections()
    if (!unknownCommand.value) unknownResultPending.value = false
  }

  function resetSelections(): void {
    memberSelection.value = {}
    publisherSelection.value = {}
    memberStream.reset()
    publisherStream.reset()
  }

  /** 未分组预填姓名（旧 :1381-1386） */
  function staffNameFromChecks(staffId: string | number): string {
    const entry = options.getChecks().unassignedStaff.find(function (staff) {
      return String((staff as CandidateRow).staffId) === String(staffId)
    })
    return displayPersonName(entry as { name?: unknown } | null | undefined)
  }

  // ===== 选择动作（旧 :1516-1531） =====
  function isMemberSelected(staffId: unknown): boolean {
    return Boolean(memberSelection.value[String(staffId)])
  }
  function isPublisherSelected(staffId: unknown): boolean {
    return Boolean(publisherSelection.value[String(staffId)])
  }
  function toggleMember(item: CandidateRow): void {
    memberSelection.value = toggleCandidateSelection(memberSelection.value, item)
  }
  function togglePublisher(item: CandidateRow): void {
    publisherSelection.value = toggleCandidateSelection(publisherSelection.value, item)
  }
  function removeSelectedMember(staffId: unknown): void {
    const next = Object.assign({}, memberSelection.value)
    delete next[String(staffId)]
    memberSelection.value = next
  }
  function removeSelectedPublisher(staffId: unknown): void {
    const next = Object.assign({}, publisherSelection.value)
    delete next[String(staffId)]
    publisherSelection.value = next
  }

  // ===== 提交管道（useGroupEditorSubmit，行为见其文件头） =====
  const pipeline: GroupEditorSubmitPipeline = createGroupEditorSubmit({
    mode: mode,
    row: row,
    draft: draft,
    saving: saving,
    reloading: reloading,
    refreshFailed: refreshFailed,
    errors: errors,
    fieldErrors: fieldErrors,
    stale: stale,
    frozen: frozen,
    unknownCommand: unknownCommand,
    unknownResultPending: unknownResultPending,
    messager: messager,
    confirmBox: confirmBox,
    options: { api: options.api, getPeriod: options.getPeriod, onLoadList: options.onLoadList },
    list: options.list,
    generateKey: generateKey,
    buildEditorForm: buildEditorForm,
    closeEditor: closeEditor
  })

  /** 完整表单（选择 map → staffId 数组，旧 :1534-1547） */
  function buildEditorForm(): GroupForm {
    return {
      name: draft.name,
      enabled: draft.enabled,
      publisherIds: selectedPublisherRows.value.map(function (item) {
        return item.staffId
      }),
      staffIds: selectedMemberRows.value.map(function (item) {
        return item.staffId
      })
    }
  }

  /** 草稿回写（组件经方法写入而非直改 prop 内属性） */
  function setDraftName(value: string): void {
    draft.name = String(value ?? '')
  }
  function setDraftEnabled(value: unknown): void {
    draft.enabled = value === true
  }

  return reactive({
    visible,
    mode,
    row,
    draft,
    saving,
    reloading,
    refreshFailed,
    errors,
    fieldErrors,
    stale,
    frozen,
    unknownCommand,
    unknownResultPending,
    editorLocked,
    memberSelection,
    publisherSelection,
    memberStream,
    publisherStream,
    selectedMemberCount,
    selectedPublisherCount,
    selectedMemberRows,
    selectedPublisherRows,
    displayPublisherRows,
    displayMemberRows,
    invalidConfiguredPublishers,
    openCreate,
    openUpdate,
    closeEditor,
    handleEditorClose,
    resetEditorState,
    isMemberSelected,
    isPublisherSelected,
    toggleMember,
    togglePublisher,
    removeSelectedMember,
    removeSelectedPublisher,
    setDraftName,
    setDraftEnabled,
    submitEditor: pipeline.submitEditor,
    doSave: pipeline.doSave,
    replayUnknownResult: pipeline.replayUnknownResult,
    refreshAfterStale: pipeline.refreshAfterStale
  })
}
