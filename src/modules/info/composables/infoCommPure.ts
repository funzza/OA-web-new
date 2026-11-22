/**
 * 寻呼消息中心纯函数（任务卡 T-0020）
 * 全部为无副作用纯函数，供视图与组件复用，便于单测
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * - src/views/info/comm/publish/Commmanage.vue:91-99,223-241,339-369
 * - src/views/info/comm/publish/index.vue:106-124,251-310
 * - src/views/info/comm/publish/UnReadMsg.vue:67-77,130-203
 * - src/store/modules/info/comm/index.js:47-68
 * 落实 LI-088：回车查询绑定、staffIds 拼写统一、显式全选方法、受控 loading
 */

import type { MsgPageParams, MsgReceiveItem, SendMsgPayload } from '@/api/info'
import type { UploadedFileItem } from '@/api/file'
import type { StaffQueryParams } from '@/api/staff'

/** 月/日补零 */
function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

/**
 * 归一化时间值为 'YYYY-MM-DD' 字符串
 * 对照旧 Commmanage.vue:230-231（util.formatTime(param, 'yyyy-MM-dd')）：
 * 空值返回空串；Date 补零格式化；非空字符串 trim 后原样返回
 */
export function normalizeMsgDateValue(value: Date | string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return ''
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return ''
    return `${value.getFullYear()}-${pad2(value.getMonth() + 1)}-${pad2(value.getDate())}`
  }
  if (typeof value === 'string') return value.trim()
  return ''
}

/**
 * 消息管理查询入参（视图层的查询模型，时间可为 Date / 字符串 / 数字）
 * 归一化后输出 MsgPageParams（时间统一为 'YYYY-MM-DD' 字符串）
 */
export interface CommMsgQueryInput {
  fromUserName?: string
  msgTitle?: string
  msgState?: string
  startTime?: Date | string | number | null
  endTime?: Date | string | number | null
  pageNo?: number
  pageSize?: number
}

/**
 * 构造消息管理查询参数：归一化 startTime / endTime，其余字段透传
 * 对照旧 Commmanage.vue:223-241（paramData + 两个 formatTime 调用）
 */
export function buildCommMsgQuery(raw: CommMsgQueryInput): MsgPageParams {
  return {
    ...raw,
    startTime: normalizeMsgDateValue(raw.startTime),
    endTime: normalizeMsgDateValue(raw.endTime)
  }
}

/**
 * 寻呼人员查询入参（旧 publish/index.vue:114-124 的 paramPerson）
 * 在 StaffQueryParams 之上补充 isOnLine（后端 StaffHandler 透传的筛选条件）
 */
export interface MsgStaffQueryInput extends Partial<StaffQueryParams> {
  isOnLine?: number | '' | null
}

/**
 * 构造寻呼人员查询参数
 * 对照旧 publish/index.vue:114-124 的 paramPerson 与 :202 的 pageStaff(this.param) 调用：
 * isOnLine 初值为 null，axios 序列化时会省略该参数；新实现显式省略空值，
 * 保证「全部」选项下不带 isOnLine（接口契约零改动），其余字段原样透传
 */
export function buildStaffQuery(raw: MsgStaffQueryInput): StaffQueryParams {
  const { isOnLine, ...rest } = raw
  const query: StaffQueryParams = { ...rest }
  if (isOnLine !== null && isOnLine !== undefined && isOnLine !== '') {
    query.isOnLine = isOnLine
  }
  return query
}

/**
 * 从接收人对象数组中提取 staffId 列表（LI-088）
 * 对照旧 publish/index.vue:254-260：旧代码手写 forEach 提取 staffId，
 * 且因拼写错误把结果写回 msgParam.stffIds；新实现统一输出 staffIds
 */
export function extractStaffIds(
  receives: MsgReceiveItem[] | null | undefined
): Array<number | string> {
  if (!Array.isArray(receives)) return []
  const ids: Array<number | string> = []
  receives.forEach((item) => {
    if (!item) return
    const staffId = item.staffId
    if (staffId === undefined || staffId === null || staffId === '') return
    ids.push(staffId)
  })
  return ids
}

/**
 * 按 staffId 判重合并两个接收人数组（后者中已存在的 staffId 跳过）
 */
function mergeUniqueById(current: MsgReceiveItem[], list: MsgReceiveItem[]): MsgReceiveItem[] {
  const existed = new Set(current.map((item) => String(item?.staffId ?? '')))
  const appended: MsgReceiveItem[] = []
  list.forEach((item) => {
    const key = String(item?.staffId ?? '')
    if (existed.has(key)) return
    existed.add(key)
    appended.push(item)
  })
  return [...current, ...appended]
}

/**
 * 全选 / 取消全选接收人（LI-088）
 * 旧实现 publish/index.vue:286-310 对无 setter 的 computed `all` 赋值直接报错，
 * 且取消全选时边遍历边 splice 会漏删；新实现改为显式方法：
 * - selectAll 为 true：把当前人员列表合并进 receives（按 staffId 去重）
 * - selectAll 为 false：仅从 receives 中移除当前人员列表内的成员
 * 返回新数组，不修改入参
 */
export function mergeReceivers(
  current: MsgReceiveItem[] | null | undefined,
  list: MsgReceiveItem[] | null | undefined,
  selectAll: boolean
): MsgReceiveItem[] {
  const currentList = Array.isArray(current) ? current : []
  const pageList = Array.isArray(list) ? list : []

  if (selectAll) {
    return mergeUniqueById(currentList, pageList)
  }

  const removeKeys = new Set(pageList.map((item) => String(item?.staffId ?? '')))
  return currentList.filter((item) => !removeKeys.has(String(item?.staffId ?? '')))
}

/**
 * 判断当前人员列表是否已全部选中（供「全选」复选框回显）
 * 对照旧 publish/index.vue:169-187 的 `all` computed 语义
 */
export function isAllReceiversSelected(
  current: MsgReceiveItem[] | null | undefined,
  list: MsgReceiveItem[] | null | undefined
): boolean {
  const pageList = Array.isArray(list) ? list : []
  if (pageList.length === 0) return false
  const selectedKeys = new Set(
    (Array.isArray(current) ? current : []).map((item) => String(item?.staffId ?? ''))
  )
  return pageList.every((item) => selectedKeys.has(String(item?.staffId ?? '')))
}

/**
 * 构造未读消息查询参数
 * 对照旧 UnReadMsg.vue:140：msgType > 0 时传数字，否则传空串
 */
export function buildUnreadMsgParams(msgType: number): number | '' {
  return msgType > 0 ? msgType : ''
}

/**
 * 构造全部已读参数
 * 对照旧 store/modules/info/comm/index.js:62：msgType == -1 时传空串，否则传原值
 */
export function buildReadAllParams(msgType: number): number | '' {
  return msgType === -1 ? '' : msgType
}

/**
 * 按消息类型过滤未读列表（供「全部」页签下的分类计数）
 * 对照旧 UnReadMsg.vue:81-120 的 msgList / taskList / noticeList 三个 computed
 * 铁律④：后端 Jackson2Object 全局把 JSON null 序列化为 ""，msgType 为空串/null/undefined 时
 * 严禁参与 Number() 比较（Number("") === 0 会被误判为「寻呼消息」），非空守卫不通过的项
 * 不计入任何分类（旧代码 item.msgType == 1 的宽松相等同样不匹配空值，语义一致）
 */
export function filterUnreadByType<T extends { msgType?: number | string }>(
  list: T[] | null | undefined,
  msgType: number
): T[] {
  if (!Array.isArray(list)) return []
  return list.filter((item) => {
    const value = item?.msgType
    if (value === '' || value === null || value === undefined) return false
    return Number(value) === msgType
  })
}

/** 流程消息跳转查询串参数（旧 Commmanage.vue:349 与 UnReadMsg.vue:183 一致；字段取自 FlowTaskItem） */
export interface FlowMsgJumpRow {
  baseUrl?: string
  wfInstId?: number | string
  procInstId?: number | string
  tacheCode?: string
  taskId?: number | string
  isH?: number | string
  userId?: number | string
}

/**
 * 拼接流程消息跳转地址（baseUrl 无值返回 null，由调用方回退到寻呼详情页）
 * 对照旧 Commmanage.vue:345-358 与 UnReadMsg.vue:179-192：
 * baseUrl 已含 '?' 时用 '&' 续接，否则用 '?'；各参数缺省为空串
 */
export function buildFlowMsgJumpUrl(row: FlowMsgJumpRow | null | undefined): string | null {
  if (!row) return null
  const path = row.baseUrl ? String(row.baseUrl) : ''
  if (!path) return null
  const query =
    'wfInstId=' +
    (row.wfInstId ?? '') +
    '&procInstId=' +
    (row.procInstId ?? '') +
    '&tacheCode=' +
    (row.tacheCode ?? '') +
    '&taskId=' +
    (row.taskId ?? '') +
    '&isH=' +
    (row.isH ?? '') +
    '&userId=' +
    (row.userId ?? '')
  const separator = path.includes('?') ? '&' : '?'
  return path + separator + query
}

/** 流程消息跳转位置对象（Vue Router 4 规范：{ path, query }） */
export interface FlowMsgJumpLocation {
  path: string
  query: Record<string, string>
}

/**
 * 构造 Vue Router 4 规范的流程消息跳转位置对象（baseUrl 无值返回 null）
 * 说明：Vue Router 4 的 `router.push({ path: '/foo?a=1' })` 会丢弃或转义 `?` 后的查询串，
 * 导致流程详情页丢失 query 退化成空白新建页；统一拆分为 `{ path, query }` 对象，
 * 既保留 baseUrl 自带参数（如 bigCate=1），又完整透传流程实例全部参数。
 */
export function buildFlowMsgJumpLocation(
  row: FlowMsgJumpRow | null | undefined
): FlowMsgJumpLocation | null {
  if (!row) return null
  const rawBaseUrl = row.baseUrl ? String(row.baseUrl).trim() : ''
  if (!rawBaseUrl) return null
  const qIndex = rawBaseUrl.indexOf('?')
  const path = qIndex >= 0 ? rawBaseUrl.slice(0, qIndex) : rawBaseUrl
  if (!path) return null

  const query: Record<string, string> = {}
  if (qIndex >= 0) {
    const searchParams = new URLSearchParams(rawBaseUrl.slice(qIndex + 1))
    searchParams.forEach((value, key) => {
      if (key) query[key] = value
    })
  }
  query.wfInstId = row.wfInstId !== null && row.wfInstId !== undefined ? String(row.wfInstId) : ''
  query.procInstId =
    row.procInstId !== null && row.procInstId !== undefined ? String(row.procInstId) : ''
  query.tacheCode =
    row.tacheCode !== null && row.tacheCode !== undefined ? String(row.tacheCode) : ''
  query.taskId = row.taskId !== null && row.taskId !== undefined ? String(row.taskId) : ''
  query.isH = row.isH !== null && row.isH !== undefined ? String(row.isH) : ''
  query.userId = row.userId !== null && row.userId !== undefined ? String(row.userId) : ''

  return { path, query }
}

/**
 * 寻呼发布按钮可用性判定
 * 对照旧 publish/index.vue:166-168 的 `ok` computed：
 * 主题、内容、类型、接收人四者齐备才可发送
 */
export function canSendMsg(form: {
  msgTitle?: string
  msgDetail?: string
  type?: string | number
  receives?: MsgReceiveItem[]
}): boolean {
  return Boolean(
    form.msgTitle && form.msgDetail && form.type && form.receives && form.receives.length > 0
  )
}

/**
 * 组装寻呼发布提交载荷（LI-088）
 * 对照旧 publish/index.vue:251-266：staffIds 由 receives 提取，
 * 载荷字段为 msgTitle/msgDetail/type/attachs/receives/staffIds，
 * 剔除旧代码拼写错误的 stffIds
 */
export function buildSendMsgPayload(form: {
  msgTitle: string
  msgDetail: string
  type: string | number
  attachs?: UploadedFileItem[]
  receives?: MsgReceiveItem[]
}): SendMsgPayload {
  const receives = Array.isArray(form.receives) ? form.receives : []
  return {
    msgTitle: form.msgTitle,
    msgDetail: form.msgDetail,
    type: form.type,
    attachs: Array.isArray(form.attachs) ? form.attachs : [],
    receives,
    staffIds: extractStaffIds(receives)
  }
}
