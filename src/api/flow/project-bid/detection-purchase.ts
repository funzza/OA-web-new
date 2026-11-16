/**
 * 检测采购申请流程接口（/detection/purchase/*，任务卡 T-0051）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/detection/detectionPurchase.vue:443（getDetectionPurchase）
 * - src/views/flow/form/detection/detectionPurchase.vue:657（submit）
 * - src/views/flow/form/detection/detectionPurchase.vue:669（save）
 * 注：旧路径带前导斜杠（httpCall 内部拼接），新仓统一不带前导斜杠，其余逐字一致。
 */

import { http } from '@/core/http'
import type {
  DetectionPurchaseDetail,
  ProjectBidFlowPayload,
  ProjectBidWfInstParams
} from './types'

/**
 * 获取检测采购申请详情
 * 路径：GET /detection/purchase/getDetectionPurchase，参数 { wfInstId }
 * 对照旧前端 detectionPurchase.vue:441-443
 */
export function getDetectionPurchaseApi(
  params: ProjectBidWfInstParams
): Promise<DetectionPurchaseDetail> {
  return http.get<DetectionPurchaseDetail>('/detection/purchase/getDetectionPurchase', params)
}

/**
 * 保存检测采购申请
 * 路径：POST /detection/purchase/save
 * 对照旧前端 detectionPurchase.vue:669；响应 data 为保存后的 wfInstId
 */
export function saveDetectionPurchaseApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/detection/purchase/save', payload)
}

/**
 * 提交检测采购申请（保存并启动流程）
 * 路径：POST /detection/purchase/submit
 * 对照旧前端 detectionPurchase.vue:657
 */
export function submitDetectionPurchaseApi(payload: ProjectBidFlowPayload): Promise<unknown> {
  return http.post<unknown>('/detection/purchase/submit', payload)
}
