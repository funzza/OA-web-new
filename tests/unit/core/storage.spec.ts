import { describe, it, expect, beforeEach } from 'vitest'
import {
  buildStorePrefix,
  createMemoryStorage,
  createSwLocalStorage,
  DEFAULT_EXPIRES_MS,
  LEGACY_PREFIX_BASE
} from '@/core/storage'

describe('Storage 兼容层验证 (storage.spec.ts)', () => {
  let memoryStore: ReturnType<typeof createMemoryStorage>

  beforeEach(() => {
    memoryStore = createMemoryStorage()
  })

  it('buildStorePrefix 应当规范化大写前缀并带下划线', () => {
    expect(buildStorePrefix('production')).toBe('_SW_PRODUCTION_')
    expect(buildStorePrefix('development')).toBe('_SW_DEVELOPMENT_')
    expect(buildStorePrefix('test')).toBe('_SW_TEST_')
    expect(buildStorePrefix('')).toBe('_SW_PRODUCTION_')
    expect(LEGACY_PREFIX_BASE).toBe('_SW_')
  })

  it('写入时应生成符合旧系统标准的信封结构 { value, expires, time }', () => {
    const storage = createSwLocalStorage('production', memoryStore)
    const fixedNow = 1700000000000
    storage.set('userInfo', { name: '张三' }, 3600000, fixedNow)

    const raw = storage.raw('userInfo')
    expect(raw).toBeDefined()
    const parsed = JSON.parse(raw!)
    expect(parsed.value).toEqual({ name: '张三' })
    expect(parsed.expires).toBe(3600000)
    expect(parsed.time).toBe(fixedNow)
  })

  it('读取时应在有效期内正确返回，过期或不存在时返回 null', () => {
    const storage = createSwLocalStorage('production', memoryStore)
    const startTime = 1000000

    storage.set('tempToken', 'xyz-123', 5000, startTime)
    expect(storage.get('tempToken', startTime + 2000)).toBe('xyz-123')
    expect(storage.has('tempToken', startTime + 2000)).toBe(true)

    // 边界条件：刚好等于或超过有效期即失效
    expect(storage.get('tempToken', startTime + 5000)).toBeNull()
    expect(storage.get('tempToken', startTime + 5001)).toBeNull()
    expect(storage.has('tempToken', startTime + 5000)).toBe(false)
  })

  it('默认过期时间应为 365 天', () => {
    const storage = createSwLocalStorage('production', memoryStore)
    const now = 1000
    storage.set('defaultKey', 'value', undefined, now)

    const raw = JSON.parse(storage.raw('defaultKey')!)
    expect(raw.expires).toBe(DEFAULT_EXPIRES_MS)
    expect(raw.expires).toBe(1000 * 3600 * 24 * 365)
  })

  it('遇到已损坏的 JSON 文本时应捕获异常并返回 null（LI-008 容错）', () => {
    const storage = createSwLocalStorage('production', memoryStore)
    // 直接往底层写入非法 JSON 字符串
    memoryStore.setItem('_SW_PRODUCTION_brokenKey', '{invalid-json')

    expect(() => storage.get('brokenKey')).not.toThrow()
    expect(storage.get('brokenKey')).toBeNull()
  })

  it('支持布尔、数字、空字符串等各类 falsy 值安全存储与读取', () => {
    const storage = createSwLocalStorage('production', memoryStore)
    storage.set('boolVal', false)
    storage.set('numVal', 0)
    storage.set('strVal', '')

    expect(storage.get('boolVal')).toBe(false)
    expect(storage.get('numVal')).toBe(0)
    expect(storage.get('strVal')).toBe('')
  })

  it('keys() 应当仅返回当前前缀下的逻辑键（去除前缀）', () => {
    const storage = createSwLocalStorage('production', memoryStore)
    storage.set('token', 't-1')
    storage.set('userId', 'u-1')

    // 写入其他前缀和无关键
    memoryStore.setItem('_SW_DEVELOPMENT_token', 'dev-token')
    memoryStore.setItem('other_key', 'other')

    const keys = storage.keys()
    expect(keys).toContain('token')
    expect(keys).toContain('userId')
    expect(keys).not.toContain('_SW_DEVELOPMENT_token')
    expect(keys).not.toContain('other_key')
    expect(keys.length).toBe(2)
  })

  it('clearOwnPrefix 应当仅清除当前前缀键，并正确保留 preserveKeys（D15/LI-009）', () => {
    const storage = createSwLocalStorage('production', memoryStore)
    storage.set('token', 'prod-token')
    storage.set('userInfo', { id: 1 })
    storage.set('rememberStatus', 'accepted')
    storage.set('loginCode', 'admin')

    // 写入同域下其他应用/旧前端的键
    memoryStore.setItem('_SW_DEVELOPMENT_token', 'dev-token')
    memoryStore.setItem('global_cookie_flag', 'true')

    // 登出清理，保留记住账号相关字段
    storage.clearOwnPrefix(['rememberStatus', 'loginCode'])

    // 当前前缀的会话数据已被清除
    expect(storage.get('token')).toBeNull()
    expect(storage.get('userInfo')).toBeNull()

    // 保留的键依然完好
    expect(storage.get('rememberStatus')).toBe('accepted')
    expect(storage.get('loginCode')).toBe('admin')

    // 其他前缀与未加前缀的同域键绝对未被误删
    expect(memoryStore.getItem('_SW_DEVELOPMENT_token')).toBe('dev-token')
    expect(memoryStore.getItem('global_cookie_flag')).toBe('true')
  })
})
