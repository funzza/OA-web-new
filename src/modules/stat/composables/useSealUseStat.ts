/**
 * 公章/项目章使用统计 composable 与纯函数
 *
 * 两页同构，仅 `wfCode`（'projectSealUse' / 'sealUse'）区分，由视图经 `wfCode` 注入。
 *
 * 业务契约与保真要点：
 * - paramData：isProject/dateMod/someYear/startTime/endTime/orgName/statType/sealDesc/pageNo/pageSize/wfCode；
 *   查询链路内 statType 切 1（按部门）/2（按公章）调 statTimes，导出恒 ''
 * - 查询链路：initData 清空 → pageSealUse → statTrend → statTimes(1) → statTimes(2) 串行
 * - 提交前 startTime/endTime 转 yyyy-MM-dd 字符串，空值为 undefined 由 JSON 省略
 * - 起止倒置双 watch：提示并清空当前改动侧
 * - 图表（LI-118④）：走势柱图序列「公章使用次数(次)」；部门/公章饼图 labels 取 `orgName/sealName || '未知'`
 * - 导出（LI-118②）：经 Header 鉴权 Blob 下载，参数键集保持一致（含 statType:'' 与空值键）
 */

import { computed, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import type { EChartsOption } from 'echarts'
import { buildBarOption } from '@/components/charts/chartPresets'
import type { PageResult } from '@/types/api'
import {
  exportSealUseApi,
  getCustomDictValByKeyCodeApi,
  getSmDictValByKeyCodeApi,
  pageSealUseApi,
  sealStatTimesApi,
  sealStatTrendApi,
  type DictValueItem,
  type SealUseStatItem,
  type SealUseStatParams,
  type SealUseTimesItem,
  type SealUseTrendItem
} from '@/api/stat'
import { DATE_MOD_BY_YEAR, formatStatDate, useStatDateRange } from './useStatDateRange'
import {
  buildSealStatDonutOption,
  buildStatPieInput,
  buildTrendBarInput,
  parseStatCount,
  sumStatPieTimes
} from './statChartAssembly'

/** 两页唯一实质差异（旧①:163 / 旧②:163） */
export type SealUseWfCode = 'projectSealUse' | 'sealUse'

/** 旧 paramData 固定页大小（旧①:162） */
export const SEAL_USE_PAGE_SIZE = 10

/** 走势柱图唯一序列名（旧①:330） */
export const SEAL_USE_TREND_SERIES_NAME = '公章使用次数(次)'

/** 业务筛选项（时间段四件套之外，旧①:23-43） */
export interface SealUseFilterFields {
  sealDesc: string
  orgName: string
  isProject: string
}

/** 时间段四件套的取值视图（useStatDateRange 状态的结构化形态） */
export interface SealUseDateRangeLike {
  dateMod: string | number
  someYear: string | number
  startTime: string | Date
  endTime: string | Date
}

/** 分页空壳（旧 initData:299-307 置 sealUsePage = {}） */
function emptySealUsePage(): PageResult<SealUseStatItem> {
  return { list: [], total: 0, pageSize: SEAL_USE_PAGE_SIZE, pages: 0 }
}

/**
 * 表格日期列展示（旧 dateFormat 过滤器等价，filter/time-filter.js:46-75）：
 * 空值回空串；字符串走 '-'→'/'、'T|Z'→' ' 后本地时区解析（旧 replace 语义），
 * 数字按毫秒时间戳解析（旧过滤器对数字会抛错，此为容错增强）；输出 yyyy-MM-dd
 */
export function formatStatCellDate(value: unknown): string {
  if (value === '' || value === null || value === undefined) return ''
  const date =
    typeof value === 'number'
      ? new Date(value)
      : new Date(String(value).replace(/-/g, '/').replace(/T|Z/g, ' ').trim())
  if (Number.isNaN(date.getTime())) return ''
  return formatStatDate(date) ?? ''
}

/** 起止倒置互斥单侧判定结果 */
export interface StatDateSideCheck {
  violated: boolean
  /** 命中时被清空一侧应写入的值（旧 watch 均置 ''） */
  clearValue?: ''
  message?: string
}

/**
 * 起止倒置互斥（旧①②:247-261 双 watch 的纯函数形态）：
 * - changed 为开始侧：开始晚于结束 → 清开始，提示「开始时间不能晚于结束时间」
 * - changed 为结束侧：结束早于开始 → 清结束，提示「结束时间不能早于开始时间」
 * - 另一侧为空不校验；同日不视为倒置
 */
export function checkStatDateSide(
  changed: 'startTime' | 'endTime',
  startTime: string | Date,
  endTime: string | Date
): StatDateSideCheck {
  const start = formatStatDate(startTime)
  const end = formatStatDate(endTime)
  if (!start || !end) return { violated: false }
  if (changed === 'startTime' && start > end) {
    return { violated: true, clearValue: '', message: '开始时间不能晚于结束时间' }
  }
  if (changed === 'endTime' && end < start) {
    return { violated: true, clearValue: '', message: '结束时间不能早于开始时间' }
  }
  return { violated: false }
}

/**
 * 查询链路请求体（pageSealUse / statTrend / statTimes 共用，旧①:317-319 深拷贝 param
 * 后仅格式化起止时间）：startTime/endTime 空 → undefined（JSON 丢键，不传语义）；
 * statType 由调用方按链路置 ''（明细/走势）或 1/2（占比，旧①:334,342）
 */
export function buildSealUseQuery(
  filter: SealUseFilterFields,
  range: SealUseDateRangeLike,
  page: { pageNo: number; pageSize: number },
  wfCode: SealUseWfCode,
  statType: string | number = ''
): SealUseStatParams {
  return {
    isProject: filter.isProject,
    dateMod: range.dateMod,
    someYear: range.someYear,
    startTime: formatStatDate(range.startTime),
    endTime: formatStatDate(range.endTime),
    orgName: filter.orgName,
    statType,
    sealDesc: filter.sealDesc,
    pageNo: page.pageNo,
    pageSize: page.pageSize,
    wfCode
  }
}

/**
 * 导出参数（旧①:377-387 onOutput 遍历原始 this.param 逐键拼接的等价形态）：
 * 全键原样保留（含 statType:'' 与空值键）；startTime/endTime 取控件原值
 * （el-date-picker value-format 后为 '' 或 yyyy-MM-dd 字符串，替代旧 Date 对象
 * 被拼成本地化字符串的缺陷，g1·G-03，键集不变）
 */
export function buildSealUseExportParams(
  filter: SealUseFilterFields,
  range: SealUseDateRangeLike,
  page: { pageNo: number; pageSize: number },
  wfCode: SealUseWfCode
): SealUseStatParams {
  return {
    isProject: filter.isProject,
    dateMod: range.dateMod,
    someYear: range.someYear,
    startTime: formatStatDate(range.startTime) ?? '',
    endTime: formatStatDate(range.endTime) ?? '',
    orgName: filter.orgName,
    statType: '',
    sealDesc: filter.sealDesc,
    pageNo: page.pageNo,
    pageSize: page.pageSize,
    wfCode
  }
}

/** 走势柱图 option（旧①:123-125,328-332：labels=xAxis、单序列 yAxis） */
export function buildSealUseTrendOption(rows: SealUseTrendItem[] | null): EChartsOption {
  // 空串归一由 statChartAssembly 的 Array.isArray 守卫负责（DEFECT-01）
  return buildBarOption(
    buildTrendBarInput(rows, [{ field: 'yAxis', name: SEAL_USE_TREND_SERIES_NAME }])
  )
}

/** 统计占比明细总用印次数（空串/非数字安全忽略） */
export function sumSealUseTimes(rows: SealUseTimesItem[] | null | undefined): number {
  return sumStatPieTimes(rows, 'times')
}

/** 部门用章占比饼图 option（旧①:127-131,336-340：orgName||'未知' + times） */
export function buildSealUseOrgPieOption(rows: SealUseTimesItem[] | null): EChartsOption {
  return buildSealStatDonutOption(buildStatPieInput(rows, 'orgName', 'times'))
}

/** 公章占比饼图 option（旧①:132-136,344-348：sealName||'未知' + times） */
export function buildSealUseSealPieOption(rows: SealUseTimesItem[] | null): EChartsOption {
  return buildSealStatDonutOption(buildStatPieInput(rows, 'sealName', 'times'))
}

/**
 * 公章/项目章使用统计状态容器（两视图共用，wfCode 区分）
 * 时间段四件套复用骨架 useStatDateRange（切 365 默认年当前年，LI-123 统一；旧硬编码 2018，核对表 2.2.1/G-02）
 */
export function useSealUseStat(wfCode: SealUseWfCode) {
  const filter = reactive<SealUseFilterFields>({ sealDesc: '', orgName: '', isProject: '' })
  const range = useStatDateRange()

  /** 明细列表(0)/统计图表(1)切换（旧①:10-13,356-358，切换不发请求） */
  const type = ref(0)
  const pageNo = ref(1)
  const pageSize = ref(SEAL_USE_PAGE_SIZE)
  const loading = ref(false)
  const loadError = ref('')
  const exporting = ref(false)

  const page = ref<PageResult<SealUseStatItem>>(emptySealUsePage())
  const trendRows = ref<SealUseTrendItem[]>([])
  const orgRows = ref<SealUseTimesItem[]>([])
  const sealRows = ref<SealUseTimesItem[]>([])

  /** 时间段字典（getSmDictValByKeyCode('dateMod')）与公章名称字典（用户字典 sealDesc） */
  const dateTypeList = ref<DictValueItem[]>([])
  const sealDescList = ref<DictValueItem[]>([])

  const trendOption = computed(() => buildSealUseTrendOption(trendRows.value))
  const orgPieOption = computed(() => buildSealUseOrgPieOption(orgRows.value))
  const sealPieOption = computed(() => buildSealUseSealPieOption(sealRows.value))
  const orgTotalTimes = computed(() => sumSealUseTimes(orgRows.value))
  const sealTotalTimes = computed(() => sumSealUseTimes(sealRows.value))
  /** 占比接口 statTimes 经 PageHelper 分页（Top 页），后端返回的分组总数（total）才是全量口径 */
  const orgGroupTotal = ref<number | null>(null)
  const sealGroupTotal = ref<number | null>(null)
  /** 总用印次数取明细全量 total（不随翻页变化），缺失/非法时才退回占比分页求和 */
  const totalSealTimes = computed(() => {
    const total = parseStatCount(page.value.total)
    if (total !== null && total > 0) return total
    if (orgTotalTimes.value > 0) return orgTotalTimes.value
    if (sealTotalTimes.value > 0) return sealTotalTimes.value
    return 0
  })
  const orgCount = computed(() => {
    const total = orgGroupTotal.value
    return total !== null && total >= orgRows.value.length ? total : orgRows.value.length
  })
  const sealCount = computed(() => {
    const total = sealGroupTotal.value
    return total !== null && total >= sealRows.value.length ? total : sealRows.value.length
  })
  /** 空数组不渲染（旧①:124,129,134 v-if 长度判断 → OaChart 空数据态） */
  const trendEmpty = computed(() => trendRows.value.length === 0)
  const orgEmpty = computed(() => orgRows.value.length === 0)
  const sealEmpty = computed(() => sealRows.value.length === 0)
  const isByYear = computed(() => Number(range.dateMod.value) === DATE_MOD_BY_YEAR)

  /** 数据初始化（旧①:299-307 initData） */
  function initData() {
    page.value = emptySealUsePage()
    trendRows.value = []
    orgRows.value = []
    sealRows.value = []
    orgGroupTotal.value = null
    sealGroupTotal.value = null
  }

  /** 查询链路（旧①:312-354 串行 Promise 链） */
  async function getPageInfo() {
    loading.value = true
    loadError.value = ''
    initData()
    try {
      const base = buildSealUseQuery(
        filter,
        {
          dateMod: range.dateMod.value,
          someYear: range.someYear.value,
          startTime: range.startTime.value,
          endTime: range.endTime.value
        },
        { pageNo: pageNo.value, pageSize: pageSize.value },
        wfCode
      )
      // 明细分页；pageNo 回写 pageNum（旧①:321-323）
      const pageRes = await pageSealUseApi(base)
      page.value = pageRes
      // pageNo 回写 pageNum（旧①:321-323）；防 Jackson2Object 空串 ""/0 污染分页态
      const rawPageNum: unknown = pageRes.pageNum
      if (
        rawPageNum !== '' &&
        rawPageNum != null &&
        Number.isFinite(Number(rawPageNum)) &&
        Number(rawPageNum) >= 1
      ) {
        pageNo.value = Number(rawPageNum)
      }
      // 走势（旧①:325-332）；空串 data 归一（DEFECT-01：Result.success() 无 data
      // 序列化为 data: ""，旧 `?? []` 不拦截空串）
      const trend = await sealStatTrendApi(base)
      trendRows.value = Array.isArray(trend) ? trend : []
      // 占比一鱼两吃：statType=1 按部门、=2 按公章（旧①:334-348）
      // statTimes 后端先 PageHelper.startPage 再分组，占比固定取第 1 页（Top 页），
      // 避免明细翻页后 startPage(N,10) 返回空 list 使 KPI 与饼图塌零
      const orgRes = await sealStatTimesApi({ ...base, statType: 1, pageNo: 1 })
      orgRows.value = Array.isArray(orgRes?.list) ? orgRes.list : []
      orgGroupTotal.value = parseStatCount(orgRes?.total)
      const sealRes = await sealStatTimesApi({ ...base, statType: 2, pageNo: 1 })
      sealRows.value = Array.isArray(sealRes?.list) ? sealRes.list : []
      sealGroupTotal.value = parseStatCount(sealRes?.total)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message.trim() : ''
      loadError.value =
        message && !/^-?\d+$/.test(message) ? message : '用章统计加载失败，请稍后重试'
    } finally {
      loading.value = false
    }
  }

  /** 字典加载（旧①:265-270 created 内两个独立 then，失败不阻断列表） */
  async function loadDicts() {
    try {
      const [dateRes, sealRes] = await Promise.all([
        getSmDictValByKeyCodeApi('dateMod'),
        getCustomDictValByKeyCodeApi('sealDesc')
      ])
      dateTypeList.value = Array.isArray(dateRes) ? dateRes : []
      sealDescList.value = Array.isArray(sealRes) ? sealRes : []
    } catch {
      // 与旧页一致：字典失败静默（旧 then 无 catch，仅不回填）
    }
  }

  /**
   * 视图切换（旧①:356-358 handleType：仅本地切换）
   * el-radio-group 的 update:model-value 回传宽类型（string|number|boolean|undefined），
   * 选项 :value 为数字 0/1，Number() 收窄无损
   */
  function handleType(next: number | string | boolean | undefined) {
    type.value = Number(next)
  }

  /** 查询（旧①:365-369 onSearch：回第 1 页） */
  function onSearch() {
    pageNo.value = 1
    void getPageInfo()
  }

  /** 重置（旧①:359-364 reloadData：恢复 paramData 默认后重查，pageNo 随之回 1） */
  function reloadData() {
    filter.sealDesc = ''
    filter.orgName = ''
    filter.isProject = ''
    range.reset()
    pageNo.value = 1
    void getPageInfo()
  }

  /** 翻页（旧①:372-376 changeCurrPage / goToCurrPage） */
  function changePage(next: { pageNo: number; pageSize: number }) {
    pageNo.value = next.pageNo
    pageSize.value = next.pageSize
    void getPageInfo()
  }

  /** 导出（旧①:377-387 onOutput；LI-118② 改 Blob 鉴权下载） */
  async function onOutput() {
    exporting.value = true
    try {
      await exportSealUseApi(
        buildSealUseExportParams(
          filter,
          {
            dateMod: range.dateMod.value,
            someYear: range.someYear.value,
            startTime: range.startTime.value,
            endTime: range.endTime.value
          },
          { pageNo: pageNo.value, pageSize: pageSize.value },
          wfCode
        )
      )
    } catch {
      // DEFECT-06（T-0057）：导出失败不泄漏为未捕获 pageerror；提示由 HTTP 拦截器负责
    } finally {
      exporting.value = false
    }
  }

  /** 起止倒置互斥（旧①:247-261 双 watch；el-date-picker @change 逐侧调用） */
  function checkDateSide(changed: 'startTime' | 'endTime') {
    const result = checkStatDateSide(changed, range.startTime.value, range.endTime.value)
    if (result.violated && result.message) {
      if (changed === 'startTime') range.startTime.value = result.clearValue ?? ''
      else range.endTime.value = result.clearValue ?? ''
      ElMessage.warning(result.message)
    }
  }

  return {
    filter,
    range,
    type,
    pageNo,
    pageSize,
    loading,
    loadError,
    exporting,
    page,
    dateTypeList,
    sealDescList,
    trendOption,
    orgPieOption,
    sealPieOption,
    orgTotalTimes,
    sealTotalTimes,
    totalSealTimes,
    orgCount,
    sealCount,
    trendEmpty,
    orgEmpty,
    sealEmpty,
    isByYear,
    getPageInfo,
    loadDicts,
    handleType,
    onSearch,
    reloadData,
    changePage,
    onOutput,
    checkDateSide
  }
}
