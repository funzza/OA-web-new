/**
 * 中标项目统计页（/stat/bidresult）状态与动作（任务卡 T-0036 投标资金组）
 *
 * 对照旧 stat/bidResult/Index.vue:343-500（只读）：
 * - 加载时序（旧 created :343-355）：明细 → 成功后走势(getBarDate(1)) + 开标人员统计
 *   (bidResultStat) 链式；dateMod 字典 + someYearList（listBusiDepartStaff 死映射不承接，g3·bidResult-1）
 * - 明细 POST /rpt/bidResult/page：响应 res.data.pageInfo 为分页对象、res.data.sumBidPrice
 *   为中标金额合计（工具栏「中标金额合计：N 万元」，初始 0）
 * - 走势 /rpt/bidResult/statTrend（labels 取 xAxis || '未知'）、开标人员统计与占比
 *   /rpt/bidResult/statBidResult（同一响应喂统计表 + 饼图，一鱼两吃）
 * - 中标金额预设 bidMoneyChange（g3·bidResult-4：e-1 作索引；「自定义」不改动区间；
 *   「全部」覆写为 undefined → POST 丢键）
 * - 重置不重置 bidMoney（旧 reloadData 仅恢复 paramData；动态 minPrice/maxPrice 随之消失）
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
  BID_MONEY_DEFAULT,
  BID_MONEY_LIST,
  BID_RESULT_STAT_PARAM_DEFAULTS,
  BID_RESULT_TREND_SWITCHES,
  TREND_UNKNOWN_LABEL,
  buildBidResultStatParam,
  normalizeBidStatPageNo,
  resolveBidMoneyRange,
  resolveStatSwitchDef,
  withStatDetailDates,
  withStatTrendDates,
  type StatDateRangeSource
} from './bidStatReportPure'
import {
  bidResultStatApi,
  bidResultStatTrendApi,
  exportBidResultApi,
  getSmDictValByKeyCodeApi,
  pageBidResultApi,
  type BidResultPageItem,
  type BidResultStatSummaryItem,
  type DictValueItem
} from '@/api/stat'

export function useBidResultStatView() {
  /** 时间段四件套（切 365 默认年当前年，LI-123 统一；旧硬编码 2018） */
  const range = useStatDateRange()
  const state = reactive({ ...BID_RESULT_STAT_PARAM_DEFAULTS })

  /** 明细/图表页签（0 明细 / 1 图表，默认 0） */
  const type = ref(0)
  const loading = ref(false)
  const trendLoading = ref(false)
  const statLoading = ref(false)
  const exporting = ref(false)

  const list = ref<BidResultPageItem[]>([])
  const total = ref(0)
  /** 中标金额合计（旧 :126、:416；初始 0） */
  const sumBidPrice = ref<number | string>(0)
  const trendType = ref(1)
  const trendInput = ref<TrendBarInput>({ labels: [], series: [] })
  const pieInput = ref<StatPieInput>({ labels: [], data: [] })
  /** 开标人员统计表数据（旧 listOpenBid，bidResultStat 同一响应） */
  const listOpenBid = ref<BidResultStatSummaryItem[]>([])

  const dateTypeList = ref<DictValueItem[]>([])
  /** 中标金额预设（独立于 param；默认 1 全部，旧 data bidMoney: 1） */
  const bidMoney = ref<number | ''>(BID_MONEY_DEFAULT)
  const bidMoneyList = BID_MONEY_LIST

  /** 关联流程弹窗状态（旧 onScanRelaFlow :484-488，取 item.bidId/item.bidName） */
  const relaProc = reactive({ visible: false, bidId: '' as number | string, title: '' })

  function rawParam() {
    const rangeSource: StatDateRangeSource = {
      dateMod: range.dateMod.value,
      someYear: range.someYear.value,
      startTime: range.startTime.value,
      endTime: range.endTime.value
    }
    return buildBidResultStatParam(state, rangeSource)
  }

  const hasTrendData = computed(() => trendInput.value.labels.length > 0)
  const hasPieData = computed(
    () => pieInput.value.labels.length > 0 && pieInput.value.data.length > 0
  )

  /** 明细分页（旧 getPageInfo :402-421；响应取 pageInfo 与顶层 sumBidPrice） */
  async function loadDetail() {
    loading.value = true
    try {
      const res = await pageBidResultApi(withStatDetailDates(rawParam()))
      const pageInfo = res?.pageInfo
      list.value = pageInfo?.list || []
      total.value = pageInfo?.total || 0
      // 空串/有限性/≥1 守卫由 normalizeBidStatPageNo 内部完成，非法值回落 fallback=原 state.pageNo
      state.pageNo = normalizeBidStatPageNo(pageInfo?.pageNum, state.pageNo)
      sumBidPrice.value = res?.sumBidPrice ?? 0
      // 明细成功后链式发起走势与开标人员统计（旧 :417-420）
      void loadTrend(1)
      void loadStat()
    } catch {
      // DEFECT-06（T-0057）：明细失败落安全空态并收 loading，不泄漏未捕获拒绝
      list.value = []
      total.value = 0
      sumBidPrice.value = 0
    } finally {
      loading.value = false
    }
  }

  /** 走势图（旧 getBarDate :434-461；labels 取 xAxis || '未知'） */
  async function loadTrend(nextType: number) {
    trendType.value = nextType
    trendLoading.value = true
    const def = resolveStatSwitchDef(BID_RESULT_TREND_SWITCHES, nextType)
    try {
      const items = await bidResultStatTrendApi(withStatTrendDates(rawParam()))
      trendInput.value = buildTrendBarInput(items, [{ name: def.name ?? '', field: def.field }], {
        unknownLabel: TREND_UNKNOWN_LABEL
      })
    } catch {
      // DEFECT-06（T-0057）：走势失败落空输入，不泄漏未捕获拒绝
      trendInput.value = { labels: [], series: [] }
    } finally {
      trendLoading.value = false
    }
  }

  /** 开标人员统计 + 占比（旧 bidResultStat :420-427；一鱼两吃：统计表 + 饼图） */
  async function loadStat() {
    statLoading.value = true
    try {
      const items = await bidResultStatApi(withStatTrendDates(rawParam()))
      // 空串 data 归一（DEFECT-01）
      listOpenBid.value = Array.isArray(items) ? items : []
      pieInput.value = buildStatPieInput(items, 'bidOpenManName', 'num')
    } catch {
      // DEFECT-06（T-0057）：统计失败落空输入，不泄漏未捕获拒绝
      listOpenBid.value = []
      pieInput.value = { labels: [], data: [] }
    } finally {
      statLoading.value = false
    }
  }

  /** 中标金额预设联动（旧 bidMoneyChange :366-374；「自定义」'' 直接返回不改动） */
  function changeBidMoney(nextValue: number | '') {
    bidMoney.value = nextValue
    const patch = resolveBidMoneyRange(nextValue)
    if (patch) {
      state.minPrice = patch.minPrice
      state.maxPrice = patch.maxPrice
    }
  }

  function search() {
    state.pageNo = 1
    void loadDetail()
  }

  /** 重置（旧 reloadData :465-470：仅恢复 paramData，bidMoney 不重置；动态区间键随之消失） */
  function reset() {
    Object.assign(state, BID_RESULT_STAT_PARAM_DEFAULTS)
    delete state.minPrice
    delete state.maxPrice
    range.reset()
    void loadDetail()
  }

  function changePage(payload: { pageNo: number; pageSize: number }) {
    state.pageNo = payload.pageNo
    state.pageSize = payload.pageSize
    void loadDetail()
  }

  /** 导出（旧 onOutput :491-499；LI-118② Blob 鉴权下载；日期对齐明细 yyyy-MM-dd 形态） */
  async function exportData() {
    exporting.value = true
    try {
      await exportBidResultApi(withStatDetailDates(rawParam()))
    } catch {
      // DEFECT-06（T-0057）：导出失败不泄漏为未捕获 pageerror；提示由 HTTP 拦截器负责
    } finally {
      exporting.value = false
    }
  }

  function openRelaProc(row: BidResultPageItem) {
    relaProc.visible = true
    relaProc.bidId = row.bidId as number | string
    relaProc.title = row.bidName || ''
  }

  /** 初始化（旧 created 时序：明细 + dateMod 字典） */
  function init() {
    void loadDetail()
    void getSmDictValByKeyCodeApi('dateMod')
      .then((res) => {
        dateTypeList.value = res || []
      })
      .catch(() => {
        dateTypeList.value = []
      })
  }

  init()

  return {
    range,
    state,
    type,
    loading,
    trendLoading,
    statLoading,
    exporting,
    list,
    total,
    sumBidPrice,
    trendType,
    trendInput,
    pieInput,
    listOpenBid,
    dateTypeList,
    bidMoney,
    bidMoneyList,
    relaProc,
    hasTrendData,
    hasPieData,
    loadTrend,
    changeBidMoney,
    search,
    reset,
    changePage,
    exportData,
    openRelaProc
  }
}
