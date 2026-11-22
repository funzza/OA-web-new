/**
 * PC 端用户反馈与纯内存脱敏报错诊断类型定义（T-0074）
 */

/** 诊断报错来源类型 */
export type DiagnosticErrorSource = 'http' | 'vue' | 'window' | 'promise'

/** 单条已脱敏的内存报错记录 */
export interface DiagnosticErrorRecord {
  /** 报错来源 */
  source: DiagnosticErrorSource
  /** 发生时间（本地时间串，格式 YYYY-MM-DD HH:mm:ss） */
  timestamp: string
  /** HTTP 请求方法（仅 http 来源） */
  method?: string
  /** 剥离 query/hash 并脱敏后的请求路径（仅 http 来源） */
  pathname?: string
  /** HTTP 响应状态码（仅 http 来源） */
  statusCode?: number
  /** 后端业务错误码（仅 http 来源） */
  bizCode?: number
  /** 脱敏后的错误摘要文案 */
  message: string
}

/** 写入报错环形缓存的原始入参 */
export interface RecordDiagnosticErrorInput {
  source: DiagnosticErrorSource
  message: unknown
  method?: string
  pathname?: string
  statusCode?: number
  bizCode?: number
  timestamp?: string
}

/** 反馈模式：问题报错 / 优化建议 */
export type FeedbackMode = 'bug' | 'suggestion'

/** 流程页自动透传上下文（零改动挂在 FlowShell） */
export interface FeedbackFlowContext {
  flowTitle?: string
  wfId?: number | string | null
  wfInstId?: number | string | null
  procInstId?: number | string | null
  taskId?: number | string | null
}

/** 现场脱敏环境诊断快照 */
export interface FeedbackEnvironmentSnapshot {
  /** 当前页面路由 path（不含敏感 query） */
  routePath: string
  /** 是否运行在 /next/ 灰度子路径 */
  isGrayNext: boolean
  /** 当前浏览器窗口视口分辨率 */
  viewport: string
  /** 浏览器 UA 简要摘要 */
  userAgentBrief: string
  /** 流程页上下文（非流程页为空） */
  flowContext?: FeedbackFlowContext
  /** 近期纯内存脱敏报错列表（最多 5 条） */
  recentErrors: DiagnosticErrorRecord[]
}

/** 构造提交载荷入参 */
export interface FeedbackPayloadInput {
  mode: FeedbackMode
  tags: string[]
  content: string
  includeDiagnostics: boolean
  environment?: FeedbackEnvironmentSnapshot
}
