/**
 * 内转资金申请流程接口（T-0052 分片 A）
 * 对照旧前端：src/views/flow/form/fin_reimbursement/InterTransferApply.vue:443-597
 *  - getDetail 调 getInterTransfer（store/modules/flow/form/project_manage/index.js:79）
 *  - onSave / doSubmit 调 saveInterTransfer / submitInterTransfer（同文件 :75, :83）
 * 对照后端：StmInterTransferApplyController.java:41-68
 *  - POST /busi/intertransfer/save、POST /busi/intertransfer/submit、
 *    GET  /busi/intertransfer/getintertransfer?wfInstId=
 *
 * 契约要点（接口契约零改动）：
 * - 详情响应为**扁平 DTO**（StmInterTransferApplyDto extends StmInterTransferApply），
 *   业务字段与 wfBaseMsg、attachs 同级挂在 res.data 上，无独立实体键；
 * - 保存/提交载荷同样是"扁平字段 + 内嵌 wfBaseMsg + attachs"，
 *   旧 initformInfo() 会 delete applyMan 与 applyDate 后再提交。
 */

import { http } from '@/core/http'
import type { UploadedFileItem } from '@/api/file'
import type { WfBaseMsgPayload } from '@/api/flow/form-factory'
import type { FinExpenseDetailEnvelope, FinExpenseSaveResult } from './types'

/** 内转资金申请业务实体（对照后端 domain/StmInterTransferApply.java:15-105 + DTO） */
export interface StmInterTransferApplyEntity {
  /** 业务流程实例 ID */
  wfInstId?: number | string
  /** 流程模板 ID */
  wfId?: number | string
  /** 流程标题 */
  wfTitle?: string
  /** 重要程度 */
  importance?: number | string
  /** 是否隐藏 */
  isHide?: number | string
  /** 下一步处理人 */
  nextStaffId?: string | number | null
  /** 所属企业 / 顶级机构 ID */
  entId?: number | string
  /** 所属机构 ID */
  orgId?: number | string
  /** 申请部门 */
  orgName?: string
  /** 汇出开户单位名称 */
  openAccountName?: string
  /** 转出银行名称 */
  outBankName?: string
  /** 汇出账号 */
  outAccount?: string
  /** 汇出金额 */
  outMoney?: number | string
  /** 汇入开户单位名称 */
  inOpenAccountName?: string
  /** 转入银行名称 */
  inBankName?: string
  /** 汇入账号 */
  inAccount?: string
  /** 汇入金额 */
  inMoney?: number | string
  /** 用途 */
  purpose?: string
  /** 备注 */
  remark?: string
  /** 申请人 */
  applyMan?: number | string
  /** 申请人姓名（DTO 扩展字段） */
  applyManName?: string
  /** 申请日期 */
  applyDate?: number | string
  /** 创建时间 */
  createTime?: number | string
  /** 完成状态 */
  finishState?: number | string
  /** 完成时间 */
  finishTime?: number | string
}

/** 内转资金申请详情响应（扁平 DTO，含 DTO 扩展字段） */
export interface InterTransferDetailResponse
  extends FinExpenseDetailEnvelope, StmInterTransferApplyEntity {
  /** 附件（DTO 扩展字段 attachs） */
  attachs?: UploadedFileItem[]
}

/** 内转资金申请保存/提交载荷（扁平字段 + 内嵌 wfBaseMsg + attachs） */
export interface InterTransferSavePayload extends StmInterTransferApplyEntity {
  /** 流程基础信息 */
  wfBaseMsg?: WfBaseMsgPayload
  /** 附件列表 */
  attachs?: UploadedFileItem[]
}

/**
 * 获取内转资金申请详情
 * GET /busi/intertransfer/getintertransfer?wfInstId=
 * 旧前端 InterTransferApply.vue:445-447（经 store action :79）
 * @backend-debt(BD-350) StmInterTransferApplyController 全端点注释或缺失权限注解且按 wfInstId 裸读出入账银行账号
 * @backend-debt(BD-352) 扁平 DTO + attachs 与同域嵌套信封分裂，路径全小写 /getintertransfer 且逐条查文件形成 N+1
 * @security-debt(SEC-350) GET /busi/intertransfer/getintertransfer 缺失权限注解
 * @security-debt(SEC-035) 只读详情明文返回汇出账号 outAccount 与汇入账号 inAccount
 */
export function getInterTransferApi(
  wfInstId: number | string
): Promise<InterTransferDetailResponse> {
  return http.get<InterTransferDetailResponse>('/busi/intertransfer/getintertransfer', {
    wfInstId
  })
}

/**
 * 保存内转资金申请
 * POST /busi/intertransfer/save
 * 旧前端 InterTransferApply.vue:589（经 store action :75）
 * @backend-debt(BD-350) doSave 信任请求体 entId 覆写会话租户且注释屏蔽权限码
 * @backend-debt(BD-352) 扁平载荷与同域嵌套信封分裂且内联 Gson 序列化
 * @backend-debt(BD-004) 返 64 位雪花主键 wfInstId
 * @security-debt(SEC-350) POST /busi/intertransfer/save 注释屏蔽权限注解
 */
export function saveInterTransferApi(
  payload: InterTransferSavePayload
): Promise<FinExpenseSaveResult> {
  return http.post<FinExpenseSaveResult>('/busi/intertransfer/save', payload)
}

/**
 * 提交内转资金申请
 * POST /busi/intertransfer/submit
 * 旧前端 InterTransferApply.vue:574（经 store action :83）
 * @backend-debt(BD-350) doSave 信任请求体 entId 覆写会话租户且注释屏蔽权限码
 * @backend-debt(BD-352) 扁平载荷且后端仅校验 purpose 非空
 * @security-debt(SEC-350) POST /busi/intertransfer/submit 注释屏蔽权限注解
 */
export function submitInterTransferApi(
  payload: InterTransferSavePayload
): Promise<FinExpenseSaveResult> {
  return http.post<FinExpenseSaveResult>('/busi/intertransfer/submit', payload)
}
