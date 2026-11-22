import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { httpClient } from '@/core/http'
import {
  getDictValuesApi,
  getCustomDictValByKeyCodeApi,
  getSmDictValByKeyCodeApi
} from '@/api/sys/dict'

describe('数据字典接口路径契约回归（G-004 根因修复）', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('getDictValuesApi 路由至 /custom/dict/getDictValByKeyCode（对齐旧前端 getDictValByKeyCode）', async () => {
    const captured: Array<{ url?: string; params?: Record<string, unknown> }> = []
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      captured.push({ url: config.url, params: config.params })
      return {
        data: {
          code: 0,
          msg: 'ok',
          data: [
            { keyValue: '1', valueName: '公司公章' },
            { keyValue: '2', valueName: '合同专用章' }
          ]
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config
      } as AxiosResponse
    }

    const list = await getDictValuesApi('sealDesc')
    expect(captured).toHaveLength(1)
    expect(captured[0].url).toBe('/custom/dict/getDictValByKeyCode')
    expect(captured[0].params).toEqual({ keyCode: 'sealDesc' })
    expect(list).toHaveLength(2)
    expect(list[0].valueName).toBe('公司公章')
  })

  it('getCustomDictValByKeyCodeApi 与 getSmDictValByKeyCodeApi 分别命中自定义与系统字典端点', async () => {
    const capturedUrls: string[] = []
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      capturedUrls.push(config.url || '')
      return {
        data: { code: 0, msg: 'ok', data: [] },
        status: 200,
        statusText: 'OK',
        headers: {},
        config
      } as AxiosResponse
    }

    await getCustomDictValByKeyCodeApi('schType')
    await getSmDictValByKeyCodeApi('infoBigCate')

    expect(capturedUrls).toEqual([
      '/custom/dict/getDictValByKeyCode',
      '/sm/dict/getDictValByKeyCode'
    ])
  })
})
