/**
 * 履约出场费用统计纯函数与 composable（/stat/PerformanceOfContract）
 *
 * 业务契约与保真要点：
 * - paramData 不含 entId/wfCode；`cause` 为条件附加键——未选过则整个键不存在，
 *   选过（含选回「请选择」的空串）后随 body 提交
 * - 切按年份查询时 someYear 默认当前年（LI-123）；时间段选择器使用 el-date-picker（LI-118①）
 * - 查询不回第 1 页；重置全参数回默认并回第 1 页；跳页页码恒正整数（D17）
 * - 费用明细弹窗 POST detailPageInfo body 仅 {wfInstId}，成功后才开弹窗
 * - 附件弹窗 GET getAttaches query {wfInstId}；预览/下载统一经平台 openProtectedFilePreview 收口（SEC-006）
 * - 本页无导出、无权限码、无图表
 */

import { computed, onMounted, reactive, ref } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { openProtectedFilePreview } from '@/core/platform'
import type { PageResult } from '@/types/api'
import {
  performanceOfContractAttachesApi,
  performanceOfContractDetailApi,
  performanceOfContractPageApi,
  type DictValueItem,
  type PerformanceAttachItem,
  type PerformanceDetailItem,
  type PerformanceOfContractItem,
  type PerformanceOfContractParams
} from '@/api/stat'
import { DATE_MOD_BY_YEAR, formatStatDate, useStatDateRange } from './useStatDateRange'
import {
  fetchProcCostDateModDict,
  normalizeProcCostPageNo,
  toProcCostDatePickerModel,
  type ProcCostDateRangeLike
} from './processRollbackReportShared'

/** 固定页大小 */
export const PERFORMANCE_PAGE_SIZE = 10

/** 事由下拉常量（value 为字符串） */
export interface PerformanceCauseOption {
  text: string
  value: string
}

export const PERFORMANCE_CAUSE_OPTIONS: readonly PerformanceCauseOption[] = [
  { text: '请选择', value: '' },
  { text: '约谈法定代表人', value: '0' },
  { text: '配合项目部履约检查', value: '1' },
  { text: '项目开销户及办理分公司', value: '2' }
] as const

/** 时间段四件套之外的业务筛选项（cause 为 undefined 表示未选过，键不上送） */
export interface PerformanceFilterFields {
  applyManName: string
  orgName: string
  projectName: string
  cause?: string
}

/** 业务筛选项默认值（均为空串，cause 键不存在） */
export function createPerformanceFilter(): PerformanceFilterFields {
  return {
    applyManName: '',
    orgName: '',
    projectName: '',
    cause: undefined
  }
}

/**
 * 请求体（动态 cause 条件追加在末尾）：
 * startTime/endTime 未选提交 ''，选中提交 yyyy-MM-dd
 */
export function buildPerformanceOfContractParam(
  filter: PerformanceFilterFields,
  range: ProcCostDateRangeLike,
  page: { pageNo: number; pageSize: number }
): PerformanceOfContractParams {
  const param: PerformanceOfContractParams = {
    pageNo: page.pageNo,
    pageSize: page.pageSize,
    applyManName: filter.applyManName,
    orgName: filter.orgName,
    projectName: filter.projectName,
    dateMod: range.dateMod,
    startTime: formatStatDate(range.startTime) ?? '',
    endTime: formatStatDate(range.endTime) ?? '',
    someYear: range.someYear
  }
  if (filter.cause !== undefined) param.cause = filter.cause
  return param
}

/**
 * 履约出场费用统计状态与交互 composable
 */
export function usePerformanceOfContract() {
  /** 登录态（在线预览所需 staffId/entId） */
  let authStore: ReturnType<typeof useAuthStore> | null = null
  try {
    authStore = useAuthStore()
  } catch {
    // 容错未挂载 pinia 的隔离单测环境
  }

  const loading = ref(false)
  const pageNo = ref(1)
  const pageSize = ref(PERFORMANCE_PAGE_SIZE)
  const filter = reactive<PerformanceFilterFields>(createPerformanceFilter())
  /** 时间段四件套（切 365 默认当前年，LI-123 统一） */
  const range = useStatDateRange()
  const startTimeModel = toProcCostDatePickerModel(range.startTime)
  const endTimeModel = toProcCostDatePickerModel(range.endTime)
  const dateTypeList = ref<DictValueItem[]>([])

  const dataPage = ref<PageResult<PerformanceOfContractItem> | null>(null)
  const dataList = computed(() => (Array.isArray(dataPage.value?.list) ? dataPage.value.list : []))
  const total = computed(() => dataPage.value?.total ?? 0)
  /** 按年份模式判定（dateMod == 365） */
  const isByYear = computed(() => Number(range.dateMod.value) === DATE_MOD_BY_YEAR)

  /** 费用明细弹窗 */
  const isShowDetail = ref(false)
  const detailList = ref<PerformanceDetailItem[]>([])
  /** 附件弹窗 */
  const isShowAttach = ref(false)
  const attaches = ref<PerformanceAttachItem[]>([])

  /** 当前请求体 */
  function currentParam(): PerformanceOfContractParams {
    return buildPerformanceOfContractParam(
      filter,
      {
        dateMod: range.dateMod.value,
        someYear: range.someYear.value,
        startTime: range.startTime.value,
        endTime: range.endTime.value
      },
      { pageNo: pageNo.value, pageSize: pageSize.value }
    )
  }

  /** 加载列表 */
  async function loadData(): Promise<void> {
    loading.value = true
    try {
      const res = await performanceOfContractPageApi(currentParam())
      dataPage.value = res ?? null
    } catch {
      // 错误提示由 http 统一拦截器弹出
    } finally {
      loading.value = false
    }
  }

  /** 查询：直接重查，不回第 1 页 */
  function onSearch(): void {
    void loadData()
  }

  /** 重置：恢复初始查询条件并回第 1 页重查 */
  function reloadData(): void {
    Object.assign(filter, createPerformanceFilter())
    range.reset()
    pageNo.value = 1
    pageSize.value = PERFORMANCE_PAGE_SIZE
    void loadData()
  }

  /** 翻页/跳页（页码恒正整数，D17） */
  function changePage(payload: { pageNo: number; pageSize: number }): void {
    pageNo.value = normalizeProcCostPageNo(payload.pageNo)
    pageSize.value = payload.pageSize
    void loadData()
  }

  /** 查看费用明细：成功后才开弹窗 */
  async function showDetail(wfInstId: number | string | undefined): Promise<void> {
    // 切换记录重开先清空上一条明细，防止闪旧数据（D18 弹窗重开全量重置）
    detailList.value = []
    try {
      const res = await performanceOfContractDetailApi({ wfInstId: wfInstId as number | string })
      detailList.value = Array.isArray(res) ? res : []
      isShowDetail.value = true
    } catch {
      // 错误提示由 http 统一拦截器弹出；失败不开弹窗
    }
  }

  /** 查看附件 */
  async function showAttach(wfInstId: number | string | undefined): Promise<void> {
    // 切换记录重开先清空上一条附件，防止闪旧数据（D18 弹窗重开全量重置）
    attaches.value = []
    try {
      const res = await performanceOfContractAttachesApi({ wfInstId: wfInstId as number | string })
      attaches.value = Array.isArray(res) ? res : []
      isShowAttach.value = true
    } catch {
      // 错误提示由 http 统一拦截器弹出；失败不开弹窗
    }
  }

  /** 预览：经平台适配器打开在线预览通道（严禁拼接 URL 明文 token，SEC-006） */
  async function onPreview(fileId: number | string | undefined): Promise<void> {
    if (fileId === '' || fileId === null || fileId === undefined) return
    await openProtectedFilePreview({
      fileId,
      mode: 'preview',
      staffId: authStore?.userInfo?.staffId ?? null,
      entId: authStore?.userInfo?.entId ?? null
    })
  }

  /** 下载：经平台适配器先取文件名再走下载通道；元数据查询失败时不开窗 */
  async function onDownload(fileId: number | string | undefined): Promise<void> {
    if (fileId === '' || fileId === null || fileId === undefined) return
    try {
      await openProtectedFilePreview({
        fileId,
        mode: 'download',
        failOnMetadataError: true
      })
    } catch {
      // 元数据查询失败不开窗（错误提示由 http 统一拦截器弹出）
    }
  }

  /* 挂载后先发字典请求，再加载列表 */
  onMounted(() => {
    void fetchProcCostDateModDict().then((list) => {
      dateTypeList.value = list
    })
    void loadData()
  })

  return {
    loading,
    pageNo,
    pageSize,
    filter,
    range,
    startTimeModel,
    endTimeModel,
    dateTypeList,
    dataPage,
    dataList,
    total,
    isByYear,
    isShowDetail,
    detailList,
    isShowAttach,
    attaches,
    currentParam,
    loadData,
    onSearch,
    reloadData,
    changePage,
    showDetail,
    showAttach,
    onPreview,
    onDownload
  }
}
