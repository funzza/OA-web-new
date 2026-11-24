/**
 * 在建项目核心管理接口类型 · 提交载荷子集（任务卡 T-0032 / T-0067）
 * 为满足 D18 单文件 ≤400 行，保存/修改请求体 projectBase 的精确字段独立于此，
 * 由 coreTypes.ts 统一再导出，供 Slice C useProjectForm.ts 直接导入。
 *
 * 字段与旧前端 Edit.vue:776-1150 立项表单 form 键一一对应（字节级兼容），
 * 并逐条对照后端 BuildProjectController.save/update 入参
 * BuildProjectExtend.projectBase（BaseProjectDto extends StmProjectBase）。
 *
 * 说明：
 * - 全部属性可选（?）且为 string：既兼容旧前端展开表单的全量回填，
 *   又不破坏全仓十余个流程模块与 9 个外部单测以 `projectBase: {}` 精简字面量消费的向后兼容铁律。
 * - 含 projectStateName：旧前端保存时随表单上传（后端忽略），保持字节级兼容。
 * - 不含 operation / closeDate / partnerPrincipal：见 Slice C buildProjectSavePayload 注释，
 *   这三键在旧立项表单不存在，随立项保存提交空串会经 updateByPrimaryKeySelective 覆盖子项页数据。
 * - outputLists / materialCostLists / projectManagePersons / projectPriceChanges / atts
 *   等真实数组字段是 BuildProjectExtend 的同级字段，归属 ProjectSavePayload，不在本接口内。
 */
export interface ProjectBaseSubmitPayload {
  projectId?: string
  projectName?: string
  isProvince?: string
  province?: string
  city?: string
  provinceName?: string
  cityName?: string
  bidDate?: string
  bidPrice?: string
  period?: string
  finalPrice?: string
  qualityRequireName?: string
  qualityRequire?: string
  projectCateName?: string
  projectCate?: string
  manager?: string
  leaderManager?: string
  engineer?: string
  changeManager?: string
  changeLeaderManager?: string
  changeEngineer?: string
  openDate?: string
  finishDate?: string
  projectState?: string
  projectStateName?: string
  developer?: string
  signDate?: string
  projectContents?: string
  address?: string
  contractChange?: string
  importantClause?: string
  contractor?: string
  contractorPhone?: string
  contractSignDate?: string
  contractPrice?: string
  contractPeriod?: string
  humanContractNum?: string
  humanContractChangeNum?: string
  humanContractRemark?: string
  machineContractNum?: string
  machineContractChangeNum?: string
  machineContractRemark?: string
  materialsContractNum?: string
  materialsContractChangeNum?: string
  materialsContractRemark?: string
  otherContractNum?: string
  otherContractChangeNum?: string
  otherContractRemark?: string
  manageRate?: string
  manageFee?: string
  feeAgreement?: string
  qualiManageRate?: string
  qualiManageFee?: string
  externalFee?: string
  paidFee?: string
  otherInfo?: string
  bidBond?: string
  performanceDeposit?: string
  wageDeposit?: string
  rightsDeposit?: string
  bankGuarantee?: string
  projectSeal?: string
  accountStatement?: string
  cyberBank?: string
  projectRemark?: string
}

/**
 * 工程量材料清单允许排序字段（编译期严格枚举白名单）
 * @security-debt(SEC-400) 对应 ProjectWorkItemsMapper.xml:98-106,135-143 仅允许三列，非白名单值会拼出悬空 ORDER BY 触发 HTTP 500（LI-187②）
 */
export type ProjectBillMaterialSortBy =
  'quantityMaterial' | 'preTaxUnitPriceMaterial' | 'totalAmountMaterial'

/**
 * 工程量材料清单允许排序方向（编译期严格枚举白名单）
 * @security-debt(SEC-400) 防御 ProjectWorkItemsMapper.xml:99-105,136-142 六处 ${sortOrder} SQL 注入
 */
export type ProjectBillMaterialSortOrder = 'ASC' | 'DESC'

/** 工程量清单 Excel 上传响应（BillOfCostsExcelController.java:74-79） */
export interface ProjectCostExcelUploadResult {
  importedCount?: number
  totalRowCount?: number
  skippedRowCount?: number
}
