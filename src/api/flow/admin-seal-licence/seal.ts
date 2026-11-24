/**
 * 印章类流程接口（任务卡 T-0049）
 * 覆盖：公章使用申请、项目章使用申请、合同用章申报审批备案
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/store/modules/flow/form/admin_office/index.js:49-61,105-118
 *   （/busi/sealuse 与 /busi/pccrecord 三件套）
 * - UseCachetApply.vue:476,654,685、ProjectSealUse.vue:457,620,651
 * - ContractCachetApply.vue:495,650,674
 * 门禁合规：本文件位于 src/api/，是唯一允许引入 @/core/http 的目录之一（D18）
 *
 * @backend-debt(BD-280)
 * @backend-debt(BD-281)
 * @security-debt(SEC-280)
 * @security-debt(SEC-281)
 */

import { http } from '@/core/http'
import type {
  PccRecordDetail,
  PccRecordSavePayload,
  SealUseDetail,
  SealUseSavePayload
} from './types'

/* ------------------------------------------------------------------ */
/* 一、公章使用 / 项目章使用申请（/busi/sealuse/*）                     */
/* ------------------------------------------------------------------ */

/**
 * 获取公章使用申请详情
 * 路径：GET /busi/sealuse/info，参数 { wfInstId }
 * 对照旧前端 UseCachetApply.vue:476、ProjectSealUse.vue:457（getSealUseForId）
 */
export function getSealUseInfoApi(wfInstId: number | string): Promise<SealUseDetail> {
  return http.get<SealUseDetail>('/busi/sealuse/info', { wfInstId })
}

/**
 * 保存公章使用申请
 * 路径：POST /busi/sealuse/save，响应 data 为 wfInstId（SealUseController.java:42-46）
 * 对照旧前端 UseCachetApply.vue:685、ProjectSealUse.vue:651（saveSealUse）
 */
export function saveSealUseApi(payload: SealUseSavePayload): Promise<number | string> {
  return http.post<number | string>('/busi/sealuse/save', payload)
}

/**
 * 提交公章使用申请
 * 路径：POST /busi/sealuse/submit，响应 data 为 wfInstId（SealUseController.java:53-61）
 * 对照旧前端 UseCachetApply.vue:654、ProjectSealUse.vue:620（submitSealUse）
 */
export function submitSealUseApi(payload: SealUseSavePayload): Promise<number | string> {
  return http.post<number | string>('/busi/sealuse/submit', payload)
}

/* ------------------------------------------------------------------ */
/* 二、合同用章申报审批备案（/busi/pccrecord/*）                        */
/* ------------------------------------------------------------------ */

/**
 * 获取合同用章申报审批备案详情
 * 路径：GET /busi/pccrecord/info，参数 { wfInstId }
 * 对照旧前端 ContractCachetApply.vue:495（getPccrecordForId）
 */
export function getPccrecordInfoApi(wfInstId: number | string): Promise<PccRecordDetail> {
  return http.get<PccRecordDetail>('/busi/pccrecord/info', { wfInstId })
}

/**
 * 保存合同用章申报审批备案
 * 路径：POST /busi/pccrecord/save，响应 data 为 wfInstId（PccRecordController.java:66-71）
 * 对照旧前端 ContractCachetApply.vue:674（savePccrecord）
 */
export function savePccrecordApi(payload: PccRecordSavePayload): Promise<number | string> {
  return http.post<number | string>('/busi/pccrecord/save', payload)
}

/**
 * 提交合同用章申报审批备案
 * 路径：POST /busi/pccrecord/submit，响应 data 为 wfInstId（PccRecordController.java:79-86）
 * 对照旧前端 ContractCachetApply.vue:650（submitPccrecord）
 */
export function submitPccrecordApi(payload: PccRecordSavePayload): Promise<number | string> {
  return http.post<number | string>('/busi/pccrecord/submit', payload)
}
