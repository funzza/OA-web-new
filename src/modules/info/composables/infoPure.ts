/**
 * 信息管理与寻呼消息中心纯函数（任务卡 T-0020）
 * 全部为无副作用纯函数，供视图与组件复用，便于单测
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * - src/views/info/Index.vue:94-104,171-248（信息列表）
 * - src/views/info/manage/Index.vue:109-118,223-304（信息管理）
 * - src/views/info/detail/Index.vue:86-144（三合一详情）
 * - src/views/info/update/Index.vue:289-463（信息修改）
 * - src/views/info/officialDocument/officialDocument.vue:164-262,285-293（发文字号）
 * - src/common/js/utils/util.js:143-175（formatTime / formatTimeStamp）
 * 落实 LI-087：重置保留路由 bigCate、三合一详情监听、wfTitle 回填与必填校验
 * 落实 LI-088：发文字号校验拦截与企业名称兜底
 */

import type {
  InfoOrgItem,
  InfoPageParams,
  InfoReceiveItem,
  InfoUpdatePayload,
  OfficialWordPageParams,
  OfficialWordSavePayload
} from '@/api/info'
import type {
  FormValidateResult,
  InfoDetailModeResolution,
  InfoDictOption,
  InfoUpdateFormModel,
  OfficialWordFormModel
} from '../types'
import { DEFAULT_ENTERPRISE_ORG_NAME } from '../types'

export * from './infoCommPure'

/** 月/日补零 */
function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

/** Date 格式化为 'YYYY-MM-DD' */
function formatYmd(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

/**
 * 解析时间值为 Date（兼容旧 util.format/formatTime 的字符串容错）
 * 旧 util.js:120-121 将 '-' 替换为 '/'、'T'/'Z' 替换为空格后 new Date；
 * 纯数字串按毫秒时间戳处理（旧前端 issueDate 为 'yyyy-MM-dd HH:mm:ss' 字符串）
 */
function parseDateValue(value: Date | string | number | null | undefined): Date | null {
  if (value === null || value === undefined || value === '') return null
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  if (typeof value === 'number') return Number.isNaN(value) ? null : new Date(value)
  const trimmed = String(value).trim()
  if (!trimmed) return null
  if (/^\d{10}$/.test(trimmed)) return new Date(Number(trimmed) * 1000)
  if (/^\d{13}$/.test(trimmed)) return new Date(Number(trimmed))
  const date = new Date(trimmed.replace(/-/g, '/').replace(/T|Z/g, ' ').trim())
  return Number.isNaN(date.getTime()) ? null : date
}

/**
 * 时间值转毫秒时间戳（空值返回空串）
 * 对照旧 util.js:172-175 formatTimeStamp：stringTime ? new Date(stringTime).getTime() : ''
 * 差异说明：旧实现遇非法日期串返回 NaN（JSON 序列化后为 null），新实现返回空串更稳
 */
export function toTimeStamp(value: Date | string | number | null | undefined): number | '' {
  const date = parseDateValue(value)
  return date ? date.getTime() : ''
}

/**
 * 时间值格式化 'YYYY-MM-DD'（空值返回空串，非法值原样返回）
 * 对照旧 util.js:143-166 formatTime(timeSpan, 'yyyy-MM-dd')
 */
export function formatInfoDate(value: Date | string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return ''
  const date = parseDateValue(value)
  return date ? formatYmd(date) : String(value).trim()
}

/** 信息列表查询模式：index 传毫秒时间戳 + finishState，manage 传 'YYYY-MM-DD' */
export type InfoListQueryMode = 'index' | 'manage'

/**
 * 构造信息分页查询参数
 * 对照旧 Index.vue:201-203（formatTimeStamp 毫秒时间戳）与 manage/Index.vue:226-228
 * （formatTime 'yyyy-MM-dd'）；两个页面共用 POST /busi/info/pageInfo，按模式区分时间格式
 */
export function buildInfoListQuery(raw: InfoPageParams, mode: InfoListQueryMode): InfoPageParams {
  const query: InfoPageParams = { ...raw }
  if (mode === 'index') {
    query.startTime = toTimeStamp(raw.startTime)
    query.endTime = toTimeStamp(raw.endTime)
    query.finishState = 1
    return query
  }
  query.startTime = formatInfoDate(raw.startTime)
  query.endTime = formatInfoDate(raw.endTime)
  // manage 模式不传 finishState（旧 manage/Index.vue:109-118 paramData 无该字段）
  delete query.finishState
  return query
}

/**
 * 重置信息列表查询条件（LI-087）
 * 旧 Index.vue:222-226 点击重置把 param 整体还原为 paramData，bigCate 被清空为 ''，
 * 忽略 $route.query.bigCate，导致带分类参数的菜单重置后串出全部信息；
 * 新实现：重置时若路由携带 bigCate 则恢复该值
 */
export function resetInfoListQuery(
  defaults: InfoPageParams,
  routeBigCate: string | number | null | undefined
): InfoPageParams {
  return {
    ...defaults,
    bigCate: routeBigCate === null || routeBigCate === undefined ? '' : routeBigCate,
    pageNo: 1
  }
}

/**
 * 非空取值（后端 Jackson2Object 全局 null -> "" 陷阱防护）
 * 空串、null、undefined 一律回退到 fallback；严禁裸写 `val ?? fallback`（空串不会触发 ??）
 */
export function pickNonEmpty<T>(value: T | '' | null | undefined, fallback: T): T {
  return value !== '' && value !== null && value !== undefined ? value : fallback
}

/**
 * 数值归一（后端 Jackson2Object 全局 null -> "" 陷阱防护）
 * 空串、null、undefined 一律归零，非法串同样归零；
 * 严禁裸写 `Number(val)` —— 那会把 `""` 变成 `0` 后被当作有效值参与分页与统计
 */
export function toNumberOrZero(value: number | string | null | undefined): number {
  if (value === null || value === undefined || value === '') return 0
  const num = Number(value)
  return Number.isFinite(num) ? num : 0
}

/** 查询串 id 归一为数字（无效值返回 0） */
export function normalizeQueryId(value: unknown): number {
  if (value === null || value === undefined || value === '') return 0
  const num = Number(value)
  return Number.isFinite(num) ? num : 0
}

/**
 * 解析三合一详情模式（LI-087）
 * 旧 detail/Index.vue:86-94 仅按 computed 取三个 query，:96-103 的 $route watch
 * 只在 msgId > 0 时刷新；新实现统一解析模式，任一参数变化均由视图触发加载
 */
export function resolveInfoDetailMode(query: {
  wfInstId?: unknown
  infoModId?: unknown
  msgId?: unknown
}): InfoDetailModeResolution {
  const msgId = normalizeQueryId(query.msgId)
  if (msgId > 0) return { mode: 'msg', id: msgId }
  const infoModId = normalizeQueryId(query.infoModId)
  if (infoModId > 0) return { mode: 'mod', id: infoModId }
  const wfInstId = normalizeQueryId(query.wfInstId)
  if (wfInstId > 0) return { mode: 'info', id: wfInstId }
  return { mode: 'none', id: 0 }
}

/**
 * 重要程度文案（1 正常 / 2 重要 / 3 紧急）
 * 对照旧 manage/Index.vue:71-75 与 detail/Index.vue:8-10
 */
export function formatImportance(value: unknown): string {
  switch (String(value)) {
    case '1':
      return '正常'
    case '2':
      return '重要'
    case '3':
      return '紧急'
    default:
      return ''
  }
}

/**
 * 信息列表标题：按分类字典取 valueName，未命中或空分类返回「信息列表」
 * 对照旧 Index.vue:212-220 的 getTitle
 */
export function formatBigCateTitle(
  bigCate: string | number | null | undefined,
  dictItems: Array<{ keyValue?: string | number; valueName?: string }> | null | undefined
): string {
  if (bigCate === null || bigCate === undefined || bigCate === '') return '信息列表'
  const key = String(bigCate)
  const matched = (Array.isArray(dictItems) ? dictItems : []).find(
    (item) => String(item.keyValue) === key
  )
  return matched?.valueName ? String(matched.valueName) : '信息列表'
}

/**
 * 字典项归一化为下拉选项（keyValue 必填化）
 * 对照旧 Index.vue:106-111 的 formtData：仅做 text/value 映射；
 * 新实现补齐类型收窄，供 el-option 的 value 绑定（避免可选键传 undefined）
 */
export function toDictOptions(
  items: Array<{ keyValue?: string | number; valueName?: string }> | null | undefined
): InfoDictOption[] {
  if (!Array.isArray(items)) return []
  return items.map((item) => ({
    keyValue: (item?.keyValue ?? '') as string | number,
    valueName: item?.valueName ?? ''
  }))
}

/**
 * 信息修改必填校验（LI-087）
 * 旧 update/Index.vue:446-455 的 validateForm 调用被整段注释，提交前无任何校验；
 * 且 form.rules 中声明了 infoTitle「信息标题不能为空」与 showSelOrgs「请选择部门」却未生效。
 * 新实现按任务卡要求补齐三项必填：标题 infoTitle、信息类别 bigCate、查看部门 orgs
 */
export function validateInfoUpdateForm(form: {
  infoTitle?: string
  bigCate?: string | number
  orgs?: unknown[]
}): FormValidateResult {
  if (!form.infoTitle || !String(form.infoTitle).trim()) {
    return { isOk: false, message: '信息标题不能为空' }
  }
  if (form.bigCate === null || form.bigCate === undefined || form.bigCate === '') {
    return { isOk: false, message: '请选择信息类别' }
  }
  if (!Array.isArray(form.orgs) || form.orgs.length === 0) {
    return { isOk: false, message: '请选择部门' }
  }
  return { isOk: true, message: '' }
}

/**
 * 组装信息修改载荷（LI-087）
 * 旧 update/Index.vue:422-428 把 wfBaseMsg.wfTitle 赋值为未定义的 this.defWfTitle，
 * 导致 wfTitle: undefined（流程标题丢失）；新实现以 info.infoTitle 回填，
 * 标题为空时保留原 wfTitle。其余字段与旧 getUploadData 完全一致
 */
export function buildInfoUpdatePayload(
  form: InfoUpdateFormModel,
  originalWfTitle?: string
): InfoUpdatePayload {
  const infoTitle = form.infoTitle ? String(form.infoTitle) : ''
  return {
    fileInfos: form.fileInfos,
    wfBaseMsg: {
      wfId: form.wfId,
      wfTitle: infoTitle || originalWfTitle || '',
      importance: form.importance,
      wfInstId: form.wfInstId,
      nextStaffId: form.nextStaffId
    },
    orgs: form.orgs,
    info: {
      infoId: form.infoId,
      wfInstId: form.wfInstId,
      entId: form.entId,
      bigCate: form.bigCate,
      infoTitle: infoTitle,
      importance: form.importance,
      infoDetail: form.infoDetail,
      finishState: form.finishState
    }
  }
}

/**
 * 已选部门展示串（旧 update/Index.vue:394-401 与 :353 的 '【名称】' 拼接）
 */
export function formatSelectedOrgs(orgs: InfoOrgItem[] | null | undefined): string {
  if (!Array.isArray(orgs) || orgs.length === 0) return ''
  return orgs.map((item) => `【${item?.orgName ?? ''}】`).join('')
}

/**
 * 接收人展示串（旧 detail/Index.vue:16 与 :54-56 的顿号拼接）
 */
export function formatReceivesInfo(list: InfoReceiveItem[] | null | undefined): string {
  if (!Array.isArray(list) || list.length === 0) return ''
  return list.map((item) => item?.staffName ?? '').join('，')
}

/**
 * 查看范围部门展示串（旧 detail/Index.vue:15-17 的顿号拼接，字段为 orgName）
 */
export function formatOrgNames(list: InfoOrgItem[] | null | undefined): string {
  if (!Array.isArray(list) || list.length === 0) return ''
  return list.map((item) => item?.orgName ?? '').join('，')
}

/**
 * 发文字号校验（LI-088）
 * 旧 officialDocument.vue:182-188 validateForm 失败后漏写 return，仍继续提交请求；
 * 新实现由纯函数返回校验结果，视图严格拦截
 */
export function validateOfficialWordForm(form: {
  orgId?: number | string
  word?: string
}): FormValidateResult {
  if (form.orgId === null || form.orgId === undefined || form.orgId === '') {
    return { isOk: false, message: '请选择部门' }
  }
  if (!form.word || !String(form.word).trim()) {
    return { isOk: false, message: '请填写代字' }
  }
  return { isOk: true, message: '' }
}

/**
 * 发文字号部门名称兜底（旧 officialDocument.vue:255-260）
 * orgId == 0 时后端不返回部门名称，旧前端固定展示企业名称
 * 铁律④：后端 Jackson2Object 全局把 JSON null 序列化为 ""，OfficeGenerationWord.java:20-24
 * 的 orgId 为可空包装类 Long，Mapper left join sm_org 无匹配时 orgName 同样为 ""；
 * 因此 orgId 为空串/null/undefined 时严禁参与 Number() 比较（Number("") === 0 会把
 * 无部门记录误判为企业名），必须先做非空守卫，再判 orgId === 0
 */
export function resolveOfficialWordOrgName(
  orgId: number | string | null | undefined,
  orgName: string | null | undefined
): string {
  if (orgId === '' || orgId === null || orgId === undefined) return orgName ?? ''
  if (Number(orgId) === 0) return DEFAULT_ENTERPRISE_ORG_NAME
  return orgName ?? ''
}

/**
 * 组装发文字号新增/修改载荷（旧 officialDocument.vue:190-194 的四个字段）
 */
export function buildOfficialWordPayload(form: OfficialWordFormModel): OfficialWordSavePayload {
  return {
    orgId: form.orgId,
    word: form.word,
    serial: form.serial,
    seqId: form.seqId
  }
}

/**
 * 发文字号查询参数（旧 officialDocument.vue:246-253 固定 pageNo/pageSize）
 */
export function buildOfficialWordQuery(raw: {
  pageNo?: number
  pageSize?: number
}): OfficialWordPageParams {
  return {
    pageNo: raw.pageNo ?? 1,
    pageSize: raw.pageSize ?? 10
  }
}

/**
 * 从机构树 subOrgs 构造部门下拉选项（旧 officialDocument.vue:230-241）
 */
export function buildOrgSelectOptions(
  subOrgs: Array<{ orgId?: number | string; fullName?: string }> | null | undefined
): Array<{ value: number | string; text: string }> {
  if (!Array.isArray(subOrgs)) return []
  return subOrgs.map((item) => ({
    value: (item?.orgId ?? '') as number | string,
    text: item?.fullName ?? ''
  }))
}

/**
 * 模板保存按钮可用性（旧 mod/Index.vue:193-195 的 ok computed）
 */
export function canSaveInfoMod(mod: {
  modName?: string
  modDesc?: string
  infoDetail?: string
}): boolean {
  return Boolean(mod.modName && mod.modDesc && mod.infoDetail)
}
