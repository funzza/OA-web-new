/**
 * 工程款支付统计页（/stat/bidpay）状态与动作（任务卡 T-0036 投标资金组）
 *
 * 对照旧 stat/bidPay/Index.vue:215-298（只读）：
 * - 本页无图表页签（页签切换整体被注释，type 恒 0）、无 RelaProc 弹窗、无图表接口，
 *   仅明细分页 + 导出（核对表 §4.6）
 * - 明细 POST /rpt/bidPay/page（store/modules/stat/index.js:196-200），pageNo 回写 pageNum；
 *   成功/失败均关 loading（旧 :258-264）
 * - 导出 /rpt/bidPay/export（LI-118② Blob 鉴权下载）
 * - getDictValByKeyCode 为死映射不承接（g3·bidPay-4）
 */

import { reactive, ref } from 'vue'
import { useStatDateRange } from './useStatDateRange'
import {
  BID_PAY_STAT_PARAM_DEFAULTS,
  buildBidPayStatParam,
  normalizeBidStatPageNo,
  withStatDetailDates,
  type StatDateRangeSource
} from './bidStatReportPure'
import {
  exportBidPayApi,
  getSmDictValByKeyCodeApi,
  pageBidPayApi,
  type BidPayStatItem,
  type DictValueItem
} from '@/api/stat'

export function useBidPayStatView() {
  /** 时间段四件套（切 365 默认年当前年，LI-123 统一；旧硬编码 2018） */
  const range = useStatDateRange()
  const state = reactive({ ...BID_PAY_STAT_PARAM_DEFAULTS })

  const loading = ref(false)
  const exporting = ref(false)
  const list = ref<BidPayStatItem[]>([])
  const total = ref(0)
  const dateTypeList = ref<DictValueItem[]>([])

  function rawParam() {
    const rangeSource: StatDateRangeSource = {
      dateMod: range.dateMod.value,
      someYear: range.someYear.value,
      startTime: range.startTime.value,
      endTime: range.endTime.value
    }
    return buildBidPayStatParam(state, rangeSource)
  }

  /** 明细分页（旧 getPageInfo :249-265） */
  async function loadDetail() {
    loading.value = true
    try {
      const res = await pageBidPayApi(withStatDetailDates(rawParam()))
      list.value = res?.list || []
      total.value = res?.total || 0
      // 旧 pageNo 回写 pageNum：交由 normalizeBidStatPageNo 内部做空串/有限性/≥1 守卫，
      // 非法值（''/null/undefined/0/负数/Infinity/NaN）回落 fallback=原 state.pageNo，不误改页码
      state.pageNo = normalizeBidStatPageNo(res?.pageNum, state.pageNo)
    } catch {
      // DEFECT-06（T-0057）：明细失败落安全空列表并收 loading，不泄漏未捕获拒绝
      list.value = []
      total.value = 0
    } finally {
      loading.value = false
    }
  }

  function search() {
    state.pageNo = 1
    void loadDetail()
  }

  /** 重置（旧 reloadData :271-275：恢复 paramData 深拷贝后重查） */
  function reset() {
    Object.assign(state, BID_PAY_STAT_PARAM_DEFAULTS)
    range.reset()
    void loadDetail()
  }

  function changePage(payload: { pageNo: number; pageSize: number }) {
    state.pageNo = payload.pageNo
    state.pageSize = payload.pageSize
    void loadDetail()
  }

  /** 导出（旧 onOutput :288-297；LI-118② Blob 鉴权下载） */
  async function exportData() {
    exporting.value = true
    try {
      await exportBidPayApi(withStatDetailDates(rawParam()))
    } catch {
      // DEFECT-06（T-0057）：导出失败不泄漏为未捕获 pageerror；提示由 HTTP 拦截器负责
    } finally {
      exporting.value = false
    }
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
    loading,
    exporting,
    list,
    total,
    dateTypeList,
    search,
    reset,
    changePage,
    exportData
  }
}
