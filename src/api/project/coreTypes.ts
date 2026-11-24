/**
 * 在建项目核心管理接口类型（任务卡 T-0032 / T-0067）
 * 对照旧前端：src/store/modules/project/index.js、src/views/project/{Index,Edit,Detail,ProjectDetail,projectEdit}.vue
 * 对照后端：BuildProjectController / ProjectDetailController / BillOfCostsExcelController /
 *          ProjectFinanceController / ProjectContractController / ProjectInvoicePayController /
 *          ProjcetGoodsPurController / ProjectConbookController
 * T-0067：伪类型/强转清零，索引签名全部收敛为与后端真实字段严格一致的可选属性。
 */

import type { PageResult } from '@/types/api'
import type { ProjectBaseSubmitPayload } from './coreSubTypes'

/** 通用分页查询参数 */
export interface ProjectPageQuery {
  pageNo: number
  pageSize: number
}

/** 在建项目列表行（StmProjectBase/BaseProjectDto，后端 null->"" 统一按可空收付） */
export interface ProjectListRow {
  projectId?: number | string
  projectName?: string
  projectCode?: string
  projectState?: number | string
  projectCate?: number | string
  projectCateName?: string
  province?: number | string
  city?: number | string
  provinceName?: string
  cityName?: string
  contractor?: string
  bidDate?: string
  bidPrice?: number | string
  period?: string
  qualityRequireName?: string
  manager?: string
  engineer?: string
  openDate?: string
  finishDate?: string
  registrantName?: string
  regDate?: string
  orderNum?: number
  checked?: boolean
}

/** POST /project/build/page 返回结构 */
export interface ProjectPageResult {
  pageInfo: PageResult<ProjectListRow>
  sumBidPrice?: number | string | null
}

/**
 * 项目实体读取模型（后端 dto/BaseProjectDto.java:11-17 extends StmProjectBase，
 * 追加 rowNum/provinceName/cityName/registrantName/qualityRequireName/projectCateName；
 * GET /project/build/get 的 projectBase、POST /project/build/getProjectRec 与 /page 列表同源返回）
 */
export interface ProjectBaseModel {
  projectId?: number | string
  rowNum?: number | string
  entId?: number | string
  projectName?: string
  projectCode?: string
  address?: string
  bidDate?: string
  bidPrice?: number | string
  openDate?: string
  finishDate?: string
  advanceDate?: string
  period?: string
  projectState?: number | string
  projectCate?: number | string
  projectCateName?: string
  province?: number | string
  city?: number | string
  provinceName?: string
  cityName?: string
  qualityRequire?: number | string
  qualityRequireName?: string
  manager?: string
  engineer?: string
  leaderManager?: string
  changeManager?: string
  changeEngineer?: string
  changeLeaderManager?: string
  developer?: string
  signDate?: string
  projectContents?: string
  contractChange?: string
  importantClause?: string
  contractor?: string
  contractorPhone?: string
  contractSignDate?: string
  contractPrice?: number | string
  contractPeriod?: string
  manageRate?: number | string
  manageFee?: number | string
  feeAgreement?: string
  qualiManageRate?: number | string
  qualiManageFee?: number | string
  externalFee?: number | string
  paidFee?: number | string
  otherInfo?: string
  bidBond?: number | string
  performanceDeposit?: number | string
  wageDeposit?: number | string
  rightsDeposit?: number | string
  bankGuarantee?: number | string
  projectSeal?: string
  accountStatement?: string
  cyberBank?: string
  projectRemark?: string
  finalPrice?: number | string
  operation?: number | string
  signContract?: number | string
  finish?: number | string
  isProvince?: number | string
  regDate?: string
  registrantName?: string
  humanContractNum?: number | string
  humanContractChangeNum?: number | string
  humanContractRemark?: string
  machineContractNum?: number | string
  machineContractChangeNum?: number | string
  machineContractRemark?: string
  materialsContractNum?: number | string
  materialsContractChangeNum?: number | string
  materialsContractRemark?: string
  otherContractNum?: number | string
  otherContractChangeNum?: number | string
  otherContractRemark?: string
}

/** 公司派驻管理人员（StmProjectPersonnel） */
export interface ProjectPersonRow {
  seqId?: number | string
  projectId?: number | string
  personName?: string
  relaPhone?: string
  inTime?: string
  outTime?: string
  receivableSalary?: number | string
  finalSalary?: number | string
  salary?: number | string
  post?: string
  editing?: boolean
}

/** 工程变更价格情况（StmProjectPriceChange） */
export interface ProjectPriceChangeRow {
  seqId?: number | string
  projectId?: number | string
  changeTime?: string
  changeReason?: string
  changePrice?: number | string
  remark?: string
}

/** 产值情况（StmProjectOutput；realRojectfunds 为后端原样拼写 real_rojectfunds） */
export interface ProjectOutputRow {
  seqId?: number | string
  projectId?: number | string
  outputMonth?: string
  output?: number | string
  metering?: number | string
  realRojectfunds?: number | string
  changeTime?: string
}

/** 主材用料（StmProjectMaterial） */
export interface ProjectMaterialRow {
  seqId?: number | string
  projectId?: number | string
  metericalType?: number | string
  metericalTypeName?: string
  metericalName?: string
  company?: number | string
  companyName?: string
  contractNumber?: number | string
  changeNumber?: number | string
  remark?: string
}

/** 项目附件（ProjectAttach extends FileInfo） */
export interface ProjectAttachmentRow {
  fileId?: number | string
  fileName?: string
  filePath?: string
  attachType?: number | string
  attachTypeName?: string
}

/** GET /project/build/get 返回结构 */
export interface ProjectDetailData {
  projectBase: ProjectBaseModel
  projectManagePersons?: ProjectPersonRow[]
  projectPriceChanges?: ProjectPriceChangeRow[]
  outputLists?: ProjectOutputRow[]
  materialCostLists?: ProjectMaterialRow[]
  atts?: ProjectAttachmentRow[]
}

/** 项目保存/修改请求体（BuildProjectExtend） */
export interface ProjectSavePayload {
  projectBase: ProjectBaseSubmitPayload
  projectManagePersons: ProjectPersonRow[]
  projectPriceChanges: ProjectPriceChangeRow[]
  outputLists: ProjectOutputRow[]
  materialCostLists: ProjectMaterialRow[]
  atts: ProjectAttachmentRow[]
}

/** 项目基本信息表单（ProjectFormInfoDto，GET /project/detail/get/formInfo） */
export interface ProjectFormInfo {
  projectId?: number | string
  entId?: number | string
  projectName?: string
  address?: string
  bidDate?: string
  bidPrice?: number | string
  openDate?: string
  projectState?: number | string
  finishDate?: string
  developer?: string
  signContract?: number | string
  contractSignDate?: string
  period?: string
  operation?: number | string
  partnerPrincipal?: string
  projectRemark?: string
  registrant?: number | string
  regDate?: string
  province?: number | string
  city?: number | string
  provinceName?: string
  cityName?: string
  projectCate?: number | string
  projectCateName?: string
  manager?: string
  engineer?: string
  leaderManager?: string
  changeManager?: string
  changeEngineer?: string
  changeLeaderManager?: string
  contractor?: string
  contractorPhone?: string
  projectManagePersons?: ProjectPersonRow[]
}

/** 法务冻结数据 */
export interface ProjectFrozenData {
  frozenNum?: number | string
  frozenAccount?: number | string
}

/** 产值/计量/累计支付汇总（getOutputByTime 返回 Map，键为小写 realrojectfunds） */
export interface ProjectOutputStat {
  output?: number | string
  metering?: number | string
  realrojectfunds?: number | string
}

export type {
  ProjectBaseSubmitPayload,
  ProjectBillMaterialSortBy,
  ProjectBillMaterialSortOrder,
  ProjectCostExcelUploadResult
} from './coreSubTypes'

export type {
  ProjectAccountQuery,
  ProjectAccountRow,
  ProjectAllDataQuery,
  ProjectAllDataRow,
  ProjectBillMaterialQuery,
  ProjectBillMaterialRow,
  ProjectContractOtherSpeciesRow,
  ProjectContractPageResult,
  ProjectContractQuery,
  ProjectContractRow,
  ProjectContractSumRow,
  ProjectCostWorkQuery,
  ProjectCostWorkRow,
  ProjectDepositQuery,
  ProjectDepositRow,
  ProjectGoodsPurQuery,
  ProjectGoodsPurRow,
  ProjectInvoiceQuery,
  ProjectInvoiceRow,
  ProjectMaterialWindowQuery,
  ProjectMaterialWindowRow,
  ProjectProcItem,
  ProjectRecItem,
  ProjectSubItemContractQuery,
  ProjectSubItemContractRow
} from './coreDetailTypes'
