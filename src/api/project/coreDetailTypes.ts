/**
 * 在建项目核心管理接口类型（明细/台账部分，任务卡 T-0032 / T-0067）
 * 为满足 D18 单文件 ≤400 行，明细类型独立于 coreTypes.ts，并由其统一再导出。
 * T-0067：伪类型/强转清零，索引签名全部收敛为页面直接访问的具名可选属性；
 * 字段对照后端 ProjectDetailController 聚合的各 Stm* 台账域与旧 Detail.vue / manageSubItem 列定义。
 * T-0067 返工（契约层）：各台账行逐字段对照后端 DTO 补齐真实可选字段，真源为
 * dto/ProjectAllDataByContract.java、dto/ContractVo.java、dto/DepositDto.java(+StmProjectDeposit)、
 * dto/ProjectAccountDto.java(+StmProjectAccount)、dto/StmProjectInvoicePayDto.java(+StmProjectInvoicePay)、
 * dto/StmProjectGoodsPurDto.java(+StmProjectGoodsPur)、dto/MaterialWindowData.java、dto/BillOfMaterial.java、
 * busi/dto/ProjectContractDto.java（POST /busi/pccrecord/getContractList）。
 * 后端 Jackson2Object 全局把 null 序列化为 ""，故数值字段一律按 number | string 收付。
 * 「合同大类中文名」不在后端响应内，由客户端按旧 Detail.vue:2585-2593 的 1/2/3/4 口径派生渲染。
 */

import type { PageResult } from '@/types/api'
import type { ProjectBillMaterialSortBy, ProjectBillMaterialSortOrder } from './coreSubTypes'

/** 项目总台账查询条件（旧 Detail.vue paramData:1201-1208） */
export interface ProjectAllDataQuery {
  pageNo: number
  pageSize: number
  projectId?: number | string
  contractName?: string
  contractBigCategory?: string
  contractCategory?: string
}

/** 项目总台账行（后端 dto/ProjectAllDataByContract.java:11-71；列定义旧 Detail.vue:2050-2068） */
export interface ProjectAllDataRow {
  contractName?: string
  contractNo?: string
  /** 合同大类（后端 Integer；中文名由客户端按 1/2/3/4 派生，见 getContractBigCategoryName） */
  contractBigCategory?: number | string
  /** 合同大类中文名（后端不返回该 -Name 字段，旧 Detail.vue:2585-2593 客户端派生渲染目标） */
  contractBigCategoryName?: string
  contractCategory?: number | string
  signatory?: string
  contractPrice?: number | string
  totalNum?: number | string
  totalSupplyMoney?: number | string
  taxShopName?: string
  invoiceAccount?: number | string
  finalNum?: number | string
  finalAccount?: number | string
  courtDate?: string
  f?: number | string
  i?: number | string
  /** 数量（后端 String） */
  num?: number | string
  /** 付款金额（后端 String） */
  payMoney?: number | string
  /** 诉讼方（后端 String） */
  suit?: string
  /** 诉讼金额（后端 BigDecimal，JSON 键 amount） */
  amount?: number | string
  /** 是否冻结账户（后端 Integer） */
  isFreeze?: number | string
  /** 冻结时间（后端 Date） */
  freezeDate?: string
  /** 冻结金额（后端 BigDecimal） */
  freezeAccount?: number | string
}

/** 项目保证金分页查询 */
export interface ProjectDepositQuery {
  pageNo: number
  pageSize: number
  projectId?: number | string
  projectName?: string
  depositType?: number | string
  startTime?: string
  endTime?: string
}

/** 项目保证金台账行（后端 dto/DepositDto.java:11-15 + domain/StmProjectDeposit.java:10-104；旧 Detail.vue:1848-1860） */
export type ProjectDepositRow = {
  seqId?: number | string
  projectId?: number | string
  regDate?: string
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
  registrant?: number | string
  registrantName?: string
  createTime?: string
  modifyManId?: number | string
  modifyTime?: string
  deleteMark?: number | string
}

/** 项目资金台账分页查询 */
export interface ProjectAccountQuery {
  pageNo: number
  pageSize: number
  projectId?: number | string
  projectName?: string
  startTime?: string
  endTime?: string
}

/** 项目资金台账行（后端 dto/ProjectAccountDto.java:13-18 + domain/StmProjectAccount.java:10-164；旧 Detail.vue:1869-1884） */
export type ProjectAccountRow = {
  seqId?: number | string
  projectId?: number | string
  regDate?: string
  projectName?: string
  projectAddr?: string
  currOwnerMeasure?: number | string
  totalOwnerMeasure?: number | string
  currOwnerPay?: number | string
  totalOwnerPay?: number | string
  receivableManageFee?: number | string
  finalManageFee?: number | string
  totalManageFee?: number | string
  contractor?: string
  parentFee?: number | string
  collectPayroll?: number | string
  externalFee?: number | string
  otherFee?: number | string
  approvalAmount?: number | string
  grants?: number | string
  totalCost?: number | string
  remark?: string
  registrant?: number | string
  registrantName?: string
  fileIds?: Array<number | string>
  attach?: Array<{ fileId?: number | string; fileName?: string; filePath?: string }>
  createTime?: string
  modifyManId?: number | string
  modifyTime?: string
  deleteMark?: number | string
}

/** 合同台账分页查询 */
export interface ProjectContractQuery {
  pageNo: number
  pageSize: number
  projectId?: number | string
}

/** 合同台账其他品种行（后端 dto/ContractOtherSpeciesDto.java:18-74） */
export interface ProjectContractOtherSpeciesRow {
  projectName?: string
  cProjectName?: string
  workContent?: string
  contractingCosts?: string
  unit?: string
  species?: string
  unitPrice?: number | string
  num?: number | string
  rental?: number | string
}

/** 合同台账合计行（后端 dto/SumContractData.java:10-16，bigInvocie 为后端原样拼写） */
export interface ProjectContractSumRow {
  bigCount?: number | string
  bigType?: number | string
  bigPrice?: number | string
  bigInvocie?: number | string
  bigAccount?: number | string
}

/** 合同台账行（后端 dto/ContractVo.java:19-222；旧 Detail.vue:1899-1934 列定义；后端无 contractBigCategoryName） */
export interface ProjectContractRow {
  contractId?: number | string
  registerName?: string
  modifyByName?: string
  modifyTime?: string
  contractBigCategory?: number | string
  contractBigCategoryName?: string
  projectId?: number | string
  projectName?: string
  contractCategory?: number | string
  contractCategoryName?: string
  contractName?: string
  contractNo?: string
  signatory?: string
  signatoryPrincipal?: string
  signatoryPhone?: string
  speciesName?: string
  specification?: string
  unit?: string
  unitPrice?: number | string
  num?: number | string
  rental?: number | string
  specriceProjectName?: string
  workContent?: string
  contractingCosts?: string
  taxTax?: string
  contractPrice?: number | string
  contractAppoint?: string
  contractRemark?: string
  contractSingnDate?: string
  contractOperantDate?: string
  contractPeriod?: string
  receiveInvoice?: number | string
  receiveAccount?: number | string
  contractState?: number | string
  contractStateName?: string
  numTentative?: string
  receiveCount?: number | string
  contractEnd?: number | string
  contractEndName?: string
  contractRelieve?: number | string
  contractRelieveName?: string
  confirmationLetter?: number | string
  confirmationLetterName?: string
  listingCount?: number | string
  listingCountName?: string
  contractDate?: string
  remark?: string
  fileIds?: Array<number | string>
  attach?: Array<{ fileId?: number | string; fileName?: string; filePath?: string }>
  species?: Array<{ species?: string; num?: number | string; unitPrice?: number | string }>
  otherSpecies?: ProjectContractOtherSpeciesRow[]
  sumContractData?: ProjectContractSumRow[]
}

/**
 * 合同台账分页响应（后端 service/impl/StmProjectContractServiceImpl.java:218-224：
 * { pageInfo: PageInfo<ContractVo>, sunContractData: List<SumContractData> }，sunContractData 为后端原样拼写）
 */
export interface ProjectContractPageResult {
  pageInfo: PageResult<ProjectContractRow>
  sunContractData?: ProjectContractSumRow[]
}

/** 财务发票台账分页查询 */
export interface ProjectInvoiceQuery {
  pageNo: number
  pageSize: number
  projectId?: number | string
}

/**
 * 财务发票台账行（后端 dto/StmProjectInvoicePayDto.java:14-26 + domain/StmProjectInvoicePay.java:8-193；
 * 旧 Detail.vue:1938-1964 列定义。开票明细 invoiceList / 结算单明细 statementList 属详情弹窗子表，
 * 不占台账行字段，故不在本类型展开）
 */
export type ProjectInvoiceRow = {
  seqId?: number | string
  entId?: number | string
  projectId?: number | string
  orderNum?: number
  registerTime?: string
  projectName?: string
  taxShopName?: string
  contractId?: number | string
  contractName?: string
  contractNo?: string
  contractPrice?: number | string
  contractAppoint?: string
  contractDate?: string
  signatory?: string
  invoiceType?: number | string
  invoiceTypeName?: string
  specifications?: string
  unit?: string
  num?: number | string
  invoiceAccount?: number | string
  taxRate?: number | string
  notTaxRate?: number | string
  taxes?: number | string
  invoiceNo?: string
  openInvoiceDate?: string
  payMoney?: number | string
  payDate?: string
  finalNum?: number | string
  finalUnit?: string
  finalAccount?: number | string
  payBank?: string
  remark?: string
  register?: number | string
  registerName?: string
  attach?: Array<{ fileId?: number | string; fileName?: string; filePath?: string }>
  fileIds?: Array<number | string>
  modifyManId?: number | string
  modifyTime?: string
  deleteMark?: number | string
}

/** 物资结算单台账分页查询 */
export interface ProjectGoodsPurQuery {
  pageNo: number
  pageSize: number
  projectId?: number | string
}

/**
 * 物资结算单台账行（后端 dto/StmProjectGoodsPurDto.java:13-21 + domain/StmProjectGoodsPur.java:13-153；
 * 旧 Detail.vue:1975-1993 列定义。物资明细 osList 属详情弹窗子表，不占台账行字段，故不在本类型展开）
 */
export type ProjectGoodsPurRow = {
  seqId?: number | string
  entId?: number | string
  projectId?: number | string
  orderNum?: number
  projectName?: string
  partyA?: string
  contractId?: number | string
  contractNo?: string
  partyB?: string
  invoiceId?: number | string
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
  isState?: number | string
  register?: number | string
  registerName?: string
  registerTime?: string
  attach?: Array<{ fileId?: number | string; fileName?: string; filePath?: string }>
  fileIds?: Array<number | string>
  modifyManId?: number | string
  modifyTime?: string
  deleteMark?: number | string
}

/** 主材应耗实耗对比弹窗查询（LI-111③：UI 传 typeName，API 层映射后端 metericalType） */
export interface ProjectMaterialWindowQuery {
  pageNo: number
  pageSize: number
  projectId?: number | string
  typeName?: string
  metericalType?: number | string
}

/** 主材应耗实耗对比弹窗行（后端 dto/MaterialWindowData.java:10-23；旧 show/MaterialsList.vue:151-156） */
export interface ProjectMaterialWindowRow {
  projectId?: number | string
  metericalType?: number | string
  metericalTypeName?: string
  unit?: string
  contractPlanNum?: number | string
  elapsed?: number | string
  checked?: boolean
}

/** 成本/工作量清单分页查询 */
export interface ProjectCostWorkQuery {
  pageNo: number
  pageSize: number
  projectId?: number | string
  chapterCategory?: string
  subItemDescription?: string
}

/**
 * 成本/工作量清单行（后端 domain/ProjectWorkItems.java:10-217：16 个数量/单价/合价/产值字段均为 BigDecimal，
 * JSON 非空为 number、空为 ""，故按 number | string 收付；字符串字段维持 string。
 * 旧 manageSubItem/CostAndWorkTable.vue，含材料/人工/机械展开明细字段）
 */
export interface ProjectCostWorkRow {
  seqId?: number | string
  projectId?: number | string
  editing?: boolean
  chapterCategory?: string
  subItemCode?: string
  subItemDescription?: string
  unitTotal?: string
  quantityTotal?: number | string
  unitPriceTotal?: number | string
  totalAmountTotal?: number | string
  completedValueInternal?: number | string
  approvedValueInternal?: number | string
  completedValueOwner?: number | string
  approvedValueOwner?: number | string
  materialName?: string
  unitMaterial?: string
  quantityMaterial?: number | string
  preTaxUnitPriceMaterial?: number | string
  totalAmountMaterial?: number | string
  laborSequenceNumber?: string
  laborWorkDescription?: string
  unitLabor?: string
  quantityLabor?: number | string
  preTaxUnitPriceLabor?: number | string
  totalAmountLabor?: number | string
  machineSequenceNumber?: string
  machineWorkDescription?: string
  unitMachine?: string
  quantityMachine?: number | string
  preTaxUnitPriceMachine?: number | string
  totalAmountMachine?: number | string
}

/**
 * 材料清单分页查询
 * @security-debt(SEC-400) sortBy 与 sortOrder 锁定字面量联合白名单，阻断 ${sortOrder} SQL 注入与悬空 ORDER BY 500
 */
export interface ProjectBillMaterialQuery {
  pageNo: number
  pageSize: number
  projectId?: number | string
  searchMaterialName?: string
  sortBy?: ProjectBillMaterialSortBy | null
  sortOrder?: ProjectBillMaterialSortOrder
}

/** 材料清单行（后端 dto/BillOfMaterial.java:12-21；旧 manageSubItem/BillOfMaterials.vue 明细/归总列） */
export interface ProjectBillMaterialRow {
  projectId?: number | string
  materialName?: string
  unitMaterial?: string
  quantityMaterial?: number | string
  preTaxUnitPriceMaterial?: number | string
  totalAmountMaterial?: number | string
  chapterCategory?: string
  subItemDescription?: string
}

/** 子页签合同列表分页查询 */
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
}

/** 子页签合同行（后端 busi/dto/ProjectContractDto.java:14-42，POST /busi/pccrecord/getContractList；旧 manageSubItem/Contract.vue:253-264） */
export interface ProjectSubItemContractRow {
  projectId?: number | string
  wfInstId?: number | string
  contractAttachment?: Array<{ fileId?: number | string; fileName?: string; filePath?: string }>
  contractBigCategory?: number | string
  contractBigCategoryName?: string
  contractCategory?: number | string
  contractCategoryName?: string
  contractName?: string
  contractNumber?: string
  signer?: string
  contractEstimatePrice?: number | string
  contractSignDate?: string
  contractEffectiveDate?: string
  contractPeriod?: string
  contractExecutionStatus?: number | string
  contractExecutionStatusName?: string
}

/** 项目修改记录项（BuildProjectController.listProjectRec → ProjectBaseRec） */
export interface ProjectRecItem {
  seqId?: number | string
  projectName?: string
  modifyUserName?: string
  modifyTime?: string
}

/** 项目关联流程项（BuildProjectController.listBidProc → WfProcessAct） */
export interface ProjectProcItem {
  wfInstId?: string | number
  procInstId?: string | number
  tacheCode?: string
  taskId?: string | number
  isH?: string | number
  userId?: string | number
  wfTitle?: string
  wfName?: string
}
