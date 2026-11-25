/**
 * 绩效 V2 双阶段预览/执行命令轻量泛型状态机
 *
 * 后端协议对照：`PerformanceV2PreviewWriteEntry.java` + `PerformanceV2IdempotentWriteEntry.java`
 * + `PerformanceV2PreviewAuthorityRef.java`（无幂等头预览签发短效 `previewAuthority.ref` →
 * 带 `Idempotency-Key` 头原子执行；传输未知结果冻结原键原载荷重放；陈旧版本作废预览触发重核对）。
 *
 * 收敛来源（phase0-code-and-type-baseline.md §5.1.2，6 处核心状态机 + 1 处发布组恢复）：
 * 仅收敛纯协议层生命周期（`previewSeq` 防并发竞态、预览凭证作废、幂等键创建与 `UNKNOWN_RESULT`
 * 原键重放、统一经 `preservedResultOf` + `resultReasons` 解包 `BusinessError`），业务表单校验、
 * 载荷构造与成功/陈旧副作用全部由调用方通过回调显式注入。
 */
import { ref, shallowRef, type Ref, type ShallowRef } from 'vue'
import { generateIdempotencyKey } from '@/core/utils/idempotencyKey'
import { preservedResultOf } from './resultEnvelope'
import { isUnknownResultError, reasonOf } from './resultReasons'

/** 传输结果未知时冻结的待重放执行命令（严格锁定原 `idempotencyKey` 与原请求体） */
export interface UnknownExecuteCommand<TExecReq> {
  readonly idempotencyKey: string
  readonly request: TExecReq
}

/** `usePreviewExecuteCommand` 配置项 */
export interface UsePreviewExecuteCommandOptions<TPrevReq, TPrevModel, TExecReq, TExecRes> {
  /** 执行预览请求并解析为预览模型 */
  runPreview: (req: TPrevReq) => Promise<TPrevModel>
  /** 携带幂等键执行正式写命令 */
  runExecute: (req: TExecReq, idempotencyKey: string) => Promise<TExecRes>
  /** 判定解包后的原因码/原始错误是否属于陈旧版本或预览漂移家族 */
  isStaleError: (reasonCode: string | null, rawError: unknown) => boolean
  /** 命中陈旧错误后的刷新/提示副作用（在状态作废与 `executing/previewing` 归位后调用） */
  onStaleError?: (rawError: unknown) => Promise<void> | void
  /** 幂等键工厂（默认复用 `@/core/utils/idempotencyKey#generateIdempotencyKey`） */
  createKey?: () => string
}

/** `usePreviewExecuteCommand` 返回面 */
export interface UsePreviewExecuteCommandReturn<TPrevReq, TPrevModel, TExecReq, TExecRes> {
  preview: ShallowRef<TPrevModel | null>
  previewRequest: ShallowRef<TPrevReq | null>
  previewing: Ref<boolean>
  executing: Ref<boolean>
  reviewRequired: Ref<boolean>
  unknownCommand: ShallowRef<UnknownExecuteCommand<TExecReq> | null>
  /** 输入变更或切周期时递增 `previewSeq` 并清空预览、未知命令与重核对态 */
  invalidatePreview: () => void
  /** 发起带序号竞态保护的预览请求 */
  requestPreview: (req: TPrevReq) => Promise<TPrevModel | null>
  /** 基于当前有效预览构造载荷、生成幂等键并执行写命令 */
  executeWithAuthority: (
    buildExecReq: (preview: TPrevModel) => TExecReq
  ) => Promise<TExecRes | null>
  /** 严格复用冻结命令的原 `idempotencyKey` 与原 `request` 重放执行 */
  retryUnknown: () => Promise<TExecRes | null>
  /** 解除人工核对态，同步作废已签发预览凭证与未知命令冻结，强制重新预览 */
  acknowledgeReview: () => void
}

export function usePreviewExecuteCommand<TPrevReq, TPrevModel, TExecReq, TExecRes>(
  options: UsePreviewExecuteCommandOptions<TPrevReq, TPrevModel, TExecReq, TExecRes>
): UsePreviewExecuteCommandReturn<TPrevReq, TPrevModel, TExecReq, TExecRes> {
  const preview = shallowRef<TPrevModel | null>(null)
  const previewRequest = shallowRef<TPrevReq | null>(null)
  const previewing = ref(false)
  const executing = ref(false)
  const reviewRequired = ref(false)
  const unknownCommand = shallowRef<UnknownExecuteCommand<TExecReq> | null>(null)

  const createKey = options.createKey ?? generateIdempotencyKey
  let previewSeq = 0

  function invalidatePreview(): void {
    previewSeq += 1
    preview.value = null
    previewRequest.value = null
    unknownCommand.value = null
    reviewRequired.value = false
    previewing.value = false
  }

  async function requestPreview(req: TPrevReq): Promise<TPrevModel | null> {
    if (executing.value || unknownCommand.value !== null) {
      return null
    }
    previewSeq += 1
    const seq = previewSeq
    preview.value = null
    previewRequest.value = req
    previewing.value = true

    try {
      const model = await options.runPreview(req)
      if (seq !== previewSeq) {
        return null
      }
      preview.value = model
      previewRequest.value = req
      previewing.value = false
      return model
    } catch (err: unknown) {
      if (seq !== previewSeq) {
        return null
      }
      previewing.value = false
      preview.value = null
      previewRequest.value = null

      const preserved = preservedResultOf(err)
      const reasonCode = reasonOf(preserved)
      if (options.isStaleError(reasonCode, err)) {
        unknownCommand.value = null
        reviewRequired.value = true
        await options.onStaleError?.(err)
        return null
      }
      throw err
    }
  }

  async function runExecuteAttempt(execReq: TExecReq, key: string): Promise<TExecRes | null> {
    executing.value = true
    try {
      const result = await options.runExecute(execReq, key)
      executing.value = false
      unknownCommand.value = null
      reviewRequired.value = false
      preview.value = null
      previewRequest.value = null
      return result
    } catch (err: unknown) {
      executing.value = false
      const preserved = preservedResultOf(err)
      if (isUnknownResultError(preserved)) {
        unknownCommand.value = {
          idempotencyKey: key,
          request: execReq
        }
        reviewRequired.value = true
        return null
      }

      const reasonCode = reasonOf(preserved)
      if (options.isStaleError(reasonCode, err)) {
        previewSeq += 1
        preview.value = null
        previewRequest.value = null
        unknownCommand.value = null
        reviewRequired.value = true
        await options.onStaleError?.(err)
        return null
      }

      unknownCommand.value = null
      throw err
    }
  }

  async function executeWithAuthority(
    buildExecReq: (currentPreview: TPrevModel) => TExecReq
  ): Promise<TExecRes | null> {
    const currentPreview = preview.value
    if (currentPreview === null || executing.value || unknownCommand.value !== null) {
      return null
    }
    const execReq = buildExecReq(currentPreview)
    const key = createKey()
    return runExecuteAttempt(execReq, key)
  }

  async function retryUnknown(): Promise<TExecRes | null> {
    const frozen = unknownCommand.value
    if (frozen === null || executing.value) {
      return null
    }
    return runExecuteAttempt(frozen.request, frozen.idempotencyKey)
  }

  function acknowledgeReview(): void {
    invalidatePreview()
  }

  return {
    preview,
    previewRequest,
    previewing,
    executing,
    reviewRequired,
    unknownCommand,
    invalidatePreview,
    requestPreview,
    executeWithAuthority,
    retryUnknown,
    acknowledgeReview
  }
}
