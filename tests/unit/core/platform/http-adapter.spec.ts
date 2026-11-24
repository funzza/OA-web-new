/**
 * HTTP 底座平台化接线回归（T-0082）
 * 覆盖：请求拦截器动态 baseURL / 会话取消信号注入、ERR_CANCELED 静默短路（不弹窗不跳登录）、
 * downloadAndSaveBlob → platform saveBlob await 链路与历史同步调用兼容
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { flushPromises } from '@vue/test-utils'
import {
  configureHttpHooks,
  downloadAndSaveBlob,
  http,
  httpClient,
  resetUnauthorizedFlag,
  saveBlobAsFile
} from '@/core/http'
import { getActiveLoadingCount, resetLoading } from '@/core/loading'
import {
  configurePlatformAdapters,
  getSessionAbortSignal,
  resetPlatformAdaptersForTest,
  setRuntimeApiBaseUrl
} from '@/core/platform'
import { createAxiosResponseMock } from '../../../helpers'

describe('HTTP 底座平台化接线 (platform/http-adapter.spec.ts)', () => {
  let noticeCount: number
  let unauthorizedCount: number

  beforeEach(() => {
    resetPlatformAdaptersForTest()
    resetLoading()
    resetUnauthorizedFlag()
    noticeCount = 0
    unauthorizedCount = 0
    configureHttpHooks({
      getToken: () => null,
      onUnauthorized: () => {
        unauthorizedCount += 1
      },
      onForbidden: () => {},
      notifyError: () => {
        noticeCount += 1
      }
    })
  })

  it('请求拦截器动态注入 baseURL（运行时换服后立即生效）', async () => {
    let captured: InternalAxiosRequestConfig | undefined
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      captured = config
      return createAxiosResponseMock({ code: 0, msg: 'ok', message: 'ok', data: 1 }, { config })
    }

    await http.get('/ping')
    expect(captured?.baseURL).toBe('/oa')

    await setRuntimeApiBaseUrl('/private-gw')
    await http.get('/ping')
    expect(captured?.baseURL).toBe('/private-gw')
  })

  it('显式传入的 baseURL 优先于动态解析值', async () => {
    let captured: InternalAxiosRequestConfig | undefined
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      captured = config
      return createAxiosResponseMock({ code: 0, msg: 'ok', message: 'ok', data: 1 }, { config })
    }

    await httpClient.get('/override-target', { baseURL: '/explicit-base' })
    expect(captured?.baseURL).toBe('/explicit-base')
  })

  it('请求拦截器注入会话取消信号；登出 abort 后信号轮换', async () => {
    let captured: InternalAxiosRequestConfig | undefined
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      captured = config
      return createAxiosResponseMock({ code: 0, msg: 'ok', message: 'ok', data: 1 }, { config })
    }

    const beforeSignal = getSessionAbortSignal()
    await http.get('/signal-check')
    expect(captured?.signal).toBe(beforeSignal)

    resetPlatformAdaptersForTest()
    const afterSignal = getSessionAbortSignal()
    expect(afterSignal).not.toBe(beforeSignal)
    await http.get('/signal-check')
    expect(captured?.signal).toBe(afterSignal)
  })

  it('ERR_CANCELED 静默短路：不弹错误、不触发登出、Loading 计数回平', async () => {
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      throw new AxiosError('canceled by session switch', AxiosError.ERR_CANCELED, config)
    }

    await expect(http.get('/canceled-api')).rejects.toThrow(AxiosError)

    expect(noticeCount).toBe(0)
    expect(unauthorizedCount).toBe(0)
    expect(getActiveLoadingCount()).toBe(0)
  })

  it('downloadAndSaveBlob await 链路直达 platform saveBlob', async () => {
    const saveSpy = vi.fn<(blob: Blob, filename: string) => Promise<void>>(async () => {})
    configurePlatformAdapters({ file: { saveBlob: saveSpy } })
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) =>
      createAxiosResponseMock(new Blob(['chain-bytes']), {
        headers: {
          'content-disposition': 'attachment; filename="chain.txt"',
          'content-type': 'text/plain'
        },
        config
      })

    const result = await downloadAndSaveBlob('/export/chain')

    expect(result.filename).toBe('chain.txt')
    expect(saveSpy).toHaveBeenCalledTimes(1)
    expect(saveSpy.mock.calls[0]?.[1]).toBe('chain.txt')
  })

  it('历史同步调用兼容：未 await 直调 saveBlobAsFile 同步派发且可挂起完成', async () => {
    const saveSpy = vi.fn<(blob: Blob, filename: string) => Promise<void>>(async () => {})
    configurePlatformAdapters({ file: { saveBlob: saveSpy } })

    // async 函数在首个 await 前同步执行：saveBlob 立即派发，历史调用方无感
    const pending = saveBlobAsFile(new Blob(['legacy-call']), 'legacy.txt')
    expect(saveSpy).toHaveBeenCalledTimes(1)
    expect(saveSpy.mock.calls[0]?.[1]).toBe('legacy.txt')

    await pending
    expect(saveSpy).toHaveBeenCalledTimes(1)
    await flushPromises()
  })
})
