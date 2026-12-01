import { describe, it, expect, beforeEach } from 'vitest'
import type { InternalAxiosRequestConfig } from 'axios'
import { clearDiagnosticErrors, getRecentDiagnosticErrors } from '@/core/feedback'
import {
  BusinessError,
  CODE_NO_PERMISSION,
  CODE_UNAUTHORIZED,
  configureHttpHooks,
  http,
  httpClient,
  resetUnauthorizedFlag
} from '@/core/http'
import { createAxiosResponseMock } from '../../../helpers'

describe('HTTP 业务兜底错误文案收敛验证 (instance-fallback.spec.ts)', () => {
  let errorNoticeList: string[] = []
  let unauthorizedCount = 0
  let forbiddenCount = 0

  beforeEach(() => {
    errorNoticeList = []
    unauthorizedCount = 0
    forbiddenCount = 0
    clearDiagnosticErrors()
    resetUnauthorizedFlag()

    configureHttpHooks({
      getToken: () => 'mock-token',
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

  function mockReply(data: unknown) {
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) =>
      createAxiosResponseMock(data, { status: 200, statusText: 'OK', config })
  }

  it('后端返回 code=-1 且 message 为 "未知错误" 时：用户提示收敛为友好文案，诊断缓存保留原始 "未知错误"', async () => {
    mockReply({ code: -1, message: '未知错误' })

    await expect(http.get('/api/list')).rejects.toMatchObject({
      name: 'BusinessError',
      code: -1,
      message: '服务暂时开小差，请稍后重试'
    })
    expect(errorNoticeList).toEqual(['服务暂时开小差，请稍后重试'])

    const records = getRecentDiagnosticErrors()
    expect(records.length).toBe(1)
    expect(records[0].bizCode).toBe(-1)
    expect(records[0].message).toBe('未知错误')
  })

  it('后端返回空 message/msg 或仅空白字符时：用户提示收敛为友好文案，诊断缓存记录 "(空)"', async () => {
    mockReply({ code: -1, message: '   ', msg: '' })

    await expect(http.get('/api/empty-msg')).rejects.toThrow(BusinessError)
    expect(errorNoticeList).toEqual(['服务暂时开小差，请稍后重试'])

    const records = getRecentDiagnosticErrors()
    expect(records.length).toBe(1)
    expect(records[0].message).toBe('(空)')
  })

  it('明确业务错误文案与 code=1/code=2 拦截契约保持不变', async () => {
    mockReply({ code: -1, message: '单据已被审批人撤回' })
    await expect(http.post('/api/submit')).rejects.toMatchObject({
      message: '单据已被审批人撤回'
    })
    expect(errorNoticeList).toEqual(['单据已被审批人撤回'])

    errorNoticeList = []
    mockReply({ code: CODE_NO_PERMISSION, message: '无权限操作' })
    await expect(http.get('/api/forbidden')).rejects.toThrow(BusinessError)
    expect(forbiddenCount).toBe(1)
    expect(errorNoticeList).toEqual(['无权限操作'])

    mockReply({ code: CODE_UNAUTHORIZED, message: '登录失效' })
    await expect(http.get('/api/unauth')).rejects.toThrow(BusinessError)
    expect(unauthorizedCount).toBe(1)
  })
})
