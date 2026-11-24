/**
 * 行政请款与后勤住宿类流程表单接口（请款单申请 + 入退宿申请，任务卡 T-0050）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/admin_office/FinancialInvitationApply.vue:645-667,689-716,823-848,850-961
 * - src/views/flow/form/admin_office/StateOutApply.vue:398-417,438-459,518-542,544-603
 * - src/store/modules/flow/form/admin_office/index.js:62-74,119-134
 * 后端对照：FinPayController（/busi/finPay/*）、StmStayApplyController（/busi/stay/*）
 * 接口契约零改动：调用路径、请求参数、字段名与旧页面逐字一致。
 *
 * @backend-debt(BD-267)
 * @security-debt(SEC-265)
 */

import { http } from '@/core/http'
import type { UploadedFileItem } from '@/api/file'
import type { WfBaseMsgPayload } from '@/api/flow/form-factory'

/* ------------------------------------------------------------------ */
/* 一、请款单申请（/flow/financialInvitationApply，旧 FinancialInvitationApply.vue） */
/* ------------------------------------------------------------------ */

/**
 * 请款单业务实体（旧 initformInfo 的 finPay：删 applyMan/applyDate；
 * 旧 :837 `formInfo.wfBaseMsg = wfBaseMsg` 使 finPay 体内内嵌一份冗余 wfBaseMsg
 * （与顶层重复），按 AGENTS.md「即使旧参数看似冗余也原样保留」逐字保留；
 * attachs 同时随 finPay 实体与顶层 attachs 提交，原样保留）
 */
export interface FinPayEntity {
  wfInstId?: number | string | null
  wfId?: number | string | null
  wfTitle?: string
  importance?: string | number
  nextStaffId?: number | string | null
  attachs?: UploadedFileItem[]
  wfBaseMsg?: WfBaseMsgPayload
  applyMan?: string | number
  applyManName?: string
  applyDate?: number | string
  projectName?: string
  projectId?: number | string
  projectCode?: string
  depositDisplay?: string | number
  transferAmount?: string | number
  orgname?: string
  outBank?: string
  outName?: string
  outAccount?: string
  jbName?: string
  zzinfo?: string
  remark?: string
  zzremark?: string
  contant?: string | string[]
  depositDesc?: string
  depositType?: string | number
  showNewAttach?: number | string | null
}

/** 请款单详情响应（旧 getDetail：res.data.wfBaseMsg + res.data.finPay + res.data.attachs） */
export interface FinPayInfoResponse {
  wfBaseMsg?: WfBaseMsgPayload
  finPay?: FinPayEntity
  attachs?: UploadedFileItem[]
}

/** 请款单保存/提交载荷（旧 initformInfo：{ finPay, attachs, wfBaseMsg }） */
export interface FinPaySaveSubmitPayload {
  finPay: FinPayEntity
  attachs: UploadedFileItem[]
  wfBaseMsg: WfBaseMsgPayload
}

/**
 * 获取请款单详情
 * 路径：GET /busi/finPay/info，参数 { wfInstId }
 * 对照旧 FinancialInvitationApply.vue:691 与 store/modules/flow/form/admin_office/index.js:132-134
 */
export function getFinPayInfoApi(wfInstId: number | string): Promise<FinPayInfoResponse> {
  return http.get<FinPayInfoResponse>('/busi/finPay/info', { wfInstId })
}

/**
 * 保存请款单
 * 路径：POST /busi/finPay/save，响应 data 为新 wfInstId
 * 对照旧 FinancialInvitationApply.vue:953 与 store/modules/flow/form/admin_office/index.js:122-124
 */
export function saveFinPayApi(payload: FinPaySaveSubmitPayload): Promise<number | string> {
  return http.post<number | string>('/busi/finPay/save', payload)
}

/**
 * 提交请款单
 * 路径：POST /busi/finPay/submit，响应 data 为 wfInstId（FinPayController.java:57-64）
 * 对照旧 FinancialInvitationApply.vue:925 与 store/modules/flow/form/admin_office/index.js:127-129
 */
export function submitFinPayApi(payload: FinPaySaveSubmitPayload): Promise<number | string> {
  return http.post<number | string>('/busi/finPay/submit', payload)
}

/* ------------------------------------------------------------------ */
/* 二、入退宿申请（/flow/stateOutApply，旧 StateOutApply.vue）           */
/* ------------------------------------------------------------------ */

/**
 * 入退宿业务实体（旧 initformInfo 的 stay：删 applyManName/applyDate，
 * 附加 wfCode='stateOutApply'）
 */
export interface StayEntity {
  nextStaffId?: number | string | null
  wfInstId?: number | string | null
  wfId?: number | string | null
  wfTitle?: string
  stayPerson?: string
  sex?: string | number
  sexName?: string
  stayNumber?: string
  inOutStay?: string | number
  inOutStayName?: string
  isContinue?: string | number
  isContinueName?: string
  remark?: string
  phone?: string
  applyMan?: string | number
  applyManName?: string
  applyDate?: number | string
  orgName?: string
  wfCode?: string
}

/** 入退宿详情响应（旧 getDetail：res.data.wfBaseMsg + res.data.stay + res.data.fileInfos） */
export interface StayInfoResponse {
  wfBaseMsg?: WfBaseMsgPayload
  stay?: StayEntity
  fileInfos?: UploadedFileItem[]
}

/** 入退宿保存/提交载荷（旧 initformInfo：{ stay, wfBaseMsg, fileInfos }） */
export interface StaySaveSubmitPayload {
  stay: StayEntity
  wfBaseMsg: WfBaseMsgPayload
  fileInfos: UploadedFileItem[]
}

/**
 * 获取入退宿申请详情
 * 路径：GET /busi/stay/info，参数 { wfInstId }
 * 对照旧 StateOutApply.vue:440 与 store/modules/flow/form/admin_office/index.js:72-74
 */
export function getStayInfoApi(wfInstId: number | string): Promise<StayInfoResponse> {
  return http.get<StayInfoResponse>('/busi/stay/info', { wfInstId })
}

/**
 * 保存入退宿申请
 * 路径：POST /busi/stay/save，响应 data 为新 wfInstId
 * 对照旧 StateOutApply.vue:596 与 store/modules/flow/form/admin_office/index.js:68-70
 */
export function saveStayApi(payload: StaySaveSubmitPayload): Promise<number | string> {
  return http.post<number | string>('/busi/stay/save', payload)
}

/**
 * 提交入退宿申请
 * 路径：POST /busi/stay/submit，响应 data 为 wfInstId（StmStayApplyController.java:29-33）
 * 对照旧 StateOutApply.vue:575 与 store/modules/flow/form/admin_office/index.js:64-66
 */
export function submitStayApi(payload: StaySaveSubmitPayload): Promise<number | string> {
  return http.post<number | string>('/busi/stay/submit', payload)
}
