/**
 * 私车公用费用审批流程接口（T-0052 分片 C）
 * 对照旧前端：src/views/flow/form/fin_reimbursement/PrivateCarUse.vue:774-913
 *  - getDetail：GET busi/privateCarUse/info（:776）
 *  - onSave：POST busi/privateCarUse/save（:868）
 *  - doSubmit：POST busi/privateCarUse/submit（:913）
 *  - 项目名回填：GET project/detail/get/formInfo（:807，复用 @/api/project/core）
 *
 * 契约要点（接口契约零改动）：
 * - 详情响应业务实体键为 `privateCarUseExtend`，附件键为 `attaches`；
 * - 保存/提交载荷键为 `{ privateCarUseExtend, wfBaseMsg, attaches }`；
 * - 旧 initformInfo() 会 delete applyDate、设置 wfCode='privateCarUse'、
 *   将 useDate 转为毫秒时间戳，并按 `isProject = projectId === '' ? 1 : 0` 覆写；
 * - 新建态旧代码还会写入 orgId（表单未声明该键，属旧代码宽松赋值，见核对表问题专节）。
 */

import { http } from '@/core/http'
import type { UploadedFileItem } from '@/api/file'
import type { WfBaseMsgPayload } from '@/api/flow/form-factory'
import type { FinExpenseDetailEnvelope, FinExpenseSaveResult } from './types'

/** 私车公用业务实体（旧 PrivateCarUse.vue:345-480 的 form 各键） */
export interface PrivateCarUseEntity {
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
  /** 所属机构 ID */
  orgId?: number | string
  /** 车辆类型：0 油车 / 1 纯电车 / 2 油电混动车 */
  carType?: number | string
  /** 车辆类型名称（只读态展示，详情回填） */
  carTypeName?: string
  /** 关联项目 ID */
  projectId?: number | string
  /** 关联项目名称 */
  projectName?: string
  /** 用车事由 */
  reason?: string
  /** 用车时间（提交时转为毫秒时间戳） */
  useDate?: number | string
  /** 出发地 */
  beginLocation?: string
  /** 目的地 */
  endLocation?: string
  /** 用车公里数 */
  miles?: number | string
  /** 同行人员 */
  colleague?: string
  /** 是否有公共交通：0 无 / 1 有 */
  havePublicTransport?: number | string
  /** 是否有公共交通名称（只读态展示，详情回填） */
  havePublicTransportName?: string
  /** 费用归属 */
  costOrg?: string
  /** 预估费用 */
  expense?: number | string
  /** 是否与项目关联（由 projectId 是否为空推导） */
  isProject?: number | string
  /** 流程编码（旧代码固定写 'privateCarUse'） */
  wfCode?: string
  /** 所属企业 / 顶级机构 ID */
  entId?: number | string
  /** 创建时间 */
  createTime?: number | string
  /** 完成状态 */
  finishState?: number | string
  /** 完成时间 */
  finishTime?: number | string
}

/** 私车公用详情响应 */
export interface PrivateCarUseDetailResponse extends FinExpenseDetailEnvelope {
  /** 业务实体 */
  privateCarUseExtend?: PrivateCarUseEntity
}

/** 私车公用保存/提交载荷 */
export interface PrivateCarUseSavePayload {
  /** 业务实体 */
  privateCarUseExtend: PrivateCarUseEntity
  /** 流程基础信息 */
  wfBaseMsg: WfBaseMsgPayload
  /** 附件列表 */
  attaches?: UploadedFileItem[]
}

/**
 * 获取私车公用费用审批详情
 * GET /busi/privateCarUse/info?wfInstId=
 * 旧前端 PrivateCarUse.vue:776
 * @backend-debt(BD-350) PrivateCarUseController 全端点缺权限注解且按 wfInstId 裸读无参与人/租户隔离
 * @security-debt(SEC-350) 专项费用审批 8 大流程控制器 25 个端点全裸无权限注解
 */
export function getPrivateCarUseApi(
  wfInstId: number | string
): Promise<PrivateCarUseDetailResponse> {
  return http.get<PrivateCarUseDetailResponse>('/busi/privateCarUse/info', { wfInstId })
}

/**
 * 保存私车公用费用审批
 * POST /busi/privateCarUse/save
 * 旧前端 PrivateCarUse.vue:868
 * @backend-debt(BD-350) doSave 信任请求体 entId 覆写会话租户
 * @backend-debt(BD-353) useDate 要求毫秒时间戳且 isProject 采用 1=否/0=是反直觉编码
 * @backend-debt(BD-004) 返 64 位雪花主键 wfInstId
 * @backend-debt(BD-008) 附件更新采用先删后插非幂等模式
 * @backend-debt(BD-012) isProject 布尔编码与常规约定相反
 * @security-debt(SEC-350) POST /busi/privateCarUse/save 缺失权限注解
 */
export function savePrivateCarUseApi(
  payload: PrivateCarUseSavePayload
): Promise<FinExpenseSaveResult> {
  return http.post<FinExpenseSaveResult>('/busi/privateCarUse/save', payload)
}

/**
 * 提交私车公用费用审批
 * POST /busi/privateCarUse/submit
 * 旧前端 PrivateCarUse.vue:913
 * @backend-debt(BD-350) doSave 信任请求体 entId 覆写会话租户
 * @backend-debt(BD-353) useDate 要求毫秒时间戳且 isProject 反直觉编码
 * @security-debt(SEC-350) POST /busi/privateCarUse/submit 缺失权限注解
 */
export function submitPrivateCarUseApi(
  payload: PrivateCarUseSavePayload
): Promise<FinExpenseSaveResult> {
  return http.post<FinExpenseSaveResult>('/busi/privateCarUse/submit', payload)
}
