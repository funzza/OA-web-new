/**
 * 社保增、减员申请流程接口
 * 任务卡：docs/tasks/T-0048.md（人事招聘、入转离与合同社保类流程表单 7 卡并行批次 ③）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/human_resource/SocialSecurityTransfer.vue:859（info）
 * - src/views/flow/form/human_resource/SocialSecurityTransfer.vue:843（save）
 * - src/views/flow/form/human_resource/SocialSecurityTransfer.vue:753（submit）
 * - src/views/flow/form/human_resource/SocialSecurityTransfer.vue:511（payCompany 自定义字典）
 * 后端对照：SocialSecurityTransferController（/busi/socialSecurityTransfer）
 *
 * @backend-debt(BD-334)
 * @security-debt(SEC-330)
 */

import { http } from '@/core/http'
import type { UploadedFileItem } from '@/api/file'
import type { WfBaseMsgPayload } from '@/api/flow/form-factory'

/** 社保六险一金开关键名（旧 SocialSecurityTransfer.vue:415-422 的 insurances value） */
export type SocialSecurityInsuranceKey =
  | 'pensionInsurance'
  | 'employmentInjuryInsurance'
  | 'unemploymentInsurance'
  | 'medicalInsurance'
  | 'maternityInsurance'
  | 'housingProvidentFund'

/** 社保增减员业务实体 */
export interface SocialSecurityTransferEntity {
  wfInstId?: number | string
  wfId?: number | string
  wfTitle?: string
  importance?: number | string
  nextStaffId?: number | string | null
  /** 姓名 */
  staffName?: string
  /** 部门 */
  departmentName?: string
  /** 基数 */
  base?: number | string
  /** 单位部分 */
  enterprise?: number | string
  /** 个人部分 */
  personal?: number | string
  /** 总计 */
  amount?: number | string
  /** 开始时间 */
  startDate?: string
  /** 结束时间 */
  endDate?: string
  /** 备注 */
  remark?: string
  /** 办理类型 */
  type?: string
  /** 办理类型名称（只读展示用） */
  typeName?: string
  /** 养老保险：1 办理 / 0 不办理 */
  pensionInsurance?: number
  /** 工伤保险：1 办理 / 0 不办理 */
  employmentInjuryInsurance?: number
  /** 失业保险：1 办理 / 0 不办理 */
  unemploymentInsurance?: number
  /** 医疗保险：1 办理 / 0 不办理 */
  medicalInsurance?: number
  /** 生育保险：1 办理 / 0 不办理 */
  maternityInsurance?: number
  /** 公积金：1 办理 / 0 不办理 */
  housingProvidentFund?: number
  /** 关联公司（缴费公司，取值来自自定义字典 keyValue，可能为数字） */
  relatedCompany?: string | number
  /** 旧前端保留的白名键（值恒为 undefined） */
  typeOfInsurance?: string
  applyMan?: number | string
  applyManName?: string
  applyDate?: number | string
  orgName?: string
  entId?: number | string
  finishState?: number | string
  createTime?: number | string
  finishTime?: number | string
  /** 流程编码，提交时固定为 SocialSecurityTransfer */
  wfCode?: string
}

/** 社保增减员详情响应（旧 SocialSecurityTransfer.vue:861-882） */
export interface SocialSecurityTransferDetailResponse {
  wfBaseMsg?: WfBaseMsgPayload
  socialSecurityTransfer?: SocialSecurityTransferEntity
  fileInfos?: UploadedFileItem[]
}

/** 社保增减员保存/提交请求载荷（旧 SocialSecurityTransfer.vue:823-825） */
export interface SocialSecurityTransferSavePayload {
  socialSecurityTransfer: SocialSecurityTransferEntity
  wfBaseMsg: WfBaseMsgPayload
  fileInfos: UploadedFileItem[]
}

/**
 * 社保增减员保存/提交响应
 * 旧前端 SocialSecurityTransfer.vue:846 直接取 `res.data` 作为 wfInstId（响应体即 ID 本身，非对象）
 */
export type SocialSecurityTransferSaveResult = number | string

/**
 * 获取社保增减员申请详情
 * 路径：GET /busi/socialSecurityTransfer/info
 * 对照旧前端 SocialSecurityTransfer.vue:859
 */
export function getSocialSecurityTransferInfoApi(
  wfInstId: number | string
): Promise<SocialSecurityTransferDetailResponse> {
  return http.get<SocialSecurityTransferDetailResponse>('/busi/socialSecurityTransfer/info', {
    wfInstId
  })
}

/**
 * 保存社保增减员申请
 * 路径：POST /busi/socialSecurityTransfer/save
 * 对照旧前端 SocialSecurityTransfer.vue:843（响应体为新建流程实例 ID）
 */
export function saveSocialSecurityTransferApi(
  payload: SocialSecurityTransferSavePayload
): Promise<SocialSecurityTransferSaveResult> {
  return http.post<SocialSecurityTransferSaveResult>('/busi/socialSecurityTransfer/save', payload)
}

/**
 * 提交社保增减员申请
 * 路径：POST /busi/socialSecurityTransfer/submit，响应 data 为 wfInstId（SocialSecurityTransferController.java:27-30）
 * 对照旧前端 SocialSecurityTransfer.vue:753
 */
export function submitSocialSecurityTransferApi(
  payload: SocialSecurityTransferSavePayload
): Promise<SocialSecurityTransferSaveResult> {
  return http.post<SocialSecurityTransferSaveResult>('/busi/socialSecurityTransfer/submit', payload)
}

/*
 * 缴费公司自定义字典的既有封装见 index.ts 的只读复用再导出，
 * 页面侧统一从 @/api/flow/hr-staff 引入即可
 * （路径对照旧前端 SocialSecurityTransfer.vue:511 与 store/modules/system/dict/index.js:192-198）。
 */
