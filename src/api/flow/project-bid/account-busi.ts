/**
 * 项目开销续户申请流程接口（/busi/accoutbusi，任务卡 T-0051）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/store/modules/flow/form/project_manage/index.js:123-135
 * 注意：旧后端路径拼写为 accoutbusi（少一个 n），接口契约零改动原样保留（任务卡 §4.2）。
 */

import { http } from '@/core/http'
import type { AccountBusiDetail, ProjectBidFlowPayload, ProjectBidWfInstParams } from './types'

/**
 * 获取项目开销续户申请详情
 * 路径：GET /busi/accoutbusi/info，参数 { wfInstId }
 * 对照旧前端 store/index.js:133-135
 * @backend-debt(BD-370) AccountBusiController 全端点缺权限注解且按 wfInstId 裸读无参与人/租户隔离
 * @backend-debt(BD-379) 路由与实体键全线错拼 accoutbusi/accoutBusi/accoutType（少 n）且附件键在 attaches/attachs 间混用
 * @backend-debt(BD-012) 必须原样保真历史错拼路径与字段名防 404 或静默丢字段
 * @security-debt(SEC-370) GET /busi/accoutbusi/info 缺失权限注解
 */
export function getAccountBusiInfoApi(params: ProjectBidWfInstParams): Promise<AccountBusiDetail> {
  return http.get<AccountBusiDetail>('/busi/accoutbusi/info', params)
}

/**
 * 保存项目开销续户申请
 * 路径：POST /busi/accoutbusi/save
 * 对照旧前端 store/index.js:123-125；响应 data 为保存后的 wfInstId
 * @backend-debt(BD-370) doSave 信任请求体 entId 覆写会话租户且注释屏蔽权限码
 * @backend-debt(BD-379) 路径与实体键错拼 accoutbusi/accoutBusi/accoutType 且附件先删后插
 * @backend-debt(BD-004) 返 64 位雪花主键 wfInstId
 * @backend-debt(BD-008) 附件更新采用先删后插非幂等模式
 * @security-debt(SEC-370) POST /busi/accoutbusi/save 注释屏蔽权限注解
 */
export function saveAccountBusiApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/accoutbusi/save', payload)
}

/**
 * 提交项目开销续户申请（保存并启动流程）
 * 路径：POST /busi/accoutbusi/submit
 * 对照旧前端 store/index.js:128-130；后端 AccountBusiController.java:56-58 返回 Long wfInstId
 * @backend-debt(BD-370) doSave 信任请求体 entId 覆写会话租户且注释屏蔽权限码
 * @backend-debt(BD-379) 路径与实体键错拼 accoutbusi/accoutBusi/accoutType
 * @security-debt(SEC-370) POST /busi/accoutbusi/submit 注释屏蔽权限注解
 */
export function submitAccountBusiApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/accoutbusi/submit', payload)
}
