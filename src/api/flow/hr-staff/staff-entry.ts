/**
 * 员工入职流程接口
 * 任务卡：docs/tasks/T-0048.md（人事招聘、入转离与合同社保类流程表单 7 卡并行批次 ③）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/human_resource/StaffEntryApply.vue:877（info）
 * - src/views/flow/form/human_resource/StaffEntryApply.vue:1231（save）
 * - src/views/flow/form/human_resource/StaffEntryApply.vue:1327（submit）
 * - src/views/flow/form/human_resource/StaffEntryApply.vue:949,958,967,979（staff/{state,station,post}/page）
 * - src/views/flow/form/human_resource/StaffEntryApply.vue:1033（esignSettingController/getEnableStatus）
 * 后端对照：StaffEntryApplyController（/busi/staffEntry）
 *
 * 员工状态 / 岗位 / 职务分页与线上签章启用状态在本仓已有契约一致的封装
 * （src/api/crm/hr-org.ts、src/api/signature/index.ts），此处按只读复用原则再导出，
 * 不修改既有 API 文件；附件用印与签章详情弹窗的联动见 staff-contract-sign.ts。
 *
 * @backend-debt(BD-335)
 * @security-debt(SEC-330)
 */

import { http } from '@/core/http'
import type { UploadedFileItem } from '@/api/file'
import type { WfBaseMsgPayload } from '@/api/flow/form-factory'

/** 合同/协议附件上的签章项（旧 StaffEntryApply.vue:1364-1367 的 sealList 元素） */
export interface StaffContractSealItem {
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

/** 合同/协议附件（旧 StaffEntryApply.vue:893-899 由 staffContractAttachList 映射而来） */
export interface StaffContractAttachItem extends UploadedFileItem {
  /** 是否设置为无需签章 */
  disableSignStatus?: boolean
  /** 拖章定位地址（LI-022 已下线，仅保留字段兼容） */
  positioned?: number | string
  sealPositionUrl?: string
  /** 该附件所需签章列表 */
  sealList?: StaffContractSealItem[]
  filePath?: string
}

/** 员工入职所需签署的合同/协议行（旧 StaffEntryApply.vue:888-900、1353-1373） */
export interface StaffContractItem {
  /** 合同/协议生效起始时间（提交时转为毫秒时间戳） */
  startDate?: number | string
  /** 合同/协议生效结束时间（提交时转为毫秒时间戳） */
  endDate?: number | string
  /** 合同/协议类别 */
  contractType?: number | string
  remark?: string
  /** 待签署合同/协议附件 */
  staffContractAttachList?: StaffContractAttachItem[]
  /** 用印文件清单：仅线上签章启用时组装 */
  fileSealList?: Array<{ fileId?: number | string; sealIdList?: Array<number | string> }>
}

/** 员工基础信息实体（旧 StaffEntryApply.vue:881 的 staffBaseExtend） */
export interface StaffBaseExtendEntity {
  staffId?: number | string
  wfInstId?: number | string | null
  wfId?: number | string | null
  wfCode?: string
  wfTitle?: string
  importance?: number | string
  isHide?: number | string
  nextStaffId?: number | string | null
  applyMan?: number | string | null
  applyManName?: string
  applyDate?: number | string
  createOrgName?: string
  staffState?: number | string
  staffStateName?: string
  orgId?: number | string
  orgName?: string
  staffName?: string
  sex?: number | string
  company?: string
  project?: string
  jobLevel?: number | string
  birthday?: number | string
  birthdayMonth?: number | string
  age?: number | string
  /** 入职日期（提交时转为毫秒时间戳） */
  officeDate?: number | string
  mobile?: string
  email?: string
  emergency?: string
  emergencyPhone?: string
  province?: string
  county?: string
  idCard?: string
  address?: string
  stationId?: number | string
  stationName?: string
  postId?: number | string
  postName?: string
  superior?: string
  superiorId?: number | string
  remark?: string
}

/** 员工入职流程扩展实体（旧 StaffEntryApply.vue:1393 固定只传 wfCode） */
export interface StaffEntryApplyExtendEntity {
  wfInstId?: number | string
  wfCode?: string
  entId?: number | string
  entryStaffId?: number | string
  entryOrgId?: number | string
  applyMan?: number | string
  applyManName?: string
  createOrgName?: string
  applyDate?: number | string
  createTime?: number | string
  finishState?: number | string
  finishTime?: number | string
}

/** 员工入职详情响应（旧 StaffEntryApply.vue:880-884） */
export interface StaffEntryDetailResponse {
  wfBaseMsg?: WfBaseMsgPayload
  staffBaseExtend?: StaffBaseExtendEntity
  staffEntryApplyExtend?: StaffEntryApplyExtendEntity
  staffContractList?: StaffContractItem[]
  /** 已生成的线上签章附件 */
  onlineSealAttachInfos?: UploadedFileItem[]
}

/** 员工入职保存/提交请求载荷（旧 StaffEntryApply.vue:1389-1393） */
export interface StaffEntrySavePayload {
  wfBaseMsg: WfBaseMsgPayload
  staffContractList: StaffContractItem[]
  staffBaseExtend: StaffBaseExtendEntity
  staffEntryApplyExtend: StaffEntryApplyExtendEntity
}

/**
 * 员工入职保存/提交响应
 * 旧前端 StaffEntryApply.vue:1233 直接取 `res.data` 作为 wfInstId（响应体即 ID 本身，非对象）
 */
export type StaffEntrySaveResult = number | string

/**
 * 获取员工入职详情
 * 路径：GET /busi/staffEntry/info
 * 对照旧前端 StaffEntryApply.vue:877
 */
export function getStaffEntryInfoApi(wfInstId: number | string): Promise<StaffEntryDetailResponse> {
  return http.get<StaffEntryDetailResponse>('/busi/staffEntry/info', { wfInstId })
}

/**
 * 保存员工入职流程
 * 路径：POST /busi/staffEntry/save
 * 对照旧前端 StaffEntryApply.vue:1231（响应体为新建流程实例 ID）
 */
export function saveStaffEntryApi(payload: StaffEntrySavePayload): Promise<StaffEntrySaveResult> {
  return http.post<StaffEntrySaveResult>('/busi/staffEntry/save', payload)
}

/**
 * 提交员工入职流程
 * 路径：POST /busi/staffEntry/submit，响应 data 为 wfInstId（StaffEntryApplyController.java:31-34）
 * 对照旧前端 StaffEntryApply.vue:1327
 */
export function submitStaffEntryApi(payload: StaffEntrySavePayload): Promise<StaffEntrySaveResult> {
  return http.post<StaffEntrySaveResult>('/busi/staffEntry/submit', payload)
}

/*
 * 员工状态 / 岗位 / 职务分页与线上签章启用状态的既有封装见 index.ts 的只读复用再导出，
 * 页面侧统一从 @/api/flow/hr-staff 引入即可（路径与参数对照旧前端 StaffEntryApply.vue:941-982、1033）。
 */
