/**
 * 人工催办状态机（T-0040）
 *
 * 移植旧 Progress.vue 催办面（基准 76d3468，:487-493 data、:525-561 computed、
 * :819-961 方法，行为零改动）。语义要点：
 * - 一个逻辑催办一个 Idempotency-Key，确认弹窗通过后生成；唯一载荷就是
 *   {period,eventType} 加该键（请求头携带）。
 * - 传输结果未知（isUnknownResultError）：冻结 reminderUnknown 提示「催办结果
 *   未知（网络中断），请重试；不会重复发送新催办」，重试仅接受同键原 body
 *   重放，绝不铸造第二个逻辑催办；已知失败/成功都清命令。
 * - PERF_REMINDER_EVENT_INVALID：弃命令、刷新读取、绝不虚报成功。
 * - 催办范围由系统按待办义务确定；页面部门/进度/考核人筛选绝不影响催办范围。
 */
import { computed, reactive } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  dispatchReminder,
  generateProgressIdempotencyKey,
  isCanonicalReminderEventType,
  type ReminderEventType
} from '@/api/performance-v2-hr/progress'
import {
  isReminderDispatchRefreshError,
  isUnknownResultError,
  messageOf
} from '@/modules/performance-shared/resultReasons'
import { formatHandlingPeriodLabel } from '@/modules/performance-shared/periodDiscovery'
import { parseReminderDispatchEnvelope, type ReminderDispatchResult } from './progressReminderParse'
import { reminderEventLabel, reminderEventTypeOptions } from './progressLabels'

/** 确认弹窗通过后绑定命令的四元组（旧 Progress.vue:892-898） */
export interface PendingReminderCommand {
  periodType: string
  periodKey: string
  eventType: ReminderEventType
  idempotencyKey: string
}

export interface UseReminderDispatchDeps {
  /** canUrgeReminder：canDispatch && hasValidPeriod（函数化注入） */
  canUrge: () => boolean
  /** 共享周期选择的 getPeriodParams */
  getPeriodParams: () => { periodType: string | null; periodKey: string | null }
  /** 催办落定后的进度刷新（页面注入 loadProgress(1)） */
  reloadListFirstPage: () => void
}

export function useReminderDispatch(deps: UseReminderDispatchDeps) {
  let reminderRequestSeq = 0
  const state = reactive({
    reminderEventType: null as ReminderEventType | null,
    reminderSubmitting: false,
    reminderError: null as string | null,
    reminderUnknown: false,
    reminderResult: null as ReminderDispatchResult | null,
    pendingReminderCommand: null as PendingReminderCommand | null
  })

  /** 「重试同一催办」仅在 reminderUnknown 且非提交中可见（旧 :528-530） */
  const reminderRetryAvailable = computed(
    () =>
      Boolean(state.pendingReminderCommand) && state.reminderUnknown && !state.reminderSubmitting
  )

  /**
   * 已落定催办结果的异常对象（旧 :537-540）：携带异常的已知写入结果仍是已知
   * 结果——健康计数保持可见、异常在其旁呈现，绝不替代它们、绝不读作全成功。
   */
  const reminderFailureRows = computed(() => {
    if (!state.reminderResult || !Array.isArray(state.reminderResult.failedSubjects)) return []
    return state.reminderResult.failedSubjects
  })

  const reminderFailureDetail = computed(
    () => Boolean(state.reminderResult) && (state.reminderResult?.failedSubjectCount ?? 0) > 0
  )

  const reminderFailureText = computed(() => {
    // 模板之外守卫：无结果时裸解引用会对任何调用方抛 TypeError（旧 :544-550）。
    if (!state.reminderResult) return ''
    return (
      '本次催办有 ' +
      state.reminderResult.failedSubjectCount +
      ' 个待办对象未成功，请按下方明细处理后重新催办。'
    )
  })

  /** 六枚举选项数组（computed 保证 v-for 渲染面每轮完成，旧 :559-561） */
  const reminderEventOptions = computed(() => reminderEventTypeOptions())

  /**
   * 确认弹窗文案（旧 :819-829）：只展示事件类型与当前范围；站内文案不带
   * 分数/等级/系数/评语（§4.4 边界）；页面 org/status/evaluator 筛选绝不
   * 限定催办——服务端按授权集合重查 ACTIVE 义务，列表筛选绝不是催办目标
   * 选择器。
   *
   * LI-142 #9（T-0044 按 D17.1 去重）：旧页 :827-828 两句语义重复（「实际
   * 待办由系统按当前考核进度确定」出现两次），新仓合并为一句——信息不减
   * （筛选不限定范围 + 实际待办对象与业务日期由系统确定 + 同一催办不重复
   * 发送三条各陈述一次），仅消除重复句，属可观察文案差异。
   */
  function reminderScopeText(eventType: ReminderEventType): string {
    const period = deps.getPeriodParams()
    const label = formatHandlingPeriodLabel(
      period.periodType && period.periodKey
        ? { periodType: period.periodType, periodKey: period.periodKey }
        : null
    )
    const key = period.periodKey
    const periodText =
      label && key && label.indexOf(key) === -1 ? label + '（' + key + '）' : label || key || ''
    return (
      '将向当前授权范围发送站内催办提醒。事件类型：' +
      reminderEventLabel(eventType) +
      '；考核周期：' +
      periodText +
      '；范围：当前授权的进度对象（页面部门/进度/考核人筛选不影响催办范围，实际待办对象与业务日期由系统按当前考核进度确定）。' +
      '同一催办不会重复发送。'
    )
  }

  /** 周期切换作废在途催办（旧 resetReminderSurface :693-700） */
  function resetReminderSurface(): void {
    reminderRequestSeq++
    state.reminderSubmitting = false
    state.reminderError = null
    state.reminderUnknown = false
    state.reminderResult = null
    state.pendingReminderCommand = null
  }

  /**
   * 发起催办（旧 :863-903）：先选六枚举之一 → $confirm → 确认后重新校验周期
   * 未切换 → 生成幂等键绑定命令 → 提交。
   */
  async function requestReminderDispatch(): Promise<boolean> {
    if (!deps.canUrge() || state.reminderSubmitting) return false
    if (!isCanonicalReminderEventType(state.reminderEventType)) {
      ElMessage.warning('请先选择六种待办义务事件类型之一')
      return false
    }
    const period = deps.getPeriodParams()
    const eventType = state.reminderEventType
    try {
      await ElMessageBox.confirm(reminderScopeText(eventType), '确认人工催办', {
        type: 'warning',
        confirmButtonText: '确认催办',
        cancelButtonText: '取消'
      })
    } catch {
      return false
    }
    if (!deps.canUrge()) return false
    const current = deps.getPeriodParams()
    if (!current.periodType || !current.periodKey) return false
    if (current.periodType !== period.periodType || current.periodKey !== period.periodKey) {
      ElMessage.warning('考核周期已切换，请重新发起催办')
      return false
    }
    const key = generateProgressIdempotencyKey()
    state.pendingReminderCommand = {
      periodType: current.periodType,
      periodKey: current.periodKey,
      eventType,
      idempotencyKey: key
    }
    return submitReminderCommand(state.pendingReminderCommand)
  }

  /** 重试同一催办（旧 :910-914）：仅接受保留命令的同键原样重放 */
  function retryReminderDispatch(): Promise<boolean> {
    const retained = state.pendingReminderCommand
    if (!retained || state.reminderSubmitting) return Promise.resolve(false)
    return submitReminderCommand(retained)
  }

  /**
   * POST 落定与成功后的进度刷新分别落定（旧 :924-961）：刷新失败绝不误读为
   * 写入未知；只有 POST 传输结果未知才保留确切 method/path/payload 与幂等键；
   * PERF_REMINDER_EVENT_INVALID 弃在途命令、刷新读取、绝不虚报成功；陈旧
   * 完成态（被周期切换/重置超越）绝不触碰当前状态。
   */
  async function submitReminderCommand(command: PendingReminderCommand): Promise<boolean> {
    if (!command || state.reminderSubmitting) return false
    const seq = ++reminderRequestSeq
    state.reminderSubmitting = true
    state.reminderError = null
    state.reminderUnknown = false
    try {
      const envelope = await dispatchReminder(
        { periodType: command.periodType, periodKey: command.periodKey },
        command.eventType,
        command.idempotencyKey
      )
      if (seq !== reminderRequestSeq) return false
      state.reminderSubmitting = false
      state.reminderResult = parseReminderDispatchEnvelope(envelope)
      state.pendingReminderCommand = null
      refreshAfterReminder({ periodType: command.periodType, periodKey: command.periodKey })
      return true
    } catch (error) {
      if (seq !== reminderRequestSeq) return false
      state.reminderSubmitting = false
      if (isUnknownResultError(error)) {
        state.reminderUnknown = true
        return false
      }
      state.pendingReminderCommand = null
      state.reminderError = messageOf(error)
      if (isReminderDispatchRefreshError(error)) {
        refreshAfterReminder({ periodType: command.periodType, periodKey: command.periodKey })
      }
      return false
    }
  }

  /** 成功/需刷新后的读取刷新：仅当页面仍处于同一周期（旧 :956-961） */
  function refreshAfterReminder(period: { periodType: string; periodKey: string }): void {
    const current = deps.getPeriodParams()
    if (!period || !current.periodType || !current.periodKey) return
    if (current.periodType !== period.periodType || current.periodKey !== period.periodKey) return
    deps.reloadListFirstPage()
  }

  const methods = {
    reminderScopeText,
    resetReminderSurface,
    requestReminderDispatch,
    retryReminderDispatch,
    submitReminderCommand,
    refreshAfterReminder,
    // computed ref 并入 reactive 对象后访问自动解包（布尔/数组/文案/选项）
    reminderRetryAvailable,
    reminderFailureRows,
    reminderFailureDetail,
    reminderFailureText,
    reminderEventOptions
  }
  // reactive 包裹与 Object.assign(state, ...) 运行时等价（state 已是 reactive 代理，
  // 同一实例原样返回），仅让返回类型反映属性级 ref 自动解包（模板绑定不取到 ComputedRef）
  return reactive(Object.assign(state, methods))
}

export type ReminderDispatchController = ReturnType<typeof useReminderDispatch>
