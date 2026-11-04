/**
 * 流程模板图与模板设计器接口
 * 对照后端：ProcessModController / FmProcessModServiceImpl
 * 对照旧前端：src/store/modules/flow/manage/base/index.js:15-28
 */

import { http } from '@/core/http'
import type { ModFlowData, ModSavePayload } from '@/flow/diagram/types'

/**
 * 根据模板 ID 获取模板流程数据
 * 路径：GET /process/mod/infoDetail
 */
export function getProcModDetailApi(params: { modId: number | string }): Promise<ModFlowData> {
  return http.get<ModFlowData>('/process/mod/infoDetail', params)
}

/**
 * 根据流程应用 ID 获取模板流程数据
 * 路径：GET /process/mod/infoDetailByWfId
 */
export function getProcModDetailByWfIdApi(params: { wfId: number | string }): Promise<ModFlowData> {
  return http.get<ModFlowData>('/process/mod/infoDetailByWfId', params)
}

/**
 * 保存模板流程数据（为阶段 3 模板设计器预留）
 * 路径：POST /process/mod/saveDetail
 */
export function saveProcModDetailApi(data: ModSavePayload): Promise<unknown> {
  return http.post<unknown>('/process/mod/saveDetail', data)
}
