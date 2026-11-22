import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { httpClient } from '@/core/http'
import { getCarUserTypeDictApi as getFlowCarUserTypeDictApi } from '@/api/flow/admin-general/car'
import { getCarUserTypeDictApi as getCarQualUserTypeDictApi } from '@/api/car-qual'
import { getEntAreaDictApi, getSmsTypeDictApi } from '@/api/system/entConfig'

interface CapturedDictRequest {
  url?: string
  params?: { keyCode?: string }
}

describe('B3 API 字典源契约回归（F-002：carUserType / smsType 改走 custom，保留 area 为 sm）', () => {
  const originalAdapter = httpClient.defaults.adapter

  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    httpClient.defaults.adapter = originalAdapter
  })

  it('用车流程 getCarUserTypeDictApi 命中 /custom/dict/getDictValByKeyCode?keyCode=carUserType', async () => {
    const captured: CapturedDictRequest[] = []
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      captured.push({
        url: config.url,
        params: config.params as { keyCode?: string } | undefined
      })
      return {
        data: {
          code: 0,
          msg: 'ok',
          data: [
            { keyValue: '1', valueName: '公务用车' },
            { keyValue: '2', valueName: '项目巡检' }
          ]
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config
      } as AxiosResponse
    }

    const list = await getFlowCarUserTypeDictApi()
    expect(captured).toHaveLength(1)
    expect(captured[0]?.url).toBe('/custom/dict/getDictValByKeyCode')
    expect(captured[0]?.params).toEqual({ keyCode: 'carUserType' })
    expect(list).toHaveLength(2)
    expect(list[0]?.valueName).toBe('公务用车')
  })

  it('车辆管理模块 getCarUserTypeDictApi 命中 /custom/dict/getDictValByKeyCode 并兼容入参 keyCode', async () => {
    const captured: CapturedDictRequest[] = []
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      captured.push({
        url: config.url,
        params: config.params as { keyCode?: string } | undefined
      })
      return {
        data: {
          code: 0,
          msg: 'ok',
          data: [{ keyValue: '3', valueName: '接待用车' }]
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config
      } as AxiosResponse
    }

    const list = await getCarQualUserTypeDictApi('carUserType')
    expect(captured).toHaveLength(1)
    expect(captured[0]?.url).toBe('/custom/dict/getDictValByKeyCode')
    expect(captured[0]?.params).toEqual({ keyCode: 'carUserType' })
    expect(list).toHaveLength(1)
    expect(list[0]?.valueName).toBe('接待用车')
  })

  it('短信配置 getSmsTypeDictApi 命中 /custom/dict/getDictValByKeyCode，同文件 getEntAreaDictApi 保持 /sm/dict', async () => {
    const captured: CapturedDictRequest[] = []
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      captured.push({
        url: config.url,
        params: config.params as { keyCode?: string } | undefined
      })
      return {
        data: {
          code: 0,
          msg: 'ok',
          data: [{ keyValue: '1', valueName: '字典项' }]
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config
      } as AxiosResponse
    }

    await getSmsTypeDictApi()
    await getEntAreaDictApi()

    expect(captured).toEqual([
      { url: '/custom/dict/getDictValByKeyCode', params: { keyCode: 'smsType' } },
      { url: '/sm/dict/getDictValByKeyCode', params: { keyCode: 'area' } }
    ])
  })
})
