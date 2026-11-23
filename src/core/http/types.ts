/**
 * HTTP 核心层类型定义
 * 依据：docs/decisions.md (D6.6, D15, D18) 及 docs/legacy-issues.md (LI-001, LI-048)
 */

import type { AxiosRequestConfig } from 'axios'

export {
  extractOaFailedResult,
  extractOaFailureReason,
  isOaFailedResult,
  type OaFailedResult,
  type OaFailedResultData
} from '@/types/api'

export const CODE_SUCCESS = 0
export const CODE_UNAUTHORIZED = 1
export const CODE_NO_PERMISSION = 2
export const CODE_DUPLICATE = 3
export const CODE_PWD_EXPIRED = 4
export const CODE_UNKNOWN = -1

/** OA 专属请求配置参数 */
export interface OaRequestOptions {
  /** 是否弹出全局错误提示（默认 true） */
  showError?: boolean
  /** 是否跳过统一业务拦截器直接返回原始响应（默认 false） */
  skipInterceptor?: boolean
  /**
   * 默认 false。为 true 时，HTTP 200 且顶层 code 非 0/1/2 的业务失败
   * 以原始 Result 对象挂载于 BusinessError.raw reject 且不弹全局提示（由调用方自行处理）；
   * code 1/2 仍走全局流程。对齐旧 axios.js:57 与 http.js:104
   */
  preserveResultError?: boolean
  /** 是否计入全局 150ms 防抖 Loading（默认 true） */
  showLoading?: boolean
  /** 是否跳过登录失效（code=1 / HTTP 401）时的全局登出重定向（用于冷启动静默验活等场景，默认 false） */
  skipAuthRedirect?: boolean
}

/** 扩展 AxiosRequestConfig，包含 OA 自定义请求控制项 */
export type OaRequestConfig = AxiosRequestConfig & OaRequestOptions

/**
 * 业务异常结构，携带后端原始 Result 对象或底层传输错误
 *
 * @backend-debt(BD-002) 后端 Result.java:8-71、BaseExceptionHandler.java:44-235 与 OAuth2Filter.java:82-118
 * 在 HTTP 200 响应内混排认证/权限/业务异常码，并在校验异常时将 HTTP 状态码写入 Result.code；
 * 配合 @/types/api 同源导出的 isOaFailedResult / extractOaFailedResult / extractOaFailureReason
 * （同时供受 no-restricted-imports 约束的业务模块直接从 @/types/api 按需引入），统一按 .raw 结构判别业务拒绝。
 */
export class BusinessError extends Error {
  constructor(
    public readonly code: number,
    message: string,
    public readonly raw: unknown
  ) {
    super(message)
    this.name = 'BusinessError'
    Object.setPrototypeOf(this, BusinessError.prototype)
  }
}

/** 全局 HTTP 外部回调钩子（注入认证、路由与消息通知，避免核心网络层与 Pinia/Router 循环依赖） */
export interface HttpHooks {
  getToken: () => string | null | undefined
  onUnauthorized: () => void
  onForbidden: () => void
  notifyError: (msg: string) => void
}

let activeHooks: HttpHooks = {
  getToken: () => null,
  onUnauthorized: () => {},
  onForbidden: () => {},
  notifyError: () => {}
}

/** 注册全局 HTTP 外部钩子 */
export function configureHttpHooks(hooks: Partial<HttpHooks>): void {
  activeHooks = { ...activeHooks, ...hooks }
}

/** 获取当前生效的全局钩子 */
export function getHttpHooks(): HttpHooks {
  return activeHooks
}
