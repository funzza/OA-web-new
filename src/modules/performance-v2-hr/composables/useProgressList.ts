/**
 * 员工考核进度列表与筛选选项状态机（T-0040）
 *
 * 移植旧 Progress.vue 的列表/options 装载面（基准 76d3468，:483-522 data、
 * :686-815 与 :973-1075 方法，行为零改动）。要点：
 * - 三筛选（部门/进度/考核人）全部“空=全集”哨兵：空串/0/负数一律不发；
 *   progressStatus 非规范值客户端拒绝（PERF_PROGRESS_FILTER_INVALID）；
 *   筛选变化回第 1 页；周期切换清空三筛选（resetListSurface）。
 * - options 周期级：周期切换作废旧响应（optionsRequestSeq 世代隔离），
 *   考核人完成摘要由服务端全期计算，绝不随分页/部门/进度筛选收缩。
 * - 列表竞态守卫 listRequestSeq；withBoundedTimeout 20s 防请求悬挂
 *  （共享层 periodDiscovery.ts，等价旧 PERIOD_REQUEST_TIMEOUT_MS）。
 * - 分类错误态：denied（无权限整页块）/ periodInvalid（周期失效+重新发现）/
 *   filterInvalid（重置筛选）/ ProgressResponseError（fail-closed 文案）。
 */
import { reactive } from 'vue'
import { listEmployeeProgress, listEmployeeProgressOptions } from '@/api/performance-v2-hr/progress'
import {
  isProgressDeniedError,
  isProgressPeriodError,
  messageOf,
  reasonOf
} from '@/modules/performance-shared/resultReasons'
import { withBoundedTimeout } from '@/modules/performance-shared/periodDiscovery'
import {
  isProgressResponseError,
  parseEmployeeProgressListEnvelope,
  parseEmployeeProgressOptionsEnvelope,
  type EmployeeProgressRow,
  type ProgressOptionEvaluator
} from './progressParse'
import { evaluatorOptionFullLabel } from './progressLabels'

/** 筛选值非法的稳定 reason（旧 Progress.vue:477） */
const PROGRESS_FILTER_INVALID_REASON = 'PERF_PROGRESS_FILTER_INVALID'

/** 严格解析失败的 fail-closed 文案（旧 Progress.vue:478） */
export const UNCONFIRMABLE_PROGRESS_MESSAGE = '进度信息暂无法确认，请刷新或联系管理员'

/** options 部门下拉项（orgName 缺失时页面显示“部门信息未维护”） */
export interface OrgOptionItem {
  orgId: number
  orgName: string | null
}

/** options 考核人下拉项（value=evaluatorId；label 含完成摘要+计数） */
export interface EvaluatorOptionItem {
  value: number
  label: string
  completion: string
}

/** 列表请求参数（供单测断言参数组装；正值才出现对应键） */
export interface EmployeeProgressListQuery extends Record<string, unknown> {
  page: number
  pageSize: number
  currentOrgId?: number
  progressStatus?: string
  evaluatorId?: number
}

export interface UseProgressListDeps {
  /** 共享周期选择的 hasValidPeriod 计算属性（函数化注入） */
  hasValidPeriod: () => boolean
  /** 共享周期选择的 getPeriodParams（HISTORY 页回 selectedPeriod） */
  getPeriodParams: () => { periodType: string | null; periodKey: string | null }
  /** 有界超时上限（默认共享层 20s） */
  requestTimeoutMs?: number
}

/** 页面侧正整数守卫：正整数才作为单筛选发送（旧 Progress.vue:1001-1015 同款判断） */
function isSendablePositiveId(value: unknown): value is number {
  return (
    value != null &&
    value !== '' &&
    typeof value === 'number' &&
    Number.isFinite(value) &&
    Math.floor(value) === value &&
    value > 0
  )
}

export function useProgressList(deps: UseProgressListDeps) {
  const timeoutMs = deps.requestTimeoutMs ?? 20000
  // 分页与列表态（旧 :494-503）
  let listRequestSeq = 0
  let optionsRequestSeq = 0
  const state = reactive({
    pageSize: 10,
    currentPage: 1,
    listLoading: false,
    listError: null as string | null,
    listDenied: false,
    listPeriodInvalid: false,
    listFilterInvalid: false,
    listTotal: 0,
    rows: [] as EmployeeProgressRow[],
    // 周期级员工进度筛选：未设置一律从 GET /progress/employees 省略；
    // 空哨兵保持授权全集语义，0/负数绝不合法、绝不下发（旧 :504-510）。
    orgFilterValue: '' as number | '',
    progressFilterValue: '' as string | '',
    evaluatorFilterValue: '' as number | '',
    // 周期级筛选选项：来自 options 接口，绝不从当前员工页拼装、每次周期切换重载（旧 :511-518）
    orgOptions: [] as OrgOptionItem[],
    evaluatorOptions: [] as EvaluatorOptionItem[],
    optionsLoading: false,
    optionsError: null as string | null
  })

  /** 考核人筛选是否已设置（旧 evaluatorFilterSet :571-573） */
  function evaluatorFilterSet(): boolean {
    return state.evaluatorFilterValue != null && state.evaluatorFilterValue !== ''
  }

  /** 任一员工筛选生效（空态文案分档，旧 :574-578） */
  function hasActiveEmployeeFilters(): boolean {
    return state.orgFilterValue !== '' || state.progressFilterValue !== '' || evaluatorFilterSet()
  }

  /** 周期切换：作废在途催办后作废 options 态（旧 resetOptionsSurface :707-713） */
  function resetOptionsSurface(): void {
    optionsRequestSeq++
    state.optionsLoading = false
    state.optionsError = null
    state.orgOptions = []
    state.evaluatorOptions = []
  }

  /** 周期切换：清列表态并清空三筛选（旧 resetListSurface :714-728） */
  function resetListSurface(): void {
    state.listError = null
    state.listDenied = false
    state.listPeriodInvalid = false
    state.listFilterInvalid = false
    state.listTotal = 0
    state.currentPage = 1
    state.rows = []
    state.orgFilterValue = ''
    state.progressFilterValue = ''
    state.evaluatorFilterValue = ''
  }

  /**
   * 组装列表请求筛选（旧 :995-1015）：更聚焦读取——正整数 currentOrgId/
   * evaluatorId 或规范 progressStatus 是单一筛选，仅在用户选中时发送；
   * 空哨兵与 0/负数绝不发送；旧版 orgId/status/groupId 选择器绝不在此发送。
   */
  function buildListQuery(page: number): EmployeeProgressListQuery {
    const options: EmployeeProgressListQuery = { page, pageSize: state.pageSize }
    if (isSendablePositiveId(state.orgFilterValue)) {
      options.currentOrgId = state.orgFilterValue
    }
    if (state.progressFilterValue) {
      options.progressStatus = state.progressFilterValue
    }
    if (isSendablePositiveId(state.evaluatorFilterValue)) {
      options.evaluatorId = state.evaluatorFilterValue
    }
    return options
  }

  /**
   * 装载周期级筛选选项（shared SPEC §4，旧 :736-786）：有效当前部门 + 全期
   * 考核人完成摘要。摘要由服务端全期计算，绝不随页/部门/进度选择收缩；
   * 客户端绝不从行推导完成标签。
   */
  async function loadEmployeeOptions(): Promise<void> {
    if (!deps.hasValidPeriod()) return
    const seq = ++optionsRequestSeq
    const period = deps.getPeriodParams()
    state.optionsLoading = true
    state.optionsError = null
    let request: ReturnType<typeof listEmployeeProgressOptions>
    try {
      request = listEmployeeProgressOptions(period)
    } catch (error) {
      if (seq !== optionsRequestSeq) return
      state.optionsLoading = false
      state.optionsError = messageOf(error)
      state.orgOptions = []
      state.evaluatorOptions = []
      return
    }
    try {
      const envelope = await withBoundedTimeout(request, timeoutMs, '筛选选项请求超时，请稍后重试')
      if (seq !== optionsRequestSeq) return
      const parsed = parseEmployeeProgressOptionsEnvelope(envelope, period)
      state.orgOptions = parsed.departments.map((item) => ({
        orgId: item.orgId,
        orgName: item.orgName
      }))
      state.evaluatorOptions = parsed.evaluators.map((item: ProgressOptionEvaluator) => ({
        value: item.evaluatorId,
        label: evaluatorOptionFullLabel(item),
        completion: item.completion
      }))
      state.optionsLoading = false
    } catch (error) {
      if (seq !== optionsRequestSeq) return
      state.optionsLoading = false
      state.orgOptions = []
      state.evaluatorOptions = []
      if (isProgressResponseError(error)) {
        state.optionsError = UNCONFIRMABLE_PROGRESS_MESSAGE
        return
      }
      state.optionsError = messageOf(error)
    }
  }

  /** 筛选变化回第 1 页重查（旧 :787-795） */
  function loadFirstPage(): Promise<void> {
    return loadProgress(1)
  }

  /** 重置三筛选并回第 1 页（旧 :796-801） */
  function handleResetFilters(): Promise<void> {
    state.orgFilterValue = ''
    state.progressFilterValue = ''
    state.evaluatorFilterValue = ''
    return loadFirstPage()
  }

  /**
   * 装载员工进度列表（旧 loadProgress :979-1075）：停滞请求经
   * withBoundedTimeout 落入可重试错误态，spinner 永不无限旋转。
   */
  async function loadProgress(page: number): Promise<void> {
    if (!deps.hasValidPeriod()) return
    const requestedPage = page > 0 ? page : 1
    const seq = ++listRequestSeq
    const period = deps.getPeriodParams()
    state.listLoading = true
    state.listError = null
    state.listDenied = false
    state.listPeriodInvalid = false
    state.listFilterInvalid = false
    const query = buildListQuery(requestedPage)
    let request: ReturnType<typeof listEmployeeProgress>
    try {
      request = listEmployeeProgress(period, query)
    } catch (error) {
      // 客户端筛选拒绝（如非规范 status）：落入可重试的筛选非法态，未发任何请求。
      if (seq !== listRequestSeq) return
      state.listLoading = false
      state.rows = []
      state.listTotal = 0
      if (reasonOf(error) === PROGRESS_FILTER_INVALID_REASON) {
        state.listFilterInvalid = true
        state.listError = '筛选条件无效，请重新选择'
      } else {
        state.listError = messageOf(error)
      }
      return
    }
    try {
      const envelope = await withBoundedTimeout(request, timeoutMs, '考核进度请求超时，请稍后重试')
      if (seq !== listRequestSeq) return
      const parsed = parseEmployeeProgressListEnvelope(envelope, period, requestedPage)
      state.rows = parsed.items
      state.listTotal = parsed.total
      state.currentPage = parsed.page
      state.listLoading = false
    } catch (error) {
      if (seq !== listRequestSeq) return
      state.listLoading = false
      state.rows = []
      state.listTotal = 0
      if (isProgressDeniedError(error)) {
        state.listDenied = true
        state.listError = null
        return
      }
      if (isProgressPeriodError(error)) {
        state.listPeriodInvalid = true
        state.listError = messageOf(error)
        return
      }
      if (reasonOf(error) === PROGRESS_FILTER_INVALID_REASON) {
        state.listFilterInvalid = true
        state.listError = '筛选条件无效，请重新选择'
        return
      }
      if (isProgressResponseError(error)) {
        // 严格解析失败（schema/周期/类型/枚举不符）：以共享 SPEC §2.20 文案 fail-closed。
        state.listError = UNCONFIRMABLE_PROGRESS_MESSAGE
        return
      }
      state.listError = messageOf(error)
    }
  }

  /** 分页翻页（旧 handlePageChange :976-978） */
  function handlePageChange(page: number): Promise<void> {
    return loadProgress(page)
  }

  /**
   * 考核人明细行是否为当前筛选考核人（旧 :808-811）：选择仅高亮该考核人
   * 进度；员工整体阶段与每条可见明细保持完整渲染（shared SPEC §5）。
   */
  function isSelectedEvaluator(evaluatorId: number | null): boolean {
    return (
      state.evaluatorFilterValue != null &&
      state.evaluatorFilterValue !== '' &&
      evaluatorId != null &&
      evaluatorId === state.evaluatorFilterValue
    )
  }

  // 方法并入同一响应式对象（展开 reactive 会丢失响应性，改用 Object.assign）
  const methods = {
    evaluatorFilterSet,
    hasActiveEmployeeFilters,
    resetOptionsSurface,
    resetListSurface,
    buildListQuery,
    loadEmployeeOptions,
    loadFirstPage,
    handleResetFilters,
    loadProgress,
    handlePageChange,
    isSelectedEvaluator
  }
  return Object.assign(state, methods)
}

export type ProgressListController = ReturnType<typeof useProgressList>
