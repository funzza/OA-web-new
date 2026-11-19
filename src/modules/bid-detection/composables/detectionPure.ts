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
 * 空串防御：旧 detail.vue:402 为 reportState === 0 严格判等，后端 Jackson2Object
 * 会把 null 序列化为空串，严禁裸写 Number(reportState) === 0（'' 会被转成 0 误落加强分支），
 * 必须显式判空后再比较
 */
export function buildFinishSubjectConfirmMessage(reportState: unknown): string {
  const unFinishReportMsg =
    '该类别下没有已通过审核的检测报告，结束后将无法继续提交该项目下该类别检测合同审批流程，请确认是否结束该检测服务'
  const finishReportMsg =
    '结束后将无法继续提交该项目下该类别检测合同审批流程，请确认是否结束该检测服务'
  const noPassedReport = reportState !== '' && reportState != null && Number(reportState) === 0
  return noPassedReport ? unFinishReportMsg : finishReportMsg
}

/* ------------------------------------------------------------------ */
/* 四、空串防御与判空纯函数（AGENTS.md §4-4：后端 null -> "" 隐形陷阱）      */
/* ------------------------------------------------------------------ */

/**
 * 状态旗标判等（是否已结束 / 是否已有通过审核的报告）
 * 旧 index.vue:85-86,90 与 detail.vue:119-120,124,129 均为严格判等；
 * 后端 Jackson2Object 全局把 null 序列化为空串，故必须先显式跳过空串与空值，
 * 严禁裸写 Number(val) === 1（'' 会被转成 0）或 val ?? fallback（'' 不触发 ??）
 */
function isStateFlagOn(value: unknown): boolean {
  return value !== '' && value != null && Number(value) === 1
}

/** 检测项目是否已结束（列表「结束项目」禁用与项目状态文案，旧 index.vue:85-86/90） */
export function isDetectionProjectFinished(value: unknown): boolean {
  return isStateFlagOn(value)
}

/** 检测科目是否已结束（科目面板「结束」禁用，旧 detail.vue:119-120/129） */
export function isSubjectFinished(value: unknown): boolean {
  return isStateFlagOn(value)
}

/** 检测科目是否已有通过审核的报告（旧 detail.vue:124：reportState === 1 才显示「查看报告」） */
export function isSubjectReportPassed(value: unknown): boolean {
  return isStateFlagOn(value)
}

/**
 * 主键 / 外键 / 附件 id 判空取真值（分页与主键判空）
 * 后端 Jackson2Object 全局把 null 序列化为空串，空串与 null/undefined 一律视为空值；
 * 返回 null 表示空值（调用方据此跳过请求，避免把 '' 当成 0 或主键下发），
 * 非空时原样保留数字或字符串形态（接口契约零擅改）
 */
export function pickIdValue(value: unknown): number | string | null {
  if (value === '' || value === null || value === undefined) return null
  return typeof value === 'number' ? value : String(value)
}

/**
 * 筛选条件写入归一：Element Plus 清除下拉 / 日期控件时下发 null 或 undefined，
 * 统一归一为空串，保证查询载荷与旧前端 obj2String（util.js:633-638）同形——
 * 键恒在且空值以空串提交，切换条件 / 清空时不留 null 脏状态
 */
export function normalizeDetectionFilterValue(value: unknown): string {
  return value === null || value === undefined ? '' : String(value)
}

/** 分页总数判空（Jackson null -> ""；空值按 0 条处理，严禁裸写 Number(val)） */
export function toPageTotal(value: unknown): number {
  return value !== '' && value != null ? Number(value) : 0
}

/**
 * 分页列表判空（Jackson null -> ""：空串与 null/undefined 一律按空数组处理，
 * 严禁只写 val ?? fallback——空串不会触发 ??）
 */
export function toRecordList<T>(value: T[] | string | null | undefined): T[] {
  return Array.isArray(value) ? value : []
}
