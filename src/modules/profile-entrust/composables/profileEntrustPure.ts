/**
 * 我的资料 / 上传资料 / 流程委托纯函数
 * 全部为无副作用纯函数，供视图与组件复用，便于单测（任务卡 T-0021 §3.2）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95
 * 落实已裁定问题：LI-089（bidFlag 判定、datumId 路由刷新、预览/下载事件隔离、
 *                 目标文件夹不可变过滤、登记人下拉 v-for 键、createman 默认值）
 *                 LI-090（全选/批量删除、受托人只读与双字段校验、选人分页 pageNo）
 */

import type {
  DatumItem,
  DatumPageParams,
  EntrustItem,
  EntrustPageParams,
  EntrustWfItem
} from '@/api/profile-entrust'
import type { DatumRenameFormModel, EntrustFormModel, EntrustStaffParams } from '../types'

/**
 * 资料行最小结构（判定与收集函数的入参）
 * 铁律④：bidFlag 为包装类 Integer（BidDatumVo.java:36），后端 Jackson2Object 全局把 JSON null
 * 序列化为 ""，且 queryDatumflag（StmBidDatumMapper.xml:84-90 `select *` 无 bid_flag 列）运行时
 * 恒为 null/""，故此处显式放宽为可空，判空一律走显式非空守卫，严禁裸写 Number(bidFlag)
 */
type DatumRow = Partial<Omit<DatumItem, 'bidFlag'>> & {
  bidFlag?: number | string | null
}

/** 流程委托行最小结构（收集函数的入参，兼容后端 null/"" 脏主键） */
type EntrustRow = Partial<Omit<EntrustItem, 'entrustId'>> & {
  entrustId?: number | string | null
}

/** 后端日期字符串前缀：'yyyy-MM-dd' 或 'yyyy-MM-dd HH:mm:ss'（WebMvcConfigurer.java:102） */
const DATETIME_PREFIX_RE = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/

/** 通用校验结果 */
export interface PureValidateResult {
  isOk: boolean
  error: string
}

/** 判空：null / undefined / 纯空白串均视为空 */
function isEmptyValue(value: unknown): boolean {
  if (value === null || value === undefined) return true
  return String(value).trim() === ''
}

/**
 * 归一化日期字符串：去空白；空值返回 ''
 * 旧实现 vue-datepicker-local 的 format 为 'YYYY-MM-DD'，新实现 el-date-picker 的
 * value-format 同为 'YYYY-MM-DD'，故此处只做去空白，不做二次格式化
 */
export function normalizeDatumDate(value: unknown): string {
  if (isEmptyValue(value)) return ''
  return String(value).trim()
}

/**
 * 构造我的资料列表查询参数（/myProfile/list）
 * 对照旧 myProfile/Index.vue:356-377：
 * - datumName 为空时固定 `upperDatumId: 0`（查顶层资料），非空时**移除**该字段以支持全局搜索；
 * - deleteMark 固定 0；
 * - dateFrom / dateTo 为空时**不发送该字段**（旧 util.formatTime 对空值返回 undefined，
 *   JSON 序列化后键被丢弃；若发送空串，后端 DATE_FORMAT('') 得 NULL 会导致查不出任何数据）
 */
export function buildDatumListQuery(raw: DatumPageParams = {}): DatumPageParams {
  const datumName = String(raw.datumName ?? '')
  const query: DatumPageParams = {
    datumName,
    pageNo: raw.pageNo ?? 1,
    pageSize: raw.pageSize ?? 10,
    deleteMark: 0
  }
  if (isEmptyValue(datumName)) {
    query.upperDatumId = 0
  }
  const dateFrom = normalizeDatumDate(raw.dateFrom)
  if (dateFrom) query.dateFrom = dateFrom
  const dateTo = normalizeDatumDate(raw.dateTo)
  if (dateTo) query.dateTo = dateTo
  return query
}

/**
 * 构造资料详细查询参数（/filedown/index）
 * 对照旧 filedown/Index.vue:364-386：在列表规则基础上固定携带 `createman`
 * LI-089：旧 paramData 缺失 createman，重置后查询不带该字段；新实现默认与重置均带 `createman: ''`
 */
export function buildFiledownQuery(raw: DatumPageParams = {}): DatumPageParams {
  return {
    ...buildDatumListQuery(raw),
    createman: String(raw.createman ?? '')
  }
}

/**
 * 构造我的资料详情列表查询参数（/myProfile/detail）
 * 对照旧 myProfile/Detail.vue:293-307：固定 `upperDatumId` 为当前 datumId、deleteMark 固定 0，
 * 不发送 dateFrom / dateTo（旧 paramData 无日期筛选项）
 */
export function buildDatumDetailQuery(
  raw: DatumPageParams = {},
  upperDatumId: number | string = 0
): DatumPageParams {
  return {
    datumName: String(raw.datumName ?? ''),
    upperDatumId,
    pageNo: raw.pageNo ?? 1,
    pageSize: raw.pageSize ?? 10,
    deleteMark: 0
  }
}

/**
 * 构造目标文件夹查询参数（DatumFolderModal）
 * 对照旧 DatumModal.vue:149-173：固定 `upperDatumId: 0`、`bidFlag: 1`、`deleteMark: 0`
 */
export function buildDatumFolderQuery(raw: DatumPageParams = {}): DatumPageParams {
  return {
    datumName: String(raw.datumName ?? ''),
    upperDatumId: 0,
    deleteMark: 0,
    bidFlag: 1,
    pageNo: raw.pageNo ?? 1,
    pageSize: raw.pageSize ?? 5
  }
}

/**
 * 是否文件夹：统一按 `bidFlag == 1` 判定
 * LI-089：旧 myProfile/Detail.vue:56-58,186 误用不存在的 `item.isFile` 判定文件/文件夹，
 * 后端真实字段为 bidFlag（StmBidDatumMapper.xml:39 `case when d.attach_id > 0 then 0 else 1 end`）
 * 铁律④：bidFlag 空值（"" / null / undefined）必须先拦掉再比较，杜绝旧实现裸写
 * Number(bidFlag) 时 Number('') === 0 把未知记录误判为普通文件（queryDatumflag 恒返回 null -> ""）
 */
export function isDatumFolder(row: DatumRow | null | undefined): boolean {
  const bidFlag = row?.bidFlag
  if (bidFlag === '' || bidFlag === null || bidFlag === undefined) return false
  return Number(bidFlag) === 1
}

/** 是否普通文件：统一按 `bidFlag == 0` 判定（与 isDatumFolder 互补，空值一律 false） */
export function isDatumFile(row: DatumRow | null | undefined): boolean {
  const bidFlag = row?.bidFlag
  if (bidFlag === '' || bidFlag === null || bidFlag === undefined) return false
  return Number(bidFlag) === 0
}

/**
 * 选中行中是否包含文件夹
 * 对齐旧 myProfile/Index.vue:208-219 与 Detail.vue:181-192 的 `isFile` 计算属性语义
 * （旧命名易误读：其为真表示「选中项里含文件夹」，此时禁用批量复制/移动到）
 */
export function hasFolderSelected(rows: DatumRow[] | null | undefined): boolean {
  if (!Array.isArray(rows)) return false
  return rows.some((row) => isDatumFolder(row))
}

/** 收集选中行 datumId：过滤空值并保持顺序（旧 Index.vue:394-406 的 datumIds 维护逻辑） */
export function collectDatumIds(rows: DatumRow[] | null | undefined): Array<number | string> {
  if (!Array.isArray(rows)) return []
  const ids: Array<number | string> = []
  rows.forEach((row) => {
    const datumId = row?.datumId
    if (!isEmptyValue(datumId)) ids.push(datumId as number | string)
  })
  return ids
}

/**
 * 计算上传资料的目标 datumId
 * 对照旧 myProfile/Index.vue:328-333：仅当选中行数量为 1 且该行是文件夹时取其 datumId，否则传 0
 * （详情页不使用本函数，直接传当前 route.query.datumId，见旧 Detail.vue:314-317）
 */
export function resolveUploadTargetDatumId(rows: DatumRow[] | null | undefined): number | string {
  if (Array.isArray(rows) && rows.length === 1 && isDatumFolder(rows[0])) {
    return rows[0].datumId as number | string
  }
  return 0
}

/**
 * 过滤目标文件夹列表中已选中的源文件夹（不可变过滤）
 * LI-089：旧 DatumModal.vue:160-166 在 `forEach` 内执行 `splice(index, index + 1)`，
 * 既漏删又错删；新实现改用 `.filter()` 返回新数组，不修改入参
 */
export function filterSelectableTargetFolders<T extends DatumRow>(
  list: T[] | null | undefined,
  fromDatumIds: Array<number | string> | null | undefined
): T[] {
  if (!Array.isArray(list)) return []
  const excluded = new Set((fromDatumIds ?? []).map((id) => String(id)))
  return list.filter((item) => !excluded.has(String(item?.datumId)))
}

/**
 * 资料修改时间展示：'yyyy-MM-dd hh:mm:ss'
 * 对照旧 myProfile/Index.vue:62、Detail.vue:52、filedown/Index.vue:67 的 dateFormat 过滤器
 * （后端 ObjectMapper 固定序列化为 'yyyy-MM-dd HH:mm:ss' 字符串，见 WebMvcConfigurer.java:102）
 */
export function formatDatumModifyTime(value: unknown): string {
  if (isEmptyValue(value)) return ''
  const matched = DATETIME_PREFIX_RE.exec(String(value).trim())
  if (!matched) return ''
  const hour = matched[4] ?? '00'
  const minute = matched[5] ?? '00'
  const second = matched[6] ?? '00'
  return `${matched[1]}-${matched[2]}-${matched[3]} ${hour}:${minute}:${second}`
}

/**
 * 流程委托起止日期展示：'yyyy-MM-dd'
 * 对照旧 processEntrust/Index.vue:468-469 的 util.format(item.beginDate, 'yyyy-MM-dd')
 */
export function formatEntrustDate(value: unknown): string {
  if (isEmptyValue(value)) return ''
  const matched = DATETIME_PREFIX_RE.exec(String(value).trim())
  if (!matched) return ''
  return `${matched[1]}-${matched[2]}-${matched[3]}`
}

/**
 * 日期字符串转毫秒时间戳；空值返回 ''
 * 对照旧 util.js:172-175 formatTimeStamp（`new Date(stringTime).getTime()`）
 * LI-090：新增委托提交时 beginDate / endDate 必须为毫秒时间戳（旧契约，WfEntrustData.java:17-18 为 Date）
 */
export function toEntrustTimestamp(value: unknown): number | '' {
  if (isEmptyValue(value)) return ''
  const time = new Date(String(value).trim()).getTime()
  return Number.isFinite(time) ? time : ''
}

/**
 * 日期区间是否有效：起止均非空且结束不早于开始
 * 对照旧 processEntrust/Index.vue:268-289 与 myProfile/Index.vue:185-200 的监视逻辑
 */
export function isDateRangeValid(from: unknown, to: unknown): boolean {
  if (isEmptyValue(from) || isEmptyValue(to)) return true
  return String(from).trim() <= String(to).trim()
}

/**
 * 构造流程委托分页查询参数
 * 对照旧 processEntrust/Index.vue:456-463：
 * - beginDate / endDate 经 formatTime 归一化为 'yyyy-MM-dd'，为空时不发送该字段；
 * - trusteeUserName / wfId 始终发送（旧 filterData 初值即空串）
 */
export function buildEntrustPageQuery(raw: EntrustPageParams = {}): EntrustPageParams {
  const query: EntrustPageParams = {
    trusteeUserName: String(raw.trusteeUserName ?? ''),
    wfId: raw.wfId ?? '',
    pageNo: raw.pageNo ?? 1,
    pageSize: raw.pageSize ?? 10
  }
  const beginDate = normalizeDatumDate(raw.beginDate)
  if (beginDate) query.beginDate = beginDate
  const endDate = normalizeDatumDate(raw.endDate)
  if (endDate) query.endDate = endDate
  return query
}

/**
 * 构造可委托流程列表查询参数
 * 对照旧 processEntrust/Index.vue:399-408：固定 wfName ''、state 1、deleteMark 0、pageNo 1、pageSize 10000
 */
export function buildEntrustWfQuery(raw: EntrustPageParams = {}): EntrustPageParams {
  return {
    wfName: raw.wfName ?? '',
    state: raw.state ?? 1,
    deleteMark: raw.deleteMark ?? 0,
    pageNo: raw.pageNo ?? 1,
    pageSize: raw.pageSize ?? 10000
  }
}

/**
 * 构造受托人选人分页参数
 * 对照旧 processEntrust/UserGrid.vue:51-58：固定 state 1、hasUser 1、deleteMark 0，pageSize 兜底 5
 * LI-090：分页器统一绑定 pageNo（旧 UserGrid.vue:30 误绑 param.pageNum 导致翻页失效）
 */
export function buildEntrustStaffQuery(raw: EntrustStaffParams = {}): EntrustStaffParams {
  return {
    staffName: String(raw.staffName ?? ''),
    state: raw.state ?? 1,
    hasUser: raw.hasUser ?? 1,
    deleteMark: raw.deleteMark ?? 0,
    pageNo: raw.pageNo ?? 1,
    pageSize: raw.pageSize ?? 5
  }
}

/** 收集流程选中 wfId：过滤空值并保持顺序（旧 processEntrust/Index.vue:612-616） */
export function collectWfIds(list: EntrustWfItem[] | null | undefined): Array<number | string> {
  if (!Array.isArray(list)) return []
  const ids: Array<number | string> = []
  list.forEach((item) => {
    const wfId = item?.wfId
    if (!isEmptyValue(wfId)) ids.push(wfId as number | string)
  })
  return ids
}

/** 收集流程委托选中行 entrustId：过滤空值并保持顺序 */
export function collectEntrustIds(rows: EntrustRow[] | null | undefined): Array<number | string> {
  if (!Array.isArray(rows)) return []
  const ids: Array<number | string> = []
  rows.forEach((row) => {
    const entrustId = row?.entrustId
    if (!isEmptyValue(entrustId)) ids.push(entrustId as number | string)
  })
  return ids
}

/**
 * 是否已全选：可委托流程非空且全部出现在已选 wfId 中
 * LI-090：修复旧 processEntrust/Index.vue:305-323 计算属性里 `selected.length < 0` 永假的判断
 */
export function isAllWfSelected(
  wfList: EntrustWfItem[] | null | undefined,
  selectedIds: Array<number | string> | null | undefined
): boolean {
  const allIds = collectWfIds(wfList)
  if (allIds.length === 0) return false
  const selected = new Set((selectedIds ?? []).map((id) => String(id)))
  return allIds.every((id) => selected.has(String(id)))
}

/**
 * 全选 / 取消全选可委托流程（不可变）
 * LI-090：修复旧 processEntrust/Index.vue:423-451 对无 setter 的 `allChecked` 计算属性赋值报错，
 * 以及取消全选时在 `forEach` 内 `splice` 导致漏删的问题
 */
export function toggleAllWfIds(
  wfList: EntrustWfItem[] | null | undefined,
  selectedIds: Array<number | string> | null | undefined,
  checked: boolean
): Array<number | string> {
  const allIds = collectWfIds(wfList)
  const current = selectedIds ?? []
  if (!checked) {
    const allSet = new Set(allIds.map((id) => String(id)))
    return current.filter((id) => !allSet.has(String(id)))
  }
  const merged = [...current]
  const existed = new Set(current.map((id) => String(id)))
  allIds.forEach((id) => {
    if (!existed.has(String(id))) merged.push(id)
  })
  return merged
}

/**
 * 流程委托新增表单校验
 * LI-090：在旧 required 三项（beginDate / endDate / trusteeUserName）基础上，
 * 追加 trusteeUserId 必填（杜绝手输受托人姓名但无 ID 时仍可提交）、
 * 结束日期不早于开始日期、wfIds 非空三项校验
 */
export function validateEntrustForm(
  form: EntrustFormModel | null | undefined,
  wfIds: Array<number | string> | null | undefined
): PureValidateResult {
  if (!form) return { isOk: false, error: '委托信息不能为空' }
  if (isEmptyValue(form.beginDate)) return { isOk: false, error: '委托开始时间不能为空' }
  if (isEmptyValue(form.endDate)) return { isOk: false, error: '委托结束时间不能为空' }
  if (isEmptyValue(form.trusteeUserName)) return { isOk: false, error: '委托人姓名不能为空' }
  if (isEmptyValue(form.trusteeUserId)) return { isOk: false, error: '请选择受托人' }
  if (!isDateRangeValid(form.beginDate, form.endDate)) {
    return { isOk: false, error: '结束日期不能小于开始日期！' }
  }
  if (!Array.isArray(wfIds) || wfIds.length === 0) {
    return { isOk: false, error: '请选择需要委托的流程' }
  }
  return { isOk: true, error: '' }
}

/** 资料重命名校验：资料名必填（对齐旧 myProfile/Index.vue:301-306 与 Detail.vue:268-273） */
export function validateDatumRenameForm(
  form: DatumRenameFormModel | null | undefined
): PureValidateResult {
  if (!form || isEmptyValue(form.toName)) return { isOk: false, error: '请输入资料名' }
  return { isOk: true, error: '' }
}

/** 资料删除确认文案：批量 `您确认要删除选中的资料?`，单条 `您确认要删除该条资料?` */
export function buildDatumDeleteConfirmTip(isBatch: boolean): string {
  return isBatch ? '您确认要删除选中的资料?' : '您确认要删除该条资料?'
}

/** 流程委托删除确认文案：批量 `您确认删除选中的信息吗？`，单条 `您确认要删除该委托?` */
export function buildEntrustDeleteConfirmTip(isBatch: boolean): string {
  return isBatch ? '您确认删除选中的信息吗？' : '您确认要删除该委托?'
}

/**
 * 资料详情页标题格式化：空名称/纯空白兜底为「资料详情列表」，杜绝渲染空括号「【】资料列表」
 */
export function formatDatumDetailTitle(datumName: unknown): string {
  const normalized = String(datumName ?? '').trim()
  return normalized ? `【${normalized}】资料列表` : '资料详情列表'
}

/**
 * 按关键字不区分大小写过滤可委托流程列表（空关键字原样返回）
 */
export function filterEntrustWfList(
  wfList: EntrustWfItem[] | null | undefined,
  keyword: unknown
): EntrustWfItem[] {
  if (!Array.isArray(wfList)) return []
  const kw = String(keyword ?? '')
    .trim()
    .toLowerCase()
  if (!kw) return wfList
  return wfList.filter((item) =>
    String(item?.wfName ?? '')
      .toLowerCase()
      .includes(kw)
  )
}

/**
 * 统计指定流程列表中已命中的数量（用于全选框半选态判定）
 */
export function countSelectedWfInList(
  wfList: EntrustWfItem[] | null | undefined,
  selectedIds: Array<number | string> | null | undefined
): number {
  const ids = collectWfIds(wfList)
  if (ids.length === 0) return 0
  const selected = new Set((selectedIds ?? []).map((id) => String(id)))
  return ids.filter((id) => selected.has(String(id))).length
}
