import { describe, it, expect } from 'vitest'
import { createRouter, createMemoryHistory, type RouteRecordRaw } from 'vue-router'
import { defineComponent, h } from 'vue'
import { flowProjectBidRoutes } from '@/modules/flow/project-bid/routes'

/**
 * 路由重名回归（审查退回项 + 主控 D17.1 返工裁定）
 * 旧前端 src/router/flow/index.js:405-412 与 :413-421 两条路由同名 flowProjectFundsApply
 * （projectFundsApply 与 foreignBusiCert）；vue-router@4 实测同名记录后者 removeRoute
 * 覆盖前者，/flow/projectFundsApply 将落入 NotFoundFallback。
 * 新仓将 /flow/foreignBusiCert 路名改为 ForeignBusiCert，本文件以双路径 resolve 锁定。
 */

/** 与 src/app/router.ts 外壳内兜底路由同构（仅用于验证不落入兜底） */
const notFoundFallback: RouteRecordRaw = {
  path: '/:pathMatch(.*)*',
  name: 'NotFoundFallback',
  component: defineComponent({ render: () => h('div') })
}

/** 按路径取路由表声明（RouteRecordRaw 联合类型下读取 name/component） */
function findRoute(path: string): { name?: string | symbol; component?: unknown } | undefined {
  const found = flowProjectBidRoutes.find((route) => route.path === path)
  return found as unknown as { name?: string | symbol; component?: unknown } | undefined
}

describe('T-0051 路由表：D17.1 重名修复回归', () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [...flowProjectBidRoutes, notFoundFallback]
  })

  it('14 条路由路名唯一（旧 flowProjectFundsApply 重名已消除）', () => {
    const names = flowProjectBidRoutes.map((route) => route.name)
    expect(names).toHaveLength(14)
    expect(new Set(names).size).toBe(names.length)
  })

  it('/flow/projectFundsApply 与 /flow/foreignBusiCert 均命中各自视图且不落入 NotFoundFallback', () => {
    const funds = router.resolve('/flow/projectFundsApply')
    const cert = router.resolve('/flow/foreignBusiCert')

    // 两条路径分别命中各自路名（修复前同名覆盖，二者解析结果一致）
    expect(funds.name).toBe('flowProjectFundsApply')
    expect(cert.name).toBe('ForeignBusiCert')

    // 均未落入兜底路由
    const isFallback = (name: string | symbol | undefined) => name === 'NotFoundFallback'
    expect(funds.matched.some((record) => isFallback(record.name))).toBe(false)
    expect(cert.matched.some((record) => isFallback(record.name))).toBe(false)

    // 命中各自视图（与 routes.ts 声明的懒加载组件为同一引用）
    const fundsRoute = findRoute('/flow/projectFundsApply')
    const certRoute = findRoute('/flow/foreignBusiCert')
    expect(fundsRoute?.name).toBe('flowProjectFundsApply')
    expect(certRoute?.name).toBe('ForeignBusiCert')
    expect(funds.matched[0]?.components?.default).toBe(fundsRoute?.component)
    expect(cert.matched[0]?.components?.default).toBe(certRoute?.component)

    // 两者不是同一条路由记录
    expect(funds.matched[0]).not.toBe(cert.matched[0])
  })

  it('全部 14 条流程路由均配置 meta.skipMenuAuth = true（防止直接跳 /auth/noauth）', () => {
    expect(flowProjectBidRoutes).toHaveLength(14)
    for (const route of flowProjectBidRoutes) {
      expect(route.meta?.skipMenuAuth, `route ${route.path} 缺少 skipMenuAuth: true`).toBe(true)
    }
  })
})
