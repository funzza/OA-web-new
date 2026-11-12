/**
 * 绩效结果域接口（任务卡 T-0037「地基」分组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/api/performance.js:241-357（result 域）
 * - 调用方：Score.vue:173-191（列表/报送检查）、Result.vue:624-700（月/年度
 *   绩效）、Summary.vue:170-205（汇总与导出）、EmployeeAssessmentResult.vue:279-283
 *   （统一分页）、progressManagement/Detail.vue:133-139（进度详情复用列表接口）。
 *
 * LI-119/LI-015：旧 exportSummaryByOrg / EmployeeMonthlyPerformanceByExaminerDownload /
 * employeeAnnualPerformanceByExaminerDownload 三个导出为 window.open 拼接
 * token 查询串（旧 api/performance.js:329-357，该三处封装在全仓无调用方由
 * 页面内联重复实现），新仓统一改走 src/core/http 的 Blob 鉴权下载
 * （token 经请求拦截器注入请求头，严禁再拼进 URL query）。
 */

import { downloadAndSaveBlob, http } from '@/core/http'
import type {
  AnnualPerformanceResult,
  CheckSubmissionParams,
  EmployeeAssessmentResultPage,
  ExaminerMonthlyParams,
  ExaminerYearlyParams,
  MonthlyPerformanceResult,
  PageEmployeeAssessmentResultParams,
  SubordinateAssessmentListParams,
  SubordinateAssessmentItem,
  SummaryByOrgItem,
  SummaryByOrgParams,
  SubmitCurrentPeriodParams
} from './types'

/** 获取下属绩效考核列表。POST /performance/result/getSubordinatePerformanceAssessmentList */
export function getSubordinatePerformanceAssessmentList(
  data: SubordinateAssessmentListParams
): Promise<SubordinateAssessmentItem[]> {
  return http.post('/performance/result/getSubordinatePerformanceAssessmentList', data)
}

/** 检查当期是否已报送。POST /performance/result/checkCurrentDateSubmission */
export function checkCurrentDateSubmission(data: CheckSubmissionParams): Promise<boolean> {
  return http.post('/performance/result/checkCurrentDateSubmission', data)
}

/** 报送当期绩效考核结果（data 为提示文案，Score.vue:239）。POST /performance/result/submitCurrentPeriodPerformance */
export function submitCurrentPeriodPerformance(
  data: SubmitCurrentPeriodParams
): Promise<string | null> {
  return http.post('/performance/result/submitCurrentPeriodPerformance', data)
}

/**
 * 获取考核人月度绩效数据（data 可能是 string 业务提示，见 types.ts）。
 * POST /performance/result/getEmployeeMonthlyPerformanceByExaminer
 */
export function getEmployeeMonthlyPerformanceByExaminer(
  data: ExaminerMonthlyParams
): Promise<MonthlyPerformanceResult> {
  return http.post('/performance/result/getEmployeeMonthlyPerformanceByExaminer', data)
}

/**
 * 获取考核人年度绩效数据（data 可能是 string 业务提示或按员工行数组）。
 * POST /performance/result/getEmployeeYearPerformanceByExaminer
 */
export function getEmployeeYearPerformanceByExaminer(
  data: ExaminerYearlyParams
): Promise<AnnualPerformanceResult> {
  return http.post('/performance/result/getEmployeeYearPerformanceByExaminer', data)
}

/** 分页查询员工考核结果（统一查询）。POST /performance/result/pageEmployeeAssessmentResult */
export function pageEmployeeAssessmentResult(
  data: PageEmployeeAssessmentResultParams
): Promise<EmployeeAssessmentResultPage> {
  return http.post('/performance/result/pageEmployeeAssessmentResult', data)
}

/** 获取部门绩效考核成绩汇总。POST /performance/result/getSummaryByOrg */
export function getSummaryByOrg(data: SummaryByOrgParams): Promise<SummaryByOrgItem[]> {
  return http.post('/performance/result/getSummaryByOrg', data)
}

/* ==================== 导出下载（LI-119：Blob 鉴权下载，token 走请求头） ==================== */

/**
 * 部门绩效考核成绩汇总导出。
 * GET /performance/result/exportSummaryByOrg，query 参数 {orgId, monthYear?}
 * 与旧 Summary.vue:192-201 一致（monthYear 仅在选择月份时携带）。
 */
export function exportSummaryByOrg(params: {
  orgId: number | string
  monthYear?: string
}): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob(
    '/performance/result/exportSummaryByOrg',
    params,
    '部门绩效考核成绩汇总'
  )
}

/**
 * 考核人月度绩效数据导出。
 * GET /performance/result/EmployeeMonthlyPerformanceByExaminerDownload（路径大小写与旧一致），
 * query 参数 {year, month} 与旧 Result.vue:456-466 一致。
 */
export function downloadEmployeeMonthlyPerformance(params: {
  year: number | string
  month: number | string
}): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob(
    '/performance/result/EmployeeMonthlyPerformanceByExaminerDownload',
    params,
    '员工月度绩效考核数据'
  )
}

/**
 * 考核人年度绩效数据导出。
 * GET /performance/result/employeeAnnualPerformanceByExaminerDownload，
 * query 参数 {year} 与旧 Result.vue:469-477 一致。
 */
export function downloadEmployeeAnnualPerformance(params: {
  year: number | string
}): Promise<{ blob: Blob; filename: string }> {
  return downloadAndSaveBlob(
    '/performance/result/employeeAnnualPerformanceByExaminerDownload',
    params,
    '员工年度绩效考核数据'
  )
}
