/**
 * 报送进度纯逻辑（T-0037 result-progress 组）
 *
 * 对照旧 src/views/performance/progressManagement/Index.vue 与 Detail.vue
 * （只读基准 76d3468）：
 * - Index.vue orgParamData :69-74 → createProgressQueryForm
 * - Detail.vue query.param 解析 :116（旧直接 JSON.parse 缺参抛错中断渲染）
 *   → parseProgressParam（安全解析，失败返回 null 保持空白展示等价）
 * - Detail.vue assemblyParameter :123-130 → resolveExaminerParam
 * - Detail.vue 模板三态文案 :28-45 → displayEmployeeFillIn / displayLeaderFillIn /
 *   displayCycleLabel
 * - Detail.vue 停用过滤 :137 → filterActiveSubordinates
 */
import type {
  ExaminerProgressItem,
  ExaminerProgressParams,
  SubordinateAssessmentItem
} from '@/api/performance-v1'

/** 进度查询参数初始值（旧 Index.vue orgParamData :69-74） */
export function createProgressQueryForm(): ExaminerProgressParams {
  return { pageNo: 1, pageSize: 10, orgId: '', state: '' }
}

/**
 * 解析路由 query.param（旧 Detail.vue :116 直接 JSON.parse，缺参/坏参抛错中断
 * 整个 mounted；新仓安全解析：失败返回 null，视图保持空白展示，可观察行为一致）。
 */
export function parseProgressParam(raw: unknown): ExaminerProgressItem | null {
  if (typeof raw !== 'string' || raw === '') return null
  try {
    const parsed: unknown = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as ExaminerProgressItem
    }
    return null
  } catch {
    return null
  }
}

/** 摘要字段形状（旧 Detail.vue data 定义 :93-97 与 assemblyParameter :123-130） */
export interface ExaminerSummary {
  examinerName: string | number
  performanceEnableCount: string | number
  stateDesc: string
  evaluatorStaffId: string | number
}

/** 组装摘要字段（旧 assemblyParameter :123-130；state 真值已完成否则未完成） */
export function resolveExaminerParam(params: ExaminerProgressItem | null): ExaminerSummary {
  if (!params) {
    return {
      examinerName: '',
      performanceEnableCount: '',
      stateDesc: '未完成',
      evaluatorStaffId: ''
    }
  }
  return {
    examinerName: (params.examinerName ?? '') as string | number,
    performanceEnableCount: (params.performanceEnableCount ?? '') as string | number,
    stateDesc: params.state ? '已完成' : '未完成',
    // 原样透传 examinerId（不做字符串化，保持 POST body 值类型与旧一致）
    evaluatorStaffId: (params.examinerId ?? '') as string | number
  }
}

/** 员工填报列三态文案（旧 Detail.vue 模板 :28-33） */
export function displayEmployeeFillIn(item: SubordinateAssessmentItem): string {
  if (item.disableAssessment == 1) return '已停用'
  if (item.formId == '') return '未配置考核表'
  if (item.employeeFormState == 1) return `已于${item.employeeFormFillInTime ?? ''}填写`
  return '否'
}

/** 是否已打分列文案（旧 :40-45） */
export function displayLeaderFillIn(item: SubordinateAssessmentItem): string {
  if (item.disableAssessment == 1) return '已停用'
  if (item.formId == '') return '未配置考核表'
  if (item.leaderFormFillInTime == '') return '否'
  return `已于${item.leaderFormFillInTime ?? ''}打分`
}

/** 考核周期文案（旧 :35-38：== 1 季度考核，否则月度考核） */
export function displayCycleLabel(cycle: unknown): string {
  return cycle == 1 ? '季度考核' : '月度考核'
}

/** 停用行过滤（旧 Detail.vue :137：Number(disableAssessment) !== 1） */
export function filterActiveSubordinates<T extends SubordinateAssessmentItem>(
  list: T[] | null | undefined
): T[] {
  return (Array.isArray(list) ? list : []).filter((item) => Number(item.disableAssessment) !== 1)
}

/**
 * 「查看」按钮是否禁用（旧 Index.vue:36 `:disabled="data.item.enableNumber == 0"`）。
 * 防御后端缺失该键（undefined）、null 或 Jackson2Object null->"" 空串被 Number()
 * 强转为 0 导致误禁用；仅数值 0 / '0' 时禁用。
 */
export function isProgressDetailDisabled(
  enableNumber: ExaminerProgressItem['enableNumber']
): boolean {
  if (enableNumber === '' || enableNumber == null) return false
  if (typeof enableNumber === 'string' && enableNumber.trim() === '') return false
  return Number(enableNumber) === 0
}
