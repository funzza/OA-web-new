/**
 * 流程中心纯函数集合
 * 依据：
 * - docs/tasks/T-0012.md §4.2, §4.3
 * - docs/legacy-issues.md (LI-063, LI-064, LI-065)
 */

import type { BatchFinishTaskItem } from '@/api/flow/center'
import type { FlowCenterType, FlowDetailRowLike, FlowTaskItem } from '../types'

export interface FlowCenterPageMeta {
  title: string
  subtitle: string
}

export type FlowStateTone = 'running' | 'done' | 'canceled' | 'error' | 'neutral'

/** 暂缓迁移、需回跳旧 OA 处理的合同类流程路径集合（统一小写匹配） */
export const DEFERRED_LEGACY_FLOW_PATHS: ReadonlySet<string> = new Set([
  '/flow/contractcachetapplynew',
  '/flow/projectmaterialpurchasecontractapply',
  '/flow/alterationofcontract',
  '/flow/laborsubcontract',
  '/flow/contractapproval'
])

const FLOW_CENTER_META_MAP: Record<FlowCenterType, FlowCenterPageMeta> = {
  1: { title: '我的请求', subtitle: '跟踪本人发起的流程进度与归档状态' },
  2: { title: '已办事宜', subtitle: '查阅已参与办理的历史流程记录' },
  3: { title: '待办事宜', subtitle: '处理流转至当前账号名下的审批任务' },
  4: { title: '查询流程', subtitle: '按企业、业务分类与时间范围多维检索流程' },
  5: { title: '流程监控', subtitle: '全局监控流程流转状态与异常催办' }
}

/** 按流程中心五合一类型解析轻量化页头标题与副标题 */
export function resolveFlowCenterMeta(type: FlowCenterType): FlowCenterPageMeta {
  return FLOW_CENTER_META_MAP[type] || FLOW_CENTER_META_MAP[4]
}

/** 防御 Jackson null -> "" 陷阱：严格判断流程是否已归档 */
export function isFlowArchived(isH?: number | string | null): boolean {
  if (isH === '' || isH === null || isH === undefined) return false
  return Number(isH) === 1
}

/** 格式化表格单元格文本，空值 / 空串统一兜底为 "—" */
export function formatFlowCell(val?: string | number | null): string {
  if (val === null || val === undefined) return '—'
  const text = String(val).trim()
  return text.length > 0 ? text : '—'
}

/**
 * 解析流程状态语义色标（对齐后端 WorkflowConstants & ProcessTaskController:1189-1207）
 * - running（蓝）：流程中 / 进行中 / 待处理 / 生成中 (state 0, 2, 5)
 * - done（灰）：完成 / 结束 / 已归档 (state 1)
 * - canceled（淡灰）：取消 / 已取消 / 流程取消 (state 4)
 * - error（红）：失败 (state 3)
 * - neutral（淡灰）：其他/未生成流程
 */
export function resolveFlowStateTone(
  row: Pick<FlowTaskItem, 'processState' | 'processStateName' | 'isH'>
): FlowStateTone {
  const name = (row.processStateName || '').trim()
  if (/取消|注销|作废/.test(name)) return 'canceled'
  if (/失败|异常|驳回/.test(name)) return 'error'
  if (/流程中|进行中|待处理|生成中|审批中/.test(name)) return 'running'
  if (/完成|结束|已归档|办结/.test(name)) return 'done'

  const rawState = row.processState
  if (rawState !== '' && rawState !== null && rawState !== undefined) {
    const code = Number(rawState)
    if (code === 4) return 'canceled'
    if (code === 3) return 'error'
    if (code === 0 || code === 2 || code === 5) return 'running'
    if (code === 1) return 'done'
  }

  return isFlowArchived(row.isH) ? 'done' : 'neutral'
}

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
 * 规范化流程 baseUrl：
 * - 空/空白返回 ''
 * - 剥离前导一个或多个 '#' 后再 trim，若为空返回 ''
 * - 分离 pathname 与 ?query，去掉 pathname 全部前导 '/'，非空则补单前导 '/' 并拼回 query
 */
export function normalizeFlowBaseUrl(baseUrl?: string | null): string {
  const raw = (baseUrl ?? '').trim()
  if (!raw) return ''
  const withoutHash = raw.replace(/^#+/, '').trim()
  if (!withoutHash) return ''

  const queryIndex = withoutHash.indexOf('?')
  const rawPathname = queryIndex === -1 ? withoutHash : withoutHash.slice(0, queryIndex)
  const querySuffix = queryIndex === -1 ? '' : withoutHash.slice(queryIndex)
  const cleanedPathname = rawPathname.trim().replace(/^\/+/, '')
  if (!cleanedPathname) return ''

  return `/${cleanedPathname}${querySuffix}`
}

/**
 * 判断流程路径是否属于暂缓迁移、需回跳旧 OA 处理的合同流程（大小写不敏感精确匹配）
 */
export function isDeferredLegacyFlowPath(baseUrl?: string | null): boolean {
  const normalized = normalizeFlowBaseUrl(baseUrl)
  if (!normalized) return false
  const queryIndex = normalized.indexOf('?')
  const pathname = queryIndex === -1 ? normalized : normalized.slice(0, queryIndex)
  const canonical = pathname.replace(/\/+$/, '').toLowerCase()
  return DEFERRED_LEGACY_FLOW_PATHS.has(canonical)
}

/**
 * 构造同域旧 OA Hash 跳转地址（严禁硬编码协议或域名）
 */
export function buildLegacyOaHashUrl(targetPath: string): string {
  const normalized = normalizeFlowBaseUrl(targetPath)
  if (!normalized) return ''
  return `/#${normalized}`
}

/**
 * 构造新建流程或流程模板的发起跳转 URL
 */
export function buildFlowLaunchPath(
  baseUrl: string,
  id: number | string,
  isMod: boolean = false
): string {
  const cleanBase = normalizeFlowBaseUrl(baseUrl)
  if (!cleanBase) return ''
  const idKey = isMod ? 'wfModId' : 'wfId'
  const separator = cleanBase.includes('?') ? '&' : '?'
  return `${cleanBase}${separator}${idKey}=${id}&tacheCode=wfApply`
}

/**
 * 构造流程详情查看跳转 URL
 */
export function buildFlowDetailPath(row: FlowDetailRowLike): string {
  const path = normalizeFlowBaseUrl(row.baseUrl)
  if (!path) return ''
  const isHVal = row.isH !== undefined && row.isH !== null ? String(row.isH) : ''
  const query =
    `wfInstId=${row.wfInstId ?? ''}` +
    `&procInstId=${row.procInstId ?? ''}` +
    `&tacheCode=${row.tacheCode ?? ''}` +
    `&taskId=${row.taskId ?? ''}` +
    `&isH=${isHVal}` +
    `&userId=${row.userId ?? ''}`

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
