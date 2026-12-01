/**
 * Axios 统一请求封装与拦截处理
 * 依据：docs/decisions.md (D6.6, D15, D18) 及 docs/legacy-issues.md (LI-001, LI-048)
 * 对齐旧前端：D:\hf-project\oa\frontend\src\common\js\http\axios.js + httpAdapter.js
 */

import axios, {
  type AxiosError,
  type AxiosInstance,
  type AxiosResponse,
  type InternalAxiosRequestConfig
} from 'axios'
import type { ApiResult } from '@/types/api'
import { recordDiagnosticError } from '../feedback/errorBuffer'
import { stripUrlQuery } from '../feedback/sanitizer'
import { startLoading, stopLoading } from '../loading'
import { swStorage } from '../storage'
import { getSessionAbortSignal, resolveApiBaseUrl } from '@/core/platform/runtime'
import {
  CODE_NO_PERMISSION,
  CODE_SUCCESS,
  CODE_UNAUTHORIZED,
  CODE_UNKNOWN,
  BusinessError,
  getHttpHooks,
  type OaRequestConfig,
  type OaRequestOptions
} from './types'

declare module 'axios' {
  export interface AxiosRequestConfig {
    showError?: boolean
    skipInterceptor?: boolean
    preserveResultError?: boolean
    showLoading?: boolean
    skipAuthRedirect?: boolean
  }
}

/** 后端未提供明确业务提示或返回 ResultStatus.UNKNOW_ERROR("未知错误") 时的友好兜底文案（D28 / P0-8） */
const DEFAULT_BIZ_ERROR_MESSAGE = '服务暂时开小差，请稍后重试'

function resolveBizErrorMessage(rawMessage?: string, rawMsg?: string): string {
  const candidate = (rawMessage || rawMsg || '').trim()
  if (!candidate || candidate === '未知错误') {
    return DEFAULT_BIZ_ERROR_MESSAGE
  }
  return candidate
}

/** 并发 401 / code=1 防重入标志，避免瞬间多次触发登出弹窗或重定向 */
let isHandlingUnauthorized = false

export function resetUnauthorizedFlag(): void {
  isHandlingUnauthorized = false
}

function resolveHttpErrorMessage(error: AxiosError): string {
  if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
    return '网络请求超时！'
  }
  if (!error.response) {
    return '网络请求异常！'
  }

  const status = error.response.status
  switch (status) {
    case 400:
      return '请求错误'
    case 401:
      return '登录已失效，请重新登录'
    case 403:
      return '拒绝访问'
    case 404:
      return `请求地址出错: ${error.config?.url || ''}`
    case 408:
      return '请求超时'
    case 500:
      return '服务器内部错误'
    case 501:
      return '服务未实现'
    case 502:
      return '网关错误'
    case 503:
      return '服务不可用'
    case 504:
      return '网关超时'
    case 505:
      return 'HTTP版本不受支持'
    default:
      return `请求失败 (${status})`
  }
}

export function createHttpClient(): AxiosInstance {
  // T-0082：移除顶层固化 baseURL，改由请求拦截器每次实时解析（支持运行时动态换服）
  const instance = axios.create({
    timeout: 60000,
    headers: {
      'Content-Type': 'application/json;charset=UTF-8'
    }
  })

  // 请求拦截器
  instance.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
      // 默认开启 Loading
      if (config.showLoading !== false) {
        startLoading()
      }

      // 动态网关基址与会话取消信号（T-0082：登出/换服时 abortInFlightOnLogout 取消在途请求）
      config.baseURL = config.baseURL || resolveApiBaseUrl()
      config.signal = config.signal ?? getSessionAbortSignal()

      // 请求头注入 token（LI-001：后端 OAuth2Filter 仅识别小写 token 头，严禁发送 Authorization）
      const hooks = getHttpHooks()
      const token = hooks.getToken() ?? swStorage.get<string>('token')
      if (token && config.headers) {
        config.headers.token = token
      }

      // 默认开关填充
      config.showError = config.showError !== false
      config.skipInterceptor = Boolean(config.skipInterceptor)
      config.preserveResultError = Boolean(config.preserveResultError)
      config.skipAuthRedirect = Boolean(config.skipAuthRedirect)

      return config
    },
    (error) => {
      stopLoading()
      return Promise.reject(error)
    }
  )

  // 响应拦截器
  instance.interceptors.response.use(
    (response: AxiosResponse) => {
      const config = response.config
      if (config.showLoading !== false) {
        stopLoading()
      }

      // 跳过拦截器模式：直接返回 response.data
      if (config.skipInterceptor) {
        return response
      }

      const resData = response.data as ApiResult<unknown>
      // 后端响应体标准规范包含 code 字段
      if (resData && typeof resData === 'object' && 'code' in resData) {
        const code = resData.code

        if (code === CODE_SUCCESS) {
          // 成功直接放行
          return response
        }

        const hooks = getHttpHooks()
        const rawBizMsg = (resData.message || resData.msg || '').trim()
        const errMsg = resolveBizErrorMessage(resData.message, resData.msg)
        const diagnosticMsg = rawBizMsg || '(空)'

        // 记录脱敏后的原始业务错误到纯内存环形缓存（保留原始报错便于排障；内部自动跳过 /msg/feedBack 并剥离 query）
        recordDiagnosticError({
          source: 'http',
          method: (config.method || 'GET').toUpperCase(),
          pathname: config.url || '',
          statusCode: response.status,
          bizCode: code,
          message: diagnosticMsg
        })

        if (code === CODE_UNAUTHORIZED) {
          if (!config.skipAuthRedirect && !isHandlingUnauthorized) {
            isHandlingUnauthorized = true
            hooks.onUnauthorized()
            // 3 秒后解禁重入标志
            setTimeout(() => {
              isHandlingUnauthorized = false
            }, 3000)
          }
          return Promise.reject(new BusinessError(code, errMsg, resData))
        }

        if (code === CODE_NO_PERMISSION) {
          if (config.showError) {
            hooks.notifyError(errMsg)
          }
          hooks.onForbidden()
          return Promise.reject(new BusinessError(code, errMsg, resData))
        }

        // 其余业务错误
        if (config.preserveResultError) {
          // 绩效等模块依赖 preserveResultError：非 0/1/2 不弹全局提示，以原始 Result 抛出
          return Promise.reject(new BusinessError(code, errMsg, resData))
        }

        if (config.showError) {
          hooks.notifyError(errMsg)
        }
        return Promise.reject(new BusinessError(code, errMsg, resData))
      }

      // 非标准 Result（如 Blob 或第三方响应）直接放行
      return response
    },
    (error: AxiosError) => {
      const config = error.config ?? error.response?.config

      // 会话级取消（登出/换服触发 abort）：静默短路，严禁弹网络异常红框或跳登录（T-0082）
      if (axios.isCancel(error) || error.code === 'ERR_CANCELED') {
        if (config?.showLoading !== false) {
          stopLoading()
        }
        return Promise.reject(error)
      }

      if (config?.showLoading !== false) {
        stopLoading()
      }

      if (config?.skipInterceptor) {
        return Promise.reject(error)
      }

      const hooks = getHttpHooks()
      const message = resolveHttpErrorMessage(error)
      const cleanPathname = stripUrlQuery(config?.url)
      const diagnosticMessage =
        error.response?.status === 404 ? `请求地址出错: ${cleanPathname}` : message

      // 记录脱敏后的 HTTP 异常到纯内存环形缓存（内部自动跳过 /msg/feedBack 并剥离 query，绝不记录 body/header/token/params）
      recordDiagnosticError({
        source: 'http',
        method: (config?.method || 'GET').toUpperCase(),
        pathname: cleanPathname,
        statusCode: error.response?.status,
        message: diagnosticMessage
      })

      if (error.response?.status === 401) {
        if (!config?.skipAuthRedirect && !isHandlingUnauthorized) {
          isHandlingUnauthorized = true
          if (config?.showError !== false) {
            hooks.notifyError(message)
          }
          hooks.onUnauthorized()
          setTimeout(() => {
            isHandlingUnauthorized = false
          }, 3000)
        }
      } else if (config?.showError !== false) {
        hooks.notifyError(message)
      }

      return Promise.reject(
        new BusinessError(
          error.response?.status ?? CODE_UNKNOWN,
          message,
          error.response?.data ?? error
        )
      )
    }
  )

  return instance
}

export const httpClient = createHttpClient()

/** 类型化 HTTP 工具方法集合 */
export const http = {
  async request<T = unknown>(config: OaRequestConfig): Promise<T> {
    const res = await httpClient.request<ApiResult<T> | T>(config)
    if (config.skipInterceptor) {
      return res.data as T
    }
    const apiResult = res.data as ApiResult<T>
    if (apiResult && typeof apiResult === 'object' && 'code' in apiResult) {
      return apiResult.data as T
    }
    return res.data as T
  },

  get<T = unknown>(url: string, params?: unknown, options?: OaRequestOptions): Promise<T> {
    return this.request<T>({
      method: 'GET',
      url,
      params,
      ...options
    })
  },

  post<T = unknown>(url: string, data?: unknown, options?: OaRequestOptions): Promise<T> {
    return this.request<T>({
      method: 'POST',
      url,
      data,
      ...options
    })
  },

  put<T = unknown>(url: string, data?: unknown, options?: OaRequestOptions): Promise<T> {
    return this.request<T>({
      method: 'PUT',
      url,
      data,
      ...options
    })
  },

  delete<T = unknown>(url: string, params?: unknown, options?: OaRequestOptions): Promise<T> {
    return this.request<T>({
      method: 'DELETE',
      url,
      params,
      ...options
    })
  }
}
