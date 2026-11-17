/**
 * 考核人评分页面状态工厂（T-0039）
 *
 * 对应旧 `EvaluatorScore.vue` data()（基准 76d3468578c79a71bf2c14c58f364049fc76109a，
 * 字段与语义逐项承接）；Vue3 无 mixin/this，改为集中 ref/reactive 工厂，
 * 由 useEvaluatorScore 装配后经 reactive 代理暴露给视图与子组件（嵌套 ref
 * 自动解包，行为与旧 this.X 一致）。
 */
import { reactive, ref } from 'vue'
import type { VFormDocument } from '@/flow/dynamic-form'
import type {
  EvaluatorFormEnvelope,
  EvaluatorScoreSaveBody,
  PerfFormOptionMap,
  PerfFormValueMap,
  RejectScoreBody,
  ScoreEnvelope,
  SubmitScoresBody
} from '@/api/performance-v2-eval'
import type { ParsedAssignments } from './evaluatorScoreModel'

/** 一次冻结评分保存命令 */
export interface SaveScoreCommand {
  action: 'save'
  staffId: number
  body: EvaluatorScoreSaveBody
  key: string
}

/** 一次冻结评分驳回命令 */
export interface RejectScoreCommand {
  action: 'reject'
  staffId: number | null
  body: RejectScoreBody
  key: string
}

/** 一次冻结评分报送命令 */
export interface SubmitScoreCommand {
  action: 'submit'
  staffId: null
  body: SubmitScoresBody
  key: string
}

/** 一次冻结评分命令（保存/驳回/报送判别联合，同幂等键重放） */
export type ScoreCommand = SaveScoreCommand | RejectScoreCommand | SubmitScoreCommand

/** 行级报送阻断条目（source: current=当前员工 / assignment=已选未完成 / drift=漂移） */
export interface SubmitBlocker {
  name: string
  staffId: number | null
  source: 'current' | 'assignment' | 'drift'
  reasons: string[]
}

/** 服务端结构化拒收渲染条目（scoreCopyIds 永不展示） */
export interface ServerScoreIssue {
  staffId: number | null
  name: string
  reasonCode: string
  text: string
}

/** 驳回弹窗状态（旧 data.rejectModal） */
export interface RejectModalState {
  visible: boolean
  reason: string
}

/** 报送弹窗状态（旧 data.submitModal） */
export interface SubmitModalState {
  visible: boolean
  confirmed: boolean
  mode: 'batch' | 'single'
  selectedStaffIds: number[]
}

/** 页面全部状态（旧 data() 的逐字段承接） */
export function createEvaluatorScoreState() {
  const canRead = ref(false)
  const canSave = ref(false)
  const canReject = ref(false)
  const canSubmit = ref(false)
  const assignmentsLoading = ref(false)
  const assignmentsRequestSeq = ref(0)
  const assignmentsError = ref<string | null>(null)
  const assignments = ref<ParsedAssignments | null>(null)
  const listFilter = ref('ALL')
  const scoreViewOpen = ref(false)
  const selectedStaffId = ref<number | null>(null)
  const detailLoading = ref(false)
  const detailRequestSeq = ref(0)
  const detailError = ref<string | null>(null)
  const detailErrorCode = ref<string | null>(null)
  const scoreUnavailable = ref(false)
  const evaluatorForm = ref<EvaluatorFormEnvelope | null>(null)
  const score = ref<ScoreEnvelope | null>(null)
  const templateSnapshot = ref<unknown>(null)
  const snapshotDocument = ref<VFormDocument | null>(null)
  const renderReady = ref(false)
  const rendererGeneration = ref(0)
  const renderFormJson = ref<VFormDocument | null>(null)
  const formData = ref<PerfFormValueMap>({})
  const optionData = ref<PerfFormOptionMap>({})
  const remark = ref('')
  /** 上一次权威渲染落定后采集的可编辑输入基线（旧 cleanEditableSignature） */
  const cleanEditableSignature = ref('')
  const dirty = ref(false)
  const reviewRequired = ref(false)
  const closedByServer = ref(false)
  const saving = ref(false)
  const rejecting = ref(false)
  const submitting = ref(false)
  const unknownCommand = ref<ScoreCommand | null>(null)
  const applyingForm = ref(false)
  const rejectModal = reactive<RejectModalState>({ visible: false, reason: '' })
  const submitModal = reactive<SubmitModalState>({
    visible: false,
    confirmed: false,
    mode: 'batch',
    selectedStaffIds: []
  })
  /** 为 true 时任务刷新永不重开（并重置）当前已打开员工（未保存草稿保护） */
  const preserveDirtyTarget = ref(false)
  const submitBlockers = ref<SubmitBlocker[]>([])
  const serverScoreIssues = ref<ServerScoreIssue[]>([])
  const serverValidationDetails = ref<string[]>([])

  return {
    canRead,
    canSave,
    canReject,
    canSubmit,
    assignmentsLoading,
    assignmentsRequestSeq,
    assignmentsError,
    assignments,
    listFilter,
    scoreViewOpen,
    selectedStaffId,
    detailLoading,
    detailRequestSeq,
    detailError,
    detailErrorCode,
    scoreUnavailable,
    evaluatorForm,
    score,
    templateSnapshot,
    snapshotDocument,
    renderReady,
    rendererGeneration,
    renderFormJson,
    formData,
    optionData,
    remark,
    cleanEditableSignature,
    dirty,
    reviewRequired,
    closedByServer,
    saving,
    rejecting,
    submitting,
    unknownCommand,
    applyingForm,
    rejectModal,
    submitModal,
    preserveDirtyTarget,
    submitBlockers,
    serverScoreIssues,
    serverValidationDetails
  }
}

export type EvaluatorScoreState = ReturnType<typeof createEvaluatorScoreState>
