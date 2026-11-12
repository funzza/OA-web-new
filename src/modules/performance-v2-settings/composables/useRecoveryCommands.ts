/**
 * 发布组恢复命令管道（T-0038 G7 移植；useRecoveryFlow 的内部分解）。
 *
 * 对照旧 `src/views/performance/v2/publicationGroups/PublicationGroups.vue`
 * （只读参照 76d3468 基准）预览/执行段 :2241-2373：
 * - 稳定拒绝 → 弹窗单错误区文案（recoveryFailureText :2242-2247）；
 * - 预览：A 类预览写卡，无 Idempotency-Key（:2248-2291）；绑定当前请求
 *   快照，草案任何变更即失配（比较在 useRecoveryFlow 的
 *   recoveryPreviewMatches）；
 * - 执行：新幂等键 + previewAuthority.ref 字符串（:2306-2345）；unknown
 *   结果冻结命令同键同载荷重放（:2346-2373）；stale 弃旧预览要求重预览。
 * 状态由 useRecoveryFlow 创建并经 deps 注入，本文件只承载命令管道逻辑。
 */
import type { Ref } from 'vue'
import {
  isPermissionError,
  isStaleVersionError,
  isUnknownResultError,
  messageOf
} from '@/modules/performance-shared'
import type { RecoveryExecuteBody, RecoveryPreviewBody } from '@/api/performance-v2-settings'
import {
  buildRecoveryExecutePayload,
  buildRecoveryPreviewPayload,
  parseRecoveryPreviewData,
  recoveryPreviewRequestOf,
  validateRecoveryDraft,
  type RecoveryPreviewModel,
  type RecoveryPreviewRequestSnapshot
} from '../models/publication-group-recovery'
import type { PeriodRef } from '../models/publication-group-core'
import type { RecoveryDraftRow } from '../models/recovery-draft'
import { preservedResultOf } from '../models/publication-group-errors'

/** 提示面（结构兼容 ElMessage，便于单测注入 spy） */
export interface RecoveryMessager {
  success(message: string): void
  warning(message: string): void
  error(message: string): void
}

/** 确认框面（结构兼容 ElMessageBox.confirm） */
export type RecoveryConfirmBox = (
  message: string,
  title: string,
  options: {
    confirmButtonText: string
    cancelButtonText: string
    type: 'info' | 'warning' | 'success' | 'error'
  }
) => Promise<unknown>

/** 注入的状态与方法（useRecoveryFlow 创建） */
export interface RecoveryCommandsDeps {
  api: {
    previewPublicationGroupRecovery: (body: RecoveryPreviewBody) => Promise<unknown>
    executePublicationGroupRecovery: (body: RecoveryExecuteBody, key?: string) => Promise<unknown>
  }
  options: { onLoadList: () => void }
  messager: RecoveryMessager
  confirmBox: RecoveryConfirmBox
  generateKey: () => string
  seq: Ref<number>
  recoveryPeriod: Ref<PeriodRef | null>
  draft: Ref<RecoveryDraftRow[]>
  errors: Ref<string[]>
  errorText: Ref<string | null>
  previewing: Ref<boolean>
  preview: Ref<RecoveryPreviewModel | null>
  previewRequest: Ref<RecoveryPreviewRequestSnapshot | null>
  executing: Ref<boolean>
  result: Ref<Record<string, unknown> | null>
  unknownCommand: Ref<{ body: RecoveryExecuteBody; idempotencyKey: string } | null>
  unknownPending: Ref<boolean>
  recoveryCanPreview: Ref<boolean>
  recoveryCanExecute: Ref<boolean>
  invalidateRecoveryPreview(): void
}

/** 命令管道返回面（并入 useRecoveryFlow 门面） */
export interface RecoveryCommandsPipeline {
  requestRecoveryPreview(): Promise<unknown>
  confirmRecoveryExecute(): Promise<unknown>
  doRecoveryExecute(): Promise<unknown>
  replayRecoveryUnknown(): Promise<unknown>
}

export function createRecoveryCommands(deps: RecoveryCommandsDeps): RecoveryCommandsPipeline {
  /** 稳定拒绝 → 弹窗单错误区文案（旧 :2242-2247） */
  function recoveryFailureText(error: unknown, fallback: string): string {
    const result = preservedResultOf(error)
    if (isPermissionError(result)) return '无权限执行该操作'
    if (isStaleVersionError(result)) return '预览授权已失效，请重新生成预览后再执行'
    return messageOf(result, fallback)
  }

  function requestRecoveryPreview(): Promise<unknown> {
    if (!deps.recoveryCanPreview.value) return Promise.resolve()
    const period = deps.recoveryPeriod.value as PeriodRef
    const validation = validateRecoveryDraft(period, deps.draft.value as never)
    if (!validation.valid) {
      deps.errors.value = validation.errors.map(function (error) {
        return error.message
      })
      return Promise.resolve()
    }
    deps.errors.value = []
    deps.errorText.value = null
    const payload = buildRecoveryPreviewPayload(
      period,
      deps.draft.value as never
    ) as RecoveryPreviewBody
    // 预览属当前轮次且绝不推进轮次（不取消无关候选请求，旧 :2264-2268）
    const round = deps.seq.value
    deps.previewing.value = true
    return deps.api.previewPublicationGroupRecovery(payload).then(
      function (data) {
        // 迟到预览不落新草案轮次；仅清 loading 免新轮次卡忙（旧 :2271-2276）
        if (round !== deps.seq.value) {
          deps.previewing.value = false
          return null
        }
        deps.previewing.value = false
        deps.preview.value = parseRecoveryPreviewData(
          data as Record<string, unknown> | null | undefined
        )
        // 预览绑定本次请求快照；此后任何草案变更打破匹配（旧 :2279-2280）
        deps.previewRequest.value = recoveryPreviewRequestOf(period, deps.draft.value as never)
        if (!deps.preview.value) {
          deps.errorText.value = '预览响应无效，请稍后重试'
        }
        return deps.preview.value
      },
      function (error) {
        deps.previewing.value = false
        if (round !== deps.seq.value) return null
        deps.errorText.value = recoveryFailureText(error, '生成恢复预览失败，请稍后重试')
        return null
      }
    )
  }

  function confirmRecoveryExecute(): Promise<unknown> {
    if (!deps.recoveryCanExecute.value) return Promise.resolve(false)
    return deps
      .confirmBox(
        '确认对该考核期执行发布组恢复？恢复将重组目标期未发布关系，不发布成绩、不修改任何分数。',
        '确认执行恢复',
        { confirmButtonText: '确认执行', cancelButtonText: '取消', type: 'warning' }
      )
      .then(
        function () {
          return doRecoveryExecute()
        },
        function () {
          // 用户取消
          return false
        }
      )
  }

  function runExecute(body: RecoveryExecuteBody, idempotencyKey: string): Promise<unknown> {
    deps.executing.value = true
    deps.errorText.value = null
    return deps.api.executePublicationGroupRecovery(body, idempotencyKey).then(
      function (data) {
        deps.executing.value = false
        deps.unknownCommand.value = null
        deps.result.value = ((data as Record<string, unknown>) || {}) as Record<string, unknown>
        deps.invalidateRecoveryPreview()
        deps.options.onLoadList()
        return deps.result.value
      },
      function (error) {
        deps.executing.value = false
        const normalized = preservedResultOf(error)
        if (isUnknownResultError(normalized)) {
          // 未知业务结果：冻结全部以待同参重放（旧 :2330-2334）
          deps.unknownPending.value = true
          return null
        }
        deps.unknownCommand.value = null
        if (isStaleVersionError(normalized)) {
          // 授权过期/事实变动：保留草案，弃旧预览并要求重新预览
          deps.invalidateRecoveryPreview()
          deps.errorText.value = '预览授权已失效，请重新生成预览后再执行'
          return null
        }
        deps.errorText.value = recoveryFailureText(error, '执行恢复失败，请稍后重试')
        return null
      }
    )
  }

  function doRecoveryExecute(): Promise<unknown> {
    const period = deps.recoveryPeriod.value as PeriodRef
    const authority = deps.preview.value?.previewAuthority as { ref: unknown } | null
    const idempotencyKey = deps.generateKey()
    const body = buildRecoveryExecutePayload(
      period,
      deps.draft.value as never,
      authority ? authority.ref : ''
    ) as unknown as RecoveryExecuteBody
    // 每个逻辑命令一个新键；unknown 结果以同键同载荷重放（旧 :2314-2319）
    deps.unknownCommand.value = {
      body: JSON.parse(JSON.stringify(body)) as RecoveryExecuteBody,
      idempotencyKey: idempotencyKey
    }
    return runExecute(body, idempotencyKey)
  }

  function replayRecoveryUnknown(): Promise<unknown> {
    const cmd = deps.unknownCommand.value
    if (!cmd) return Promise.resolve()
    deps.unknownPending.value = false
    return runExecute(cmd.body, cmd.idempotencyKey)
  }

  return {
    requestRecoveryPreview,
    confirmRecoveryExecute,
    doRecoveryExecute,
    replayRecoveryUnknown
  }
}
