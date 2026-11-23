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
 * 后端：MsgController.java:125-128、StmMsgServiceImpl.java:397-420
 * 默认静默轮询：跳过统一业务拦截器且不触发整页 Loading
 * 显式解包 Spring Boot Result 原始信封：仅当 code === 0 且 data 非空串/非 null 对象时返回 MsgItem
 * @backend-debt(BD-001) 无新消息时 Result.success(null) 经 Jackson2Object 序列化为 data: "" 空串
 * @backend-debt(BD-003) 后台轮询需 skipInterceptor: true 手工识别未剥壳 Result 信封，避免过期弹窗风暴
 * @backend-debt(BD-006) GET 查询接口在服务端有消息分支直接执行 update 修改接收记录通知状态 state
 * @backend-debt(BD-007) 有消息返 MsgDto 对象、无消息返空串 ""，需在 API 防腐层统一归一为 MsgItem | null
 * @backend-debt(BD-170) 站内消息实时性依赖客户端 6 秒短轮询，且接收表 to_user_id 混存 staffId
 * @security-debt(SEC-172) MsgController 多数消息读取端点缺失细粒度权限注解，需严格绑定当前会话主体
 */
export async function getNewestMsgApi(): Promise<MsgItem | null> {
  const res = await http.get<ApiResult<MsgItem | '' | null>>('/msg/getNewestMsg', undefined, {
    skipInterceptor: true,
    showLoading: false
  })
  if (
    res &&
    typeof res === 'object' &&
    res.code === 0 &&
    res.data !== '' &&
    res.data !== null &&
    res.data !== undefined &&
    typeof res.data === 'object'
  ) {
    return res.data
  }
  return null
}

/**
 * 获取未读消息列表
 * 后端：MsgController.java:106-110、StmMsgServiceImpl.java:376-394
 * 与旧 store/modules/info/comm/index.js:47-52 一致：msgType 缺省时传空串，不省略参数
 * @backend-debt(BD-001) 兼容后端空列表或异常分支可能返回的空串 ""，统一归一为安全数组
 * @backend-debt(BD-170) 未读列表无分页上限且接收外键 toUserId 实际存储员工 staffId 而非 userId
 * @security-debt(SEC-172) 接口未声明 @RequiresPermissions，消费侧禁止盲信消息内动态跳转路径
 */
export async function listUnreadMsgApi(msgType: number | '' = ''): Promise<MsgItem[]> {
  const list = await http.get<MsgItem[] | '' | null>(
    '/msg/listUnreadMsg',
    { msgType },
    {
      showLoading: false
    }
  )
  return Array.isArray(list) ? list : []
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
 * 后端：MsgController.java:151-176，写入 stm_msg 并返回雪花主键 msgId（Long -> number | string）
 * @backend-debt(BD-004) 返回的 64 位雪花消息主键 msgId 以 JSON number 裸返
 * @backend-debt(BD-171) 后端硬编码写死目标租户 entId=10L、接收人 toUserId=1L 及固定标题“小程序问题反馈”
 * @security-debt(SEC-172) 接口直绑宽泛 MsgDto 且无提交频率限制，前端强制白名单字段与脱敏截断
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
