/**
 * 站内消息接口
 * 来源后端：MsgController.java:106-128
 * 来源旧前端：src/App.vue:72-101
 */

import { http } from '@/core/http'
import type { ApiResult } from '@/types/api'
import type { MsgItem } from '@/core/polling/useMessagePolling'

/**
 * 获取最新一条站内消息
 * 默认静默轮询：跳过统一业务拦截器且不触发整页 Loading
 * 显式解包 Spring Boot Result 原始信封：仅当 code === 0 且 data != null 时返回 MsgItem，无消息或未登录统一返回 null
 */
export async function getNewestMsgApi(): Promise<MsgItem | null> {
  const res = await http.get<ApiResult<MsgItem | null>>('/msg/getNewestMsg', undefined, {
    skipInterceptor: true,
    showLoading: false
  })
  if (res && typeof res === 'object' && res.code === 0 && res.data) {
    return res.data
  }
  return null
}

/**
 * 获取未读消息列表
 */
export async function listUnreadMsgApi(msgType?: number): Promise<MsgItem[]> {
  const list = await http.get<MsgItem[]>(
    '/msg/listUnreadMsg',
    msgType !== undefined ? { msgType } : undefined,
    {
      showLoading: false
    }
  )
  return list || []
}
