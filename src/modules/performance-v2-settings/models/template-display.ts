/**
 * 模板管理展示纯函数（T-0041）
 *
 * 自旧 `src/views/performance/v2/templates/Templates.vue` 的展示面纯函数拆出
 * （只读参照 76d3468 基准）：周期文案（:886-891）、状态/内容类型/评价方式映射
 * （:892-905）、审计人与时间（:906-913）、关联员工三态视图（:954-978）。
 * 供视图与组件共用，避免组件反向依赖 composable 的完整状态面。
 */
import { formatPeriodSuffixLabel } from '@/modules/performance-shared'
import { isPresentValue } from './valueGuards'

/** 周期展示文案（委托共享 formatPeriodSuffixLabel） */
export function formatPeriodLabel(
  period: { periodType?: string | null; periodKey?: string | null } | null | undefined
): string {
  return formatPeriodSuffixLabel(period)
}

/** 模板状态 tag 类型（旧 :892-895） */
export function templateStatusTagType(status: unknown): 'success' | 'warning' | 'danger' | 'info' {
  const types: Record<string, 'success' | 'warning' | 'danger' | 'info'> = {
    DRAFT: 'warning',
    ENABLED: 'success',
    DISABLED: 'danger',
    DELETED: 'info'
  }
  return types[String(status)] || 'info'
}

/** 模板状态文案（旧 :896-899） */
export function templateStatusLabel(status: unknown): string {
  const labels: Record<string, string> = {
    DRAFT: '草稿',
    ENABLED: '已启用',
    DISABLED: '已停用',
    DELETED: '已删除'
  }
  return labels[String(status)] || String(status || '')
}

/** 内容类型文案（旧 :900-902） */
export function contentTypeLabel(contentType: unknown): string {
  return contentType === 'SCORE_TABLE' ? '得分表' : String(contentType || '-')
}

/** 评价方式文案（旧 :903-905） */
export function evaluationTypeLabel(evaluationType: unknown): string {
  return evaluationType === 'SCORE' ? '打分制' : String(evaluationType || '-')
}

/** 判断是否为 10 位及以上雪花长数字 ID */
export function isSnowflakePrimaryId(value: unknown): boolean {
  if (!isPresentValue(value)) return false
  return /^\d{10,}$/.test(String(value).trim())
}

/** 审计人（旧 :906-909；后端真实返回 userId，兼容旧测试 staffId） */
export function formatAuditPerson(person: unknown): string {
  if (!person || typeof person !== 'object') return ''
  const record = person as { name?: string | null; userId?: unknown; staffId?: unknown }
  if (record.name) return record.name
  if (isPresentValue(record.userId)) return String(record.userId)
  if (isPresentValue(record.staffId)) return String(record.staffId)
  return ''
}

/** 审计人展示结构：15 位雪花主键不直白裸露，收进 tooltip 提示 */
export function formatAuditPersonDisplay(person: unknown): { text: string; tooltip: string } {
  const raw = formatAuditPerson(person)
  if (!raw) return { text: '', tooltip: '' }
  if (isSnowflakePrimaryId(raw)) {
    return { text: '系统用户', tooltip: `操作人编号：${raw}` }
  }
  return { text: raw, tooltip: '' }
}

/** 关联员工展示结构：缺失姓名且仅有雪花 ID 时不直白裸露 ID */
export function formatAssociatedStaffDisplay(staff: { staffId?: unknown; staffName?: string }): {
  text: string
  tooltip: string
} {
  if (staff.staffName && staff.staffName.trim() !== '') {
    const idText = isPresentValue(staff.staffId) ? `员工编号：${String(staff.staffId)}` : ''
    return { text: staff.staffName, tooltip: idText }
  }
  const rawId = isPresentValue(staff.staffId) ? String(staff.staffId) : ''
  if (isSnowflakePrimaryId(rawId)) {
    return { text: '未维护姓名', tooltip: `员工编号：${rawId}` }
  }
  return { text: rawId || '未维护姓名', tooltip: '' }
}

/** 审计时间（旧 :910-913） */
export function formatAuditTime(time: unknown): string {
  if (!time) return ''
  return String(time).replace('T', ' ').substring(0, 16)
}

/** 关联员工视图模型（旧 staffAssociationView 产物） */
export interface StaffAssociationView {
  unavailable: boolean
  empty: boolean
  visible: Array<{ staffId?: unknown; staffName?: string; orgName?: string }>
  overflow: Array<{ staffId?: unknown; staffName?: string; orgName?: string }>
  all: Array<{ staffId?: unknown; staffName?: string; orgName?: string }>
}

/**
 * 一行的关联员工视图（旧 :954-978）。数据唯一来源是列表响应：
 * 无逐行请求、无客户端 join；缺字段降级为显式不可用态。
 */
export function staffAssociationView(
  row: { associatedStaffs?: unknown } | null | undefined
): StaffAssociationView {
  const staffs = row && row.associatedStaffs
  const view: StaffAssociationView = {
    unavailable: false,
    empty: false,
    visible: [],
    overflow: [],
    all: []
  }
  if (!Array.isArray(staffs)) {
    view.unavailable = true
    return view
  }
  if (!staffs.length) {
    view.empty = true
    return view
  }
  staffs.forEach((item) => {
    const staff = (item || {}) as { staffId?: unknown; staffName?: string; orgName?: string }
    view.all.push({ staffId: staff.staffId, staffName: staff.staffName, orgName: staff.orgName })
  })
  view.visible = view.all.slice(0, 2)
  view.overflow = view.all.slice(2)
  return view
}
