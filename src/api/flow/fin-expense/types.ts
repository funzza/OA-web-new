/**
 * 财务费用与专项审批流程表单 · 接口层共享类型
 * 依据：docs/tasks/T-0052.md §2.2 / §3 / §4
 *
 * 本目录承接 fin_reimbursement 下剩余 8 条流程表单的接口契约：
 * 内转资金申请、费用审批单、私车公用费用审批、招待费-住宿费月结审批、
 * 招待费-酒店签单审批、建造师费用审批、建造师证照费用审批、履约出场审批。
 *
 * 硬性约束（AGENTS.md §6 / D18）：
 * - 接口路径、请求参数、字段名与旧页面保持严格一致（接口契约零改动）；
 * - 只读复用 @/api/project/build、@/api/sys/dict、@/api/flow/inst，
 *   严禁修改既有 API 文件与 src/api/index.ts；
 * - 本目录之外严禁直调 axios / @/core/http。
 */

import type { UploadedFileItem } from '@/api/file'
import type { WfBaseMsgPayload } from '@/api/flow/form-factory'

/** 流程表单详情响应通用信封：wfBaseMsg + 业务实体 + 附件 */
export interface FinExpenseDetailEnvelope {
  /** 流程基础信息（旧代码 res.data.wfBaseMsg） */
  wfBaseMsg?: WfBaseMsgPayload
  /** 附件列表（多数表单为 attaches，费用审批单为 fileInfos） */
  attaches?: UploadedFileItem[]
  /** 其余业务字段按表单各自声明 */
  [key: string]: unknown
}

/** 带业务实体键的详情响应（旧代码 res.data.<entityKey>） */
export interface FinExpenseDetailResponse<
  TEntity = Record<string, unknown>
> extends FinExpenseDetailEnvelope {
  /** 业务实体，键名与旧代码一致（如 hotelExpenseExtend） */
  entity?: TEntity
}

/** 保存/提交统一响应：旧代码直接取 res.data 作为 wfInstId */
export interface FinExpenseSaveResult {
  wfInstId?: number | string
  [key: string]: unknown
}

/** 流程基础信息载荷别名（旧代码 initformInfo 中的 wfBaseMsg 六项） */
export type FinExpenseWfBaseMsg = WfBaseMsgPayload

/** 附件项别名（旧代码 attaches / attachs / fileInfos 元素结构一致） */
export type FinExpenseAttachItem = UploadedFileItem
