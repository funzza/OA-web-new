/**
 * 费用审批单（不用于费用报销）流程接口（T-0052 分片 A）
 * 对照旧前端：src/views/flow/form/fin_reimbursement/ExpenseApproval.vue:507-743
 *  - getDetail 调 getExpApprovald（store/modules/flow/form/admin_office/index.js:87）
 *  - onSave / doSubmit 调 saveExpApproval / submitExpApproval（同文件 :83, :79）
 *  - 字典：getDictValByKeyCode('payTypeList') 与 ('payCompany')
 *    （store/modules/system/dict/index.js:192-198 → GET /custom/dict/getDictValByKeyCode）
 *
 * 契约要点（接口契约零改动）：
 * - 详情响应业务实体键为 `finexpense`；附件键为 **`fileInfos`**（非 attaches）；
 * - `payTypes` 与 `payCompanys` 在详情响应中**顶层**返回，保存/提交时也需**顶层**透传；
 * - 保存/提交载荷键为 `{ finexpense, wfBaseMsg, fileInfos, payTypes, payCompanys }`；
 * - 旧 initformInfo() 会 delete applyManName 与 applyDate，并把 payMonth 转为毫秒时间戳。
 */

import { http } from '@/core/http'
import type { UploadedFileItem } from '@/api/file'
import type { WfBaseMsgPayload } from '@/api/flow/form-factory'
import type { FinExpenseDetailEnvelope, FinExpenseSaveResult } from './types'

/** 费用审批单业务实体（旧 ExpenseApproval.vue:288-413 的 form 各键） */
export interface FinexpenseEntity {
  /** 业务流程实例 ID */
  wfInstId?: number | string
  /** 流程模板 ID */
  wfId?: number | string
  /** 流程标题 */
  wfTitle?: string
  /** 重要程度（默认 '1'） */
  importance?: number | string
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
  /** 付款类型多选（字典 payTypeList 的 keyValue 数组） */
  payTypes?: Array<string | number>
  /** 付款单位多选（字典 payCompany 的 keyValue 数组） */
  payCompanys?: Array<string | number>
  /** 付款金额 */
  payMoney?: number | string
  /** 付款所属月份（提交时转为毫秒时间戳） */
  payMonth?: number | string
  /** 收款单位 */
  outName?: string
  /** 收款单位账号 */
  outAccount?: string
  /** 收款单位开户行 */
  outBank?: string
  /** 备注 */
  remark?: string
  /** 是否与项目关联：1 是 / 0 否（默认 '1'） */
  isProject?: number | string
  /** 是否与项目关联的展示名（仅本地使用，不入库） */
  isProjectName?: string
  /** 项目（标段）ID，isProject=1 时必填 */
  bidId?: number | string
  /** 项目名称 */
  projectName?: string
  /** 项目编号 */
  projectCode?: string
  /** 执业印章 */
  practiceSeal?: string
  /** 所属企业 / 顶级机构 ID */
  entId?: number | string
  /** 所属机构 ID */
  orgId?: number | string
  /** 是否隐藏 */
  isHide?: number | string
  /** 流程编码 */
  wfCode?: string
  /** 创建时间 */
  createTime?: number | string
  /** 完成状态 */
  finishState?: number | string
  /** 完成时间 */
  finishTime?: number | string
}

/** 费用审批单详情响应 */
export interface ExpenseApprovalDetailResponse extends FinExpenseDetailEnvelope {
  /** 业务实体 */
  finexpense?: FinexpenseEntity
  /** 附件（旧代码取 res.data.fileInfos） */
  fileInfos?: UploadedFileItem[]
  /** 付款类型（详情顶层返回） */
  payTypes?: Array<string | number>
  /** 付款类型名称列表（StmExpApprovalDto.java:17） */
  payTypesName?: string[]
  /** 付款单位（详情顶层返回） */
  payCompanys?: Array<string | number>
  /** 付款单位名称列表（StmExpApprovalDto.java:21） */
  payCompanysName?: string[]
}

/** 费用审批单保存/提交载荷 */
export interface ExpenseApprovalSavePayload {
  /** 业务实体 */
  finexpense: FinexpenseEntity
  /** 流程基础信息 */
  wfBaseMsg: WfBaseMsgPayload
  /** 附件（注意键名为 fileInfos） */
  fileInfos?: UploadedFileItem[]
  /** 付款类型顶层透传 */
  payTypes?: Array<string | number>
  /** 付款单位顶层透传 */
  payCompanys?: Array<string | number>
}

/**
 * 获取费用审批单详情
 * GET /busi/expapproval/getExpApproval?wfInstId=
 * 旧前端 ExpenseApproval.vue:552（经 store action :87）
 * @backend-debt(BD-350) StmExpApprovalController 全端点注释或缺失权限注解且按 wfInstId 裸读无参与人隔离
 * @backend-debt(BD-351) 使用无动词限制 @RequestMapping、Service 错拼 getExpApprovla 且附件键异构为 fileInfos
 * @backend-debt(BD-006) 控制器端点未限定 HTTP 动词
 * @security-debt(SEC-350) GET /busi/expapproval/getExpApproval 缺失权限注解
 * @security-debt(SEC-035) 只读详情明文返回收款账号 outAccount
 */
export function getExpApprovalApi(
  wfInstId: number | string
): Promise<ExpenseApprovalDetailResponse> {
  return http.get<ExpenseApprovalDetailResponse>('/busi/expapproval/getExpApproval', {
    wfInstId
  })
}

/**
 * 保存费用审批单
 * POST /busi/expapproval/save
 * 旧前端 ExpenseApproval.vue:736（经 store action :83）
 * @backend-debt(BD-350) doSave 信任请求体 entId 覆写会话租户且注释屏蔽权限码
 * @backend-debt(BD-351) 使用无动词限制 @RequestMapping 且 payTypes/payCompanys 先全删再重插
 * @backend-debt(BD-004) 返 64 位雪花主键 wfInstId
 * @backend-debt(BD-008) 付款类型、付款单位与附件先全删再重插
 * @security-debt(SEC-350) POST /busi/expapproval/save 注释屏蔽权限注解
 */
export function saveExpApprovalApi(
  payload: ExpenseApprovalSavePayload
): Promise<FinExpenseSaveResult> {
  return http.post<FinExpenseSaveResult>('/busi/expapproval/save', payload)
}

/**
 * 提交费用审批单
 * POST /busi/expapproval/submit
 * 旧前端 ExpenseApproval.vue:724（经 store action :79）
 * @backend-debt(BD-350) doSave 信任请求体 entId 覆写会话租户且注释屏蔽权限码
 * @backend-debt(BD-351) submit 判空写成 payTypes.size()<0 与 payCompanys.size()<0 恒假失效
 * @security-debt(SEC-350) POST /busi/expapproval/submit 注释屏蔽权限注解
 */
export function submitExpApprovalApi(
  payload: ExpenseApprovalSavePayload
): Promise<FinExpenseSaveResult> {
  return http.post<FinExpenseSaveResult>('/busi/expapproval/submit', payload)
}
