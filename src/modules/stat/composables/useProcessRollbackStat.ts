/**
 * 流程回退/超时统计（孪生页）纯函数与 composable（T-0036 流程费用组）
 *
 * 旧① = views/stat/processRollback/Index.vue（538 行）、旧② = views/stat/processTimeout/
 * Index.vue（539 行）——diff 实测两页仅三处差异：列表 action（pageProcBack/pageProcOvertime，
 * 旧①:391/旧②:392）、导出 fromFlag（'5'/'6'，旧①:418/旧②:419）、data 声明顺序（无行为
 * 差异）。故共用本 composable，由视图经 kind 区分（核对表 5.1/5.2/5.3/5.6）。
 *
 * 承接旧行为（`文件:行` 相对旧仓 D:/hf-project/oa/frontend/src/views/stat/，下同）：
 * - paramData 全字段（旧①:226-238）：importance 冗余空串原样提交；isH 默认 null，GET
 *   query 中 null 键不出现（axios 跳过，对齐旧 axios 0.17.1 行为，见 api/stat/process-cost.ts）
 * - 创建日期下拉本地常量（旧①:311-319）；createTimeType==6 才显示起止两个 date 控件
 *   （旧①:102-121；日期为 yyyy-MM-dd 字符串，未转时间戳，旧①:446-451 转换代码已注释）
 * - 起止倒置双 watch（旧①:330-348）：改开始侧清开始提示「开始时间不能晚于结束时间」，
 *   改结束侧清结束提示「结束时间不能早于开始时间」；旧清空回写 null，新仓统一 ''（与
 *   骨架/兄弟组口径一致；旧 '' 参与比较致清空结束侧误告警的问题不复制，按 D17 修复）
 * - 初始化链（旧①:395-409）：流程分类（GET /wf/cate/list）→ 流程名称（GET /wf/list
 *   query {state:1}）→ 列表，串行且任一失败不再拉列表（catch 仅收 loading）
 * - 归档按钮组 handleIsH 只改 isH 即重查、不回第 1 页（旧①:497-500）；onSearch 回第
 *   1 页（旧①:507-511）；reloadData 深拷贝 paramData 重查（旧①:502-506）
 * - 流程大类联动 changeWfCate：清 wfId 后按 {state:1,deleteMark:0,wfCateId} 重查流程
 *   名称（'全部' 时 wfCateId 也照传，旧①:513-523，与流程中心页的分支写法不同）
 * - 行点击跳转（旧①:472-496）：baseUrl 已含 '?' 用 '&' 否则 '?' 拼
 *   wfInstId/procInstId/tacheCode/taskId/isH/userId 六键 query
 * - 导出（旧①:412-442）：旧 window.open 直拼固定键序
 *   fromFlag&beginDate&endDate&wfCateId&wfId&createTimeType&isH&wfTitle&token=（不含
 *   importance/pageNo/pageSize）；LI-118② 改 Blob 鉴权下载，URL 无明文 token；
 *   按钮显隐 + onOutput 双重校验权限码 process:inst:exportProc（旧①:356-358,413-417）
 * - 「流程名称」列旧模板误渲染 wfTitle（g4·G-01）：按 T-0012 流程中心同一模板先例
 *   （src/modules/flow/center/views/FlowCenterListView.vue:164-173，已合入）渲染
 *   `wfTitle || wfName` 保真承接，待 Owner 裁定
 * - 旧 `type` computed（$route.query.type || 4，本路由从不携带 type）及其 v-else
 *   关键字查询分支为不可达死代码（g4·G-06），不承接；name:'flow' 重名不承接（g4·G-05）
 * - 旧跳页输入（isGoOk 越界禁用）与 b-pagination 由 OaTable 内置 el-pagination 的
 *   jumper 等价承接（页码始终为 ≥1 整数，不复刻旧字符串比较边界）
 */

import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { usePermission } from '@/core/permission'
import type { PageResult } from '@/types/api'
import {
  exportProcStatApi,
  listFlowCateApi,
  listFlowInfoApi,
  pageProcBackApi,
  pageProcOvertimeApi,
  type FlowCateItem,
  type FlowInfoItem,
  type ProcStatExportParams,
  type ProcStatItem,
  type ProcStatParams
} from '@/api/stat'
import { normalizeProcCostPageNo } from './processRollbackReportShared'

/** 孪生页标识：rollback = /stat/rollback（fromFlag '5'），timeout = /stat/timeout（'6'） */
export type ProcStatKind = 'rollback' | 'timeout'

/** 导出权限码（旧①:356-358 按钮显隐 + 旧①:413-417 onOutput 二次校验，两页一致） */
export const PROC_STAT_EXPORT_PERMISSION = 'process:inst:exportProc'

/** 两页唯一契约差异：导出 fromFlag（旧①:418 / 旧②:419） */
export const PROC_STAT_FROM_FLAG: Record<ProcStatKind, '5' | '6'> = {
  rollback: '5',
  timeout: '6'
}

/** createTimeType==6 →「指定日期范围」才显示起止控件（旧①:102-121 宽松 ==6） */
export const PROC_CREATE_TIME_CUSTOM = 6

/** 创建日期下拉本地常量（旧①:311-319，数字字面量 value） */
export interface ProcCreateTimeOption {
  text: string
  value: string | number
}

export const PROC_CREATE_TIME_OPTIONS: readonly ProcCreateTimeOption[] = [
  { text: '全部', value: '' },
  { text: '今天', value: 1 },
  { text: '本周', value: 2 },
  { text: '本月', value: 3 },
  { text: '本季度', value: 4 },
  { text: '本年', value: 5 },
  { text: '指定日期范围', value: PROC_CREATE_TIME_CUSTOM }
] as const

/**
 * 查询参数默认值（旧①:226-238 paramData 的全新副本，键序与旧声明序一致）。
 * isH 默认 null：GET query 序列化时该键不出现（旧 axios 0.17.1 跳过 null，g4 公共事实）。
 */
export function createProcStatDefaultParam(): ProcStatParams {
  return {
    importance: '',
    beginDate: '',
    endDate: '',
    wfCateId: '',
    wfId: '',
    createTimeType: '',
    isH: null,
    wfTitle: '',
    pageNo: 1,
    pageSize: 10
  }
}

/** 起止倒置判定结果（clearField 为应清空一侧） */
export interface ProcDateRangeCheck {
  violated: boolean
  clearField?: 'beginDate' | 'endDate'
  message?: string
}

/**
 * 起止倒置互斥（旧①:330-348 双 watch 的纯函数形态）：
 * - changed 为开始侧：开始晚于结束 → 清开始，提示「开始时间不能晚于结束时间」
 * - changed 为结束侧：结束早于开始 → 清结束，提示「结束时间不能早于开始时间」
 * - 任一侧为空不校验（旧 watch 仅判 ''，空串参与比较会误告警的问题按 D17 不复刻）；
 *   比较为 yyyy-MM-dd 字符串比较，同日不视为倒置
 */
export function checkProcDateRange(
  changed: 'beginDate' | 'endDate',
  beginDate: string | null | undefined,
  endDate: string | null | undefined
): ProcDateRangeCheck {
  const begin = beginDate ?? ''
  const end = endDate ?? ''
  if (!begin || !end) return { violated: false }
  if (changed === 'beginDate' && begin > end) {
    return { violated: true, clearField: 'beginDate', message: '开始时间不能晚于结束时间' }
  }
  if (changed === 'endDate' && end < begin) {
    return { violated: true, clearField: 'endDate', message: '结束时间不能早于开始时间' }
  }
  return { violated: false }
}

/**
 * 导出参数（旧①:412-442 固定键序 fromFlag&beginDate&endDate&wfCateId&wfId&
 * createTimeType&isH&wfTitle 的 fromFlag 之后子集；不含 importance/pageNo/pageSize）
 */
export function buildProcStatExportParams(param: ProcStatParams): ProcStatExportParams {
  return {
    beginDate: param.beginDate,
    endDate: param.endDate,
    wfCateId: param.wfCateId,
    wfId: param.wfId,
    createTimeType: param.createTimeType,
    isH: param.isH ?? null,
    wfTitle: param.wfTitle
  }
}

/** 行点击跳转地址（旧①:472-496 rowClicked 的拼接纯函数；baseUrl 缺失返回 '' 不跳转） */
export function buildProcRowDetailPath(row: ProcStatItem): string {
  const path = (row.baseUrl ?? '').trim()
  if (!path) return ''
  const query =
    `wfInstId=${row.wfInstId || ''}` +
    `&procInstId=${row.procInstId || ''}` +
    `&tacheCode=${row.tacheCode || ''}` +
    `&taskId=${row.taskId || ''}` +
    `&isH=${row.isH || ''}` +
    `&userId=${row.userId || ''}`
  return path.includes('?') ? `${path}&${query}` : `${path}?${query}`
}

/** 「是否归档」列文案（旧①:164-166 宽松 ==1） */
export function procIsHText(isH: unknown): string {
  return Number(isH) === 1 ? '已归档' : '未归档'
}

/**
 * 「流程名称」列文案：旧模板 slot 误渲染 wfTitle（g4·G-01），按 T-0012 流程中心先例
 * 以 `wfTitle || wfName` 保真承接（wfTitle 缺失时回退 wfName）
 */
export function procWfNameText(row: ProcStatItem): string {
  return row.wfTitle || row.wfName || ''
}

/** 分页响应兜底（旧 flowPage 初始 {}，模板对 list/total 均有 || 0 容错） */
function emptyProcPage(pageSize: number): PageResult<ProcStatItem> {
  return { list: [], total: 0, pageSize, pages: 0 }
}

/**
 * 孪生页状态与交互 composable（/stat/rollback、/stat/timeout 共用）
 */
export function useProcessRollbackStat(kind: ProcStatKind) {
  const router = useRouter()
  const { hasPermission } = usePermission()

  /** 导出按钮显隐（旧①:356-358 isDownLoad computed） */
  const isDownLoad = hasPermission(PROC_STAT_EXPORT_PERMISSION)

  const loading = ref(false)
  const exporting = ref(false)
  const param = reactive<ProcStatParams>(createProcStatDefaultParam())
  const flowPage = ref<PageResult<ProcStatItem>>(emptyProcPage(10))
  const cateLists = ref<FlowCateItem[]>([])
  const wfList = ref<FlowInfoItem[]>([])

  const pageList = computed(() => (Array.isArray(flowPage.value.list) ? flowPage.value.list : []))
  const total = computed(() => flowPage.value.total ?? 0)

  /** 两页唯一列表差异：端点不同（契约 #51/#52），参数与响应取值完全一致 */
  const fetchPage = kind === 'rollback' ? pageProcBackApi : pageProcOvertimeApi

  /** 列表查询（旧①:443-470 getList：深拷贝 param 后 GET，res.data → flowPage） */
  async function getList(): Promise<void> {
    loading.value = true
    try {
      const res = await fetchPage({ ...param })
      flowPage.value = res ?? emptyProcPage(param.pageSize ?? 10)
    } catch {
      // 错误提示由 http 统一拦截器弹出（旧 catch 仅收全局 loading）
    } finally {
      loading.value = false
    }
  }

  /** 初始化链（旧①:395-409 init：分类 → 流程名称 → 列表串行，任一失败即止） */
  async function init(): Promise<void> {
    loading.value = true
    try {
      const cates = await listFlowCateApi()
      cateLists.value = Array.isArray(cates) ? cates : []
      const wfs = await listFlowInfoApi({ state: 1 })
      wfList.value = Array.isArray(wfs) ? wfs : []
    } catch {
      loading.value = false
      return
    }
    await getList()
  }

  /** 归档按钮组（旧①:497-500：只改 isH 即重查，不回第 1 页） */
  function handleIsH(isH: number | null): void {
    param.isH = isH
    void getList()
  }

  /** 查询（旧①:507-511 onSearch：回第 1 页） */
  function onSearch(): void {
    param.pageNo = 1
    void getList()
  }

  /** 重置（旧①:502-506 reloadData：深拷贝 paramData 后重查） */
  function reloadData(): void {
    Object.assign(param, createProcStatDefaultParam())
    void getList()
  }

  /** 流程大类联动（旧①:513-523：清 wfId 后按三键重查流程名称，'全部' 也照传 wfCateId） */
  async function changeWfCate(wfCateId: string | number): Promise<void> {
    param.wfId = ''
    try {
      const res = await listFlowInfoApi({ state: 1, deleteMark: 0, wfCateId })
      wfList.value = Array.isArray(res) ? res : []
    } catch {
      // 失败保持现有列表（旧 .then 不执行，无额外处理）
    }
  }

  /** 翻页/跳页（旧①:525-535 changeCurrPage/goToCurrPage 合并由分页器承接，页码恒正整数） */
  function changePage(payload: { pageNo: number; pageSize: number }): void {
    param.pageNo = normalizeProcCostPageNo(payload.pageNo)
    param.pageSize = payload.pageSize
    void getList()
  }

  /** 起止倒置（两个日期控件 @change，旧①:330-348 双 watch） */
  function checkDateSide(changed: 'beginDate' | 'endDate'): void {
    const result = checkProcDateRange(changed, param.beginDate, param.endDate)
    if (result.violated && result.clearField && result.message) {
      param[result.clearField] = ''
      ElMessage.warning(result.message)
    }
  }

  /** 导出（旧①:412-442 onOutput：权限码二次校验 + Blob 鉴权下载，LI-118②） */
  async function onOutput(): Promise<void> {
    if (!hasPermission(PROC_STAT_EXPORT_PERMISSION)) {
      // 旧 msg.error('下载提示', '没有权限，请联系管理员授权')
      ElMessage.error('没有权限，请联系管理员授权')
      return
    }
    exporting.value = true
    try {
      await exportProcStatApi(PROC_STAT_FROM_FLAG[kind], buildProcStatExportParams(param))
    } catch {
      // DEFECT-06（T-0057）：导出失败不泄漏为未捕获 pageerror；提示由 HTTP 拦截器负责
    } finally {
      exporting.value = false
    }
  }

  /** 行点击查看流程详情（旧①:472-496 rowClicked） */
  function rowClicked(row: ProcStatItem): void {
    const target = buildProcRowDetailPath(row)
    if (target) router.push(target)
  }

  return {
    isDownLoad,
    loading,
    exporting,
    param,
    flowPage,
    pageList,
    total,
    cateLists,
    wfList,
    init,
    getList,
    handleIsH,
    onSearch,
    reloadData,
    changeWfCate,
    changePage,
    checkDateSide,
    onOutput,
    rowClicked
  }
}
