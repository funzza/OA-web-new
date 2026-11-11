/**
 * 在建项目核心管理接口类型（明细/台账部分，任务卡 T-0032）
 * 为满足 D18 单文件 ≤400 行，明细类型独立于 coreTypes.ts，并由其统一再导出。
 * 后端大量使用 Map<String,Object>，此处以索引签名兼容动态字段，仅显式声明页面直接访问的字段。
 */

export interface ProjectAllDataQuery {
  pageNo: number
  pageSize: number
  projectId?: number | string
  contractName?: string
  contractBigCategory?: string
  contractCategory?: string
  [key: string]: unknown
}

export interface ProjectAllDataRow {
  contractName?: string
  contractNo?: string
  signatory?: string
  contractBigCategoryName?: string
  contractPrice?: number | string
  totalSupplyMoney?: number | string
  taxShopName?: string
  invoiceAccount?: number | string
  finalNum?: number | string
  finalAccount?: number | string
  courtDate?: string
  [key: string]: unknown
}

export interface ProjectDepositQuery {
  pageNo: number
  pageSize: number
  projectId?: number | string
  projectName?: string
  depositType?: number | string
  startTime?: string
  endTime?: string
  [key: string]: unknown
}

export interface ProjectDepositRow {
  regDate?: string
  projectName?: string
  depositTypeName?: string
  remark?: string
  registrantName?: string
  [key: string]: unknown
}

export interface ProjectAccountQuery {
  pageNo: number
  pageSize: number
  projectId?: number | string
  projectName?: string
  startTime?: string
  endTime?: string
  [key: string]: unknown
}

export interface ProjectAccountRow {
  regDate?: string
  projectName?: string
  remark?: string
  registrantName?: string
  [key: string]: unknown
}

export interface ProjectContractQuery {
  pageNo: number
  pageSize: number
  projectId?: number | string
  [key: string]: unknown
}

export interface ProjectContractRow {
  contractBigCategoryName?: string
  contractCategoryName?: string
  contractName?: string
  contractNo?: string
  signatory?: string
  contractPrice?: number | string
  species?: Array<{ species?: string; num?: number | string; unitPrice?: number | string }>
  [key: string]: unknown
}

export interface ProjectInvoiceQuery {
  pageNo: number
  pageSize: number
  projectId?: number | string
  [key: string]: unknown
}

export interface ProjectInvoiceRow {
  orderNum?: number
  registerTime?: string
  projectName?: string
  taxShopName?: string
  invoiceAccount?: number | string
  [key: string]: unknown
}

export interface ProjectGoodsPurQuery {
  pageNo: number
  pageSize: number
  projectId?: number | string
  [key: string]: unknown
}

export interface ProjectGoodsPurRow {
  orderNum?: number
  projectName?: string
  totalSupplyMoney?: number | string
  [key: string]: unknown
}

export interface ProjectMaterialWindowQuery {
  pageNo: number
  pageSize: number
  projectId?: number | string
  typeName?: string
  metericalType?: number | string
  [key: string]: unknown
}

export interface ProjectMaterialWindowRow {
  metericalType?: number | string
  metericalTypeName?: string
  contractPlanNum?: number | string
  elapsed?: number | string
  checked?: boolean
  [key: string]: unknown
}

export interface ProjectCostWorkQuery {
  pageNo: number
  pageSize: number
  projectId?: number | string
  chapterCategory?: string
  subItemDescription?: string
  [key: string]: unknown
}

export interface ProjectCostWorkRow {
  seqId?: number | string
  projectId?: number | string
  editing?: boolean
  [key: string]: unknown
}

export interface ProjectBillMaterialQuery {
  pageNo: number
  pageSize: number
  projectId?: number | string
  searchMaterialName?: string
  sortBy?: string | null
  sortOrder?: 'asc' | 'desc'
  [key: string]: unknown
}

export interface ProjectBillMaterialRow {
  materialName?: string
  [key: string]: unknown
}

export interface ProjectSubItemContractQuery {
  pageNo: number
  pageSize: number
  projectId?: number | string
  contractNumber?: string
  contractName?: string
  signer?: string
  contractBigCategory?: string
  contractCategory?: string
  contractExecutionStatus?: string
  sortBy?: string | null
  sortOrder?: 'asc' | 'desc'
  [key: string]: unknown
}

export interface ProjectSubItemContractRow {
  contractAttachment?: Array<{ fileId?: number | string; fileName?: string }>
  contractName?: string
  contractNumber?: string
  signer?: string
  [key: string]: unknown
}

export interface ProjectRecItem {
  seqId?: number | string
  projectName?: string
  modifyUserName?: string
  modifyTime?: string
  [key: string]: unknown
}

export interface ProjectProcItem {
  wfInstId?: string | number
  procInstId?: string | number
  tacheCode?: string
  taskId?: string | number
  isH?: string | number
  userId?: string | number
  wfTitle?: string
  wfName?: string
  [key: string]: unknown
}
