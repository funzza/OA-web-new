/**
 * 自营项目月底资金使用计划申请流程接口（/busi/finmonth，任务卡 T-0051）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/store/modules/flow/form/project_manage/index.js:61-71
 *   （getfinmonth 为旧后端既有大小写拼写，接口契约零改动原样保留）
 */

import { http } from '@/core/http'
import type { FinMonthPlanDetail, ProjectBidFlowPayload, ProjectBidWfInstParams } from './types'

/**
 * 获取自营项目月底资金使用计划详情
 * 路径：GET /busi/finmonth/getfinmonth，参数 { wfInstId }
 * 对照旧前端 store/index.js:65-67
 * @backend-debt(BD-370) StmFinMonthPlanController 全端点缺权限注解且按 wfInstId 裸读无参与人隔离
 * @backend-debt(BD-377) 路径全小写 /getfinmonth、方法名复制错命名为 getGuar 且查文件未判空易 NPE
 * @backend-debt(BD-012) 路径全小写拼写原样保真
 * @security-debt(SEC-370) GET /busi/finmonth/getfinmonth 缺失权限与参与人校验
 */
export function getFinMonthApi(params: ProjectBidWfInstParams): Promise<FinMonthPlanDetail> {
  return http.get<FinMonthPlanDetail>('/busi/finmonth/getfinmonth', params)
}

/**
 * 保存自营项目月底资金使用计划
 * 路径：POST /busi/finmonth/save
 * 对照旧前端 store/index.js:61-63；响应 data 为保存后的 wfInstId
 * @backend-debt(BD-370) doSave 信任请求体 entId 覆写会话租户且注释屏蔽权限码
 * @backend-debt(BD-377) 扁平 DTO 且内联 Gson 序列化
 * @backend-debt(BD-004) 返 64 位雪花主键 wfInstId
 * @security-debt(SEC-370) POST /busi/finmonth/save 注释屏蔽权限注解
 */
export function saveFinMonthApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/finmonth/save', payload)
}

/**
 * 提交自营项目月底资金使用计划（保存并启动流程）
 * 路径：POST /busi/finmonth/submit
 * 对照旧前端 store/index.js:69-71；后端 StmFinMonthPlanController.java:56-63 返回 Long wfInstId
 * @backend-debt(BD-370) doSave 信任请求体 entId 覆写会话租户且注释屏蔽权限码
 * @backend-debt(BD-377) submit 校验文案复制错乱（:58 校验 deductMoney 报错"请填写转入账号"，:59 漏右括号）
 * @security-debt(SEC-370) POST /busi/finmonth/submit 注释屏蔽权限注解
 */
export function submitFinMonthApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/busi/finmonth/submit', payload)
}
