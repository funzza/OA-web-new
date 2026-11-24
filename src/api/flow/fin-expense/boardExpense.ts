/**
 * 招待费-酒店签单审批流程接口（T-0052 分片 B）
 * 对照旧前端：src/views/flow/form/fin_reimbursement/BoardExpense.vue:630-756
 *  - getDetail：GET busi/boardExpense/info（:632）
 *  - onSave：POST busi/boardExpense/save（:712）
 *  - doSubmit：POST busi/boardExpense/submit（:756）
 *  - 项目名回填：GET project/detail/get/formInfo（:656，复用 @/api/project/core）
 *
 * 契约要点（接口契约零改动）：
 * - 详情响应业务实体键为 `boardExpenseExtend`，附件键为 `attaches`；
 * - 保存/提交载荷键为 `{ boardExpenseExtend, wfBaseMsg, attaches }`；
 * - 旧 initformInfo() 会 delete applyDate，并设置 wfCode='boardExpense'，
 *   将 mealDate 转为毫秒时间戳。
 */

import { http } from '@/core/http'
import type { UploadedFileItem } from '@/api/file'
import type { WfBaseMsgPayload } from '@/api/flow/form-factory'
import type { FinExpenseDetailEnvelope, FinExpenseSaveResult } from './types'

/** 酒店签单业务实体（旧 BoardExpense.vue:252-346 的 form 各键） */
export interface BoardExpenseEntity {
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
  /** 用餐地点 */
  location?: string
  /** 招待事由 */
  reason?: string
  /** 招待人员 */
  guest?: string
  /** 招待人数 */
  guestNum?: number | string
  /** 用餐时间（提交时转为毫秒时间戳） */
  mealDate?: number | string
  /** 费用归属 */
  costOrg?: string
  /** 预估费用 */
  expense?: number | string
  /** 流程编码（旧代码固定写 'boardExpense'） */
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

/** 酒店签单详情响应 */
export interface BoardExpenseDetailResponse extends FinExpenseDetailEnvelope {
  /** 业务实体 */
  boardExpenseExtend?: BoardExpenseEntity
}

/** 酒店签单保存/提交载荷 */
export interface BoardExpenseSavePayload {
  /** 业务实体 */
  boardExpenseExtend: BoardExpenseEntity
  /** 流程基础信息 */
  wfBaseMsg: WfBaseMsgPayload
  /** 附件列表 */
  attaches?: UploadedFileItem[]
}

/**
 * 获取酒店签单审批详情
 * GET /busi/boardExpense/info?wfInstId=
 * 旧前端 BoardExpense.vue:632
 * @backend-debt(BD-350) BoardExpenseController 全部端点缺权限注解且按 wfInstId 裸读无参与人/租户隔离
 * @security-debt(SEC-350) 专项费用审批 8 大流程控制器 25 个端点全裸无权限注解
 */
export function getBoardExpenseApi(wfInstId: number | string): Promise<BoardExpenseDetailResponse> {
  return http.get<BoardExpenseDetailResponse>('/busi/boardExpense/info', { wfInstId })
}

/**
 * 保存酒店签单审批
 * POST /busi/boardExpense/save
 * 旧前端 BoardExpense.vue:712
 * @backend-debt(BD-350) doSave 信任请求体 entId 覆写会话租户且全删重插附件
 * @backend-debt(BD-353) 日期字段需转毫秒时间戳、跨调项目详情回填且内置 Gson 序列化业务快照
 * @backend-debt(BD-004) 返 64 位雪花主键 wfInstId
 * @backend-debt(BD-008) 附件更新采用先删后插非幂等模式
 * @backend-debt(BD-010) Service 内联 new Gson().toJson 序列化快照
 * @backend-debt(BD-011) mealDate 提交要求毫秒时间戳
 * @security-debt(SEC-350) POST /busi/boardExpense/save 缺失权限注解
 */
export function saveBoardExpenseApi(
  payload: BoardExpenseSavePayload
): Promise<FinExpenseSaveResult> {
  return http.post<FinExpenseSaveResult>('/busi/boardExpense/save', payload)
}

/**
 * 提交酒店签单审批
 * POST /busi/boardExpense/submit
 * 旧前端 BoardExpense.vue:756
 * @backend-debt(BD-350) doSave 信任请求体 entId 覆写会话租户且缺失权限注解
 * @backend-debt(BD-353) mealDate 提交要求毫秒时间戳且依赖前端剥离 applyDate
 * @security-debt(SEC-350) POST /busi/boardExpense/submit 缺失权限注解
 */
export function submitBoardExpenseApi(
  payload: BoardExpenseSavePayload
): Promise<FinExpenseSaveResult> {
  return http.post<FinExpenseSaveResult>('/busi/boardExpense/submit', payload)
}
