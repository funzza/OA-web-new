import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { effectScope } from 'vue'
import { httpClient } from '@/core/http'
import { getNewestMsgApi } from '@/api/msg'
import {
  createMessagePoller,
  playMessageSound,
  useMessagePolling,
  type MsgItem
} from '@/core/polling/useMessagePolling'
import {
  abortInFlightOnLogout,
  configurePlatformAdapters,
  resetPlatformAdaptersForTest
} from '@/core/platform'
import { createApiResultMock, createAxiosResponseMock } from '../../helpers'

describe('6秒站内消息轮询与互斥保护验证 (polling.spec.ts)', () => {
  let playSpy: ReturnType<typeof vi.fn>

  beforeEach(() => {
    vi.useFakeTimers()
    playSpy = vi.fn().mockResolvedValue(undefined)
    HTMLMediaElement.prototype.play = playSpy
    Object.defineProperty(document, 'visibilityState', {
      value: 'visible',
      writable: true,
      configurable: true
    })
  })

  afterEach(() => {
    vi.clearAllTimers()
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    resetPlatformAdaptersForTest()
  })

  describe('getNewestMsgApi 响应拆包', () => {
    it('{ code: 0, data: null } 无新消息时拆包返回 null', async () => {
      vi.spyOn(httpClient, 'request').mockResolvedValueOnce(
        createAxiosResponseMock(createApiResultMock(null))
      )

      const res = await getNewestMsgApi()
      expect(res).toBeNull()
    })

    it('{ code: 1 } 会话失效时拆包返回 null（不误当有消息）', async () => {
      vi.spyOn(httpClient, 'request').mockResolvedValueOnce(
        createAxiosResponseMock(
          createApiResultMock(null, { code: 1, message: '用户未登录', msg: '用户未登录' })
        )
      )

      const res = await getNewestMsgApi()
      expect(res).toBeNull()
    })

    it('{ code: 0, data: MsgItem } 有新消息时正确返回实体', async () => {
      const mockMsg: MsgItem = {
        msgId: 888,
        msgType: 2,
        msgTitle: '待办审批流程',
        msgDetail: '请尽快处理采购审批',
        sendTime: '2026-10-29 12:00:00'
      }

      vi.spyOn(httpClient, 'request').mockResolvedValueOnce(
        createAxiosResponseMock(createApiResultMock(mockMsg))
      )

      const res = await getNewestMsgApi()
      expect(res).toEqual(mockMsg)
    })
  })

  describe('定时轮询与状态控制', () => {
    it('已登录且非免登路由时，每 6000ms 触发一次轮询（LI-017）', async () => {
      let fetchCount = 0
      const poller = createMessagePoller({
        intervalMs: 6000,
        fetchNewestMsg: async () => {
          fetchCount++
          return null
        },
        isLoggedIn: () => true,
        isIgnoredRoute: () => false,
        isVoiceEnabled: () => true
      })

      poller.start()
      expect(poller.getStatus().isPolling).toBe(true)
      expect(fetchCount).toBe(0)

      await vi.advanceTimersByTimeAsync(6000)
      expect(fetchCount).toBe(1)

      await vi.advanceTimersByTimeAsync(6000)
      expect(fetchCount).toBe(2)

      poller.stop()
      expect(poller.getStatus().isPolling).toBe(false)
    })

    it('未登录或处于免登白名单时跳过轮询', async () => {
      let fetchCount = 0
      let loggedIn = false

      const poller = createMessagePoller({
        intervalMs: 6000,
        fetchNewestMsg: async () => {
          fetchCount++
          return null
        },
        isLoggedIn: () => loggedIn,
        isIgnoredRoute: () => false,
        isVoiceEnabled: () => true
      })

      poller.start()
      await vi.advanceTimersByTimeAsync(6000)
      expect(fetchCount).toBe(0)

      loggedIn = true
      await vi.advanceTimersByTimeAsync(6000)
      expect(fetchCount).toBe(1)

      poller.destroy()
    })

    it('in-flight 互斥：上一轮请求未完成时，下一周期严禁发起重叠请求', async () => {
      let fetchCount = 0
      let resolveRequest: ((val: MsgItem | null) => void) | null = null

      const poller = createMessagePoller({
        intervalMs: 6000,
        fetchNewestMsg: () => {
          fetchCount++
          return new Promise<MsgItem | null>((resolve) => {
            resolveRequest = resolve
          })
        },
        isLoggedIn: () => true,
        isIgnoredRoute: () => false,
        isVoiceEnabled: () => true
      })

      poller.start()
      await vi.advanceTimersByTimeAsync(6000)
      expect(fetchCount).toBe(1)
      expect(poller.getStatus().inFlight).toBe(true)

      // 推进至第 2 周期：互斥跳过
      await vi.advanceTimersByTimeAsync(6000)
      expect(fetchCount).toBe(1)

      if (resolveRequest) {
        const resolver = resolveRequest as (val: MsgItem | null) => void
        resolver(null)
      }
      await Promise.resolve()
      expect(poller.getStatus().inFlight).toBe(false)

      await vi.advanceTimersByTimeAsync(6000)
      expect(fetchCount).toBe(2)

      poller.destroy()
    })

    it('新消息到达时触发未读刷新与对应类型语音', async () => {
      let unreadRefreshed = false
      const poller = createMessagePoller({
        fetchNewestMsg: async () => ({
          msgId: 101,
          msgType: 2,
          msgTitle: '您有一条待审批流程'
        }),
        refreshUnreadList: async () => {
          unreadRefreshed = true
        },
        isLoggedIn: () => true,
        isIgnoredRoute: () => false,
        isVoiceEnabled: () => true
      })

      await poller.pollOnce()
      expect(unreadRefreshed).toBe(true)
      expect(playSpy).toHaveBeenCalled()

      poller.destroy()
    })
  })

  describe('后台标签页 visibility 暂停/恢复与销毁清理', () => {
    it('visibilityState 为 hidden 时跳过请求，切换为 visible 时主动恢复', async () => {
      let fetchCount = 0
      const poller = createMessagePoller({
        intervalMs: 6000,
        fetchNewestMsg: async () => {
          fetchCount++
          return null
        },
        isLoggedIn: () => true,
        isIgnoredRoute: () => false,
        isVoiceEnabled: () => true
      })

      poller.start()

      // 切换为后台标签页
      Object.defineProperty(document, 'visibilityState', {
        value: 'hidden',
        configurable: true
      })
      await vi.advanceTimersByTimeAsync(6000)
      expect(fetchCount).toBe(0)

      // 切回前台：派发 visibilitychange 事件
      Object.defineProperty(document, 'visibilityState', {
        value: 'visible',
        configurable: true
      })
      document.dispatchEvent(new Event('visibilitychange'))
      await Promise.resolve()
      expect(fetchCount).toBe(1)

      poller.destroy()
    })

    it('destroy() 卸载后，在途旧响应返回严禁播音与刷新未读', async () => {
      let resolveInFlight: ((val: MsgItem | null) => void) | null = null
      let unreadRefreshed = false

      const poller = createMessagePoller({
        intervalMs: 6000,
        fetchNewestMsg: () => {
          return new Promise<MsgItem | null>((resolve) => {
            resolveInFlight = resolve
          })
        },
        refreshUnreadList: async () => {
          unreadRefreshed = true
        },
        isLoggedIn: () => true,
        isIgnoredRoute: () => false,
        isVoiceEnabled: () => true
      })

      poller.start()
      await vi.advanceTimersByTimeAsync(6000)
      expect(poller.getStatus().inFlight).toBe(true)

      // 在请求返回之前调用 destroy
      poller.destroy()
      expect(poller.getStatus().isPolling).toBe(false)

      // 迟到的在途响应返回
      if (resolveInFlight) {
        const resolver = resolveInFlight as (val: MsgItem | null) => void
        resolver({
          msgId: 999,
          msgType: 3,
          msgTitle: '过期迟到通知'
        })
      }
      await Promise.resolve()

      // 严格保证不播音且不刷新未读
      expect(unreadRefreshed).toBe(false)
      expect(playSpy).not.toHaveBeenCalled()
    })

    it('useMessagePolling 在 effectScope 销毁时自动 destroy()', () => {
      const scope = effectScope()
      let pollerInstance: ReturnType<typeof useMessagePolling> | null = null

      scope.run(() => {
        pollerInstance = useMessagePolling({
          fetchNewestMsg: async () => null,
          isLoggedIn: () => true,
          isIgnoredRoute: () => false,
          isVoiceEnabled: () => false
        })
        pollerInstance.start()
      })

      expect(pollerInstance!.getStatus().isPolling).toBe(true)

      // 销毁作用域
      scope.stop()
      expect(pollerInstance!.getStatus().isPolling).toBe(false)
    })
  })

  describe('音频缓存键与会话纪元（T-0082 遗留修补 #3）', () => {
    it('getPublicBaseUrl 返回 /next/ 时按完整 URL 构造并缓存 /next/media/task.mp3，不因 msgType 缓存命中旧基址', () => {
      const constructedUrls: string[] = []
      const audioPlaySpy = vi.fn().mockResolvedValue(undefined)

      class AudioStub {
        readonly src: string
        constructor(url?: string) {
          this.src = url ?? ''
          constructedUrls.push(this.src)
        }
        play(): Promise<void> {
          return audioPlaySpy()
        }
      }

      vi.stubGlobal('Audio', AudioStub)

      // 先在默认基址 '/' 下播放 msgType=2（触发或命中 '/media/task.mp3' 缓存）
      configurePlatformAdapters({ runtime: { getPublicBaseUrl: () => '/' } })
      playMessageSound(2)

      // 切换为灰度子路径 '/next/' 后再次播放同 msgType=2，必须构造 /next/media/task.mp3（不被旧 msgType 键短路）
      configurePlatformAdapters({ runtime: { getPublicBaseUrl: () => '/next/' } })
      playMessageSound(2)
      expect(constructedUrls).toContain('/next/media/task.mp3')
      expect(audioPlaySpy).toHaveBeenCalledTimes(1)

      // 同完整 URL 再次播放应复用缓存，不重复 new Audio
      playMessageSound(2)
      expect(constructedUrls.filter((u) => u === '/next/media/task.mp3')).toHaveLength(1)
      expect(audioPlaySpy).toHaveBeenCalledTimes(2)
    })

    it('pollOnce() 在途期间触发 abortInFlightOnLogout() 推进 sessionEpoch 后，迟到响应静默丢弃（不播音、不刷未读）', async () => {
      let resolveInFlight: ((val: MsgItem | null) => void) | null = null
      const refreshUnreadList = vi.fn().mockResolvedValue(undefined)

      const poller = createMessagePoller({
        fetchNewestMsg: () =>
          new Promise<MsgItem | null>((resolve) => {
            resolveInFlight = resolve
          }),
        refreshUnreadList,
        isLoggedIn: () => true,
        isIgnoredRoute: () => false,
        isVoiceEnabled: () => true
      })

      const pollPromise = poller.pollOnce()
      expect(poller.getStatus().inFlight).toBe(true)

      // 请求在途期间触发登出/换服，推进 sessionEpoch
      abortInFlightOnLogout('test-logout')

      // 迟到响应到达
      if (resolveInFlight) {
        const resolver = resolveInFlight as (val: MsgItem | null) => void
        resolver({
          msgId: 2026,
          msgType: 2,
          msgTitle: '登出前迟到待办'
        })
      }
      await pollPromise

      expect(playSpy).not.toHaveBeenCalled()
      expect(refreshUnreadList).not.toHaveBeenCalled()
      expect(poller.getStatus().inFlight).toBe(false)
      poller.destroy()
    })
  })
})
