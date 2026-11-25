/**
 * 平台打印适配器单测（T-0082）
 * 覆盖：自定义 PrintAdapter 优先于 isMobileDevice() 分发、enableCLodopProbe 默认关停零脚本注入、
 * 内存 getCLodop 命中、显式脚本探测、printWithFallback 降级 browserPrint 与 isPrintSupported
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  browserPrint,
  configurePlatformAdapters,
  getPlatformAdapters,
  isMobileDevice,
  isPrintSupported,
  printWithFallback,
  probeCLodop,
  resetPlatformAdaptersForTest,
  resetPrintStateForTest,
  subscribePrintLifecycle,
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

  describe('subscribePrintLifecycle 打印生命周期订阅与去重广播（T-0087）', () => {
    it('桥接 window beforeprint / afterprint，单次不重复触发，末位退订彻底解绑全局监听', () => {
      const addSpy = vi.spyOn(window, 'addEventListener')
      const removeSpy = vi.spyOn(window, 'removeEventListener')
      const events1: boolean[] = []
      const events2: boolean[] = []

      const unsub1 = subscribePrintLifecycle((printing) => events1.push(printing))
      const unsub2 = subscribePrintLifecycle((printing) => events2.push(printing))

      // 仅首次订阅挂载全局监听器，二次订阅不重复注册
      expect(addSpy.mock.calls.filter(([type]) => type === 'beforeprint')).toHaveLength(1)
      expect(addSpy.mock.calls.filter(([type]) => type === 'afterprint')).toHaveLength(1)

      window.dispatchEvent(new Event('beforeprint'))
      window.dispatchEvent(new Event('beforeprint'))
      window.dispatchEvent(new Event('afterprint'))
      window.dispatchEvent(new Event('afterprint'))

      expect(events1).toEqual([true, false])
      expect(events2).toEqual([true, false])

      // 退订第一个时，全局监听仍为第二个保持活跃
      unsub1()
      unsub1() // 幂等重复退订安全
      expect(removeSpy.mock.calls.filter(([type]) => type === 'beforeprint')).toHaveLength(0)

      window.dispatchEvent(new Event('beforeprint'))
      window.dispatchEvent(new Event('afterprint'))
      expect(events1).toEqual([true, false])
      expect(events2).toEqual([true, false, true, false])

      // 末位退订彻底解绑全局监听器
      unsub2()
      expect(removeSpy.mock.calls.filter(([type]) => type === 'beforeprint')).toHaveLength(1)
      expect(removeSpy.mock.calls.filter(([type]) => type === 'afterprint')).toHaveLength(1)
    })

    it('兼容 matchMedia("print") 的 addEventListener("change") 与旧版 addListener 两种接口', () => {
      const originalMatchMedia = window.matchMedia
      const createMediaEvent = (matches: boolean): MediaQueryListEvent =>
        Object.assign(new Event('change'), { matches, media: 'print' }) as MediaQueryListEvent
      try {
        // 1. 现代 addEventListener('change') 路径
        const modernHandlers: EventListener[] = []
        const modernRemove = vi.fn()
        const modernMql: MediaQueryList = {
          matches: false,
          media: 'print',
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn((type: string, cb: EventListenerOrEventListenerObject) => {
            if (type === 'change' && typeof cb === 'function') {
              modernHandlers.push(cb)
            }
          }),
          removeEventListener: modernRemove,
          dispatchEvent: () => true
        }
        Object.defineProperty(window, 'matchMedia', {
          value: vi.fn(() => modernMql),
          configurable: true,
          writable: true
        })

        const modernEvents: boolean[] = []
        const unsubModern = subscribePrintLifecycle((printing) => modernEvents.push(printing))
        expect(modernHandlers).toHaveLength(1)
        modernHandlers[0](createMediaEvent(true))
        modernHandlers[0](createMediaEvent(true))
        modernHandlers[0](createMediaEvent(false))
        expect(modernEvents).toEqual([true, false])

        unsubModern()
        expect(modernRemove).toHaveBeenCalledTimes(1)

        // 2. 旧版仅 addListener / removeListener 路径
        const legacyHandlers: Array<(this: MediaQueryList, ev: MediaQueryListEvent) => unknown> = []
        const legacyRemove = vi.fn()
        const legacyMql: MediaQueryList = {
          matches: false,
          media: 'print',
          onchange: null,
          addListener: vi.fn((cb) => {
            if (typeof cb === 'function') legacyHandlers.push(cb)
          }),
          removeListener: legacyRemove,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: () => true
        }
        Reflect.deleteProperty(legacyMql, 'addEventListener')
        Reflect.deleteProperty(legacyMql, 'removeEventListener')
        Object.defineProperty(window, 'matchMedia', {
          value: vi.fn(() => legacyMql),
          configurable: true,
          writable: true
        })

        const legacyEvents: boolean[] = []
        const unsubLegacy = subscribePrintLifecycle((printing) => legacyEvents.push(printing))
        expect(legacyHandlers).toHaveLength(1)
        legacyHandlers[0].call(legacyMql, createMediaEvent(true))
        legacyHandlers[0].call(legacyMql, createMediaEvent(false))
        expect(legacyEvents).toEqual([true, false])

        unsubLegacy()
        expect(legacyRemove).toHaveBeenCalledTimes(1)
      } finally {
        Object.defineProperty(window, 'matchMedia', {
          value: originalMatchMedia,
          configurable: true,
          writable: true
        })
      }
    })

    it('browserPrint 与 printWithFallback 打印前后同步广播（单次不重复、异常 finally 必恢复 false）', async () => {
      setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')
      const timeline: string[] = []
      const unsub = subscribePrintLifecycle((printing) => {
        timeline.push(`lifecycle:${String(printing)}`)
      })

      // 1. browserPrint 正常路径（即使 window.print 内部再派发 beforeprint/afterprint 也不重复）
      window.print = vi.fn(() => {
        timeline.push('window.print')
        window.dispatchEvent(new Event('beforeprint'))
        window.dispatchEvent(new Event('afterprint'))
      })
      const okRes = browserPrint()
      expect(okRes.ok).toBe(true)
      expect(timeline).toEqual(['lifecycle:true', 'window.print', 'lifecycle:false'])

      // 2. browserPrint 异常路径：finally 必须恢复 false
      timeline.length = 0
      window.print = vi.fn(() => {
        timeline.push('window.print:throw')
        throw new Error('printer offline')
      })
      const errRes = browserPrint()
      expect(errRes).toEqual({ ok: false, reason: 'printer offline' })
      expect(timeline).toEqual(['lifecycle:true', 'window.print:throw', 'lifecycle:false'])

      // 3. printWithFallback 自定义适配器异常路径：finally 必须恢复 false
      timeline.length = 0
      configurePlatformAdapters({
        print: {
          print: async () => {
            timeline.push('adapter:throw')
            throw new Error('native print failed')
          }
        }
      })
      await expect(printWithFallback()).rejects.toThrow('native print failed')
      expect(timeline).toEqual(['lifecycle:true', 'adapter:throw', 'lifecycle:false'])

      // 4. printWithFallback C-Lodop 路径：前后同样同步广播
      resetPlatformAdaptersForTest()
      timeline.length = 0
      const unsub2 = subscribePrintLifecycle((printing) => {
        timeline.push(`clodop-lifecycle:${String(printing)}`)
      })
      lodopEnv.setAvailable(lodopEnv.lodop)
      const lodopRes = await printWithFallback({
        preferCLodop: true,
        onLodop: () => {
          timeline.push('onLodop')
        }
      })
      expect(lodopRes).toEqual({ channel: 'clodop', ok: true })
      expect(timeline).toEqual(['clodop-lifecycle:true', 'onLodop', 'clodop-lifecycle:false'])

      // 5. resetPrintStateForTest 清空订阅且解绑全局监听（不串味）
      timeline.length = 0
      resetPrintStateForTest()
      window.dispatchEvent(new Event('beforeprint'))
      window.dispatchEvent(new Event('afterprint'))
      expect(timeline).toEqual([])
      unsub()
      unsub2()
    })
  })
})
