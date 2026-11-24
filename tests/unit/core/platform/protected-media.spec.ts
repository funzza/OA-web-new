/**
 * 受保护媒体 Blob 桥单测（T-0082）
 * 覆盖：HTTP 200 application/json 假图片拦截（OAuth2Filter.java:78-95）、正常 Blob ObjectURL、
 * 并发去重、64 项引用计数 LRU 逐出、组件卸载释放、clearProtectedMediaCache 与登出自动回收
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, ref, type EffectScope } from 'vue'
import { flushPromises } from '@vue/test-utils'
import type { InternalAxiosRequestConfig } from 'axios'
import {
  abortInFlightOnLogout,
  clearProtectedMediaCache,
  resetPlatformAdaptersForTest,
  useProtectedFileObjectUrl,
  type ProtectedMediaState
} from '@/core/platform'
import { httpClient } from '@/core/http'
import { createAxiosResponseMock, installObjectUrlMock } from '../../../helpers'

describe('受保护媒体 Blob 桥 (platform/protected-media.spec.ts)', () => {
  let urlEnv: ReturnType<typeof installObjectUrlMock>
  let requestCount: number

  function installBlobAdapter(blob: Blob, contentType: string): void {
    requestCount = 0
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      requestCount += 1
      return createAxiosResponseMock(blob, { headers: { 'content-type': contentType }, config })
    }
  }

  /** 在独立 effectScope 中挂载 composable，返回状态与作用域便于精确控制卸载时机 */
  function mountComposable(
    fileId: string | number | null | undefined,
    fallbackUrl?: string
  ): { state: ProtectedMediaState; scope: EffectScope } {
    const scope = effectScope()
    let state: ProtectedMediaState | null = null
    scope.run(() => {
      state = useProtectedFileObjectUrl(
        fileId,
        fallbackUrl !== undefined ? { fallbackUrl } : undefined
      )
    })
    if (!state) throw new Error('composable 未能在 effectScope 中初始化')
    return { state, scope }
  }

  beforeEach(() => {
    resetPlatformAdaptersForTest()
    urlEnv = installObjectUrlMock('blob:http://localhost/mock-')
  })

  afterEach(() => {
    urlEnv.restore()
    vi.restoreAllMocks()
  })

  it('正常图片 Blob 生成 ObjectURL 并回填 url，loading 归位', async () => {
    installBlobAdapter(new Blob(['png-bytes'], { type: 'image/png' }), 'image/png')
    const { state } = mountComposable('11')
    expect(state.loading.value).toBe(true)

    await flushPromises()

    expect(state.loading.value).toBe(false)
    expect(state.error.value).toBe(false)
    expect(state.url.value).toBe('blob:http://localhost/mock-1')
    expect(urlEnv.createSpy).toHaveBeenCalledTimes(1)
  })

  it('HTTP 200 + application/json 假图片拦截置 error 并回退 fallbackUrl', async () => {
    installBlobAdapter(
      new Blob([JSON.stringify({ code: 1, message: '未登录' })], { type: 'application/json' }),
      'application/json;charset=utf-8'
    )
    const { state } = mountComposable('11', '/fallback-avatar.png')

    await flushPromises()

    expect(state.error.value).toBe(true)
    expect(state.url.value).toBe('/fallback-avatar.png')
    expect(state.loading.value).toBe(false)
    expect(urlEnv.createSpy).not.toHaveBeenCalled()
  })

  it('空 Blob（size=0）同样视为无效假图片', async () => {
    installBlobAdapter(new Blob([], { type: 'image/png' }), 'image/png')
    const { state } = mountComposable('11')

    await flushPromises()

    expect(state.error.value).toBe(true)
    expect(urlEnv.createSpy).not.toHaveBeenCalled()
  })

  it('同 fileId 并发挂载仅发起一次请求（inFlight 去重）', async () => {
    installBlobAdapter(new Blob(['dup-bytes'], { type: 'image/png' }), 'image/png')
    const first = mountComposable('dup-1')
    const second = mountComposable('dup-1')

    await flushPromises()

    expect(requestCount).toBe(1)
    expect(first.state.url.value).toBe('blob:http://localhost/mock-1')
    expect(second.state.url.value).toBe('blob:http://localhost/mock-1')

    first.scope.stop()
    second.scope.stop()
  })

  it('缓存命中不重复请求：卸载释放引用后同 fileId 再挂载直接复用', async () => {
    installBlobAdapter(new Blob(['hit-bytes'], { type: 'image/png' }), 'image/png')
    const first = mountComposable('hit-1')
    await flushPromises()
    first.scope.stop()

    const second = mountComposable('hit-1')
    await flushPromises()

    expect(requestCount).toBe(1)
    expect(second.state.url.value).toBe('blob:http://localhost/mock-1')
    // 引用释放仅归还计数，不主动 revoke（对象仍在缓存中复用）
    expect(urlEnv.revokeSpy).not.toHaveBeenCalled()
    second.scope.stop()
  })

  it('fileIdRef 变化联动重载并按新键取流', async () => {
    installBlobAdapter(new Blob(['ref-bytes'], { type: 'image/png' }), 'image/png')
    const scope = effectScope()
    // 以 holder 对象承载跨闭包赋值（绕开 TS 对闭包内 let 赋值的窄化失踪）
    const holder: { state: ProtectedMediaState | null } = { state: null }
    const fileIdSource = ref<string>('a1')
    scope.run(() => {
      holder.state = useProtectedFileObjectUrl(fileIdSource)
    })
    await flushPromises()
    if (!holder.state) throw new Error('composable 未能在 effectScope 中初始化')
    expect(holder.state.url.value).toBe('blob:http://localhost/mock-1')

    fileIdSource.value = 'b2'
    await flushPromises()
    expect(requestCount).toBe(2)
    expect(holder.state.url.value).toBe('blob:http://localhost/mock-2')
    scope.stop()
  })

  it('LRU 超 64 项时优先逐出引用归零且最久未访问的条目并 revokeObjectURL', async () => {
    installBlobAdapter(new Blob(['lru-bytes'], { type: 'image/png' }), 'image/png')

    for (let i = 1; i <= 65; i++) {
      const { scope } = mountComposable(String(i))
      await flushPromises()
      scope.stop()
    }

    // 第 65 项写入后超出 64 容量：第 1 项（最早访问且引用归零）被逐出回收
    expect(
      urlEnv.revokeSpy.mock.calls.some((call) => call[0] === 'blob:http://localhost/mock-1')
    ).toBe(true)
    // 后续项仍在缓存内
    expect(
      urlEnv.revokeSpy.mock.calls.some((call) => call[0] === 'blob:http://localhost/mock-65')
    ).toBe(false)
  })

  it('clearProtectedMediaCache 清空全部缓存并 revoke；登出钩子自动触发', async () => {
    installBlobAdapter(new Blob(['clear-bytes'], { type: 'image/png' }), 'image/png')
    const { state } = mountComposable('clear-1')
    await flushPromises()
    expect(state.url.value).toBe('blob:http://localhost/mock-1')
    urlEnv.revokeSpy.mockClear()

    // 登出/换服：runtime abortInFlightOnLogout 触发受保护媒体自动回收
    abortInFlightOnLogout('unit-logout')
    expect(urlEnv.revokeSpy).toHaveBeenCalledWith('blob:http://localhost/mock-1')

    // 清空后再次挂载重新拉流
    const second = mountComposable('clear-1')
    await flushPromises()
    expect(requestCount).toBe(2)
    second.scope.stop()
  })

  it('显式 clearProtectedMediaCache 与登出钩子行为一致', async () => {
    installBlobAdapter(new Blob(['manual-bytes'], { type: 'image/png' }), 'image/png')
    const { state, scope } = mountComposable('manual-1')
    await flushPromises()

    clearProtectedMediaCache()
    expect(urlEnv.revokeSpy).toHaveBeenCalledWith('blob:http://localhost/mock-1')
    // 已生成的 url 失效后组件侧不清空已回填值（由 reload 驱动重取）
    expect(state.url.value).toBe('blob:http://localhost/mock-1')
    scope.stop()
  })

  it('fileId 为空值时归位 loading/error 并回退 fallback', async () => {
    installBlobAdapter(new Blob(['never'], { type: 'image/png' }), 'image/png')
    const { state } = mountComposable(null, '/avatar-default.png')
    await flushPromises()

    expect(state.loading.value).toBe(false)
    expect(state.error.value).toBe(false)
    expect(state.url.value).toBe('/avatar-default.png')
    expect(requestCount).toBe(0)
  })
})
