import { describe, it, expect } from 'vitest'
import { router as appRouter } from '@/app/router'

/**
 * T-0046 路由挂载核对（主 Agent 集成单测）
 * 覆盖 NewsContent 体系 8 路由 + 红头文件 + /404 错误页共 10 条路由的解析、
 * 标题与白名单 meta、外壳外挂载结构，以及既有 NotFoundFallback 兼容性。
 * 对照旧前端（只读基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/router/flow/index.js:232-315（8 路由 + redheadfile）
 * - src/router/error/index.js:4-7（404 根级挂载）
 * - src/Constant.js:47-48（ignoreAuthPage 白名单，/flow/incom 不在内）
 */

/** 9 条流程表单路由期望（路径/路由名/标题/白名单） */
const EXPECTED_FLOW_ROUTES = [
  { path: '/flow/news', name: 'NewsFlow', title: '公司新闻', skipMenuAuth: true },
  { path: '/flow/incom', name: 'IncomFlow', title: '收文流程', skipMenuAuth: false },
  { path: '/flow/announce', name: 'AnnounceFlow', title: '公告', skipMenuAuth: true },
  { path: '/flow/cahier', name: 'CahierFlow', title: '会议记录', skipMenuAuth: true },
  { path: '/flow/culture', name: 'CultureFlow', title: '企业文化', skipMenuAuth: true },
  { path: '/flow/notice', name: 'NoticeFlow', title: '通知', skipMenuAuth: true },
  {
    path: '/flow/processexplain',
    name: 'ProcessExplainFlow',
    title: '流程说明',
    skipMenuAuth: true
  },
  { path: '/flow/rules', name: 'RulesFlow', title: '规章制度', skipMenuAuth: true },
  { path: '/flow/redheadfile', name: 'RedHeadFileFlow', title: '红头文件', skipMenuAuth: true }
]

describe('T-0046 路由挂载核对 (publish-info-routes.spec.ts)', () => {
  it('9 条 /flow/* 路由全部解析到目标路由名、标题与白名单 meta', () => {
    EXPECTED_FLOW_ROUTES.forEach((expected) => {
      const resolved = appRouter.resolve(expected.path)
      expect(resolved.name, expected.path).toBe(expected.name)
      expect(resolved.meta.title, expected.path).toBe(expected.title)
      expect(resolved.meta.skipMenuAuth, expected.path).toBe(expected.skipMenuAuth)
      // 流程表单挂载于 AppShell 外壳子路由下（父记录 + 子记录两层）
      expect(resolved.matched.length, expected.path).toBe(2)
    })
  })

  it('/404 独立路由解析正确且挂载于 AppShell 外壳之外（对应旧 errorRouter 根级挂载）', () => {
    const resolved = appRouter.resolve('/404')
    expect(resolved.name).toBe('Page404')
    expect(resolved.meta.title).toBe('404')
    expect(resolved.meta.skipMenuAuth).toBe(true)
    // 外壳外挂载：matched 仅含自身一层（对照旧 src/router/index.js:101-103 根级展开）
    expect(resolved.matched.length).toBe(1)
  })

  it('未匹配路径仍命中外壳内 NotFoundFallback（scaffold.spec.ts 既有断言兼容）', () => {
    const resolvedUnknown = appRouter.resolve('/unmigrated/demo')
    expect(resolvedUnknown.name).toBe('NotFoundFallback')
    expect(resolvedUnknown.matched.length).toBeGreaterThan(0)
  })
})
