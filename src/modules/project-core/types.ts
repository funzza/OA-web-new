/**
 * 在建项目核心管理模块类型（任务卡 T-0032）
 * 字段与旧 src/views/project/Edit.vue:776-1150 的 form 结构一一对应（扁平化后）。
 */

import type {
  ProjectAttachmentRow,
  ProjectMaterialRow,
  ProjectOutputRow,
  ProjectPersonRow,
  ProjectPriceChangeRow
} from '@/api/project/coreTypes'

/** 项目登记表单模型 */
export interface ProjectFormModel {
  projectId: string
  projectName: string
  isProvince: string
  province: string
  city: string
  provinceName: string
  cityName: string
  bidDate: string
  bidPrice: string
  period: string
  finalPrice: string
  qualityRequireName: string
  qualityRequire: string
  projectCateName: string
  projectCate: string
  manager: string
  leaderManager: string
  engineer: string
  changeManager: string
  changeLeaderManager: string
  changeEngineer: string
  openDate: string
  finishDate: string
  projectState: string
  projectStateName: string
  developer: string
  signDate: string
  projectContents: string
  address: string
  contractChange: string
  importantClause: string
  contractor: string
  contractorPhone: string
  contractSignDate: string
  contractPrice: string
  contractPeriod: string
  humanContractNum: string
  humanContractChangeNum: string
  humanContractRemark: string
  machineContractNum: string
  machineContractChangeNum: string
  machineContractRemark: string
  materialsContractNum: string
  materialsContractChangeNum: string
  materialsContractRemark: string
  otherContractNum: string
  otherContractChangeNum: string
  otherContractRemark: string
  manageRate: string
  manageFee: string
  feeAgreement: string
  qualiManageRate: string
  qualiManageFee: string
  externalFee: string
  paidFee: string
  otherInfo: string
  bidBond: string
  performanceDeposit: string
  wageDeposit: string
  rightsDeposit: string
  bankGuarantee: string
  projectSeal: string
  accountStatement: string
  cyberBank: string
  projectRemark: string
  operation: string
  closeDate: string
  partnerPrincipal: string
  [key: string]: string
}

/** 项目列表筛选模型（旧 Index.vue paramData） */
export interface ProjectListFilterModel {
  projectName: string
  manager: string
  engineer: string
  contractor: string
  isProvince: string
  areaName: string
  bidDate: string
  projectState: string
  startTime: string
  endTime: string
  pageNo: number
  pageSize: number
}

/** 项目列表下拉字典项 */
export interface ProjectDictItem {
  keyValue: string | number
  valueName: string
  [key: string]: unknown
}

/** 省市区行政区域项 */
export interface ProjectAreaItem {
  areaId: string | number
  areaName: string
  [key: string]: unknown
}

/** 表格列配置 */
export interface ProjectTableColumn {
  key: string
  label: string
  width?: number | string
  sortable?: boolean
}

/** 详情页页签键（对齐旧 Detail.vue switchType） */
export type ProjectDetailTabKey =
  'ledger' | 'detail' | 'deposit' | 'contract' | 'invoice' | 'account'

/** 分页结果统一结构 */
export interface ProjectNormalizedPage<T> {
  list: T[]
  total: number
  pageNo: number
  pageSize: number
  pages: number
}

/** 表单额外数据（保存时由页面传入） */
export interface ProjectFormExtras {
  projectManagePersons: ProjectPersonRow[]
  projectPriceChanges: ProjectPriceChangeRow[]
  outputLists: ProjectOutputRow[]
  materialCostLists: ProjectMaterialRow[]
  atts: ProjectAttachmentRow[]
  otherProjectCate: string
  isOtherProject: boolean
}
