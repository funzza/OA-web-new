/**
 * 结果待发布页面状态工厂（T-0040，自旧 Publication.vue data 提取）
 *
 * 移植自旧 `Publication.vue:424-453` data（行为零改动）：
 * 三组单调 seq（组候选 / ready-set / 预览）丢弃过期与跨周期响应；
 * unknownCommand 冻结记录保留确切 body 与幂等键同键重放。
 */
import { reactive } from 'vue'
import type { PublicationExecuteBody } from '@/api/performance-v2-hr/publication'
import {
  PUBLICATION_MODES,
  type PublicationCandidateOption,
  type PublicationReadySet
} from './publicationModel'
import type { PublicationPreview } from './publicationReceipts'
import type { PublicationPreviewRequestContext } from './publicationCommands'

type PublicationMode = (typeof PUBLICATION_MODES)[keyof typeof PUBLICATION_MODES]

/** 未知命令冻结记录（旧 :984-990）：保留确切 body 与幂等键同键重放 */
export interface PublicationUnknownCommand {
  action: 'execute'
  method: string
  path: string
  body: PublicationExecuteBody
  key: string
}

/** 页面消息通知（默认 ElMessage；测试注入 spy） */
export interface PublicationNotifier {
  success: (message: string) => void
  warning: (message: string) => void
  error: (message: string) => void
  info: (message: string) => void
}

/** 页面状态面（旧 data 一一对应） */
export interface PublicationPageState {
  selectedGroupId: number | null
  groupCandidates: PublicationCandidateOption[]
  groupCandidatesLoading: boolean
  groupCandidatesError: string | null
  groupCandidatesLoaded: boolean
  groupCandidatesRequestSeq: number
  readySetLoading: boolean
  readySetRequestSeq: number
  readySetError: string | null
  readySet: PublicationReadySet | null
  mode: PublicationMode
  selectedResultIds: number[]
  abnormalReason: string
  preview: PublicationPreview | null
  previewRequest: PublicationPreviewRequestContext | null
  previewSeq: number
  previewing: boolean
  executing: boolean
  reviewRequired: boolean
  unknownCommand: PublicationUnknownCommand | null
  dialog: { visible: boolean; confirmed: boolean }
}

export type PublicationPageStateReactive = PublicationPageState & { [key: string]: unknown }

/** 创建页面实例专属状态 */
export function createPublicationPageState(): PublicationPageStateReactive {
  return reactive<PublicationPageState>({
    selectedGroupId: null,
    groupCandidates: [],
    groupCandidatesLoading: false,
    groupCandidatesError: null,
    groupCandidatesLoaded: false,
    groupCandidatesRequestSeq: 0,
    readySetLoading: false,
    readySetRequestSeq: 0,
    readySetError: null,
    readySet: null,
    mode: PUBLICATION_MODES.SELECTED,
    selectedResultIds: [],
    abnormalReason: '',
    preview: null,
    previewRequest: null,
    previewSeq: 0,
    previewing: false,
    executing: false,
    reviewRequired: false,
    unknownCommand: null,
    dialog: { visible: false, confirmed: false }
  })
}
