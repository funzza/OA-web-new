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

/**
 * 获取下属绩效考核列表。POST /performance/result/getSubordinatePerformanceAssessmentList
 * @backend-debt(BD-628) PerformanceResultController.java:99-116 读端点误用 POST 且信任请求体 evaluatorStaffId
 * @security-debt(SEC-627) PerformanceResultController 全 12 端点缺失 @RequiresPermissions
 */
export function getSubordinatePerformanceAssessmentList(
  data: SubordinateAssessmentListParams
): Promise<SubordinateAssessmentItem[]> {
  return http.post<SubordinateAssessmentItem[]>(
    '/performance/result/getSubordinatePerformanceAssessmentList',
    data
  )
}

/**
 * 检查当期是否已报送。POST /performance/result/checkCurrentDateSubmission
 * @backend-debt(BD-628) PerformanceResultController.java:147-160 纯读检查误用 POST + Map<String,Object>
 * @security-debt(SEC-627) 缺失 @RequiresPermissions
 */
export function checkCurrentDateSubmission(data: CheckSubmissionParams): Promise<boolean> {
  return http.post<boolean>('/performance/result/checkCurrentDateSubmission', data)
}

/**
 * 报送当期绩效考核结果（data 为提示文案，Score.vue:239）。POST /performance/result/submitCurrentPeriodPerformance
 * @backend-debt(BD-628) PerformanceResultController.java:121-142 入参 Map<String,Object> 且返无参 Result.success() 空串 ""（BD-001/BD-007）
 * @security-debt(SEC-627) 缺失 @RequiresPermissions
 */
export function submitCurrentPeriodPerformance(
  data: SubmitCurrentPeriodParams
): Promise<string | null> {
  return http.post<string | null>('/performance/result/submitCurrentPeriodPerformance', data)
}

/**
 * 获取考核人月度绩效数据（data 可能是 string 业务提示，见 types.ts）。
 * POST /performance/result/getEmployeeMonthlyPerformanceByExaminer
 * @backend-debt(BD-628) PerformanceResultController.java:162-187 无数据时把中文提示串塞入 Result.success(String) 造成 data 多态漂移（BD-007）
 * @security-debt(SEC-627) 缺失 @RequiresPermissions
 */
export function getEmployeeMonthlyPerformanceByExaminer(
  data: ExaminerMonthlyParams
): Promise<MonthlyPerformanceResult> {
  return http.post<MonthlyPerformanceResult>(
    '/performance/result/getEmployeeMonthlyPerformanceByExaminer',
    data
  )
}

/**
 * 获取考核人年度绩效数据（data 可能是 string 业务提示或按员工行数组）。
 * POST /performance/result/getEmployeeYearPerformanceByExaminer
 * @backend-debt(BD-628) PerformanceResultController.java:243-263 无数据时把中文提示串塞入 Result.success(String) 造成 data 多态漂移（BD-007）
 * @security-debt(SEC-627) 缺失 @RequiresPermissions
 */
export function getEmployeeYearPerformanceByExaminer(
  data: ExaminerYearlyParams
): Promise<AnnualPerformanceResult> {
  return http.post<AnnualPerformanceResult>(
    '/performance/result/getEmployeeYearPerformanceByExaminer',
    data
  )
}

/**
 * 分页查询员工考核结果（统一查询）。POST /performance/result/pageEmployeeAssessmentResult
 * @backend-debt(BD-628) PerformanceResultController.java:402-532 纯读分页误用 POST 且内存聚合排序分页（BD-005/BD-006）
 * @security-debt(SEC-627) 缺失 @RequiresPermissions
 */
export function pageEmployeeAssessmentResult(
  data: PageEmployeeAssessmentResultParams
): Promise<EmployeeAssessmentResultPage> {
  return http.post<EmployeeAssessmentResultPage>(
    '/performance/result/pageEmployeeAssessmentResult',
    data
  )
}

/**
 * 获取部门绩效考核成绩汇总。POST /performance/result/getSummaryByOrg
 * @backend-debt(BD-628) PerformanceResultController.java:724-727 动态 Map 裸返全员薪酬与绩效敏感列（LI-014）
 * @security-debt(SEC-627) 缺失 @RequiresPermissions 与服务端列级 RBAC 裁剪
 */
export function getSummaryByOrg(data: SummaryByOrgParams): Promise<SummaryByOrgItem[]> {
  return http.post<SummaryByOrgItem[]>('/performance/result/getSummaryByOrg', data)
}

/* ==================== 导出下载（LI-119：Blob 鉴权下载，token 走请求头） ==================== */

/**
 * 部门绩效考核成绩汇总导出。
 * GET /performance/result/exportSummaryByOrg，query 参数 {orgId, monthYear?}
 * 与旧 Summary.vue:192-201 一致（monthYear 仅在选择月份时携带）。
 * @backend-debt(BD-628) PerformanceResultController.java:730-731 全列导出未做列级裁剪与公式注入转义（LI-014）
 * @security-debt(SEC-627) 缺失 @RequiresPermissions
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
 * @backend-debt(BD-628) PerformanceResultController.java:190-191 路径首字母大写命名不规范且缺公式转义
 * @security-debt(SEC-627) 缺失 @RequiresPermissions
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
 * @backend-debt(BD-628) PerformanceResultController.java:267-268 与月度导出路径大小写分裂且缺公式转义
 * @security-debt(SEC-627) 缺失 @RequiresPermissions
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
