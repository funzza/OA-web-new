/**
 * 工程六大台账表单回填与保存载荷组装纯函数（任务卡 T-0068 返工 · 缺陷 1/2/5 整改）
 * 全部为无副作用纯函数（除入参 form 的显式回写外）、无 Vue 依赖，供四个编辑弹窗
 * 与两个列表视图复用并便于单测。
 *
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - LegalStanding.vue:1010-1028（onEdit 从 row 全量回填）、:1173-1223（onSave 组装载荷）
 * - InvoicePay.vue:1140-1157（onEdit）、:1509-1565（onSave）
 * - EquipmentRental.vue:989-1006（onEdit）、:1135-1185（onSave）
 * - MaterialPurchase.vue:1010-1035（onEdit + 明细加载后重算本月合计）、:1174-1223（onSave）
 * 对照后端（只读）：
 * - StmProjectLegalServiceImpl.java:102-129（mdLegal → updateByPrimaryKey 全列覆盖）
 * - StmProjectInvoicePayServiceImpl.java:151-163（mdInvoice → updateByPrimaryKey）
 * - StmProjectLegalMapper.xml:41-68（列表 SQL 为 a.* 全列 + 联表/计算列）
 *
 * 整改要点：
 * - 缺陷 1：明细子表增删改后汇总重算由弹窗内隐式 watch 改为显式调用
 *   applyGoodsPurTotals / applyInvoiceTotals（旧 watch 未开 deep，push/splice
 *   原地改数组不触发，导致新增保存直传 '0'）；空子表时保留列表行回填金额。
 * - 缺陷 2：四个编辑弹窗的「全字段回填」与「载荷组装」收敛于此，杜绝
 *   updateByPrimaryKey 全列覆盖下漏字段抹空数据库列。
 * - 缺陷 4：Jackson2Object 全局 null -> "" 陷阱，一律显式非空守卫。
 */

import type {
  EquipmentDetailRow,
  EquipmentRentalItem,
  EquipmentRentalPayload,
  GoodsPurDetailRow,
  GoodsPurItem,
  GoodsPurPayload,
  InvoiceDetailRow,
  InvoicePayItem,
  InvoicePayPayload,
  InvoiceStatementRow,
  LegalItem,
  LegalPayload,
  LedgerId
} from '@/api/project/ledgerTypes'
import type {
  EquipmentRentalFormModel,
  GoodsPurFormModel,
  InvoicePayFormModel,
  LegalFormModel
} from '../types'
import {
  calcGoodsPurTotals,
  calcInvoiceTotals,
  formatDateSafe,
  toLegacyTimestamp
} from './useProjectLedgerPure'

/* ------------------------------------------------------------------ */
/* 一、空串防御原语（AGENTS.md 铁律四：Jackson2Object 全局 null -> ""）    */
/* ------------------------------------------------------------------ */

/**
 * 台账行「未提交草稿态」判定（缺陷 4）
 * 后端新增保存不给 isState 赋值（StmProjectEquipmentRentalServiceImpl /
 * StmProjectGoodsPurServiceImpl 均无 setIsState），库表 NULL 经
 * Jackson2Object 全局 null -> "" 序列化为 isState: ""；旧前端
 * `isState == 0` 因 "" == 0 松散比较为真而正常显示修改/删除按钮，
 * 新仓原 `String(row.isState ?? 0) === '0'` 得 "" 判否致按钮消失。
 * 口径：'' / null / undefined / '0' / 0 均为草稿态（显示修改/删除）。
 */
export function isLedgerDraftState(value: unknown): boolean {
  return value === '' || value == null || String(value) === '0'
}

/**
 * 取首个非空文本（显式 `!== '' && != null` 守卫）
 * 严禁裸用 `??` 兜底：后端把 null 序列化为 ""，'' 不会触发 ??，
 * 会导致双键名兼容/名称回显恒空。
 */
export function firstNonEmptyText(...values: Array<string | null | undefined>): string {
  for (const value of values) {
    if (value !== '' && value != null) return value
  }
  return ''
}

/**
 * 后端标量转表单文本（ID / 金额 / 数量 / 枚举统一入口）
 * null/undefined -> ''；'' 与原值按 String() 原样保留
 * （如 BigDecimal 0 -> '0'，Integer 1 -> '1'，不丢精度不错显）
 */
function toFieldText(value: LedgerId | number | string | null | undefined): string {
  return value == null ? '' : String(value)
}

/* ------------------------------------------------------------------ */
/* 二、主表全字段回填（旧 onEdit：row 键命中表单即回填；新仓显式列举）       */
/* ------------------------------------------------------------------ */

/**
 * 法务台账编辑回填（旧 LegalStanding.vue:1010-1028 从 row 全量回填）
 * T-0068 缺陷 2 补齐 9 个主表列：regDate/isProject/frozenAccount/caseIsClose/
 * isFrozen/executive/undertakeCourt/undertakeJudge/undertakeJudgePhone
 * （mdLegal 为 updateByPrimaryKey 全列覆盖，漏回填即把库表列抹空）；
 * courtDate 按 'YYYY-MM-DD HH:mm:ss' 回填（对齐后端 @JsonFormat 与
 * el-date-picker value-format，旧版截断为 'YYYY-MM-DD' 丢失时分秒）；
 * isProject/caseIsClose/isFrozen/executive 后端为 Integer（null -> ""），
 * 归一化为字符串保证 el-select 回显与模板严格比较不错位。
 */
export function fillLegalFormFromRow(form: LegalFormModel, row: LegalItem): void {
  form.seqId = toFieldText(row.seqId)
  form.legalNo = firstNonEmptyText(row.legalNo)
  form.regDate = row.regDate ? formatDateSafe(row.regDate, 'YYYY-MM-DD') : ''
  form.isProject = toFieldText(row.isProject)
  form.projectId = toFieldText(row.projectId)
  form.contractId = toFieldText(row.contractId)
  form.projectName = firstNonEmptyText(row.projectName)
  form.frozenAccount = toFieldText(row.frozenAccount)
  form.contractor = firstNonEmptyText(row.contractor)
  form.contractorPhone = firstNonEmptyText(row.contractorPhone)
  form.contractName = firstNonEmptyText(row.contractName)
  form.plaintiff = firstNonEmptyText(row.plaintiff)
  form.dirtter = firstNonEmptyText(row.dirtter)
  form.defendant = firstNonEmptyText(row.defendant)
  form.legalReason = firstNonEmptyText(row.legalReason)
  form.courtDate = row.courtDate ? formatDateSafe(row.courtDate, 'YYYY-MM-DD HH:mm:ss') : ''
  form.claims = firstNonEmptyText(row.claims)
  form.acceptOrg = firstNonEmptyText(row.acceptOrg)
  form.caseProceess = firstNonEmptyText(row.caseProceess)
  form.caseIsClose = toFieldText(row.caseIsClose)
  form.propertyPreservation = firstNonEmptyText(row.propertyPreservation)
  form.isFrozen = toFieldText(row.isFrozen)
  form.executive = toFieldText(row.executive)
  form.remark = firstNonEmptyText(row.remark)
  form.undertakeCourt = firstNonEmptyText(row.undertakeCourt)
  form.undertakeJudge = firstNonEmptyText(row.undertakeJudge)
  form.undertakeJudgePhone = firstNonEmptyText(row.undertakeJudgePhone)
  form.registrantName = firstNonEmptyText(row.registrantName)
}

/**
 * 发票付款台账编辑回填（旧 InvoicePay.vue:1140-1148 从 row 全量回填）
 * T-0068 缺陷 2 补 notTaxRate/finalAccount/register 三字段
 * （not_tax_rate/register 列见 StmProjectInvoicePayMapper.xml:25,35；
 * mdInvoice 为 updateByPrimaryKey 全列覆盖，且 ServiceImpl:159 读
 * dto.getRegister() 兜底登记人，漏回填会把库表列抹空）。
 * T-0068 返工再补 10 个遗留列：invoiceNo/invoiceType/specifications/unit/num/
 * taxes/openInvoiceDate/payBank/finalNum/finalUnit——旧页 invoiceFrom 持有且
 * onSave 逐键全量提交（InvoicePay.vue:775-915/:1509-1565），后端 mdInvoice
 * 全列覆盖（StmProjectInvoicePayServiceImpl.java:151-163），不回填就会被 ''
 * 覆盖为 NULL。
 */
export function fillInvoicePayFormFromRow(form: InvoicePayFormModel, row: InvoicePayItem): void {
  form.seqId = toFieldText(row.seqId)
  form.projectId = toFieldText(row.projectId)
  form.projectName = firstNonEmptyText(row.projectName)
  form.taxShopName = firstNonEmptyText(row.taxShopName)
  form.contractId = toFieldText(row.contractId)
  form.contractNo = firstNonEmptyText(row.contractNo)
  form.contractName = firstNonEmptyText(row.contractName)
  form.contractDate = row.contractDate ? formatDateSafe(row.contractDate) : ''
  form.contractPrice = toFieldText(row.contractPrice)
  form.contractAppoint = firstNonEmptyText(row.contractAppoint)
  form.signatory = firstNonEmptyText(row.signatory)
  form.invoiceNo = firstNonEmptyText(row.invoiceNo)
  form.invoiceType = toFieldText(row.invoiceType)
  form.specifications = firstNonEmptyText(row.specifications)
  form.unit = firstNonEmptyText(row.unit)
  form.num = firstNonEmptyText(row.num)
  form.taxes = firstNonEmptyText(row.taxes)
  form.openInvoiceDate = firstNonEmptyText(row.openInvoiceDate)
  form.payBank = firstNonEmptyText(row.payBank)
  form.finalNum = toFieldText(row.finalNum)
  form.finalUnit = firstNonEmptyText(row.finalUnit)
  form.register = toFieldText(row.register)
  form.registerName = firstNonEmptyText(row.registerName)
  form.registerTime = row.registerTime ? formatDateSafe(row.registerTime) : ''
  form.invoiceAccount = toFieldText(row.invoiceAccount)
  form.payMoney = toFieldText(row.payMoney)
  form.taxRate = toFieldText(row.taxRate)
  form.notTaxRate = toFieldText(row.notTaxRate)
  form.finalAccount = toFieldText(row.finalAccount)
  form.payDate = row.payDate ? formatDateSafe(row.payDate, 'YYYY-MM') : ''
  form.remark = firstNonEmptyText(row.remark)
}

/**
 * 设备租赁结算单编辑回填（旧 EquipmentRental.vue:994-998 从 row 全量回填）
 * T-0068 缺陷 2 补 register/registerName（register 列见
 * StmProjectEquipmentRentalMapper.xml:23；旧前端 onEdit 同样自 row 回填）。
 */
export function fillEquipmentRentalFormFromRow(
  form: EquipmentRentalFormModel,
  row: EquipmentRentalItem
): void {
  form.seqId = toFieldText(row.seqId)
  form.projectId = toFieldText(row.projectId)
  form.projectName = firstNonEmptyText(row.projectName)
  form.contractor = firstNonEmptyText(row.contractor)
  form.contractId = toFieldText(row.contractId)
  form.contractNo = firstNonEmptyText(row.contractNo)
  form.tenantryName = firstNonEmptyText(row.tenantryName)
  form.lessorName = firstNonEmptyText(row.lessorName)
  form.invoiceNo = firstNonEmptyText(row.invoiceNo)
  form.currentSettlementAmount = toFieldText(row.currentSettlementAmount)
  form.accruedSettlementAmount = toFieldText(row.accruedSettlementAmount)
  form.bySettlementAmount = toFieldText(row.bySettlementAmount)
  form.byOweAmount = toFieldText(row.byOweAmount)
  form.byInvoiceAmount = toFieldText(row.byInvoiceAmount)
  form.detail = firstNonEmptyText(row.detail)
  form.register = toFieldText(row.register)
  form.registerName = firstNonEmptyText(row.registerName)
  form.registerTime = row.registerTime ? formatDateSafe(row.registerTime) : ''
}

/**
 * 物资采购结算单编辑回填（旧 MaterialPurchase.vue:1014-1018 从 row 全量回填）
 * T-0068 缺陷 1/2 补 register/registerName 及 total/totalNum：
 * totalNum/total 对应后端列 total_num/total（StmProjectGoodsPur.java:66-83），
 * 旧前端 dealAccount（:726-741）即计算 totalNum，新仓原表单模型丢弃了这两个字段。
 */
export function fillGoodsPurFormFromRow(form: GoodsPurFormModel, row: GoodsPurItem): void {
  form.seqId = toFieldText(row.seqId)
  form.projectId = toFieldText(row.projectId)
  form.projectName = firstNonEmptyText(row.projectName)
  form.partyA = firstNonEmptyText(row.partyA)
  form.contractId = toFieldText(row.contractId)
  form.contractNo = firstNonEmptyText(row.contractNo)
  form.partyB = firstNonEmptyText(row.partyB)
  form.invoiceNo = firstNonEmptyText(row.invoiceNo)
  form.deductions = toFieldText(row.deductions)
  form.total = toFieldText(row.total)
  form.totalNum = toFieldText(row.totalNum)
  form.monthSupplyMoney = toFieldText(row.monthSupplyMoney)
  form.totalSupplyMoney = toFieldText(row.totalSupplyMoney)
  form.overMoney = toFieldText(row.overMoney)
  form.oweMoney = toFieldText(row.oweMoney)
  form.invoiceMoney = toFieldText(row.invoiceMoney)
  form.remark = firstNonEmptyText(row.remark)
  form.register = toFieldText(row.register)
  form.registerName = firstNonEmptyText(row.registerName)
  form.registerTime = row.registerTime ? formatDateSafe(row.registerTime) : ''
}

/* ------------------------------------------------------------------ */
/* 三、明细子表明细变更后的汇总显式重算（缺陷 1）                          */
/* ------------------------------------------------------------------ */

/**
 * 物资采购明细汇总重算（旧 MaterialPurchase.vue:726-741 dealAccount 带副作用 computed）
 * 回写 totalNum（供货数量合计）/ totalSupplyMoney（累计供应合计金额）/
 * monthSupplyMoney（本月供应合计金额）；total（合计）不参与重算、仅回填，
 * 与旧前端口径一致。由明细弹窗确定/明细删除/详情加载且子表非空三处显式调用，
 * 严禁再用无 deep 的隐式 watch（push/splice 原地改数组不改变引用、不触发）。
 */
export function applyGoodsPurTotals(form: GoodsPurFormModel, rows: GoodsPurDetailRow[]): void {
  const totals = calcGoodsPurTotals(rows)
  form.totalNum = String(totals.totalNum)
  form.totalSupplyMoney = String(totals.totalSupplyMoney)
  form.monthSupplyMoney = String(totals.monthSupplyMoney)
}

/**
 * 发票台账明细汇总重算（旧 InvoicePay.vue:971-1001 四个带副作用 computed）
 * 回写 invoiceAccount（发票金额）/ payMoney（付款金额）/ finalAccount（结算单金额）。
 * 同上仅显式调用；空子表时不得覆写列表行回填的主表金额（缺陷 1 竞态修复）。
 */
export function applyInvoiceTotals(form: InvoicePayFormModel, rows: InvoiceDetailRow[]): void {
  const totals = calcInvoiceTotals(rows)
  form.invoiceAccount = String(totals.invoiceAccount)
  form.payMoney = String(totals.payMoney)
  form.finalAccount = String(totals.finalAccount)
}

/* ------------------------------------------------------------------ */
/* 四、法务「是否与项目关联」联动清空（缺陷 2）                            */
/* ------------------------------------------------------------------ */

/**
 * 法务是否与项目关联切为「否」时清空项目/合同关联六字段
 * 旧 LegalStanding.vue:800-810 cleanProject 为带副作用的 computed（保存按钮
 * :disabled 绑定时求值即清空），且 contractId/contractName 的清空被注释保留；
 * 新仓按任务卡口径挂 el-select @change 显式调用，六字段全清，
 * 不用无守卫 watch（会冲掉编辑初始回填）。
 */
export function clearLegalProjectLink(form: LegalFormModel): void {
  form.projectId = ''
  form.projectName = ''
  form.contractId = ''
  form.contractName = ''
  form.contractor = ''
  form.contractorPhone = ''
}

/* ------------------------------------------------------------------ */
/* 五、保存载荷组装（原四个弹窗内 buildPayload/onSave 组装块整体抽离）       */
/* ------------------------------------------------------------------ */

/**
 * 物资采购保存体（旧 MaterialPurchase.vue:1186-1202）
 * 表单值 + registerTime 毫秒时间戳 + osList 明细 + fileIds
 */
export function buildGoodsPurSavePayload(
  form: GoodsPurFormModel,
  rows: GoodsPurDetailRow[],
  fileIds: LedgerId[]
): GoodsPurPayload {
  return {
    ...form,
    registerTime: toLegacyTimestamp(form.registerTime),
    osList: rows,
    fileIds
  }
}

/**
 * 发票付款保存体（旧 InvoicePay.vue:1522-1545）
 * 表单值 + registerTime/payDate/contractDate 毫秒时间戳 + 两类明细 + fileIds
 */
export function buildInvoicePaySavePayload(
  form: InvoicePayFormModel,
  invoiceRows: InvoiceDetailRow[],
  statementRows: InvoiceStatementRow[],
  fileIds: LedgerId[]
): InvoicePayPayload {
  return {
    ...form,
    registerTime: toLegacyTimestamp(form.registerTime),
    payDate: toLegacyTimestamp(form.payDate),
    contractDate: toLegacyTimestamp(form.contractDate),
    invoiceList: invoiceRows,
    statementList: statementRows,
    fileIds
  }
}

/**
 * 设备租赁保存体（旧 EquipmentRental.vue:1147-1163）
 * 表单值 + registerTime 毫秒时间戳 + mrList 明细 + fileIds
 */
export function buildEquipmentRentalSavePayload(
  form: EquipmentRentalFormModel,
  rows: EquipmentDetailRow[],
  fileIds: LedgerId[]
): EquipmentRentalPayload {
  return {
    ...form,
    registerTime: toLegacyTimestamp(form.registerTime),
    mrList: rows,
    fileIds
  }
}

/**
 * 法务台账保存体（旧 LegalStanding.vue:1186-1205）
 * 表单值 + courtDate/regDate 毫秒时间戳 + fileIds；
 * registrant 不下发（旧 legalForm 无该字段，mdLegal 对 null 回退当前登录人，
 * StmProjectLegalServiceImpl.java:108，按 D17 保持旧行为）
 */
export function buildLegalSavePayload(form: LegalFormModel, fileIds: LedgerId[]): LegalPayload {
  return {
    ...form,
    courtDate: toLegacyTimestamp(form.courtDate),
    regDate: toLegacyTimestamp(form.regDate),
    fileIds
  }
}
