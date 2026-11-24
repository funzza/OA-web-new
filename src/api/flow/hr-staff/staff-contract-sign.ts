/**
 * 员工合同签署流程接口
 * 任务卡：docs/tasks/T-0048.md（人事招聘、入转离与合同社保类流程表单 7 卡并行批次 ③）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/human_resource/StaffContractSignApply.vue:568（info）
 * - src/views/flow/form/human_resource/StaffContractSignApply.vue:679（save）
 * - src/views/flow/form/human_resource/StaffContractSignApply.vue:713（submit）
 * - src/views/flow/form/human_resource/StaffContractSignApply.vue:725（esignFlow/signFlowDetailByFileId）
 * - src/views/flow/form/human_resource/StaffContractSignApply.vue:982（esignFlow/signFlowDetailByWfInstId）
 * - src/views/flow/form/human_resource/StaffContractSignApply.vue:735（esignSettingController/getEnableStatus）
 * 后端对照：StaffContractSignApplyController（/busi/staffContractSignApply）、
 *           EsignFlowController（/esignFlow）
 *
 * 说明：`esignFlow/signFlowDetailByFileId` 与 `esignFlow/signFlowDetailByWfInstId`
 * 在本仓 src/api/signature/index.ts 中尚无封装（该文件只覆盖签章管理台 6 条路由），
 * 故按本卡允许路径在此新增，路径与参数严格对齐旧前端；签章详情结构复用既有
 * `SignFlowDetail` 契约，零字段改动。
 *
 * @backend-debt(BD-336)
 * @security-debt(SEC-330)
 */

import { http } from '@/core/http'
import type { UploadedFileItem } from '@/api/file'
import type { WfBaseMsgPayload } from '@/api/flow/form-factory'
import type { SignFlowDetail } from '@/api/signature'

/** 合同/协议附件上的签章项（旧 StaffContractSignApply.vue:588 的 sealList 元素） */
export interface StaffContractSignSealItem {
  seqId?: number | string
  sealName?: string
  sealCode?: string
  sealType?: number | string
  relevanceEntity?: number | string
  relevanceEntityName?: string
  createManName?: string
  remark?: string
  state?: number | string
}

/** 合同/协议附件（旧 StaffContractSignApply.vue:583-589 由 staffContractAttachList 映射而来） */
export interface StaffContractSignAttachItem extends UploadedFileItem {
  /** 是否设置为无需签章 */
  disableSignStatus?: boolean
  /** 拖章定位标记（LI-022 已下线，仅保留字段兼容） */
  positioned?: number | string
  sealPositionUrl?: string
  /** 该附件所需签章列表 */
  sealList?: StaffContractSignSealItem[]
  filePath?: string
}

/** 员工合同签署的合同/协议行（旧 StaffContractSignApply.vue:578-590、624-649） */
export interface StaffContractSignItem {
  /** 合同/协议生效起始时间（提交时转为毫秒时间戳） */
  startDate?: number | string
  /** 合同/协议生效结束时间（提交时转为毫秒时间戳） */
  endDate?: number | string
  /** 合同/协议类别：1 劳动合同 / 2 劳务用工合同 / ... / 10 其他合同 */
  contractType?: number | string
  remark?: string
  /** 待签署合同/协议附件 */
  staffContractAttachList?: StaffContractSignAttachItem[]
  /** 用印文件清单：仅线上签章启用时组装 */
  fileSealList?: Array<{ fileId?: number | string; sealIdList?: Array<number | string> }>
}

/** 员工合同签署业务实体（旧前端键名为 staffContractSignApply） */
export interface StaffContractSignEntity {
  wfInstId?: number | string | null
  wfId?: number | string | null
  wfTitle?: string
  importance?: number | string
  isHide?: number | string
  nextStaffId?: number | string | null
  applyMan?: number | string | null
  applyManName?: string
  applyDate?: number | string
  createOrgName?: string
  /** 待签署员工 */
  signByStaffId?: number | string
  signByStaffName?: string
  orgName?: string
  stationName?: string
  remark?: string
  signatory?: string
  signatoryPrincipal?: string
  signatoryPhone?: string
  entId?: number | string
  createTime?: number | string
  finishState?: number | string
  finishTime?: number | string
  /** 流程编码，提交时固定为 staffContractSignApply */
  wfCode?: string
}

/** 员工合同签署详情响应（旧 StaffContractSignApply.vue:571-576） */
export interface StaffContractSignDetailResponse {
  wfBaseMsg?: WfBaseMsgPayload
  staffContractSignApply?: StaffContractSignEntity
  staffContractDtoList?: StaffContractSignItem[]
  /** 已生成的线上签章附件 */
  onlineSealAttachInfos?: UploadedFileItem[]
}

/** 员工合同签署保存/提交请求载荷（旧 StaffContractSignApply.vue:660-664） */
export interface StaffContractSignSavePayload {
  wfBaseMsg: WfBaseMsgPayload
  staffContractDtoList: StaffContractSignItem[]
  staffContractSignApply: StaffContractSignEntity
}

/**
 * 员工合同签署保存/提交响应
 * 旧前端 StaffContractSignApply.vue:681 直接取 `res.data` 作为 wfInstId（响应体即 ID 本身，非对象）
 */
export type StaffContractSignSaveResult = number | string

/**
 * 获取员工合同签署详情
 * 路径：GET /busi/staffContractSignApply/info
 * 对照旧前端 StaffContractSignApply.vue:568
 */
export function getStaffContractSignInfoApi(
  wfInstId: number | string
): Promise<StaffContractSignDetailResponse> {
  return http.get<StaffContractSignDetailResponse>('/busi/staffContractSignApply/info', {
    wfInstId
  })
}

/**
 * 保存员工合同签署流程
 * 路径：POST /busi/staffContractSignApply/save
 * 对照旧前端 StaffContractSignApply.vue:679（响应体为新建流程实例 ID）
 */
export function saveStaffContractSignApi(
  payload: StaffContractSignSavePayload
): Promise<StaffContractSignSaveResult> {
  return http.post<StaffContractSignSaveResult>('/busi/staffContractSignApply/save', payload)
}

/**
 * 提交员工合同签署流程
 * 路径：POST /busi/staffContractSignApply/submit，响应 data 为 wfInstId（StaffContractSignApplyController.java:26-29）
 * 对照旧前端 StaffContractSignApply.vue:713
 */
export function submitStaffContractSignApi(
  payload: StaffContractSignSavePayload
): Promise<StaffContractSignSaveResult> {
  return http.post<StaffContractSignSaveResult>('/busi/staffContractSignApply/submit', payload)
}

/**
 * 按附件 fileId 查询签章流程详情（合同附件行内的「查看签章详情」入口）
 * 路径：GET /esignFlow/signFlowDetailByFileId
 * 对照旧前端 StaffContractSignApply.vue:720-730
 */
export function getSignFlowDetailByFileIdApi(fileId: number | string): Promise<SignFlowDetail> {
  return http.get<SignFlowDetail>('/esignFlow/signFlowDetailByFileId', { fileId })
}

/**
 * 按流程实例 wfInstId 查询签章流程详情（表单级「查看签章详情」入口）
 * 路径：GET /esignFlow/signFlowDetailByWfInstId
 * 对照旧前端 StaffContractSignApply.vue:975-988
 */
export function getSignFlowDetailByWfInstIdApi(wfInstId: number | string): Promise<SignFlowDetail> {
  return http.get<SignFlowDetail>('/esignFlow/signFlowDetailByWfInstId', { wfInstId })
}

/*
 * 线上签章启用状态的既有封装见 index.ts 的只读复用再导出，
 * 页面侧统一从 @/api/flow/hr-staff 引入即可（路径对照旧前端 StaffContractSignApply.vue:734-738）。
 */
