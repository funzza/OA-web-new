/**
 * 绩效报送进度域接口（任务卡 T-0037「地基」分组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/api/performance.js:450-459（progress 域）
 * - 调用方：progressManagement/Index.vue:198-202（orgParams 分页查询）。
 */

import { http } from '@/core/http'
import type { ExaminerProgressPage, ExaminerProgressParams } from './types'

/**
 * 获取考核负责人列表（按部门分页，state 1 已完成 / 0 未完成）。POST /performance/progress/getExaminer
 * @backend-debt(BD-630) PerformanceProgressController.java:35-87 读分页误用 POST + Map<String,Object>（且同控制器详情端点为空实现 BD-014）
 * @security-debt(SEC-627) PerformanceProgressController 缺失 @RequiresPermissions
 */
export function getExaminer(data: ExaminerProgressParams): Promise<ExaminerProgressPage> {
  return http.post<ExaminerProgressPage>('/performance/progress/getExaminer', data)
}
