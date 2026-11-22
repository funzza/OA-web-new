/**
 * 建造师证照费用统计纯函数与 composable（T-0036 流程费用组，/stat/ConstructorLicenceCost）
 *
 * 旧③ = views/stat/constructorLicenceCost/index.vue（406 行，接口均为页面 httpCall 直调，
 * 新仓收敛 src/api/stat，D18）。承接旧行为（`文件:行` 相对旧仓 src/views/stat/）：
 * - paramData 全字段（旧③:189-205）：entId 固定字符串 '1'、wfCode 固定
 *   'constructorLicenceCost'，冗余固定值原样提交（契约 #56-#58）
 * - 筛选常量（旧③:26-70）：计费周期 '0'月/'1'年/'2'三年/'3'五年；是否为公司标准 /
 *   是否增项 / 是否已过计费时效均为 '0'是、'1'否（0=是，语义反转原样保留，g4·G-08）
 * - 时间段四件套（旧③:72-99,325-337）：dateMod ''/365/字典；切 365 时 someYear 旧硬编码
 *   2022（g4·G-04），LI-123（T-0044）起统一为当前年；旧 <vue-datepicker-local> 未注册、起止恒空串
 *   （g4·G-03 / LI-024 / LI-118①），新仓换 el-date-picker：未选仍提交 ''，选中后提交
 *   yyyy-MM-dd 字符串；本页旧代码无起止倒置 watch，不新增校验
 * - loadData（旧③:346-375）：countCost 与 pageCost 并发同参双发，loading 由 pageCost 收口
 * - onSearch 不回第 1 页（旧③:377-379）；reloadData 深拷贝 paramData 重查（旧③:380-383）
 * - 列格式化（旧③:132-157,364-372）：payMode/isCompany/addItems 严格等于数字比较
 *   （g4·G-09）；companyStandard/addItemsStandard 经 toPercent；dateStart/dateEnd 经
 *   util.format(x,'yyyy-MM-dd')（旧逻辑在请求回调里改写行数据，新仓改为渲染期纯函数）
 * - 导出（旧③:385-392）：旧 window.open 拼 ?token= + util.obj2String(param) 全键；
 *   LI-118② 改 Blob 鉴权下载，参数键集与查询体一致（含 pageNo/pageSize/空串键），
 *   URL 无明文 token；按钮恒显示、无权限码（g4·G-07 保持旧行为）
 * - 旧 goToCurrPage 调用未定义的 this.getPageInfo()（旧③:320-323，点击即 TypeError，
 *   跳页实际失效）：纯前端缺陷按 D17 不复刻，由 OaTable 内置 el-pagination jumper 承接
 */

import { computed, onMounted, reactive, ref } from 'vue'
import type { PageResult } from '@/types/api'
import {
  constructorLicenceCostCountApi,
  constructorLicenceCostPageApi,
  exportConstructorLicenceCostApi,
  type ConstructorCostSummary,
  type ConstructorLicenceCostItem,
  type ConstructorLicenceCostParams,
  type DictValueItem
} from '@/api/stat'
import { DATE_MOD_BY_YEAR, formatStatDate, useStatDateRange } from './useStatDateRange'
import {
  fetchProcCostDateModDict,
  normalizeProcCostPageNo,
  toProcCostDatePickerModel,
  type ProcCostDateRangeLike
} from './processRollbackReportShared'

/** 旧 paramData 固定页大小（旧③:191） */
export const CONSTRUCTOR_COST_PAGE_SIZE = 10

/** 固定企业 ID（旧③:192，字符串 '1'） */
export const CONSTRUCTOR_COST_ENT_ID = '1'

/** 固定流程编码（旧③:204） */
export const CONSTRUCTOR_COST_WF_CODE = 'constructorLicenceCost'

/** 静态下拉选项（旧模板 b-form-select :options 字面量，value 均为字符串） */
export interface CostSelectOption {
  text: string
  value: string
}

/** 计费周期（旧③:28-33） */
export const COST_PAY_MODE_OPTIONS: readonly CostSelectOption[] = [
  { text: '请选择', value: '' },
  { text: '月', value: '0' },
  { text: '年', value: '1' },
  { text: '三年', value: '2' },
  { text: '五年', value: '3' }
] as const

/** 是否为公司标准 / 是否增项 / 是否已过计费时效（旧③:41-66：'0'是、'1'否，g4·G-08） */
export const COST_YES_NO_OPTIONS: readonly CostSelectOption[] = [
  { text: '请选择', value: '' },
  { text: '是', value: '0' },
  { text: '否', value: '1' }
] as const

/** 时间段四件套之外的业务筛选项（旧③:8-70） */
export interface ConstructorCostFilterFields {
  cateName: string
  ownerName: string
  orgName: string
  payMode: string
  isCompany: string
  addItems: string
  payOut: string
}

/** 业务筛选项默认值（旧③:193-199 均为空串） */
export function createConstructorCostFilter(): ConstructorCostFilterFields {
  return {
    cateName: '',
    ownerName: '',
    orgName: '',
    payMode: '',
    isCompany: '',
    addItems: '',
    payOut: ''
  }
}

/**
 * 请求体（countCost / pageCost / downCost 三接口共用，键序 = 旧 paramData 声明序）：
 * startTime/endTime 为旧已声明键，未选提交 ''（旧恒空串），选中提交 yyyy-MM-dd
 */
export function buildConstructorCostParam(
  filter: ConstructorCostFilterFields,
  range: ProcCostDateRangeLike,
  page: { pageNo: number; pageSize: number }
): ConstructorLicenceCostParams {
  return {
    pageNo: page.pageNo,
    pageSize: page.pageSize,
    entId: CONSTRUCTOR_COST_ENT_ID,
    cateName: filter.cateName,
    ownerName: filter.ownerName,
    orgName: filter.orgName,
    payMode: filter.payMode,
    isCompany: filter.isCompany,
    addItems: filter.addItems,
    payOut: filter.payOut,
    dateMod: range.dateMod,
    startTime: formatStatDate(range.startTime) ?? '',
    endTime: formatStatDate(range.endTime) ?? '',
    someYear: range.someYear,
    wfCode: CONSTRUCTOR_COST_WF_CODE
  }
}

/**
 * 百分比格式化（旧③:394-398 toPercent 逐字等价）：`Number(x*100).toFixed(1) + '%'`
 * null → '0.0%'；undefined → 'NaN%'（旧行为，后端字段恒有值时不触发）
 */
export function toCostPercent(value: number | string | null | undefined): string {
  const percent = Number((value as number) * 100).toFixed(1)
  return `${percent}%`
}

/**
 * 计费起止日期列（旧③:369-370 util.format(x,'yyyy-MM-dd')，utils/util.js:117-140）：
 * 空值显示空；字符串走 '-'→'/'、'T|Z'→' ' 后本地时区解析；数字按毫秒时间戳解析
 * （旧 util.format 对非字符串会抛错，g4·G-10，此为容错增强）；非法日期显示空
 */
export function formatCostDate(value: unknown): string {
  if (value === '' || value === null || value === undefined) return ''
  const date =
    typeof value === 'number'
      ? new Date(value)
      : new Date(String(value).replace(/-/g, '/').replace(/T|Z/g, ' ').trim())
  if (Number.isNaN(date.getTime())) return ''
  return formatStatDate(date) ?? ''
}

/** 计费周期列（旧③:132-137 严格等于数字：0月/1年/2三年/3五年，其余不显示，g4·G-09） */
export function costPayModeText(payMode: unknown): string {
  if (payMode === 0) return '月'
  if (payMode === 1) return '年'
  if (payMode === 2) return '三年'
  if (payMode === 3) return '五年'
  return ''
}

/** 是否为公司标准 / 是否增项列（旧③:139-142,149-152 严格等于数字：0是/1否） */
export function costYesNoText(flag: unknown): string {
  if (flag === 0) return '是'
  if (flag === 1) return '否'
  return ''
}

/**
 * 公司标准 / 增项标准列着色（旧③:144-147,154-157：标志 ===0 红、===1 灰，其余不渲染）
 * 返回语义色调名，由视图映射到设计令牌 class（D18 无硬编码色值）
 */
export function costStandardTone(flag: unknown): 'danger' | 'muted' | '' {
  if (flag === 0) return 'danger'
  if (flag === 1) return 'muted'
  return ''
}

/** 公司标准 / 增项标准列文案（旧 v-if 仅 0/1 两分支渲染百分比，其余留空） */
export function costStandardText(flag: unknown, standard: number | string | null | undefined) {
  return costStandardTone(flag) ? toCostPercent(standard) : ''
}

/** 汇总条目（StatSummaryBar items 形状） */
export interface CostSummaryItem {
  label: string
  value: string | number
}

/** 顶部 4 个统计位（旧③:110-123；未返回前为初始空串，旧③:280-283；已返回时对后端 Jackson null->"" 兜底 0） */
export function buildCostSummaryItems(
  summary: ConstructorCostSummary | null | undefined
): CostSummaryItem[] {
  if (summary == null) {
    return [
      { label: '人数', value: '' },
      { label: '证照数量', value: '' },
      { label: '证照种类', value: '' },
      { label: '累计审批费用', value: '' }
    ]
  }
  const normalizeMetric = (val: string | number | null | undefined): string | number =>
    val === '' || val == null ? 0 : val
  return [
    { label: '人数', value: normalizeMetric(summary.numPeople) },
    { label: '证照数量', value: normalizeMetric(summary.numLicence) },
    { label: '证照种类', value: normalizeMetric(summary.numCate) },
    { label: '累计审批费用', value: normalizeMetric(summary.numCost) }
  ]
}

/**
 * 建造师证照费用统计状态与交互 composable
 */
export function useConstructorLicenceCost() {
  const loading = ref(false)
  const exporting = ref(false)
  const pageNo = ref(1)
  const pageSize = ref(CONSTRUCTOR_COST_PAGE_SIZE)
  const filter = reactive<ConstructorCostFilterFields>(createConstructorCostFilter())
  /** 时间段四件套（切 365 默认年当前年，LI-123 统一；旧硬编码 2022，旧③:333） */
  const range = useStatDateRange()
  const startTimeModel = toProcCostDatePickerModel(range.startTime)
  const endTimeModel = toProcCostDatePickerModel(range.endTime)
  const dateTypeList = ref<DictValueItem[]>([])

  const summary = ref<ConstructorCostSummary | null>(null)
  const costPage = ref<PageResult<ConstructorLicenceCostItem> | null>(null)

  const costList = computed(() => (Array.isArray(costPage.value?.list) ? costPage.value.list : []))
  const total = computed(() => costPage.value?.total ?? 0)
  const summaryItems = computed(() => buildCostSummaryItems(summary.value))
  /** 旧 v-if='param.dateMod == 365'（宽松等价） */
  const isByYear = computed(() => Number(range.dateMod.value) === DATE_MOD_BY_YEAR)

  /** 当前请求体（查询与导出同源，旧均取 this.param） */
  function currentParam(): ConstructorLicenceCostParams {
    return buildConstructorCostParam(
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

  /** 加载（旧③:346-375 loadData：countCost 与 pageCost 并发同参双发） */
  async function loadData(): Promise<void> {
    const param = currentParam()
    loading.value = true
    void constructorLicenceCostCountApi(param)
      .then((res) => {
        summary.value = res ?? null
      })
      .catch(() => {
        // 错误提示由 http 统一拦截器弹出；旧 countCost 无 catch，不影响明细
      })
    try {
      const res = await constructorLicenceCostPageApi(param)
      costPage.value = res ?? null
    } catch {
      // 错误提示由 http 统一拦截器弹出
    } finally {
      loading.value = false
    }
  }

  /** 查询（旧③:377-379 onSearch：直接 loadData，不回第 1 页） */
  function onSearch(): void {
    void loadData()
  }

  /** 重置（旧③:380-383 reloadData：深拷贝 paramData 后重查） */
  function reloadData(): void {
    Object.assign(filter, createConstructorCostFilter())
    range.reset()
    pageNo.value = 1
    pageSize.value = CONSTRUCTOR_COST_PAGE_SIZE
    void loadData()
  }

  /** 翻页/跳页（旧③:320-323,339-344；旧跳页调用未定义方法已失效，按 D17 正常实现） */
  function changePage(payload: { pageNo: number; pageSize: number }): void {
    pageNo.value = normalizeProcCostPageNo(payload.pageNo)
    pageSize.value = payload.pageSize
    void loadData()
  }

  /** 导出费用明细（旧③:385-392 outputAccount；LI-118② Blob 鉴权下载，无权限码） */
  async function outputAccount(): Promise<void> {
    exporting.value = true
    try {
      await exportConstructorLicenceCostApi(currentParam())
    } catch {
      // DEFECT-06（T-0057）：导出失败不泄漏为未捕获 pageerror；提示由 HTTP 拦截器负责
    } finally {
      exporting.value = false
    }
  }

  /* 旧 created()：先发字典请求，再 loadData（旧③:303-312） */
  onMounted(() => {
    void fetchProcCostDateModDict().then((list) => {
      dateTypeList.value = list
    })
    void loadData()
  })

  return {
    loading,
    exporting,
    pageNo,
    pageSize,
    filter,
    range,
    startTimeModel,
    endTimeModel,
    dateTypeList,
    summary,
    summaryItems,
    costPage,
    costList,
    total,
    isByYear,
    currentParam,
    loadData,
    onSearch,
    reloadData,
    changePage,
    outputAccount
  }
}
