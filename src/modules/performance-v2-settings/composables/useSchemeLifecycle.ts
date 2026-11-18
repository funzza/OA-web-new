/**
 * 方案生命周期（启用/停用/删除）composable（T-0038 移植）
 *
 * 自旧 `src/views/performance/v2/schemes/PersonalSchemes.vue` :431-538 的
 * 生命周期提交与错误分流逻辑（只读参照 76d3468 基准）等价改写：Vue 3 无
 * mixin/modal 内嵌状态，lifecycleModal 的弹窗态拆入
 * components/schemes/SchemeLifecycleDialog.vue，提交管道与错误分流留在本
 * composable，行为零改动。
 *
 * 幂等键语义（旧 :444,460,476 与 @/api/performanceV2/idempotencyKey.js）：
 * 弹窗打开（open）时生成一次；失败重试沿用同一键（弹窗未关闭即不重新
 * 生成）；关闭后再次 open 才生成新键。
 *
 * 错误分流（旧 :515-538，逐分支保持一致）：
 * - isStaleVersionError → 警告提示 + 关弹窗 + 重载列表
 * - isFrozenError      → 错误提示 + 关弹窗（不重载）
 * - isInUseError       → 错误提示 + 关弹窗 + 重载列表
 * - PERF_IDEMPOTENCY_PAYLOAD_MISMATCH → 警告提示 + 关弹窗 + 重载列表
 * - 其余               → 错误提示；仅 isMissingResourceResult 额外关弹窗
 *   + 重载列表（普通业务错误与未知传输失败保持弹窗打开以便同键重试）
 *
 * 接口适配：旧页面直接 import @/api/performanceV2/schemeApi；本 composable
 * 按模块惯例改为必填注入（api 参数），由业务页传入自身 api 模块函数——
 * 本卡共享件不绑定具体 api 模块（api 层归本任务接口层子任务交付）。
 */

import { ref, type Ref } from 'vue'
import { ElMessage } from 'element-plus'
import type {
  SchemeDisableBody,
  SchemeEnableBody,
  SchemeRecord
} from '@/api/performance-v2-settings'
import { isPresentValue } from '../models/valueGuards'
import {
  isFrozenError,
  isInUseError,
  isMissingResourceResult,
  isStaleVersionError,
  messageOf,
  reasonOf
} from '@/modules/performance-shared'

/** 周期定位参数（旧 getPeriodParams() 的返回形状） */
export interface PeriodRef {
  periodType: string | null
  periodKey: string | null
}

/** 生命周期动作 */
export type SchemeLifecycleAction = 'enable' | 'disable' | 'delete'

/** 方案生命周期命令体（旧 confirmLifecycle 的 body 形状，契约零改动） */
export interface SchemeLifecycleBody {
  /** 生效周期参数（旧 effectiveFromPeriod） */
  effectiveFromPeriod: PeriodRef | null
  /** 乐观锁版本（旧 expectedVersion = record.rootVersion） */
  expectedVersion: number
  /** 仅启用命令携带（旧 body.confirm = true） */
  confirm?: boolean
  /** 仅停用/删除命令携带（旧 body.reason = reason.trim()） */
  reason?: string
}

/**
 * 注入的方案生命周期 api 面（签名与旧 schemeApi 的
 * enable/disable/deletePersonalScheme 一致：idempotencyKey 经 Idempotency-Key
 * 头传输）。
 */
export interface SchemeLifecycleApi {
  enable(
    schemeId: string | number,
    body: SchemeEnableBody,
    idempotencyKey: string
  ): Promise<SchemeRecord>
  disable(
    schemeId: string | number,
    body: SchemeDisableBody,
    idempotencyKey: string
  ): Promise<SchemeRecord>
  delete(
    schemeId: string | number,
    body: SchemeDisableBody,
    idempotencyKey: string
  ): Promise<SchemeRecord>
}

/** open(action, record) 的记录形状（旧 record：schemeId/name/rootVersion） */
export interface SchemeLifecycleRecord {
  schemeId: string | number
  name: string
  rootVersion: number | null | undefined
}

/** SchemeLifecycleDialog 经模板 ref 暴露的面（提交终态复位按钮 loading） */
export interface LifecycleDialogExposed {
  endSubmit(): void
}

/** 提示面（结构兼容 ElMessage.success/warning/error，便于测试注入 spy） */
export interface LifecycleMessager {
  success(message: string): void
  warning(message: string): void
  error(message: string): void
}

/** 注入选项 */
export interface UseSchemeLifecycleOptions {
  /** 方案生命周期 api（业务页注入自身 api 模块函数） */
  api: SchemeLifecycleApi
  /** 生效周期参数来源（旧 this.getPeriodParams()） */
  getPeriodParams: () => PeriodRef | null
  /** 生命周期弹窗模板 ref（提交终态复位确定按钮 loading；省略时弹窗按钮 loading 不自动复位） */
  dialogRef?: Ref<LifecycleDialogExposed | null> | null
  /** 提示注入（缺省 ElMessage；单测注入 spy 断言分流文案） */
  message?: LifecycleMessager
  /** 幂等键生成注入（缺省内置 UUID v4 实现，算法同旧 idempotencyKey.js） */
  generateIdempotencyKey?: () => string
  /** 成功后回调（旧 self.loadSchemes()） */
  onActionSuccess?: (action: SchemeLifecycleAction) => void
  /** 需要重载列表的错误分支回调（旧各分流分支的 self.loadSchemes()） */
  onRefreshNeeded?: () => void
}

/** useSchemeLifecycle 返回面（弹窗 props 与交互入口） */
export interface UseSchemeLifecycleReturn {
  /** 弹窗可见性（v-model:visible 绑定） */
  visible: Ref<boolean>
  /** 当前动作（弹窗 action prop） */
  action: Ref<SchemeLifecycleAction | null>
  /** 当前方案名（弹窗 schemeName prop） */
  schemeName: Ref<string>
  /** 提交中标志（弹窗确定按钮 loading；open 新弹窗时复位） */
  submitting: Ref<boolean>
  /** 打开弹窗并生成本次幂等键（旧 handleEnable/handleDisable/handleDelete） */
  open(action: SchemeLifecycleAction, record: SchemeLifecycleRecord): void
  /** 弹窗 confirm 事件处理（旧 confirmLifecycle 的校验与提交管道） */
  handleConfirm(payload: { reason: string; confirmed: boolean }): Promise<void>
  /** 关闭弹窗（不发请求） */
  close(): void
}

/** 生成 UUID v4 幂等键（旧 @/api/performanceV2/idempotencyKey.js 原算法） */
function defaultGenerateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  // 旧浏览器回退（与旧实现逐字一致）
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

/**
 * 方案生命周期提交管道与错误分流。
 */
export function useSchemeLifecycle(options: UseSchemeLifecycleOptions): UseSchemeLifecycleReturn {
  const messager: LifecycleMessager = options.message || {
    success: (msg) => {
      ElMessage.success(msg)
    },
    warning: (msg) => {
      ElMessage.warning(msg)
    },
    error: (msg) => {
      ElMessage.error(msg)
    }
  }
  const generateKey = options.generateIdempotencyKey || defaultGenerateIdempotencyKey

  const visible = ref(false)
  const action = ref<SchemeLifecycleAction | null>(null)
  const schemeName = ref('')
  const submitting = ref(false)

  // 弹窗打开时生成一次；失败重试沿用同一键（旧 modal.idempotencyKey）
  let currentSchemeId: string | number | null = null
  let currentRootVersion: number | null = null
  let idempotencyKey: string | null = null

  /** 打开弹窗并生成本次幂等键（旧 :431-478） */
  function open(nextAction: SchemeLifecycleAction, record: SchemeLifecycleRecord): void {
    if (!isPresentValue(record.schemeId)) return
    action.value = nextAction
    schemeName.value = record.name
    currentSchemeId = record.schemeId
    currentRootVersion =
      typeof record.rootVersion === 'number' && Number.isFinite(record.rootVersion)
        ? record.rootVersion
        : null
    idempotencyKey = generateKey()
    submitting.value = false
    visible.value = true
  }

  /** 关闭弹窗（不发请求；旧取消按钮的 lifecycleModal.visible = false） */
  function close(): void {
    visible.value = false
  }

  /**
   * 错误分流（旧 handleLifecycleError :515-538，分支与顺序逐条保持）。
   */
  function handleLifecycleError(error: unknown): void {
    if (isStaleVersionError(error)) {
      messager.warning(messageOf(error))
      visible.value = false
      options.onRefreshNeeded?.()
      return
    }
    if (isFrozenError(error)) {
      messager.error(messageOf(error))
      visible.value = false
      return
    }
    if (isInUseError(error)) {
      messager.error(messageOf(error))
      visible.value = false
      options.onRefreshNeeded?.()
      return
    }
    if (reasonOf(error) === 'PERF_IDEMPOTENCY_PAYLOAD_MISMATCH') {
      messager.warning(messageOf(error))
      visible.value = false
      options.onRefreshNeeded?.()
      return
    }
    messager.error(messageOf(error))
    if (isMissingResourceResult(error)) {
      visible.value = false
      options.onRefreshNeeded?.()
    }
  }

  /** 弹窗 confirm 事件处理（旧 confirmLifecycle :479-514） */
  async function handleConfirm(payload: { reason: string; confirmed: boolean }): Promise<void> {
    const currentAction = action.value
    if (!currentAction || !isPresentValue(currentSchemeId) || idempotencyKey === null) return

    const needReason = currentAction === 'disable' || currentAction === 'delete'
    const needConfirm = currentAction === 'enable'
    if (needReason && !payload.reason.trim()) {
      messager.warning('请输入操作原因')
      return
    }
    if (needConfirm && !payload.confirmed) {
      messager.warning('请勾选确认')
      return
    }
    if (currentRootVersion === null) {
      messager.error('方案版本缺失，请刷新后重试')
      return
    }

    const effectiveFromPeriod = options.getPeriodParams()
    const expectedVersion = currentRootVersion
    submitting.value = true
    try {
      if (currentAction === 'enable') {
        await options.api.enable(
          currentSchemeId,
          { effectiveFromPeriod, expectedVersion, confirm: true },
          idempotencyKey
        )
      } else if (currentAction === 'disable') {
        await options.api.disable(
          currentSchemeId,
          { effectiveFromPeriod, expectedVersion, reason: payload.reason.trim() },
          idempotencyKey
        )
      } else {
        await options.api.delete(
          currentSchemeId,
          { effectiveFromPeriod, expectedVersion, reason: payload.reason.trim() },
          idempotencyKey
        )
      }
      // 成功：关弹窗 + 提示 + 页面回调（旧 :504-508）
      submitting.value = false
      options.dialogRef?.value?.endSubmit()
      visible.value = false
      messager.success('操作成功')
      options.onActionSuccess?.(currentAction)
    } catch (error) {
      submitting.value = false
      options.dialogRef?.value?.endSubmit()
      handleLifecycleError(error)
    }
  }

  return {
    visible,
    action,
    schemeName,
    submitting,
    open,
    handleConfirm,
    close
  }
}
