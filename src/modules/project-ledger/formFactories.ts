/**
 * 项目财务、结算与法务台账表单工厂与查询默认参数（自 types.ts 拆分以保持单文件精炼）
 */
import type {
  AccountFormModel,
  DepositFormModel,
  EquipmentItemFormModel,
  EquipmentRentalFormModel,
  GoodsItemFormModel,
  GoodsPurFormModel,
  InvoiceItemFormModel,
  InvoicePayFormModel,
  LegalFormModel
} from './types'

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

/** 台账查询参数公共默认值（保留后端协议要求的全部公共字段） */
const LEDGER_PAGE_QUERY_BASE = {
  pageNo: 1,
  pageSize: 10,
  projectName: '',
  projectId: '',
  startTime: '',
  endTime: ''
}

/** 保证金查询参数 */
export const DEFAULT_DEPOSIT_QUERY = { ...LEDGER_PAGE_QUERY_BASE }

/** 资金台账查询参数（pageSize 固定 5） */
export const DEFAULT_ACCOUNT_QUERY = { ...LEDGER_PAGE_QUERY_BASE, pageSize: 5 }

/** 发票台账查询参数（signatory/taxShopName 为后端协议保留的冗余字段） */
export const DEFAULT_INVOICE_QUERY = { ...LEDGER_PAGE_QUERY_BASE, signatory: '', taxShopName: '' }

/** 设备租赁查询参数（tenantryName 为查询字段） */
export const DEFAULT_EQUIPMENT_QUERY = { ...LEDGER_PAGE_QUERY_BASE, tenantryName: '' }

/** 物资采购查询参数（seqId 为后端协议保留的冗余字段） */
export const DEFAULT_GOODS_PUR_QUERY = { ...LEDGER_PAGE_QUERY_BASE, seqId: '' }

/** 法务台账查询参数（seqId/plaintiff 为后端协议保留的冗余字段） */
export const DEFAULT_LEGAL_QUERY = { ...LEDGER_PAGE_QUERY_BASE, seqId: '', plaintiff: '' }
