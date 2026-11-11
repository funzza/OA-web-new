/**
 * 项目财务、结算与法务台账接口契约类型（任务卡 T-0033）
 * 覆盖路由：/project/deposit、/project/account、/project/invoicepay、
 * /project/equipmentRental、/project/materialPurchase、/project/legal
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/project/Deposit.vue、Account.vue、InvoicePay.vue、
 *   EquipmentRental.vue、MaterialPurchase.vue、LegalStanding.vue
 * 对照后端（只读）：
 * - ProjectFinanceController.java、ProjectInvoicePayController.java、
 *   ProjectEquirementRetalController.java、ProjcetGoodsPurController.java、
 *   ProjectLegalController.java、ProjectContractController.java
 * 契约零改动：路径、HTTP 方法、参数名、字段名与旧页面/后端逐字一致
 * （含 goosPur / modmodGoosPur / romoveInvoiceAttach / equirementRetal /
 *   removeAccountAccount / legallDownload 等历史拼写，原样保留）
 */

import type { PageResult } from '@/types/api'

/** 台账主键（雪花 ID 19 位，超 JS 安全整数，统一按 number | string 承载） */
export type LedgerId = number | string

/* ------------------------------------------------------------------ */
/* 一、通用附件契约与公共基类                                           */
/* ------------------------------------------------------------------ */

/** 附件文件元数据（后端 FileInfo，资金/发票/设备三个附件接口直接返回该结构） */
export interface LedgerAttachFile {
  fileId: LedgerId
  fileName: string
  filePath?: string
  [key: string]: unknown
}

/** 附件条目（物资采购/法务两个附件接口返回 List<Map>：{ attInfo, seqId }） */
export interface LedgerAttachEntry {
  attInfo?: LedgerAttachFile
  seqId?: LedgerId
  [key: string]: unknown
}

/** 台账行公共字段（各页列表行共有） */
export interface LedgerItemBase {
  seqId?: LedgerId
  orderNum?: number
  [key: string]: unknown
}

/** 台账分页查询参数公共字段（旧各页 paramData 公共部分；仅保证金页将起止日转毫秒时间戳，故放宽为 string | number） */
export interface LedgerPageQueryBase {
  pageNo?: number
  pageSize?: number
  projectName?: string
  projectId?: string
  startTime?: string | number
  endTime?: string | number
  [key: string]: unknown
}

/** 台账保存体公共字段（seqId 有无区分新增/修改，fileIds 为附件 ID 集合） */
export interface LedgerPayloadBase {
  seqId?: LedgerId | ''
  fileIds?: LedgerId[]
  [key: string]: unknown
}

/** 带登记人信息的保存体公共字段（发票/设备/物资/法务四页） */
export interface LedgerRegisterPayloadBase extends LedgerPayloadBase {
  register?: LedgerId | ''
  registerName?: string
  registerTime?: number | string
}

/* ------------------------------------------------------------------ */
/* 二、项目保证金（/project/finance/*Deposit*）                          */
/* ------------------------------------------------------------------ */

/** 保证金台账行（后端 DepositDto） */
export interface DepositItem extends LedgerItemBase {
  regDate?: number | string
  projectId?: LedgerId
  projectName?: string
  depositType?: string
  depositTypeName?: string
  subOwnerDeposit?: number | string
  returnOwnerDeposit?: number | string
  approvalAmount?: number | string
  guaranteeAmount?: number | string
  collectDeposit?: number | string
  returnBankAmount?: number | string
  remark?: string
  registrantName?: string
}

/** 保证金查询参数（旧 Deposit.vue:169-176 的 paramData，projectId 为冗余字段） */
export type DepositQueryParams = LedgerPageQueryBase

/** 保证金新增/修改请求体（旧 addDepositForm 全字段平铺） */
export interface DepositPayload extends LedgerPayloadBase {
  projectId?: LedgerId | ''
  projectName?: string
  depositType?: string
  subOwnerDeposit?: number | string
  returnOwnerDeposit?: number | string
  approvalAmount?: number | string
  guaranteeAmount?: number | string
  collectDeposit?: number | string
  returnBankAmount?: number | string
  remark?: string
}

/* ------------------------------------------------------------------ */
/* 三、项目资金台账（/project/finance/*Account*）                        */
/* ------------------------------------------------------------------ */

/** 资金台账行（后端 ProjectAccountDto） */
export interface AccountItem extends LedgerItemBase {
  regDate?: number | string
  projectId?: LedgerId
  projectName?: string
  contractor?: string
  currOwnerMeasure?: number | string
  totalOwnerMeasure?: number | string
  currOwnerPay?: number | string
  totalOwnerPay?: number | string
  receivableManageFee?: number | string
  finalManageFee?: number | string
  totalManageFee?: number | string
  parentFee?: number | string
  collectPayroll?: number | string
  externalFee?: number | string
  otherFee?: string
  approvalAmount?: number | string
  remark?: string
  registrantName?: string
}

/** 资金台账查询参数（旧 Account.vue:503-510 的 paramData，pageSize 固定 5） */
export type AccountQueryParams = LedgerPageQueryBase

/** 资金台账新增/修改请求体（旧 addAccountForm 全字段 + regDate 时间戳 + fileIds） */
export interface AccountPayload extends LedgerPayloadBase {
  projectId?: LedgerId | ''
  projectName?: string
  contractor?: string
  regDate?: number | string
  currOwnerMeasure?: number | string
  totalOwnerMeasure?: number | string
  currOwnerPay?: number | string
  totalOwnerPay?: number | string
  receivableManageFee?: number | string
  finalManageFee?: number | string
  totalManageFee?: number | string
  parentFee?: number | string
  collectPayroll?: number | string
  externalFee?: number | string
  otherFee?: string
  approvalAmount?: number | string
  remark?: string
}

/** 项目基础资金汇总（GET /project/finance/getBaseAccount，后端 BaseAccount 三个 BigDecimal） */
export interface BaseAccountSummary {
  totalOwnerMeasure?: number | string
  totalOwnerPay?: number | string
  totalManageFee?: number | string
}

/* ------------------------------------------------------------------ */
/* 四、发票付款台账（/project/invoice/*）                                */
/* ------------------------------------------------------------------ */

/** 发票付款台账行（后端 StmProjectInvoicePayDto 列表态） */
export interface InvoicePayItem extends LedgerItemBase {
  registerTime?: number | string
  projectId?: LedgerId
  projectName?: string
  taxShopName?: string
  contractId?: LedgerId
  contractNo?: string
  contractName?: string
  contractDate?: number | string
  contractPrice?: number | string
  contractAppoint?: string
  signatory?: string
  invoiceAccount?: number | string
  finalAccount?: number | string
  payMoney?: number | string
  taxRate?: number | string
  payDate?: number | string
  remark?: string
  registerName?: string
}

/** 发票台账汇总数据（GET /project/invoice/getInvoice 响应 res.data.invoiceData） */
export interface InvoiceSummaryData {
  invoiceAccount?: number | string
  finalAccount?: number | string
  payMoney?: number | string
}

/** 发票台账分页响应（data 直接为 PageInfo，另带 invoiceData 汇总） */
export interface InvoicePayPageResult extends PageResult<InvoicePayItem> {
  invoiceData?: InvoiceSummaryData
}

/** 发票查询参数（旧 InvoicePay.vue:583-592 的 paramData，taxShopName/projectId 为冗余字段） */
export interface InvoiceQueryParams extends LedgerPageQueryBase {
  signatory?: string
  taxShopName?: string
}

/** 发票明细行（旧 invoiceList 元素 / 后端 StmInvoiceListDto） */
export interface InvoiceDetailRow {
  invoiceType?: string
  invoiceTypeName?: string
  invoiceNo?: string
  currInvoiceAccount?: number | string
  currTaxExclusive?: number | string
  taxes?: number | string
  makInoiveMon?: string
  monPayMoney?: number | string
  currPayMon?: string
  bank?: string
  finalAccount?: number | string
  specification?: string
  specificationName?: string
  unit?: string
  num?: number | string
}

/** 结算单明细行（旧 statementList 元素 / 后端 StmInvoiceStatementDetail） */
export interface InvoiceStatementRow {
  num?: number | string
  unit?: string
  account?: number | string
}

/** 发票台账详情（GET /project/invoice/getInvoiceById 响应 data） */
export interface InvoicePayDetail extends InvoicePayItem {
  attach?: LedgerAttachFile[]
  invoiceList?: InvoiceDetailRow[]
  statementList?: InvoiceStatementRow[]
}

/** 发票台账新增/修改请求体（旧 invoiceFrom 全字段 + 明细 + fileIds + 日期时间戳） */
export interface InvoicePayPayload extends LedgerRegisterPayloadBase {
  projectId?: LedgerId | ''
  projectName?: string
  taxShopName?: string
  contractId?: LedgerId | ''
  contractNo?: string
  contractName?: string
  contractDate?: number | string
  contractPrice?: number | string
  contractAppoint?: string
  signatory?: string
  invoiceAccount?: number | string
  payMoney?: number | string
  taxRate?: number | string
  notTaxRate?: number | string
  finalAccount?: number | string
  payDate?: number | string
  remark?: string
  invoiceList?: InvoiceDetailRow[]
  statementList?: InvoiceStatementRow[]
}

/* ------------------------------------------------------------------ */
/* 五、设备租赁费结算单（/project/equirementRetal/*）                    */
/* ------------------------------------------------------------------ */

/** 设备租赁结算单行（后端 StmProjectEquipmentRentalDto 列表态） */
export interface EquipmentRentalItem extends LedgerItemBase {
  isState?: number | string
  registerTime?: number | string
  projectId?: LedgerId
  projectName?: string
  contractor?: string
  tenantryName?: string
  contractId?: LedgerId
  contractNo?: string
  contractName?: string
  lessorName?: string
  invoiceNo?: string
  currentSettlementAmount?: number | string
  accruedSettlementAmount?: number | string
  bySettlemenAamount?: number | string
  byOweAmount?: number | string
  byInvoiceAmount?: number | string
  detail?: string
  registerName?: string
}

/** 设备租赁查询参数（旧 EquipmentRental.vue:408-416 的 paramData） */
export interface EquipmentQueryParams extends LedgerPageQueryBase {
  tenantryName?: string
}

/** 设备租赁明细行（旧 mrList 元素 / 后端 StmProjectEquipmentDto） */
export interface EquipmentDetailRow {
  equipmentNo?: string
  equipmentName?: string
  cEquipmentName?: string
  specifications?: string
  contractAccount?: number | string
  startTime?: string
  endTime?: string
  num?: number | string
  fee?: number | string
  charge?: number | string
  account?: number | string
  remark?: string
}

/** 设备租赁结算单详情（GET /project/equirementRetal/getEquById 响应 data） */
export interface EquipmentRentalDetail extends EquipmentRentalItem {
  attach?: LedgerAttachFile[]
  mrList?: EquipmentDetailRow[]
}

/** 设备租赁结算单新增/修改请求体（旧 equirementRetalForm + mrList + fileIds） */
export interface EquipmentRentalPayload extends LedgerRegisterPayloadBase {
  projectId?: LedgerId | ''
  projectName?: string
  contractor?: string
  contractId?: LedgerId | ''
  contractNo?: string
  contractName?: string
  tenantryName?: string
  lessorName?: string
  invoiceNo?: string
  currentSettlementAmount?: number | string
  accruedSettlementAmount?: number | string
  bySettlemenAamount?: number | string
  byOweAmount?: number | string
  byInvoiceAmount?: number | string
  detail?: string
  mrList?: EquipmentDetailRow[]
}

/* ------------------------------------------------------------------ */
/* 六、物资采购结算单（/project/goosPur/*）                              */
/* ------------------------------------------------------------------ */

/** 物资采购结算单行（后端 StmProjectGoodsPurDto 列表态） */
export interface GoodsPurItem extends LedgerItemBase {
  isState?: number | string
  registerTime?: number | string
  projectId?: LedgerId
  projectName?: string
  partyA?: string
  contractId?: LedgerId
  contractNo?: string
  partyB?: string
  invoiceNo?: string
  deductions?: number | string
  total?: number | string
  totalNum?: number | string
  monthSupplyMoney?: number | string
  totalSupplyMoney?: number | string
  overMoney?: number | string
  oweMoney?: number | string
  invoiceMoney?: number | string
  remark?: string
  registerName?: string
}

/** 物资采购查询参数（旧 MaterialPurchase.vue:428-435 的 paramData，seqId 为冗余字段） */
export interface GoodsPurQueryParams extends LedgerPageQueryBase {
  seqId?: string
}

/** 物资采购明细行（旧 osList 元素 / 后端 StmGoodPurDto） */
export interface GoodsPurDetailRow {
  goodsName?: string
  cGoodsName?: string
  setPeriod?: string
  specifications?: string
  measuringUnit?: string
  measuringUnitName?: string
  supNum?: number | string
  price?: number | string
  account?: number | string
}

/** 物资采购结算单详情（GET /project/goosPur/getGoodsPur 响应 data） */
export interface GoodsPurDetail extends GoodsPurItem {
  attach?: LedgerAttachFile[]
  osList?: GoodsPurDetailRow[]
}

/** 物资采购结算单新增/修改请求体（旧 goodsPurForm + osList + fileIds） */
export interface GoodsPurPayload extends LedgerRegisterPayloadBase {
  projectId?: LedgerId | ''
  projectName?: string
  partyA?: string
  contractId?: LedgerId | ''
  contractNo?: string
  partyB?: string
  invoiceNo?: string
  deductions?: number | string
  isState?: number | string
  total?: number | string
  totalNum?: number | string
  monthSupplyMoney?: number | string
  totalSupplyMoney?: number | string
  overMoney?: number | string
  oweMoney?: number | string
  invoiceMoney?: number | string
  remark?: string
  osList?: GoodsPurDetailRow[]
}

/* ------------------------------------------------------------------ */
/* 七、法务台账（/project/legal/*）                                      */
/* ------------------------------------------------------------------ */

/** 法务台账行（后端 LegalProjectDto 列表态） */
export interface LegalItem extends LedgerItemBase {
  legalNo?: string
  projectId?: LedgerId
  projectName?: string
  contractor?: string
  contractorPhone?: string
  contractId?: LedgerId
  contractName?: string
  plaintiff?: string
  defendant?: string
  dirtter?: string
  legalReason?: string
  courtDate?: number | string
  claims?: string
  acceptOrg?: string
  caseProceess?: string
  caseIdCloseName?: string
  propertyPreservation?: string
  executiveName?: string
  remark?: string
  registrantName?: string
}

/** 法务台账查询参数（旧 LegalStanding.vue:522-530 的 paramData，seqId/plaintiff 为冗余字段） */
export interface LegalQueryParams extends LedgerPageQueryBase {
  seqId?: string
  plaintiff?: string
}

/** 法务台账详情（GET /project/legal/getLegalById 响应 data） */
export interface LegalDetail extends LegalItem {
  attach?: LedgerAttachFile[]
  applyMan?: LedgerId
  regDate?: number | string
  isProject?: string
  frozenAccount?: number | string
  caseIsClose?: string
  isFrozen?: string
  executive?: string
  undertakeCourt?: string
  undertakeJudge?: string
  undertakeJudgePhone?: string
}

/** 法务台账新增/修改请求体（旧 legalForm 全字段 + fileIds + 日期时间戳） */
export interface LegalPayload extends LedgerPayloadBase {
  applyMan?: LedgerId | ''
  registrantName?: string
  regDate?: number | string
  legalNo?: string
  isProject?: string
  projectId?: LedgerId | ''
  contractId?: LedgerId | ''
  projectName?: string
  frozenAccount?: number | string
  contractor?: string
  contractorPhone?: string
  contractName?: string
  plaintiff?: string
  dirtter?: string
  defendant?: string
  legalReason?: string
  courtDate?: number | string
  claims?: string
  acceptOrg?: string
  caseProceess?: string
  caseIsClose?: string
  propertyPreservation?: string
  isFrozen?: string
  executive?: string
  remark?: string
  undertakeCourt?: string
  undertakeJudge?: string
  undertakeJudgePhone?: string
}

/* ------------------------------------------------------------------ */
/* 八、选择弹窗契约（在建项目 / 项目合同）                                */
/* ------------------------------------------------------------------ */

/** 项目合同选择弹窗查询参数（旧 show/ProjectContractList.vue:173-182 的 param，pageSize 固定 5） */
export interface ContractWindowParams {
  projectId?: LedgerId | ''
  contractName?: string
  pageNo?: number
  pageSize?: number
}

/** 合同弹窗行（后端 ContractVo） */
export interface ContractWindowItem {
  contractId?: LedgerId
  projectId?: LedgerId
  contractNo?: string
  contractName?: string
  signatory?: string
  contractPrice?: number | string
  contractAppoint?: string
  contractDate?: number | string
}

/**
 * 合同弹窗分页响应（data 包一层 pageInfo，与 5 个台账分页接口结构不同）
 */
export interface ContractWindowPageResult {
  pageInfo: PageResult<ContractWindowItem>
  [key: string]: unknown
}
