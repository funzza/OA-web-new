/**
 * 配置完整性检查的业务对象展示模型：分组、五格汇总与文案映射（T-0038
 * 移植；修复跳转路由映射拆分至 ./completeness-repair）。
 *
 * 移植自旧 `src/views/performance/v2/preflight/completenessGroups.js`
 * （只读参照 76d3468 基准，463 行，行为零改动；路由表见 completeness-repair.ts）。
 *
 * 完整性响应只暴露稳定、脱敏的事实（backend PR #177 保持该信封不变）：
 *
 *   data.issues[]   { code, fields: [脱敏字段路径] }
 *   data.subjects[] { subjectType, subjectId, status }
 *   data.summary    { eligibleEmployees, blockedEmployees, eligibleDepartments,
 *                     blockedDepartments, globalErrors }
 *   data.status     ELIGIBLE | ELIGIBLE_WITH_BLOCKED_SUBJECTS | GLOBAL_BLOCKED
 *   data.checkedAt  带显式偏移的 ISO 时间戳
 *
 * 一个 issue 不携带对象标识，因此响应里唯一确定且稳定的业务对象键就是
 * 后端为它生成的脱敏字段路径（例如 `employee.personalSchemeId` 指明要修
 * 的员工方案）。本模块按该稳定事实分组——绝不按翻译文案、数组位置或内部
 * 标识分组——并让每个返回的 issue 恰好出现一次：共享 (字段路径, code) 的
 * 发现以显式出现次数聚合，多重性保持可见，不丢不重；所有组的计数之和恒
 * 等于服务端返回的 issue 数。
 *
 * 业务标签只覆盖 preflight 核心的冻结字段路径；其余路径保持诚实未解析，
 * 绝不改名为猜测的业务对象。本模块只做展示：不发请求、不臆造业务身份、
 * 绝不把内部对象 id 当名称。
 */

import { repairRouteForPath } from './completeness-repair'

/** 完整性响应的一个 issue */
export interface PreflightIssue {
  code?: unknown
  fields?: unknown
}

/** 完整性响应的一个被检查对象 */
export interface PreflightSubject {
  subjectType?: unknown
  subjectId?: unknown
  status?: unknown
}

/** 完整性响应的服务端汇总 */
export interface PreflightSummary {
  eligibleEmployees?: unknown
  blockedEmployees?: unknown
  eligibleDepartments?: unknown
  blockedDepartments?: unknown
  globalErrors?: unknown
}

/** 完整性响应 data */
export interface PreflightResultData {
  issues?: PreflightIssue[]
  subjects?: PreflightSubject[]
  summary?: PreflightSummary | null
  status?: unknown
  checkedAt?: unknown
}

/** 业务对象组定义（key/label/前缀 + 组级修复路由） */
export interface BusinessObjectGroup {
  key: string
  label: string
  prefixes: string[]
  repairRoute: string | null
}

/** 组内一条聚合 issue */
export interface IssueGroupEntry {
  fieldPath: string
  fields: unknown[]
  code: string
  label: string
  explanation: string
  repairRoute: string | null
  occurrences: number
}

/** 一个业务对象组 */
export interface IssueGroup {
  key: string
  label: string
  repairRoute: string | null
  issues: IssueGroupEntry[]
  issueCount: number
}

/** 被检查对象计数 */
export interface SubjectTallyView {
  employees: { total: number; blocked: number }
  departments: { total: number; blocked: number }
  unresolved: number
}

/** 五格业务汇总视图 */
export interface SummaryViewModel {
  employees: { eligible: number; blocked: number }
  departments: { eligible: number; blocked: number }
  globalErrors: number
  countedFromServer: boolean
  unresolvedSubjects: number
}

/** 运行状态展示视图（tag/alert 收窄到 Element Plus 对应组件的 type 联合） */
export interface RunStatusView {
  label: string
  /** el-tag type 的可用字面量联合 */
  tag: 'primary' | 'success' | 'warning' | 'info' | 'danger'
  /** el-alert type 的可用字面量联合 */
  alert: 'error' | 'primary' | 'success' | 'warning' | 'info'
}

/**
 * 有序业务对象组（旧 :41-72）。prefixes 匹配字段路径首段；repairRoute 是
 * 绝对 v2 配置叶子路由（值见 ./completeness-repair 的 GROUP_REPAIR_ROUTES）。
 */
const GROUPS: BusinessObjectGroup[] = [
  {
    key: 'overall',
    label: '总体配置',
    prefixes: ['settings', 'workCalendar', 'ownerDecisions'],
    repairRoute: '/performance/settings/general'
  },
  {
    key: 'employee',
    label: '员工配置',
    prefixes: ['employee'],
    repairRoute: '/performance/settings/employees'
  },
  {
    key: 'department',
    label: '部门配置',
    prefixes: ['department'],
    repairRoute: '/performance/settings/departments'
  },
  {
    key: 'dependency',
    label: '依赖配置',
    prefixes: ['dependencies'],
    repairRoute: null
  },
  {
    key: 'other',
    label: '其他检查项',
    prefixes: [],
    repairRoute: null
  }
]

/** 返回的字段路径没有冻结业务标签时的展示文案（旧 :75）。 */
export const UNRESOLVED_ITEM_LABEL = '未识别的检查项'

/** 返回的 issue code 没有冻结业务解释时的展示文案（旧 :78）。 */
export const UNRESOLVED_ISSUE_LABEL = '未识别的检查结论'

/** 服务端未返回检查对象名称时的诚实文案（旧 :81）。 */
const UNRESOLVED_SUBJECT_NOTE =
  '这里没有对象名称，不会用对象编号代替；请进入对应配置页查找待修复对象。'

/** preflight 冻结字段路径的业务标签（旧 :84-107）。 */
const FIELD_LABELS: Record<string, string> = {
  settings: '总体设置',
  'settings.confirmWorkdays': '应出勤工作日',
  'settings.displayScale': '分数显示精度',
  'settings.finalEvaluatorStaffId': '最终考评人',
  workCalendar: '工作日历',
  'employee.identity': '员工身份信息',
  'employee.config': '员工考核配置',
  'employee.templateId': '员工考核表',
  'employee.period': '员工周期配置',
  'employee.departmentImpact.orgId': '员工所属部门',
  'employee.personalSchemeId': '个人系数方案',
  'employee.personalScheme.items': '个人系数方案明细',
  'employee.evaluators': '员工考评人',
  'employee.publishGroupId': '发布组',
  'employee.publishGroup.publishers': '发布组发布人',
  'department.identity': '部门身份信息',
  'department.parentOrgId': '部门上级',
  'department.schemeId': '部门系数方案',
  'department.scheme.items': '部门系数方案明细',
  'department.scheme.streakThresholdMonths': '部门系数方案连续月阈值',
  'department.evaluators': '部门考评人',
  'department.relations': '部门互评关系'
}

/**
 * preflight 引擎可能持久化的每个 issue code 的业务解释（旧 :131-162，
 * `PreflightErrorCode` 冻结"Issue codes"块）：共享字段路径但 code 不同的
 * 两个发现在业务语义上可区分。未登记的 code 保持诚实未解析，绝不裸展示。
 */
const ISSUE_EXPLANATIONS: Record<string, string> = {
  PERF_PREFLIGHT_INCOMPLETE: '该配置项缺失或不完整，需先补齐',
  PERF_INVALID_CONFIRM_DAYS: '应出勤工作日设置无效',
  PERF_INVALID_DISPLAY_PRECISION: '分数显示精度设置无效',
  PERF_FINAL_EVALUATOR_REQUIRED: '缺少可用的最终考评人',
  PERF_TEMPLATE_REQUIRED: '未绑定可用的考核表模板',
  PERF_TEMPLATE_TYPE_FORBIDDEN: '考核表模板类型不适用于该对象',
  PERF_KPI_TOTAL_DECLARATION_INVALID: 'KPI 合计声明无效',
  PERF_PERIOD_CONFLICT: '配置周期与考核周期冲突',
  PERF_CROSS_CYCLE_RELATION: '存在跨考核周期的关系',
  PERF_SCHEME_REQUIRED: '未绑定可用的系数方案',
  PERF_INTERVAL_GAP: '系数区间存在缺口',
  PERF_INTERVAL_OVERLAP: '系数区间存在重叠',
  PERF_INTERVAL_OUT_OF_RANGE: '系数区间超出允许范围',
  PERF_EVALUATOR_REQUIRED: '未配置考评人',
  PERF_DUPLICATE_EVALUATOR: '存在重复的考评人',
  PERF_SELF_EVALUATOR: '考评人与被考评人相同',
  PERF_WEIGHT_INVALID: '考评人权重无效',
  PERF_WEIGHT_SUM_INVALID: '考评人权重合计不符合要求',
  PERF_PUBLISH_GROUP_INVALID: '发布组不可用',
  PERF_STAFF_GROUP_DUPLICATE: '员工被重复分入发布组',
  PERF_PUBLISHER_PERMISSION_INVALID: '发布人权限无效',
  PERF_TEMP_ORG_FORBIDDEN: '不允许使用临时组织',
  PERF_PARENT_CHILD_CONFLICT: '上级与下级部门配置冲突',
  PERF_LEVEL_INVALID: '等级设置无效',
  PERF_THRESHOLD_INVALID: '阈值设置无效',
  PERF_EVALUATOR_PERMISSION_INVALID: '考评人权限无效',
  PERF_RELATION_PARTICIPANT_INVALID: '互评关系参与方无效',
  PERF_SELF_EVALUATION_FORBIDDEN: '不允许自评',
  PERF_RELATION_DUPLICATE: '互评关系重复',
  PERF_IN_OUT_RELATION_REQUIRED: '缺少入向或出向互评关系'
}

/** 运行状态的业务展示（旧 :164-171）。"检查通过"只陈述记录所见。 */
const RUN_STATUS: Record<string, RunStatusView> = {
  ELIGIBLE: { label: '检查通过', tag: 'success', alert: 'success' },
  ELIGIBLE_WITH_BLOCKED_SUBJECTS: {
    label: '存在阻塞项，修复后需重新检查',
    tag: 'danger',
    alert: 'error'
  },
  GLOBAL_BLOCKED: { label: '存在全局阻塞项，修复后需重新检查', tag: 'danger', alert: 'error' }
}

/** 被检查对象类型的业务标签（旧 :173-176）。 */
const SUBJECT_TYPE_LABELS: Record<string, string> = {
  EMPLOYEE: '员工',
  DEPARTMENT: '部门'
}

function owns(object: unknown, key: string): boolean {
  return Boolean(object) && Object.prototype.hasOwnProperty.call(object, key)
}

function finiteCount(value: unknown): number {
  return typeof value === 'number' && isFinite(value) ? value : 0
}

/** 一个返回 issue 的稳定脱敏字段路径，取首个字符串段，无则 ''（旧 :195-204）。 */
export function fieldPathOf(issue: PreflightIssue | null | undefined): string {
  if (!issue || !Array.isArray(issue.fields)) return ''
  const fields = issue.fields as unknown[]
  for (let i = 0; i < fields.length; i++) {
    if (typeof fields[i] === 'string' && fields[i]) return fields[i] as string
  }
  return ''
}

/** 一个返回 issue 的稳定错误 code，非字符串则 ''（旧 :207-210）。 */
export function stableCodeOf(issue: PreflightIssue | null | undefined): string {
  if (!issue || typeof issue.code !== 'string') return ''
  return issue.code
}

/** 稳定字段路径所属的业务对象组 key（旧 :213-224）。 */
export function groupKeyForPath(path: unknown): string {
  const segment = typeof path === 'string' && path ? path.split('.')[0] : ''
  if (!segment) return 'other'
  for (let i = 0; i < GROUPS.length; i++) {
    for (let j = 0; j < GROUPS[i].prefixes.length; j++) {
      if (GROUPS[i].prefixes[j] === segment) return GROUPS[i].key
    }
  }
  return 'other'
}

/** 字段路径的冻结业务标签，未登记返回 ''（旧 :227-229）。 */
export function businessLabelForPath(path: unknown): string {
  return typeof path === 'string' && owns(FIELD_LABELS, path) ? FIELD_LABELS[path] : ''
}

/** 本模型能加标签的全部冻结字段路径（旧 :232-234）。 */
export function knownFieldPaths(): string[] {
  return Object.keys(FIELD_LABELS)
}

/**
 * 返回 issue code 的业务解释（旧 :240-242）；code 不在冻结注册表时返回
 * ''（调用方随后展示诚实的未解析状态）。
 */
export function issueExplanation(code: unknown): string {
  return typeof code === 'string' && owns(ISSUE_EXPLANATIONS, code) ? ISSUE_EXPLANATIONS[code] : ''
}

/**
 * 按稳定业务对象分组返回的 issue（旧 :259-315）。每个返回 issue 恰好落
 * 入一个组的一条聚合；共享 (字段路径, code) 的发现计入 occurrences。组按
 * 冻结业务顺序返回，聚合按 (字段路径, code) 稳定排序：同一份服务端事实
 * 恒产生同一视图，与数组顺序无关。
 */
export function groupIssues(issues: PreflightIssue[] | null | undefined): IssueGroup[] {
  const list = Array.isArray(issues) ? issues : []
  const buckets: Record<string, IssueGroupEntry[]> = {}
  const groups: IssueGroup[] = []

  GROUPS.forEach(function (group) {
    buckets[group.key] = []
  })

  list.forEach(function (issue) {
    const path = fieldPathOf(issue)
    const code = stableCodeOf(issue)
    const entries = buckets[groupKeyForPath(path)]
    let found: IssueGroupEntry | null = null
    for (let i = 0; i < entries.length; i++) {
      if (entries[i].fieldPath === path && entries[i].code === code) {
        found = entries[i]
        break
      }
    }
    if (found) {
      found.occurrences += 1
      return
    }
    entries.push({
      fieldPath: path,
      fields: Array.isArray(issue.fields) ? (issue.fields as unknown[]).slice() : [],
      code: code,
      label: businessLabelForPath(path),
      explanation: issueExplanation(code),
      repairRoute: repairRouteForPath(path),
      occurrences: 1
    })
  })

  GROUPS.forEach(function (group) {
    const entries = buckets[group.key]
    let count = 0
    if (!entries.length) return
    entries.sort(function (a, b) {
      if (a.fieldPath !== b.fieldPath) return a.fieldPath < b.fieldPath ? -1 : 1
      if (a.code !== b.code) return a.code < b.code ? -1 : 1
      return 0
    })
    entries.forEach(function (entry) {
      count += entry.occurrences
    })
    groups.push({
      key: group.key,
      label: group.label,
      repairRoute: group.repairRoute || null,
      issues: entries,
      issueCount: count
    })
  })

  return groups
}

/** 分组视图保留的 issue 总数；恒等于服务端 issue 数（旧 :318-325）。 */
export function issueTotal(groups: IssueGroup[] | null | undefined): number {
  const list = Array.isArray(groups) ? groups : []
  let total = 0
  list.forEach(function (group) {
    total += finiteCount(group.issueCount)
  })
  return total
}

/** 运行状态事实的业务展示；未知值保持诚实（旧 :328-331）。 */
export function runStatusView(status: unknown): RunStatusView {
  if (typeof status === 'string' && owns(RUN_STATUS, status)) return RUN_STATUS[status]
  return { label: '结果状态未识别', tag: 'warning', alert: 'warning' }
}

/** 被检查对象类型的业务标签；未知值保持诚实（旧 :334-336）。 */
export function subjectTypeLabel(type: unknown): string {
  return typeof type === 'string' && owns(SUBJECT_TYPE_LABELS, type)
    ? SUBJECT_TYPE_LABELS[type]
    : '未识别的检查对象'
}

/**
 * 服务端检查过的业务对象计数，来自稳定对象事实（旧 :342-363）。
 * unresolved 计数客户端无法命名类型的对象。
 */
export function subjectTally(subjects: PreflightSubject[] | null | undefined): SubjectTallyView {
  const list = Array.isArray(subjects) ? subjects : []
  const tally: SubjectTallyView = {
    employees: { total: 0, blocked: 0 },
    departments: { total: 0, blocked: 0 },
    unresolved: 0
  }
  list.forEach(function (subject) {
    const type = subject && subject.subjectType
    const blocked = Boolean(subject) && subject.status === 'BLOCKED'
    if (type === 'EMPLOYEE') {
      tally.employees.total += 1
      if (blocked) tally.employees.blocked += 1
    } else if (type === 'DEPARTMENT') {
      tally.departments.total += 1
      if (blocked) tally.departments.blocked += 1
    } else {
      tally.unresolved += 1
    }
  })
  return tally
}

/**
 * 业务口径的完整性汇总（旧 :372-391）。服务端聚合（summary）在存在时是
 * 权威；稳定对象事实是回退，只携带 subjects 的响应仍能得到诚实计数。
 */
export function summaryView(result: PreflightResultData | null | undefined): SummaryViewModel {
  const data = result || {}
  const summary = data.summary && typeof data.summary === 'object' ? data.summary : null
  const tally = subjectTally(data.subjects)
  // 服务端权威判定（以员工两项数值字段为准，departments 侧沿用同一判定）
  const fromServer =
    summary !== null &&
    typeof summary.eligibleEmployees === 'number' &&
    typeof summary.blockedEmployees === 'number'
  const employees = fromServer
    ? {
        eligible: finiteCount(summary!.eligibleEmployees),
        blocked: finiteCount(summary!.blockedEmployees)
      }
    : {
        eligible: tally.employees.total - tally.employees.blocked,
        blocked: tally.employees.blocked
      }
  const departments = fromServer
    ? {
        eligible: finiteCount(summary!.eligibleDepartments),
        blocked: finiteCount(summary!.blockedDepartments)
      }
    : {
        eligible: tally.departments.total - tally.departments.blocked,
        blocked: tally.departments.blocked
      }
  return {
    employees: employees,
    departments: departments,
    globalErrors: summary ? finiteCount(summary.globalErrors) : 0,
    countedFromServer: fromServer,
    unresolvedSubjects: tally.unresolved
  }
}

/** 被检查对象中被阻塞的总数（诚实，来自汇总事实；旧 :394-397）。 */
export function blockedSubjectTotal(result: PreflightResultData | null | undefined): number {
  const view = summaryView(result)
  return view.employees.blocked + view.departments.blocked
}

/**
 * 被阻塞对象的业务措辞（旧 :404-424），只由稳定对象事实构建。响应不带
 * 对象名称，因此绝不用内部 id 替代人名或部门名。
 */
export function blockedObjectText(subjects: PreflightSubject[] | null | undefined): string {
  const list = Array.isArray(subjects) ? subjects : []
  const counts: number[] = []
  const labels: string[] = []
  const blocked = list.filter(function (subject) {
    return Boolean(subject) && subject.status === 'BLOCKED'
  })
  blocked.forEach(function (subject) {
    const label = subjectTypeLabel(subject.subjectType)
    const index = labels.indexOf(label)
    if (index === -1) {
      labels.push(label)
      counts.push(1)
    } else {
      counts[index] += 1
    }
  })
  return labels
    .map(function (label, index) {
      return label + ' ' + counts[index] + ' 个'
    })
    .join('、')
}

/** 对象身份不可用时展示的诚实陈述（旧 :427-429）。 */
export function unresolvedSubjectNote(): string {
  return UNRESOLVED_SUBJECT_NOTE
}

/**
 * 检查时间戳的业务展示（旧 :436-441，`checkedAt` 带显式偏移）。渲染值
 * 绝不依赖浏览器时区；不展示其他内部元数据。
 */
export function checkedAtLabel(checkedAt: unknown): string {
  if (typeof checkedAt !== 'string' || checkedAt.length < 16) return ''
  const stamp = checkedAt.slice(0, 16).replace('T', ' ')
  return /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(stamp) ? stamp : ''
}
