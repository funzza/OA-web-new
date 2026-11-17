/**
 * 部门最终评定 —— 页面状态工厂（T-0039）
 *
 * 对照旧 `FinalRating.vue` data 面（旧 :450-477）等价改写：reactive 工厂按
 * 调用方实例隔离。旧死状态 `targetsErrorCode`（赋值后从未读取，核对表六-2）
 * 不迁移；其余状态一一对应。
 */
import { reactive } from 'vue'
import type { FinalDraftSaveBody, FinalSubmitBody } from '@/api/performance-v2-eval'
import type { FinalTargetItem } from './finalRatingModel'
import type { FinalDraftDetail } from './finalRatingDraftModel'

/** 未知结果冻结命令：原 body + 原 Idempotency-Key 原样重放（同键幂等） */
export interface FinalUnknownCommand {
  action: 'save' | 'submit'
  orgId: number
  body: FinalDraftSaveBody | FinalSubmitBody
  key: string
}

/** 页面 UI 状态（旧 data 面一一对应） */
export interface FinalRatingPageState {
  /** 动作权限三码（perf:final:read / save / submit） */
  canRead: boolean
  canSave: boolean
  canSubmit: boolean
  targetsLoading: boolean
  targetsError: string | null
  /** 目标列表请求单调序号（过期响应丢弃） */
  targetsRequestSeq: number
  targets: FinalTargetItem[]
  openDraft: FinalDraftDetail | null
  /** 最近一次尝试打开的目标上下文（供首次详情加载失败后重试使用） */
  lastTarget: { orgId: number; orgName?: string } | null
  /** 详情请求单调序号（周期切换/关抽屉前递增使在途 GET 失效） */
  draftRequestSeq: number
  formLevelCode: string
  formComment: string
  isDrawerDirty: boolean
  drawerVisible: boolean
  drawerLoading: boolean
  drawerError: string | null
  savingDraft: boolean
  submitting: boolean
  /** 陈旧版本/并发冲突后的复核警示（「我已重新核对」解除） */
  reviewRequired: boolean
  unknownCommand: FinalUnknownCommand | null
  submitModal: { visible: boolean; confirmed: boolean }
}

/** 创建渲染器/页面实例专属的页面状态 */
export function createFinalRatingPageState(): FinalRatingPageState {
  return reactive<FinalRatingPageState>({
    canRead: false,
    canSave: false,
    canSubmit: false,
    targetsLoading: false,
    targetsError: null,
    targetsRequestSeq: 0,
    targets: [],
    openDraft: null,
    lastTarget: null,
    draftRequestSeq: 0,
    formLevelCode: '',
    formComment: '',
    isDrawerDirty: false,
    drawerVisible: false,
    drawerLoading: false,
    drawerError: null,
    savingDraft: false,
    submitting: false,
    reviewRequired: false,
    unknownCommand: null,
    submitModal: { visible: false, confirmed: false }
  })
}
