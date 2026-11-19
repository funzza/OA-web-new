/**
 * 项目财务、结算与法务台账接口契约类型 · 各业务域分片（任务卡 T-0033 / T-0068 拆分）
 * 由 src/api/project/ledgerTypes.ts 重导出，页面/组件统一自 ledgerTypes.ts 导入。
 * 公共基类（LedgerId / LedgerItemBase / LedgerPageQueryBase / LedgerPayloadBase /
 * LedgerRegisterPayloadBase / LedgerAttachFile）统一定义于 ledgerTypes.ts。
 *
 * 契约零改动：字段名与后端 Java / Mapper XML / 旧前端逐字一致。
 * T-0068 修正：设备租赁「截止本次结算已付金额」后端域与 Mapper 均为 bySettlementAmount
 * （StmProjectEquipmentRentalMapper.xml:19），旧前端列表字段亦为 bySettlementAmount
 * （EquipmentRental.vue:663）；旧仓表单键 bySettlemenAamount 为历史拼写错位，
 * 新仓统一收敛为 bySettlementAmount（修复列表列恒空与保存丢字段）。
 */

import type { PageResult } from '@/types/api'
import type {
  LedgerAttachFile,
  LedgerId,
  LedgerItemBase,
  LedgerPageQueryBase,
  LedgerPayloadBase,
  LedgerRegisterPayloadBase
} from './ledgerTypes'

/* ------------------------------------------------------------------ */
/* 一、项目保证金（/project/finance/*Deposit*）                          */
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
/* 二、项目资金台账（/project/finance/*Account*）                        */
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
/* 三、发票付款台账（/project/invoice/*）                                */
/* ------------------------------------------------------------------ */

/** 发票付款台账行（后端 StmProjectInvoicePayDto 列表态） */
export interface InvoicePayItem extends LedgerItemBase {
  registerTime?: number | string
  projectId?: LedgerId
  projectName?: string
  taxShopName?: string
  /**
   * T-0068 返工：以下 10 个遗留列旧页模板虽已注释不再展示，但仍保留在
   * invoiceFrom 表单模型中（InvoicePay.vue:775-915），onEdit 从列表行
   * `a.*` 全量回填（:1140-1157）、onSave 全量提交（:1509-1565）；
   * 后端 mdInvoice 先 BeanUtils.copyProperties 再 updateByPrimaryKey
   * 全列覆盖（StmProjectInvoicePayServiceImpl.java:151-163），漏下发即抹空。
   */
  /** 发票号码（遗留列 invoice_no） */
  invoiceNo?: string
  /** 发票种类（遗留列 invoice_type，Integer -> number | string） */
  invoiceType?: number | string
  /** 规格型号（遗留列 specifications） */
  specifications?: string
  /** 单位（遗留列 unit） */
  unit?: string
  /** 数量（遗留列 num） */
  num?: string
  /** 税金（遗留列 taxes） */
  taxes?: string
  /** 开票日期（遗留列 open_invoice_date） */
  openInvoiceDate?: string
  /** 付款银行（遗留列 pay_bank） */
  payBank?: string
  /** 结算单数量（遗留列 final_num，BigDecimal） */
  finalNum?: number | string
  /** 结算单单位（遗留列 final_unit） */
  finalUnit?: string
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
  notTaxRate?: number | string
  payDate?: number | string
  remark?: string
  registerName?: string
  /** 登记人 ID（列 register，StmProjectInvoicePayMapper.xml:35；mdInvoice 读 dto.getRegister()） */
  register?: LedgerId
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
  /**
   * T-0068 返工：旧页模板虽注释但仍随表单模型全量提交
   * （InvoicePay.vue:1509-1565 逐键 formInfo[n] = v.value），
   * 后端 mdInvoice 走 updateByPrimaryKey 全列覆盖
   * （StmProjectInvoicePayServiceImpl.java:151-163），漏下发即把库表列抹空。
   */
  /** 发票号码（遗留列 invoice_no） */
  invoiceNo?: string
  /** 发票种类（遗留列 invoice_type，Integer -> number | string） */
  invoiceType?: number | string
  /** 规格型号（遗留列 specifications） */
  specifications?: string
  /** 单位（遗留列 unit） */
  unit?: string
  /** 数量（遗留列 num） */
  num?: string
  /** 税金（遗留列 taxes） */
  taxes?: string
  /** 开票日期（遗留列 open_invoice_date） */
  openInvoiceDate?: string
  /** 付款银行（遗留列 pay_bank） */
  payBank?: string
  /** 结算单数量（遗留列 final_num，BigDecimal） */
  finalNum?: number | string
  /** 结算单单位（遗留列 final_unit） */
  finalUnit?: string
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
/* 四、设备租赁费结算单（/project/equirementRetal/*）                    */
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
  bySettlementAmount?: number | string
  byOweAmount?: number | string
  byInvoiceAmount?: number | string
  detail?: string
  registerName?: string
  /** 登记人 ID（列 register，StmProjectEquipmentRentalMapper.xml:23；旧 EquipmentRental.vue:544 表单字段） */
  register?: LedgerId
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
  bySettlementAmount?: number | string
  byOweAmount?: number | string
  byInvoiceAmount?: number | string
  detail?: string
  mrList?: EquipmentDetailRow[]
}

/* ------------------------------------------------------------------ */
/* 五、物资采购结算单（/project/goosPur/*）                              */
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
  /** 登记人 ID（列 register，StmProjectGoodsPur.java:129 / StmProjectGoodsPurMapper.xml:25；旧 MaterialPurchase.vue:505-508 表单字段） */
  register?: LedgerId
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
/* 六、法务台账（/project/legal/*）                                      */
/* ------------------------------------------------------------------ */

/**
 * 法务台账行（后端 LegalProjectDto 列表态；列表 SQL 为 a.* 全列 + 联表/计算列，
 * StmProjectLegalMapper.xml:41-68）
 * caseIdCloseName / executiveName / isFrozenName 为后端列表/导出键名
 * （LegalProjectDto:16-18 / LegalData:54,62）；
 * caseIsCloseName 为旧前端表单显示键名（LegalStanding.vue:687），
 * 双键名兼容读取见 pickLegalCaseCloseName（LI-116）。
 * T-0068 缺陷 2 补齐：regDate/isProject/frozenAccount/caseIsClose/isFrozen/executive/
 * undertakeCourt/undertakeJudge/undertakeJudgePhone/registrant/isFrozenName——
 * mdLegal 走 updateByPrimaryKey 全列覆盖（StmProjectLegalServiceImpl.java:111），
 * 编辑保存必须全字段回填，漏字段即把库表列抹空。
 */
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
  caseIsCloseName?: string
  propertyPreservation?: string
  executiveName?: string
  remark?: string
  registrantName?: string
  /** 登记日期（列 reg_date，Date；回显 yyyy-MM-dd，保存经 toLegacyTimestamp 转毫秒） */
  regDate?: number | string
  /** 是否与项目关联（后端 Integer，null 经 Jackson2Object 序列化为 ""，故为 number | string） */
  isProject?: number | string
  /** 冻结金额（后端 BigDecimal） */
  frozenAccount?: number | string
  /** 案件结案情况（后端 Integer，null -> ""） */
  caseIsClose?: number | string
  /** 是否冻结账户（后端 Integer，null -> ""） */
  isFrozen?: number | string
  /** 执行情况（后端 Integer，null -> ""） */
  executive?: number | string
  /** 承办法院（列 undertake_court） */
  undertakeCourt?: string
  /** 承办法官（列 undertake_judge） */
  undertakeJudge?: string
  /** 承办法官电话（列 undertake_judge_phone） */
  undertakeJudgePhone?: string
  /**
   * 登记人 ID（列 registrant，BIGINT）
   * 注意：保存载荷不发送 registrant——旧前端 legalForm 无该字段，
   * mdLegal 对 null 回退当前登录人（StmProjectLegalServiceImpl.java:108），按 D17 保持兼容
   */
  registrant?: LedgerId
  /** 是否冻结账户名称（Mapper 计算列 is_frozen_name，只读展示） */
  isFrozenName?: string
}

/** 法务台账查询参数（旧 LegalStanding.vue:522-530 的 paramData，seqId/plaintiff 为冗余字段） */
export interface LegalQueryParams extends LedgerPageQueryBase {
  seqId?: string
  plaintiff?: string
}

/**
 * 法务台账详情（GET /project/legal/getLegalById 响应 data）
 * 后端 getLegalById 实际只回 attach（StmProjectLegalServiceImpl.java:212-230），
 * 其余主表字段一律由列表行 row 回填（旧 LegalStanding.vue:1010-1028）；
 * 后端不存在的 applyMan 已移除（T-0068 缺陷 2）。
 */
export interface LegalDetail extends LegalItem {
  attach?: LedgerAttachFile[]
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
/* 七、选择弹窗契约（在建项目 / 项目合同）                                */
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
}
