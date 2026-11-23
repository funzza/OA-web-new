/**
 * JSDOM 浏览器全局环境桩安装与自动复原工厂（零强转收口实现）
 * 覆盖：matchMedia、ResizeObserver、URL.createObjectURL、Canvas 2D 与本机 C-Lodop
 */

import { vi, type Mock, type MockInstance } from 'vitest'

export interface EnvMockRestoreHandle {
  restore: () => void
}

export interface MatchMediaMockHandle extends EnvMockRestoreHandle {
  setMatches: (matches: boolean, media?: string) => void
}

export interface ResizeObserverInstanceSnapshot {
  targets: ReadonlySet<Element>
  observeSpy: MockInstance<ResizeObserver['observe']>
  unobserveSpy: MockInstance<ResizeObserver['unobserve']>
  disconnectSpy: MockInstance<ResizeObserver['disconnect']>
  trigger: (entries?: ResizeObserverEntry[]) => void
}

export interface ResizeObserverMockHandle extends EnvMockRestoreHandle {
  getInstances: () => ReadonlyArray<ResizeObserverInstanceSnapshot>
  triggerAll: (entries?: ResizeObserverEntry[]) => void
}

export interface ObjectUrlMockHandle extends EnvMockRestoreHandle {
  createSpy: MockInstance<(obj: Blob | MediaSource) => string>
  revokeSpy: MockInstance<(url: string) => void>
}

export interface Canvas2dMockHandle extends EnvMockRestoreHandle {
  fillTextSpy: MockInstance<CanvasText['fillText']>
  rotateSpy: MockInstance<CanvasTransform['rotate']>
  clearRectSpy: MockInstance<CanvasRect['clearRect']>
  toDataUrlSpy: MockInstance<HTMLCanvasElement['toDataURL']>
  fillStyles: string[]
}

export interface LodopMockInstance {
  PRINT_INIT: Mock<(taskName?: string) => boolean>
  SET_PRINT_PAGESIZE: Mock<(...args: unknown[]) => void>
  ADD_PRINT_HTM: Mock<(...args: unknown[]) => void>
  PREVIEW: Mock<() => number>
  PRINT: Mock<() => boolean>
}

export interface LodopMockHandle extends EnvMockRestoreHandle {
  lodop: LodopMockInstance
  setAvailable: (instance?: LodopMockInstance | undefined) => void
  clear: () => void
}

function defineProp(target: object, key: PropertyKey, value: unknown): void {
  Object.defineProperty(target, key, { value, configurable: true, writable: true })
}

function restoreProp(target: object, key: PropertyKey, desc: PropertyDescriptor | undefined): void {
  if (desc) {
    Object.defineProperty(target, key, desc)
  } else {
    Reflect.deleteProperty(target, key)
  }
}

type LegacyMqlListener = (this: MediaQueryList, ev: MediaQueryListEvent) => void

class MediaQueryListStub extends EventTarget implements MediaQueryList {
  readonly media: string
  matches: boolean
  onchange: MediaQueryList['onchange'] = null
  private readonly listeners = new Set<LegacyMqlListener>()

  constructor(media: string, matches: boolean) {
    super()
    this.media = media
    this.matches = matches
  }

  addListener(cb: LegacyMqlListener | null): void {
    if (cb) this.listeners.add(cb)
  }

  removeListener(cb: LegacyMqlListener | null): void {
    if (cb) this.listeners.delete(cb)
  }

  notifyChange(nextMatches: boolean): void {
    this.matches = nextMatches
    const evt: MediaQueryListEvent = Object.assign(new Event('change'), {
      matches: nextMatches,
      media: this.media
    })
    this.dispatchEvent(evt)
    this.onchange?.call(this, evt)
    for (const fn of this.listeners) fn.call(this, evt)
  }
}

/** 安装标准 MediaQueryList 桩并支持动态派发媒体查询变更 */
export function installMatchMediaMock(initialMatches: boolean = false): MatchMediaMockHandle {
  const origDesc = Object.getOwnPropertyDescriptor(window, 'matchMedia')
  let defaultMatches = initialMatches
  const mediaMap = new Map<string, MediaQueryListStub>()

  const getOrCreate = (query: string, matches = defaultMatches): MediaQueryListStub => {
    const existing = mediaMap.get(query)
    if (existing) return existing
    const created = new MediaQueryListStub(query, matches)
    mediaMap.set(query, created)
    return created
  }

  defineProp(window, 'matchMedia', (query: string): MediaQueryList => getOrCreate(query))

  return {
    setMatches(matches: boolean, media?: string) {
      if (media !== undefined) {
        getOrCreate(media, matches).notifyChange(matches)
        return
      }
      defaultMatches = matches
      for (const item of mediaMap.values()) item.notifyChange(matches)
    },
    restore: () => restoreProp(window, 'matchMedia', origDesc)
  }
}

/** 安装完整实现 ResizeObserver 接口签名的类桩 */
export function installResizeObserverMock(): ResizeObserverMockHandle {
  const origDesc = Object.getOwnPropertyDescriptor(globalThis, 'ResizeObserver')
  const snapshots: ResizeObserverInstanceSnapshot[] = []

  class ResizeObserverStub implements ResizeObserver {
    private readonly callback: ResizeObserverCallback
    private readonly observed = new Set<Element>()
    readonly observe = vi.fn((target: Element) => {
      this.observed.add(target)
    })
    readonly unobserve = vi.fn((target: Element) => {
      this.observed.delete(target)
    })
    readonly disconnect = vi.fn(() => {
      this.observed.clear()
    })

    constructor(callback: ResizeObserverCallback) {
      this.callback = callback
      snapshots.push({
        targets: this.observed,
        observeSpy: this.observe,
        unobserveSpy: this.unobserve,
        disconnectSpy: this.disconnect,
        trigger: (entries: ResizeObserverEntry[] = []) => this.callback(entries, this)
      })
    }
  }

  defineProp(globalThis, 'ResizeObserver', ResizeObserverStub)

  return {
    getInstances: () => [...snapshots],
    triggerAll(entries: ResizeObserverEntry[] = []) {
      for (const item of snapshots) item.trigger(entries)
    },
    restore: () => restoreProp(globalThis, 'ResizeObserver', origDesc)
  }
}

/** 安装 URL.createObjectURL / revokeObjectURL 桩并支持自动复原 */
export function installObjectUrlMock(
  mockUrlPrefix: string = 'blob:http://localhost/mock-'
): ObjectUrlMockHandle {
  const origCreateDesc = Object.getOwnPropertyDescriptor(URL, 'createObjectURL')
  const origRevokeDesc = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL')
  let seq = 0

  const createSpy = vi.fn<(obj: Blob | MediaSource) => string>(() => `${mockUrlPrefix}${++seq}`)
  const revokeSpy = vi.fn<(url: string) => void>()

  defineProp(URL, 'createObjectURL', createSpy)
  defineProp(URL, 'revokeObjectURL', revokeSpy)

  return {
    createSpy,
    revokeSpy,
    restore() {
      restoreProp(URL, 'createObjectURL', origCreateDesc)
      restoreProp(URL, 'revokeObjectURL', origRevokeDesc)
    }
  }
}

/** 安装 HTMLCanvasElement.prototype.getContext('2d') 与 toDataURL 桩 */
export function installCanvas2dContextMock(): Canvas2dMockHandle {
  const origCtxDesc = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'getContext')
  const origUrlDesc = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'toDataURL')
  const fillStyles: string[] = []
  let currentFillStyle: string | CanvasGradient | CanvasPattern = ''

  const fillTextSpy = vi.fn<CanvasText['fillText']>()
  const rotateSpy = vi.fn<CanvasTransform['rotate']>()
  const clearRectSpy = vi.fn<CanvasRect['clearRect']>()
  const toDataUrlSpy = vi.fn<HTMLCanvasElement['toDataURL']>(() => 'data:image/png;base64,mock')

  const context2dStub = {
    font: '',
    textAlign: 'start' as CanvasTextAlign,
    textBaseline: 'alphabetic' as CanvasTextBaseline,
    fillText: fillTextSpy,
    rotate: rotateSpy,
    clearRect: clearRectSpy,
    save: vi.fn(),
    restore: vi.fn(),
    scale: vi.fn(),
    translate: vi.fn(),
    beginPath: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    get fillStyle() {
      return currentFillStyle
    },
    set fillStyle(val: string | CanvasGradient | CanvasPattern) {
      currentFillStyle = val
      if (typeof val === 'string') fillStyles.push(val)
    }
  }

  defineProp(HTMLCanvasElement.prototype, 'getContext', (id: string) =>
    id === '2d' ? context2dStub : null
  )
  defineProp(HTMLCanvasElement.prototype, 'toDataURL', toDataUrlSpy)

  return {
    fillTextSpy,
    rotateSpy,
    clearRectSpy,
    toDataUrlSpy,
    fillStyles,
    restore() {
      restoreProp(HTMLCanvasElement.prototype, 'getContext', origCtxDesc)
      restoreProp(HTMLCanvasElement.prototype, 'toDataURL', origUrlDesc)
    }
  }
}

/** 安装本机 C-Lodop window.getCLodop 环境桩（基于 Reflect 零强转注入与清理） */
export function installLodopMock(initialInstance?: Partial<LodopMockInstance>): LodopMockHandle {
  const origDesc = Object.getOwnPropertyDescriptor(window, 'getCLodop')
  const lodop: LodopMockInstance = {
    PRINT_INIT: initialInstance?.PRINT_INIT ?? vi.fn<(taskName?: string) => boolean>(() => true),
    SET_PRINT_PAGESIZE:
      initialInstance?.SET_PRINT_PAGESIZE ?? vi.fn<(...args: unknown[]) => void>(),
    ADD_PRINT_HTM: initialInstance?.ADD_PRINT_HTM ?? vi.fn<(...args: unknown[]) => void>(),
    PREVIEW: initialInstance?.PREVIEW ?? vi.fn<() => number>(() => 1),
    PRINT: initialInstance?.PRINT ?? vi.fn<() => boolean>(() => true)
  }

  function setAvailable(instance?: LodopMockInstance | undefined): void {
    const resolved = arguments.length === 0 ? lodop : instance
    Reflect.set(window, 'getCLodop', () => resolved)
  }

  const clear = (): void => {
    Reflect.deleteProperty(window, 'getCLodop')
  }

  setAvailable(lodop)

  return {
    lodop,
    setAvailable,
    clear,
    restore: () => restoreProp(window, 'getCLodop', origDesc)
  }
}
