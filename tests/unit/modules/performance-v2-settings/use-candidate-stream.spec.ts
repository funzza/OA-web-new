/**
 * useCandidateStream 单元测试（T-0038 G7）
 *
 * 对照旧 `src/views/performance/v2/publicationGroups/PublicationGroups.vue`
 * （基准 commit 76d3468）普通编辑器候选段 :1388-1531 与恢复候选段
 * :1943-2146：统一采用恢复版泵语义（PumpActive 闸门、错误显式重试续页、
 * 成功无后页才置 projectionComplete、轮次令牌防串扰）。不依赖真实后端（D19）。
 */
import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { useCandidateStream } from '@/modules/performance-v2-settings/composables/useCandidateStream'
import { preservedResultOf } from '@/modules/performance-v2-settings/models/publication-group-errors'

/** 构造分页信封（新 api 层已解包 data，流内以 { data } 包裹喂 parseCandidatePage） */
function pageEnvelope(page: number, size: number, total: number) {
  const items = Array.from(
    { length: Math.max(0, Math.min(size, total - (page - 1) * size)) },
    (_, i) => ({
      staffId: (page - 1) * size + i + 1,
      name: '员工' + ((page - 1) * size + i + 1)
    })
  )
  return {
    data: {
      items: items,
      page: page,
      pageSize: size,
      total: total,
      hasNext: page * size < total
    }
  }
}

/** 3 页共 55 条（20/页）的可失败取数桩：通过 failPages 集合控制哪些页失败 */
function makeFetch(total = 55) {
  const failPages = new Set<number>()
  const fetch = vi.fn(function (page: number) {
    if (failPages.has(page)) return Promise.reject({ message: '第' + page + '页加载失败' })
    return Promise.resolve(pageEnvelope(page, 20, total))
  })
  return { fetch: fetch, failPages: failPages }
}

describe('T-0038 G7 useCandidateStream（对照旧 PublicationGroups.vue 普通编辑器+恢复两套候选流）', function () {
  it('首页加载：分页事实原样承接（旧 parseCandidatePage :135-147）', async function () {
    const { fetch } = makeFetch(55)
    const stream = useCandidateStream({ permissionMessage: '无权限读取员工候选', fetchPage: fetch })
    await stream.loadFirst()
    expect(fetch).toHaveBeenCalledWith(1, 20)
    expect(stream.items).toHaveLength(20)
    expect(stream.page).toBe(1)
    expect(stream.total).toBe(55)
    expect(stream.hasNext).toBe(true)
    expect(stream.loading).toBe(false)
    expect(stream.firstPageLoaded).toBe(true)
    expect(stream.error).toBeNull()
  })

  it('加载更多：按 String(staffId) 合并去重保持服务端顺序（旧 mergeCandidatePage :184-202）', async function () {
    const { fetch } = makeFetch(55)
    const stream = useCandidateStream({ permissionMessage: 'x', fetchPage: fetch })
    await stream.loadFirst()
    await stream.loadMore()
    expect(fetch).toHaveBeenLastCalledWith(2, 20)
    expect(stream.items).toHaveLength(40)
    expect(stream.items[19].staffId).toBe(20)
    expect(stream.items[20].staffId).toBe(21)
  })

  it('成功响应无后页即置 projectionComplete（旧恢复版 :1967-1970；旧普通版缺失，D17 统一）', async function () {
    const { fetch } = makeFetch(15) // 15 条单页：hasNext=false
    const stream = useCandidateStream({ permissionMessage: 'x', fetchPage: fetch })
    await stream.loadFirst()
    expect(stream.items).toHaveLength(15)
    expect(stream.hasNext).toBe(false)
    expect(stream.projectionComplete).toBe(true)
  })

  it('搜索输入触发全量泵：无后页收口且闸门释放（旧 :2022-2064）', async function () {
    const { fetch } = makeFetch(55)
    const stream = useCandidateStream({ permissionMessage: 'x', fetchPage: fetch })
    await stream.loadFirst()
    stream.keyword = '员工4'
    stream.onSearchInput()
    // 泵逐页拉取第 2、3 页后收口
    await Promise.resolve()
    await new Promise(function (resolve) {
      setTimeout(resolve, 0)
    })
    expect(fetch).toHaveBeenCalledTimes(3)
    expect(stream.items).toHaveLength(55)
    expect(stream.projectionComplete).toBe(true)
    expect(stream.pumpActive).toBe(false)
    expect(stream.loading).toBe(false)
    expect(stream.searching).toBe(true)
  })

  it('泵中途失败：error 置位、不误标完成、闸门释放（D17 修复旧 :1476 乐观置位）', async function () {
    const { fetch, failPages } = makeFetch(55)
    const stream = useCandidateStream({ permissionMessage: 'x', fetchPage: fetch })
    await stream.loadFirst()
    failPages.add(2)
    stream.keyword = 'x'
    stream.onSearchInput()
    await new Promise(function (resolve) {
      setTimeout(resolve, 0)
    })
    expect(stream.error).toBe('第2页加载失败')
    expect(stream.projectionComplete).toBe(false)
    expect(stream.pumpActive).toBe(false)
  })

  it('显式重试：首页已成功时按最后成功页续拉（旧 :2066-2083）', async function () {
    const { fetch, failPages } = makeFetch(55)
    const stream = useCandidateStream({ permissionMessage: 'x', fetchPage: fetch })
    await stream.loadFirst()
    failPages.add(2)
    stream.keyword = 'x'
    stream.onSearchInput()
    await new Promise(function (resolve) {
      setTimeout(resolve, 0)
    })
    failPages.delete(2)
    await stream.retryProjection()
    // 续拉第 2 页成功后接续泵第 3 页，总计 1+1+1+1 次
    expect(fetch).toHaveBeenCalledTimes(4)
    expect(stream.projectionComplete).toBe(true)
    expect(stream.error).toBeNull()
  })

  it('显式重试：首页从未成功时从第 1 页重启（旧 restart=!firstPageLoaded）', async function () {
    const { fetch, failPages } = makeFetch(55)
    const stream = useCandidateStream({ permissionMessage: 'x', fetchPage: fetch })
    failPages.add(1)
    await stream.loadFirst()
    expect(stream.error).toBeTruthy()
    expect(stream.firstPageLoaded).toBe(false)
    failPages.delete(1)
    stream.keyword = 'x'
    stream.retryProjection()
    await new Promise(function (resolve) {
      setTimeout(resolve, 0)
    })
    // 首次失败 1 次 + 重启首页 1 次 + 泵续拉第 2、3 页 2 次 = 4 次
    expect(fetch).toHaveBeenCalledTimes(4)
    expect(stream.projectionComplete).toBe(true)
  })

  it('首页在途时输入关键字：落地后 watcher 自动补泵（旧 watcher :1161-1176）', async function () {
    const { fetch } = makeFetch(55)
    const stream = useCandidateStream({ permissionMessage: 'x', fetchPage: fetch })
    const first = stream.loadFirst()
    stream.keyword = 'x'
    stream.onSearchInput() // loading 在途：不起泵
    await first
    await nextTick()
    await new Promise(function (resolve) {
      setTimeout(resolve, 0)
    })
    expect(fetch).toHaveBeenCalledTimes(3)
    expect(stream.projectionComplete).toBe(true)
  })

  it('有错误等待显式重试时，输入与 watcher 均不起泵（旧 :2025-2027）', async function () {
    const { fetch, failPages } = makeFetch(55)
    const stream = useCandidateStream({ permissionMessage: 'x', fetchPage: fetch })
    failPages.add(1)
    await stream.loadFirst()
    const calls = fetch.mock.calls.length
    stream.keyword = 'x'
    stream.onSearchInput()
    await nextTick()
    expect(fetch.mock.calls.length).toBe(calls)
  })

  it('轮次令牌：过期响应整包丢弃、属主轮次才释放闸门（旧 :1958/:2050/:2057-2064）', async function () {
    let seq = 1
    let resolvePage2: (v: unknown) => void
    const fetch = vi.fn(function (page: number) {
      if (page === 1) return Promise.resolve(pageEnvelope(1, 20, 55))
      // 第 2 页延迟落地：模拟请求发出后轮次才推进
      return new Promise(function (resolve) {
        resolvePage2 = resolve
      })
    })
    const stream = useCandidateStream({
      permissionMessage: 'x',
      fetchPage: fetch,
      roundOf: () => seq
    })
    await stream.loadFirst()
    expect(stream.items).toHaveLength(20)
    const more = stream.loadMore() // 请求发出（round=1）
    seq = 2 // 轮次推进：旧轮次响应落地前已过期
    resolvePage2!(pageEnvelope(2, 20, 55))
    await more
    expect(stream.items).toHaveLength(20) // 过期响应整包丢弃
    expect(stream.page).toBe(1)
  })

  it('权限失败文案与普通失败分流（旧 :1975-1977）', async function () {
    const stream = useCandidateStream({
      permissionMessage: '无权限读取员工候选',
      fetchPage: () =>
        Promise.reject({ code: -1, message: 'x', data: { reasonCode: 'PERF_FORBIDDEN' } })
    })
    await stream.loadFirst()
    expect(stream.error).toBe('无权限读取员工候选')
    const stream2 = useCandidateStream({
      permissionMessage: '无权限读取员工候选',
      fetchPage: () => Promise.reject({ code: -1, message: '服务繁忙', data: {} })
    })
    await stream2.loadFirst()
    expect(stream2.error).toBe('服务繁忙')
  })

  it('reset 全量复位（旧 resetRecoverySelections 对应段 :1860-1881）', async function () {
    const { fetch } = makeFetch(30)
    const stream = useCandidateStream({ permissionMessage: 'x', fetchPage: fetch })
    stream.keyword = 'x'
    await stream.loadFirst()
    stream.reset()
    expect(stream.items).toHaveLength(0)
    expect(stream.page).toBe(1)
    expect(stream.total).toBe(0)
    expect(stream.hasNext).toBe(false)
    expect(stream.error).toBeNull()
    expect(stream.projectionComplete).toBe(false)
    expect(stream.firstPageLoaded).toBe(false)
    expect(stream.pumpActive).toBe(false)
    expect(stream.keyword).toBe('')
  })

  it('preservedResultOf：BusinessError 归一化回保留 Result；裸 Result 原样透传', function () {
    const raw = { code: -1, message: 'm', data: { reasonCode: 'PERF_STALE_VERSION' } }
    const businessError = { code: -1, message: 'm', raw: raw, name: 'BusinessError' }
    expect(preservedResultOf(businessError)).toBe(raw)
    expect(preservedResultOf(raw)).toBe(raw)
    expect(preservedResultOf({ message: '网络请求超时！' })).toEqual({ message: '网络请求超时！' })
    expect(preservedResultOf('超时')).toBe('超时')
  })
})
