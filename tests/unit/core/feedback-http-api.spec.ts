import { describe, it, expect, beforeEach } from 'vitest'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { submitFeedbackApi } from '@/api/msg'
import { REDACTED_TEXT, clearDiagnosticErrors, getRecentDiagnosticErrors } from '@/core/feedback'
import {
  BusinessError,
  CODE_SUCCESS,
  configureHttpHooks,
  http,
  httpClient,
  resetUnauthorizedFlag
} from '@/core/http'

describe('反馈接口契约与 HTTP 拦截器脱敏采集验证 (feedback-http-api.spec.ts)', () => {
  beforeEach(() => {
    clearDiagnosticErrors()
    resetUnauthorizedFlag()
    configureHttpHooks({
      getToken: () => 'top_secret_session_token_value',
      onUnauthorized: () => {},
      onForbidden: () => {},
      notifyError: () => {}
    })
  })

  function setMockAdapter(
    handler: (config: InternalAxiosRequestConfig) => Promise<Partial<AxiosResponse>>
  ): void {
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const partialRes = await handler(config)
      return {
        data: partialRes.data,
        status: partialRes.status ?? 200,
        statusText: partialRes.statusText ?? 'OK',
        headers: partialRes.headers ?? {},
        config
      } as AxiosResponse
    }
  }

  it('submitFeedbackApi 严格以 POST /msg/feedBack 传 { msgDetail } 并返回雪花 msgId', async () => {
    let capturedMethod = ''
    let capturedUrl = ''
    let capturedBody = ''
    let capturedShowLoading: boolean | undefined

    setMockAdapter(async (config) => {
      capturedMethod = (config.method || '').toUpperCase()
      capturedUrl = config.url || ''
      capturedBody = typeof config.data === 'string' ? config.data : JSON.stringify(config.data)
      capturedShowLoading = config.showLoading
      return {
        data: {
          code: CODE_SUCCESS,
          msg: 'success',
          data: '1850123456789012345'
        }
      }
    })

    const msgId = await submitFeedbackApi({
      msgDetail: '[PC网页版][问题报错]\n快捷标签: 页面报错/白屏'
    })

    expect(capturedMethod).toBe('POST')
    expect(capturedUrl).toBe('/msg/feedBack')
    expect(JSON.parse(capturedBody)).toEqual({
      msgDetail: '[PC网页版][问题报错]\n快捷标签: 页面报错/白屏'
    })
    expect(capturedShowLoading).toBe(false)
    expect(msgId).toBe('1850123456789012345')
  })

  it('HTTP 异常与业务非 0 报错自动写入脱敏环形缓存，绝不泄露 body/header/token/query 明文', async () => {
    const md5Secret = '0123456789abcdef0123456789abcdef'

    // 1. 业务非 0 错误分支
    setMockAdapter(async () => ({
      status: 200,
      data: {
        code: 500,
        message: `审批失败 token=biz_tok_999 sign=${md5Secret}`
      }
    }))

    await expect(
      http.request({
        method: 'POST',
        url: '/busi/leave/submit?token=query_secret_111',
        data: { password: 'body_password_222' },
        headers: { 'X-Custom-Secret': 'header_secret_333' }
      })
    ).rejects.toThrow(BusinessError)

    // 2. HTTP 500 错误分支
    setMockAdapter(async (config) => {
      const err = new Error('Request failed with status code 500') as Error & {
        config?: InternalAxiosRequestConfig
        response?: { status: number; data: null; config: InternalAxiosRequestConfig }
      }
      err.config = config
      err.response = { status: 500, data: null, config }
      throw err
    })

    await expect(http.get('/sys/user/info?pwd=query_pwd_444')).rejects.toThrow(BusinessError)

    const records = getRecentDiagnosticErrors()
    expect(records.length).toBe(2)

    const bizRecord = records[0]
    expect(bizRecord.source).toBe('http')
    expect(bizRecord.method).toBe('POST')
    expect(bizRecord.pathname).toBe('/busi/leave/submit')
    expect(bizRecord.statusCode).toBe(200)
    expect(bizRecord.bizCode).toBe(500)
    expect(bizRecord.message).toContain(`token=${REDACTED_TEXT}`)
    expect(bizRecord.message).toContain(`sign=${REDACTED_TEXT}`)

    const serialized = JSON.stringify(records)
    expect(serialized).not.toContain('query_secret_111')
    expect(serialized).not.toContain('body_password_222')
    expect(serialized).not.toContain('header_secret_333')
    expect(serialized).not.toContain('top_secret_session_token_value')
    expect(serialized).not.toContain('biz_tok_999')
    expect(serialized).not.toContain(md5Secret)
    expect(serialized).not.toContain('query_pwd_444')

    const httpRecord = records[1]
    expect(httpRecord.method).toBe('GET')
    expect(httpRecord.pathname).toBe('/sys/user/info')
    expect(httpRecord.statusCode).toBe(500)
  })

  it('HTTP 404 场景写入诊断缓存的 message 仅保留剥离 query 后的 pathname，不泄露任意业务查询参数', async () => {
    setMockAdapter(async (config) => {
      const err = new Error('Request failed with status code 404') as Error & {
        config?: InternalAxiosRequestConfig
        response?: { status: number; data: null; config: InternalAxiosRequestConfig }
      }
      err.config = config
      err.response = { status: 404, data: null, config }
      throw err
    })

    await expect(
      http.get('/busi/staff/detail?idCard=110101199001011234&mobile=13800138000&token=secret999')
    ).rejects.toThrow(BusinessError)

    const records = getRecentDiagnosticErrors()
    expect(records.length).toBe(1)
    expect(records[0].statusCode).toBe(404)
    expect(records[0].pathname).toBe('/busi/staff/detail')
    expect(records[0].message).toBe('请求地址出错: /busi/staff/detail')

    const serialized = JSON.stringify(records)
    expect(serialized).not.toContain('idCard')
    expect(serialized).not.toContain('110101199001011234')
    expect(serialized).not.toContain('mobile')
    expect(serialized).not.toContain('13800138000')
    expect(serialized).not.toContain('secret999')
  })

  it('/msg/feedBack 自身报错（业务失败与 HTTP 异常）均跳过环形缓存，防止自递归', async () => {
    setMockAdapter(async () => ({
      status: 200,
      data: {
        code: 500,
        message: '反馈保存异常'
      }
    }))

    await expect(submitFeedbackApi({ msgDetail: 'test' })).rejects.toThrow(BusinessError)
    expect(getRecentDiagnosticErrors().length).toBe(0)

    setMockAdapter(async (config) => {
      const err = new Error('Network error') as Error & {
        config?: InternalAxiosRequestConfig
        response?: { status: number; data: null; config: InternalAxiosRequestConfig }
      }
      err.config = config
      err.response = { status: 502, data: null, config }
      throw err
    })

    await expect(submitFeedbackApi({ msgDetail: 'test' })).rejects.toThrow(BusinessError)
    expect(getRecentDiagnosticErrors().length).toBe(0)
  })
})
