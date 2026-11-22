/**
 * 行政后勤与快递收发管理模块纯函数（任务卡 T-0026 §3.2，T-0065 加固）
 * 全部为无副作用纯函数，供视图与弹窗组件复用，便于单测
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95
 *
 * LI-101 落实：
 * - ③ 日期范围与查询参数统一经纯函数组装，查询/切页签的 pageNo 重置由视图层负责；
 * - ④ 导出参数经 buildDownloadParams 组装后交 Blob 下载，不再拼明文 token URL。
 * T-0065 加固：
 * - buildDownloadParams / assignSerialNumbers 改用具名接口，清除宽松索引签名伪类型；
 * - LI-105 我的快递待取列表新旧双字段兼容兜底（pickMyParcel* 系列）；
 * - 铁律⑤ 6 个表单弹窗全量重置工厂（create*Form / createParcelVerifyState）。
 */

import type {
  AdminVegetablesPageParams,
  AdminVegetablesPayload,
  MyParcelItem,
  PaginatedRow,
  ParcelAdminSignPayload,
  ParcelClientPostPayload,
  ParcelClientSignPayload,
  ParcelEnteringPayload,
  ParcelPageParams,
  ParcelVerifyPayload
} from '@/api/administrator'
import type { StaffItem } from '@/api/staff'
import {
  DEFAULT_MY_EXPRESS_QUERY,
  DEFAULT_MY_PARCEL_QUERY,
  DEFAULT_MY_RECEIVE_QUERY,
  DEFAULT_PARCEL_PAGE_QUERY,
  DEFAULT_VEGETABLES_QUERY,
  MY_POST_FORM_DEFAULTS,
  MY_RECEIVE_SIGN_FORM_DEFAULTS,
  PARCEL_ENTRY_FORM_DEFAULTS,
  PARCEL_TAKE_OUT_FORM_DEFAULTS,
  PARCEL_VERIFY_STATE_DEFAULTS,
  VEGETABLE_FORM_DEFAULTS,
  type MyPostFormModel,
  type MyReceiveSignFormModel,
  type ParcelEntryFormModel,
  type ParcelTakeOutFormModel,
  type ParcelVerifyStateModel,
  type VegetableFormModel
} from '../types'

/** 表单校验结果 */
export interface FieldCheckResult {
  valid: boolean
  message: string
}

/** 空值判定（null / undefined / 纯空白串均为空；数字 0 不视为空） */
function isEmptyValue(value: unknown): boolean {
  if (value === null || value === undefined) return true
  if (typeof value === 'string') return value.trim() === ''
  return false
}

/** 数字补零 */
function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

/* ------------------------------------------------------------------ */
/* 一、食堂菜系（LI-101-③）                                             */
/* ------------------------------------------------------------------ */

/**
 * 菜系弹窗表单校验（纯函数，提交前调用）
 * 旧版 validateForm 因 formData 各字段未声明 rules 而恒为 true（旧 validator.js:486-488），
 * 实际零校验；新实现按任务卡 §3.2 要求补最小必填校验（菜系1），后端仍为最终权威
 */
export function validateVegetableForm(form: { vegetablesName1?: string }): FieldCheckResult {
  if (isEmptyValue(form.vegetablesName1)) {
    return { valid: false, message: '菜系1不能为空' }
  }
  return { valid: true, message: '' }
}

/**
 * 构造菜系分页查询参数（对齐旧 vegetableEdit.vue:96-102,286-287）
 * 查询页码重置由视图层负责（LI-101-③）
 */
export function buildVegetablesQuery(
  raw: Partial<AdminVegetablesPageParams>
): AdminVegetablesPageParams {
  return { ...DEFAULT_VEGETABLES_QUERY, ...raw }
}

/**
 * 日期值转保存载荷：'YYYY-MM-DD' → 本地零点毫秒时间戳；空值 → ''
 * 对齐旧 vegetableEdit.vue:268 的 util.formatTimeStamp（旧版入参为 vue-datepicker-local
 * 的 Date 对象，`new Date(dateObj).getTime()` 即本地零点毫秒）
 */
export function toVegetablesDatePayload(value: unknown): number | string {
  if (isEmptyValue(value)) return ''
  const text = String(value)
  const ymd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
  if (ymd) {
    return new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3])).getTime()
  }
  const time = new Date(text).getTime()
  return Number.isNaN(time) ? '' : time
}

/**
 * 菜系日期列展示：'yyyy-MM-dd'
 * 对齐旧 vegetableEdit.vue:39 的 dateFormat('yyyy-MM-dd') 过滤器（旧 filter/time-filter.js:46-75）
 */
export function formatVegetablesDate(value: unknown): string {
  if (isEmptyValue(value)) return ''
  const text = String(value)
  const ymd = /^(\d{4})-(\d{2})-(\d{2})/.exec(text)
  if (ymd) return `${ymd[1]}-${ymd[2]}-${ymd[3]}`
  const time = Number(text)
  if (text.trim() !== '' && !Number.isNaN(time)) {
    const date = new Date(time)
    if (!Number.isNaN(date.getTime())) {
      return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
    }
  }
  return text
}

/** 构造菜系新增/修改请求体（对齐旧 vegetableEdit.vue:261-284 展平后的 dataInfo） */
export function buildVegetablesPayload(form: {
  vegetablesId?: number | string | null
  vegetablesName1?: string
  vegetablesName2?: string
  vegetablesName3?: string
  vegetablesDate?: string
  remark?: string
}): AdminVegetablesPayload {
  return {
    vegetablesId: form.vegetablesId ?? null,
    vegetablesName1: form.vegetablesName1 ?? '',
    vegetablesName2: form.vegetablesName2 ?? '',
    vegetablesName3: form.vegetablesName3 ?? '',
    vegetablesDate: toVegetablesDatePayload(form.vegetablesDate),
    remark: form.remark ?? ''
  }
}

/* ------------------------------------------------------------------ */
/* 二、快递查询参数组装                                                 */
/* ------------------------------------------------------------------ */

/** 构造我的快递查询参数（对齐旧 MyParcel.vue:126-137,253-258） */
export function buildMyParcelQuery(raw: Partial<ParcelPageParams>): ParcelPageParams {
  return { ...DEFAULT_MY_PARCEL_QUERY, ...raw }
}

/** 构造行政收件/寄件查询参数（对齐旧 Receive.vue:254-266 与 Express.vue:227-239） */
export function buildParcelPageQuery(raw: Partial<ParcelPageParams>): ParcelPageParams {
  return { ...DEFAULT_PARCEL_PAGE_QUERY, ...raw }
}

/** 构造个人收件查询参数（对齐旧 MyReceive.vue:176-187） */
export function buildMyReceiveQuery(raw: Partial<ParcelPageParams>): ParcelPageParams {
  return { ...DEFAULT_MY_RECEIVE_QUERY, ...raw }
}

/** 构造个人寄件查询参数（对齐旧 MyExpress.vue:154-167） */
export function buildMyExpressQuery(raw: Partial<ParcelPageParams>): ParcelPageParams {
  return { ...DEFAULT_MY_EXPRESS_QUERY, ...raw }
}

/**
 * 构造导出查询参数：透传当前查询对象全量（含 pageNo/pageSize）
 * 等价旧 util.obj2String(this.param)（旧 Receive.vue:513 / Express.vue:477）
 * 入参出参均为具名接口 ParcelPageParams（T-0065：清除宽松索引签名伪类型）
 */
export function buildDownloadParams(query: ParcelPageParams): ParcelPageParams {
  return { ...query }
}

/* ------------------------------------------------------------------ */
/* 三、快递录入 / 代签 / 核实 / 签收 / 寄件载荷                        */
/* ------------------------------------------------------------------ */

/** 构造行政收件录入载荷（对齐旧 Receive.vue:581-605 展平后的 parcelInfo） */
export function buildParcelEnteringPayload(form: {
  seqId?: number | string | null
  expressNumber?: string
  owner?: number | string
  ownerName?: string
  department?: number | string
  departmentName?: string
  type?: number | string
  payer?: string
  payType?: number | string
  remark?: string
}): ParcelEnteringPayload {
  return {
    seqId: form.seqId ?? '',
    expressNumber: form.expressNumber ?? '',
    owner: form.owner ?? '',
    ownerName: form.ownerName ?? '',
    department: form.department ?? '',
    departmentName: form.departmentName ?? '',
    type: form.type ?? '',
    payer: form.payer ?? '',
    payType: form.payType ?? '',
    remark: form.remark ?? ''
  }
}

/** 构造行政寄件录入载荷（对齐旧 Express.vue:544-570 展平后的 parcelInfo） */
export function buildParcelPostPayload(form: {
  seqId?: number | string | null
  expressNumber?: string
  owner?: number | string
  ownerName?: string
  department?: number | string
  departmentName?: string
  type?: number | string
  payer?: string
  payType?: number | string
  remark?: string
}): ParcelEnteringPayload {
  return buildParcelEnteringPayload(form)
}

/** 构造个人寄件发起载荷（对齐旧 MyExpress.vue:462-488 展平后的 parcelInfo） */
export function buildClientPostPayload(form: {
  seqId?: number | string | null
  expressNumber?: string
  owner?: number | string
  ownerName?: string
  department?: number | string
  departmentName?: string
  type?: number | string
}): ParcelClientPostPayload {
  return {
    seqId: form.seqId ?? '',
    expressNumber: form.expressNumber ?? '',
    owner: form.owner ?? '',
    ownerName: form.ownerName ?? '',
    department: form.department ?? '',
    departmentName: form.departmentName ?? '',
    type: form.type ?? ''
  }
}

/** 付费模式整型归一化（LI-079：0/'0' -> 0，1/'1' -> 1，其余 -> ''；防止后端 Integer.parseInt 500） */
export function normalizePayType(value: unknown): 0 | 1 | '' {
  if (value === 0 || value === '0') return 0
  if (value === 1 || value === '1') return 1
  return ''
}

/** 构造行政代签收载荷（对齐旧 Receive.vue:641-646；LI-079 归一化 payType 为整型 0 | 1） */
export function buildAdminSignPayload(form: {
  seqId?: number | string | null
  outMan?: number | string
  payer?: string
  payType?: number | string
  remark?: string
}): ParcelAdminSignPayload {
  return {
    seqId: form.seqId ?? '',
    userId: form.outMan ?? '',
    payer: form.payer ?? '',
    payType: normalizePayType(form.payType),
    remark: form.remark ?? ''
  }
}

/** 构造行政寄件核实载荷（对齐旧 Express.vue:600-604） */
export function buildVerifyPayload(form: {
  seqId?: number | string | null
  payer?: string
}): ParcelVerifyPayload {
  return { seqId: form.seqId ?? '', payer: form.payer ?? '' }
}

/** 构造个人签收载荷（对齐旧 MyReceive.vue:364-371；LI-079 归一化 payType 为整型 0 | 1） */
export function buildClientSignPayload(form: {
  seqId?: number | string | null
  payer?: string
  payType?: number | string
  remark?: string
}): ParcelClientSignPayload {
  return {
    seqId: form.seqId ?? '',
    payer: form.payer ?? '',
    payType: normalizePayType(form.payType),
    remark: form.remark ?? ''
  }
}

/**
 * 快递录入表单校验（行政收件录入 / 行政寄件录入 / 个人寄件发起共用）
 * 必填项与提示文案逐字对齐后端 DefParcelInfoDto.java:17-26 的 @NotNull 注解
 */
export function validateParcelEntryForm(form: {
  expressNumber?: string
  owner?: number | string
  department?: number | string
  type?: number | string
}): FieldCheckResult {
  if (isEmptyValue(form.expressNumber)) {
    return { valid: false, message: '单号不能为空' }
  }
  if (isEmptyValue(form.owner)) {
    return { valid: false, message: '用户ID不能为空' }
  }
  if (isEmptyValue(form.department)) {
    return { valid: false, message: '部门ID不能为空' }
  }
  if (isEmptyValue(form.type)) {
    return { valid: false, message: '包裹类型不能为空' }
  }
  return { valid: true, message: '' }
}

/** 个人签收表单校验（LI-079：后端必调 Integer.parseInt(payType)，强校验付费模式为 0 或 1） */
export function validateClientSignForm(form: { payType?: number | string }): FieldCheckResult {
  if (normalizePayType(form.payType) === '') {
    return { valid: false, message: '请选择付费模式' }
  }
  return { valid: true, message: '' }
}

/** 行政代签收表单校验：取件人与付费模式均必填（LI-079 防后端 Integer.parseInt 500） */
export function validateAdminSignForm(form: {
  outMan?: number | string
  payType?: number | string
}): FieldCheckResult {
  if (isEmptyValue(form.outMan)) {
    return { valid: false, message: '请选择取件人' }
  }
  if (normalizePayType(form.payType) === '') {
    return { valid: false, message: '请选择付费模式' }
  }
  return { valid: true, message: '' }
}

/* ------------------------------------------------------------------ */
/* 四、状态与空值映射                                                   */
/* ------------------------------------------------------------------ */

/** 包裹类型文案：0 文件 / 1 物品 / 其余空串（对齐旧 Receive.vue:91-94 等） */
export function formatParcelTypeText(value: unknown): string {
  if (value === 0 || value === '0') return '文件'
  if (value === 1 || value === '1') return '物品'
  return ''
}

/** 收件包裹状态文案：0 未取件 / 1 已取件（对齐旧 Receive.vue:96-99） */
export function formatReceiveStateText(value: unknown): string {
  if (value === 0 || value === '0') return '未取件'
  if (value === 1 || value === '1') return '已取件'
  return ''
}

/** 寄件包裹状态文案：0 未确认 / 1 已确认（对齐旧 Express.vue:96-99） */
export function formatExpressStateText(value: unknown): string {
  if (value === 0 || value === '0') return '未确认'
  if (value === 1 || value === '1') return '已确认'
  return ''
}

/** 付费模式文案：0 寄付 / 1 到付 / 其余 '/'（对齐旧 Receive.vue:115-119） */
export function formatPayTypeText(value: unknown): string {
  if (value === 0 || value === '0') return '寄付'
  if (value === 1 || value === '1') return '到付'
  return '/'
}

/**
 * 空值单元格文案：空值 → '/'，其余原样返回
 * 后端 Jackson2Object.java:20-25 把 null 序列化为 ''，与旧模板
 * `v-if="!data.item.outMan"` / `v-if="data.item.payer === ''"` 行为一致
 */
export function formatCellText(value: unknown): string {
  if (isEmptyValue(value)) return '/'
  return String(value)
}

/**
 * 行操作可用性：state !== 1 时可代取件/删除（收件）或确认/取消（寄件）
 * 对齐旧 Receive.vue:128-129 与 Express.vue:123-124 的 :disabled="data.item.state === 1"
 */
export function canOperateParcelRow(row: { state?: number | string } | null | undefined): boolean {
  if (!row) return false
  return !(row.state === 1 || row.state === '1')
}

/**
 * 序号列赋值（对齐旧各页 `parcelList[i].serialNumber = i + 1` 的页内序号语义）
 * 返回新数组，不修改入参
 * 泛型约束为具名接口 PaginatedRow（T-0065：清除宽松索引签名伪类型），
 * 快递收发各行（parcelId）与菜系行（vegetablesId）均满足该契约
 */
export function assignSerialNumbers<T extends PaginatedRow>(
  list: T[] | null | undefined
): Array<T & { serialNumber: number }> {
  const rows = Array.isArray(list) ? list : []
  return rows.map((item, index) => ({ ...item, serialNumber: index + 1 }))
}

/* ------------------------------------------------------------------ */
/* 五、我的快递新旧双字段兼容兜底（LI-105）                              */
/* ------------------------------------------------------------------ */

/** 行内文本取值：null/undefined/纯空白串统一为空串（铁律④：后端 null 序列化为 ''） */
function readRowText(value: string | number | null | undefined): string {
  return isEmptyValue(value) ? '' : String(value)
}

/**
 * 我的快递-快递单号列取值（LI-105 双字段兼容兜底）
 * 取值优先级：expressNumber → trackNumber → deliveryNo，全空返回空串
 * （表格经 formatCellText 显示 '/'）。
 * 三级字段中仅 expressNumber 已按后端 administrative/dto/ParcelReceiveVo.java:12-29
 * 核实为真实返回字段；trackNumber 与 deliveryNo 为 LI-105 台账条目
 * （docs/legacy-issues.md:145）登记的兼容目标字段名，实测当前后端快照与旧前端 src/
 * 均零命中，仅作防御性别名回退，第三级回退不改变真实展示口径
 */
export function pickMyParcelExpressNumber(row: MyParcelItem | null | undefined): string {
  if (!row) return ''
  return (
    readRowText(row.expressNumber) || readRowText(row.trackNumber) || readRowText(row.deliveryNo)
  )
}

/**
 * 我的快递-快递公司列取值（LI-105 双字段兼容兜底）
 * 取值优先级：courierCompany → expressSimpleName，全空返回空串。
 * 二者均为 LI-105 台账条目（docs/legacy-issues.md:145）登记的兼容目标字段名，
 * 实测当前后端快照与旧前端 src/ 均零命中，仅作防御性别名回退；
 * 当前表格无快递公司列（旧页同样没有），该函数作为契约兼容取用入口保留并覆以单测
 */
export function pickMyParcelCourierCompany(row: MyParcelItem | null | undefined): string {
  if (!row) return ''
  return readRowText(row.courierCompany) || readRowText(row.expressSimpleName)
}

/**
 * 我的快递-录入/到达时间列取值（LI-105 双字段兼容兜底）
 * 取值优先级：inDate → arrivalTime → receiveDate，全空返回空串。
 * 三级字段中仅 inDate 已按后端 administrative/dto/ParcelReceiveVo.java:12-29
 * 核实为真实返回字段；arrivalTime 与 receiveDate 为 LI-105 台账条目
 * （docs/legacy-issues.md:145）登记的兼容目标字段名，实测当前后端快照与旧前端 src/
 * 均零命中，仅作防御性别名回退，第三级回退不改变真实展示口径
 */
export function pickMyParcelArrivalTime(row: MyParcelItem | null | undefined): string {
  if (!row) return ''
  return readRowText(row.inDate) || readRowText(row.arrivalTime) || readRowText(row.receiveDate)
}

/* ------------------------------------------------------------------ */
/* 六、弹窗表单全量重置工厂（加固铁律⑤：重开不得残留上一记录状态）         */
/* ------------------------------------------------------------------ */

/**
 * 以下 6 个工厂对应本模块全部表单弹窗（MyPostDialog / MyReceiveSignDialog /
 * ParcelEntryDialog / ParcelTakeOutDialog / ParcelVerifyDialog / VegetableEditDialog）。
 * 旧实现以 `Object.assign(form, *_FORM_DEFAULTS)` 局部覆盖，一旦默认常量缺键即残留
 * 上一记录的主键 seqId、取件人或附件状态；改为工厂函数每次返回**全部字段**的新对象，
 * 保证新增/编辑弹窗每次重开都从干净模型起步（默认值仍以 types.ts 常量为唯一来源）
 */

/** 个人寄件发起弹窗表单全量重置工厂 */
export function createMyPostForm(): MyPostFormModel {
  return { ...MY_POST_FORM_DEFAULTS }
}

/** 个人收件确认取出弹窗表单全量重置工厂 */
export function createMyReceiveSignForm(): MyReceiveSignFormModel {
  return { ...MY_RECEIVE_SIGN_FORM_DEFAULTS }
}

/** 行政收件/寄件录入弹窗表单全量重置工厂 */
export function createParcelEntryForm(): ParcelEntryFormModel {
  return { ...PARCEL_ENTRY_FORM_DEFAULTS }
}

/** 行政代取件弹窗表单全量重置工厂 */
export function createParcelTakeOutForm(): ParcelTakeOutFormModel {
  return { ...PARCEL_TAKE_OUT_FORM_DEFAULTS }
}

/** 行政寄件核实弹窗状态全量重置工厂 */
export function createParcelVerifyState(): ParcelVerifyStateModel {
  return { ...PARCEL_VERIFY_STATE_DEFAULTS }
}

/** 菜系添加/编辑弹窗表单全量重置工厂 */
export function createVegetableForm(): VegetableFormModel {
  return { ...VEGETABLE_FORM_DEFAULTS }
}

/* ------------------------------------------------------------------ */
/* 七、选人弹窗回传读取（铁律①：守卫收敛替代 as 强转）                     */
/* ------------------------------------------------------------------ */

/** 选人弹窗确认回传的员工字段（owner=userId、ownerName=staffName、department=orgId、departmentName=orgName） */
export interface PickedStaff {
  staffName: string
  userId: number | string
  orgId: number | string
  orgName: string
}

/**
 * 从 OaStaffPickerDialog 的 confirm 回传值中读取单选员工
 * 单选模式下回传 StaffItem；userId 未在 StaffItem 接口声明（后端 StaffHandler 经索引签名携带），
 * 按铁律①以 typeof 守卫收敛为 number | string，严禁 as 强转糊弄编译器
 */
export function readPickedStaff(selection: StaffItem | StaffItem[]): PickedStaff | null {
  const row = Array.isArray(selection) ? selection[0] : selection
  if (!row) return null
  const userId = row.userId
  if (typeof userId !== 'number' && typeof userId !== 'string') return null
  return {
    staffName: row.staffName,
    userId,
    orgId: row.orgId ?? '',
    orgName: row.orgName ?? ''
  }
}
