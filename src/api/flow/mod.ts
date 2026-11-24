/**
 * 流程模板图与模板设计器接口
 * 对照后端：ProcessModController / FmProcessModServiceImpl
 * 对照旧前端：src/store/modules/flow/manage/base/index.js:15-28
 */

import { http } from '@/core/http'
import type { OaEmptyResult } from '@/types/api'
import type { ModFlowData, ModSavePayload } from '@/flow/diagram/types'

/**
 * 根据模板 ID 获取模板流程数据
 * 路径：GET /process/mod/infoDetail
 * @backend-debt(BD-205) 零权限注解裸读模板流程图定义
 * @security-debt(SEC-204)
 */
export function getProcModDetailApi(params: { modId: number | string }): Promise<ModFlowData> {
  return http.get<ModFlowData>('/process/mod/infoDetail', params)
}

/**
 * 根据流程应用 ID 获取模板流程数据
 * 路径：GET /process/mod/infoDetailByWfId
 * @backend-debt(BD-205)
 * @security-debt(SEC-204)
 */
export function getProcModDetailByWfIdApi(params: { wfId: number | string }): Promise<ModFlowData> {
  return http.get<ModFlowData>('/process/mod/infoDetailByWfId', params)
}

/**
 * 保存模板流程数据（为阶段 3 模板设计器预留）
 * 路径：POST /process/mod/saveDetail
 * @backend-debt(BD-205) 接收裸 Map<String, String> 透传 GoJS 双 JSON 字符串且返无参 Result.success()
 */
export function saveProcModDetailApi(data: ModSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/process/mod/saveDetail', data)
}
