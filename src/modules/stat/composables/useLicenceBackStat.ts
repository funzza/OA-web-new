/**
 * 证照返还统计 composable 与纯函数（T-0036 印章证照组）
 *
 * 对照旧③ views/stat/licenceBack/Index.vue（500 行，行号相对旧仓 src/views/stat/）：
 * - 「统计图表」页签按钮被注释、type 恒 0（旧③:12，g1·G-06）：走势接口调用整段被注释
 *   （旧③:412-420，licenceBackTrend 死映射不承接）、PieChart/RelaProc 死代码不承接——
 *   本页只迁明细列表 + 导出 + 行点击跳转
 * - paramData（旧③:179-190）：dateMod/someYear/startTime/endTime/ownerName/cateName/
 *   professionalName/pageNo/pageSize，无 statType/wfCode；cateId 为树选后动态键（g1·G-09）
 * - 分页响应取 res.data.pageInfo（旧③:381-384，与 sealUse 直接取 res.data 不同）；
 *   sum 汇总展示被注释（旧③:81-86），不迁移
 * - 行点击跳 /flow/useLicenceApply/，isH 恒 '1'（旧③:461-473，g1·G-07）
 * - 导出 /rpt/licenceBack/export（旧③:452-460）；LI-118② 改 Blob 鉴权下载，参数键集
 *   与旧逐键拼接一致（含动态 cateId 与空值键）
 * - 证照类型树（旧③:164-177,332-338）：cateTree 返回体根的 subCates 递归转换，手工补
 *   「全部」根节点 cateId='0'（选中也会上送，g1·G-09）
 */

import { computed, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import type { RouteLocationRaw } from 'vue-router'
import type { PageResult } from '@/types/api'
import {
  exportLicenceBackApi,
  getLicenceCateTreeApi,
  getSmDictValByKeyCodeApi,
  pageLicenceBackApi,
  type DictValueItem,
  type LicenceBackStatItem,
  type LicenceBackStatParams,
  type LicenceCateNode
} from '@/api/stat'
import { DATE_MOD_BY_YEAR, formatStatDate, useStatDateRange } from './useStatDateRange'
import { checkStatDateSide } from './useSealUseStat'

/** 旧 paramData 固定页大小（旧③:188） */
export const LICENCE_BACK_PAGE_SIZE = 10

/** 「全部」根节点 cateId（旧③:283-288 手工根节点，选中亦上送，g1·G-09） */
export const LICENCE_BACK_ROOT_CATE_ID = '0'

/** 业务筛选项（时间段四件套之外，旧③:22-38） */
export interface LicenceBackFilterFields {
  ownerName: string
  /** 证照类型名（树选写入；选「全部」时置 ''，旧③根节点无 cateName） */
  cateName: string
  professionalName: string
  /** 树选中节点 cateId（动态键：未选时 undefined 不上送，旧③:339-343） */
  cateId?: string | number
}

/** 时间段四件套的取值视图 */
export interface LicenceBackDateRangeLike {
  dateMod: string | number
  someYear: string | number
  startTime: string | Date
  endTime: string | Date
}

/**
 * 证照类型树下拉数据（旧③:333-338 getCateList：取返回体根 subCates，手工补「全部」根）
 * el-tree-select 直接消费 cateId/cateName/subCates 三字段，无需旧 v-tree 的 title/children 改写
 */
export function buildLicenceBackCateTreeOptions(
  subCates: LicenceCateNode[] | null | undefined
): LicenceCateNode[] {
  return [
    {
      cateId: LICENCE_BACK_ROOT_CATE_ID,
      cateName: '全部',
      subCates: Array.isArray(subCates) ? subCates : []
    }
  ]
}

/**
 * 树选落值（旧③:339-343 treeSel）：cateName 取节点名，「全部」根节点无 cateName → 置 ''
 * （旧 param.cateName 被写 undefined 后 JSON 丢键，空串语义等价）；cateId 原样（含 '0'）
 */
export function resolveLicenceBackCateSelect(
  node: LicenceCateNode
): Pick<LicenceBackFilterFields, 'cateName' | 'cateId'> {
  const isRoot = String(node.cateId) === LICENCE_BACK_ROOT_CATE_ID
  return { cateName: isRoot ? '' : (node.cateName ?? ''), cateId: node.cateId ?? '' }
}

/**
 * 明细分页请求体（旧③:377-384 深拷贝 param 后仅格式化起止时间）：
 * startTime/endTime 空 → undefined（JSON 丢键）；cateId 仅在已选时携带
 */
export function buildLicenceBackQuery(
  filter: LicenceBackFilterFields,
  range: LicenceBackDateRangeLike,
  page: { pageNo: number; pageSize: number }
): LicenceBackStatParams {
  const param: LicenceBackStatParams = {
    dateMod: range.dateMod,
    someYear: range.someYear,
    startTime: formatStatDate(range.startTime),
    endTime: formatStatDate(range.endTime),
    ownerName: filter.ownerName,
    cateName: filter.cateName,
    professionalName: filter.professionalName,
    pageNo: page.pageNo,
    pageSize: page.pageSize
  }
  if (filter.cateId !== undefined && filter.cateId !== '') {
    param.cateId = filter.cateId
  }
  return param
}

/**
 * 导出参数（旧③:452-460 onOutput 遍历原始 this.param 逐键拼接的等价形态）：
 * 全键保留（空值键原样）；startTime/endTime 取控件原值（'' 或 yyyy-MM-dd 字符串，
 * 替代旧 Date 对象本地化字符串缺陷，g1·G-03，键集不变）
 */
export function buildLicenceBackExportParams(
  filter: LicenceBackFilterFields,
  range: LicenceBackDateRangeLike,
  page: { pageNo: number; pageSize: number }
): LicenceBackStatParams {
  const param: LicenceBackStatParams = {
    dateMod: range.dateMod,
    someYear: range.someYear,
    startTime: formatStatDate(range.startTime) ?? '',
    endTime: formatStatDate(range.endTime) ?? '',
    ownerName: filter.ownerName,
    cateName: filter.cateName,
    professionalName: filter.professionalName,
    pageNo: page.pageNo,
    pageSize: page.pageSize
  }
  if (filter.cateId !== undefined && filter.cateId !== '') {
    param.cateId = filter.cateId
  }
  return param
}

/** 行点击跳转目标（旧③:461-473 rowClicked：isH 恒 '1'，g1·G-07） */
export function buildLicenceBackRowRoute(row: LicenceBackStatItem): RouteLocationRaw {
  // 旧代码读 row.tacheCode/taskId/userId，但后端 StmLicenceBackData 无此三字段，
  // 运行时恒 undefined → `|| ''` 得空串；此处以 Reflect.get 受控读取保持同语义
  return {
    path: '/flow/useLicenceApply/',
    query: {
      wfInstId: String(row.wfInstId ?? ''),
      procInstId: String(row.procInstId ?? ''),
      tacheCode: String(Reflect.get(row, 'tacheCode') ?? ''),
      taskId: String(Reflect.get(row, 'taskId') ?? ''),
      isH: '1',
      userId: String(Reflect.get(row, 'userId') ?? '')
    }
  }
}

/**
 * 证照返还统计状态容器（仅明细列表，图表页签不可达，g1·G-06）
 * 时间段四件套复用骨架 useStatDateRange（切 365 默认年当前年，LI-123 统一；旧硬编码 2018，旧③:353）
 */
export function useLicenceBackStat() {
  const filter = reactive<LicenceBackFilterFields>({
    ownerName: '',
    cateName: '',
    professionalName: '',
    cateId: undefined
  })
  const range = useStatDateRange()

  const pageNo = ref(1)
  const pageSize = ref(LICENCE_BACK_PAGE_SIZE)
  const loading = ref(false)
  const loadError = ref('')
  const exporting = ref(false)
  const page = ref<PageResult<LicenceBackStatItem>>({
    list: [],
    total: 0,
    pageSize: LICENCE_BACK_PAGE_SIZE,
    pages: 0
  })

  /** 时间段字典（getSmDictValByKeyCode('dateMod')）与证照类型树 */
  const dateTypeList = ref<DictValueItem[]>([])
  const cateTreeOptions = ref<LicenceCateNode[]>([])
  /** 统计年份仅 dateMod==365 时显示（旧③:49） */
  const isByYear = computed(() => Number(range.dateMod.value) === DATE_MOD_BY_YEAR)

  function resolveLoadError(err: unknown): string {
    const message = err instanceof Error ? err.message.trim() : ''
    return message && !/^-?\d+$/.test(message) ? message : '证照返还统计加载失败，请稍后重试'
  }

  /** 查询（旧③:372-393 getPageInfo：单发 pageLicenceBack；走势死代码不承接） */
  async function getPageInfo() {
    loading.value = true
    loadError.value = ''
    try {
      const res = await pageLicenceBackApi(
        buildLicenceBackQuery(
          filter,
          {
            dateMod: range.dateMod.value,
            someYear: range.someYear.value,
            startTime: range.startTime.value,
            endTime: range.endTime.value
          },
          { pageNo: pageNo.value, pageSize: pageSize.value }
        )
      )
      // 响应取 res.data.pageInfo（旧③:382-383）；pageNo 回写 pageNum
      page.value = res.pageInfo
      // pageNo 回写 pageNum；防 Jackson2Object 空串 ""/0 污染分页态
      const rawPageNum: unknown = res.pageInfo.pageNum
      if (
        rawPageNum !== '' &&
        rawPageNum != null &&
        Number.isFinite(Number(rawPageNum)) &&
        Number(rawPageNum) >= 1
      ) {
        pageNo.value = Number(rawPageNum)
      }
    } catch (err: unknown) {
      // D28 P0-8 / DEFECT-06：记录脱敏异常透传给 OaTable 渲染错误态与重试入口，禁止伪装成假空态
      page.value = {
        list: [],
        total: 0,
        pageSize: LICENCE_BACK_PAGE_SIZE,
        pages: 0
      }
      loadError.value = resolveLoadError(err)
    } finally {
      loading.value = false
    }
  }

  /** 字典与类型树加载（旧③:307-317 created；失败不阻断列表） */
  async function loadDicts() {
    try {
      const [dateRes, treeRes] = await Promise.all([
        getSmDictValByKeyCodeApi('dateMod'),
        // 旧③:333 传 { licenceType: null }；axios 默认对 null 值 GET 参数不上送键，
        // 故不传参数与其产生完全相同的请求（键集一致，契约不变）
        getLicenceCateTreeApi()
      ])
      dateTypeList.value = Array.isArray(dateRes) ? dateRes : []
      cateTreeOptions.value = buildLicenceBackCateTreeOptions(treeRes?.subCates)
    } catch {
      // 与旧页一致：加载失败静默
    }
  }

  /** 树选落值（旧③:339-343 treeSel） */
  function onCateSelect(node: LicenceCateNode) {
    const picked = resolveLicenceBackCateSelect(node)
    filter.cateName = picked.cateName
    filter.cateId = picked.cateId
  }

  /** 查询（旧③:432-436 onSearch：回第 1 页） */
  function onSearch() {
    pageNo.value = 1
    void getPageInfo()
  }

  /** 重置（旧③:427-431 reloadData：恢复 paramData 默认后重查） */
  function reloadData() {
    filter.ownerName = ''
    filter.cateName = ''
    filter.professionalName = ''
    filter.cateId = undefined
    range.reset()
    pageNo.value = 1
    void getPageInfo()
  }

  /** 翻页（旧③:438-443 changeCurrPage / goToCurrPage） */
  function changePage(next: { pageNo: number; pageSize: number }) {
    pageNo.value = next.pageNo
    pageSize.value = next.pageSize
    void getPageInfo()
  }

  /** 导出（旧③:452-460 onOutput；LI-118② 改 Blob 鉴权下载） */
  async function onOutput() {
    exporting.value = true
    try {
      await exportLicenceBackApi(
        buildLicenceBackExportParams(
          filter,
          {
            dateMod: range.dateMod.value,
            someYear: range.someYear.value,
            startTime: range.startTime.value,
            endTime: range.endTime.value
          },
          { pageNo: pageNo.value, pageSize: pageSize.value }
        )
      )
    } catch {
      // DEFECT-06（T-0057）：导出与明细同源（后端 listLicenceBack SQL，LI-171 缺列），
      // 失败同样不得泄漏为未捕获 pageerror；提示由 HTTP 拦截器负责
    } finally {
      exporting.value = false
    }
  }

  /** dateMod 切换联动（旧③:345-357 dateModChange） */
  function dateModChange() {
    range.dateModChange()
  }

  /** 起止倒置互斥（旧③:291-305 双 watch） */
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
    pageNo,
    pageSize,
    loading,
    loadError,
    exporting,
    page,
    dateTypeList,
    cateTreeOptions,
    isByYear,
    getPageInfo,
    loadDicts,
    onCateSelect,
    onSearch,
    reloadData,
    changePage,
    onOutput,
    dateModChange,
    checkDateSide
  }
}
