/**
 * 通用分页、响应信封、业务异常、附件元数据与 Axios 响应强类型测试桩工厂
 * 对齐契约：src/types/api.ts、src/core/http/types.ts、src/api/file/index.ts
 */

import { AxiosHeaders, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import type { MockInstance } from 'vitest'
import type { UploadedFileItem } from '@/api/file'
import { BusinessError } from '@/core/http'
import type { ApiResult, OaEmptyResult, PageInfo } from '@/types/api'

/** 构造对齐后端 PageHelper PageInfo<T> / MyPageHelp<T> 的强类型分页响应桩 */
export function createMockPageResult<T>(
  list: T[],
  overrides?: Partial<Omit<PageInfo<T>, 'list'>>
): PageInfo<T> {
  const pageSize = overrides?.pageSize ?? 10
  const total = overrides?.total ?? list.length
  const pages = overrides?.pages ?? (total > 0 ? Math.ceil(total / Math.max(pageSize, 1)) : 0)
  const pageNum = overrides?.pageNum ?? 1
  const pageNo = overrides?.pageNo ?? pageNum

  return {
    list,
    total,
    pageSize,
    pages,
    pageNum,
    pageNo,
    ...overrides
  }
}

/** createMockPageResult 的同义命名别名（对齐 PageInfo<T> 命名习惯） */
export function createPageInfoMock<T>(
  list: T[],
  overrides?: Partial<Omit<PageInfo<T>, 'list'>>
): PageInfo<T> {
  return createMockPageResult(list, overrides)
}

/** 构造空列表标准分页响应桩（total=0, pages=0, pageNum=1, pageSize=10） */
export function createEmptyPageInfoMock<T = never>(pageSize: number = 10): PageInfo<T> {
  return createMockPageResult<T>([], {
    total: 0,
    pages: 0,
    pageNum: 1,
    pageNo: 1,
    pageSize
  })
}

/** 构造未剥壳的后端原始 ApiResult<T> 响应包（供 skipInterceptor 或 Axios Adapter 层使用） */
export function createApiResultMock<T>(
  data: T,
  overrides?: Partial<Omit<ApiResult<T>, 'data'>>
): ApiResult<T> {
  return {
    code: 0,
    msg: 'success',
    message: 'success',
    ...overrides,
    data
  }
}

/**
 * 构造后端无参 Result.success() 空响应值（对齐 Jackson2Object 序列化契约）
 * 默认返回空串 '' 以覆盖后端 null 序列化为空串的真实形态
 */
export function createOaEmptyResultMock(variant?: '' | null | undefined): OaEmptyResult {
  return arguments.length === 0 ? '' : variant
}

/** 构造统一业务异常 BusinessError 实例（兼容 preserveResultError 分叉与常规业务码拒绝） */
export function createBusinessErrorMock<TRaw = ApiResult<null>>(
  code: number,
  message: string,
  raw?: TRaw
): BusinessError {
  const fallbackRaw: ApiResult<null> = {
    code,
    msg: message,
    message,
    data: null
  }
  return new BusinessError(code, message, raw !== undefined ? raw : fallbackRaw)
}

/** 构造标准上传附件元数据 UploadedFileItem（对齐 FileController /upload 与详情回填结构） */
export function createUploadedFileItemMock(
  overrides?: Partial<UploadedFileItem>
): UploadedFileItem {
  return {
    fileId: 10001,
    fileName: 'mock-attachment.pdf',
    filePath: '/upload/2026/mock-attachment.pdf',
    fileType: 'pdf',
    ...overrides
  }
}

/** 基于 AxiosHeaders 零强转构造完整合法的 AxiosResponse<T> */
export function createAxiosResponseMock<T>(
  data: T,
  overrides?: {
    status?: number
    statusText?: string
    headers?: Record<string, string>
    config?: Partial<InternalAxiosRequestConfig>
  }
): AxiosResponse<T> {
  const rawConfigHeaders = overrides?.config?.headers
  const configHeaders =
    rawConfigHeaders instanceof AxiosHeaders ? rawConfigHeaders : new AxiosHeaders(rawConfigHeaders)

  const config: InternalAxiosRequestConfig = {
    ...overrides?.config,
    headers: configHeaders
  }

  return {
    data,
    status: overrides?.status ?? 200,
    statusText: overrides?.statusText ?? 'OK',
    headers: overrides?.headers ?? {},
    config
  }
}

/** 提取已被调用的 API spy 首参（默认取最近一次调用，支持指定 callIndex），保持参数强类型推导 */
export function captureLastApiPayload<TArgs extends unknown[], TReturn>(
  spy: MockInstance<(...args: TArgs) => TReturn>,
  callIndex?: number
): TArgs[0] {
  const calls = spy.mock.calls
  if (calls.length === 0) {
    throw new Error('Expected API spy to have been called at least once, but mock.calls is empty.')
  }
  const index = callIndex !== undefined ? callIndex : calls.length - 1
  const targetCall = calls[index]
  if (!targetCall) {
    throw new Error(
      `Expected API spy call at index ${index}, but mock.calls length is ${calls.length}.`
    )
  }
  return targetCall[0]
}

/**
 * 受控脏入参辅助器：仅用于单测显式模拟 Jackson2Object 空串、null 或异常运行时输入
 * 集中收敛于此，禁止在业务单测中散落多级类型断言
 */
export function asDirtyBackendPayload<TTarget>(raw: unknown): TTarget {
  return raw as TTarget
}
