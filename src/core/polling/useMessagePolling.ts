/**
 * 站内消息轮询 Composable
 * 依据：docs/decisions.md (D15) 及 docs/legacy-issues.md (LI-017)
 * 承接旧前端：D:\hf-project\oa\frontend\src\App.vue:60-110
 */

import { getCurrentScope, onScopeDispose } from 'vue'
import { getSessionEpoch, resolvePublicAssetUrl } from '@/core/platform/runtime'

export interface MessagePollingState {
  inFlight: boolean
  isPolling: boolean
}

/**
 * 站内消息实体
 * 对齐后端 StmMsg.java / MsgDto.java 与旧前端 frame/task/index.js
 */
export interface MsgItem {
  msgId?: number | string
  entId?: number | string
  fromUserId?: number | string
  fromUserName?: string
  fromUserAvatar?: string
  sendTime?: string
  msgTitle?: string
  msgType?: number // 1: 寻呼消息, 2: 流程待办, 3: 预警/通知
  wfInstId?: number | string
  taskId?: number | string
  msgDetail?: string
  deleteMark?: number
  // 兼容辅助别名
  seqId?: number | string
  title?: string
  content?: string
  createTime?: string
  isRead?: number
}

export interface MessagePollingConfig {
  intervalMs?: number
  fetchNewestMsg: () => Promise<MsgItem | null | undefined>
  refreshUnreadList?: () => Promise<unknown>
  isLoggedIn: () => boolean
  isIgnoredRoute: () => boolean
  isVoiceEnabled: () => boolean
  audioBaseUrl?: string
}

const audioCache: Record<string, HTMLAudioElement> = {}

/** 提示音默认基址：经公共静态资源解析（保留 /next/ 等部署子路径），按完整 URL 缓存避免基址切换命中脏实例 */
function getAudioElement(msgType: number, baseUrl?: string): HTMLAudioElement | null {
  if (typeof Audio === 'undefined') return null

  let filename = 'message.mp3'
  if (msgType === 2) {
    filename = 'task.mp3'
  } else if (msgType === 3) {
    filename = 'notice.mp3'
  }

  const resolvedBase = baseUrl ?? resolvePublicAssetUrl('media')
  const cleanBase = resolvedBase.endsWith('/') ? resolvedBase.slice(0, -1) : resolvedBase
  const audioUrl = `${cleanBase}/${filename}`
  if (audioCache[audioUrl]) return audioCache[audioUrl]

  const audio = new Audio(audioUrl)
  audioCache[audioUrl] = audio
  return audio
}

/** 尝试播放提示音（静默捕获浏览器未交互时的自动播放策略异常） */
export function playMessageSound(msgType: number = 1, baseUrl?: string): void {
  try {
    const audio = getAudioElement(msgType, baseUrl)
    if (audio) {
      const playPromise = audio.play()
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // 浏览器 autoplay 策略拦截时静默忽略
        })
      }
    }
  } catch {
    // ignore
  }
}

/**
 * 消息轮询控制器
 */
export function createMessagePoller(config: MessagePollingConfig) {
  const interval = config.intervalMs ?? 6000
  let timer: ReturnType<typeof setInterval> | null = null
  let inFlight = false
  let isDestroyed = false

  async function pollOnce(): Promise<void> {
    if (isDestroyed) return
    if (inFlight) return

    // 页面处于后台标签页时不发起网络请求
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
      return
    }

    // 仅在已登录且非免登路由下执行
    if (!config.isLoggedIn() || config.isIgnoredRoute()) {
      return
    }

    inFlight = true
    try {
      // 发包前记录会话纪元：登出/换服后返回的迟到响应静默丢弃（不播提示音、不刷新未读）
      const epoch = getSessionEpoch()
      const msg = await config.fetchNewestMsg()
      // 实例销毁后在途响应到达：严禁播音与刷新未读
      if (isDestroyed) return
      // 会话纪元已推进（登出/换服）：本轮结果视为陈旧数据丢弃
      if (epoch !== getSessionEpoch()) return

      if (msg) {
        // 语音播报
        if (config.isVoiceEnabled()) {
          const type = msg.msgType || 1
          playMessageSound(type, config.audioBaseUrl)
        }
        if (isDestroyed) return
        // 刷新未读消息列表
        if (config.refreshUnreadList) {
          await config.refreshUnreadList()
        }
      }
    } catch {
      // 轮询失败静默释放，保证下一次轮询仍可继续
    } finally {
      inFlight = false
    }
  }

  function handleVisibilityChange(): void {
    if (
      typeof document !== 'undefined' &&
      document.visibilityState === 'visible' &&
      timer !== null &&
      !isDestroyed
    ) {
      void pollOnce()
    }
  }

  function start(): void {
    if (timer !== null) return
    isDestroyed = false
    timer = setInterval(() => {
      void pollOnce()
    }, interval)

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange)
    }
  }

  function stop(): void {
    if (timer !== null) {
      clearInterval(timer)
      timer = null
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
    inFlight = false
  }

  function destroy(): void {
    isDestroyed = true
    stop()
  }

  function getStatus(): MessagePollingState {
    return {
      inFlight,
      isPolling: timer !== null
    }
  }

  return {
    start,
    stop,
    destroy,
    pollOnce,
    getStatus
  }
}

/**
 * 站内消息轮询 Vue 3 Composable
 * 在 Vue 组件作用域内自动随生命周期销毁注销
 */
export function useMessagePolling(config: MessagePollingConfig) {
  const poller = createMessagePoller(config)
  if (getCurrentScope()) {
    onScopeDispose(() => {
      poller.destroy()
    })
  }
  return poller
}
