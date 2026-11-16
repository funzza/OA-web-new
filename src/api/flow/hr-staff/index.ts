/**
 * 人事招聘、入转离与合同社保类流程表单接口聚合导出
 * 任务卡：docs/tasks/T-0048.md §2.2（主 Agent 统筹建立接口层后交由 4 个分片 Subagent 并行开发）
 *
 * 覆盖 7 条流程表单路由的接口契约：
 * - /flow/jobapply                求职申请（job-apply.ts）
 * - /flow/RecruitApply            招聘申请（recruit-apply.ts）
 * - /flow/StaffEntryApply         员工入职流程（staff-entry.ts）
 * - /flow/StaffContractSignApply  员工合同签署（staff-contract-sign.ts）
 * - /flow/RegularWorkerApply      员工转正申请（regular-worker.ts）
 * - /flow/resignApply             离职申请（resign-apply.ts）
 * - /flow/SocialSecurityTransfer  社保增、减员申请（social-security-transfer.ts）
 *
 * 硬性约束（AGENTS.md §6 / D18）：
 * - 本目录是 `@/core/http` 的唯一合法使用层之一，业务页面只允许从这里引入接口函数与类型；
 * - 接口路径、请求参数、字段名与旧前端严格一致（接口契约零改动），看似冗余的参数原样保留；
 * - 只读复用 src/api/signature、src/api/crm/hr-org、src/api/sys/dict、src/api/project/core
 *   的既有封装并以再导出形式提供，严禁修改上述既有 API 文件与 src/api/index.ts。
 */

export * from './job-apply'
export * from './recruit-apply'
export * from './staff-entry'
export * from './staff-contract-sign'
export * from './regular-worker'
export * from './resign-apply'
export * from './social-security-transfer'

/* ------------------------------------------------------------------ */
/* 只读复用再导出：本卡 7 个表单复用到的既有接口                          */
/* 统一在此再导出一次，避免各业务文件重复导出同名符号；                    */
/* 所有被复用文件均为只读，严禁修改。                                     */
/* ------------------------------------------------------------------ */

// 员工状态 / 岗位 / 职务分页：GET /staff/state/page、/staff/station/page、/staff/post/page
// 对照旧前端 StaffEntryApply.vue:941-982
export {
  pageStaffStateApi,
  pageStationApi,
  pagePostApi,
  type StaffStateItem,
  type StaffStateQueryParams,
  type StationItem,
  type StationQueryParams,
  type PostItem,
  type PostQueryParams
} from '@/api/crm/hr-org'

// 线上签章启用状态：GET /esignSettingController/getEnableStatus
// 对照旧前端 StaffEntryApply.vue:1033、StaffContractSignApply.vue:735
export { getEsignEnableStatusApi } from '@/api/signature'

// 缴费公司自定义字典：GET /custom/dict/getDictValByKeyCode?keyCode=payCompany
// 对照旧前端 SocialSecurityTransfer.vue:511
export { getCustomDictValByKeyCodeApi, type DictValueItem } from '@/api/sys/dict'

// 项目基本信息：GET /project/detail/get/formInfo
// 对照旧前端 JobApply.vue:691、RecruitApply.vue:984、RegularWorkerApply.vue:845、ResignApply.vue:1121
export { getProjectFormInfoApi as getProjectFormInfoForHrStaffApi } from '@/api/project/core'
