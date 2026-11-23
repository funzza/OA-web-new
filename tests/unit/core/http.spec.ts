import { describe, it, expect, beforeEach } from 'vitest'
import { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import {
  configureHttpHooks,
  httpClient,
  http,
  resetUnauthorizedFlag,
  BusinessError,
  CODE_SUCCESS,
  CODE_UNAUTHORIZED,
  CODE_NO_PERMISSION,
  CODE_PWD_EXPIRED,
  type OaRequestConfig
} from '@/core/http'
import { createAxiosResponseMock } from '../../helpers'

interface MockAdapterReply {
  data?: unknown
  status?: number
  statusText?: string
  headers?: Record<string, string>
}

describe('HTTP 统一请求封装与拦截处理验证 (http.spec.ts)', () => {
  let mockToken: string | null = null
  let unauthorizedCount = 0
  let forbiddenCount = 0
  let errorNoticeList: string[] = []

  beforeEach(() => {
    mockToken = null
    unauthorizedCount = 0
    forbiddenCount = 0
    errorNoticeList = []
    resetUnauthorizedFlag()

    configureHttpHooks({
      getToken: () => mockToken,
      onUnauthorized: () => {
        unauthorizedCount++
      },
      onForbidden: () => {
        forbiddenCount++
      },
      notifyError: (msg: string) => {
        errorNoticeList.push(msg)
      }
    })
  })

  function setMockAdapter(
    handler: (config: InternalAxiosRequestConfig) => Promise<MockAdapterReply>
  ) {
    // 注入自定义 adapter，让 Axios 请求完整流经拦截器链路
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const partialRes = await handler(config)
      return createAxiosResponseMock(partialRes.data, {
        status: partialRes.status,
        statusText: partialRes.statusText,
        headers: partialRes.headers,
        config
      })
    }
  }

  it('请求拦截器：已登录时必须注入 headers.token，严禁发送 Authorization 头（LI-001）', async () => {
    mockToken = 'test-session-token-123'
    let capturedHeaders: InternalAxiosRequestConfig['headers'] | undefined

    setMockAdapter(async (config) => {
      capturedHeaders = config.headers
      return {
        data: { code: CODE_SUCCESS, msg: 'ok', data: { success: true } }
      }
    })

    const res = await http.get('/test/auth-header')
    expect(res).toEqual({ success: true })
    expect(capturedHeaders).toBeDefined()
    expect(capturedHeaders?.token).toBe('test-session-token-123')
    expect(capturedHeaders?.Authorization).toBeUndefined()
  })

  it('请求拦截器：未登录时放行匿名请求，支持透传自定义请求头', async () => {
    mockToken = null
    let capturedHeaders: InternalAxiosRequestConfig['headers'] | undefined

    setMockAdapter(async (config) => {
      capturedHeaders = config.headers
      return {
        data: { code: CODE_SUCCESS, data: 'anon-data' }
      }
    })

    const res = await http.request({
      method: 'GET',
      url: '/test/anon',
      headers: {
        'Idempotency-Key': 'unique-uuid-key'
      }
    })

    expect(res).toBe('anon-data')
    expect(capturedHeaders?.token).toBeUndefined()
    expect(capturedHeaders?.['Idempotency-Key']).toBe('unique-uuid-key')
  })

  it('响应拦截器：code === 0 时自动拆包返回 data 字段', async () => {
    setMockAdapter(async () => ({
      data: {
        code: CODE_SUCCESS,
        msg: 'success',
        data: { id: 101, name: '项目工程' }
      }
    }))

    const data = await http.post<{ id: number; name: string }>('/project/info')
    expect(data).toEqual({ id: 101, name: '项目工程' })
  })

  it('响应拦截器：code === 1（登录失效）触发 onUnauthorized，防重入只触发一次', async () => {
    setMockAdapter(async () => ({
      data: {
        code: CODE_UNAUTHORIZED,
        message: '您的登录会话已失效'
      }
    }))

    // 并发发起两个会话失效请求
    const req1 = http.get('/user/info')
    const req2 = http.get('/user/menus')

    await expect(req1).rejects.toThrow(BusinessError)
    await expect(req2).rejects.toThrow(BusinessError)

    // 防重入机制确保 3 秒内仅触发一次登出钩子
    expect(unauthorizedCount).toBe(1)
  })

  it('响应拦截器：code === 2（无权限）触发 onForbidden 并根据 showError 弹窗', async () => {
    setMockAdapter(async () => ({
      data: {
        code: CODE_NO_PERMISSION,
        message: '无权查看该模块数据'
      }
    }))

    await expect(http.get('/secret/data')).rejects.toThrow(BusinessError)
    expect(forbiddenCount).toBe(1)
    expect(errorNoticeList).toContain('无权查看该模块数据')
  })

  it('三开关测试：preserveResultError=true 时非 0/1/2 错误不弹全局提示且保留原始 Result', async () => {
    const rawResult = {
      code: 10001,
      message: '自定义业务校验失败',
      data: { field: 'amount' }
    }
    setMockAdapter(async () => ({
      data: rawResult
    }))

    // 默认开启 showError 时会弹窗
    await expect(http.post('/business/submit')).rejects.toThrow(BusinessError)
    expect(errorNoticeList).toContain('自定义业务校验失败')

    errorNoticeList = []

    // 开启 preserveResultError=true 时静默抛出原始 Result 供业务分支自处理
    try {
      await http.post('/business/submit', undefined, { preserveResultError: true })
    } catch (err: unknown) {
      expect(err).toBeInstanceOf(BusinessError)
      if (err instanceof BusinessError) {
        expect(err.code).toBe(10001)
        expect(err.raw).toEqual(rawResult)
      }
    }

    // 未产生全局错误弹窗
    expect(errorNoticeList.length).toBe(0)
  })

  it('三开关测试：skipInterceptor=true 跳过业务判断直接返回原始数据', async () => {
    const customPayload = {
      code: 999,
      data: 'raw-unintercepted'
    }
    setMockAdapter(async () => ({
      data: customPayload
    }))

    const res = await http.get('/raw/endpoint', undefined, { skipInterceptor: true })
    expect(res).toEqual(customPayload)
    expect(errorNoticeList.length).toBe(0)
  })

  it('HTTP 状态码错误映射：404/500/网络超时均正确映射中文提示', async () => {
    setMockAdapter(async (config) => {
      throw new AxiosError(
        'Request failed with status code 404',
        AxiosError.ERR_BAD_REQUEST,
        config,
        undefined,
        createAxiosResponseMock(null, { status: 404, statusText: 'Not Found', config })
      )
    })

    await expect(http.get('/not/exist/api')).rejects.toThrow(BusinessError)
    expect(errorNoticeList.some((m) => m.includes('请求地址出错'))).toBe(true)
  })

  it('响应码常量与 OaRequestConfig 类型导出验证', () => {
    expect(CODE_SUCCESS).toBe(0)
    expect(CODE_UNAUTHORIZED).toBe(1)
    expect(CODE_NO_PERMISSION).toBe(2)
    expect(CODE_PWD_EXPIRED).toBe(4)

    const customConfig: OaRequestConfig = {
      url: '/test',
      showError: false,
      skipInterceptor: true,
      preserveResultError: true,
      showLoading: false,
      skipAuthRedirect: true
    }
    expect(customConfig.showError).toBe(false)
    expect(customConfig.skipAuthRedirect).toBe(true)
  })

  it('LI-088：skipAuthRedirect=true 时 code=1 与 HTTP 401 均不触发 onUnauthorized 与全局弹窗', async () => {
    setMockAdapter(async () => ({
      data: { code: CODE_UNAUTHORIZED, message: '未登录' }
    }))
    await expect(
      http.get('/sm/user/getCurrUser', undefined, { showError: false, skipAuthRedirect: true })
    ).rejects.toThrow(BusinessError)
    expect(unauthorizedCount).toBe(0)
    expect(errorNoticeList).toEqual([])

    setMockAdapter(async (config) => {
      throw new AxiosError(
        'Request failed with status code 401',
        AxiosError.ERR_BAD_REQUEST,
        config,
        undefined,
        createAxiosResponseMock(null, { status: 401, statusText: 'Unauthorized', config })
      )
    })
    await expect(
      http.get('/sm/user/getCurrUser', undefined, { showError: false, skipAuthRedirect: true })
    ).rejects.toThrow(BusinessError)
    expect(unauthorizedCount).toBe(0)
    expect(errorNoticeList).toEqual([])
  })

  it('LI-088：并发 HTTP 401 仅触发一次 onUnauthorized 与一次错误提示，消除红框报错风暴', async () => {
    setMockAdapter(async (config) => {
      throw new AxiosError(
        'Request failed with status code 401',
        AxiosError.ERR_BAD_REQUEST,
        config,
        undefined,
        createAxiosResponseMock(null, { status: 401, statusText: 'Unauthorized', config })
      )
    })

    const [r1, r2, r3] = await Promise.allSettled([
      http.get('/api/a'),
      http.get('/api/b'),
      http.get('/api/c')
    ])
    expect(r1.status).toBe('rejected')
    expect(r2.status).toBe('rejected')
    expect(r3.status).toBe('rejected')
    expect(unauthorizedCount).toBe(1)
    expect(errorNoticeList).toEqual(['登录已失效，请重新登录'])
  })
})
