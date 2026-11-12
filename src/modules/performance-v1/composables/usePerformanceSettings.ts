/**
 * 绩效考核总体设置读取 composable（任务卡 T-0037「地基」分组）
 *
 * 封装 GET /performance/setting/getSettingsExtend（旧 7 个 V1 页面各自
 * httpCall.get 内联调用，见旧 Report.vue:333、Score.vue:196、EmployeeSetting.vue:354、
 * DepartmentSetting.vue:235、MutualEvaluation.vue:167、SelfEvaluation.vue:48、
 * Scoring.vue:259），字段取值逐一对照上述旧页赋值语句。
 *
 * 注意开关语义差异：部门互评/自评/打分三页把布尔开关当"启用"判断
 * （false 即停用），EmployeeConfigDetail/EmployeeSetting 同理；本 composable
 * 以 computed 布尔暴露，页面模板按旧可观察行为使用。
 */

import { computed, ref, type ComputedRef, type Ref } from 'vue'
import { getSettingsExtend } from '@/api/performance-v1'
import type { PerformanceSettingsExtend } from '@/api/performance-v1'

export interface UsePerformanceSettingsReturn {
  /** 原始设置对象（未加载前为 null） */
  settings: Ref<PerformanceSettingsExtend | null>
  /** 拉取扩展设置并回填 settings */
  loadPerformanceSettings: () => Promise<PerformanceSettingsExtend>
  enableEmployeePerformance: ComputedRef<boolean>
  enableManagerPerformance: ComputedRef<boolean>
  enableDepartmentPerformance: ComputedRef<boolean>
  enableDepartmentSelfEvaluation: ComputedRef<boolean>
  enableDepartmentMutualEvaluation: ComputedRef<boolean>
  enableSkipSelfEvaluationEmployee: ComputedRef<boolean>
  enableSkipSelfEvaluationManager: ComputedRef<boolean>
  employeeReportDeadline: ComputedRef<string | undefined>
  employeeSubmissionDeadline: ComputedRef<string | undefined>
  managerReportDeadline: ComputedRef<string | undefined>
  managerSubmissionDeadline: ComputedRef<string | undefined>
}

export function usePerformanceSettings(): UsePerformanceSettingsReturn {
  const settings = ref<PerformanceSettingsExtend | null>(null)

  async function loadPerformanceSettings(): Promise<PerformanceSettingsExtend> {
    const data = await getSettingsExtend()
    settings.value = data ?? {}
    return settings.value
  }

  const enableEmployeePerformance = computed(() =>
    Boolean(settings.value?.enableEmployeePerformance)
  )
  const enableManagerPerformance = computed(() => Boolean(settings.value?.enableManagerPerformance))
  const enableDepartmentPerformance = computed(() =>
    Boolean(settings.value?.enableDepartmentPerformance)
  )
  const enableDepartmentSelfEvaluation = computed(() =>
    Boolean(settings.value?.enableDepartmentSelfEvaluation)
  )
  const enableDepartmentMutualEvaluation = computed(() =>
    Boolean(settings.value?.enableDepartmentMutualEvaluation)
  )
  const enableSkipSelfEvaluationEmployee = computed(() =>
    Boolean(settings.value?.enableSkipSelfEvaluationEmployee)
  )
  const enableSkipSelfEvaluationManager = computed(() =>
    Boolean(settings.value?.enableSkipSelfEvaluationManager)
  )
  const employeeReportDeadline = computed(() => settings.value?.employeeReportDeadline)
  const employeeSubmissionDeadline = computed(() => settings.value?.employeeSubmissionDeadline)
  const managerReportDeadline = computed(() => settings.value?.managerReportDeadline)
  const managerSubmissionDeadline = computed(() => settings.value?.managerSubmissionDeadline)

  return {
    settings,
    loadPerformanceSettings,
    enableEmployeePerformance,
    enableManagerPerformance,
    enableDepartmentPerformance,
    enableDepartmentSelfEvaluation,
    enableDepartmentMutualEvaluation,
    enableSkipSelfEvaluationEmployee,
    enableSkipSelfEvaluationManager,
    employeeReportDeadline,
    employeeSubmissionDeadline,
    managerReportDeadline,
    managerSubmissionDeadline
  }
}
