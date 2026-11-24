/**
 * 平台运行时适配器单测（T-0082）
 * 覆盖：动态换服、非法地址拦截、会话取消/纪元/清理钩子、原生壳探测、公共资源基址
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { JSDOM } from 'jsdom'
import {
  abortInFlightOnLogout,
  configurePlatformAdapters,
  getSessionAbortSignal,
  getSessionEpoch,
  isNativeShellRuntime,
  isValidApiBaseUrl,
  onSessionCleanup,
  resetPlatformAdaptersForTest,
  resolveApiBaseUrl,
  resolvePublicAssetUrl,
  resolveWebAppBaseUrl,
  setRuntimeApiBaseUrl
} from '@/core/platform'

describe('平台运行时适配器 (platform/runtime.spec.ts)', () => {
  beforeEach(() => {
    resetPlatformAdaptersForTest()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('resolveApiBaseUrl 默认兜底 /oa（vitest 环境无 VITE_API_BASE_URL）', () => {
    expect(resolveApiBaseUrl()).toBe('/oa')
  })

  it('isValidApiBaseUrl 放行单斜杠相对路径与 http(s) 绝对地址，拦截协议相对与危险协议', () => {
    expect(isValidApiBaseUrl('/oa')).toBe(true)
    expect(isValidApiBaseUrl('  /scrm-gw  ')).toBe(true)
    expect(isValidApiBaseUrl('http://192.168.1.10:8080/oa')).toBe(true)
    expect(isValidApiBaseUrl('https://oa.example.com')).toBe(true)
    expect(isValidApiBaseUrl('')).toBe(false)
    expect(isValidApiBaseUrl('   ')).toBe(false)
    expect(isValidApiBaseUrl('//evil.com')).toBe(false)
    expect(isValidApiBaseUrl('/\\evil')).toBe(false)
    expect(isValidApiBaseUrl('javascript:alert(1)')).toBe(false)
    expect(isValidApiBaseUrl('ftp://example.com')).toBe(false)
  })

  it('setRuntimeApiBaseUrl 非法地址抛错且不产生任何副作用', async () => {
    await expect(setRuntimeApiBaseUrl('//evil.com')).rejects.toThrow('非法的服务器地址格式')
    await expect(setRuntimeApiBaseUrl('javascript:alert(1)')).rejects.toThrow(
      '非法的服务器地址格式'
    )
    expect(resolveApiBaseUrl()).toBe('/oa')
    expect(getSessionEpoch()).toBe(0)
  })

  it('合法切换后 resolveApiBaseUrl 实时生效（去尾斜杠）并触发 abortInFlightOnLogout', async () => {
    const cleanupSpy = vi.fn<(reason: string) => void>()
    onSessionCleanup(cleanupSpy)
    const beforeEpoch = getSessionEpoch()
    const beforeSignal = getSessionAbortSignal()

    await setRuntimeApiBaseUrl('http://10.0.0.8:8080/oa/')
    expect(resolveApiBaseUrl()).toBe('http://10.0.0.8:8080/oa')
    expect(getSessionEpoch()).toBe(beforeEpoch + 1)
    expect(beforeSignal.aborted).toBe(true)
    expect(getSessionAbortSignal().aborted).toBe(false)
    expect(cleanupSpy).toHaveBeenCalledWith('api-base-url-switched')

    await setRuntimeApiBaseUrl(null)
    expect(resolveApiBaseUrl()).toBe('/oa')
  })

  it('abortInFlightOnLogout 递增纪元、轮换取消信号并触发已注册清理钩子', () => {
    const hookA = vi.fn<(reason: string) => void>()
    const hookB = vi.fn<(reason: string) => void>()
    const unbindA = onSessionCleanup(hookA)
    onSessionCleanup(hookB)
    const beforeSignal = getSessionAbortSignal()
    const beforeEpoch = getSessionEpoch()

    abortInFlightOnLogout('unit-test-logout')

    expect(getSessionEpoch()).toBe(beforeEpoch + 1)
    expect(beforeSignal.aborted).toBe(true)
    expect(getSessionAbortSignal().aborted).toBe(false)
    expect(hookA).toHaveBeenCalledWith('unit-test-logout')
    expect(hookB).toHaveBeenCalledWith('unit-test-logout')

    // 解绑后不再触发
    unbindA()
    hookA.mockClear()
    abortInFlightOnLogout('second-round')
    expect(hookA).not.toHaveBeenCalled()
    expect(hookB).toHaveBeenCalledWith('second-round')
  })

  it('单个清理钩子抛错不阻断其余钩子', () => {
    const boom = vi.fn<(reason: string) => void>(() => {
      throw new Error('钩子内部异常')
    })
    const normal = vi.fn<(reason: string) => void>()
    onSessionCleanup(boom)
    onSessionCleanup(normal)

    expect(() => abortInFlightOnLogout('boom-case')).not.toThrow()
    expect(normal).toHaveBeenCalledWith('boom-case')
  })

  it('isNativeShellRuntime 默认 Web 为 false；shell 覆盖或 Tauri/Capacitor 注入物判定为原生壳', () => {
    expect(isNativeShellRuntime()).toBe(false)

    configurePlatformAdapters({ runtime: { shell: 'tauri' } })
    expect(isNativeShellRuntime()).toBe(true)
    resetPlatformAdaptersForTest()

    Reflect.set(window, '__TAURI_INTERNALS__', {})
    expect(isNativeShellRuntime()).toBe(true)
    Reflect.deleteProperty(window, '__TAURI_INTERNALS__')

    Reflect.set(window, 'Capacitor', {})
    expect(isNativeShellRuntime()).toBe(true)
    Reflect.deleteProperty(window, 'Capacitor')
    expect(isNativeShellRuntime()).toBe(false)
  })

  it('isNativeShellRuntime 在 file: 协议为 true（本地包场景）', () => {
    const fileDom = new JSDOM('<html></html>', { url: 'file:///C:/app/dist/index.html' })
    vi.stubGlobal('window', fileDom.window)
    expect(isNativeShellRuntime()).toBe(true)
  })

  it('resolveWebAppBaseUrl http 环境携带 origin 且保留子路径', () => {
    expect(resolveWebAppBaseUrl()).toBe('http://localhost:3000/')
    configurePlatformAdapters({ runtime: { getPublicBaseUrl: () => '/next/' } })
    expect(resolveWebAppBaseUrl()).toBe('http://localhost:3000/next/')
  })

  it('resolveWebAppBaseUrl 非 http(s) 环境（file: 协议）不外泄物理路径 origin', () => {
    const fileDom = new JSDOM('<html></html>', { url: 'file:///C:/app/dist/index.html' })
    vi.stubGlobal('window', fileDom.window)
    configurePlatformAdapters({ runtime: { getPublicBaseUrl: () => '/next/' } })
    expect(resolveWebAppBaseUrl()).toBe('/next/')
  })

  it('resolvePublicAssetUrl 拼接公共资源并剥离冗余前导斜杠', () => {
    expect(resolvePublicAssetUrl('media')).toBe('/media')
    expect(resolvePublicAssetUrl('/media/task.mp3')).toBe('/media/task.mp3')
    configurePlatformAdapters({ runtime: { getPublicBaseUrl: () => '/next/' } })
    expect(resolvePublicAssetUrl('media/task.mp3')).toBe('/next/media/task.mp3')
  })
})
