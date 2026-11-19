/**
 * 投标项目统计页（/stat/bid）状态与动作（任务卡 T-0036 投标资金组）
 *
 * 对照旧 stat/bid/Index.vue:312-514（只读）：
 * - 加载时序（旧 created :312-331）：明细 → 成功后走势(getBarDate(1)) + 占比(getPieDate)
 *   链式发起；dateMod 字典 + projectCate/tenderMethod 用户字典 + 省列表并行加载
 * - 明细 POST /busi/bid/page 走 bid 业务端点（store/modules/bid/index.js:16-18），
 *   日期 yyyy-MM-dd；走势 /rpt/bid/statTrend、占比 /rpt/bid/statBid 日期为 ISO 形态
 * - pageNo 回写 res.data.pageNum（旧 :378）；查询回第 1 页、重置恢复 paramData
 * - 导出 /rpt/bid/export：旧页 formatTime 后写回污染 param（g3·bid-3），新实现
 *   以纯函数构造参数、不改写查询态（LI-118② Blob 鉴权下载）
 */

import { computed, reactive, ref } from 'vue'
import { useStatDateRange } from './useStatDateRange'
import {
  buildStatPieInput,
  buildTrendBarInput,
  type StatPieInput,
  type TrendBarInput
} from './statChartAssembly'
import {
  BID_STAT_PARAM_DEFAULTS,
  BID_STAT_TYPE_SWITCHES,
  BID_TREND_SWITCHES,
  buildBidStatParam,
  normalizeBidStatPageNo,
  resolveStatSwitchDef,
  withStatDetailDates,
  withStatTrendDates,
  type StatDateRangeSource
} from './bidStatReportPure'
import {
  bidStatApi,
  bidStatTrendApi,
  exportBidStatApi,
  getCustomDictValByKeyCodeApi,
  getSmDictValByKeyCodeApi,
  listProvinceApi,
  listSubAreaApi,
  pageBidApi,
  type AreaItem,
  type BidPageItem,
  type DictValueItem
} from '@/api/stat'

export function useBidStatView() {
  /** 时间段四件套（切 365 默认年当前年，LI-123 统一；旧硬编码 2018，旧 dateModChange :342-354） */
  const range = useStatDateRange()
  const state = reactive({ ...BID_STAT_PARAM_DEFAULTS })

  /** 明细/图表页签（旧 type，0 明细 / 1 图表，默认 0） */
  const type = ref(0)
  const loading = ref(false)
  const trendLoading = ref(false)
  const pieLoading = ref(false)
  const exporting = ref(false)

  const list = ref<BidPageItem[]>([])
  const total = ref(0)
  const trendType = ref(1)
  const trendInput = ref<TrendBarInput>({ labels: [], series: [] })
  const pieInput = ref<StatPieInput>({ labels: [], data: [] })

  /** dateMod 字典 + 项目类别/招标方式用户字典 + 省市下拉数据源 */
  const dateTypeList = ref<DictValueItem[]>([])
  const projectCateList = ref<DictValueItem[]>([])
  const tenderMethodList = ref<DictValueItem[]>([])
  const provinces = ref<AreaItem[]>([])
  const cities = ref<AreaItem[]>([])

  /** 关联流程弹窗状态（旧 onScanRelaFlow :489-494） */
  const relaProc = reactive({ visible: false, bidId: '' as number | string, title: '' })

  /** 当前完整查询参数（旧 this.param；日期保持 Date/'' 原样形态） */
  function rawParam() {
    const rangeSource: StatDateRangeSource = {
      dateMod: range.dateMod.value,
      someYear: range.someYear.value,
      startTime: range.startTime.value,
      endTime: range.endTime.value
    }
    return buildBidStatParam(state, rangeSource)
  }

  /** 旧 hasTrendData v-if：labels 非空即渲染（datasets 恒长度 1，旧 :148 条件实义） */
  const hasTrendData = computed(() => trendInput.value.labels.length > 0)
  const hasPieData = computed(
    () => pieInput.value.labels.length > 0 && pieInput.value.data.length > 0
  )

  /** 明细分页（旧 getPageInfo :367-388） */
  async function loadDetail() {
    loading.value = true
    try {
      const res = await pageBidApi(withStatDetailDates(rawParam()))
      list.value = res?.list || []
      total.value = res?.total || 0
      // 旧 pageNo 回写：this.param.pageNo = res.data.pageNum；空串/有限性/≥1 守卫由
      // normalizeBidStatPageNo 内部完成，非法值回落 fallback=原 state.pageNo，不误改页码
      state.pageNo = normalizeBidStatPageNo(res?.pageNum, state.pageNo)
      // 明细成功后链式发起走势与占比（旧 getBarDate(1) + getPieDate()）
      void loadTrend(1)
      void loadPie()
    } catch {
      // DEFECT-06（T-0057）：明细失败即落安全空列表并收 loading，不泄漏未捕获拒绝
      // （void loadDetail() 会变成 pageerror）；提示由 HTTP 拦截器负责
      list.value = []
      total.value = 0
    } finally {
      loading.value = false
    }
  }

  /** 走势图（旧 getBarDate :389-417；labels 直接取 xAxis，无「未知」兜底） */
  async function loadTrend(nextType: number) {
    trendType.value = nextType
    trendLoading.value = true
    const def = resolveStatSwitchDef(BID_TREND_SWITCHES, nextType)
    try {
      const items = await bidStatTrendApi(withStatTrendDates(rawParam()))
      trendInput.value = buildTrendBarInput(items, [{ name: def.name ?? '', field: def.field }])
    } catch {
      // DEFECT-06（T-0057）：走势失败落空输入（hasTrendData=false 走空态），不泄漏未捕获拒绝
      trendInput.value = { labels: [], series: [] }
    } finally {
      trendLoading.value = false
    }
  }

  /** 占比图（旧 getPieDate :418-448；维度由 param.statType 决定，labels 兜底「未知」） */
  async function loadPie() {
    pieLoading.value = true
    const def = resolveStatSwitchDef(BID_STAT_TYPE_SWITCHES, state.statType)
    try {
      const items = await bidStatApi(withStatTrendDates(rawParam()))
      pieInput.value = buildStatPieInput(items, def.field, 'num')
    } catch {
      // DEFECT-06（T-0057）：占比失败落空输入，不泄漏未捕获拒绝
      pieInput.value = { labels: [], data: [] }
    } finally {
      pieLoading.value = false
    }
  }

  /** 占比维度切换（旧 handleStatType :467-470：改 statType 后立即重查占比） */
  function changeStatType(nextType: number) {
    state.statType = nextType
    void loadPie()
  }

  /** 省份切换联动加载市列表（旧 getCurCities :454-461；不清空已选市，旧行为原样） */
  async function loadCities() {
    try {
      const res = await listSubAreaApi(state.province)
      cities.value = res || []
    } catch {
      cities.value = []
    }
  }

  /** 查询（旧 onSearch :477-481：回第 1 页） */
  function search() {
    state.pageNo = 1
    void loadDetail()
  }

  /** 重置（旧 reloadData :472-476：恢复 paramData 深拷贝后重查） */
  function reset() {
    Object.assign(state, BID_STAT_PARAM_DEFAULTS)
    range.reset()
    void loadDetail()
  }

  /** 分页变化（旧 changeCurrPage/goToCurrPage：更新页码后重查明细） */
  function changePage(payload: { pageNo: number; pageSize: number }) {
    state.pageNo = payload.pageNo
    state.pageSize = payload.pageSize
    void loadDetail()
  }

  /** 导出（旧 onOutput :497-512；LI-118② 改 Blob 鉴权下载，日期 yyyy-MM-dd） */
  async function exportData() {
    exporting.value = true
    try {
      await exportBidStatApi(withStatDetailDates(rawParam()))
    } catch {
      // DEFECT-06（T-0057）：导出失败不泄漏为未捕获 pageerror；提示由 HTTP 拦截器负责
    } finally {
      exporting.value = false
    }
  }

  /** 打开关联流程弹窗（旧 onScanRelaFlow） */
  function openRelaProc(row: BidPageItem) {
    relaProc.visible = true
    relaProc.bidId = row.bidId as number | string
    relaProc.title = row.projectName || ''
  }

  /** 初始化（旧 created 时序：明细 + 省列表 + 字典 ×3） */
  function init() {
    void loadDetail()
    void listProvinceApi()
      .then((res) => {
        provinces.value = res || []
      })
      .catch(() => {
        provinces.value = []
      })
    void getSmDictValByKeyCodeApi('dateMod')
      .then((res) => {
        dateTypeList.value = res || []
      })
      .catch(() => {
        dateTypeList.value = []
      })
    void getCustomDictValByKeyCodeApi('projectCate')
      .then((res) => {
        projectCateList.value = res || []
      })
      .catch(() => {
        projectCateList.value = []
      })
    void getCustomDictValByKeyCodeApi('tenderMethod')
      .then((res) => {
        tenderMethodList.value = res || []
      })
      .catch(() => {
        tenderMethodList.value = []
      })
  }

  init()

  return {
    range,
    state,
    type,
    loading,
    trendLoading,
    pieLoading,
    exporting,
    list,
    total,
    trendType,
    trendInput,
    pieInput,
    dateTypeList,
    projectCateList,
    tenderMethodList,
    provinces,
    cities,
    relaProc,
    hasTrendData,
    hasPieData,
    loadTrend,
    loadPie,
    changeStatType,
    loadCities,
    search,
    reset,
    changePage,
    exportData,
    openRelaProc
  }
}
