/**
 * 员工考核结果查询页状态 composable（T-0040 移植）
 *
 * 移植自旧 src/views/performance/v2/resultQuery/ResultQuery.vue（只读参照
 * 76d3468 基准，855 行）script 部分：周期发现（共享 usePeriodDiscovery，
 * 本页 entryClass=HISTORY 由路由解析）、目录筛选（部门级联树/员工联想）、
 * 列表竞态加载、详情弹窗与错误分类展示。无导出、无写操作、无幂等键。
 *
 * 事实口径（对照旧源码）：
 * - 权限：canRead = perf:result:read（旧 :481 checkCurrActionAuthed）
 * - 任一筛选变更都回第 1 页重查（旧 :578-585），绝不在当前页本地收窄
 * - 竞态：listRequestSeq（旧 :409,664,692,701）/ detailRequestSeq
 *   （旧 :436,731,740,749）递增丢弃陈旧响应；周期切换 resetListSurface
 *   清列表+详情全部态（旧 :555-567）
 * - 错误分类：isResultQueryDeniedError → 无权限块；isResultQueryPeriodError
 *   → 周期失效块+重新发现；其余 listError（旧 :706-716）
 */
import { computed, ref } from 'vue'
import type { LocationQuery } from 'vue-router'
import type { CascaderProps } from 'element-plus'
import { usePermission } from '@/core/permission'
import { usePeriodDiscovery } from '@/modules/performance-shared/usePeriodDiscovery'
import {
  isResultQueryDeniedError,
  isResultQueryPeriodError,
  pageErrorText
} from '@/modules/performance-shared/resultReasons'
import { toOrgCascaderTree } from '@/modules/performance-shared/orgCascaderTree'
import type { OrgCascaderNode } from '@/modules/performance-shared/orgCascaderTree'
import {
  discoverResultQueryPeriodsApi,
  getResultQueryDetailApi,
  listResultQueryResultsApi
} from '@/api/performance-v2-hr/result-query'
import type { ListResultQueryResultsOptions } from '@/api/performance-v2-hr/result-query'
import { getOrgTreeApi, listStaffCandidates } from '@/api/performance-v2-hr/directory'
import {
  RESULT_QUERY_SORT,
  RESULT_QUERY_STATUS_FILTER_OPTIONS,
  RESULT_QUERY_SORT_OPTIONS,
  normalizeGradeInput,
  parseResultQueryDetailEnvelope,
  parseResultQueryListEnvelope,
  resultRowDisplay
} from './resultQueryModel'
import type { ResultRowDisplay } from './resultQueryModel'

/**
 * 自有流程失败的中文引导映射（旧 RESULT_QUERY_ERROR_TEXTS，
 * ResultQuery.vue:384-393）；其余失败落到页面兜底文案，技术 reason/message
 * 只进开发者日志（见共享 resultReasons.pageErrorText）。
 */
const RESULT_QUERY_ERROR_TEXTS: Record<string, string> = {
  PERF_PERIOD_REQUIRED: '请选择考核周期后重试',
  PERF_INVALID_PERIOD: '考核周期无效，请重新选择',
  PERF_PERIOD_NOT_FOUND: '考核周期不存在或不可用，请重新选择',
  PERF_PERIOD_SELECTOR_INVALID: '筛选条件无效，请调整后重试',
  PERF_EMPLOYEE_ASSESSMENT_DISABLED: '本期员工考核未开启，暂无考核结果',
  PERF_RESULT_NOT_FOUND: '未找到该考核结果，可能已被刷新或移除',
  PERF_FORBIDDEN: '您没有查看考核结果的权限',
  PERF_DATA_SCOPE_DENIED: '您没有查看该范围考核结果的权限'
}

/** 列表失败兜底文案（旧 :713,716） */
const LIST_ERROR_FALLBACK = '加载考核结果失败，请重试'

/** 详情失败兜底文案（旧 :758） */
const DETAIL_ERROR_FALLBACK = '加载结果详情失败，请重试'

/** 周期发现失败兜底文案（旧 :542） */
const DISCOVERY_ERROR_FALLBACK = '周期发现失败，请稍后重试'

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value > 0
}

/** 员工联想候选行（el-autocomplete 下拉项） */
export interface ResultQueryStaffSuggestion {
  staffId: number
  staffName: string
}

/** 原始员工检索条目兼容形状 */
interface RawStaffCandidateItem {
  staffId?: number | string | null
  id?: number | string | null
  staff_id?: number | string | null
  staffName?: string | null
  name?: string | null
  staff_name?: string | null
}

/** 页面注入选项：当前路由（解析 entryClass 与周期还原） */
export interface UseResultQueryOptions {
  route?: { path?: string; query?: LocationQuery } | null
}

export function useResultQuery(options: UseResultQueryOptions) {
  const { hasPermission } = usePermission()
  /** 读权限一次性判定（旧 created :481） */
  const canRead = hasPermission('perf:result:read')

  const period = usePeriodDiscovery({
    discover: discoverResultQueryPeriodsApi,
    route: options.route,
    onPeriodChanged: handlePeriodChanged
  })

  // ---- 列表状态（旧 data :405-441） ----
  const pageSize = 10
  const currentPage = ref(1)
  const listLoading = ref(false)
  const listError = ref<string | null>(null)
  const listDenied = ref(false)
  const listPeriodInvalid = ref(false)
  const listTotal = ref(0)
  const rows = ref<ResultRowDisplay[]>([])
  let listRequestSeq = 0

  // ---- 目录筛选：orgId/staffId 仅为内部请求值，界面只展示业务名（旧 :415-426） ----
  const orgTreeOptions = ref<OrgCascaderNode[]>([])
  const orgFilterValue = ref<number | string | null>(null)
  const orgOptionsError = ref<string | null>(null)
  const orgCascaderProps: CascaderProps = {
    value: 'orgId',
    label: 'orgName',
    children: 'children',
    checkStrictly: true,
    emitPath: false
  }
  const staffFilterText = ref('')
  const staffFilterId = ref<number | null>(null)
  const statusFilterValue = ref('')
  const gradeFilterValue = ref('')
  const sortValue = ref<string>(RESULT_QUERY_SORT.DEFAULT)
  const statusFilterOptions = RESULT_QUERY_STATUS_FILTER_OPTIONS
  const sortOptions = RESULT_QUERY_SORT_OPTIONS

  // ---- 详情状态（旧 :434-440） ----
  const detailVisible = ref(false)
  const detailLoading = ref(false)
  const detailError = ref<string | null>(null)
  const detailDenied = ref(false)
  const detailRetryId = ref<number | null>(null)
  const detail = ref<ResultRowDisplay | null>(null)
  let detailRequestSeq = 0

  /** 周期下拉选中值：periodType|periodKey 拼接串（旧 computed :444-450，set 空） */
  const selectedPeriodValue = computed({
    get() {
      if (!period.selectedPeriod.periodType || !period.selectedPeriod.periodKey) return ''
      return period.selectedPeriod.periodType + '|' + period.selectedPeriod.periodKey
    },
    set() {
      /* 选择经 handlePeriodSelectChange 提交 */
    }
  })

  /**
   * 部门筛选选项来自常规鉴权 OA 目录树——与其他 v2 页同一权限安全的业务
   * 标签来源；读取失败只禁用部门筛选，授权列表本身继续可用（旧 :521-532）。
   */
  function loadDepartmentOptions(): Promise<void> {
    orgOptionsError.value = null
    return getOrgTreeApi()
      .then((data) => {
        orgTreeOptions.value = toOrgCascaderTree(data)
      })
      .catch(() => {
        // 常规读取：全局拦截器已展示一次后端消息；页面保留可重试内联态
        orgOptionsError.value = '部门筛选选项加载失败，请重试'
        orgTreeOptions.value = []
      })
  }

  /** 周期发现重试：页面持有面向用户文案，无权限/域失败映射中文（旧 :533-544） */
  function retryDiscovery(): Promise<unknown> {
    return period.loadDiscoveredPeriods().catch((error: unknown) => {
      if (isResultQueryDeniedError(error)) {
        period.periodDiscovery.error = '无权限访问员工考核结果查询周期'
        return
      }
      // mixin 已记录原始拒绝；页面负责面向用户文案，后端英文消息绝不进选择器
      period.periodDiscovery.error = pageErrorText(
        error,
        RESULT_QUERY_ERROR_TEXTS,
        DISCOVERY_ERROR_FALLBACK
      )
    })
  }

  /** 周期切换：清列表+详情全部态后回第 1 页重查（旧 onPeriodChanged :551-554） */
  function handlePeriodChanged(): void {
    resetListSurface()
    loadResults(1)
  }

  /** 清列表与详情全部状态（旧 :555-567） */
  function resetListSurface(): void {
    listError.value = null
    listDenied.value = false
    listPeriodInvalid.value = false
    listTotal.value = 0
    currentPage.value = 1
    rows.value = []
    detailVisible.value = false
    detail.value = null
    detailError.value = null
    detailDenied.value = false
    detailRetryId.value = null
  }

  /** 周期下拉 change：拆分拼接串后按发现列表应用（旧 :545-550） */
  function handlePeriodSelectChange(value: string | null | undefined): void {
    if (!value) return
    const parts = value.split('|')
    period.applyPeriodFromDiscovery({ periodType: parts[0], periodKey: parts[1] })
  }

  /**
   * 每次筛选变更都回第 1 页重查，让后端在授权全集上重新筛选与排序；
   * 本页绝不在当前页本地收窄（旧 :578-585）。
   */
  function handleFilterChange(): Promise<void> {
    return loadFirstPage()
  }

  /** 部门级联 change：值即 orgId，非正整数清空（旧 :586-593） */
  function handleOrgFilterChange(orgId: number | string | null): Promise<void> | undefined {
    if (orgId != null && !isPositiveInteger(orgId)) {
      orgFilterValue.value = null
      return undefined
    }
    orgFilterValue.value = orgId
    return handleFilterChange()
  }

  /**
   * 提交精确等级筛选（旧 :594-605）：后端只接受一个精确 grade 串，控件因此
   * 是显式文本输入而非选项列表（线上无等级目录，本页绝不升格为下拉）。
   * 提交值 trim，空白整体省略 grade；每次提交都回第 1 页在服务端全集上重查。
   */
  function handleGradeFilterCommit(value: unknown): Promise<void> {
    gradeFilterValue.value = normalizeGradeInput(value)
    return loadFirstPage()
  }

  /** 员工联想（旧 :606-628）：listStaffCandidates({staffName, pageSize:20})，映射 {staffId, staffName} */
  function fetchStaffCandidates(
    queryString: string,
    cb: (results: ResultQueryStaffSuggestion[]) => void
  ): void {
    const keyword = String(queryString || '').trim()
    if (!keyword) {
      cb([])
      return
    }
    listStaffCandidates({ staffName: keyword, pageSize: 20 })
      .then((data) => {
        const list = data && data.list ? data.list : []
        cb(
          list
            .map((item) => {
              const record = item as RawStaffCandidateItem
              return {
                staffId: Number(record.staffId || record.id || record.staff_id),
                staffName: String(record.staffName || record.name || record.staff_name || '')
              }
            })
            .filter((item) => item.staffId && item.staffName)
        )
      })
      .catch(() => {
        cb([])
      })
  }

  /** 选中联想项才置 staffFilterId（旧 :629-634） */
  function handleStaffSelect(item: unknown): Promise<void> | undefined {
    const record = item as { staffId?: unknown; staffName?: unknown } | null
    if (!record || !isPositiveInteger(record.staffId)) return undefined
    staffFilterId.value = record.staffId
    staffFilterText.value = String(record.staffName)
    return handleFilterChange()
  }

  /** 清空输入即清员工筛选（旧 :635-640） */
  function handleStaffInput(value: unknown): Promise<void> | undefined {
    if (String(value || '').trim() === '' && staffFilterId.value != null) {
      staffFilterId.value = null
      return handleFilterChange()
    }
    return undefined
  }

  /** 重置按钮恢复全部默认（旧 :641-648） */
  function handleResetFilters(): Promise<void> {
    orgFilterValue.value = null
    staffFilterText.value = ''
    staffFilterId.value = null
    statusFilterValue.value = ''
    gradeFilterValue.value = ''
    sortValue.value = RESULT_QUERY_SORT.DEFAULT
    return loadFirstPage()
  }

  function loadFirstPage(): Promise<void> {
    return loadResults(1)
  }

  function handlePageChange(page: number): Promise<void> {
    return loadResults(page)
  }

  /**
   * 加载列表（旧 :656-718）：只发非空权威选择器；后端在授权全集上筛选
   * 排序后才分页，省略 staffId/orgId 即全集，DEFAULT 排序以省略 sort 表达。
   * 递增请求序号丢弃陈旧响应；失败按无权限/周期失效/通用三分类。
   */
  function loadResults(page: number): Promise<void> {
    if (!period.hasValidPeriod.value) return Promise.resolve()
    const requestedPage = page > 0 ? page : 1
    const seq = ++listRequestSeq
    const periodParams = period.getPeriodParams()
    listLoading.value = true
    listError.value = null
    listDenied.value = false
    listPeriodInvalid.value = false
    const query: ListResultQueryResultsOptions = { page: requestedPage, pageSize }
    if (isPositiveInteger(staffFilterId.value)) {
      query.staffId = staffFilterId.value
    }
    if (isPositiveInteger(orgFilterValue.value)) {
      query.orgId = orgFilterValue.value
    }
    if (statusFilterValue.value != null && statusFilterValue.value !== '') {
      query.status = statusFilterValue.value
    }
    if (gradeFilterValue.value != null && String(gradeFilterValue.value).trim() !== '') {
      query.grade = String(gradeFilterValue.value).trim()
    }
    if (sortValue.value && sortValue.value !== RESULT_QUERY_SORT.DEFAULT) {
      query.sort = sortValue.value
    }
    return listResultQueryResultsApi(periodParams, query)
      .then((data) => {
        if (seq !== listRequestSeq) return
        const parsed = parseResultQueryListEnvelope(data, requestedPage)
        rows.value = parsed.items
          .map((row) => resultRowDisplay(row))
          .filter((row): row is ResultRowDisplay => row !== null)
        listTotal.value = parsed.total
        currentPage.value = parsed.page
        listLoading.value = false
      })
      .catch((error: unknown) => {
        if (seq !== listRequestSeq) return
        listLoading.value = false
        rows.value = []
        listTotal.value = 0
        if (isResultQueryDeniedError(error)) {
          listDenied.value = true
          listError.value = null
          return
        }
        if (isResultQueryPeriodError(error)) {
          listPeriodInvalid.value = true
          listError.value = pageErrorText(error, RESULT_QUERY_ERROR_TEXTS, LIST_ERROR_FALLBACK)
          return
        }
        listError.value = pageErrorText(error, RESULT_QUERY_ERROR_TEXTS, LIST_ERROR_FALLBACK)
      })
  }

  /** 打开详情：仅当前列表返回的 resultId 可开（旧 :719-728） */
  function openDetail(row: unknown): Promise<void> {
    const record = row as { resultId?: number } | null
    if (!record || !record.resultId) return Promise.resolve()
    const found = rows.value.find((item) => item && item.resultId === record.resultId)
    if (!found) return Promise.resolve()
    return loadDetail(found.resultId as number)
  }

  /** 加载详情（旧 :729-760）：序号守卫；解析失败/被拒为诚实表征 */
  function loadDetail(resultId: number): Promise<void> {
    const seq = ++detailRequestSeq
    detailVisible.value = true
    detailLoading.value = true
    detailError.value = null
    detailDenied.value = false
    detailRetryId.value = resultId
    detail.value = null
    return getResultQueryDetailApi(resultId)
      .then((data) => {
        if (seq !== detailRequestSeq) return
        const parsed = parseResultQueryDetailEnvelope(data)
        const display = resultRowDisplay(parsed)
        detail.value = display
        detailLoading.value = false
        if (!display) {
          detailError.value = '该员工考核结果当前不可见'
          return
        }
        detailRetryId.value = null
      })
      .catch((error: unknown) => {
        if (seq !== detailRequestSeq) return
        detailLoading.value = false
        detail.value = null
        if (isResultQueryDeniedError(error)) {
          detailDenied.value = true
          detailError.value = null
          return
        }
        detailError.value = pageErrorText(error, RESULT_QUERY_ERROR_TEXTS, DETAIL_ERROR_FALLBACK)
      })
  }

  return {
    // 权限与周期
    canRead,
    period,
    selectedPeriodValue,
    retryDiscovery,
    handlePeriodSelectChange,
    // 列表状态
    pageSize,
    currentPage,
    listLoading,
    listError,
    listDenied,
    listPeriodInvalid,
    listTotal,
    rows,
    // 筛选
    orgTreeOptions,
    orgFilterValue,
    orgOptionsError,
    orgCascaderProps,
    staffFilterText,
    staffFilterId,
    statusFilterValue,
    gradeFilterValue,
    sortValue,
    statusFilterOptions,
    sortOptions,
    loadDepartmentOptions,
    handleFilterChange,
    handleOrgFilterChange,
    handleGradeFilterCommit,
    fetchStaffCandidates,
    handleStaffSelect,
    handleStaffInput,
    handleResetFilters,
    loadFirstPage,
    handlePageChange,
    loadResults,
    // 详情
    detailVisible,
    detailLoading,
    detailError,
    detailDenied,
    detailRetryId,
    detail,
    openDetail,
    loadDetail
  }
}
