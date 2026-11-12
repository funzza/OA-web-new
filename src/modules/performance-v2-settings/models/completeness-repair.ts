/**
 * 配置完整性检查的修复跳转路由映射（T-0038 移植）。
 *
 * 移植自旧 `src/views/performance/v2/preflight/completenessGroups.js` 的
 * 路由部分（只读参照 76d3468 基准 :41-72、:113-122、:244-248，行为零改动）。
 *
 * repairRoute 是绝对的 v2 配置叶子路由，与兄弟 v2 页面 push 的完全一致
 * （`/performance/settings/...`）：相对片段会被解析到当前
 * `/performance/settings/preflight` 位置之下，落在不存在的路径上。
 * 其中 `/performance/settings/templates`、`/performance/settings/general`
 * 路由本卡（T-0038）不建：templates 由 T-0041 串行补建，general 由全局
 * 占位路由承接——映射值按旧实现原样保留。
 */

function owns(object: unknown, key: string): boolean {
  return Boolean(object) && Object.prototype.hasOwnProperty.call(object, key)
}

/** 组级修复路由（旧 GROUPS[].repairRoute 的冻结值，键为业务对象组 key） */
export const GROUP_REPAIR_ROUTES: Record<string, string | null> = {
  overall: '/performance/settings/general',
  employee: '/performance/settings/employees',
  department: '/performance/settings/departments',
  dependency: null,
  other: null
}

/**
 * 字段级修复路由（旧 :113-122）：能定位到具体配置页的冻结字段路径，
 * 指向承载该字段编辑的既有配置页，绝对 `/performance/...` 路由。
 */
export const FIELD_REPAIR_ROUTES: Record<string, string> = {
  'employee.templateId': '/performance/settings/templates',
  'employee.personalSchemeId': '/performance/settings/personal-schemes',
  'employee.personalScheme.items': '/performance/settings/personal-schemes',
  'employee.publishGroupId': '/performance/settings/publication-groups',
  'employee.publishGroup.publishers': '/performance/settings/publication-groups',
  'department.schemeId': '/performance/settings/department-schemes',
  'department.scheme.items': '/performance/settings/department-schemes',
  'department.scheme.streakThresholdMonths': '/performance/settings/department-schemes'
}

/**
 * 字段路径首段 → 业务对象组 key（与 completeness-groups.ts 中 GROUPS 的
 * prefixes 为同一份冻结事实，旧 :41-72；本表是拆分后的等价查表形式，
 * 测试对两个文件做一致性行为校验）。
 */
const SEGMENT_GROUP_KEYS: Record<string, string> = {
  settings: 'overall',
  workCalendar: 'overall',
  ownerDecisions: 'overall',
  employee: 'employee',
  department: 'department',
  dependencies: 'dependency'
}

/** 字段路径所属的业务对象组 key（旧 groupKeyForPath 的等价判定）。 */
export function groupKeyForRepair(path: unknown): string {
  const segment = typeof path === 'string' && path ? path.split('.')[0] : ''
  if (!segment) return 'other'
  return owns(SEGMENT_GROUP_KEYS, segment) ? SEGMENT_GROUP_KEYS[segment] : 'other'
}

/** 修复某字段路径的既有配置页（旧 :245-248）：字段级优先，组级回退。 */
export function repairRouteForPath(path: unknown): string | null {
  if (typeof path === 'string' && owns(FIELD_REPAIR_ROUTES, path)) {
    return FIELD_REPAIR_ROUTES[path]
  }
  const route = GROUP_REPAIR_ROUTES[groupKeyForRepair(path)]
  return route === undefined ? null : route
}
