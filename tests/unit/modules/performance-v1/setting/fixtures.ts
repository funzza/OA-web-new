/**
 * T-0037 settings 组单测 fixture
 * 全局启用开关默认全开（GET /performance/setting/getSettingsExtend 的 data 载荷），
 * 各用例按需覆盖单个开关。字段口径见 src/api/performance-v1/types.ts
 * PerformanceSettingsExtend。
 */

import type { PerformanceSettingsExtend } from '@/api/performance-v1'

export const performanceSharedSettingsExtend: PerformanceSettingsExtend = {
  enableEmployeePerformance: true,
  enableManagerPerformance: true,
  enableDepartmentPerformance: true,
  enableDepartmentSelfEvaluation: true,
  enableDepartmentMutualEvaluation: true,
  enableSkipSelfEvaluationEmployee: false,
  enableSkipSelfEvaluationManager: false
}
