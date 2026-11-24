/**
 * 建造师费用审批流程接口（T-0052 分片 D）
 * 对照旧前端：src/views/flow/form/fin_reimbursement/ConstructorExpense.vue:584-710
 *  - getDetail：GET busi/constructorExpense/info（:586）
 *  - onSave：POST busi/constructorExpense/save（:666）
 *  - doSubmit：POST busi/constructorExpense/submit（:710）
 *  - 项目名回填：GET project/detail/get/formInfo（:610，复用 @/api/project/core）
 *
 * 契约要点（接口契约零改动）：
 * - 详情响应业务实体键为 `constructorExpenseExtend`，附件键为 `attaches`；
 * - 保存/提交载荷键为 `{ constructorExpenseExtend, wfBaseMsg, attaches }`；
 * - 旧 initformInfo() 会 delete applyDate、设置 wfCode='constructorExpense'、
 *   将 hiringDate 转为毫秒时间戳；
 * - 提交前 checkForm() 额外校验建造师姓名/专业/聘用时间/开户银行/银行账号非空，
 *   并对银行账号跑 19 位 Luhn 校验（旧 util.js:702-741）。
 */

import { http } from '@/core/http'
import type { UploadedFileItem } from '@/api/file'
import type { WfBaseMsgPayload } from '@/api/flow/form-factory'
import type { FinExpenseDetailEnvelope, FinExpenseSaveResult } from './types'

/** 建造师费用业务实体（旧 ConstructorExpense.vue:221-300 的 form 各键） */
export interface ConstructorExpenseEntity {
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
  /** 建造师姓名 */
  contractor?: string
  /** 专业类别 */
  subject?: string
  /** 聘用时间（提交时转为毫秒时间戳） */
  hiringDate?: number | string
  /** 开户银行 */
  bank?: string
  /** 银行账号 */
  account?: string
  /** 备注 */
  remark?: string
  /** 关联项目 ID */
  projectId?: number | string
  /** 关联项目名称 */
  projectName?: string
  /** 流程编码（旧代码固定写 'constructorExpense'） */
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

/** 建造师费用详情响应 */
export interface ConstructorExpenseDetailResponse extends FinExpenseDetailEnvelope {
  /** 业务实体 */
  constructorExpenseExtend?: ConstructorExpenseEntity
}

/** 建造师费用保存/提交载荷 */
export interface ConstructorExpenseSavePayload {
  /** 业务实体 */
  constructorExpenseExtend: ConstructorExpenseEntity
  /** 流程基础信息 */
  wfBaseMsg: WfBaseMsgPayload
  /** 附件列表 */
  attaches?: UploadedFileItem[]
}

/**
 * 获取建造师费用审批详情
 * GET /busi/constructorExpense/info?wfInstId=
 * 旧前端 ConstructorExpense.vue:586
 * @backend-debt(BD-350) ConstructorExpenseController 全端点缺权限注解且按 wfInstId 裸读银行账号
 * @security-debt(SEC-350) 专项费用审批 8 大流程控制器 25 个端点全裸无权限注解
 * @security-debt(SEC-035) 只读详情明文返回建造师银行账号 account
 */
export function getConstructorExpenseApi(
  wfInstId: number | string
): Promise<ConstructorExpenseDetailResponse> {
  return http.get<ConstructorExpenseDetailResponse>('/busi/constructorExpense/info', {
    wfInstId
  })
}

/**
 * 保存建造师费用审批
 * POST /busi/constructorExpense/save
 * 旧前端 ConstructorExpense.vue:666
 * @backend-debt(BD-350) doSave 信任请求体 entId 覆写会话租户
 * @backend-debt(BD-353) hiringDate 提交要求毫秒时间戳且内联 Gson 序列化快照
 * @backend-debt(BD-004) 返 64 位雪花主键 wfInstId
 * @backend-debt(BD-008) 附件更新采用先删后插非幂等模式
 * @security-debt(SEC-350) POST /busi/constructorExpense/save 缺失权限注解
 */
export function saveConstructorExpenseApi(
  payload: ConstructorExpenseSavePayload
): Promise<FinExpenseSaveResult> {
  return http.post<FinExpenseSaveResult>('/busi/constructorExpense/save', payload)
}

/**
 * 提交建造师费用审批
 * POST /busi/constructorExpense/submit
 * 旧前端 ConstructorExpense.vue:710
 * @backend-debt(BD-350) doSave 信任请求体 entId 覆写会话租户
 * @backend-debt(BD-353) hiringDate 提交要求毫秒时间戳
 * @security-debt(SEC-350) POST /busi/constructorExpense/submit 缺失权限注解
 */
export function submitConstructorExpenseApi(
  payload: ConstructorExpenseSavePayload
): Promise<FinExpenseSaveResult> {
  return http.post<FinExpenseSaveResult>('/busi/constructorExpense/submit', payload)
}
