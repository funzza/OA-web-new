/**
 * 履约出场费用统计纯函数与 composable（T-0036 流程费用组，/stat/PerformanceOfContract）
 *
 * 旧④ = views/stat/PerformanceOfContract/Index.vue（368 行，接口均为页面 httpCall 直调，
 * 新仓收敛 src/api/stat，D18）。承接旧行为（`文件:行` 相对旧仓 src/views/stat/）：
 * - paramData 全字段（旧④:147-157）：无 entId/wfCode；`cause` 未在 paramData 声明、由
 *   下拉 v-model 动态添加（g4·G-11）——未选过则整个键不存在，选过（含选回「请选择」的
 *   空串）后随 body 提交，新仓以可选字段 + 条件附加对齐该实际行为
 * - 筛选（旧④:8-75）：申请人/申请人所在部门/项目名称 input + 事由常量下拉 + 时间段
 *   四件套（切 365 时 someYear 旧硬编码 2022，旧④:356，g4·G-04，LI-123 起统一为当前年；
 *   旧未注册
 *   <vue-datepicker-local> 换 el-date-picker，LI-118①/g4·G-03）；本页旧代码无起止倒置
 *   watch，不新增校验
 * - loadData（旧④:275-284）：POST /rpt/performanceOfContract/pageInfo，res.data → 分页，
 *   res.data.list → 表格；onSearch 不回第 1 页（旧④:337-339）；reloadData 重置重查
 * - 跳页（旧④:286-295）：跳页输入框绑 dataToPage 但 goToCurrPage 读未声明的 toPage →
 *   pageNo=NaN 查询失效（g4·G-02，纯前端缺陷按 D17 不复刻，新仓页码恒正整数）
 * - 费用明细弹窗（旧④:82-84,112-119,297-317）：POST detailPageInfo body 仅 {wfInstId}，
 *   res.data 直接为数组，成功后才开弹窗
 * - 附件弹窗（旧④:85-87,121-137,319-326）：GET getAttaches query {wfInstId}，res.data
 *   直接为数组；文件名点击/「预览」走 util.previewFile、「下载」走 util.downLoadFile
 *   （utils/util.js:468-485,519-542），新仓复用 src/api/file 既有封装
 * - 本页无导出、无权限码、无图表（核对表 5.5.3-5.5.6）
 */

import { computed, onMounted, reactive, ref } from 'vue'
import { useAuthStore } from '@/stores/auth'
import type { PageResult } from '@/types/api'
import { buildNotLoginFilePreviewHashUrl, buildOnlinePreviewUrl, getFileNameApi } from '@/api/file'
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

/** 旧 paramData 固定页大小（旧④:149） */
export const PERFORMANCE_PAGE_SIZE = 10

/** 事由下拉常量（旧④:30-35，value 为字符串） */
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

/** 时间段四件套之外的业务筛选项（旧④:8-38；cause 为 undefined 表示未选过，键不上送） */
export interface PerformanceFilterFields {
  applyManName: string
  orgName: string
  projectName: string
  cause?: string
}

/** 业务筛选项默认值（旧④:147-157 paramData 均为空串，cause 键不存在） */
export function createPerformanceFilter(): PerformanceFilterFields {
  return {
    applyManName: '',
    orgName: '',
    projectName: '',
    cause: undefined
  }
}

/**
 * 请求体（键序 = 旧 paramData 声明序 + 动态 cause 追加在末尾，对齐 Vue2 动态加键行为）：
 * startTime/endTime 为旧已声明键，未选提交 ''，选中提交 yyyy-MM-dd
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
  /** 登录态（预览地址所需 token/staffId/entId，先例见 bid-detection useBidFileActions） */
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
  /** 时间段四件套（切 365 默认年当前年，LI-123 统一；旧硬编码 2022，旧④:356） */
  const range = useStatDateRange()
  const startTimeModel = toProcCostDatePickerModel(range.startTime)
  const endTimeModel = toProcCostDatePickerModel(range.endTime)
  const dateTypeList = ref<DictValueItem[]>([])

  const dataPage = ref<PageResult<PerformanceOfContractItem> | null>(null)
  const dataList = computed(() => (Array.isArray(dataPage.value?.list) ? dataPage.value.list : []))
  const total = computed(() => dataPage.value?.total ?? 0)
  /** 旧 v-if='param.dateMod == 365'（宽松等价） */
  const isByYear = computed(() => Number(range.dateMod.value) === DATE_MOD_BY_YEAR)

  /** 费用明细弹窗（旧④:233-234,239,305-317） */
  const isShowDetail = ref(false)
  const detailList = ref<PerformanceDetailItem[]>([])
  /** 附件弹窗（旧④:237,240,319-326） */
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

  /** 加载（旧④:275-284 loadData） */
  async function loadData(): Promise<void> {
    loading.value = true
    try {
      const res = await performanceOfContractPageApi(currentParam())
      dataPage.value = res ?? null
    } catch {
      // 错误提示由 http 统一拦截器弹出（旧 catch 无处理）
    } finally {
      loading.value = false
    }
  }

  /** 查询（旧④:337-339 onSearch：直接 loadData，不回第 1 页） */
  function onSearch(): void {
    void loadData()
  }

  /** 重置（旧④:341-344 reloadData：深拷贝 paramData 后重查） */
  function reloadData(): void {
    Object.assign(filter, createPerformanceFilter())
    range.reset()
    pageNo.value = 1
    pageSize.value = PERFORMANCE_PAGE_SIZE
    void loadData()
  }

  /** 翻页/跳页（旧④:286-295；NaN 缺陷按 D17 修复，页码恒正整数） */
  function changePage(payload: { pageNo: number; pageSize: number }): void {
    pageNo.value = normalizeProcCostPageNo(payload.pageNo)
    pageSize.value = payload.pageSize
    void loadData()
  }

  /** 查看费用明细（旧④:297-299 showDetail → 305-317 getDetail：成功后才开弹窗） */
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

  /** 查看附件（旧④:301-303 showAttach → 319-326 getAttach） */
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

  /** 预览（旧④:333-335 onPreview → util.previewFile：onlinePreview 新窗口打开） */
  function onPreview(fileId: number | string | undefined): void {
    if (fileId === '' || fileId === null || fileId === undefined) return
    const url = buildOnlinePreviewUrl({
      fileId,
      token: authStore?.token,
      staffId: authStore?.userInfo?.staffId,
      entId: authStore?.userInfo?.entId
    })
    if (typeof window !== 'undefined') {
      window.open(url, '_blank')
    }
  }

  /** 下载（旧④:329-331 onDownload → util.downLoadFile：先取文件名再开同源下载地址） */
  async function onDownload(fileId: number | string | undefined): Promise<void> {
    if (fileId === '' || fileId === null || fileId === undefined) return
    try {
      const fileName = await getFileNameApi(fileId)
      if (typeof window !== 'undefined') {
        window.open(buildNotLoginFilePreviewHashUrl(fileId, fileName), '_blank')
      }
    } catch {
      // 旧 .then 失败即不开窗（错误提示由 http 统一拦截器弹出）
    }
  }

  /* 旧 created()：先发字典请求，再 loadData（旧④:258-267） */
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
