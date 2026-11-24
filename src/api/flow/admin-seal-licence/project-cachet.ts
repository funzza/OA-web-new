/**
 * 南昌县分公司合同用章申报审批备案接口（任务卡 T-0049）
 * 路径家族：/sellmanage/projectcachet/*
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - sell_manage/ProjectContractCachetApply.vue:616,757,769
 * 门禁合规：本文件位于 src/api/，是唯一允许引入 @/core/http 的目录之一（D18）
 *
 * @backend-debt(BD-284)
 * @security-debt(SEC-281)
 */

import { http } from '@/core/http'
import type { ProjectCachetDetail, ProjectCachetSavePayload } from './types'

/**
 * 获取南昌县分公司合同用章申报审批备案详情
 * 路径：GET /sellmanage/projectcachet/info，参数 { wfInstId }
 * 对照旧前端 ProjectContractCachetApply.vue:616
 */
export function getProjectCachetInfoApi(wfInstId: number | string): Promise<ProjectCachetDetail> {
  return http.get<ProjectCachetDetail>('/sellmanage/projectcachet/info', { wfInstId })
}

/**
 * 保存南昌县分公司合同用章申报审批备案
 * 路径：POST /sellmanage/projectcachet/save，响应 data 为 wfInstId（StmProjectCachetController.java:41-45）
 * 对照旧前端 ProjectContractCachetApply.vue:769
 */
export function saveProjectCachetApi(payload: ProjectCachetSavePayload): Promise<number | string> {
  return http.post<number | string>('/sellmanage/projectcachet/save', payload)
}

/**
 * 提交南昌县分公司合同用章申报审批备案
 * 路径：POST /sellmanage/projectcachet/submit，响应 data 为 wfInstId（StmProjectCachetController.java:53-57）
 * 对照旧前端 ProjectContractCachetApply.vue:757
 */
export function submitProjectCachetApi(
  payload: ProjectCachetSavePayload
): Promise<number | string> {
  return http.post<number | string>('/sellmanage/projectcachet/submit', payload)
}
