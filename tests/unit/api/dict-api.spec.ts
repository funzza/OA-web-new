import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { InternalAxiosRequestConfig } from 'axios'
import { httpClient } from '@/core/http'
import {
  getDictValuesApi,
  getCustomDictValByKeyCodeApi,
  getSmDictValByKeyCodeApi,
  type DictValueItem
} from '@/api/sys/dict'
import { createApiResultMock, createAxiosResponseMock } from '../../helpers'

interface DictKeyCodeQuery {
  keyCode?: string
}

describe('数据字典接口路径契约回归（G-004 根因修复）', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('getDictValuesApi 路由至 /custom/dict/getDictValByKeyCode（对齐旧前端 getDictValByKeyCode）', async () => {
    const captured: Array<{ url?: string; params?: DictKeyCodeQuery }> = []
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      captured.push({ url: config.url, params: config.params })
      return createAxiosResponseMock(
        createApiResultMock<DictValueItem[]>([
          { keyValue: '1', valueName: '公司公章' },
          { keyValue: '2', valueName: '合同专用章' }
        ]),
        { config }
      )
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
      return createAxiosResponseMock(createApiResultMock<DictValueItem[]>([]), { config })
    }

    await getCustomDictValByKeyCodeApi('schType')
    await getSmDictValByKeyCodeApi('infoBigCate')

    expect(capturedUrls).toEqual([
      '/custom/dict/getDictValByKeyCode',
      '/sm/dict/getDictValByKeyCode'
    ])
  })
})
