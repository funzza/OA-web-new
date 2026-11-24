/**
 * 履约出场审批流程接口（T-0052 分片 C）
 * 对照旧前端：src/views/flow/form/fin_reimbursement/PerformanceOfContract.vue:697-829
 *  - onSave：POST busi/performanceOfContract/save（:702）
 *  - doUpdate：POST busi/performanceOfContract/update（:782）
 *  - doSubmit：POST busi/performanceOfContract/submit（:794）
 *  - getDetail：GET busi/performanceOfContract/info（:807）
 *  - 项目名回填：GET project/detail/get/formInfo（复用 @/api/project/core）
 *
 * 契约要点（接口契约零改动）：
 * - 详情响应业务实体键为 `performanceOfContract`，其内含 `details` 明细行；
 * - 保存/提交载荷键为
 *   `{ wfBaseMsg, performanceOfContract: { wfInstId, wfCode:'PerformanceOfContract',
 *     projectId, cause, flowDate, details, applyDate(ms) }, attaches }`；
 *   旧代码只挑这些字段组装 performanceOfContract，其余表单键不入载荷；
 * - update 载荷为 `{ wfInstId, totalCost, detailList }`，在调度（finishTask）前先落库；
 * - 明细行 subtotal 由七项费用经旧 util.floatAdd 累加得出（保留 `.toFixed(2)` 字符串语义）。
 */

import { http } from '@/core/http'
import type { UploadedFileItem } from '@/api/file'
import type { WfBaseMsgPayload } from '@/api/flow/form-factory'
import type { OaEmptyResult } from '@/types/api'
import type { FinExpenseDetailEnvelope, FinExpenseSaveResult } from './types'

/** 履约事由取值（旧 PerformanceOfContract.vue:366-370） */
export const PERFORMANCE_CAUSE_LIST = [
  { text: '约谈法定代表人', value: 0 },
  { text: '配合项目部履约检查', value: 1 },
  { text: '项目开销户及办理分公司', value: 2 }
] as const

/** 履约出场人员费用明细行（旧 fields 定义 :372-385 + onAddService :677-689） */
export interface PerformanceOfContractDetailItem {
  /** 出场人姓名 */
  name?: string
  /** 费用标准 */
  standard?: number | string
  /** 机票费用 */
  airFee?: number | string
  /** 火车票费用 */
  trainFee?: number | string
  /** 打车费用 */
  taxiFee?: number | string
  /** 住宿费用 */
  hotelFee?: number | string
  /** 餐费 */
  mealFee?: number | string
  /** 油费 */
  oilFee?: number | string
  /** 其他费用 */
  otherFee?: number | string
  /** 小计（七项费用累加，旧代码为两位小数字符串） */
  subtotal?: number | string
  /** 备注 */
  remark?: string
  /** 行序号（详情回填时后端返回，用于行定位） */
  seqId?: number | string
  /** 流程实例 ID */
  wfInstId?: number | string
  /** 删除标记 */
  deleteMark?: number | string
  /** 创建时间 */
  createTime?: number | string
}

/** 履约出场业务实体（旧 PerformanceOfContract.vue:751-758 组装口径） */
export interface PerformanceOfContractEntity {
  /** 业务流程实例 ID */
  wfInstId?: number | string
  /** 流程编码（旧代码固定写 'PerformanceOfContract'） */
  wfCode?: string
  /** 关联项目 ID */
  projectId?: number | string
  /** 履约事由 */
  cause?: number | string
  /** 履约时间（旧代码未做时间戳转换，原样透传） */
  flowDate?: number | string
  /** 申请日期（旧 getUploadData 中 new Date(undefined).getTime() 经 JSON 序列化为 null） */
  applyDate?: number | string | null
  /** 人员费用明细行 */
  details?: PerformanceOfContractDetailItem[]
}

/** 履约出场表单模型（旧 form 各键，用于详情回填） */
export interface PerformanceOfContractFormEntity {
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
  /** 申请日期 */
  applyDate?: number | string
  /** 申请部门 */
  orgName?: string
  /** 所属企业 ID */
  entId?: number | string
  /** 所属机构 ID */
  orgId?: number | string
  /** 关联项目 ID */
  projectId?: number | string
  /** 关联项目名称 */
  projectName?: string
  /** 履约事由 */
  cause?: number | string
  /** 履约事由名称 */
  causeName?: string
  /** 履约时间 */
  flowDate?: number | string
  /** 总计费用（各行小计汇总） */
  totalCost?: number | string
  /** 备注 */
  note?: string
  /** 创建时间 */
  createTime?: number | string
  /** 完成状态 */
  finishState?: number | string
  /** 完成时间 */
  finishTime?: number | string
}

/** 履约出场详情响应 */
export interface PerformanceOfContractDetailResponse extends FinExpenseDetailEnvelope {
  /** 业务实体（含 details 明细行） */
  performanceOfContract?: PerformanceOfContractEntity & PerformanceOfContractFormEntity
}

/** 履约出场保存/提交载荷 */
export interface PerformanceOfContractSavePayload {
  /** 流程基础信息 */
  wfBaseMsg: WfBaseMsgPayload
  /** 业务实体 */
  performanceOfContract: PerformanceOfContractEntity
  /** 附件列表 */
  attaches?: UploadedFileItem[]
}

/** 履约出场更新（调度前落库）载荷 */
export interface PerformanceOfContractUpdatePayload {
  /** 业务流程实例 ID */
  wfInstId: number | string
  /** 总计费用 */
  totalCost?: number | string
  /** 人员费用明细行 */
  detailList?: PerformanceOfContractDetailItem[]
}

/**
 * 获取履约出场审批详情
 * GET /busi/performanceOfContract/info?wfInstId=
 * 旧前端 PerformanceOfContract.vue:807
 * @backend-debt(BD-350) PerformanceOfContractController 全端点缺权限注解且按 wfInstId 裸读无参与人/租户隔离
 * @backend-debt(BD-355) getInfo 未判空 findEntityByWfInstId 即链式调用 setDetails 存在 NPE 风险
 * @security-debt(SEC-350) GET /busi/performanceOfContract/info 缺失权限注解
 */
export function getPerformanceOfContractApi(
  wfInstId: number | string
): Promise<PerformanceOfContractDetailResponse> {
  return http.get<PerformanceOfContractDetailResponse>('/busi/performanceOfContract/info', {
    wfInstId
  })
}

/**
 * 保存履约出场审批
 * POST /busi/performanceOfContract/save
 * 旧前端 PerformanceOfContract.vue:702
 * @backend-debt(BD-350) doSave 信任请求体 entId 覆写会话租户
 * @backend-debt(BD-355) 明细行与附件先全删再重插且内联 Gson 序列化业务快照
 * @backend-debt(BD-004) 返 64 位雪花主键 wfInstId
 * @backend-debt(BD-008) details 与 attaches 先物理全删后重插
 * @security-debt(SEC-350) POST /busi/performanceOfContract/save 缺失权限注解
 */
export function savePerformanceOfContractApi(
  payload: PerformanceOfContractSavePayload
): Promise<FinExpenseSaveResult> {
  return http.post<FinExpenseSaveResult>('/busi/performanceOfContract/save', payload)
}

/**
 * 更新履约出场审批明细与总计（调度前调用，严格保真 LI-077 先 update 后 finishTask）
 * POST /busi/performanceOfContract/update
 * 旧前端 PerformanceOfContract.vue:782
 * @backend-debt(BD-355) LI-077 两步非原子协议：调度前独立 POST /update，无审批状态与参与人锁、findById 未判空且先物理全删 details 后重插，返回无参 Result.success()
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-007) 写接口返回无参空载荷 OaEmptyResult
 * @backend-debt(BD-008) updateDetail 内部调 saveDetail 无条件物理全删 details 后重插
 * @security-debt(SEC-350) POST /busi/performanceOfContract/update 0 权限注解且无状态锁允许篡改已审履约明细
 */
export function updatePerformanceOfContractApi(
  payload: PerformanceOfContractUpdatePayload
): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/busi/performanceOfContract/update', payload)
}

/**
 * 提交履约出场审批
 * POST /busi/performanceOfContract/submit
 * 旧前端 PerformanceOfContract.vue:794
 * @backend-debt(BD-350) doSave 信任请求体 entId 覆写会话租户
 * @backend-debt(BD-355) 明细行与附件先全删再重插
 * @security-debt(SEC-350) POST /busi/performanceOfContract/submit 缺失权限注解
 */
export function submitPerformanceOfContractApi(
  payload: PerformanceOfContractSavePayload
): Promise<FinExpenseSaveResult> {
  return http.post<FinExpenseSaveResult>('/busi/performanceOfContract/submit', payload)
}
