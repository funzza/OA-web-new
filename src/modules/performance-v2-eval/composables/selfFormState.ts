/**
 * 员工自评页响应式状态装配（T-0039）
 *
 * 对照旧 `SelfForm.vue` data/watch 段（:349-393）：全部页面态收敛到一个
 * state 对象，由 useSelfFormDocument / useSelfFormEntries / useSelfFormCommands
 * 三个 composable 共享读写，视图仅做状态编排与模板绑定。
 */
import { reactive, ref } from 'vue'
import type { Ref } from 'vue'
import type {
  PerfFormValueMap,
  PerfV2ComputedScore,
  PerfV2FormRow,
  PerfV2SelfContent,
  PerfV2TemplateSnapshot,
  SelfFormSaveBody,
  SelfFormSubmitBody
} from '@/api/performance-v2-eval'
import type { VFormDocument } from '@/flow/dynamic-form'
import type { SelfFormEntry } from '@/api/performance-v2-eval'
import type { SelfFormEntryMeta } from './selfFormEntries'

/** 一条逻辑写命令：action + 冻结负载 + 幂等键（未知结果重放复用同键） */
export interface SelfFormCommand {
  action: 'save' | 'submit'
  body: SelfFormSaveBody | SelfFormSubmitBody
  key: string
}

/** 提交确认弹窗状态 */
export interface SelfFormSubmitModal {
  visible: boolean
  confirmed: boolean
}

/** 页面完整状态束（旧 data 段逐字段承接） */
export interface SelfFormState {
  canRead: Ref<boolean>
  canReport: Ref<boolean>
  entries: {
    loading: boolean
    loaded: boolean
    error: string | null
    pending: SelfFormEntry[]
    history: SelfFormEntry[]
    issues: unknown[]
    requestSeq: number
  }
  activeEntry: Ref<SelfFormEntryMeta | null>
  postSubmitRefreshPending: Ref<boolean>
  reloadOpenedForm: Ref<boolean>
  formLoading: Ref<boolean>
  formRequestSeq: Ref<number>
  formError: Ref<string | null>
  formErrorCode: Ref<string | null>
  form: Ref<PerfV2FormRow | null>
  templateSnapshot: Ref<PerfV2TemplateSnapshot | null>
  selfContent: Ref<PerfV2SelfContent | null>
  computedScore: Ref<PerfV2ComputedScore | null>
  snapshotDocument: Ref<VFormDocument | null>
  renderReady: Ref<boolean>
  rendererGeneration: Ref<number>
  renderFormJson: Ref<VFormDocument | null>
  formData: Ref<PerfFormValueMap>
  remark: Ref<string>
  dirty: Ref<boolean>
  reviewRequired: Ref<boolean>
  closedByServer: Ref<boolean>
  saving: Ref<boolean>
  submitting: Ref<boolean>
  unknownCommand: Ref<SelfFormCommand | null>
  applyingForm: Ref<boolean>
  submitModal: SelfFormSubmitModal
  serverValidationDetails: Ref<string[]>
}

function emptyEntries(): SelfFormState['entries'] {
  return {
    loading: false,
    loaded: false,
    error: null,
    pending: [],
    history: [],
    issues: [],
    requestSeq: 0
  }
}

/** 装配页面状态（旧 data(): 逐字段对应；entries 为 reactive 对象） */
export function createSelfFormState(): SelfFormState {
  return {
    canRead: ref(false),
    canReport: ref(false),
    entries: reactive(emptyEntries()),
    activeEntry: ref<SelfFormEntryMeta | null>(null),
    postSubmitRefreshPending: ref(false),
    reloadOpenedForm: ref(false),
    formLoading: ref(false),
    formRequestSeq: ref(0),
    formError: ref<string | null>(null),
    formErrorCode: ref<string | null>(null),
    form: ref<PerfV2FormRow | null>(null),
    templateSnapshot: ref<PerfV2TemplateSnapshot | null>(null),
    selfContent: ref<PerfV2SelfContent | null>(null),
    computedScore: ref<PerfV2ComputedScore | null>(null),
    snapshotDocument: ref<VFormDocument | null>(null),
    renderReady: ref(false),
    rendererGeneration: ref(0),
    renderFormJson: ref<VFormDocument | null>(null),
    formData: ref<PerfFormValueMap>({}),
    remark: ref(''),
    dirty: ref(false),
    reviewRequired: ref(false),
    closedByServer: ref(false),
    saving: ref(false),
    submitting: ref(false),
    unknownCommand: ref<SelfFormCommand | null>(null),
    applyingForm: ref(false),
    submitModal: reactive({ visible: false, confirmed: false }),
    serverValidationDetails: ref<string[]>([])
  }
}
