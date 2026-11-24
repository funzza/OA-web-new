/**
 * 项目进度登记流程接口（/busi/projectProgress，任务卡 T-0051）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/store/modules/flow/form/project_manage/index.js:139-147
 */

import { http } from '@/core/http'
import type { ProjectBidFlowPayload, ProjectBidWfInstParams, ProjectProgressDetail } from './types'

/**
 * 获取项目进度登记详情
 * 路径：GET /busi/projectProgress/info，参数 { wfInstId }
 * 对照旧前端 store/index.js:139-141
 * @backend-debt(BD-370) ProjectProgressController 全端点缺权限注解且按 wfInstId 裸读无参与人/租户隔离
 * @backend-debt(BD-380) 详情端点误用无动词限制 @RequestMapping("/info")、实体错拼 completeProducation 且附件键为 attachList
 * @backend-debt(BD-006) 详情端点未限定 GET 动词
 * @backend-debt(BD-012) 历史错拼字段 completeProducation 须原样保真
 * @security-debt(SEC-370) ALL /busi/projectProgress/info 缺失权限与参与人校验
 */
export function getProjectProgressInfoApi(
  params: ProjectBidWfInstParams
): Promise<ProjectProgressDetail> {
  return http.get<ProjectProgressDetail>('/busi/projectProgress/info', params)
}

/**
 * 保存项目进度登记
 * 路径：POST /busi/projectProgress/save
 * 对照旧前端 store/index.js:145-147；响应 data 为保存后的 wfInstId
 * @backend-debt(BD-370) doSave 信任请求体 entId 覆写会话租户
 * @backend-debt(BD-380) 实体错拼 completeProducation 且附件更新先删后插
 * @backend-debt(BD-004) 返 64 位雪花主键 wfInstId
 * @backend-debt(BD-008) 附件更新采用先删后插非幂等模式
 * @security-debt(SEC-370) POST /busi/projectProgress/save 缺失权限注解
 */
export function saveProjectProgressApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/projectProgress/save', payload)
}

/**
 * 提交项目进度登记（保存并启动流程）
 * 路径：POST /busi/projectProgress/submit
 * 对照旧前端 store/index.js:142-144；后端 ProjectProgressController.java:42-44 返回 Long wfInstId
 * @backend-debt(BD-370) doSave 信任请求体 entId 覆写会话租户
 * @backend-debt(BD-380) 实体错拼 completeProducation 且附件键异构为 attachList
 * @security-debt(SEC-370) POST /busi/projectProgress/submit 缺失权限注解
 */
export function submitProjectProgressApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/projectProgress/submit', payload)
}
