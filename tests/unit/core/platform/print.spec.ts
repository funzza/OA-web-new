/**
 * 平台打印适配器单测（T-0082）
 * 覆盖：自定义 PrintAdapter 优先于 isMobileDevice() 分发、enableCLodopProbe 默认关停零脚本注入、
 * 内存 getCLodop 命中、显式脚本探测、printWithFallback 降级 browserPrint 与 isPrintSupported
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  configurePlatformAdapters,
  getPlatformAdapters,
  isMobileDevice,
  isPrintSupported,
  printWithFallback,
  probeCLodop,
  resetPlatformAdaptersForTest,
  type PrintAdapter,
  type PrintOptions,
  type PrintResult
} from '@/core/platform'
import { installLodopMock, type LodopMockHandle } from '../../../helpers'

describe('平台打印适配器 (platform/print.spec.ts)', () => {
  const originalUserAgent = navigator.userAgent
  let originalPrint: typeof window.print
  let lodopEnv: LodopMockHandle

  beforeEach(() => {
    resetPlatformAdaptersForTest()
    originalPrint = window.print
    window.print = vi.fn()
    lodopEnv = installLodopMock()
    lodopEnv.clear()
  })

  afterEach(() => {
    window.print = originalPrint
    Object.defineProperty(navigator, 'userAgent', {
      value: originalUserAgent,
      configurable: true
    })
    lodopEnv.restore()
    vi.restoreAllMocks()
  })

  function setUserAgent(ua: string): void {
    Object.defineProperty(navigator, 'userAgent', { value: ua, configurable: true })
  }

  it('默认 Web 适配器：enableCLodopProbe 关停、isCustomAdapter=false、桌面端可打印', () => {
    setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0')
    const adapter = getPlatformAdapters().print
    expect(adapter.enableCLodopProbe).toBe(false)
    expect(adapter.isCustomAdapter).toBe(false)
    expect(isPrintSupported()).toBe(true)
    expect(isMobileDevice()).toBe(false)
  })

  it('自定义 PrintAdapter 在移动端 UA 下仍优先分发（isCustomAdapter 优先级高于移动端拦截）', async () => {
    setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X)')
    const customPrint = vi.fn<(options?: PrintOptions) => Promise<PrintResult>>(async () => ({
      channel: 'adapter',
      ok: true
    }))
    // 宿主自定义适配器自带 canPrint 声明（不受 Web 浏览器移动端 UA 语义约束）
    const customAdapter: PrintAdapter = { print: customPrint, canPrint: () => true }
    configurePlatformAdapters({ print: customAdapter })

    // 注入 print 实现后自动升级为自定义适配器
    expect(getPlatformAdapters().print.isCustomAdapter).toBe(true)

    const beforePrint = vi.fn()
    const afterPrint = vi.fn()
    const result = await printWithFallback({ beforePrint, afterPrint })

    expect(result).toEqual({ channel: 'adapter', ok: true })
    expect(customPrint).toHaveBeenCalledTimes(1)
    expect(beforePrint).toHaveBeenCalledTimes(1)
    expect(afterPrint).toHaveBeenCalledTimes(1)
    expect(window.print).not.toHaveBeenCalled()
    // 自定义适配器不受移动端 UA 限制
    expect(isPrintSupported()).toBe(true)
  })

  it('显式 isCustomAdapter=false 的覆盖实现按浏览器通道直调语义处理（不再走自定义分发）', async () => {
    const webPrint = vi.fn<(options?: PrintOptions) => PrintResult>(() => ({
      channel: 'browser',
      ok: false,
      reason: 'mobile_unsupported'
    }))
    configurePlatformAdapters({ print: { isCustomAdapter: false, print: webPrint } })
    expect(getPlatformAdapters().print.isCustomAdapter).toBe(false)

    const result = await printWithFallback()

    // 覆盖实现合并进当前适配器后仍经 adapter.print 直调
    expect(webPrint).toHaveBeenCalledTimes(1)
    expect(result).toEqual({ channel: 'browser', ok: false, reason: 'mobile_unsupported' })
    expect(window.print).not.toHaveBeenCalled()
  })

  it('enableCLodopProbe 默认 false 时 probeCLodop 零 <script> 注入并返回 clodop_probe_disabled', async () => {
    const appendSpy = vi.spyOn(document.head, 'appendChild')

    const probe = await probeCLodop(50)

    expect(probe).toEqual({ available: false, error: 'clodop_probe_disabled' })
    expect(appendSpy).not.toHaveBeenCalled()
  })

  it('window.getCLodop 内存命中时直接返回实例且零脚本注入', async () => {
    lodopEnv.setAvailable(lodopEnv.lodop)
    const appendSpy = vi.spyOn(document.head, 'appendChild')

    const probe = await probeCLodop(100)

    expect(probe.available).toBe(true)
    expect(probe.lodop).toBe(lodopEnv.lodop)
    expect(appendSpy).not.toHaveBeenCalled()
  })

  it('显式 enableScriptProbe=true 时按 8000→18000 注入探测脚本并可命中', async () => {
    const originalAppend = document.head.appendChild.bind(document.head)
    vi.spyOn(document.head, 'appendChild').mockImplementation((node) => {
      if (node instanceof HTMLScriptElement && node.src.includes(':8000/')) {
        lodopEnv.setAvailable(lodopEnv.lodop)
        setTimeout(() => {
          node.onload?.(new Event('load'))
        }, 5)
      }
      return originalAppend(node)
    })

    const probe = await probeCLodop({ timeoutMs: 200, enableScriptProbe: true })

    expect(probe.available).toBe(true)
    expect(probe.port).toBe(8000)
    expect(probe.lodop).toBe(lodopEnv.lodop)
  })

  it('适配器级 enableCLodopProbe=true 时数字入参（向后兼容签名）同样走脚本探测', async () => {
    configurePlatformAdapters({ print: { enableCLodopProbe: true } })
    const originalAppend = document.head.appendChild.bind(document.head)
    const appendSpy = vi.spyOn(document.head, 'appendChild').mockImplementation((node) => {
      if (node instanceof HTMLScriptElement) {
        setTimeout(() => {
          node.onerror?.(new Event('error'))
        }, 5)
      }
      return originalAppend(node)
    })

    const probe = await probeCLodop(100)

    expect(probe.available).toBe(false)
    expect(probe.error).toBe('clodop_service_not_found')
    expect(appendSpy).toHaveBeenCalled()
  })

  it('printWithFallback 默认降级 browserPrint（C-Lodop 关停时窗口打印可用）', async () => {
    setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')
    window.print = vi.fn(() => {
      window.dispatchEvent(new Event('beforeprint'))
      window.dispatchEvent(new Event('afterprint'))
    })
    const beforePrint = vi.fn()
    const afterPrint = vi.fn()

    const result = await printWithFallback({
      preferCLodop: true,
      onLodop: vi.fn(),
      beforePrint,
      afterPrint
    })

    expect(result.channel).toBe('browser')
    expect(result.ok).toBe(true)
    expect(window.print).toHaveBeenCalledTimes(1)
    expect(beforePrint).toHaveBeenCalledTimes(1)
    expect(afterPrint).toHaveBeenCalledTimes(1)
  })

  it('preferCLodop 开启但无自定义适配器时内存 getCLodop 可直接命中 clodop 通道', async () => {
    setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')
    lodopEnv.setAvailable(lodopEnv.lodop)
    const onLodop = vi.fn<(lodop: unknown) => void>()
    const appendSpy = vi.spyOn(document.head, 'appendChild')

    const result = await printWithFallback({ preferCLodop: true, onLodop })

    expect(result).toEqual({ channel: 'clodop', ok: true })
    expect(onLodop).toHaveBeenCalledWith(lodopEnv.lodop)
    expect(window.print).not.toHaveBeenCalled()
    expect(appendSpy).not.toHaveBeenCalled()
  })
})
