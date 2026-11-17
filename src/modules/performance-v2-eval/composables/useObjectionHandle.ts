/**
 * 我的异议处理页面状态编排（T-0039 移植）
 *
 * 移植自旧 `frontend/src/views/performance/v2/objectionHandle/ObjectionHandle.vue`
 * 的 data/computed 与读面/对话框编排（只读参照基准 76d3468，VUE:305-719 与
 * 897-933，行为零改动）；周期面经 `usePeriodDiscovery({ discover })` 注入承接
 * 旧 periodDiscoveryMixin，本页路由归 HISTORY（entryClass 由路由路径解析），
 * 周期选择按旧样保真用裸 el-select。写命令幂等状态机见
 * composables/objectionHandleWrites.ts。
 *
 * expectedVersion 唯一来源是 GET 行 itemVersion；处理可入=可处理且主状态处理
 * 中，补录可入=逾期锁定且未写过说明；写提交中否决一切周期切换。
 */
import { computed, reactive } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  discoverPeriods,
  getMyHandlingItems,
  type ObjectionCorrection
} from '@/api/performance-v2-eval'
import { isPermissionError, messageOf, usePeriodDiscovery } from '@/modules/performance-shared'
import { swStorage } from '@/core/storage'
import { usePermission } from '@/core/permission'
import {
  canOfferItemHandle,
  canOfferLateNote,
  itemHandleCommand,
  lateNoteCommand,
  normalizeCorrectionInput,
  parseHandlingItemsEnvelope,
  preservedResultOf,
  type ParsedHandlingItemRow
} from './objectionHandleModel'
import {
  createObjectionWriteMachine,
  type ObjectionWriteContext,
  type OutcomeState,
  type PendingWrite
} from './objectionHandleWrites'

/** 页面每次请求读取到服务端分页上限（旧 VUE:335 ITEMS_PAGE_SIZE） */
const ITEMS_PAGE_SIZE = 200

/** 处理对话框提交载荷（对话框组件本地表单经 emit 上抛） */
export interface HandleDialogPayload {
  action: 'MAINTAIN' | 'CORRECT'
  resolutionNote: string
  kpiItems: Array<{ key: string | null; score: number | null }>
  bonus: number | null
  deduction: number | null
  remark: string
}

/** 页面响应式状态面（旧 VUE data + 两个对话框的行引用） */
interface ObjectionHandlePageState {
  canHandle: boolean
  evaluatorStaffId: number | null
  items: ParsedHandlingItemRow[]
  itemsTotal: number
  itemsHasNext: boolean
  itemsPage: number
  itemsLoading: boolean
  itemsRequestSeq: number
  itemsError: string | null
  itemsDenied: boolean
  writeSubmitting: boolean
  writeRequestSeq: number
  pendingWrite: PendingWrite | null
  outcome: OutcomeState | null
  handleDialog: { open: boolean; row: ParsedHandlingItemRow | null }
  lateDialog: { open: boolean; row: ParsedHandlingItemRow | null }
}

function isPositiveInt(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value > 0
}

function isConcretePeriod(period: { periodType: unknown; periodKey: unknown }): boolean {
  return Boolean(period.periodType && period.periodKey)
}

/**
 * 页面状态编排入口。在组件 setup 内调用；`canHandle` 与考核人编号的读取、
 * 周期发现的首次加载等价旧 created（VUE:408-412）。
 */
export function useObjectionHandle() {
  const permission = usePermission()
  const page = reactive<ObjectionHandlePageState>({
    canHandle: false,
    evaluatorStaffId: null,
    items: [],
    itemsTotal: 0,
    itemsHasNext: false,
    itemsPage: 1,
    itemsLoading: false,
    itemsRequestSeq: 0,
    itemsError: null,
    itemsDenied: false,
    writeSubmitting: false,
    writeRequestSeq: 0,
    pendingWrite: null,
    outcome: null,
    handleDialog: { open: false, row: null },
    lateDialog: { open: false, row: null }
  })

  /**
   * 冻结的条目命令路径需要登录考核人本人 staffId（旧 VUE:427-435）。缺失或
   * 非正整数时页面整体只读，不提供任何写入。兼容缓存中存储十进制正整数字符串的形态。
   */
  function readUserInfoStaffId(): number | null {
    const userInfo = swStorage.get<{ staffId?: unknown }>('userInfo')
    const staffId = userInfo && userInfo.staffId
    if (isPositiveInt(staffId)) return staffId
    if (typeof staffId === 'string') {
      const trimmed = staffId.trim()
      if (/^[1-9]\d*$/.test(trimmed)) {
        const parsed = Number(trimmed)
        return isPositiveInt(parsed) ? parsed : null
      }
    }
    return null
  }

  const evaluatorStaffIdValid = computed(() => isPositiveInt(page.evaluatorStaffId))
  const handleWritesAvailable = computed(() => page.canHandle === true)

  const selectedPeriodValue = computed(() => {
    if (!periodControl.selectedPeriod.periodType || !periodControl.selectedPeriod.periodKey) {
      return ''
    }
    return periodControl.selectedPeriod.periodType + '|' + periodControl.selectedPeriod.periodKey
  })

  const retainedWriteTitle = computed(() => {
    const retained = page.pendingWrite
    if (!retained) return ''
    if (retained.kind === 'late') {
      return '补录说明请求结果未知（异议 ' + retained.objectionId + '）'
    }
    return (
      '异议处理请求结果未知（异议 ' +
      retained.objectionId +
      '，动作 ' +
      (retained.action === 'CORRECT' ? '更正' : '维持') +
      '）'
    )
  })

  /** 保留命令的 period 与当前选中周期完全一致才允许重试（旧 VUE:401-406）。 */
  const retainedWriteReplayable = computed(() => {
    const retained = page.pendingWrite
    if (!retained) return false
    return (
      retained.period.periodType === periodControl.selectedPeriod.periodType &&
      retained.period.periodKey === periodControl.selectedPeriod.periodKey
    )
  })

  function resetItemsSurface(): void {
    page.items = []
    page.itemsTotal = 0
    page.itemsHasNext = false
    page.itemsPage = 1
    page.itemsError = null
    page.itemsDenied = false
    page.itemsRequestSeq++
    page.itemsLoading = false
    page.writeRequestSeq++
    page.writeSubmitting = false
    closeHandleDialog()
    closeLateDialog()
  }

  /**
   * 刷新 GET /objections（考核人面）（旧 VUE:492-538）。写完成后显式传入
   * 原捕获周期，刷新绝不读取命令绑定周期之外的周期；序号守卫丢弃过期响应。
   */
  function loadItems(
    periodOverride?: { periodType: unknown; periodKey: unknown } | null,
    requestedPageArg?: number
  ): Promise<void> {
    let override = periodOverride || null
    const requestedPage =
      typeof requestedPageArg === 'number' && requestedPageArg > 0 ? requestedPageArg : 1
    if (override && (typeof override !== 'object' || !override.periodType || !override.periodKey)) {
      override = null
    }
    if (!periodControl.hasValidPeriod.value && !override) return Promise.resolve()
    const period = override || periodControl.getPeriodParams()
    if (!isConcretePeriod(period)) return Promise.resolve()
    const seq = ++page.itemsRequestSeq
    page.itemsLoading = true
    page.itemsError = null
    page.itemsDenied = false
    // 旧 VUE:511-537 是 .then().catch()：成功分支内的 fail-closed 解析抛错同样
    // 要被接住（itemsLoading 复位 + 首页清空 + 错误提示可重试），故用 catch 而
    // 非 then 双回调形态。
    return getMyHandlingItems(
      { periodType: period.periodType as string, periodKey: period.periodKey as string },
      { page: requestedPage, pageSize: ITEMS_PAGE_SIZE }
    )
      .then((payload) => {
        if (seq !== page.itemsRequestSeq) return
        const parsed = parseHandlingItemsEnvelope({ data: payload })
        if (requestedPage === 1) {
          page.items = parsed.rows
        } else {
          page.items = page.items.concat(parsed.rows)
        }
        page.itemsTotal = parsed.total
        page.itemsHasNext = parsed.hasNext
        page.itemsPage = parsed.page
        page.itemsLoading = false
      })
      .catch((error: unknown) => {
        if (seq !== page.itemsRequestSeq) return
        page.itemsLoading = false
        if (requestedPage === 1) {
          page.items = []
          page.itemsTotal = 0
          page.itemsHasNext = false
        }
        // 新 core 业务失败 reject 为 BusinessError{code,message,raw=原始
        // Result}：PERF_FORBIDDEN/PERF_DATA_SCOPE_DENIED 的 reasonCode 在
        // raw.data 上，须解 raw 后再分类（见 preservedResultOf）。
        if (isPermissionError(preservedResultOf(error))) {
          page.itemsDenied = true
          return
        }
        page.itemsError = messageOf(error)
      })
  }

  function loadMoreItems(): Promise<void> {
    return loadItems(null, page.itemsPage + 1)
  }

  function openHandleDialog(row: ParsedHandlingItemRow): void {
    if (!page.canHandle || !canOfferItemHandle(row)) return
    if (page.writeSubmitting || page.pendingWrite) return
    if (!evaluatorStaffIdValid.value) return
    page.handleDialog = { open: true, row: row }
  }

  function closeHandleDialog(): void {
    page.handleDialog.open = false
    page.handleDialog.row = null
  }

  function openLateDialog(row: ParsedHandlingItemRow): void {
    if (!page.canHandle || !canOfferLateNote(row)) return
    if (page.writeSubmitting || page.pendingWrite) return
    page.lateDialog = { open: true, row: row }
  }

  function closeLateDialog(): void {
    page.lateDialog.open = false
    page.lateDialog.row = null
  }

  /**
   * 写提交在途时否决一切周期切换（旧 VUE:462-468）：在途命令绑定捕获的周期，
   * 此时切换会让其完成刷新错误的周期面。
   */
  function beforePeriodChange(): boolean {
    if (page.writeSubmitting) {
      ElMessage.warning('异议处理请求进行中，请等待完成后再切换考核周期')
      return false
    }
    return true
  }

  const periodControl = usePeriodDiscovery({
    discover: discoverPeriods,
    route: useRoute(),
    beforePeriodChange,
    onPeriodChanged: () => {
      resetItemsSurface()
      void loadItems()
    }
  })

  /**
   * 写命令机接入：刷新读取显式传原捕获周期；重放一致性对比当前选中周期。
   */
  const writes = createObjectionWriteMachine({
    page,
    refresh: (period) => loadItems(period),
    selectedPeriod: () => ({
      periodType: periodControl.selectedPeriod.periodType,
      periodKey: periodControl.selectedPeriod.periodKey
    })
  } satisfies ObjectionWriteContext)

  /**
   * 显式确认后提交冻结条目命令（旧 VUE:605-668）。objectionId、evaluatorId、
   * expectedVersion（itemVersion）、周期、动作与更正全部取自点击时刻的同一条
   * GET 行、登录身份与当前表单；对话框打开期间周期被切换时本次点击作废，
   * 绝不发送错配的逻辑命令。保留命令存活期间本路径保持关闭：只有
   * handleWriteRetry 可以携带原载荷与原键提交。
   */
  function submitHandleFromDialog(payload: HandleDialogPayload): Promise<boolean> {
    const row = page.handleDialog.row
    let correction: ObjectionCorrection | null = null
    const note = typeof payload.resolutionNote === 'string' ? payload.resolutionNote.trim() : ''
    if (!row || !page.handleDialog.open) return Promise.resolve(false)
    if (page.pendingWrite || page.writeSubmitting) return Promise.resolve(false)
    if (!note) {
      ElMessage.error('请填写处理说明后再提交')
      return Promise.resolve(false)
    }
    if (payload.action === 'CORRECT') {
      try {
        correction = normalizeCorrectionInput({
          kpiItems: payload.kpiItems,
          bonus: payload.bonus,
          deduction: payload.deduction,
          remark: payload.remark
        })
      } catch (error) {
        ElMessage.error((error as Error).message)
        return Promise.resolve(false)
      }
    }
    let command: { objectionId: number; evaluatorId: number; expectedVersion: number }
    try {
      command = itemHandleCommand(row, page.evaluatorStaffId)
    } catch (error) {
      ElMessage.error((error as Error).message)
      return Promise.resolve(false)
    }
    const period = periodControl.getPeriodParams()
    const action = payload.action
    return (
      ElMessageBox.confirm(
        action === 'MAINTAIN'
          ? '将维持原评分（不修改本人评分），提交后不可更改。若这是最后一个处理项，将按统一结论处理，是否继续？'
          : '将更正本人的考核项、加分、减分和备注（权重、他人评分和员工填报不能改），系统会按完整考核表重算总分。提交后不可更改，是否继续？',
        action === 'MAINTAIN' ? '维持原评分' : '更正本人评分',
        {
          type: 'warning',
          confirmButtonText: '确认提交',
          cancelButtonText: '取消'
        }
      )
        .then(() => {
          const current = periodControl.getPeriodParams()
          if (current.periodType !== period.periodType || current.periodKey !== period.periodKey) {
            ElMessage.warning('考核周期已切换，请重新处理')
            return false
          }
          closeHandleDialog()
          return writes.submitItemWrite(
            command.objectionId,
            command.evaluatorId,
            row.itemId,
            { periodType: period.periodType as string, periodKey: period.periodKey as string },
            action,
            note,
            correction,
            command.expectedVersion
          )
        })
        // 旧 VUE:665-667 的 .catch(() => false)：确认取消与提交链路的任何拒绝
        // （submitItemWrite 自身已全分支 resolve，此处仅兜底）都不向外逃逸。
        .catch(() => false)
    )
  }

  /**
   * 显式确认后提交冻结补录说明（旧 VUE:674-719）。该路由永不接受 action 或
   * 更正；说明只追加且不可变。
   */
  function submitLateFromDialog(note: string): Promise<boolean> {
    const row = page.lateDialog.row
    const normalized = typeof note === 'string' ? note.trim() : ''
    if (!row || !page.lateDialog.open) return Promise.resolve(false)
    if (page.pendingWrite || page.writeSubmitting) return Promise.resolve(false)
    if (!normalized) {
      ElMessage.error('请填写处理说明后再提交')
      return Promise.resolve(false)
    }
    let command: { objectionId: number; itemId: number; expectedVersion: number }
    try {
      command = lateNoteCommand(row)
    } catch (error) {
      ElMessage.error((error as Error).message)
      return Promise.resolve(false)
    }
    const period = periodControl.getPeriodParams()
    return (
      ElMessageBox.confirm(
        '仅登记线下处理说明，不可更正已锁定结果；说明登记后不可修改，是否继续？',
        '补录线下处理说明',
        {
          type: 'warning',
          confirmButtonText: '确认登记',
          cancelButtonText: '取消'
        }
      )
        .then(() => {
          const current = periodControl.getPeriodParams()
          if (current.periodType !== period.periodType || current.periodKey !== period.periodKey) {
            ElMessage.warning('考核周期已切换，请重新登记')
            return false
          }
          closeLateDialog()
          return writes.submitLateWrite(
            command.objectionId,
            { periodType: period.periodType as string, periodKey: period.periodKey as string },
            command.itemId,
            normalized,
            command.expectedVersion
          )
        })
        // 旧 VUE:716-718 的 .catch(() => false)：确认取消与本链路任何拒绝都不外逃。
        .catch(() => false)
    )
  }

  /** 周期发现重试：权限拒绝固定为「无权限访问异议处理周期」（旧 VUE:443-450）。 */
  function retryDiscovery(): Promise<unknown> {
    return periodControl.loadDiscoveredPeriods().catch((error: unknown) => {
      // BusinessError 解 raw 后按 reasonCode 分类（PERF_FORBIDDEN/
      // PERF_DATA_SCOPE_DENIED），与旧保留 Result 语义等价。
      if (isPermissionError(preservedResultOf(error))) {
        periodControl.periodDiscovery.error = '无权限访问异议处理周期'
      }
    })
  }

  // 等价旧 created（VUE:408-412）：门禁权限码冻结为 perf:objection:handle，
  // 绝不提升为 perf:score:read，也不发明新菜单码。
  page.canHandle = permission.hasPermission('perf:objection:handle')
  page.evaluatorStaffId = readUserInfoStaffId()
  if (page.canHandle) {
    void retryDiscovery()
  }

  /** 周期下拉 change：split 后经 applyPeriodFromDiscovery 校验候选在列表内（旧 VUE:451-456）。 */
  function handlePeriodSelectChange(value: unknown): void {
    if (!value) return
    const parts = String(value).split('|')
    periodControl.applyPeriodFromDiscovery({ periodType: parts[0], periodKey: parts[1] })
  }

  return {
    page,
    periodControl,
    evaluatorStaffIdValid,
    handleWritesAvailable,
    selectedPeriodValue,
    retainedWriteTitle,
    retainedWriteReplayable,
    handlePeriodSelectChange,
    retryDiscovery,
    loadItems,
    loadMoreItems,
    openHandleDialog,
    closeHandleDialog,
    openLateDialog,
    closeLateDialog,
    submitHandleFromDialog,
    submitLateFromDialog,
    handleWriteRetry: writes.handleWriteRetry,
    clearRetainedWrite: writes.clearRetainedWrite
  }
}
