/**
 * 项目财务、结算与法务台账模块类型与常量（任务卡 T-0033）
 * 线级契约类型统一定义于 src/api/project/ledgerTypes.ts（页面/组件直接自该处导入），
 * 此处仅做表单模型 / 模型工厂 / 查询参数默认值 / 下拉选项常量收敛。
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - Deposit.vue:169-176,222-291；Account.vue:503-510,568-685；
 *   InvoicePay.vue:583-592,660-773,775-915；
 *   EquipmentRental.vue:408-416,489-538,539-636；
 *   MaterialPurchase.vue:428-435,500-602,606-672；
 *   LegalStanding.vue:522-530,588-742
 */

import type { LedgerAttachEntry, LedgerAttachFile } from '@/api/project/ledgerTypes'

/** 通用附件行（编辑弹窗内联附件与附件弹窗统一承载） */
export type LedgerAttachRow = LedgerAttachFile & { seqId?: LedgerAttachEntry['seqId'] }

/* ------------------------------------------------------------------ */
/* 一、表单模型（旧 addDepositForm/addAccountForm/... 的 value 平铺化）   */
/* ------------------------------------------------------------------ */

/** 保证金表单模型（旧 Deposit.vue:222-291，共 9 录入字段 + seqId） */
export interface DepositFormModel {
  seqId: string
  projectId: string
  projectName: string
  depositType: string
  subOwnerDeposit: string
  returnOwnerDeposit: string
  approvalAmount: string
  guaranteeAmount: string
  collectDeposit: string
  returnBankAmount: string
  remark: string
}

/** 资金台账表单模型（旧 Account.vue:568-685，共 16 录入字段 + seqId） */
export interface AccountFormModel {
  seqId: string
  projectId: string
  projectName: string
  contractor: string
  regDate: string
  currOwnerMeasure: string
  totalOwnerMeasure: string
  currOwnerPay: string
  totalOwnerPay: string
  receivableManageFee: string
  finalManageFee: string
  totalManageFee: string
  parentFee: string
  collectPayroll: string
  externalFee: string
  otherFee: string
  approvalAmount: string
  remark: string
}

/** 发票付款台账主单表单模型（旧 InvoicePay.vue:775-915 录入字段） */
export interface InvoicePayFormModel {
  seqId: string
  projectId: string
  projectName: string
  taxShopName: string
  contractId: string
  contractNo: string
  contractName: string
  contractDate: string
  contractPrice: string
  contractAppoint: string
  signatory: string
  /** T-0068 返工：10 个遗留列统一按表单字符串承载（旧 invoiceFrom 全量回填/提交） */
  invoiceNo: string
  invoiceType: string
  specifications: string
  unit: string
  num: string
  taxes: string
  openInvoiceDate: string
  payBank: string
  finalNum: string
  finalUnit: string
  register: string
  registerName: string
  registerTime: string
  invoiceAccount: string
  payMoney: string
  taxRate: string
  notTaxRate: string
  finalAccount: string
  payDate: string
  remark: string
}

/** 发票明细行表单模型（旧 InvoicePay.vue:685-758 addInvoiceForm，含字典名称回显字段） */
export interface InvoiceItemFormModel {
  invoiceType: string
  invoiceTypeName: string
  invoiceNo: string
  currInvoiceAccount: string
  currTaxExclusive: string
  taxes: string
  makInoiveMon: string
  monPayMoney: string
  currPayMon: string
  bank: string
  finalAccount: string
  specification: string
  specificationName: string
  unit: string
  num: string
}

/** 设备租赁结算单表单模型（旧 EquipmentRental.vue:539-636 录入字段） */
export interface EquipmentRentalFormModel {
  seqId: string
  projectId: string
  projectName: string
  contractor: string
  contractId: string
  contractNo: string
  tenantryName: string
  lessorName: string
  invoiceNo: string
  currentSettlementAmount: string
  accruedSettlementAmount: string
  bySettlementAmount: string
  byOweAmount: string
  byInvoiceAmount: string
  detail: string
  register: string
  registerName: string
  registerTime: string
}

/** 设备明细行表单模型（旧 EquipmentRental.vue:489-538 equirementForm，含字典名称回显字段） */
export interface EquipmentItemFormModel {
  equipmentNo: string
  equipmentName: string
  cEquipmentName: string
  specifications: string
  contractAccount: string
  startTime: string
  endTime: string
  num: string
  fee: string
  charge: string
  account: string
  remark: string
}

/** 物资采购结算单表单模型（旧 MaterialPurchase.vue:500-602 录入字段） */
export interface GoodsPurFormModel {
  seqId: string
  projectId: string
  projectName: string
  partyA: string
  contractId: string
  contractNo: string
  partyB: string
  invoiceNo: string
  deductions: string
  /** 合计（旧 :561-564；不参与重算，仅编辑回填，与旧前端口径一致） */
  total: string
  /** 供货数量合计（旧 :566-569 dealAccount 计算列；明细增删后经 applyGoodsPurTotals 重算） */
  totalNum: string
  monthSupplyMoney: string
  totalSupplyMoney: string
  overMoney: string
  oweMoney: string
  invoiceMoney: string
  remark: string
  register: string
  registerName: string
  registerTime: string
}

/** 物资采购明细行表单模型（旧 MaterialPurchase.vue:606-672 addForm 录入字段，含字典名称回显字段） */
export interface GoodsItemFormModel {
  goodsName: string
  cGoodsName: string
  setPeriod: string
  specifications: string
  measuringUnit: string
  measuringUnitName: string
  supNum: string
  price: string
  account: string
}

/** 法务台账表单模型（旧 LegalStanding.vue:588-742 legalForm 录入字段） */
export interface LegalFormModel {
  seqId: string
  applyMan: string
  registrantName: string
  regDate: string
  legalNo: string
  isProject: string
  projectId: string
  contractId: string
  projectName: string
  frozenAccount: string
  contractor: string
  contractorPhone: string
  contractName: string
  plaintiff: string
  dirtter: string
  defendant: string
  legalReason: string
  courtDate: string
  claims: string
  acceptOrg: string
  caseProceess: string
  caseIsClose: string
  propertyPreservation: string
  isFrozen: string
  executive: string
  remark: string
  undertakeCourt: string
  undertakeJudge: string
  undertakeJudgePhone: string
}

/* ------------------------------------------------------------------ */
/* 二、表单模型工厂函数（旧 data() 初始值）                              */
/* ------------------------------------------------------------------ */

export function createDepositForm(): DepositFormModel {
  return {
    seqId: '',
    projectId: '',
    projectName: '',
    depositType: '',
    subOwnerDeposit: '',
    returnOwnerDeposit: '',
    approvalAmount: '',
    guaranteeAmount: '',
    collectDeposit: '',
    returnBankAmount: '',
    remark: ''
  }
}

export function createAccountForm(): AccountFormModel {
  return {
    seqId: '',
    projectId: '',
    projectName: '',
    contractor: '',
    regDate: '',
    currOwnerMeasure: '',
    totalOwnerMeasure: '',
    currOwnerPay: '',
    totalOwnerPay: '',
    receivableManageFee: '',
    finalManageFee: '',
    totalManageFee: '',
    parentFee: '',
    collectPayroll: '',
    externalFee: '',
    otherFee: '',
    approvalAmount: '',
    remark: ''
  }
}

export function createInvoicePayForm(): InvoicePayFormModel {
  return {
    seqId: '',
    projectId: '',
    projectName: '',
    taxShopName: '',
    contractId: '',
    contractNo: '',
    contractName: '',
    contractDate: '',
    contractPrice: '',
    contractAppoint: '',
    signatory: '',
    invoiceNo: '',
    invoiceType: '',
    specifications: '',
    unit: '',
    num: '',
    taxes: '',
    openInvoiceDate: '',
    payBank: '',
    finalNum: '',
    finalUnit: '',
    register: '',
    registerName: '',
    registerTime: '',
    invoiceAccount: '',
    payMoney: '',
    taxRate: '',
    notTaxRate: '',
    finalAccount: '',
    payDate: '',
    remark: ''
  }
}

export function createInvoiceItemForm(): InvoiceItemFormModel {
  return {
    invoiceType: '',
    invoiceTypeName: '',
    invoiceNo: '',
    currInvoiceAccount: '',
    currTaxExclusive: '',
    taxes: '',
    makInoiveMon: '',
    monPayMoney: '',
    currPayMon: '',
    bank: '',
    finalAccount: '',
    specification: '',
    specificationName: '',
    unit: '',
    num: ''
  }
}

export function createEquipmentRentalForm(): EquipmentRentalFormModel {
  return {
    seqId: '',
    projectId: '',
    projectName: '',
    contractor: '',
    contractId: '',
    contractNo: '',
    tenantryName: '',
    lessorName: '',
    invoiceNo: '',
    currentSettlementAmount: '',
    accruedSettlementAmount: '',
    bySettlementAmount: '',
    byOweAmount: '',
    byInvoiceAmount: '',
    detail: '',
    register: '',
    registerName: '',
    registerTime: ''
  }
}

export function createEquipmentItemForm(): EquipmentItemFormModel {
  return {
    equipmentNo: '',
    equipmentName: '',
    cEquipmentName: '',
    specifications: '',
    contractAccount: '',
    startTime: '',
    endTime: '',
    num: '',
    fee: '',
    charge: '',
    account: '',
    remark: ''
  }
}

export function createGoodsPurForm(): GoodsPurFormModel {
  return {
    seqId: '',
    projectId: '',
    projectName: '',
    partyA: '',
    contractId: '',
    contractNo: '',
    partyB: '',
    invoiceNo: '',
    deductions: '',
    total: '',
    totalNum: '',
    monthSupplyMoney: '',
    totalSupplyMoney: '',
    overMoney: '',
    oweMoney: '',
    invoiceMoney: '',
    remark: '',
    register: '',
    registerName: '',
    registerTime: ''
  }
}

export function createGoodsItemForm(): GoodsItemFormModel {
  return {
    goodsName: '',
    cGoodsName: '',
    setPeriod: '',
    specifications: '',
    measuringUnit: '',
    measuringUnitName: '',
    supNum: '',
    price: '',
    account: ''
  }
}

export function createLegalForm(): LegalFormModel {
  return {
    seqId: '',
    applyMan: '',
    registrantName: '',
    regDate: '',
    legalNo: '',
    isProject: '1',
    projectId: '',
    contractId: '',
    projectName: '',
    frozenAccount: '0',
    contractor: '',
    contractorPhone: '',
    contractName: '',
    plaintiff: '',
    dirtter: '',
    defendant: '',
    legalReason: '',
    courtDate: '',
    claims: '',
    acceptOrg: '',
    caseProceess: '',
    caseIsClose: '',
    propertyPreservation: '',
    isFrozen: '',
    executive: '',
    remark: '',
    undertakeCourt: '',
    undertakeJudge: '',
    undertakeJudgePhone: ''
  }
}

/* ------------------------------------------------------------------ */
/* 三、查询参数默认值（旧各页 paramData 原样，含冗余字段）               */
/* ------------------------------------------------------------------ */

/**
 * 台账查询参数公共默认值（旧各页 paramData 公共部分：
 * Deposit.vue:169-176 / Account.vue:503-510 / InvoicePay.vue:583-592 /
 * EquipmentRental.vue:408-416 / MaterialPurchase.vue:428-435 /
 * LegalStanding.vue:522-530）
 */
const LEDGER_PAGE_QUERY_BASE = {
  pageNo: 1,
  pageSize: 10,
  projectName: '',
  projectId: '',
  startTime: '',
  endTime: ''
}

/** 保证金查询参数（旧 Deposit.vue:169-176） */
export const DEFAULT_DEPOSIT_QUERY = { ...LEDGER_PAGE_QUERY_BASE }

/** 资金台账查询参数（旧 Account.vue:503-510，pageSize 固定 5） */
export const DEFAULT_ACCOUNT_QUERY = { ...LEDGER_PAGE_QUERY_BASE, pageSize: 5 }

/** 发票台账查询参数（旧 InvoicePay.vue:583-592，signatory/taxShopName 为冗余字段） */
export const DEFAULT_INVOICE_QUERY = { ...LEDGER_PAGE_QUERY_BASE, signatory: '', taxShopName: '' }

/** 设备租赁查询参数（旧 EquipmentRental.vue:408-416，tenantryName 为查询字段） */
export const DEFAULT_EQUIPMENT_QUERY = { ...LEDGER_PAGE_QUERY_BASE, tenantryName: '' }

/** 物资采购查询参数（旧 MaterialPurchase.vue:428-435，seqId 为冗余字段） */
export const DEFAULT_GOODS_PUR_QUERY = { ...LEDGER_PAGE_QUERY_BASE, seqId: '' }

/** 法务台账查询参数（旧 LegalStanding.vue:522-530，seqId/plaintiff 为冗余字段） */
export const DEFAULT_LEGAL_QUERY = { ...LEDGER_PAGE_QUERY_BASE, seqId: '', plaintiff: '' }

/* ------------------------------------------------------------------ */
/* 四、下拉选项与字典 keyCode 常量                                      */
/* T-0068：为守住 types.ts 400 有效行门禁，本节已整体迁至                */
/* src/modules/project-ledger/constants.ts（IS_PROJECT_OPTIONS /         */
/* CASE_CLOSE_OPTIONS / YES_NO_SELECT_OPTIONS / LEDGER_DICT_KEY），      */
/* 引用方请直接从 '../../constants' 导入。                                */
/* ------------------------------------------------------------------ */
