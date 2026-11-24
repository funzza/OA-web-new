/**
 * 证照类流程接口（任务卡 T-0049）
 * 覆盖：证照使用申请、证照归还申请、证照转出/借调/注销申请
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/store/modules/flow/form/admin_office/index.js:90-102（/busi/licenceuse 三件套）
 * - LicenceBackApply.vue:445,518,581,635（/busi/licenceBack、listLendLicences）
 * - LicenceTransferApply.vue:863,875,887（/busi/licenceTransfer 三件套）
 * 门禁合规：本文件位于 src/api/，是唯一允许引入 @/core/http 的目录之一（D18）
 *
 * @backend-debt(BD-282)
 * @security-debt(SEC-281)
 */

import { http } from '@/core/http'
import type {
  LicenceBackDetail,
  LicenceBackSavePayload,
  LicenceTransferDetail,
  LicenceTransferSavePayload,
  LicenceUseDetail,
  LicenceUseSavePayload
} from './types'

/* ------------------------------------------------------------------ */
/* 一、证照使用申请（/busi/licenceuse/*）                               */
/* ------------------------------------------------------------------ */

/**
 * 获取证照使用申请详情
 * 路径：GET /busi/licenceuse/info，参数 { wfInstId }
 * 对照旧前端 UseLicenceApply.vue:603（getLicenceUseForId）
 */
export function getLicenceUseInfoApi(wfInstId: number | string): Promise<LicenceUseDetail> {
  return http.get<LicenceUseDetail>('/busi/licenceuse/info', { wfInstId })
}

/**
 * 保存证照使用申请
 * 路径：POST /busi/licenceuse/save，响应 data 为 wfInstId（LicenceUseController.java:77-81）
 * 对照旧前端 UseLicenceApply.vue:813（saveLicenceUse）
 */
export function saveLicenceUseApi(payload: LicenceUseSavePayload): Promise<number | string> {
  return http.post<number | string>('/busi/licenceuse/save', payload)
}

/**
 * 提交证照使用申请
 * 路径：POST /busi/licenceuse/submit，响应 data 为 wfInstId（LicenceUseController.java:89-95）
 * 对照旧前端 UseLicenceApply.vue:801（submitLicenceUse）
 */
export function submitLicenceUseApi(payload: LicenceUseSavePayload): Promise<number | string> {
  return http.post<number | string>('/busi/licenceuse/submit', payload)
}

/* ------------------------------------------------------------------ */
/* 二、证照归还申请（/busi/licenceBack/*）                              */
/* ------------------------------------------------------------------ */

/**
 * 获取证照归还申请详情
 * 路径：GET /busi/licenceBack/info，参数 { wfInstId }
 * 对照旧前端 LicenceBackApply.vue:445
 */
export function getLicenceBackInfoApi(wfInstId: number | string): Promise<LicenceBackDetail> {
  return http.get<LicenceBackDetail>('/busi/licenceBack/info', { wfInstId })
}

/**
 * 保存证照归还申请
 * 路径：POST /busi/licenceBack/save，响应 data 为 wfInstId（LicenceBackController.java:49-53）
 * 对照旧前端 LicenceBackApply.vue:635
 */
export function saveLicenceBackApi(payload: LicenceBackSavePayload): Promise<number | string> {
  return http.post<number | string>('/busi/licenceBack/save', payload)
}

/**
 * 提交证照归还申请
 * 路径：POST /busi/licenceBack/submit，响应 data 为 wfInstId（LicenceBackController.java:61-77）
 * 对照旧前端 LicenceBackApply.vue:581
 */
export function submitLicenceBackApi(payload: LicenceBackSavePayload): Promise<number | string> {
  return http.post<number | string>('/busi/licenceBack/submit', payload)
}

/* ------------------------------------------------------------------ */
/* 三、证照转出、借调、注销申请（/busi/licenceTransfer/*）               */
/* ------------------------------------------------------------------ */

/**
 * 获取证照转出借调注销申请详情
 * 路径：GET /busi/licenceTransfer/info，参数 { wfInstId }
 * 对照旧前端 LicenceTransferApply.vue:887
 */
export function getLicenceTransferInfoApi(
  wfInstId: number | string
): Promise<LicenceTransferDetail> {
  return http.get<LicenceTransferDetail>('/busi/licenceTransfer/info', { wfInstId })
}

/**
 * 保存证照转出借调注销申请
 * 路径：POST /busi/licenceTransfer/save，响应 data 为 wfInstId（LicenceTransferController.java:21-24）
 * 对照旧前端 LicenceTransferApply.vue:875
 */
export function saveLicenceTransferApi(
  payload: LicenceTransferSavePayload
): Promise<number | string> {
  return http.post<number | string>('/busi/licenceTransfer/save', payload)
}

/**
 * 提交证照转出借调注销申请
 * 路径：POST /busi/licenceTransfer/submit，响应 data 为 wfInstId（LicenceTransferController.java:26-29）
 * 对照旧前端 LicenceTransferApply.vue:863
 */
export function submitLicenceTransferApi(
  payload: LicenceTransferSavePayload
): Promise<number | string> {
  return http.post<number | string>('/busi/licenceTransfer/submit', payload)
}
