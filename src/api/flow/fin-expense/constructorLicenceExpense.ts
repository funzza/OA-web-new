/**
 * 建造师证照费用审批流程接口（T-0052 分片 D）
 * 对照旧前端：src/views/flow/form/fin_reimbursement/ConstructorLicenceExpense.vue:784-989
 *  - getDetail：GET busi/constructorLicenceCost/info（:786）
 *  - onSave：POST busi/constructorLicenceCost/save（:933）
 *  - doSubmit：POST busi/constructorLicenceCost/submit（:984）
 *  - 按证照 ID 带出：GET licence/cost/getCostFlow?licenceId=（:822）
 *  - 按身份证号带出：GET licence/cost/getCostFlowAll?idCard=（:849）
 *
 * 契约要点（接口契约零改动）：
 * - 详情响应业务实体键为 `constructorLicenceCostExtend`，
 *   明细行为顶层 `records`，附件键为 `attaches`；
 * - 保存/提交载荷键为
 *   `{ constructorLicenceCostExtend, wfBaseMsg, records, attaches }`；
 * - 旧 initformInfo() 会 delete applyDate、设置 wfCode='constructorLicenceCost'，
 *   把每行 dateStart / dateEnd 转为毫秒时间戳，并剔除两个仅用于展示的百分比字段
 *   （companyStandardPercent / addItemsStandardPercent）；
 * - getCostFlow 系列响应体为 `{ ownerInfoDto, records, attaches }`（无 wfBaseMsg）。
 */

import { http } from '@/core/http'
import type { UploadedFileItem } from '@/api/file'
import type { WfBaseMsgPayload } from '@/api/flow/form-factory'
import type { FinExpenseDetailEnvelope, FinExpenseSaveResult } from './types'

/** 计费周期取值（旧 ConstructorLicenceExpense.vue:504-519 的 switch 分支） */
export const LICENCE_PAY_MODE = {
  /** 按月 */
  MONTH: 0,
  /** 按年 */
  YEAR: 1,
  /** 按三年 */
  THREE_YEAR: 2,
  /** 按五年 */
  FIVE_YEAR: 3
} as const

/** 证照计费明细行（旧 fields 定义 :278-292 + getDetail 回填 :804-811 + 后端 DefConstructorLicenceCostRecord / LicenceRecordDto） */
export interface ConstructorLicenceRecordItem {
  /** 明细主键 ID */
  seqId?: number | string
  /** 流程实例 ID */
  wfInstId?: number | string
  /** 证照 ID（后端报表 countCost 统计 numLicence 依赖该主键，严禁剥离） */
  licenceId?: number | string
  /** 证书类别 ID（后端报表 countCost 统计 numCate 依赖该主键，严禁剥离） */
  cateId?: number | string
  /** 证书编号 */
  licenceNo?: string
  /** 证书类别 */
  upCateName?: string
  /** 证书名称 */
  cateName?: string
  /** 标准金额（年） */
  catePrice?: number | string
  /** 计费周期：0 月 / 1 年 / 2 三年 / 3 五年 */
  payMode?: number | string
  /** 是否为公司标准 */
  isCompany?: number | string
  /** 公司标准（小数，展示时转百分比） */
  companyStandard?: number | string
  /** 公司标准百分比（仅本地展示，提交时剔除） */
  companyStandardPercent?: string
  /** 是否增项 */
  addItems?: number | string
  /** 增项标准（小数，展示时转百分比） */
  addItemsStandard?: number | string
  /** 增项标准百分比（仅本地展示，提交时剔除） */
  addItemsStandardPercent?: string
  /** 参考金额 */
  amount?: number | string
  /** 实际金额 */
  realAmount?: number | string
  /** 计费说明 */
  payRemark?: string
  /** 计费起始时间（提交时转为毫秒时间戳） */
  dateStart?: number | string
  /** 计费结束时间（由 payMode + dateStart 推导，提交时转为毫秒时间戳） */
  dateEnd?: number | string
}

/** 建造师证照费用业务实体（旧 ConstructorLicenceExpense.vue:297-431 的 form 各键） */
export interface ConstructorLicenceCostEntity {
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
  /** 所属企业 ID */
  entId?: number | string
  /** 所属机构 ID */
  orgId?: number | string
  /** 持有人姓名 */
  ownerName?: string
  /** 建造师机构 */
  constructorOrg?: string
  /** 身份证号 */
  idCard?: string
  /** 合计金额（由各行 realAmount 累加） */
  totalAmount?: number | string
  /** 开户银行 */
  bank?: string
  /** 银行账号 */
  bankAccount?: string
  /** 备注 */
  remark?: string
  /** 关联项目 ID */
  projectId?: number | string
  /** 关联项目名称 */
  projectName?: string
  /** 流程编码（旧代码固定写 'constructorLicenceCost'） */
  wfCode?: string
  /** 创建时间 */
  createTime?: number | string
  /** 完成状态 */
  finishState?: number | string
  /** 完成时间 */
  finishTime?: number | string
}

/** 建造师证照费用详情响应 */
export interface ConstructorLicenceExpenseDetailResponse extends FinExpenseDetailEnvelope {
  /** 业务实体 */
  constructorLicenceCostExtend?: ConstructorLicenceCostEntity
  /** 证照计费明细行 */
  records?: ConstructorLicenceRecordItem[]
}

/** 按证照 ID / 身份证号带出的响应（无 wfBaseMsg） */
export interface ConstructorLicenceCostFlowResponse {
  /** 持有人信息（旧代码取 res.data.ownerInfoDto） */
  ownerInfoDto?: ConstructorLicenceCostEntity
  /** 证照计费明细行 */
  records?: ConstructorLicenceRecordItem[]
  /** 附件列表 */
  attaches?: UploadedFileItem[]
}

/** 建造师证照费用保存/提交载荷 */
export interface ConstructorLicenceExpenseSavePayload {
  /** 业务实体 */
  constructorLicenceCostExtend: ConstructorLicenceCostEntity
  /** 流程基础信息 */
  wfBaseMsg: WfBaseMsgPayload
  /** 证照计费明细行 */
  records?: ConstructorLicenceRecordItem[]
  /** 附件列表 */
  attaches?: UploadedFileItem[]
}

/**
 * 获取建造师证照费用审批详情
 * GET /busi/constructorLicenceCost/info?wfInstId=
 * 旧前端 ConstructorLicenceExpense.vue:786
 * @backend-debt(BD-350) ConstructorLicenceCostController 全端点缺权限注解且按 wfInstId 裸读身份证号与银行卡号
 * @backend-debt(BD-354) 类路径漏前导斜杠且主实体明文返回 idCard 与 bankAccount
 * @security-debt(SEC-350) 专项费用审批 8 大流程控制器 25 个端点全裸无权限注解
 * @security-debt(SEC-034) 详情明文返回建造师身份证号 idCard
 * @security-debt(SEC-035) 详情明文返回建造师收款银行账号 bankAccount
 */
export function getConstructorLicenceExpenseApi(
  wfInstId: number | string
): Promise<ConstructorLicenceExpenseDetailResponse> {
  return http.get<ConstructorLicenceExpenseDetailResponse>('/busi/constructorLicenceCost/info', {
    wfInstId
  })
}

/**
 * 保存建造师证照费用审批
 * POST /busi/constructorLicenceCost/save
 * 旧前端 ConstructorLicenceExpense.vue:933
 * @backend-debt(BD-350) doSave 信任请求体 entId 覆写会话租户
 * @backend-debt(BD-354) records 与 attaches 更新先全删再重插，日期字段要求毫秒时间戳
 * @backend-debt(BD-004) 返 64 位雪花主键 wfInstId
 * @backend-debt(BD-008) 子表明细与附件先物理全删后重插
 * @backend-debt(BD-011) dateStart/dateEnd 提交要求毫秒时间戳
 * @security-debt(SEC-350) POST /busi/constructorLicenceCost/save 缺失权限注解
 */
export function saveConstructorLicenceExpenseApi(
  payload: ConstructorLicenceExpenseSavePayload
): Promise<FinExpenseSaveResult> {
  return http.post<FinExpenseSaveResult>('/busi/constructorLicenceCost/save', payload)
}

/**
 * 提交建造师证照费用审批
 * POST /busi/constructorLicenceCost/submit
 * 旧前端 ConstructorLicenceExpense.vue:984
 * @backend-debt(BD-350) doSave 信任请求体 entId 覆写会话租户
 * @backend-debt(BD-354) records 更新先全删再重插
 * @security-debt(SEC-350) POST /busi/constructorLicenceCost/submit 缺失权限注解
 */
export function submitConstructorLicenceExpenseApi(
  payload: ConstructorLicenceExpenseSavePayload
): Promise<FinExpenseSaveResult> {
  return http.post<FinExpenseSaveResult>('/busi/constructorLicenceCost/submit', payload)
}

/**
 * 按证照 ID 带出证照计费明细
 * GET /licence/cost/getCostFlow?licenceId=
 * 旧前端 ConstructorLicenceExpense.vue:822
 * @backend-debt(BD-354) 跨模块直调无鉴权 LicenceCostController.getCostFlow 按 licenceId 裸查证照持有人信息
 * @security-debt(SEC-350) 流程表单跨调 0 权限注解的证照费用流水带出端点
 */
export function getLicenceCostFlowByLicenceIdApi(
  licenceId: number | string
): Promise<ConstructorLicenceCostFlowResponse> {
  return http.get<ConstructorLicenceCostFlowResponse>('/licence/cost/getCostFlow', { licenceId })
}

/**
 * 按身份证号带出证照计费明细
 * GET /licence/cost/getCostFlowAll?idCard=
 * 旧前端 ConstructorLicenceExpense.vue:849
 * @backend-debt(BD-354) 跨模块直调无鉴权 LicenceCostController.getCostFlowAll 以 URL 明文身份证号查询全量证照费记录
 * @security-debt(SEC-350) 流程表单跨调 0 权限注解端点且 URL Query 明文传输身份证号
 * @security-debt(SEC-034) URL 参数与响应体明文暴露身份证号 idCard
 */
export function getLicenceCostFlowByIdCardApi(
  idCard: string
): Promise<ConstructorLicenceCostFlowResponse> {
  return http.get<ConstructorLicenceCostFlowResponse>('/licence/cost/getCostFlowAll', { idCard })
}
