/**
 * 绩效 V2 考核设置域接口聚合导出（T-0038）
 *
 * 承接旧 `src/api/performanceV2/` 下 7 个设置页实际消费的接口模块
 * （基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - scheme.ts（周期发现 + 个人/部门方案 15 函数，对照旧 schemeApi.js）
 * - schemeMembership.ts（方案成员投影与划转，对照旧 schemeMembershipApi.js）
 * - departmentConfig.ts（部门配置 3 函数，对照旧 departmentConfigApi.js）
 * - employeeConfig.ts（员工配置 4 函数，对照旧 employeeConfigApi.js）
 * - preflight.ts（完整性检查 2 函数，对照旧 preflightApi.js）
 * - publicationGroup.ts（发布组 7 函数，对照旧 publicationGroupApi.js）
 * - directory.ts（通讯录只读 3 函数，对照旧 directoryApi.js）
 * - templates.ts（模板管理 9 函数：列表 T-0038 交付，其余 8 个 T-0041；
 *   对照旧 templateApi.js）
 * - templatePreset.ts（预设 + 复用来源 7 函数，对照旧 templatePresetApi.js；
 *   T-0041）
 * - mutualRelation.ts（互评关系 2 函数，对照旧 mutualRelationApi.js；
 *   Departments.vue 实际消费，任务卡 §4.2「7 页实际用到的全部」）
 * - idempotencyKey.ts（幂等键生成，对照旧 idempotencyKey.js）
 *
 * 所有函数仅经 @/core/http 统一通道发起请求（D18 门禁），契约零改动：
 * 路径/参数/字段名/幂等键/乐观锁版本号语义与旧版逐项一致。
 */

export * from './types'
export { generateIdempotencyKey } from './idempotencyKey'
export {
  discoverPeriods,
  listPersonalSchemes,
  getPersonalScheme,
  createPersonalScheme,
  updatePersonalScheme,
  enablePersonalScheme,
  disablePersonalScheme,
  deletePersonalScheme,
  listDepartmentSchemes,
  getDepartmentScheme,
  createDepartmentScheme,
  updateDepartmentScheme,
  enableDepartmentScheme,
  disableDepartmentScheme,
  deleteDepartmentScheme
} from './scheme'
export { listPersonalSchemeMembers, transferPersonalSchemeMembers } from './schemeMembership'
export {
  getDepartmentConfig,
  saveDepartmentParticipation,
  saveDepartmentEvaluators
} from './departmentConfig'
export {
  listEmployeeConfigs,
  getEmployeeConfig,
  saveEmployeeConfig,
  batchEmployeeConfigs
} from './employeeConfig'
export { getCycleDetail, runPreflight } from './preflight'
export {
  listPublicationGroups,
  listMemberCandidates,
  listPublisherCandidates,
  createPublicationGroup,
  updatePublicationGroup,
  previewPublicationGroupRecovery,
  executePublicationGroupRecovery
} from './publicationGroup'
export { getOrganizationTree, getOrganizationDetail, listStaffCandidates } from './directory'
export {
  listTemplates,
  getTemplate,
  createTemplate,
  updateTemplate,
  enableTemplate,
  disableTemplate,
  deleteTemplate,
  previewTemplatePush,
  pushTemplate
} from './templates'
export {
  listTemplatePresets,
  getTemplatePreset,
  createTemplatePreset,
  updateTemplatePreset,
  disableTemplatePreset,
  listTemplateReuseSources,
  getTemplateReuseSource
} from './templatePreset'
export { getMutualRelations, saveMutualRelations } from './mutualRelation'
