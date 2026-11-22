/**
 * pageMsgApi 慢查询局部 Loading 契约单测（W3-01 P0-3）
 * 确认 /msg/pageMsg 透传 { showLoading: false }，避免 20s+ 慢分页触发全局锁屏遮罩，
 * 交由 CommManageView 的 <OaTable :loading="loading" /> 局部承接。
 */

import { afterEach, describe, expect, it, vi } from 'vitest'
import { http } from '@/core/http'
import { pageMsgApi } from '@/api/info'

describe('pageMsgApi 局部 Loading 配置 (W3-01 P0-3)', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('调用 POST /msg/pageMsg 时显式传 { showLoading: false } 且保持请求载荷不变', async () => {
    const mockPage = { list: [], total: 0, pageNo: 1, pageSize: 10, pages: 0 }
    const postSpy = vi.spyOn(http, 'post').mockResolvedValue(mockPage)
    const params = {
      msgState: '0',
      pageNo: 1,
      pageSize: 10
    }

    const res = await pageMsgApi(params)

    expect(res).toEqual(mockPage)
    expect(postSpy).toHaveBeenCalledTimes(1)
    expect(postSpy).toHaveBeenCalledWith('/msg/pageMsg', params, { showLoading: false })
  })
})
