import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  getActiveLoadingCount,
  isMaskVisible,
  resetLoading,
  setLoadingService,
  startLoading,
  stopLoading
} from '@/core/loading'

describe('150ms 防抖 Loading 控制器验证 (loading.spec.ts)', () => {
  let mockOpened = false
  let mockClosed = false

  beforeEach(() => {
    vi.useFakeTimers()
    resetLoading()
    mockOpened = false
    mockClosed = false

    setLoadingService(() => {
      mockOpened = true
      return {
        close: () => {
          mockClosed = true
        }
      }
    })
  })

  afterEach(() => {
    vi.clearAllTimers()
    vi.useRealTimers()
    setLoadingService(null)
  })

  it('短请求（<150ms）不应触发遮罩弹窗（150ms 防抖，D15）', () => {
    expect(getActiveLoadingCount()).toBe(0)
    expect(isMaskVisible()).toBe(false)

    // 发起请求
    startLoading()
    expect(getActiveLoadingCount()).toBe(1)
    expect(mockOpened).toBe(false)

    // 运行 100ms
    vi.advanceTimersByTime(100)
    expect(mockOpened).toBe(false)

    // 请求在 100ms 时完成
    stopLoading()
    expect(getActiveLoadingCount()).toBe(0)

    // 时间推进到 200ms，防抖定时器已取消，遮罩从未展示
    vi.advanceTimersByTime(100)
    expect(mockOpened).toBe(false)
    expect(isMaskVisible()).toBe(false)
  })

  it('长请求（>=150ms）应在 150ms 准时触发遮罩，请求结束时关闭', () => {
    startLoading()

    // 推进 149ms，仍未展示
    vi.advanceTimersByTime(149)
    expect(mockOpened).toBe(false)

    // 达到 150ms，遮罩展示
    vi.advanceTimersByTime(1)
    expect(mockOpened).toBe(true)
    expect(isMaskVisible()).toBe(true)

    // 请求持续并在 500ms 结束
    vi.advanceTimersByTime(350)
    stopLoading()

    expect(getActiveLoadingCount()).toBe(0)
    expect(mockClosed).toBe(true)
    expect(isMaskVisible()).toBe(false)
  })

  it('多个并发请求应正确维护计数器并在全部结束后关闭遮罩', () => {
    startLoading() // Req 1
    startLoading() // Req 2
    expect(getActiveLoadingCount()).toBe(2)

    // 超过 150ms 展示遮罩
    vi.advanceTimersByTime(150)
    expect(mockOpened).toBe(true)
    expect(isMaskVisible()).toBe(true)

    // Req 1 结束
    stopLoading()
    expect(getActiveLoadingCount()).toBe(1)
    expect(mockClosed).toBe(false)
    expect(isMaskVisible()).toBe(true)

    // Req 2 结束
    stopLoading()
    expect(getActiveLoadingCount()).toBe(0)
    expect(mockClosed).toBe(true)
    expect(isMaskVisible()).toBe(false)
  })

  it('resetLoading 应当强制归零并关闭遮罩，避免状态泄漏', () => {
    startLoading()
    startLoading()
    vi.advanceTimersByTime(150)
    expect(mockOpened).toBe(true)

    resetLoading()
    expect(getActiveLoadingCount()).toBe(0)
    expect(mockClosed).toBe(true)
    expect(isMaskVisible()).toBe(false)
  })
})
