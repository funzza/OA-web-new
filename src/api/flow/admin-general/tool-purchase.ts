/**
 * 行政物资采购类流程表单接口（办公用品领取 + 采购申请，任务卡 T-0050）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/admin_office/OfficeToolApply.vue:366-388,408-431,519-537,539-624
 * - src/views/flow/form/admin_office/PurchaseApply.vue:446-462,483-505,661-678,680-734
 * - src/store/modules/flow/form/admin_office/index.js:34-47
 * - src/views/drp/list/GoodsInfoGrid.vue:178-205（办公用品物资选择弹窗数据源）
 * 后端对照：OsUseController（/busi/osUse/*）、PurchaseController（/busi/purchase/*）、
 * DefGoodsbaseInfoController（/drp/goodsbase/info）
 * 接口契约零改动：路径、请求参数、字段名与旧页面逐字一致。
 *
 * @backend-debt(BD-266)
 * @security-debt(SEC-265)
 */

import { http } from '@/core/http'
import type { UploadedFileItem } from '@/api/file'
import type { WfBaseMsgPayload } from '@/api/flow/form-factory'

/* ------------------------------------------------------------------ */
/* 一、办公用品领取（/flow/officetoolapply，旧 OfficeToolApply.vue）      */
/* ------------------------------------------------------------------ */

/**
 * 办公用品领用明细行（旧 saveGoodsList 行）
 * neckNum 领用数量（新增行默认 0）、note 备注说明（默认 ''）、allNum 库存数量
 */
export interface OfficeToolGoodsItem {
  seqId?: number | string
  wfInstId?: number | string
  goodsId?: number | string
  goodsName?: string
  price?: number | string
  unit?: string
  allNum?: number | string
  neckNum?: number | string
  note?: string
  entrepotId?: number | string
  entrepotName?: string
  checked?: boolean
}

/**
 * 办公用品领取详情响应（旧 getDetail：res.data.wfBaseMsg + res.data.resultList
 * + res.data 平铺同名字段合并入表单）
 */
export interface OfficeToolInfoResponse {
  wfBaseMsg?: WfBaseMsgPayload
  resultList?: OfficeToolGoodsItem[]
  applyMan?: string | number
  applyManName?: string
  orgName?: string
  applyDate?: number | string
  importance?: string | number
  wfInstId?: number | string
  wfId?: number | string
  wfTitle?: string
  nextStaffId?: number | string | null
}

/**
 * 办公用品领取保存/提交载荷（旧 initformInfo：平铺表单值 + 内嵌 wfBaseMsg + lists）
 * 注意：旧 wfBaseMsg 仅含 { wfId, wfTitle, importance, nextStaffId }，不含 wfInstId，
 * 与其它表单不同，按接口契约零改动原样保留。
 */
export interface OfficeToolSaveSubmitPayload {
  wfInstId?: number | string | null
  wfId?: number | string | null
  wfTitle?: string
  importance?: string | number
  nextStaffId?: number | string | null
  applyMan?: string | number
  applyManName?: string
  orgName?: string
  wfBaseMsg: WfBaseMsgPayload
  lists: OfficeToolGoodsItem[]
}

/**
 * 获取办公用品领取详情
 * 路径：GET /busi/osUse/listOsUse，参数 { wfInstId }
 * 对照旧 OfficeToolApply.vue:410 与 store/modules/flow/form/admin_office/index.js:45-47
 */
export function getOsUseInfoApi(wfInstId: number | string): Promise<OfficeToolInfoResponse> {
  return http.get<OfficeToolInfoResponse>('/busi/osUse/listOsUse', { wfInstId })
}

/**
 * 保存办公用品领取
 * 路径：POST /busi/osUse/save，响应 data 为新 wfInstId
 * 对照旧 OfficeToolApply.vue:617 与 store/modules/flow/form/admin_office/index.js:41-43
 */
export function saveOsUseApi(payload: OfficeToolSaveSubmitPayload): Promise<number | string> {
  return http.post<number | string>('/busi/osUse/save', payload)
}

/**
 * 提交办公用品领取
 * 路径：POST /busi/osUse/submit，响应 data 为 wfInstId（OsUseController.java:57-61）
 * 对照旧 OfficeToolApply.vue:606 与 store/modules/flow/form/admin_office/index.js:36-38
 */
export function submitOsUseApi(payload: OfficeToolSaveSubmitPayload): Promise<number | string> {
  return http.post<number | string>('/busi/osUse/submit', payload)
}

/**
 * 物资选择弹窗数据源（只读复用 T-0027 进销存物资接口）
 * 路径：GET /drp/goodsbase/info
 * 对照旧 GoodsInfoGrid.vue:180 与 DefGoodsbaseInfoController
 */
export { pageGoodsSelectorApi } from '@/api/drp-material/drp'
export type { GoodsbaseItem, GoodsbasePageParams } from '@/api/drp-material/types'

/* ------------------------------------------------------------------ */
/* 二、采购申请（/flow/purchaseApply，旧 PurchaseApply.vue）             */
/* ------------------------------------------------------------------ */

/** 采购明细行（旧 osList 行：拟采购物品/单价/数量/总额） */
export interface PurchaseItem {
  seqId?: number | string
  wfInstId?: number | string
  purchaseName?: string
  price?: number | string
  num?: number | string
  account?: number | string
}

/**
 * 采购申请详情响应（旧 getDetail：res.data.wfBaseMsg + res.data.osList
 * + res.data 平铺同名字段合并入表单）
 */
export interface PurchaseInfoResponse {
  wfBaseMsg?: WfBaseMsgPayload
  osList?: PurchaseItem[]
  isProject?: string | number
  isProjectName?: string
  projectId?: number | string
  projectName?: string
  reason?: string
  totalMoney?: number | string
  attachs?: UploadedFileItem[]
  applyMan?: string | number
  applyManName?: string
  orgName?: string
  applyDate?: number | string
  importance?: string | number
  wfInstId?: number | string
  wfId?: number | string
  wfTitle?: string
  nextStaffId?: number | string | null
}

/**
 * 采购申请保存/提交载荷（旧 initformInfo：平铺表单值（含 attachs）+ 内嵌 wfBaseMsg + osList）
 * 注意：旧 wfBaseMsg 仅含 { wfId, wfTitle, nextStaffId }，按接口契约零改动原样保留。
 */
export interface PurchaseSaveSubmitPayload {
  nextStaffId?: number | string | null
  projectId?: number | string
  wfInstId?: number | string | null
  wfId?: number | string | null
  wfTitle?: string
  isProject?: string | number
  isProjectName?: string
  projectName?: string
  reason?: string
  applyMan?: string | number
  applyManName?: string
  orgName?: string
  totalMoney?: number | string
  attachs?: UploadedFileItem[]
  wfBaseMsg: WfBaseMsgPayload
  osList: PurchaseItem[]
}

/**
 * 获取采购申请详情
 * 路径：GET /busi/purchase/info，参数 { wfInstId }
 * 对照旧 PurchaseApply.vue:485
 */
export function getPurchaseInfoApi(wfInstId: number | string): Promise<PurchaseInfoResponse> {
  return http.get<PurchaseInfoResponse>('/busi/purchase/info', { wfInstId })
}

/**
 * 保存采购申请
 * 路径：POST /busi/purchase/save，响应 data 为新 wfInstId
 * 对照旧 PurchaseApply.vue:727
 */
export function savePurchaseApi(payload: PurchaseSaveSubmitPayload): Promise<number | string> {
  return http.post<number | string>('/busi/purchase/save', payload)
}

/**
 * 提交采购申请
 * 路径：POST /busi/purchase/submit，响应 data 为 wfInstId（PurchaseController.java:44-48）
 * 对照旧 PurchaseApply.vue:715
 */
export function submitPurchaseApi(payload: PurchaseSaveSubmitPayload): Promise<number | string> {
  return http.post<number | string>('/busi/purchase/submit', payload)
}
