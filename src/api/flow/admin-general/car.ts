/**
 * 行政车辆类流程表单接口（用车申请 + 车辆调配申请，任务卡 T-0050）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/admin_office/UseCarApply.vue:434-457,484-530,554-589,603-649
 * - src/views/flow/form/admin_office/CarSpotting.vue:540-558,771-801,815-852,855-918
 * - src/store/modules/flow/form/admin_office/index.js:13-32
 * 后端对照：CarUseController（/busi/caruse/*）、CarSpottingController（/busi/carSpotting/*）
 * 接口契约零改动：调用路径、请求参数、字段名与旧页面逐字一致（含看似冗余的参数原样保留）。
 *
 * @backend-debt(BD-265)
 * @security-debt(SEC-265)
 */

import { http } from '@/core/http'
import type { UploadedFileItem } from '@/api/file'
import type { WfBaseMsgPayload } from '@/api/flow/form-factory'
import { getCustomDictValByKeyCodeApi, type DictValueItem } from '@/api/sys/dict'

/* ------------------------------------------------------------------ */
/* 一、用车申请（/flow/usecarapply，旧 UseCarApply.vue）                */
/* ------------------------------------------------------------------ */

/**
 * 用车申请业务实体（旧 initformInfo 的 carUse：删 applyManName/applyDate，
 * beginTime/expectBackTime/endTime 为毫秒时间戳或空串 ''）
 */
export interface UseCarEntity {
  wfInstId?: number | string | null
  wfId?: number | string | null
  wfTitle?: string
  importance?: string | number
  nextStaffId?: number | string | null
  carId?: string | number
  carNo?: string
  useType?: string | number
  useTypeName?: string
  destination?: string
  beginTime?: number | string
  expectBackTime?: number | string
  endTime?: number | string
  beginMiles?: string | number
  endMiles?: string | number
  miles?: string | number
  applyMan?: string | number
  applyManName?: string
  applyDate?: number | string
  useReason?: string
}

/** 用车申请详情响应（旧 getDetail：res.data.wfBaseMsg + res.data.carUse） */
export interface UseCarInfoResponse {
  wfBaseMsg?: WfBaseMsgPayload
  carUse?: UseCarEntity
  attachs?: UploadedFileItem[]
}

/** 用车申请保存/提交载荷（旧 initformInfo：{ carUse, wfBaseMsg }） */
export interface UseCarSaveSubmitPayload {
  carUse: UseCarEntity
  wfBaseMsg: WfBaseMsgPayload
}

/**
 * 获取用车申请详情
 * 路径：GET /busi/caruse/info，参数 { wfInstId }
 * 对照旧 UseCarApply.vue:450,486 与 store/modules/flow/form/admin_office/index.js:25-27
 */
export function getUseCarInfoApi(wfInstId: number | string): Promise<UseCarInfoResponse> {
  return http.get<UseCarInfoResponse>('/busi/caruse/info', { wfInstId })
}

/**
 * 保存用车申请
 * 路径：POST /busi/caruse/save，响应 data 为新 wfInstId
 * 对照旧 UseCarApply.vue:643 与 store/modules/flow/form/admin_office/index.js:16-18
 */
export function saveUseCarApi(payload: UseCarSaveSubmitPayload): Promise<number | string> {
  return http.post<number | string>('/busi/caruse/save', payload)
}

/**
 * 提交用车申请
 * 路径：POST /busi/caruse/submit，响应 data 为 wfInstId（CarUseController.java:65-73）
 * 对照旧 UseCarApply.vue:594 与 store/modules/flow/form/admin_office/index.js:20-22
 */
export function submitUseCarApi(payload: UseCarSaveSubmitPayload): Promise<number | string> {
  return http.post<number | string>('/busi/caruse/submit', payload)
}

/**
 * 可用车辆下拉列表（只读复用 T-0025 车辆域接口）
 * 路径：GET /busi/caruse/listCanUseCar，后端返回 List<BaseCarMsg>（carId/carNo）
 * 对照旧 UseCarApply.vue:439,87 与 CarManageController 相关实现
 */
export { listCanUseCarApi } from '@/api/car-qual'
export type { CanUseCarItem } from '@/api/car-qual'

/**
 * 用车类型字典（carUserType，custom 自定义字典）
 * 路径：GET /custom/dict/getDictValByKeyCode，参数 { keyCode: 'carUserType' }
 * 对照旧 UseCarApply.vue:437（getDictValByKeyCode('carUserType') -> /custom/dict/getDictValByKeyCode）；
 * 经 @/api/sys/dict 自定义字典函数绑定 keyCode（F-002 修复）
 */
export function getCarUserTypeDictApi(): Promise<DictValueItem[]> {
  return getCustomDictValByKeyCodeApi('carUserType')
}

/* ------------------------------------------------------------------ */
/* 二、车辆调配申请（/flow/CarSpotting，旧 CarSpotting.vue）             */
/* ------------------------------------------------------------------ */

/**
 * 车辆调配业务实体（旧 initformInfo 的 carSpottingExtend：删 applyDate，
 * 附加 wfCode='carSpotting'；handoverTime/annualInspectionTime/durationInsurance
 * 为毫秒时间戳或空串 ''）
 */
export interface CarSpottingEntity {
  nextStaffId?: number | string | null
  wfInstId?: number | string | null
  wfId?: number | string | null
  wfTitle?: string
  importance?: string | number
  isHide?: string | number
  applyManName?: string
  applyMan?: string | number
  applyDate?: number | string
  orgName?: string
  borrower?: string
  recipient?: string
  original?: string | number
  originalName?: string
  originalCompany?: string
  originalProject?: string
  originalProjectId?: string | number
  handoverTime?: number | string
  destination?: string | number
  destinationName?: string
  destinationCompany?: string
  destinationProject?: string
  destinationProjectId?: string | number
  licensePlate?: string
  annualInspectionTime?: number | string
  durationInsurance?: number | string
  violationNumber?: string | number
  remark?: string
  wfCode?: string
}

/** 车辆调配详情响应（旧 getDetail：res.data.wfBaseMsg + carSpottingExtend + attaches） */
export interface CarSpottingInfoResponse {
  wfBaseMsg?: WfBaseMsgPayload
  carSpottingExtend?: CarSpottingEntity
  attaches?: UploadedFileItem[]
}

/** 车辆调配保存/提交载荷（旧 initformInfo：{ carSpottingExtend, wfBaseMsg, attaches }） */
export interface CarSpottingSaveSubmitPayload {
  carSpottingExtend: CarSpottingEntity
  wfBaseMsg: WfBaseMsgPayload
  attaches: UploadedFileItem[]
}

/**
 * 获取车辆调配申请详情
 * 路径：GET /busi/carSpotting/info，参数 { wfInstId }
 * 对照旧 CarSpotting.vue:773
 */
export function getCarSpottingInfoApi(wfInstId: number | string): Promise<CarSpottingInfoResponse> {
  return http.get<CarSpottingInfoResponse>('/busi/carSpotting/info', { wfInstId })
}

/**
 * 保存车辆调配申请
 * 路径：POST /busi/carSpotting/save，响应 data 为新 wfInstId
 * 对照旧 CarSpotting.vue:868
 */
export function saveCarSpottingApi(
  payload: CarSpottingSaveSubmitPayload
): Promise<number | string> {
  return http.post<number | string>('/busi/carSpotting/save', payload)
}

/**
 * 提交车辆调配申请
 * 路径：POST /busi/carSpotting/submit，响应 data 为 wfInstId（CarSpottingController.java:33-36）
 * 对照旧 CarSpotting.vue:913
 */
export function submitCarSpottingApi(
  payload: CarSpottingSaveSubmitPayload
): Promise<number | string> {
  return http.post<number | string>('/busi/carSpotting/submit', payload)
}

/** 子公司下拉项（旧 getSubCompany：text/value 均取 fullName） */
export interface CarSpottingSubCompanyItem {
  orgId?: number | string
  fullName?: string
  orgName?: string
}

/**
 * 获取子公司下拉列表
 * 路径：GET /busi/carSpotting/subCompanyList
 * 对照旧 CarSpotting.vue:759
 */
export function listCarSpottingSubCompanyApi(): Promise<CarSpottingSubCompanyItem[]> {
  return http.get<CarSpottingSubCompanyItem[]>('/busi/carSpotting/subCompanyList')
}
