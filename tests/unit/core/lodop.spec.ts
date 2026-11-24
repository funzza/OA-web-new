/**
 * 轻量打印双轨封装单测（browserPrint + C-Lodop 探测与回退）
 * 依据：docs/decisions.md (D6.5, D14)
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { browserPrint, isMobileDevice, printWithFallback, probeCLodop } from '@/core/lodop'
import { resetPlatformAdaptersForTest } from '@/core/platform'
import { installLodopMock, type LodopMockHandle } from '../../helpers'

describe('打印双轨机制 (lodop)', () => {
  const originalUserAgent = navigator.userAgent
  let originalPrint: typeof window.print
  let lodopEnv: LodopMockHandle

  beforeEach(() => {
    // T-0082：core/lodop 改为 platform/print 重导出层，每用例复位平台适配器默认状态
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

  describe('isMobileDevice & 移动端拦截 (D14)', () => {
    it('桌面端 UserAgent 识别为非移动端', () => {
      Object.defineProperty(navigator, 'userAgent', {
        value: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0',
        configurable: true
      })
      expect(isMobileDevice()).toBe(false)
    })

    it('移动端 UserAgent 识别并拦截 browserPrint', () => {
      Object.defineProperty(navigator, 'userAgent', {
        value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15',
        configurable: true
      })
      expect(isMobileDevice()).toBe(true)

      const beforePrint = vi.fn()
      const afterPrint = vi.fn()
      const result = browserPrint({ beforePrint, afterPrint })

      expect(result.ok).toBe(false)
      expect(result.reason).toBe('mobile_unsupported')
      expect(window.print).not.toHaveBeenCalled()
      expect(beforePrint).not.toHaveBeenCalled()
      expect(afterPrint).not.toHaveBeenCalled()
    })
  })

  describe('桌面端 browserPrint 钩子执行与监听器清理', () => {
    it('正常打印：beforePrint 与 afterPrint 各且仅执行 1 次', () => {
      Object.defineProperty(navigator, 'userAgent', {
        value: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        configurable: true
      })

      const beforePrint = vi.fn()
      const afterPrint = vi.fn()

      // 模拟 Chrome / Edge 原生在 window.print() 期间派发的 beforeprint / afterprint
      window.print = vi.fn(() => {
        window.dispatchEvent(new Event('beforeprint'))
        window.dispatchEvent(new Event('afterprint'))
      })

      const addSpy = vi.spyOn(window, 'addEventListener')
      const removeSpy = vi.spyOn(window, 'removeEventListener')

      const result = browserPrint({ beforePrint, afterPrint })

      expect(result.ok).toBe(true)
      expect(window.print).toHaveBeenCalledTimes(1)
      expect(beforePrint).toHaveBeenCalledTimes(1)
      expect(afterPrint).toHaveBeenCalledTimes(1)

      // 验证监听器必定成对清理，无事件泄漏
      expect(addSpy).toHaveBeenCalledWith('beforeprint', expect.any(Function))
      expect(addSpy).toHaveBeenCalledWith('afterprint', expect.any(Function))
      expect(removeSpy).toHaveBeenCalledWith('beforeprint', expect.any(Function))
      expect(removeSpy).toHaveBeenCalledWith('afterprint', expect.any(Function))
    })

    it('打印过程抛错时：在 finally 中彻底清理事件监听器', () => {
      window.print = vi.fn(() => {
        throw new Error('打印机被占用')
      })

      const removeSpy = vi.spyOn(window, 'removeEventListener')
      const result = browserPrint({
        beforePrint: vi.fn(),
        afterPrint: vi.fn()
      })

      expect(result.ok).toBe(false)
      expect(result.reason).toContain('打印机被占用')
      expect(removeSpy).toHaveBeenCalledWith('beforeprint', expect.any(Function))
      expect(removeSpy).toHaveBeenCalledWith('afterprint', expect.any(Function))
    })
  })

  describe('C-Lodop 探测与首次端口命中提取实例', () => {
    it('window 已有 getCLodop 时直接返回 lodop 实例', async () => {
      lodopEnv.setAvailable(lodopEnv.lodop)

      const probe = await probeCLodop()
      expect(probe.available).toBe(true)
      expect(probe.lodop).toBe(lodopEnv.lodop)
    })

    it('首次端口探测命中时，提取注入的 getCLodop 实例（显式开启脚本探测）', async () => {
      // 拦截 document.head.appendChild，模拟 8000 端口脚本加载成功并挂载 window.getCLodop
      const originalAppend = document.head.appendChild.bind(document.head)
      vi.spyOn(document.head, 'appendChild').mockImplementation((node) => {
        if (node instanceof HTMLScriptElement && node.src.includes(':8000/')) {
          lodopEnv.setAvailable(lodopEnv.lodop)
          setTimeout(() => {
            node.onload?.(new Event('load'))
          }, 10)
        }
        return originalAppend(node)
      })

      // T-0082：端口脚本探测默认关停（enableCLodopProbe=false），显式开启后方可命中
      const probe = await probeCLodop({ timeoutMs: 200, enableScriptProbe: true })
      expect(probe.available).toBe(true)
      expect(probe.port).toBe(8000)
      expect(probe.lodop).toBe(lodopEnv.lodop)
    })

    it('两端口均失败时返回 clodop_service_not_found（显式开启脚本探测）', async () => {
      const originalAppend = document.head.appendChild.bind(document.head)
      vi.spyOn(document.head, 'appendChild').mockImplementation((node) => {
        if (node instanceof HTMLScriptElement) {
          setTimeout(() => {
            node.onerror?.(new Event('error'))
          }, 10)
        }
        return originalAppend(node)
      })

      const probe = await probeCLodop({ timeoutMs: 50, enableScriptProbe: true })
      expect(probe.available).toBe(false)
      expect(probe.error).toBe('clodop_service_not_found')
    })

    it('T-0082：默认关停脚本探测时纯数字入参不再注入 <script>，返回 clodop_probe_disabled', async () => {
      const appendSpy = vi.spyOn(document.head, 'appendChild')

      const probe = await probeCLodop(200)
      expect(probe.available).toBe(false)
      expect(probe.error).toBe('clodop_probe_disabled')
      expect(appendSpy).not.toHaveBeenCalled()
    })
  })

  describe('printWithFallback 双轨回退', () => {
    it('C-Lodop 就绪时优先执行 onLodop', async () => {
      lodopEnv.setAvailable(lodopEnv.lodop)

      const onLodop = vi.fn()
      const result = await printWithFallback({
        preferCLodop: true,
        onLodop
      })

      expect(result.channel).toBe('clodop')
      expect(result.ok).toBe(true)
      expect(onLodop).toHaveBeenCalledWith(lodopEnv.lodop)
      expect(window.print).not.toHaveBeenCalled()
    })

    it('C-Lodop 不可用或抛错时平滑降级至 browser 打印', async () => {
      // getCLodop 不存在
      const result = await printWithFallback({
        preferCLodop: true,
        onLodop: vi.fn()
      })

      expect(result.channel).toBe('browser')
      expect(result.ok).toBe(true)
      expect(window.print).toHaveBeenCalledTimes(1)
    })
  })
})
