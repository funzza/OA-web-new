/**
 * 员工考核配置展示投影（T-0038 移植）
 *
 * 移植自旧 `src/views/performance/v2/employees/employeeConfigModel.js`
 * （只读参照 76d3468 基准，620 行）的展示部分，语义零改动，仅做
 * TypeScript 类型化与中文 JSDoc。
 *
 * 展示原则（承旧注释）：绝不从 staffId 捏造姓名；绑定的引用无法解析名称
 * 时展示"不可用"而不是裸 id，也不伪装成"未选择"；尚未产生周期事实的行
 * 绝不回落出虚构的月度/季度标签。
 */

import { messageOf, reasonOf } from '@/modules/performance-shared'

/** 就绪状态展示视图（label 为中文文案，type 为 el-tag 类型） */
export interface ReadinessView {
  label: string
  type: 'success' | 'info' | 'warning'
}

/** 就绪缺失项展示行（字符串码或带 code 的对象行） */
export type MissingRequirementItem = string | { code?: string | null }

/** 员工配置列表行/详情中的姓名字段（live 目录名 + 配置版本快照名） */
export interface StaffNamedRow {
  staffName?: string | null
  staffNameSnapshot?: string | null
}

/** 已保存考核人行（读契约以 nameSnapshot 命名，staffName 为遗留回落） */
export interface EvaluatorNameRow {
  nameSnapshot?: string | null
  staffName?: string | null
}

/** 员工配置列表行/详情中的归属部门字段 */
export interface OrgNamedRow {
  orgName?: string | null
}

/** 周期事实行（cycleType 或 period.periodType 二者其一） */
export interface CycleTypedRow {
  cycleType?: string | null
  period?: { periodType?: string | null } | null
}

/** 绑定引用单元格行（id 字段 + 读时名称投影字段，键名由调用方给定） */
export type BindingCellRow = object | null | undefined

/** 模板标识可用性状态：ABSENT=未绑定；UNUSABLE=有值但形态非法；BOUND=可用 */
export type TemplateIdentityState = 'ABSENT' | 'UNUSABLE' | 'BOUND'

/** 模板标识归一结果 */
export interface TemplateIdentity {
  usable: boolean
  state: TemplateIdentityState
  id: number | string | null
}

/** 绑定模板版本标识解析结果 */
export interface BoundTemplateIdentity {
  usable: boolean
  state: TemplateIdentityState
  templateId: number | string | null
}

/** 绑定模板根标识解析结果 */
export interface BoundTemplateRootIdentity {
  usable: boolean
  state: TemplateIdentityState
  templateRootId: number | string | null
}

/** 绑定模板入口（编辑器导航唯一依据，含权限与周期双重门槛） */
export interface BoundTemplateEntry {
  state:
    'ABSENT' | 'UNUSABLE' | 'ROOT_UNAVAILABLE' | 'UNAUTHORIZED' | 'PERIOD_NOT_WRITABLE' | 'READY'
  templateId: number | string | null
  templateRootId: number | string | null
  templateName: string | null
  canNavigate: boolean
  message: string
  diagnosticMessage: string
}

/** 绑定模板入口的输入聚合（只读权威 GET 数据，非表单草稿） */
export interface BoundTemplateConfigInput {
  templateId?: unknown
  templateRootId?: unknown
  templateName?: string | null
}

/** 就绪缺失项的中文业务标签（code 为服务端契约，非面向用户文本） */
const MISSING_REQUIREMENT_LABELS: Record<string, string> = {
  TEMPLATE: '考核表模板',
  EVALUATORS: '考核人',
  PERSONAL_SCHEME: '个人考核方案',
  PUBLISH_GROUP: '发布组'
}

/**
 * PERF_STAFF_NOT_FOUND 表示该员工身份或状态不可用于本期配置；其余原因
 * 保持自身 message（旧 employeeConfigModel.js:31-32）。
 */
export const EMPLOYEE_CONFIG_STAFF_UNUSABLE_MESSAGE =
  '当前员工身份或状态不可用于本期配置，请核对员工或重新选择。'

/**
 * 员工配置失败文案（旧 employeeConfigModel.js:34-39）：员工不可用码替换为
 * 固定中文引导，其余回落到后端 messageOf（带页面兜底文案）。
 */
export function employeeConfigFailureText(error: unknown, fallback?: string): string {
  if (reasonOf(error) === 'PERF_STAFF_NOT_FOUND') {
    return EMPLOYEE_CONFIG_STAFF_UNUSABLE_MESSAGE
  }
  return messageOf(error, fallback)
}

/**
 * 解析就绪状态为展示视图（旧 employeeConfigModel.js:294-306）。
 * INCOMPLETE 与一切未知值统一回落"待完善配置"。
 */
export function parseReadiness(readiness: string | null | undefined): ReadinessView {
  switch (readiness) {
    case 'READY':
      return { label: '配置就绪', type: 'success' }
    case 'FROZEN':
      return { label: '已冻结', type: 'info' }
    case 'DISABLED':
      return { label: '已停用', type: 'info' }
    case 'INCOMPLETE':
    default:
      return { label: '待完善配置', type: 'warning' }
  }
}

/**
 * 格式化就绪缺失项为中文展示文本（旧 employeeConfigModel.js:314-344）。
 * 已知码映射中文标签并去重；未知码/空码统一归入一条"其他配置项"，
 * 绝不把原始码展示给用户。
 */
export function formatMissingRequirements(
  missingRequirements: MissingRequirementItem[] | null | undefined
): string {
  if (!Array.isArray(missingRequirements) || missingRequirements.length === 0) {
    return ''
  }
  const labels: string[] = []
  const seen: Record<string, boolean> = {}
  let unknown = false
  missingRequirements.forEach(function (item) {
    const code = typeof item === 'string' ? item : item && item.code
    if (!code) {
      unknown = true
      return
    }
    const label = MISSING_REQUIREMENT_LABELS[code]
    if (label) {
      if (!seen[code]) {
        seen[code] = true
        labels.push(label)
      }
    } else {
      unknown = true
    }
  })
  if (unknown) labels.push('其他配置项')
  return labels.join('、')
}

/**
 * 员工配置列表行/详情的展示姓名（旧 employeeConfigModel.js:355-358）。
 * live 目录名（staffName）优先；配置版本快照（staffNameSnapshot）兜底；
 * 绝不从 staffId 捏造姓名，两者皆缺时返回空串。
 */
export function resolveStaffDisplayName(item: StaffNamedRow | null | undefined): string {
  if (!item) return ''
  return item.staffName || item.staffNameSnapshot || ''
}

/**
 * 已保存考核人行的展示姓名（旧 employeeConfigModel.js:370-377）。
 * 读契约以 nameSnapshot 命名（保存时持久化）；staffName 为遗留回落；
 * 结果 trim 后为空即视为"无可用姓名"，由调用方渲染中性占位——绝不展示
 * 裸 staffId。
 */
export function resolveEvaluatorDisplayName(
  evaluator: EvaluatorNameRow | null | undefined
): string {
  const name = evaluator && (evaluator.nameSnapshot || evaluator.staffName)
  if (typeof name === 'string') {
    const trimmed = name.trim()
    if (trimmed !== '') return trimmed
  }
  return ''
}

/**
 * 员工配置列表行/详情的归属部门名（旧 employeeConfigModel.js:388-391）。
 * 仅展示 live 目录部门（orgName）；departmentImpact 是部门绩效的关联目标
 * 而非归属部门，其 orgNameSnapshot 绝不进入部门列。
 */
export function resolveOrgDisplayName(item: OrgNamedRow | null | undefined): string {
  if (!item) return ''
  return item.orgName || ''
}

/**
 * 员工配置列表行诚实的周期类型单元格（旧 employeeConfigModel.js:405-411）。
 * 读契约以 cycleType 回显绑定配置的生效周期类型（旧行同事实在
 * period.periodType 内）；尚无配置版本的员工没有周期事实，绝不回落为
 * 虚构的 季度/月度（旧三元式曾给未配置员工渲染假"季度"）。空串由调用方
 * 渲染弱化的"未设置"。
 */
export function cycleTypeLabel(item: CycleTypedRow | null | undefined): string {
  const cycleType = item && (item.cycleType || (item.period && item.period.periodType))
  if (cycleType === 'MONTHLY') return '月度'
  if (cycleType === 'QUARTERLY') return '季度'
  return ''
}

/**
 * 绑定内容引用（考核表模板/个人方案/发布组）的单元格文本（旧
 * employeeConfigModel.js:428-437）。三态：
 * - 无绑定 id → ''（单元格显示各自的 未选择/未分组 弱化标签）；
 * - 有绑定 id 且解析出名称 → 真实名称；
 * - 有绑定 id 但无名称 → 显式"不可用"标记——绝不裸 id，也不在有绑定时
 *   伪装成"未选择"。
 */
function getObjectField(item: object, field: string): unknown {
  const entries = Object.entries(item)
  for (let i = 0; i < entries.length; i++) {
    if (entries[i][0] === field) return entries[i][1]
  }
  return undefined
}

export function bindingCellText(item: BindingCellRow, idField: string, nameField: string): string {
  if (!item || typeof item !== 'object') return ''
  const id = getObjectField(item, idField)
  if (id === null || id === undefined || id === '') return ''
  const name = getObjectField(item, nameField)
  if (typeof name === 'string' && name.trim() !== '') return name
  return '不可用'
}

/**
 * 员工配置列表行诚实的考核人单元格（旧 employeeConfigModel.js:449-461）。
 * 已持久化考核人快照行的真实姓名以顿号连接；无考核人行返回空串（"未配置"
 * 由调用方兜底）；某行姓名快照缺失时该位置渲染中性"姓名缺失"——绝不裸
 * staffId。
 */
export function evaluatorNamesText(item: { evaluators?: unknown } | null | undefined): string {
  if (!item) return ''
  const evaluators = item.evaluators
  if (!Array.isArray(evaluators) || evaluators.length === 0) return ''
  const names = evaluators.map(function (e) {
    const row = e as EvaluatorNameRow | null | undefined
    const name = row && (row.nameSnapshot || row.staffName)
    if (typeof name === 'string' && name.trim() !== '') return name
    return '姓名缺失'
  })
  return names.join('、')
}

/**
 * 已保存聚合中模板标识值的共享可用性规则（旧 employeeConfigModel.js:472-492）。
 * 仅正整数（或纯数字字符串）标识可用；绝不从展示名/列表行/表单草稿/
 * 当前周期/运行时表单推断标识。
 */
function normalizeTemplateIdentityValue(value: unknown): TemplateIdentity {
  if (value == null || value === '') {
    return { usable: false, state: 'ABSENT', id: null }
  }
  if (typeof value === 'number') {
    if (!Number.isInteger(value) || value <= 0) {
      return { usable: false, state: 'UNUSABLE', id: null }
    }
    return { usable: true, state: 'BOUND', id: value }
  }
  if (typeof value === 'string') {
    if (value.trim() === '') {
      return { usable: false, state: 'ABSENT', id: null }
    }
    if (!/^\d+$/.test(value)) {
      return { usable: false, state: 'UNUSABLE', id: null }
    }
    // 纯数字字符串按旧契约原样保留字符串形态
    return { usable: true, state: 'BOUND', id: value }
  }
  return { usable: false, state: 'UNUSABLE', id: null }
}

/**
 * 从员工配置聚合数据解析权威的绑定模板版本标识（旧
 * employeeConfigModel.js:502-505）。这是展示与保存载荷保留的绑定标识，
 * 绝不是编辑器导航标识。
 */
export function resolveBoundTemplateIdentity(templateId: unknown): BoundTemplateIdentity {
  const identity = normalizeTemplateIdentityValue(templateId)
  return { usable: identity.usable, state: identity.state, templateId: identity.id }
}

/**
 * 解析已保存聚合的模板根标识（后端 templateRootId：绑定版本的配置根，
 * 即既有模板编辑器端点要求的标识，旧 employeeConfigModel.js:517-520）。
 * 可用性规则与版本标识相同；缺失或非法的根绝不用模板版本 ID 顶替。
 */
export function resolveBoundTemplateRootIdentity(
  templateRootId: unknown
): BoundTemplateRootIdentity {
  const identity = normalizeTemplateIdentityValue(templateRootId)
  return { usable: identity.usable, state: identity.state, templateRootId: identity.id }
}

/**
 * 构建员工配置绑定模板入口（旧 employeeConfigModel.js:538-599）。
 * 编辑器仅以已保存聚合的 templateRootId 寻址（既有 /templates/{id} 编辑器
 * 端点要求）；config.templateId 保持绑定版本 ID 用于展示与保存载荷，绝不
 * 用于打开编辑器。导航放行需同时满足：根标识可用、调用者具备既有模板
 * 编辑器授权、路由周期为服务端核验的可写周期（periodWritable）——权限与
 * 周期双门槛（canNavigate）；员工配置写权限不是门槛。
 */
export function resolveBoundTemplateEntry(
  config: BoundTemplateConfigInput | null | undefined,
  canOpenTemplateEditor: boolean,
  periodWritable: boolean
): BoundTemplateEntry {
  const versionIdentity = resolveBoundTemplateIdentity(config && config.templateId)
  const rootIdentity = resolveBoundTemplateRootIdentity(config && config.templateRootId)
  const rawName = config && config.templateName
  const templateName = typeof rawName === 'string' && rawName.trim() !== '' ? rawName.trim() : null

  if (!versionIdentity.usable) {
    const isAbsent = versionIdentity.state === 'ABSENT'
    return {
      // 不可用分支只可能是 ABSENT/UNUSABLE（usable=false 已排除 BOUND）
      state: versionIdentity.state as 'ABSENT' | 'UNUSABLE',
      templateId: null,
      templateRootId: null,
      templateName: null,
      canNavigate: false,
      message: isAbsent ? '请先选择考核表' : '已绑定考核表暂时无法打开，请刷新重试或联系管理员处理',
      diagnosticMessage: isAbsent ? '' : '当前绑定模板标识不可用'
    }
  }
  if (!rootIdentity.usable) {
    return {
      state: 'ROOT_UNAVAILABLE',
      templateId: versionIdentity.templateId,
      templateRootId: null,
      templateName: templateName,
      canNavigate: false,
      message: '已绑定考核表暂时无法打开，请刷新页面或联系管理员处理',
      diagnosticMessage: '当前数据缺少可用的模板根标识，无法直接打开绑定模板'
    }
  }
  if (!canOpenTemplateEditor) {
    return {
      state: 'UNAUTHORIZED',
      templateId: versionIdentity.templateId,
      templateRootId: rootIdentity.templateRootId,
      templateName: templateName,
      canNavigate: false,
      message: '无模板编辑权限，无法打开该模板',
      diagnosticMessage: ''
    }
  }
  if (!periodWritable) {
    return {
      state: 'PERIOD_NOT_WRITABLE',
      templateId: versionIdentity.templateId,
      templateRootId: rootIdentity.templateRootId,
      templateName: templateName,
      canNavigate: false,
      message: '当前周期状态不允许编辑模板',
      diagnosticMessage: ''
    }
  }
  return {
    state: 'READY',
    templateId: versionIdentity.templateId,
    templateRootId: rootIdentity.templateRootId,
    templateName: templateName,
    canNavigate: true,
    message: '',
    diagnosticMessage: ''
  }
}
