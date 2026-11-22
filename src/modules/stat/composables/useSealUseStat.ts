/**
 * 公章/项目章使用统计 composable 与纯函数（T-0036 印章证照组）
 *
 * 旧① = views/stat/projectSealUse/Index.vue（391 行）、旧② = views/stat/sealUse/Index.vue
 * （389 行）——两页逐行同构，仅 `wfCode`（'projectSealUse' / 'sealUse'）与两处空行差异
 * （diff 实测），故共用本 composable，由视图经 `wfCode` 区分（核对表 2.3 / 2.6-5）。
 *
 * 承接旧行为（行号相对旧仓 src/views/stat/，下同）：
 * - paramData 全字段（旧①:152-164）：isProject/dateMod/someYear/startTime/endTime/orgName/
 *   statType/sealDesc/pageNo/pageSize/wfCode；查询链路内 statType 被改为 1（按部门）/2
 *   （按公章）后调 statTimes，导出恒 ''（旧①:334,342,377-387）
 * - 查询链路（旧①:312-354）：initData 清空 → pageSealUse → statTrend → statTimes(1) →
 *   statTimes(2) 串行，任一失败 catch 收 loading；pageNo 回写 res.data.pageNum（旧①:323）
 * - 提交前 startTime/endTime 经 util.formatTime 转 yyyy-MM-dd 字符串，空值为
 *   undefined 被 JSON 丢键（G-04，由 useStatDateRange.formatStatDate 承接）
 * - 起止倒置双 watch（旧①:247-261）：改开始侧清开始提示「开始时间不能晚于结束时间」，
 *   改结束侧清结束提示「结束时间不能早于开始时间」
 * - 图表（旧①:123-136,325-348）：走势柱图 labels=xAxis、序列「公章使用次数(次)」；
 *   部门/公章两张饼图 labels 取 `orgName/sealName || '未知'`、数值取 times（LI-118④
 *   令牌色盘经 OaChart 注入，本文件只做形状装配）
 * - 导出（旧①:377-387）：旧 window.open 直拼 ?token= 全键 query（G-03）；LI-118② 改
 *   Blob 鉴权下载，参数键集与旧逐键一致（含 statType:'' 与空值键）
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
import { buildStatPieInput, buildStatPieOption, buildTrendBarInput } from './statChartAssembly'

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

/** 部门用章占比饼图 option（旧①:127-131,336-340：orgName||'未知' + times） */
export function buildSealUseOrgPieOption(rows: SealUseTimesItem[] | null): EChartsOption {
  return buildStatPieOption(buildStatPieInput(rows, 'orgName', 'times'))
}

/** 公章占比饼图 option（旧①:132-136,344-348：sealName||'未知' + times） */
export function buildSealUseSealPieOption(rows: SealUseTimesItem[] | null): EChartsOption {
  return buildStatPieOption(buildStatPieInput(rows, 'sealName', 'times'))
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
  }

  /** 查询链路（旧①:312-354 串行 Promise 链） */
  async function getPageInfo() {
    loading.value = true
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
      const orgRes = await sealStatTimesApi({ ...base, statType: 1 })
      orgRows.value = Array.isArray(orgRes?.list) ? orgRes.list : []
      const sealRes = await sealStatTimesApi({ ...base, statType: 2 })
      sealRows.value = Array.isArray(sealRes?.list) ? sealRes.list : []
    } catch {
      // DEFECT-06（T-0057）：任一环失败即保持 initData 已落定的安全空态并收 loading，
      // 绝不向上抛未处理的 Promise rejection（void getPageInfo() 会变成 pageerror）；
      // 错误提示由 HTTP 拦截器统一弹出（旧 catch 亦仅收 loading）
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
    exporting,
    page,
    dateTypeList,
    sealDescList,
    trendOption,
    orgPieOption,
    sealPieOption,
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
