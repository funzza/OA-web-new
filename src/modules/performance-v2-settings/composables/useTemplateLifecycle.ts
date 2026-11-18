/**
 * 模板生命周期（启用/停用/删除）composable（T-0041 移植）
 *
 * 自旧 `src/views/performance/v2/templates/Templates.vue` 的生命周期提交与
 * 错误分流逻辑（只读参照 76d3468578c79a71bf2c14c58f364049fc76109a：
 * :1066-1151 预读与门、:1243-1302 确认与命令装配、:1308-1347 分发、
 * :1348-1397 错误分流、:1185-1205 冻结重放、:1402-1406 冻结解除）等价改写。
 *
 * 不共用 T-0038 的 `useSchemeLifecycle`：模板生命周期带「权威详情预读 +
 * 域门 + 页面级冻结重放 + 成功后详情重读」四段特有逻辑，且严禁改动 T-0038
 * 已交付页面的既有行为，故独立实现。
 *
 * 行为要点（逐条对应旧实现）：
 * - 预读：GET /templates/{id}?periodType&periodKey（周期取
 *   record.effectiveFromPeriod || getPeriodParams()）；详情无效或域门不通过
 *   → fail closed，不发写（旧 :1113-1135）
 * - **命令捕获周期**：预读 scope 在 open() 留存（旧 :1098-1104 的 modal.period），
 *   确认时装配进命令 `period` 字段（旧 :1299 `modal.period ||
 *   this.getPeriodParams()`），使成功后详情重读与冻结重放都 targeting 同一
 *   scope；写体的 effectiveFromPeriod 仍取页面周期（旧 :1273/:1279，与旧一致）
 * - 确认体三形态：enable {effectiveFromPeriod: getPeriodParams(),
 *   expectedVersion, confirm:true}；disable 同 + reason；**delete 仅
 *   {expectedVersion, reason}**（后端 delete DTO 拒收未知字段）
 * - 幂等键：每次新确认铸新键；未知结果冻结整条命令，只允许同键逐字重放
 * - 错误分流六分支（顺序与旧一致）：stale / frozen / inUse /
 *   PERF_IDEMPOTENCY_PAYLOAD_MISMATCH / 未知结果（页面级冻结）/ 其余已知
 * - 成功：关弹窗、清冻结、success「操作成功」、重载列表 + **无条件**详情重读
 *   （抽屉开着同根则投喂 freshDetail，旧 :1159-1174）
 */
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import { generateIdempotencyKey } from '@/api/performance-v2-settings'
import type {
  TemplateDeleteBody,
  TemplateDetail,
  TemplateDisableBody,
  TemplateEnableBody,
  TemplatePeriodRef
} from '@/api/performance-v2-settings'
import {
  isFrozenError,
  isInUseError,
  isMissingResourceResult,
  isStaleVersionError,
  isUnknownResultError,
  messageOf,
  normalizeWriteError,
  reasonOf
} from '@/modules/performance-shared'
import { canApplyTemplateLifecycle } from '../models/template-model'
import { isPresentValue, pickNonEmptyId } from '../models/valueGuards'
import {
  buildLifecycleBody,
  classifyLifecycleError,
  type LifecycleErrorPredicates
} from './templateLifecycleErrors'
import {
  frozenReplayMessage,
  gateRefusalMessage,
  lifecycleMessage,
  lifecycleTitle
} from './templateLifecycleCopy'
import type {
  TemplateLifecycleAction,
  TemplateLifecycleConfirmPayload,
  TemplateLifecycleFrozenCommand,
  TemplateLifecycleMessager,
  TemplateLifecycleRecord,
  UseTemplateLifecycleOptions,
  UseTemplateLifecycleReturn
} from './templateLifecycleTypes'

/** 类型与注入面拆至 templateLifecycleTypes.ts（G3 返工前置拆分）；此处原样再导出，import 面不变 */
export type {
  TemplateLifecycleAction,
  TemplateLifecycleApi,
  TemplateLifecycleConfirmPayload,
  TemplateLifecycleFrozenCommand,
  TemplateLifecycleMessager,
  TemplateLifecycleRecord,
  UseTemplateLifecycleOptions,
  UseTemplateLifecycleReturn
} from './templateLifecycleTypes'

/** 分流谓词集合（共享层错误谓词，模块级单例） */
const lifecyclePredicates: LifecycleErrorPredicates = {
  isStaleVersionError,
  isFrozenError,
  isInUseError,
  isUnknownResultError,
  isMissingResourceResult,
  reasonOf
}

export function useTemplateLifecycle(
  options: UseTemplateLifecycleOptions
): UseTemplateLifecycleReturn {
  const messager: TemplateLifecycleMessager = options.message || {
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
  const generateKey = options.generateIdempotencyKey || generateIdempotencyKey

  const visible = ref(false)
  const action = ref<TemplateLifecycleAction | null>(null)
  const title = ref('')
  const message = ref('')
  const loading = ref(false)
  const submitting = ref(false)
  const needReason = ref(false)
  const needConfirm = ref(false)
  const frozenCommand = ref<TemplateLifecycleFrozenCommand | null>(null)
  const pageFrozen = ref<TemplateLifecycleFrozenCommand | null>(null)
  const detail = ref<TemplateDetail | null>(null)

  /** confirm→settle 的单一所有者（旧 lifecycleInFlight） */
  let inFlightKey: string | null = null

  /**
   * 命令捕获周期（旧 modal.period）：open() 预读时算得并留存，确认时装配进
   * 命令 `period` 字段，使成功后详情重读与冻结重放都 targeting 同一 scope
   * （旧 :1098-1104 注释）；openFrozenModal 以冻结命令自带周期刷新它
   * （旧 :1198/:1202）。写体 effectiveFromPeriod 仍取页面周期，与旧一致。
   */
  let capturedPeriod: TemplatePeriodRef | null = null

  /** 打开弹窗：权威详情预读 + 域门 fail closed（旧 openLifecycle :1066-1151） */
  async function open(
    nextAction: TemplateLifecycleAction,
    record: TemplateLifecycleRecord
  ): Promise<void> {
    if (inFlightKey) {
      messager.warning('已有生命周期操作正在提交中，请等待其结果')
      return
    }
    if (pageFrozen.value) {
      // 存在未决（结果未知）命令：不得组装新命令，只允许重放冻结的那条
      openFrozenModal()
      return
    }
    action.value = nextAction
    title.value = lifecycleTitle(nextAction)
    message.value = '正在读取模板最新状态...'
    loading.value = true
    submitting.value = false
    needReason.value = nextAction !== 'enable'
    needConfirm.value = nextAction === 'enable'
    frozenCommand.value = null
    detail.value = null
    visible.value = true
    // 新弹窗不带上次的捕获周期；本段内成功算得后再留存（旧每次 open 新建 modal）
    capturedPeriod = null
    // 记录自身周期驱动预读 scope；命令捕获周期随冻结命令传递（旧 :1098-1104）
    const recordPeriod = record.effectiveFromPeriod
    const period =
      recordPeriod && recordPeriod.periodType && recordPeriod.periodKey
        ? { periodType: recordPeriod.periodType, periodKey: recordPeriod.periodKey }
        : options.getPeriodParams()
    const templateId = pickNonEmptyId(record.templateId, record.id)
    if (!period || templateId == null) {
      loading.value = false
      visible.value = false
      messager.error('模板详情无效，请刷新后重试')
      return
    }
    // 留存命令捕获周期：成功后详情重读与冻结重放 targeting 同一 scope（旧 :1104）
    capturedPeriod = period
    try {
      const read = await options.api.get(templateId, period)
      if (!read || !isPresentValue(read.templateId)) {
        loading.value = false
        visible.value = false
        messager.error('模板详情无效，请刷新后重试')
        return
      }
      // 域门消费权威 currentDraftVersion：ENABLED 根仅在有当前草稿时可启用新版本
      const allowed = canApplyTemplateLifecycle(
        nextAction,
        read.status,
        read.associatedCount,
        read.currentDraftVersion
      )
      if (!allowed) {
        loading.value = false
        visible.value = false
        messager.error(gateRefusalMessage(nextAction, read))
        options.onRefreshNeeded?.()
        return
      }
      detail.value = read
      if (nextAction === 'enable' && read.status === 'ENABLED') {
        title.value = '启用新版本'
      }
      message.value = lifecycleMessage(nextAction, read)
      loading.value = false
    } catch {
      // 普通读：全局拦截器已弹一次后端 message，弹窗直接关闭不重复提示
      loading.value = false
      visible.value = false
    }
  }

  /**
   * 按动作装配确认体与错误分流的纯函数实现见 templateLifecycleErrors.ts
   * （D18 单文件 ≤400 行拆出；enable/disable 带 effectiveFromPeriod，delete
   * 恰两字段不带该字段）。
   */

  /** 分发一条命令（新确认或冻结重放；旧 executeLifecycle :1308-1347） */
  async function execute(
    modalTemplateId: string | number,
    command: TemplateLifecycleFrozenCommand
  ): Promise<void> {
    submitting.value = true
    inFlightKey = command.key
    // 冻结命令原样重放：体已在装配时定形（delete 恰两字段），此处不再重建
    const body = command.body
    const period = command.period
    try {
      if (command.action === 'enable') {
        await options.api.enable(modalTemplateId, body as TemplateEnableBody, command.key)
      } else if (command.action === 'disable') {
        await options.api.disable(modalTemplateId, body as TemplateDisableBody, command.key)
      } else {
        await options.api.delete(modalTemplateId, body as TemplateDeleteBody, command.key)
      }
      submitting.value = false
      inFlightKey = null
      frozenCommand.value = null
      releaseFreeze(command)
      visible.value = false
      messager.success('操作成功')
      options.onActionSuccess?.()
      // 成功后必发一次详情重读（旧 :1338-1341）：抽屉开着同根则投喂
      const params = { periodType: period.periodType, periodKey: period.periodKey }
      options.api
        .get(modalTemplateId, params)
        .then((fresh) => options.onDetailReread?.(fresh))
        .catch(() => {
          // 成功写入成立；列表重读才是失败的权威展示
        })
    } catch (error) {
      submitting.value = false
      inFlightKey = null
      handleError(error, command)
    }
  }

  /** 错误分流六分支（旧 handleLifecycleError :1348-1397，顺序逐条一致） */
  function handleError(error: unknown, command: TemplateLifecycleFrozenCommand): void {
    // 新 http 通道的 rejection（BusinessError，原始 Result 挂 .raw）先经共享层
    // normalizeWriteError 归一化为旧链路口径，再喂共享层谓词分类；判别依据见
    // performance-shared/resultEnvelope.ts（T-0043 单一来源）
    const normalized = normalizeWriteError(error)
    const branch = classifyLifecycleError(normalized, lifecyclePredicates)
    if (branch === 'stale') {
      messager.warning(messageOf(normalized))
      frozenCommand.value = null
      releaseFreeze(command)
      visible.value = false
      options.onRefreshNeeded?.()
      return
    }
    if (branch === 'frozen') {
      messager.error(messageOf(normalized))
      frozenCommand.value = null
      releaseFreeze(command)
      visible.value = false
      return
    }
    if (branch === 'idempotencyMismatch') {
      // PERF_IDEMPOTENCY_PAYLOAD_MISMATCH：warning + 关弹窗 + 刷列表（旧 :1366-1371）
      messager.warning(messageOf(normalized))
      frozenCommand.value = null
      releaseFreeze(command)
      visible.value = false
      options.onRefreshNeeded?.()
      return
    }
    if (branch === 'inUse') {
      messager.error(messageOf(normalized))
      frozenCommand.value = null
      releaseFreeze(command)
      visible.value = false
      options.onRefreshNeeded?.()
      return
    }
    if (branch === 'unknown') {
      // 未知结果：精确的发起命令在页面级保留，跨弹窗关闭/取消/替换与周期导航存活
      pageFrozen.value = command
      messager.error(
        messageOf(normalized) + '。结果未知，本次操作已冻结，请重试提交或取消。重试不会重复提交。'
      )
      return
    }
    // 已知失败：解除冻结；下次确认是新逻辑命令、新键（即使弹窗保持打开）
    frozenCommand.value = null
    releaseFreeze(command)
    messager.error(messageOf(normalized))
    if (isMissingResourceResult(normalized)) {
      visible.value = false
      options.onRefreshNeeded?.()
    }
  }

  /** 仅当冻结属于正在结算的命令（同键）时解除（旧 releaseLifecycleFreeze :1402-1406） */
  function releaseFreeze(command: TemplateLifecycleFrozenCommand): void {
    if (!pageFrozen.value || pageFrozen.value.key === command.key) {
      pageFrozen.value = null
    }
  }

  /** 弹窗确认（旧 confirmLifecycle :1243-1302） */
  async function handleConfirm(payload: TemplateLifecycleConfirmPayload): Promise<void> {
    const currentAction = action.value
    if (inFlightKey) {
      messager.warning('已有生命周期操作正在提交中，请等待其结果')
      return
    }
    if (loading.value) {
      // 权威详情预读未完成：绝从未知状态发命令
      return
    }
    const modalTemplateId = pickNonEmptyId(detail.value?.templateId, pageFrozen.value?.templateId)
    if (currentAction == null || modalTemplateId == null) return
    if (frozenCommand.value) {
      // 只重放冻结命令（同 body/key）：不再校验、不重读原因/确认、不铸新键
      await execute(modalTemplateId, frozenCommand.value)
      return
    }
    if (needReason.value && !payload.reason.trim()) {
      messager.warning('请输入操作原因')
      return
    }
    if (needConfirm.value && !payload.confirmed) {
      messager.warning('请勾选确认')
      return
    }
    // 写体周期取页面当前周期（旧 :1273/:1279 与旧一致）
    const pagePeriod = options.getPeriodParams()
    if (!pagePeriod) {
      messager.error('请选择有效的考核周期')
      return
    }
    const command: TemplateLifecycleFrozenCommand = {
      action: currentAction,
      templateId: modalTemplateId,
      body: buildLifecycleBody(
        currentAction,
        detail.value?.rootVersion,
        pagePeriod,
        payload.reason.trim()
      ),
      key: generateKey(),
      // 命令捕获周期：预读留存的 record 周期优先，缺失回退页面周期
      // （旧 :1299 `modal.period || this.getPeriodParams()`）
      period: capturedPeriod ?? pagePeriod
    }
    frozenCommand.value = command
    await execute(modalTemplateId, command)
  }

  function close(): void {
    visible.value = false
  }

  /** 页面级冻结重放弹窗：只重放同 body/key（旧 openFrozenLifecycleModal :1185-1205） */
  function openFrozenModal(): void {
    const frozen = pageFrozen.value
    if (!frozen) return
    action.value = frozen.action
    title.value = '重试上次操作'
    message.value = frozenReplayMessage(frozen.action)
    loading.value = false
    submitting.value = false
    needReason.value = false
    needConfirm.value = false
    frozenCommand.value = {
      action: frozen.action,
      templateId: frozen.templateId,
      body: frozen.body,
      key: frozen.key,
      period: frozen.period
    }
    // 重放弹窗的捕获周期即冻结命令自带周期（旧 :1198/:1202）
    capturedPeriod = frozen.period
    detail.value = null
    visible.value = true
  }

  return {
    visible,
    action,
    title,
    message,
    loading,
    submitting,
    needReason,
    needConfirm,
    frozenCommand,
    pageFrozen,
    detail,
    open,
    handleConfirm,
    close,
    openFrozenModal
  }
}
