/**
 * 保证金支付/返还统计页共用状态与动作（任务卡 T-0036 投标资金组）
 *
 * 两页 paramData 与页面结构完全同构（旧 stat/depositPay/Index.vue:156-167 与
 * stat/depositBack/Index.vue:155-166），差异仅在接口域名、走势/占比维度数量与
 * 走势类目轴是否带「未知」兜底，经 mode 参数区分：
 * - pay：trend/pie 各 4 维（depositPay:343-397）；走势 labels 直接取 xAxis（无兜底）
 * - back：trend/pie 各 2 维（depositBack:341-381）；走势 labels 取 xAxis || '未知'
 *
 * 共同行为：
 * - 明细 → 成功后走势(getBarDate(1)) + 占比(getPieData(1))（旧 getPageInfo 尾部）
 * - 走势/占比各自维度切换即重查（getBarDate/getPieData 带 type 参数驱动）
 * - 导出 /rpt/{depositPay|depositBack}/export（LI-118② Blob 鉴权下载）
 * - 项目名称列点击打开 RelaProcDialog（onScanRelaFlow 取 item.bidId/item.bidName）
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
  DEPOSIT_BACK_PIE_SWITCHES,
  DEPOSIT_BACK_TREND_SWITCHES,
  DEPOSIT_PAY_PIE_SWITCHES,
  DEPOSIT_PAY_TREND_SWITCHES,
  DEPOSIT_STAT_PARAM_DEFAULTS,
  TREND_UNKNOWN_LABEL,
  buildDepositStatParam,
  normalizeBidStatPageNo,
  resolveStatSwitchDef,
  withStatDetailDates,
  withStatTrendDates,
  type StatDateRangeSource,
  type StatSwitchDef
} from './bidStatReportPure'
import {
  depositBackStatApi,
  depositBackStatTrendApi,
  depositPayStatApi,
  depositPayStatTrendApi,
  exportDepositBackApi,
  exportDepositPayApi,
  getSmDictValByKeyCodeApi,
  pageDepositBackApi,
  pageDepositPayApi,
  type DepositBackStatItem,
  type DepositBackStatSummaryItem,
  type DepositBackTrendItem,
  type DepositPayStatItem,
  type DepositPayStatSummaryItem,
  type DepositPayTrendItem,
  type DictValueItem
} from '@/api/stat'

/** 页面模式：pay 保证金支付统计 / back 保证金返还统计 */
export type DepositStatMode = 'pay' | 'back'

export function useDepositPayBackStatView(mode: DepositStatMode) {
  const isPay = mode === 'pay'

  const trendSwitches: Array<
    StatSwitchDef<DepositPayTrendItem> | StatSwitchDef<DepositBackTrendItem>
  > = isPay ? DEPOSIT_PAY_TREND_SWITCHES : DEPOSIT_BACK_TREND_SWITCHES
  const pieSwitches: Array<
    StatSwitchDef<DepositPayStatSummaryItem> | StatSwitchDef<DepositBackStatSummaryItem>
  > = isPay ? DEPOSIT_PAY_PIE_SWITCHES : DEPOSIT_BACK_PIE_SWITCHES
  const apis = isPay
    ? {
        page: pageDepositPayApi,
        export: exportDepositPayApi
      }
    : {
        page: pageDepositBackApi,
        export: exportDepositBackApi
      }

  /** 时间段四件套（切 365 默认年当前年，LI-123 统一；旧硬编码 2018） */
  const range = useStatDateRange()
  const state = reactive({ ...DEPOSIT_STAT_PARAM_DEFAULTS })

  /** 明细/图表页签（0 明细 / 1 图表，默认 0） */
  const type = ref(0)
  const loading = ref(false)
  const trendLoading = ref(false)
  const pieLoading = ref(false)
  const exporting = ref(false)

  const list = ref<Array<DepositPayStatItem | DepositBackStatItem>>([])
  const total = ref(0)
  const trendType = ref(1)
  const pieType = ref(1)
  const trendInput = ref<TrendBarInput>({ labels: [], series: [] })
  const pieInput = ref<StatPieInput>({ labels: [], data: [] })
  const dateTypeList = ref<DictValueItem[]>([])

  /** 关联流程弹窗状态（旧 onScanRelaFlow，取 item.bidId/item.bidName） */
  const relaProc = reactive({ visible: false, bidId: '' as number | string, title: '' })

  function rawParam() {
    const rangeSource: StatDateRangeSource = {
      dateMod: range.dateMod.value,
      someYear: range.someYear.value,
      startTime: range.startTime.value,
      endTime: range.endTime.value
    }
    return buildDepositStatParam(state, rangeSource)
  }

  const hasTrendData = computed(() => trendInput.value.labels.length > 0)
  const hasPieData = computed(
    () => pieInput.value.labels.length > 0 && pieInput.value.data.length > 0
  )

  /** 明细分页（旧 getPageInfo：POST /rpt/deposit{Pay,Back}/page，pageNo 回写 pageNum） */
  async function loadDetail() {
    loading.value = true
    try {
      const res = await apis.page(withStatDetailDates(rawParam()))
      list.value = (res?.list as Array<DepositPayStatItem | DepositBackStatItem>) || []
      total.value = res?.total || 0
      // 空串/有限性/≥1 守卫由 normalizeBidStatPageNo 内部完成，非法值回落 fallback=原 state.pageNo
      state.pageNo = normalizeBidStatPageNo(res?.pageNum, state.pageNo)
      // 明细成功后链式发起走势与占比（旧 getBarDate(1) + getPieData(1)）
      void loadTrend(1)
      void loadPie(1)
    } catch {
      // DEFECT-06（T-0057）：明细失败落安全空态并收 loading，不泄漏未捕获拒绝
      list.value = []
      total.value = 0
    } finally {
      loading.value = false
    }
  }

  /** 走势图（旧 getBarDate；back 页 labels 兜底「未知」，pay 页无兜底） */
  async function loadTrend(nextType: number) {
    trendType.value = nextType
    trendLoading.value = true
    const def = resolveStatSwitchDef(trendSwitches, nextType)
    try {
      const items = isPay
        ? await depositPayStatTrendApi(withStatTrendDates(rawParam()))
        : await depositBackStatTrendApi(withStatTrendDates(rawParam()))
      trendInput.value = buildTrendBarInput(
        items,
        [
          {
            name: def.name ?? '',
            field: def.field as keyof (DepositPayTrendItem | DepositBackTrendItem) & string
          }
        ],
        isPay ? undefined : { unknownLabel: TREND_UNKNOWN_LABEL }
      )
    } catch {
      // DEFECT-06（T-0057）：走势失败落空输入，不泄漏未捕获拒绝
      trendInput.value = { labels: [], series: [] }
    } finally {
      trendLoading.value = false
    }
  }

  /** 保证金类型占比（旧 getPieData；labels 恒 depositTypeName || '未知'） */
  async function loadPie(nextType: number) {
    pieType.value = nextType
    pieLoading.value = true
    const def = resolveStatSwitchDef(pieSwitches, nextType)
    try {
      const items = isPay
        ? await depositPayStatApi(withStatTrendDates(rawParam()))
        : await depositBackStatApi(withStatTrendDates(rawParam()))
      pieInput.value = buildStatPieInput(
        items,
        'depositTypeName',
        def.field as keyof (DepositPayStatSummaryItem | DepositBackStatSummaryItem) & string
      )
    } catch {
      // DEFECT-06（T-0057）：占比失败落空输入，不泄漏未捕获拒绝
      pieInput.value = { labels: [], data: [] }
    } finally {
      pieLoading.value = false
    }
  }

  function search() {
    state.pageNo = 1
    void loadDetail()
  }

  /** 重置（旧 reloadData：恢复 paramData 深拷贝后重查） */
  function reset() {
    Object.assign(state, DEPOSIT_STAT_PARAM_DEFAULTS)
    range.reset()
    void loadDetail()
  }

  function changePage(payload: { pageNo: number; pageSize: number }) {
    state.pageNo = payload.pageNo
    state.pageSize = payload.pageSize
    void loadDetail()
  }

  /** 导出（旧 onOutput；LI-118② Blob 鉴权下载） */
  async function exportData() {
    exporting.value = true
    try {
      await apis.export(withStatDetailDates(rawParam()))
    } catch {
      // DEFECT-06（T-0057）：导出失败不泄漏为未捕获 pageerror；提示由 HTTP 拦截器负责
    } finally {
      exporting.value = false
    }
  }

  function openRelaProc(row: DepositPayStatItem | DepositBackStatItem) {
    relaProc.visible = true
    relaProc.bidId = row.bidId as number | string
    relaProc.title = row.bidName || ''
  }

  /** 初始化（旧 created：明细 + dateMod 字典） */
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
    pieLoading,
    exporting,
    list,
    total,
    trendType,
    pieType,
    trendInput,
    pieInput,
    trendSwitches,
    pieSwitches,
    dateTypeList,
    relaProc,
    hasTrendData,
    hasPieData,
    loadTrend,
    loadPie,
    search,
    reset,
    changePage,
    exportData,
    openRelaProc
  }
}
