/**
 * stat 模块路由注册单元测试（任务卡 T-0036）
 * 校验 src/modules/stat/routes.ts 的 22 条路由记录与旧仓逐条一致：
 * - 22 条核对表路由（第一节）：path/name/title 与旧 router/stat/index.js、
 *   router/achieve/index.js 原样承接；两条父级 redirect（/stat→/stat/index、
 *   /achieve→/achieve/index）
 * - 小写别名：sensitive:false 下「独立记录/redirect」会被先注册的 PascalCase 记录
 *   遮蔽（同分记录先注册者胜），故采用记录级 alias 属性（同记录双路径）——
 *   本文件该断言即为其行为证据
 * - 22 条路由均不标 skipMenuAuth（ignoreAuthPage 白名单零命中，核对表 5.9）
 * - 两条入口路由（/stat/index、/achieve/index）的懒加载 component 绑定真实视图模块
 */

import { describe, it, expect } from 'vitest'
import { createMemoryHistory, createRouter, type RouteRecordRaw } from 'vue-router'
import { statRoutes } from '@/modules/stat/routes'
// 静态导入两条入口视图（用途有二）：
// 1. 预热模块缓存：下方「路由实例下 …」用例经 push 触发路由懒加载动态 import，
//    冷启动变换（含 @element-plus/icons-vue 依赖图）实测 6.6s，超过单测默认 5s
//    超时；静态导入的加载成本落在 vitest 收集阶段（与 g1~g4 视图测试同机制，
//    不计入单测超时），push 内的动态 import 命中缓存后为毫秒级。
// 2. 保留两个入口视图的真实模块解析覆盖（本目录其余 spec 均不导入这两个视图）。
import StatIndexView from '@/modules/stat/views/StatIndexView.vue'
import AchieveIndexView from '@/modules/stat/views/AchieveIndexView.vue'

/** 打平 children 后的路由记录行（path 为全路径） */
interface FlatRouteRow {
  path: string
  name?: string | symbol | null
  meta?: Record<string, unknown>
  route: RouteRecordRaw
}

function flatten(routes: RouteRecordRaw[], parentPath = ''): FlatRouteRow[] {
  const rows: FlatRouteRow[] = []
  for (const route of routes) {
    const fullPath = parentPath ? `${parentPath}/${String(route.path)}` : String(route.path)
    rows.push({
      path: fullPath,
      name: route.name,
      meta: route.meta as Record<string, unknown> | undefined,
      route
    })
    if (route.children?.length) rows.push(...flatten(route.children, fullPath))
  }
  return rows
}

/** 核对表第一节的 22 条期望（path/name/title 与旧仓原样） */
const EXPECTED: Array<[path: string, name: string | null, title: string]> = [
  ['/stat', 'stat', '统计分析'],
  ['/stat/index', 'statindex', '统计'],
  ['/stat/projectsealuse', 'statprojectSealUse', '项目章使用统计'],
  ['/stat/sealuse', 'statsealUse', '公章使用统计'],
  ['/stat/attenallege', 'statAttenAllege', '考勤异常统计'],
  ['/stat/holiday', 'statHoliday', '休假统计'],
  ['/stat/overtime', 'statOvertime', '加班统计'],
  ['/stat/out', 'statOut', '外出统计'],
  ['/stat/bid', 'statBid', '投标项目统计'],
  ['/stat/bidresult', 'statBidResult', '中标项目统计'],
  ['/stat/depositpay', 'statDepositPay', '保证金支付统计'],
  ['/stat/depositback', 'statDepositBack', '保证金返还统计'],
  ['/stat/licenceback', 'statLicenceBack', '证照返还统计'],
  ['/stat/trip', 'statTrip', '出差统计'],
  ['/stat/bidpay', 'statBidPay', '工程款支付统计'],
  ['/stat/rollback', 'statRollback', '流程回退统计'],
  ['/stat/timeout', 'statTimeout', '流程超时统计'],
  ['/stat/administrative', 'Administrative', '入退宿统计'],
  ['/stat/ConstructorLicenceCost', 'ConstructorLicenceCost', '建造师证照费用统计'],
  ['/stat/PerformanceOfContract', 'PerformanceOfContract', '履约出场费用统计'],
  ['/achieve', 'achieve', '绩效管理'],
  ['/achieve/index', 'achieveindex', '绩效']
]

describe('stat 模块路由表（对照旧 router/stat/index.js 与 router/achieve/index.js）', () => {
  const rows = flatten(statRoutes)

  it('共 22 条记录（19 stat 子路由 + 2 根 + 1 achieve 子路由），无多余死记录', () => {
    expect(statRoutes).toHaveLength(2)
    expect(rows).toHaveLength(22)
  })

  it('22 条核对表路由逐行一致（path/name/title 原样承接）', () => {
    for (const [path, name, title] of EXPECTED) {
      const matched = rows.find((row) => row.path === path)
      expect(matched, `缺少路由 ${path}`).toBeDefined()
      expect(matched?.name).toBe(name)
      expect((matched?.meta as { title?: string })?.title).toBe(title)
    }
  })

  it('两条 PascalCase 路径以记录级 alias 注册小写别名（任务卡 §3 第 19/20 行授权）', () => {
    expect(rows.find((row) => row.path === '/stat/ConstructorLicenceCost')?.route.alias).toBe(
      'constructorLicenceCost'
    )
    expect(rows.find((row) => row.path === '/stat/PerformanceOfContract')?.route.alias).toBe(
      'performanceOfContract'
    )
  })

  it('两条父级 redirect：/stat→/stat/index、/achieve→/achieve/index', () => {
    expect(rows.find((row) => row.path === '/stat')?.route.redirect).toBe('/stat/index')
    expect(rows.find((row) => row.path === '/achieve')?.route.redirect).toBe('/achieve/index')
  })

  it('全部路由均不标 skipMenuAuth（ignoreAuthPage 白名单零命中，核对表 5.9）', () => {
    for (const row of rows) {
      expect((row.meta as { skipMenuAuth?: boolean })?.skipMenuAuth).toBeUndefined()
    }
  })

  it('两条入口路由的懒加载 component 解析到真实视图模块（并预热缓存供下方导航用例）', async () => {
    const lazyDefault = async (path: string) => {
      const factory = rows.find((row) => row.path === path)?.route.component
      expect(factory).toBeTypeOf('function')
      const mod = await (factory as () => Promise<{ default: unknown }>)()
      return mod.default
    }
    expect(await lazyDefault('/stat/index')).toBe(StatIndexView)
    expect(await lazyDefault('/achieve/index')).toBe(AchieveIndexView)
  })

  it('路由实例下 /stat、/stat/index、/achieve、/achieve/index 均可解析', async () => {
    // 对齐主工程 createRouter 配置（sensitive:false / strict:false）
    const router = createRouter({
      history: createMemoryHistory(),
      routes: statRoutes,
      sensitive: false,
      strict: false
    })
    // resolve() 不跟随 redirect，经 push 后读 currentRoute 验证两条父级重定向生效
    // （上一用例已预热入口视图模块缓存，此处 push 的懒加载为毫秒级命中）
    await router.push('/stat')
    expect(router.currentRoute.value.name).toBe('statindex')
    await router.push('/stat/index')
    expect(router.currentRoute.value.name).toBe('statindex')
    await router.push('/achieve')
    expect(router.currentRoute.value.name).toBe('achieveindex')
    await router.push('/achieve/index')
    expect(router.currentRoute.value.name).toBe('achieveindex')
  })

  it('小写别名与 PascalCase 原路径解析到同一路由（alias 机制行为证据）', () => {
    const router = createRouter({ history: createMemoryHistory(), routes: statRoutes })
    expect(router.resolve('/stat/constructorLicenceCost').name).toBe('ConstructorLicenceCost')
    expect(router.resolve('/stat/ConstructorLicenceCost').name).toBe('ConstructorLicenceCost')
    expect(router.resolve('/stat/performanceOfContract').name).toBe('PerformanceOfContract')
    expect(router.resolve('/stat/PerformanceOfContract').name).toBe('PerformanceOfContract')
  })
})
