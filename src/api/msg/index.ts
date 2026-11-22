/**
 * 站内消息接口
 * 来源后端：MsgController.java:106-128
 * 来源旧前端：src/App.vue:72-101
 */

import { http } from '@/core/http'
import type { ApiResult } from '@/types/api'
import type { MsgItem } from '@/core/polling/useMessagePolling'

export type { MsgItem }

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
 * 与旧 store/modules/info/comm/index.js:47-52 一致：msgType 缺省时传空串，不省略参数
 */
export async function listUnreadMsgApi(msgType: number | '' = ''): Promise<MsgItem[]> {
  const list = await http.get<MsgItem[]>(
    '/msg/listUnreadMsg',
    { msgType },
    {
      showLoading: false
    }
  )
  return list || []
}

/**
 * 提交问题报错 / 优化建议请求载荷
 * 来源后端：MsgController.java:151-176 (@PostMapping("/feedBack") 读取 MsgDto.getMsgDetail())
 * 来源实体：StmMsg.java:63-68 (msgDetail: String)
 */
export interface SubmitFeedbackParams {
  /** 反馈正文（固定模式前缀 + 标签/内容 + 可选脱敏现场诊断，硬限 <= 1800 字符） */
  msgDetail: string
}

/**
 * 提交用户问题报错或优化建议（零改后端复用 POST /msg/feedBack）
 * 后端写入 stm_msg（发给管理员 toUserId=1L）并返回雪花主键 msgId（Long -> number | string）
 */
export async function submitFeedbackApi(payload: SubmitFeedbackParams): Promise<number | string> {
  return http.post<number | string>(
    '/msg/feedBack',
    { msgDetail: payload.msgDetail },
    {
      showLoading: false
    }
  )
}
