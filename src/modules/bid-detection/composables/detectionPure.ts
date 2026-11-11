/**
 * 检测业务管理模块纯函数（任务卡 T-0030 · 检测域部分）
 * 逻辑与视图分离（AGENTS.md §6）：状态文案、查询参数组装、导出参数、
 * 完结确认文案等全部下沉于此，便于单测。
 * 投标域与通用纯函数见同目录 useBidDetectionPure.ts。
 *
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/detectionServiceManagement/index.vue:80-100,135-144,262-286
 * - src/views/detectionServiceManagement/detail.vue:118-130,333-376,396-407
 */

import type {
  LabCcListParams,
  LabCcReportDetailParams,
  LabCcReportListParams,
  LabCcSubjectParams
} from '@/api/bid-detection'
import type { DetectionListQuery } from '../types'

/* ------------------------------------------------------------------ */
/* 一、状态文案                                                         */
/* ------------------------------------------------------------------ */

/** 合同类别（旧 index.vue:92-96：空串展示 '/'、0 合同、1 委托单） */
export function detectionContractTypeText(value: unknown): string {
  if (value === '' || value === null || value === undefined) return '/'
  if (Number(value) === 0) return '合同'
  if (Number(value) === 1) return '委托单'
  return String(value)
}

/** 业务状态（旧 index.vue:84-87：0 进行中、1 已结束，空值不渲染） */
export function detectionProjectFinishStateText(value: unknown): string {
  if (value === '' || value === null || value === undefined) return ''
  if (Number(value) === 1) return '已结束'
  if (Number(value) === 0) return '进行中'
  return ''
}

/** 业务负责人空值展示（旧 index.vue:80-83：空串展示 '/'） */
export function detectionLeaderText(value: unknown): string {
  return value === '' || value === null || value === undefined ? '/' : String(value)
}

/** 合同签订时间空值展示（旧 index.vue:97-100：空串展示 '/'） */
export function detectionDateContractText(value: unknown): string {
  return value === '' || value === null || value === undefined ? '/' : String(value)
}

/** 检测科目状态（旧 detail.vue:118-121：0 进行中、1 已结束，空值不渲染） */
export function subjectFinishStateText(value: unknown): string {
  if (value === '' || value === null || value === undefined) return ''
  if (Number(value) === 1) return '已结束'
  if (Number(value) === 0) return '进行中'
  return ''
}

/* ------------------------------------------------------------------ */
/* 二、查询与导出参数组装                                               */
/* ------------------------------------------------------------------ */

/**
 * 组装检测项目列表查询参数
 * 对照旧 index.vue:135-144（paramDate）与 :225（post /busi/lab/getList）
 */
export function buildDetectionListQuery(query: DetectionListQuery): LabCcListParams {
  return {
    projectName: query.projectName,
    projectLeader: query.projectLeader,
    contractType: query.contractType,
    projectFinishState: query.projectFinishState,
    dateContractBegin: query.dateContractBegin,
    dateContractEnd: query.dateContractEnd,
    pageNo: query.pageNo,
    pageSize: query.pageSize
  }
}

/**
 * 组装导出参数（对照旧 index.vue:279-286：obj2String(this.param) 全量参数，含分页）
 * LI-109④：改走带鉴权头的 Blob 下载，参数键与旧逐字一致
 */
export function buildDetectionExportParams(query: DetectionListQuery): LabCcListParams {
  return buildDetectionListQuery(query)
}

/**
 * 组装检测科目查询参数
 * 对照旧 detail.vue:346-350：以 projectId = wfInstId 传参、不带分页参数（原样保留）
 */
export function buildDetectionSubjectQuery(wfInstId: number | string): LabCcSubjectParams {
  return { projectId: wfInstId }
}

/**
 * 组装报告明细列表查询参数（项目维度）
 * 对照旧 detail.vue:333-336：以 projectId = wfInstId 传参、不带分页参数（原样保留）
 */
export function buildReportDetailQuery(wfInstId: number | string): LabCcReportDetailParams {
  return { projectId: wfInstId }
}

/**
 * 组装报告用印记录查询参数（科目维度）
 * 对照旧 detail.vue:359-364：subjectId 传参、不带分页参数（原样保留）
 */
export function buildReportListQuery(subjectId: number | string): LabCcReportListParams {
  return { subjectId }
}

/* ------------------------------------------------------------------ */
/* 三、确认文案（复刻旧 index.vue:272 与 detail.vue:398-399）              */
/* ------------------------------------------------------------------ */

/** 结束项目确认文案（旧 index.vue:272） */
export function buildFinishProjectConfirmMessage(): string {
  return '结束后将无法继续提交该项目下检测合同审批流程'
}

/**
 * 结束科目确认文案（旧 detail.vue:396-407）
 * reportState 为 0（无已通过审核报告）时使用加强提示文案
 */
export function buildFinishSubjectConfirmMessage(reportState: unknown): string {
  const unFinishReportMsg =
    '该类别下没有已通过审核的检测报告，结束后将无法继续提交该项目下该类别检测合同审批流程，请确认是否结束该检测服务'
  const finishReportMsg =
    '结束后将无法继续提交该项目下该类别检测合同审批流程，请确认是否结束该检测服务'
  return Number(reportState) === 0 ? unFinishReportMsg : finishReportMsg
}
