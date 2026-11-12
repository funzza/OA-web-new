/**
 * 我的绩效考核表——工作计划表字段分派纯函数（T-0037 report 组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * `src/views/performance/myPerformanceManagement/Report.vue:211-224`（12 组
 * 前缀正则）、`:604-621`（命中后的处理分派）、`:1136-1178`（序号解析），
 * 行为零改动——含旧页"本季任务字段反而校验下季前置行"的分派形态。
 */
import { LEGACY_PLAN_FIELDS } from '@/modules/performance-shared'

/**
 * 工作计划 12 组前缀正则（旧 Report.vue:211-224，顺序保持）。
 * 前 11 项取 LEGACY_PLAN_FIELDS，第 11 项为硬编码 completion_status_next_qtr_
 * （旧页未归入常量表，原样保留）。
 */
export function buildSupervisorPrefixes(): RegExp[] {
  const fields = LEGACY_PLAN_FIELDS
  return [
    new RegExp(fields.currentTask + '\\d+$'),
    new RegExp(fields.currentDate + '\\d+$'),
    new RegExp(fields.currentStatus + '\\d+$'),
    new RegExp(fields.currentDescription + '\\d+$'),
    new RegExp(fields.adhocTask + '\\d+$'),
    new RegExp(fields.adhocDate + '\\d+$'),
    new RegExp(fields.adhocStatus + '\\d+$'),
    new RegExp(fields.adhocDescription + '\\d+$'),
    new RegExp(fields.nextTask + '\\d+$'),
    new RegExp(fields.nextDate + '\\d+$'),
    new RegExp('completion_status_next_qtr_\\d+$'),
    new RegExp(fields.nextDescription + '\\d+$')
  ]
}

/** 工作计划字段命中后的处理动作（旧 :607-618 分派结果） */
export type PlanFieldAction =
  /** 本季完成情况/说明：行序上限校验，超出清空且不写 employeeList（旧 :608-609 return） */
  | { kind: 'completionStatus' }
  /** 本季/下季主要工作内容：顺序校验（前一行未填则清空） */
  | { kind: 'sequential' }
  /** 前置行校验：检查 preCheckPrefix + 同序号的"主要工作内容"是否已填 */
  | { kind: 'preCheck'; preCheckPrefix: string }

/**
 * 前缀命中后的处理分派（旧 :604-621，逐条件对齐）：
 * - 本季完成情况/说明（completion_status_qtr_ / description_qtr_ 前缀）→ completionStatus
 * - 本季/下季主要工作内容（adhoc_main_tasks_ / main_tasks_next_qtr_ 前缀）→ sequential
 * - 其余 adhoc* → 前置校验 adhoc_main_tasks_
 * - 本季日期（planned_completion_date_qtr_）→ 前置校验 main_tasks_qtr_（旧页形态）
 * - 其余（下季日期/说明/下季完成情况）→ 前置校验 main_tasks_next_qtr_
 * 未命中 12 组正则返回 null。
 */
export function resolvePlanFieldAction(fieldName: string): PlanFieldAction | null {
  const prefixes = buildSupervisorPrefixes()
  const fields = LEGACY_PLAN_FIELDS
  for (let i = 0; i < prefixes.length; i++) {
    if (prefixes[i].test(fieldName)) {
      if (
        fieldName.startsWith(fields.currentStatus) ||
        fieldName.startsWith(fields.currentDescription)
      ) {
        return { kind: 'completionStatus' }
      }
      if (fieldName.startsWith(fields.adhocTask) || fieldName.startsWith(fields.nextTask)) {
        return { kind: 'sequential' }
      }
      if (fieldName.startsWith('adhoc')) {
        return { kind: 'preCheck', preCheckPrefix: fields.adhocTask }
      }
      if (fieldName.startsWith(fields.currentDate)) {
        return { kind: 'preCheck', preCheckPrefix: fields.currentTask }
      }
      return { kind: 'preCheck', preCheckPrefix: fields.nextTask }
    }
  }
  return null
}

/** 行字段序号解析（尾部数字），无数字后缀返回 0（旧 :1136-1140 / :1177-1178） */
export function parseFieldIndex(fieldName: string): number {
  const match = fieldName.match(/(\d+)$/)
  return match ? parseInt(match[1], 10) : 0
}

/**
 * 顺序校验的前一行字段名（旧 handleSequentialField :1151-1161）：
 * 匹配 /^([a-z_]+)(\d+)$/i 后 prefix + (n-1)；n==1（首行免校验）返回 null。
 */
export function previousSequentialField(fieldName: string): string | null {
  const match = fieldName.match(/^([a-z_]+)(\d+)$/i)
  if (!match) return null
  const suffix = parseInt(match[2], 10)
  if (suffix === 1) return null
  return match[1] + (suffix - 1)
}
