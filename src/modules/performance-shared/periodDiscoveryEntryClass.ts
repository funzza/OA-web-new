/**
 * 绩效 V2 周期发现 entryClass 路由表（T-0035 移植）
 *
 * 移植自旧 `src/views/performance/v2/shared/periodDiscoveryEntryClass.js`
 * （只读参照 76d3468 基准，90 行，行为零改动）。
 *
 * 单一 GET /periods/discover 端点服务三类入口；共享周期 mixin 从页面路由
 * 解析类别，使请求携带 ?entryClass=HANDLING|HISTORY|CONFIG 而不依赖后端
 * COMPAT 联合负载。下方路径表冻结（CYCLE-NATURAL-ROLLING-CORRECTION §2.3 /
 * PR-7）：/performance/ 下每个 v2 mixin 页面均在此归类。
 *
 * 未归类路径解析为 null，调用方省略 entryClass（后端回退 COMPAT）——
 * 严禁为未归类页面猜测 HANDLING，严禁从时钟推导 entry class。
 */

export const PERIOD_ENTRY_CLASS = {
  CONFIG: 'CONFIG',
  HANDLING: 'HANDLING',
  HISTORY: 'HISTORY'
} as const

export type PeriodEntryClass = (typeof PERIOD_ENTRY_CLASS)[keyof typeof PERIOD_ENTRY_CLASS]

const PARENT = '/performance/'

const ENTRY_CLASS_PATHS: Record<string, string[]> = {
  CONFIG: [
    'settings/general',
    'settings/templates',
    'settings/personal-schemes',
    'settings/department-schemes',
    'settings/employees',
    'settings/departments',
    'settings/publication-groups',
    'settings/preflight'
  ],
  HANDLING: [
    'my/report',
    'evaluator/score',
    'department/mutual',
    'department/final',
    'results/publication',
    'scores/withdraw',
    'department/mutual-withdraw',
    'assignment/employee-replace',
    'assignment/department-replace'
  ],
  HISTORY: [
    'my/result',
    'results',
    'summaries',
    'progress',
    'employee/objections',
    'department/official',
    'department/history'
  ]
}

/**
 * 表项精确覆盖其路由与更深层子段（如 settings/employees 也覆盖
 * settings/employees/:staffId），仅共享前缀的路径不匹配。
 */
function pathMatchesEntry(path: string, prefix: string): boolean {
  return path === PARENT + prefix || path.indexOf(PARENT + prefix + '/') === 0
}

/**
 * 解析 v2 页面路径的 discover entryClass。
 * @param path - this.$route.path，如 '/performance/settings/templates'
 * @returns HANDLING | HISTORY | CONFIG；未归类时返回 null
 *   （调用方省略 entryClass → 后端 COMPAT）
 */
export function entryClassForPath(path: string | null | undefined): PeriodEntryClass | null {
  let className: string
  if (!path || typeof path !== 'string' || path.indexOf(PARENT) !== 0) return null
  for (className in ENTRY_CLASS_PATHS) {
    if (
      Object.prototype.hasOwnProperty.call(ENTRY_CLASS_PATHS, className) &&
      ENTRY_CLASS_PATHS[className].some((prefix) => pathMatchesEntry(path, prefix))
    ) {
      return className as PeriodEntryClass
    }
  }
  return null
}

/** 旧 default 汇总导出对象（:87-90，保形以降低差分审查噪音） */
export const periodDiscoveryEntryClass = {
  PERIOD_ENTRY_CLASS,
  entryClassForPath
}
