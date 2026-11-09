/**
 * 人事档案域接口统一出口（T-0022：/crm/* 人事档案、组织职务与员工合同管理）
 *
 * 依据 D18 机器门禁与 AGENTS.md「接口契约零改动」：本域全部 HTTP 调用收口于 src/api/crm/ 下，
 * 页面/组件只允许从本文件（@/api/crm/hr）引入接口函数与 TS 类型，严禁直调 axios 或 @/core/http。
 *
 * 因单文件无法容纳 D18 `max-lines`（400 行）门禁，按业务域拆分为 5 个文件并在本文件统一再导出：
 * - hr-staff.ts    员工档案（/staff/base、/staff/contract/get|saveStaffFile、/staff/pre、/staff/project、/staff/edu）
 * - hr-org.ts      员工状态/职务类型/职务/岗位（/staff/state、/staff/post、/staff/station）
 * - hr-training.ts 培训安排/培训记录（/staff/train、/staff/trainrecord）
 * - hr-contract.ts 合同模板/合同种类/员工合同（/staff/finance、/staff/contract）
 * - hr-roster.ts   花名册（/roster）
 *
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 与后端 staff 模块 Controller；
 * 路径、HTTP 方法、参数字段名、请求体形态（含后端原有拼写与裸 id 数组/裸 Long body）均与旧页面严格一致。
 */

export * from './hr-staff'
export * from './hr-org'
export * from './hr-training'
export * from './hr-contract'
export * from './hr-roster'
