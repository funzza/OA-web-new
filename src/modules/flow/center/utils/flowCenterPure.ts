/**
 * 流程中心纯函数集合
 * 依据：
 * - docs/tasks/T-0012.md §4.2, §4.3
 * - docs/legacy-issues.md (LI-063, LI-064, LI-065)
 * - src/views/flow/Index.vue:279, 385-387, 448-457, 560-574, 673-711
 * - src/views/flow/new/New.vue:106-116
 * - src/views/flow/new/NewMod.vue:102-112
 */

import type { BatchFinishTaskItem } from '@/api/flow/center'
import type { FlowCenterType, FlowDetailRowLike } from '../types'

/**
 * 解析流程中心列表类型（修复 LI-065）
 * 1. 优先读取 URL query.type（兼容历史后端菜单带参路径）
 * 2. query 无有效值时按当前路由 path 规范化映射兜底
 */
export function resolveFlowCenterType(routePath: string, queryType?: unknown): FlowCenterType {
  if (queryType !== undefined && queryType !== null && queryType !== '') {
    const parsed = Number(queryType)
    if (parsed === 1 || parsed === 2 || parsed === 3 || parsed === 4 || parsed === 5) {
      return parsed
    }
  }

  let normalized = (routePath || '').toLowerCase().trim().replace(/^#/, '').replace(/\?.*$/, '')
  if (normalized.length > 1 && normalized.endsWith('/')) {
    normalized = normalized.replace(/\/+$/, '')
  }

  if (normalized.endsWith('/flow/index') || normalized === '/flow/index') {
    return 1
  }
  if (normalized.endsWith('/flow/dealed') || normalized === '/flow/dealed') {
    return 2
  }
  if (normalized.endsWith('/flow/waitdeal') || normalized === '/flow/waitdeal') {
    return 3
  }
  if (normalized.endsWith('/flow/search') || normalized === '/flow/search') {
    return 4
  }
  if (normalized.endsWith('/flow/control') || normalized === '/flow/control') {
    return 5
  }

  // 兜底为 4（流程查询）
  return 4
}

/**
 * 构造新建流程或流程模板的发起跳转 URL
 * 对照 New.vue:106-116 与 NewMod.vue:102-112
 */
export function buildFlowLaunchPath(
  baseUrl: string,
  id: number | string,
  isMod: boolean = false
): string {
  const cleanBase = (baseUrl || '').trim()
  if (!cleanBase) return ''
  const idKey = isMod ? 'wfModId' : 'wfId'
  const separator = cleanBase.includes('?') ? '&' : '?'
  return `${cleanBase}${separator}${idKey}=${id}&tacheCode=wfApply`
}

/**
 * 构造流程详情查看跳转 URL
 * 对照 Index.vue:561-574
 */
export function buildFlowDetailPath(row: FlowDetailRowLike): string {
  const path = (row.baseUrl || '').trim()
  const isHVal = row.isH !== undefined && row.isH !== null ? String(row.isH) : ''
  const query =
    `wfInstId=${row.wfInstId ?? ''}` +
    `&procInstId=${row.procInstId ?? ''}` +
    `&tacheCode=${row.tacheCode ?? ''}` +
    `&taskId=${row.taskId ?? ''}` +
    `&isH=${isHVal}` +
    `&userId=${row.userId ?? ''}`

  if (!path) return ''
  const separator = path.includes('?') ? '&' : '?'
  return `${path}${separator}${query}`
}

/**
 * 构造批量任务审批/知晓请求参数体（修复 LI-063）
 * 消除旧循环内多次发请求及 debugger 缺陷
 */
export function buildBatchFinishPayload(
  taskIds: Array<number | string>,
  note: string
): BatchFinishTaskItem[] {
  if (!taskIds || taskIds.length === 0) return []
  return taskIds.map((taskId) => ({
    taskId,
    note: note ?? ''
  }))
}

/**
 * 映射流程中心导出数据对应的 fromFlag
 * 对照 Index.vue:448-457
 * 1: 我的请求 -> 1
 * 2: 已办事项 -> 3
 * 3: 待办事项 -> 2
 * 其余(4/5): 流程查询/流程监控 -> 4
 */
export function resolveExportFromFlag(type: number): number {
  if (type === 1) return 1
  if (type === 2) return 3
  if (type === 3) return 2
  return 4
}

/**
 * 校验起始与结束日期先后顺序
 * 对照 Index.vue:351-364
 */
export function validateDateRange(
  beginDate?: string | null,
  endDate?: string | null
): { valid: boolean; message?: string } {
  if (beginDate && endDate && beginDate.trim() !== '' && endDate.trim() !== '') {
    if (beginDate > endDate) {
      return {
        valid: false,
        message: '开始时间不能晚于结束时间'
      }
    }
  }
  return { valid: true }
}
