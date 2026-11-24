/**
 * 反馈载荷构造器、现场诊断采集与 1800 字符硬限裁剪器（T-0074）
 */

import { getRecentDiagnosticErrors } from './errorBuffer'
import { sanitizeDiagnosticText, stripUrlQuery, truncateUtf16Safe } from './sanitizer'
import { getCurrentPathname } from '@/core/platform/navigation'
import type {
  DiagnosticErrorRecord,
  FeedbackEnvironmentSnapshot,
  FeedbackFlowContext,
  FeedbackPayloadInput
} from './types'

export { truncateUtf16Safe }

export const FEEDBACK_MAX_LENGTH = 1800
export const FEEDBACK_PREFIX_BUG = '[PC网页版][问题报错]'
export const FEEDBACK_PREFIX_SUGGESTION = '[PC网页版][优化建议]'
export const FEEDBACK_TRUNCATED_SUFFIX = '\n...(诊断信息已截断)'

/** 一线员工高频快捷问题标签（6 枚） */
export const FEEDBACK_BUG_TAGS: readonly string[] = [
  '页面报错/白屏',
  '按钮点不动/无响应',
  '数据加载异常',
  '提交/审批失败',
  '样式错位/显示不全',
  '流程卡住/找不到节点'
]

/**
 * 判断非空值（防御后端 Jackson2Object 将 null 序列化为空串 "" 的陷阱）
 */
function hasNonEmptyValue(val: number | string | null | undefined): val is number | string {
  return val !== '' && val != null && String(val).trim() !== ''
}

/**
 * 提取浏览器 UA 简要摘要（不暴露冗余设备指纹）
 */
export function parseUserAgentBrief(ua: string): string {
  const cleanUa = sanitizeDiagnosticText(ua)
  if (!cleanUa) {
    return '未知浏览器'
  }

  let browser = '未知浏览器'
  const edgeMatch = cleanUa.match(/Edg\/(\d+(?:\.\d+)?)/)
  const chromeMatch = cleanUa.match(/Chrome\/(\d+(?:\.\d+)?)/)
  const firefoxMatch = cleanUa.match(/Firefox\/(\d+(?:\.\d+)?)/)
  const safariMatch = cleanUa.match(/Version\/(\d+(?:\.\d+)?).*Safari/)

  if (edgeMatch) {
    browser = `Edge ${edgeMatch[1]}`
  } else if (chromeMatch) {
    browser = `Chrome ${chromeMatch[1]}`
  } else if (firefoxMatch) {
    browser = `Firefox ${firefoxMatch[1]}`
  } else if (safariMatch) {
    browser = `Safari ${safariMatch[1]}`
  }

  let os = ''
  if (/Windows/i.test(cleanUa)) {
    os = 'Windows'
  } else if (/Mac OS X|Macintosh/i.test(cleanUa)) {
    os = 'macOS'
  } else if (/Linux/i.test(cleanUa)) {
    os = 'Linux'
  }

  return os ? `${browser} / ${os}` : browser
}

/**
 * 格式化流程上下文摘要
 */
export function formatFlowContextSummary(flowContext?: FeedbackFlowContext): string {
  if (!flowContext) {
    return ''
  }

  const parts: string[] = []
  if (hasNonEmptyValue(flowContext.flowTitle)) {
    parts.push(`流程=${sanitizeDiagnosticText(flowContext.flowTitle)}`)
  }
  if (hasNonEmptyValue(flowContext.wfId)) {
    parts.push(`wfId=${flowContext.wfId}`)
  }
  if (hasNonEmptyValue(flowContext.wfInstId)) {
    parts.push(`wfInstId=${flowContext.wfInstId}`)
  }
  if (hasNonEmptyValue(flowContext.procInstId)) {
    parts.push(`procInstId=${flowContext.procInstId}`)
  }
  if (hasNonEmptyValue(flowContext.taskId)) {
    parts.push(`taskId=${flowContext.taskId}`)
  }

  return parts.join(', ')
}

/**
 * 格式化单条诊断错误记录
 */
export function formatDiagnosticErrorLine(record: DiagnosticErrorRecord): string {
  const metaParts: string[] = [record.timestamp, record.source]
  if (record.method) {
    metaParts.push(record.method)
  }
  if (record.pathname) {
    metaParts.push(record.pathname)
  }
  if (typeof record.statusCode === 'number') {
    metaParts.push(`http=${record.statusCode}`)
  }
  if (typeof record.bizCode === 'number') {
    metaParts.push(`code=${record.bizCode}`)
  }
  return `- [${metaParts.join(' | ')}] ${record.message}`
}

/**
 * 格式化现场诊断上下文块
 */
export function formatEnvironmentDiagnostics(env?: FeedbackEnvironmentSnapshot): string {
  if (!env) {
    return ''
  }

  const lines: string[] = ['--- 现场诊断上下文 ---']
  const cleanRoute = stripUrlQuery(env.routePath) || '/'
  lines.push(`来源路由: ${cleanRoute}`)
  lines.push(`灰度路径: ${env.isGrayNext ? '是 (/next/)' : '否 (/)'}`)

  if (env.viewport) {
    lines.push(`窗口分辨率: ${env.viewport}`)
  }
  if (env.userAgentBrief) {
    lines.push(`浏览器: ${sanitizeDiagnosticText(env.userAgentBrief)}`)
  }

  const flowSummary = formatFlowContextSummary(env.flowContext)
  if (flowSummary) {
    lines.push(`流程上下文: ${flowSummary}`)
  }

  const errors = Array.isArray(env.recentErrors) ? env.recentErrors : []
  if (errors.length > 0) {
    lines.push(`近期脱敏报错(${errors.length}条):`)
    for (const item of errors) {
      lines.push(formatDiagnosticErrorLine(item))
    }
  } else {
    lines.push('近期脱敏报错: 无')
  }

  return lines.join('\n')
}

/**
 * 采集当前浏览器与纯内存报错快照（兼容单测 / SSR 环境）
 */
export function collectEnvironmentSnapshot(options?: {
  routePath?: string
  flowContext?: FeedbackFlowContext
}): FeedbackEnvironmentSnapshot {
  const hasWindow = typeof window !== 'undefined'
  const hasNavigator = typeof navigator !== 'undefined'

  const baseUrl = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/'
  // T-0082：路径快照经平台导航适配器获取（协议守卫降级，防止 file:// 物理路径泄露）
  const winPathname = getCurrentPathname()
  const isGrayNext = baseUrl.startsWith('/next') || winPathname.startsWith('/next')

  const rawRoute = options?.routePath || winPathname || '/'
  const viewport = hasWindow ? `${window.innerWidth}x${window.innerHeight}` : 'unknown'
  const userAgentBrief = hasNavigator
    ? parseUserAgentBrief(navigator.userAgent || '')
    : '未知浏览器'

  return {
    routePath: stripUrlQuery(rawRoute) || '/',
    isGrayNext,
    viewport,
    userAgentBrief,
    flowContext: options?.flowContext,
    recentErrors: getRecentDiagnosticErrors()
  }
}

/**
 * 构造提交至 POST /msg/feedBack 的 msgDetail 文本
 * - 固定前缀：[PC网页版][问题报错] 或 [PC网页版][优化建议]
 * - 硬限 <= 1800 字符（UTF-16 安全边界）
 * - 截断优先级：完整保留前缀、快捷标签与用户正文，仅截断末尾诊断上下文
 */
export function buildFeedbackPayload(input: FeedbackPayloadInput): string {
  const prefix = input.mode === 'bug' ? FEEDBACK_PREFIX_BUG : FEEDBACK_PREFIX_SUGGESTION
  const cleanTags = Array.isArray(input.tags)
    ? input.tags.map((item) => sanitizeDiagnosticText(item)).filter(Boolean)
    : []
  const cleanContent = sanitizeDiagnosticText(input.content)

  const coreLines: string[] = [prefix]
  if (input.mode === 'bug' && cleanTags.length > 0) {
    coreLines.push(`快捷标签: ${cleanTags.join('、')}`)
  }
  if (cleanContent) {
    const label = input.mode === 'bug' ? '问题描述' : '建议内容'
    coreLines.push(`${label}: ${cleanContent}`)
  }

  const coreText = coreLines.join('\n')

  if (coreText.length >= FEEDBACK_MAX_LENGTH) {
    return truncateUtf16Safe(coreText, FEEDBACK_MAX_LENGTH)
  }

  if (!input.includeDiagnostics || !input.environment) {
    return coreText
  }

  const diagText = formatEnvironmentDiagnostics(input.environment)
  if (!diagText) {
    return coreText
  }

  const separator = '\n\n'
  const combined = `${coreText}${separator}${diagText}`
  if (combined.length <= FEEDBACK_MAX_LENGTH) {
    return combined
  }

  const budgetForDiag = FEEDBACK_MAX_LENGTH - coreText.length - separator.length
  if (budgetForDiag <= 0) {
    return coreText
  }

  if (budgetForDiag <= FEEDBACK_TRUNCATED_SUFFIX.length) {
    const trimmedSuffix = FEEDBACK_TRUNCATED_SUFFIX.trimStart()
    if (coreText.length + 1 + trimmedSuffix.length <= FEEDBACK_MAX_LENGTH) {
      return `${coreText}\n${trimmedSuffix}`
    }
    return coreText
  }

  const clippedDiag = truncateUtf16Safe(diagText, budgetForDiag - FEEDBACK_TRUNCATED_SUFFIX.length)
  return `${coreText}${separator}${clippedDiag}${FEEDBACK_TRUNCATED_SUFFIX}`
}
