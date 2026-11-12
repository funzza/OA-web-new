/**
 * 我的异议处理写命令幂等状态机（T-0039 移植）
 *
 * 移植自旧 `frontend/src/views/performance/v2/objectionHandle/ObjectionHandle.vue`
 * 的 submitItemWrite/submitLateWrite/handleWriteRetry/clearRetainedWrite（只读
 * 参照基准 76d3468，VUE:733-933，行为零改动）。
 *
 * 一个逻辑命令一把 UUID v4 键并绑定捕获的周期/objectionId/evaluatorId/
 * action/note/correction/expectedVersion：POST 结算与成功后的刷新分别落定，
 * 只有未知 POST 传输结果保留确切命令等待同键重放，OBJECTION_HANDLE_REFRESH
 * 家族确定性失败清命令并刷新读取，两条刷新路径都读取原捕获周期；过期完成
 * 绝不触碰当前状态。保留命令存活期间唯一被接受的提交是其完全同键同内容的
 * 重放——只有无保留命令时才新铸键。
 */
import { ElMessage } from 'element-plus'
import {
  appendMyLateResolutionNote,
  generateIdempotencyKey,
  handleMyObjectionItem,
  type ObjectionCorrection
} from '@/api/performance-v2-eval'
import {
  isObjectionHandleRefreshError,
  isUnknownResultError,
  messageOf
} from '@/modules/performance-shared'
import {
  parseHandleResponseEnvelope,
  parseLateNoteResponseEnvelope,
  preservedResultOf,
  sameCorrection,
  waitingForOtherItemsLabel
} from './objectionHandleModel'

/** 保留的未知结果命令：处理（MAINTAIN/CORRECT）形态 */
export interface HandlePendingWrite {
  kind: 'handle'
  objectionId: number
  evaluatorId: number
  itemId: number
  period: { periodType: string; periodKey: string }
  action: 'MAINTAIN' | 'CORRECT'
  resolutionNote: string
  correction: ObjectionCorrection | null
  expectedVersion: number
  idempotencyKey: string
}

/** 保留的未知结果命令：补录说明形态 */
export interface LatePendingWrite {
  kind: 'late'
  objectionId: number
  itemId: number
  period: { periodType: string; periodKey: string }
  resolutionNote: string
  expectedVersion: number
  idempotencyKey: string
}

export type PendingWrite = HandlePendingWrite | LatePendingWrite

/** 结果横幅状态（kind late 用 info，否则 success；late 无更正差异，correction 可选） */
export interface OutcomeState {
  kind: 'handle' | 'late'
  itemId: number | null
  title: string
  detail: string
  correction?: unknown
}

/** 写命令机消费的页面状态投影（页面传入 reactive 状态对象） */
export interface ObjectionWritePageState {
  writeSubmitting: boolean
  writeRequestSeq: number
  pendingWrite: PendingWrite | null
  outcome: OutcomeState | null
  /** 刷新后的列表态：其一为真即视为「已提交，但刷新失败」提示条件 */
  itemsError: string | null
  itemsDenied: boolean
}

/** 写命令机的页面协作面：刷新读取与当前选中周期 */
export interface ObjectionWriteContext {
  page: ObjectionWritePageState
  /** 刷新 GET /objections：写完成后显式传原捕获周期 */
  refresh(period: { periodType: string; periodKey: string }): Promise<void>
  /** 当前选中周期（重放前一致性校验用） */
  selectedPeriod(): { periodType: string | null; periodKey: string | null }
}

/**
 * 创建写命令状态机。page 必须是页面 reactive 状态（本文件只改其
 * writeSubmitting/writeRequestSeq/pendingWrite/outcome 四个字段）。
 */
export function createObjectionWriteMachine(context: ObjectionWriteContext) {
  const page = context.page

  /**
   * 一个逻辑条目了结携带提交时刻生成的一把 Idempotency-Key（旧
   * VUE:733-818，行为零改动，含同步参数守卫的先后顺序）。
   */
  function submitItemWrite(
    objectionId: number,
    evaluatorId: number,
    itemId: number,
    period: { periodType: string; periodKey: string },
    action: 'MAINTAIN' | 'CORRECT',
    resolutionNote: string,
    correction: ObjectionCorrection | null,
    expectedVersion: number,
    idempotencyKey?: string
  ): Promise<boolean> {
    const retained = page.pendingWrite
    let key: string
    if (!period || !period.periodType || !period.periodKey) return Promise.resolve(false)
    if (page.writeSubmitting) return Promise.resolve(false)
    if (retained) {
      if (
        !idempotencyKey ||
        idempotencyKey !== retained.idempotencyKey ||
        retained.kind !== 'handle' ||
        objectionId !== retained.objectionId ||
        evaluatorId !== retained.evaluatorId ||
        itemId !== retained.itemId ||
        action !== retained.action ||
        resolutionNote !== retained.resolutionNote ||
        !sameCorrection(correction, retained.correction) ||
        expectedVersion !== retained.expectedVersion ||
        period.periodType !== retained.period.periodType ||
        period.periodKey !== retained.period.periodKey
      ) {
        return Promise.resolve(false)
      }
      key = retained.idempotencyKey
    } else {
      key = generateIdempotencyKey()
    }
    page.pendingWrite = {
      kind: 'handle',
      objectionId: objectionId,
      evaluatorId: evaluatorId,
      itemId: itemId,
      period: { periodType: period.periodType, periodKey: period.periodKey },
      action: action,
      resolutionNote: resolutionNote,
      correction: correction,
      expectedVersion: expectedVersion,
      idempotencyKey: key
    }
    page.writeSubmitting = true
    const seq = ++page.writeRequestSeq
    // 旧 VUE:773-818 是 .then().catch()：成功分支内的应答解析抛错（fail-closed）
    // 也必须进入统一失败落定（判未知结果 → 复位 writeSubmitting 并保留同键重放），
    // 故此处用 catch 而非 then 的双回调形态。
    return handleMyObjectionItem(
      objectionId,
      evaluatorId,
      period,
      action,
      resolutionNote,
      correction,
      expectedVersion,
      key
    )
      .then((payload) => {
        if (seq !== page.writeRequestSeq) return false
        const response = parseHandleResponseEnvelope({ data: payload })
        page.pendingWrite = null
        page.outcome = {
          kind: 'handle',
          itemId: (response.itemId as number | null) ?? null,
          title: response.state === 'CORRECTED' ? '处理项已更正' : '处理项已维持',
          detail: waitingForOtherItemsLabel(response) || '处理完成',
          // 服务端权威重算的前后事实；原样渲染，绝不在本地推导。
          correction: response.correction || null
        }
        ElMessage.success('异议处理项已提交')
        return refreshAfterWrite(seq, period, '异议处理项已提交，但刷新失败，请手动刷新查看')
      })
      .catch((error: unknown) => {
        return settleWriteFailure(seq, period, error)
      })
  }

  /** 补录说明的同一单键结算（旧 VUE:822-896）。 */
  function submitLateWrite(
    objectionId: number,
    period: { periodType: string; periodKey: string },
    itemId: number,
    resolutionNote: string,
    expectedVersion: number,
    idempotencyKey?: string
  ): Promise<boolean> {
    const retained = page.pendingWrite
    let key: string
    if (!period || !period.periodType || !period.periodKey) return Promise.resolve(false)
    if (page.writeSubmitting) return Promise.resolve(false)
    if (retained) {
      if (
        !idempotencyKey ||
        idempotencyKey !== retained.idempotencyKey ||
        retained.kind !== 'late' ||
        objectionId !== retained.objectionId ||
        itemId !== retained.itemId ||
        resolutionNote !== retained.resolutionNote ||
        expectedVersion !== retained.expectedVersion ||
        period.periodType !== retained.period.periodType ||
        period.periodKey !== retained.period.periodKey
      ) {
        return Promise.resolve(false)
      }
      key = retained.idempotencyKey
    } else {
      key = generateIdempotencyKey()
    }
    page.pendingWrite = {
      kind: 'late',
      objectionId: objectionId,
      itemId: itemId,
      period: { periodType: period.periodType, periodKey: period.periodKey },
      resolutionNote: resolutionNote,
      expectedVersion: expectedVersion,
      idempotencyKey: key
    }
    page.writeSubmitting = true
    const seq = ++page.writeRequestSeq
    // 与 submitItemWrite 同理：成功分支的应答解析抛错经 catch 统一落定。
    return appendMyLateResolutionNote(
      objectionId,
      period,
      itemId,
      resolutionNote,
      expectedVersion,
      key
    )
      .then((payload) => {
        if (seq !== page.writeRequestSeq) return false
        const response = parseLateNoteResponseEnvelope({ data: payload })
        page.pendingWrite = null
        page.outcome = {
          kind: 'late',
          itemId: (response.itemId as number | null) ?? null,
          title: '线下处理说明已登记（不可变更）',
          detail: '该处理项保持逾期未处理锁定状态；说明仅登记线下处理，不更正锁定结果。'
        }
        ElMessage.success('线下处理说明已登记')
        return refreshAfterWrite(seq, period, '说明已登记，但刷新失败，请手动刷新查看')
      })
      .catch((error: unknown) => {
        return settleWriteFailure(seq, period, error)
      })
  }

  /** 成功后的显式周期刷新：过期完成绝不触碰当前状态（旧 VUE:791-801/869-879）。 */
  function refreshAfterWrite(
    seq: number,
    period: { periodType: string; periodKey: string },
    refreshFailedMessage: string
  ): Promise<boolean> {
    return context.refresh(period).then(
      () => {
        if (seq !== page.writeRequestSeq) return false
        page.writeSubmitting = false
        if (page.itemsError || page.itemsDenied) {
          ElMessage.warning(refreshFailedMessage)
        }
        return true
      },
      () => {
        if (seq !== page.writeRequestSeq) return false
        page.writeSubmitting = false
        ElMessage.warning(refreshFailedMessage)
        return true
      }
    )
  }

  /**
   * 写失败的统一落定（旧 VUE:802-817/880-895）：未知保留、刷新家族清命令并
   * 刷新、其余清命令仅报错。三个谓词一律消费 preservedResultOf 解包后的保留
   * Result：新 core 的 BusinessError.code 恒为数值，不解 raw 则家族/未知分类
   * 全部失效（见 preservedResultOf 注释）。messageOf 直接读 rejection.message
   * ——BusinessError.message 对业务失败即 Result.message，对传输失败为可展示
   * 中文，与旧「Result.message 是唯一面向用户文本」等价。
   */
  function settleWriteFailure(
    seq: number,
    period: { periodType: string; periodKey: string },
    error: unknown
  ): Promise<boolean> {
    if (seq !== page.writeRequestSeq) return Promise.resolve(false)
    page.writeSubmitting = false
    const preserved = preservedResultOf(error)
    if (isUnknownResultError(preserved)) {
      ElMessage.warning('请求结果未知，请使用相同请求重试')
      return Promise.resolve(false)
    }
    if (isObjectionHandleRefreshError(preserved)) {
      page.pendingWrite = null
      ElMessage.warning(messageOf(error))
      return context.refresh(period).then(
        () => false,
        () => false
      )
    }
    page.pendingWrite = null
    ElMessage.error(messageOf(error))
    return Promise.resolve(false)
  }

  /** 以原载荷与原键重放未知结果的写命令（旧 VUE:898-928）。 */
  function handleWriteRetry(): Promise<boolean> {
    const retained = page.pendingWrite
    if (!retained || page.writeSubmitting) return Promise.resolve(false)
    const selected = context.selectedPeriod()
    if (
      retained.period.periodType !== selected.periodType ||
      retained.period.periodKey !== selected.periodKey
    ) {
      page.pendingWrite = null
      ElMessage.warning('考核周期已切换，原请求已作废，请重新操作')
      return Promise.resolve(false)
    }
    if (retained.kind === 'handle') {
      return submitItemWrite(
        retained.objectionId,
        retained.evaluatorId,
        retained.itemId,
        retained.period,
        retained.action,
        retained.resolutionNote,
        retained.correction,
        retained.expectedVersion,
        retained.idempotencyKey
      )
    }
    return submitLateWrite(
      retained.objectionId,
      retained.period,
      retained.itemId,
      retained.resolutionNote,
      retained.expectedVersion,
      retained.idempotencyKey
    )
  }

  /** 显式放弃保留的未知结果命令（旧 VUE:930-933）。 */
  function clearRetainedWrite(): void {
    if (page.writeSubmitting) return
    page.pendingWrite = null
  }

  return {
    submitItemWrite,
    submitLateWrite,
    handleWriteRetry,
    clearRetainedWrite
  }
}
