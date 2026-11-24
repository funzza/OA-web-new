/**
 * 招待费-住宿费月结审批流程接口（T-0052 分片 B）
 * 对照旧前端：src/views/flow/form/fin_reimbursement/HotelExpense.vue:670-818
 *  - getDetail：GET busi/hotelExpense/info（:672）
 *  - onSave：POST busi/hotelExpense/save（:767）
 *  - doSubmit：POST busi/hotelExpense/submit（:813）
 *  - 项目名回填：GET project/detail/get/formInfo（:696，复用 @/api/project/core）
 *
 * 契约要点（接口契约零改动）：
 * - 详情响应业务实体键为 `hotelExpenseExtend`，附件键为 `attaches`；
 * - 保存/提交载荷键为 `{ hotelExpenseExtend, wfBaseMsg, attaches }`；
 * - 旧 initformInfo() 会 delete applyDate，并设置 wfCode='hotelExpense'，
 *   将 checkInDate / leftDate 转为毫秒时间戳、带上计算所得 days。
 */

import { http } from '@/core/http'
import type { UploadedFileItem } from '@/api/file'
import type { WfBaseMsgPayload } from '@/api/flow/form-factory'
import type { FinExpenseDetailEnvelope, FinExpenseSaveResult } from './types'

/** 住宿费月结业务实体（旧 HotelExpense.vue:271-377 的 form 各键） */
export interface HotelExpenseEntity {
  /** 业务流程实例 ID */
  wfInstId?: number | string
  /** 流程模板 ID */
  wfId?: number | string
  /** 流程标题 */
  wfTitle?: string
  /** 重要程度（默认 '1'） */
  importance?: number | string
  /** 是否隐藏（默认 '0'） */
  isHide?: number | string
  /** 下一步处理人 */
  nextStaffId?: string | number | null
  /** 申请人 */
  applyMan?: number | string
  /** 申请人姓名（提交时剥离） */
  applyManName?: string
  /** 申请日期（提交时剥离） */
  applyDate?: number | string
  /** 申请部门 */
  orgName?: string
  /** 关联项目 ID */
  projectId?: number | string
  /** 关联项目名称 */
  projectName?: string
  /** 住宿地点 */
  location?: string
  /** 招待事由 */
  reason?: string
  /** 招待人员 */
  guest?: string
  /** 需用房间数 */
  roomsNum?: number | string
  /** 入住时间（提交时转为毫秒时间戳） */
  checkInDate?: number | string
  /** 离开时间（提交时转为毫秒时间戳） */
  leftDate?: number | string
  /** 入住天数（由入住/离开时间计算） */
  days?: number | string
  /** 费用归属 */
  costOrg?: string
  /** 预估费用 */
  expense?: number | string
  /** 流程编码（旧代码固定写 'hotelExpense'） */
  wfCode?: string
  /** 所属企业 / 顶级机构 ID */
  entId?: number | string
  /** 所属机构 ID */
  orgId?: number | string
  /** 创建时间 */
  createTime?: number | string
  /** 完成状态 */
  finishState?: number | string
  /** 完成时间 */
  finishTime?: number | string
}

/** 住宿费月结详情响应 */
export interface HotelExpenseDetailResponse extends FinExpenseDetailEnvelope {
  /** 业务实体 */
  hotelExpenseExtend?: HotelExpenseEntity
}

/** 住宿费月结保存/提交载荷 */
export interface HotelExpenseSavePayload {
  /** 业务实体 */
  hotelExpenseExtend: HotelExpenseEntity
  /** 流程基础信息 */
  wfBaseMsg: WfBaseMsgPayload
  /** 附件列表 */
  attaches?: UploadedFileItem[]
}

/**
 * 获取住宿费月结审批详情
 * GET /busi/hotelExpense/info?wfInstId=
 * 旧前端 HotelExpense.vue:672
 * @backend-debt(BD-350) HotelExpenseController 全部端点缺权限注解且按 wfInstId 裸读无参与人/租户隔离
 * @security-debt(SEC-350) 专项费用审批 8 大流程控制器 25 个端点全裸无权限注解
 */
export function getHotelExpenseApi(wfInstId: number | string): Promise<HotelExpenseDetailResponse> {
  return http.get<HotelExpenseDetailResponse>('/busi/hotelExpense/info', { wfInstId })
}

/**
 * 保存住宿费月结审批
 * POST /busi/hotelExpense/save
 * 旧前端 HotelExpense.vue:767
 * @backend-debt(BD-350) doSave 信任请求体 entId 覆写会话租户
 * @backend-debt(BD-353) checkInDate/leftDate 要求毫秒时间戳且内联 Gson 序列化快照
 * @backend-debt(BD-004) 返 64 位雪花主键 wfInstId
 * @backend-debt(BD-008) 附件更新采用先删后插非幂等模式
 * @backend-debt(BD-011) 日期字段提交须转为毫秒时间戳
 * @security-debt(SEC-350) POST /busi/hotelExpense/save 缺失权限注解
 */
export function saveHotelExpenseApi(
  payload: HotelExpenseSavePayload
): Promise<FinExpenseSaveResult> {
  return http.post<FinExpenseSaveResult>('/busi/hotelExpense/save', payload)
}

/**
 * 提交住宿费月结审批
 * POST /busi/hotelExpense/submit
 * 旧前端 HotelExpense.vue:813
 * @backend-debt(BD-350) doSave 信任请求体 entId 覆写会话租户
 * @backend-debt(BD-353) 入离店日期提交要求毫秒时间戳
 * @security-debt(SEC-350) POST /busi/hotelExpense/submit 缺失权限注解
 */
export function submitHotelExpenseApi(
  payload: HotelExpenseSavePayload
): Promise<FinExpenseSaveResult> {
  return http.post<FinExpenseSaveResult>('/busi/hotelExpense/submit', payload)
}
