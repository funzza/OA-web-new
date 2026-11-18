/**
 * 绩效汇总表纯逻辑（T-0037 result-progress 组）
 *
 * 对照旧 src/views/performance/resultManagement/Summary.vue（只读基准 76d3468）：
 * - columnDefs computed :152-157（getSummaryColumnDefs 输出 ag-grid colDef）→
 *   toSummaryTableColumns（LI-119/D6.6 ag-grid→el-table 转换层）
 * - 批次评价方式切换 :176-182 → resolveBatchEvaluationType
 * - 薪酬权限 :144-149（String(roleId) ∈ {'1','2'}）→ hasSalaryAuthFor
 *   （LI-014：仅前端隐藏列，薪酬数据仍随接口返回到浏览器，仅作展示层显隐）
 * - 查询参数 :167-173 / 导出参数 :189-196 → buildSummaryParams / buildExportParams
 */
import {
  EVALUATION_TYPE,
  isGradeEvaluationType,
  type EvaluationTypeItemLike,
  type SummaryColumnDef
} from '@/modules/performance-shared'

/** el-table 列配置（由共享层 ag-grid colDef 转换而来，LI-119/D6.6） */
export interface SummaryTableColumn {
  prop: string
  label: string
  width: number
  /** 旧 defaultColDef.sortable=true（Summary.vue:124），全部本地排序 */
  sortable: true
}

/** ag-grid colDef {headerName,field,width} → el-table 列配置 {prop,label,width} */
export function toSummaryTableColumns(defs: SummaryColumnDef[]): SummaryTableColumn[] {
  return defs.map((def) => ({
    prop: def.field,
    label: def.headerName,
    width: def.width,
    sortable: true
  }))
}

/**
 * 批次主导评价方式（旧 :176-182）：返回数据中存在等级制员工 → 等级制列，
 * 否则（含空数据）回落分数制。
 */
export function resolveBatchEvaluationType(rows: EvaluationTypeItemLike[]): number {
  if (rows && rows.length > 0 && rows.some((row) => isGradeEvaluationType(row))) {
    return EVALUATION_TYPE.GRADE
  }
  return EVALUATION_TYPE.SCORE
}

/**
 * 薪酬列权限（旧 :144-149）：String(roleId) ∈ {'1','2'}（管理员/HR）。
 * SECURITY NOTE（LI-014 裁定保留）：此处仅前端隐藏列，薪酬数据仍随
 * /performance/result/getSummaryByOrg 返回到浏览器，后端字段级权限缺口
 * 已另行登记维护任务，不在本卡改动接口契约。
 */
export function hasSalaryAuthFor(roleId: unknown): boolean {
  if (roleId === null || roleId === undefined) return false
  const SALARY_ALLOWED_ROLES = ['1', '2'] // 管理员(1) 和 HR(2)
  return SALARY_ALLOWED_ROLES.includes(String(roleId))
}

/** 汇总查询参数（旧 getPerformanceResultSummaryByOrg :167-173）：monthYear 仅在选择月份时携带 */
export function buildSummaryParams(
  orgId: number | string,
  selectedMonth: string
): { orgId: number | string; monthYear?: string } {
  const params: { orgId: number | string; monthYear?: string } = { orgId }
  if (selectedMonth) {
    params.monthYear = selectedMonth
  }
  return params
}

/** 导出参数（旧 exportSummaryByOrg :189-196）：未选部门时 orgId 传空字符串 */
export function buildExportParams(
  selectedOrgId: number | string | null | undefined,
  selectedMonth: string
): { orgId: number | string; monthYear?: string } {
  const params: { orgId: number | string; monthYear?: string } = { orgId: selectedOrgId ?? '' }
  if (selectedMonth) {
    params.monthYear = selectedMonth
  }
  return params
}
