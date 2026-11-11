/**
 * 项目合同台账、开票收款与归档管理接口契约类型（任务卡 T-0034）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/project/ContractIndex.vue / Contract.vue / ContractTest.vue
 * - src/views/project/TicketDetail.vue / InvoiceDetail.vue / ContractRegister.vue / ContractArchive.vue
 * 对照后端（只读核对，严禁修改）：
 * - ProjectConbookController.java（/project/conbook/*）
 * - ProjectContractController.java（/project/contract/*）
 * - ProjectDetailController.java（/project/detail 的 contract 系列接口）
 * - ContractController.java（/project/newContract/delete）
 * - PccRecordController.java（/busi/pccrecord/pageList、downExcel）
 */

import type { PageResult } from '@/types/api'

/* ------------------------------------------------------------------ */
/* 一、通用文件与在建项目（只读复用 src/api/project/build.ts 的既有类型）   */
/* ------------------------------------------------------------------ */

/** 后端 FileInfo 附件结构（SmFile 映射） */
export interface ContractFileInfo {
  fileId: number | string
  fileName: string
  filePath?: string
  url?: string
  fileType?: string
  [key: string]: unknown
}

/** 只读复用 build.ts 的在建项目契约类型（严禁修改 build.ts） */
export type {
  BuildProjectItem,
  BuildProjectPageResult,
  BuildProjectQueryParams,
  BuildRegistrantItem
} from './build'

/** 合同台账项目索引查询参数（旧 ContractIndex.vue:214-228 paramData） */
export interface ProjectIndexQueryParams {
  projectCates?: string
  projectName?: string
  manager?: string
  engineer?: string
  startTime?: string
  endTime?: string
  areaName?: string
  bidDate?: string
  contractor?: string
  pageNo?: number
  pageSize?: number
  projectState?: string
  isProvince?: string
  [key: string]: unknown
}

/* ------------------------------------------------------------------ */
/* 二、合同项目台账 V1（/project/conbook/*）                             */
/* ------------------------------------------------------------------ */

/** 合同台账品种明细（后端 ConbookSpeciesDto） */
export interface ConbookSpeciesItem {
  species?: string
  unitPrice?: string | number
  num?: string | number
  [key: string]: unknown
}

/** 合同台账分页行（后端 ConbookVo） */
export interface ConbookItem {
  conbookId: number | string
  projectId?: number | string
  projectName?: string
  contractNo?: string
  contractName?: string
  contractPrice?: number | string
  contractDate?: string
  contractDuration?: string
  contractPlace?: string
  payment?: string
  contractor?: string
  invoiceAmount?: number | string
  payAmount?: number | string
  settlePrice?: number | string
  remark?: string
  species?: ConbookSpeciesItem[]
  attach?: ContractFileInfo[]
  [key: string]: unknown
}

/** 合同台账详情（后端 ConbookVo + fileIds） */
export interface ConbookDetail extends ConbookItem {
  fileIds?: Array<number | string>
}

/** 合同台账分页查询参数（后端 ConbookQueryDto） */
export interface ConbookQueryParams {
  pageNo?: number
  pageSize?: number
  conbookId?: number | string
  projectId?: number | string
  projectName?: string
  contractName?: string
  contractor?: string
  contractDateFrom?: string
  contractDateTo?: string
  [key: string]: unknown
}

/** 合同台账新增/修改载荷（后端 ConbookDto） */
export interface ConbookSavePayload {
  conbookId?: number | string
  projectId?: number | string
  projectName?: string
  contractNo?: string
  contractName?: string
  contractPrice?: string | number
  contractDate?: string
  contractDuration?: string
  contractPlace?: string
  payment?: string
  contractor?: string
  settlePrice?: number | string
  remark?: string
  species?: ConbookSpeciesItem[]
  fileIds?: Array<number | string>
  [key: string]: unknown
}

/* ------------------------------------------------------------------ */
/* 三、付款/收款信息（/project/conbook/*Take）                           */
/* ------------------------------------------------------------------ */

/** 付款信息分页行（后端 ConbookTakeVo） */
export interface ConbookTakeItem {
  takeId: number | string
  conbookId?: number | string
  projectName?: string
  contractPrice?: number | string
  payDate?: string
  payAmount?: number | string
  payee?: string
  payAccount?: string
  payPeople?: string
  remark?: string
  attach?: ContractFileInfo[]
  [key: string]: unknown
}

/** 付款信息分页查询参数（后端 ConbookTakeQueryDto） */
export interface ConbookTakeQueryParams {
  pageNo?: number
  pageSize?: number
  conbookId?: number | string
  payDateFrom?: string
  payDateTo?: string
  payee?: string
  payAccount?: string
  payPeople?: string
  [key: string]: unknown
}

/** 付款信息新增/修改载荷（后端 ConbookTakeDto） */
export interface ConbookTakeSavePayload {
  takeId?: number | string
  conbookId?: number | string
  payDate?: number | string
  payAmount?: number | string
  payee?: string
  payAccount?: string
  payPeople?: string
  remark?: string
  fileIds?: Array<number | string>
  [key: string]: unknown
}

/* ------------------------------------------------------------------ */
/* 四、开票信息（/project/conbook/*Invoice）                            */
/* ------------------------------------------------------------------ */

/** 开票信息分页行（后端 ConbookInvoiceVo） */
export interface ConbookInvoiceItem {
  invoiceId: number | string
  conbookId?: number | string
  projectName?: string
  contractPrice?: number | string
  invoiceDate?: string
  invoiceAmount?: number | string
  invoiceUnit?: string
  goodsDesc?: string
  invoiceCate?: string
  invoiceCateName?: string
  invoiceCode?: string
  remark?: string
  [key: string]: unknown
}

/** 开票信息分页查询参数（后端 InvoiceQueryDto） */
export interface InvoiceQueryParams {
  pageNo?: number
  pageSize?: number
  conbookId?: number | string
  invoiceCate?: string
  goodsDesc?: string
  invoiceUnit?: string
  invoiceDateFrom?: string
  invoiceDateTo?: string
  [key: string]: unknown
}

/** 开票信息新增/修改载荷（后端 ConbookInvoiceDto） */
export interface ConbookInvoiceSavePayload {
  invoiceId?: number | string
  conbookId?: number | string
  invoiceDate?: number | string
  invoiceAmount?: number | string
  invoiceUnit?: string
  goodsDesc?: string
  invoiceCate?: string
  invoiceCode?: string
  remark?: string
  [key: string]: unknown
}

/* ------------------------------------------------------------------ */
/* 五、合同项目台账 V2（/project/contract/*）                            */
/* ------------------------------------------------------------------ */

/** 合同大类汇总项（后端 SumContractData，字段 bigInvocie 为后端原拼写） */
export interface ContractSummaryItem {
  bigCount?: number
  bigType?: number | string
  bigPrice?: number | string
  bigInvocie?: number | string
  bigInvoice?: number | string
  bigAccount?: number | string
  [key: string]: unknown
}

/** 合同品种明细（后端 ContractSpeciesDto） */
export interface ContractSpeciesItem {
  speciesName?: string
  species?: string
  cSpecies?: string
  specification?: string
  unit?: string
  unitPrice?: number | string
  num?: number | string
  rental?: number | string
  [key: string]: unknown
}

/** 其他合同品种明细（后端 ContractOtherSpeciesDto） */
export interface ContractOtherSpeciesItem {
  projectName?: string
  cProjectName?: string
  workContent?: string
  contractingCosts?: string
  unit?: string
  unitPrice?: number | string
  num?: number | string
  rental?: number | string
  [key: string]: unknown
}

/** 合同台账分页行（后端 ContractVo） */
export interface ContractItem {
  contractId: number | string
  projectId?: number | string
  projectName?: string
  contractBigCategory?: number | string
  contractCategory?: number | string
  contractCategoryName?: string
  contractName?: string
  contractNo?: string
  signatory?: string
  signatoryPrincipal?: string
  signatoryPhone?: string
  taxTax?: string
  contractPrice?: number | string
  contractAppoint?: string
  contractRemark?: string
  remark?: string
  numTentative?: number | string
  contractSingnDate?: string
  contractOperantDate?: string
  contractPeriod?: string
  receiveInvoice?: number | string
  receiveAccount?: number | string
  receiveCount?: number | string
  contractEnd?: number | string
  contractRelieve?: number | string
  confirmationLetter?: number | string
  listingCount?: number | string
  contractState?: number | string
  contractDate?: string
  registerName?: string
  modifyByName?: string
  modifyTime?: string
  attach?: ContractFileInfo[]
  species?: ContractSpeciesItem[]
  otherSpecies?: ContractOtherSpeciesItem[]
  [key: string]: unknown
}

/** 合同台账分页响应（后端 Result.data = { pageInfo, sunContractData }） */
export interface ContractPageResult {
  pageInfo: PageResult<ContractItem>
  sunContractData?: ContractSummaryItem[]
  [key: string]: unknown
}

/** 合同台账分页查询参数（后端 ContractQueryDto） */
export interface ContractQueryParams {
  pageNo?: number
  pageSize?: number
  contractId?: number | string
  contractNo?: string
  projectId?: number | string
  projectName?: string
  contractState?: number | string
  contractBigCategory?: number | string
  contractCategory?: number | string
  contractName?: string
  signatory?: string
  [key: string]: unknown
}

/** 合同台账新增/修改载荷（后端 ContractVo） */
export interface ContractSavePayload {
  contractId?: number | string
  projectId?: number | string
  contractBigCategory?: number | string
  contractCategory?: number | string
  contractName?: string
  contractNo?: string
  signatory?: string
  signatoryPrincipal?: string
  signatoryPhone?: string
  taxTax?: string
  contractPrice?: number | string
  contractAppoint?: string
  contractRemark?: string
  remark?: string
  numTentative?: number | string
  contractSingnDate?: number | string
  contractOperantDate?: number | string
  contractPeriod?: string
  receiveInvoice?: number | string
  receiveAccount?: number | string
  receiveCount?: number | string
  contractEnd?: number | string
  contractRelieve?: number | string
  confirmationLetter?: number | string
  listingCount?: number | string
  contractState?: number | string
  contractDate?: string
  registerName?: string
  fileIds?: Array<number | string>
  species?: ContractSpeciesItem[]
  otherSpecies?: ContractOtherSpeciesItem[]
  [key: string]: unknown
}

/* ------------------------------------------------------------------ */
/* 六、合同登记（/project/detail 的 contract 系列接口）                    */
/* ------------------------------------------------------------------ */

/** 合同登记返回结构（后端 ContractAttachDto） */
export interface RegisterContractItem {
  type?: number | string
  contractName?: string
  projectId?: number | string
  contractId?: number | string
  flag?: number | string
  fileInfos?: ContractFileInfo[]
  [key: string]: unknown
}

/** 新增合同登记载荷（后端 ContractAttachDto） */
export interface RegisterContractSavePayload {
  projectId: number | string
  type: number | string
  contractName: string
  fileInfos: ContractFileInfo[]
  [key: string]: unknown
}

/** 合同附件关联载荷（后端 StmProjectContractAttach） */
export interface RegisterContractAttachPayload {
  contractId: number | string
  attachId: number | string
  [key: string]: unknown
}

/* ------------------------------------------------------------------ */
/* 七、合同归档（/busi/pccrecord/*）                                     */
/* ------------------------------------------------------------------ */

/** 合同归档分页行（后端 ContractArchiveDto） */
export interface ContractArchiveItem {
  index?: number
  wfInstId?: number | string
  wfTitle?: string
  contractNum?: string
  signatory?: string
  contractName?: string
  contractPrice?: number | string
  contractSignDate?: string
  createTime?: string
  createMan?: string
  remark?: string
  [key: string]: unknown
}

/** 合同归档查询参数（后端 pageList 仅识别 pageNo/pageSize/state） */
export interface ContractArchiveQueryParams {
  pageNo?: number
  pageSize?: number
  state: number | string
  [key: string]: unknown
}
