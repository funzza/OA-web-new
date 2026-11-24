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
 * @backend-debt(BD-370) 按 wfInstId 裸读无参与人与租户隔离
 * @backend-debt(BD-375) DetectionPurchaseController 仅给 save/submit 标了权限码却漏标详情读权限，且 Service 直接返回 Result 契约异构、查文件未判空易 NPE
 * @security-debt(SEC-370) GET /detection/purchase/getDetectionPurchase 缺失权限与参与人校验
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
 * @backend-debt(BD-370) doSave 信任请求体 entId 覆写会话租户
 * @backend-debt(BD-375) 明细与附件采用先删后插模式且内联 Gson 序列化
 * @backend-debt(BD-004) 返 64 位雪花主键 wfInstId
 * @backend-debt(BD-008) 耗材明细与附件先删后插非幂等模式
 */
export function saveDetectionPurchaseApi(payload: ProjectBidFlowPayload): Promise<number | string> {
  return http.post<number | string>('/detection/purchase/save', payload)
}

/**
 * 提交检测采购申请（保存并启动流程）
 * 路径：POST /detection/purchase/submit
 * 对照旧前端 detectionPurchase.vue:657；后端 DetectionPurchaseController.java:38-40 返回 Long wfInstId
 * @backend-debt(BD-370) doSave 信任请求体 entId 覆写会话租户
 * @backend-debt(BD-375) 耗材明细与附件先删后插
 */
export function submitDetectionPurchaseApi(
  payload: ProjectBidFlowPayload
): Promise<number | string> {
  return http.post<number | string>('/detection/purchase/submit', payload)
}
