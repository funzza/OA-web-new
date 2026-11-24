/**
 * 机构列表接口（任务卡 T-0037「地基」分组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - Summary.vue:228-236（listValidOrg 自动选中首个部门）
 * - EmployeeAssessmentResult.vue:272-274（listOrg 筛选部门下拉）
 * - EmployeeSetting.vue:428-432 / progressManagement/Index.vue:176-178（listOrg）
 * - 旧页面均内联 httpCall.get，此处收口为 API 函数（契约零改动：GET、无参）。
 */

import { http } from '@/core/http'
import type { OrgSimpleItem } from './types'

/**
 * 全量机构列表。GET /sm/org/listOrg
 * @backend-debt(BD-631) SysOrgController.java:49-63 缺会话 entId 自动回退且空集返无参 Result.success() 空串 ""（BD-001/BD-007）
 */
export function listOrg(): Promise<OrgSimpleItem[]> {
  return http.get<OrgSimpleItem[]>('/sm/org/listOrg')
}

/**
 * 有效机构列表。GET /sm/org/listValidOrg
 * @backend-debt(BD-631) SysOrgController.java:69-86 缺会话 entId 兜底且空集返无参 Result.success() 空串 ""（BD-001/BD-007）
 */
export function listValidOrg(): Promise<OrgSimpleItem[]> {
  return http.get<OrgSimpleItem[]>('/sm/org/listValidOrg')
}
