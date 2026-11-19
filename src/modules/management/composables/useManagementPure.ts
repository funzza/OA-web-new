/**
 * 租客信息管理与园区经营台账模块核心纯函数（任务卡 T-0031）
 * 全部为无副作用纯函数，供视图与子组件复用，便于单测。
 *
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/management/Index.vue:1126-1555（表单/列定义）、:1607-2257（handleType/各 Ok/Delete/select）
 * - src/views/managementinfo/index.vue:287-355（查询参数与 data）、:384-451（方法）
 * - 行点击回填：Index.vue:2053-2138（rowClicked1~5/rowClicked：行值写入 form[key].value）
 * - 引用污染：managementinfo/index.vue:331-332（param 与 params 同一对象）
 *
 * 计算公式说明（旧代码无任何计算 watch，全文件仅 showModal 一个 watcher；
 * 下列公式按任务卡 §3/§6.2.2 定义，已在 docs/checklists/management.md 第八节登记）：
 * - 电费：电实用量 = 本月表底 - 上月表底；基本电费 = 用量 × 电费价格；总结余 = 基本电费
 * - 停车费统计：总月数 = 停放起止月数；应缴金额 =（机动车 + 非机动车月租费）× 总月数；应缴合计 = 应缴金额
 * - 租金：未收金额 = max(租金 - 已收金额, 0)
 * - 退租：实际应退金额 = 押金应退 - 水电物业结清扣款 - 违约扣款
 */

import type {
  ManagementLegacyFormPayload,
  ManagementLegacyListResponse,
  ManagementNumericValue,
  ManagementProjectItem,
  ManagementProjectQuery,
  ManagementSurrenderFields,
  ManagementTenantInfo
} from '@/api/management'
import {
  createSurrenderInfoForm,
  createTenantInfoForm,
  type ElectricityFeeForm,
  type ParkingFeeStatForm,
  type ProjectDialogForm,
  type RentRegisterForm,
  type SurrenderInfoForm,
  type TenantInfoForm
} from '../types'

/** 通用校验/计算结果 */
export interface ManagementCheckResult {
  valid: boolean
  message: string
}

/**
 * 弹窗表单模型约束（旧 Index.vue:1149-1443 formData/formData1~form5 与 formData0
 * 全部字段均为旧文本输入，模板 v-model 绑定，取值恒为 ManagementNumericValue）
 * 用于 fillFormFromRow / buildLedgerPayload 泛型收紧：按各分区表单真实字段精确寻址，
 * 严禁以字符串索引签名或 any 糊弄编译器（AGENTS.md §4 铁律①）
 */
export type ManagementFormModel<TForm> = { [K in keyof TForm]: ManagementNumericValue }

/* ------------------------------------------------------------------ */
/* 一、基础格式化与数值工具                                             */
/* ------------------------------------------------------------------ */

/** 空值展示（对齐旧模板 `v-if="!x">/<span v-else>{{x}}` 习惯） */
export function formatCellText(value: unknown): string {
  if (value === null || value === undefined || value === '') return '/'
  return String(value)
}

/** 项目状态格式化（LI-110③：0→在建中，1→已完结） */
export function formatProjectTypeText(types: unknown): string {
  if (types === '0' || types === 0) return '在建中'
  if (types === '1' || types === 1) return '已完结'
  return formatCellText(types)
}

/** 日期格式化为 yyyy-MM-dd（兼容 'YYYY-MM-DD HH:mm:ss' 与时间戳，空值返回空串） */
export function formatDateText(value: unknown): string {
  if (value === null || value === undefined || value === '') return ''
  if (typeof value === 'string') {
    const matched = value.match(/^(\d{4}-\d{2}-\d{2})/)
    if (matched) return matched[1]
  }
  const date = value instanceof Date ? value : new Date(value as string | number)
  if (Number.isNaN(date.getTime())) return ''
  const year = String(date.getFullYear())
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * 安全数值转换（空串/ null / undefined 与非法值按 0）
 * 判空必须显式写 value !== '' && value != null（AGENTS.md §4 铁律④）：
 * 后端 Jackson2Object 全局把 JSON 中的 null 序列化为空字符串 ""，
 * 严禁裸写 Number(val)（Number("") === 0，会把「未填写」误算为「0」），
 * 也严禁只写 val ?? fallback（"" 不会触发 ??）
 */
export function toNumber(value: unknown): number {
  if (value === '' || value === null || value === undefined) return 0
  const num = Number(value)
  return Number.isNaN(num) ? 0 : num
}

/** 金额保留两位小数（避免浮点尾差） */
export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100
}

/* ------------------------------------------------------------------ */
/* 二、遗留响应归一化与查询参数                                         */
/* ------------------------------------------------------------------ */

/**
 * 归一化后的列表结果
 */
export interface NormalizedList<T> {
  list: T[]
  total: number
  pages: number
}

/**
 * 分页值缺省判定（AGENTS.md §4 铁律④）
 * 后端 Jackson2Object 全局把 JSON 响应中的 null 序列化为空字符串 ""，故旧 PHP 分页字段
 * 的缺省形态有 undefined / null / '' 三种；仅写 === undefined 时，'' 会被 toNumber
 * 折算为 0 而非回退 list.length，导致列表非空却按 0 条分页。
 * 数值判空一律显式列出三种缺省值，严禁只写 value ?? fallback（"" 不触发 ??）
 */
function isAbsentPageValue(value: unknown): boolean {
  return value === undefined || value === null || value === ''
}

/**
 * 遗留 PHP 响应归一化（任务卡 §6.1：兼容 data 数组或数组直返）
 * 旧代码读取 res.data / res.total / res.pages（managementinfo/index.vue:417-419、
 * Index.vue:2157-2159 等）；数组直返时 total 取长度、pages 按 pageSize 计算；
 * total 缺省（undefined/null/''）时回退 list.length，pages 缺省时按 pageSize 计算；
 * total 为 0 时 pages 记 0（跳页按钮不可用）
 */
export function normalizeLegacyList<T>(
  raw: ManagementLegacyListResponse<T> | null | undefined,
  pageSize = 10
): NormalizedList<T> {
  if (Array.isArray(raw)) {
    const total = raw.length
    return { list: raw, total, pages: total > 0 ? Math.max(1, Math.ceil(total / pageSize)) : 0 }
  }
  if (!raw || typeof raw !== 'object') {
    return { list: [], total: 0, pages: 0 }
  }
  const data = raw.data
  const list = Array.isArray(data) ? data : data ? [data] : []
  const total = isAbsentPageValue(raw.total) ? list.length : toNumber(raw.total)
  const pages = isAbsentPageValue(raw.pages)
    ? total > 0
      ? Math.max(1, Math.ceil(total / pageSize))
      : 0
    : toNumber(raw.pages)
  return { list, total, pages }
}

/** 查询参数浅拷贝（LI-110④：消除旧 param/params 同对象引用污染） */
export function clonePageQuery<T>(query: T): T {
  return { ...query }
}

/** 关键字清洗（undefined/null 按空串，去首尾空格） */
export function cleanKeyword(value: unknown): string {
  if (value === null || value === undefined) return ''
  return String(value).trim()
}

/** 组装项目查询请求体（任务卡 §6.1：projectName + pageNo + pageSize） */
export function buildProjectPageQuery(query: ManagementProjectQuery): ManagementProjectQuery {
  return {
    projectName: cleanKeyword(query.projectName),
    pageNo: query.pageNo,
    pageSize: query.pageSize
  }
}

/** 查询动作参数（重置 pageNo = 1 并携带最新关键字，LI-110④） */
export function buildProjectSearchQuery(
  query: ManagementProjectQuery,
  keyword: unknown
): ManagementProjectQuery {
  return { ...clonePageQuery(query), projectName: cleanKeyword(keyword), pageNo: 1 }
}

/** 页码跳转可用性（对齐旧 Manage.vue:200-202 的 isGoOk 语义） */
export function isGoOk(toPage: unknown, pages: number): boolean {
  const page = Number(toPage)
  return Number.isFinite(page) && page >= 1 && page <= pages
}

/* ------------------------------------------------------------------ */
/* 三、行数据回填与载荷组装                                             */
/* ------------------------------------------------------------------ */

/**
 * 是否编辑态行（旧以 serialNumber 是否非空判定 insert/update，Index.vue:1678,1929 等）
 * 入参收容行数据与弹窗表单两类调用方（useLedgerSection.save / UtilityFeeSection.save），
 * 故按底层类型守卫收口为 unknown，经 typeof + in 收窄后读取主键（AGENTS.md §4 铁律① 豁免项）
 */
export function isEditRow(row: unknown): boolean {
  if (!row || typeof row !== 'object') return false
  const value = 'serialNumber' in row ? row.serialNumber : undefined
  return value !== undefined && value !== null && String(value).trim() !== ''
}

/**
 * 读取行/表单主键 serialNumber（旧删除传裸 serialNumber，Index.vue:1986,1973 等；
 * 缺失或空值按空串返回，与旧代码「行上取到什么就传什么」语义一致）
 */
export function readSerialNumber(row: unknown): ManagementNumericValue {
  if (!row || typeof row !== 'object') return ''
  const value = 'serialNumber' in row ? row.serialNumber : undefined
  if (value === undefined || value === null) return ''
  return typeof value === 'string' || typeof value === 'number' ? value : String(value)
}

/**
 * 行数据回填表单（旧 rowClicked1~5/rowClicked，Index.vue:2053-2138）
 * 旧逻辑 for (key in item) 逐键比对 form[key] !== undefined 后写入 value，
 * 即仅回填表单已声明的键、行中多余键一律忽略；dateKeys 中的日期键统一截取为
 * yyyy-MM-dd（对齐 el-date-picker value-format="YYYY-MM-DD"）。
 * 泛型按各分区表单真实字段收紧（ManagementFormModel），回填值保留行原值，
 * 不改写序列化类型（AGENTS.md §6）
 */
export function fillFormFromRow<TForm extends ManagementFormModel<TForm>>(
  row: Partial<TForm> | null | undefined,
  form: TForm,
  dateKeys: (keyof TForm)[] = []
): TForm {
  const next: TForm = { ...form }
  if (row) {
    for (const key of Object.keys(form) as Array<keyof TForm>) {
      const value = row[key]
      if (value !== undefined && value !== null) {
        // 计算键对象经 Object.assign 原地写回：泛型下 keyof TForm 索引访问为延迟类型，
        // 直接赋值无法收敛，Object.assign 的 U 形参收容该形状（同 useVacationRecordEntry.ts:229 手法）
        Object.assign(next, { [key]: dateKeys.includes(key) ? formatDateText(value) : value })
      }
    }
  }
  return next
}

/**
 * 组装台账保存载荷（AGENTS.md §6 接口契约零改动：旧线格式原样保留）
 * 旧 6 个保存函数（oncarOk/onhydropowerOk/onwaterOk/onRentalContractok/onParkingok/onParkingFeesOk，
 * Index.vue:1665-1709,1710-1755,1756-1796,1797-1834,1847-1892,1917-1959）保存前执行
 * this.form*.code.value = projectId，随后直接 POST 整个 this.form*；
 * httpCall.post 经 axios transformRequest 仅 JSON.stringify(data)（common/js/http/config.js:7-12），
 * 无摊平处理，故实际线格式为 { 字段: { value, state: true } } 嵌套对象
 * （表单定义 Index.vue:1149-1443，模板 v-model 绑 .value 如 :735-747）。
 * 函数内构建的扁平 dataInfo 仅 console.log 后从未发送（死代码，不迁移）。
 * serialNumber 是否非空用于区分 insert/update 端点（旧 :1678,1722,1770,1811,1859,1929）。
 */
export function buildLedgerPayload<TForm extends ManagementFormModel<TForm>>(
  form: TForm,
  projectId: string | number
): ManagementLegacyFormPayload {
  const payload: ManagementLegacyFormPayload = {}
  for (const key of Object.keys(form) as Array<keyof TForm & string>) {
    payload[key] = { value: form[key], state: true }
  }
  // 旧代码保存前赋值 form.code.value = projectId：code 键保持原位，不追加到末尾
  payload.code = { value: projectId, state: true }
  return payload
}

/** 租户表单中的日期键（回填时截取为 yyyy-MM-dd） */
const TENANT_DATE_KEYS: (keyof TenantInfoForm)[] = ['ContractSigningTime', 'ContractExpirationDate']

/** 退租表单中的日期键 */
const SURRENDER_DATE_KEYS: (keyof SurrenderInfoForm)[] = ['SurrenderDate']

/** 租户行回填租户表单（旧 pom：this.param = res.data[0]，Index.vue:1625） */
export function fillTenantFormFromRow(
  row: ManagementTenantInfo | null | undefined
): TenantInfoForm {
  return fillFormFromRow<TenantInfoForm>(row, createTenantInfoForm(), TENANT_DATE_KEYS)
}

/** 退租行回填退租表单（任务卡 §6.2.7） */
export function fillSurrenderFormFromRow(
  row: ManagementSurrenderFields | null | undefined
): SurrenderInfoForm {
  return fillFormFromRow<SurrenderInfoForm>(row, createSurrenderInfoForm(), SURRENDER_DATE_KEYS)
}

/**
 * 组装租户保存载荷（旧 onSubmit：POST 整个 this.param 整行回传，Index.vue:1635-1636）
 * 新仓以「原始行 + 表单值 + 退租值（可选）」合并，保留旧整行回传语义；
 * 租户信息分区保存时传空退租值，退租分区保存时传退租表单值。
 */
export function buildTenantUpdatePayload(
  row: ManagementTenantInfo | null | undefined,
  form: TenantInfoForm,
  surrender: Partial<SurrenderInfoForm> = {}
): ManagementTenantInfo {
  return { ...(row ?? {}), ...form, ...surrender }
}

/**
 * 组装退租保存载荷（任务卡 §6.2.7：退租分区只改退租字段，
 * 租户主表其余字段以查询原始行原样回传，避免空值覆盖）
 */
export function buildSurrenderUpdatePayload(
  row: ManagementTenantInfo | null | undefined,
  surrender: SurrenderInfoForm
): ManagementTenantInfo {
  return { ...(row ?? {}), ...surrender }
}

/**
 * 项目弹窗回填（任务卡 §6.1 修改态）
 * types 判空按铁律④显式写 `val !== '' && val != null`：后端 Jackson2Object 全局把
 * null 序列化为 ""，空串同样回落默认态 '0'（在建中），严禁只写 `?? '0'`——"" 不触发 ??
 */
export function fillProjectDialogForm(row: ManagementProjectItem): ProjectDialogForm {
  return {
    projectId: row.projectId ?? '',
    projectNo: row.projectNo ?? '',
    projectName: row.projectName ?? '',
    types: row.types !== '' && row.types != null ? String(row.types) : '0',
    remarks: row.remarks ?? ''
  }
}

/* ------------------------------------------------------------------ */
/* 四、电费与水费自动计算（任务卡 §6.2.2）                               */
/* ------------------------------------------------------------------ */

/**
 * 表底数解析（旧 Index.vue:770-777 两个表底输入均为文本）
 * 返回 null 表示「无有效读数」：空串 / null / undefined / 非有限值一律不参与差值计算
 * ——后端 Jackson2Object 全局把 null 序列化为 ""，若按 0 参与差值会虚增用量
 * （AGENTS.md §4 铁律④：显式 val !== '' && val != null 判空，严禁裸写 Number(val)）
 */
function parseMeterReading(value: unknown): number | null {
  if (value === '' || value === null || value === undefined) return null
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

/**
 * 电实用量 = max(本月表底 - 上月表底, 0)
 * 空串防御：任一侧表底数为空串（未抄表或后端 null -> ""）或非法值时返回 0，
 * 严禁把空串按 0 参与差值虚增用量
 */
export function calcElectricityUsage(powerStart: unknown, powerEnd: unknown): number {
  const start = parseMeterReading(powerStart)
  const end = parseMeterReading(powerEnd)
  if (start === null || end === null) return 0
  return Math.max(end - start, 0)
}

/** 基本电费 = 用量 × 电费价格（单价为空串时不计费，按 0） */
export function calcElectricityBaseFee(usage: number, unitPrice: unknown): number {
  return roundMoney(usage * toNumber(unitPrice))
}

/**
 * 电费联动计算（任务卡 §6.2.2；旧代码无计算逻辑，公式见文件头说明）
 * 返回电实用量/总余额（基本电费）/总结余三项
 */
export function calcElectricityFeeTotals(
  form: ElectricityFeeForm
): Pick<ElectricityFeeForm, 'electricityConsumption' | 'Balance' | 'MonthBalance'> {
  const usage = calcElectricityUsage(form.PowerStart, form.PowerEnd)
  const baseFee = calcElectricityBaseFee(usage, form.PowerConsumptionCost)
  return {
    electricityConsumption: String(usage),
    Balance: String(baseFee),
    MonthBalance: String(baseFee)
  }
}

/* ------------------------------------------------------------------ */
/* 五、停车费统计月数与合计（任务卡 §3）                                 */
/* ------------------------------------------------------------------ */

/** 起止日期月数（YYYY-MM-DD；起始为空或非法返回 0，不足整月按 1 个月计） */
export function calcTotalMonths(startDate: unknown, endDate: unknown): number {
  const start = formatDateText(startDate)
  const end = formatDateText(endDate)
  if (!start || !end) return 0
  const startTime = new Date(`${start}T00:00:00`).getTime()
  const endTime = new Date(`${end}T00:00:00`).getTime()
  if (Number.isNaN(startTime) || Number.isNaN(endTime) || endTime < startTime) return 0
  const startDateObj = new Date(startTime)
  const endDateObj = new Date(endTime)
  let months =
    (endDateObj.getFullYear() - startDateObj.getFullYear()) * 12 +
    (endDateObj.getMonth() - startDateObj.getMonth())
  if (endDateObj.getDate() < startDateObj.getDate()) months -= 1
  return Math.max(months, 1)
}

/**
 * 停车费统计联动计算（任务卡 §3；公式见文件头说明）
 * 应缴金额 =（机动车 + 非机动车月租费）× 总月数；应缴合计 = 应缴金额
 */
export function calcParkingFeeAmounts(
  form: ParkingFeeStatForm
): Pick<ParkingFeeStatForm, 'TotalMonths' | 'AmountPayable' | 'TotalPayable'> {
  const months = calcTotalMonths(form.ParkingTimeNow, form.ParkingTime)
  const monthlyTotal =
    toNumber(form.MonthlyRentalFeeForMotorVehicles) +
    toNumber(form.MonthlyRentalFeeForNonMotorVehicles)
  const amountPayable = roundMoney(monthlyTotal * months)
  return {
    TotalMonths: String(months),
    AmountPayable: String(amountPayable),
    TotalPayable: String(amountPayable)
  }
}

/* ------------------------------------------------------------------ */
/* 六、租金差额与退租汇总（任务卡 §3）                                   */
/* ------------------------------------------------------------------ */

/** 租金未收金额 = max(租金 - 已收金额, 0) */
export function calcRentUnreceived(contractRent: unknown, rentDeposit: unknown): number {
  return Math.max(toNumber(contractRent) - toNumber(rentDeposit), 0)
}

/** 租金登记联动计算（未收金额自动带出） */
export function calcRentBalance(form: RentRegisterForm): Pick<RentRegisterForm, 'NoRentDeposit'> {
  return { NoRentDeposit: String(calcRentUnreceived(form.ContractRent, form.RentDeposit)) }
}

/** 退租实际应退金额 = 押金应退 - 水电物业结清扣款 - 违约扣款（最低 0） */
export function calcSurrenderRefundAmount(
  depositRefundable: unknown,
  utilitySettlementDeduction: unknown,
  breachDeduction: unknown
): number {
  return Math.max(
    toNumber(depositRefundable) - toNumber(utilitySettlementDeduction) - toNumber(breachDeduction),
    0
  )
}

/** 退租登记联动计算（实际应退金额自动带出） */
export function calcSurrenderRefund(
  form: SurrenderInfoForm
): Pick<SurrenderInfoForm, 'ActualRefundAmount'> {
  return {
    ActualRefundAmount: String(
      calcSurrenderRefundAmount(
        form.DepositRefundable,
        form.UtilitySettlementDeduction,
        form.BreachDeduction
      )
    )
  }
}

/* ------------------------------------------------------------------ */
/* 七、表单校验                                                         */
/* ------------------------------------------------------------------ */

/** 项目弹窗校验（任务卡 §6.1：编号/名称必填） */
export function validateProjectDialogForm(form: ProjectDialogForm): ManagementCheckResult {
  if (!cleanKeyword(form.projectNo)) {
    return { valid: false, message: '项目编号不能为空' }
  }
  if (!cleanKeyword(form.projectName)) {
    return { valid: false, message: '项目名称不能为空' }
  }
  return { valid: true, message: '' }
}
