/**
 * T-0039 绩效 V2 考评链路 —— 模块路由记录单元测试
 *
 * 断言范围限定在路由记录字段（path/name/meta.title）与挂载行（任务提示降级
 * 路径）：视图文件由各页实现者随后创建，vite 对 routes.ts 内 9 处懒加载
 * import 的静态解析在视图缺失时会失败，故本测试按源码文本断言 routes.ts 的
 * 9 条记录与 src/app/router.ts 的挂载行，不导入 routes.ts、不触发视图解析。
 * 等视图文件就位后，可直接导入 performanceV2EvalRoutes 数组加强断言。
 *
 * 覆盖：
 * 1. 9 条路由记录的 path/name/component/meta.title 与旧路由表逐字一致
 *    （旧 src/router/performance/index.js:326-408）
 * 2. 路由 name 模块内唯一、component 一律懒加载形态
 * 3. subPath 与 performance-shared/periodDiscoveryEntryClass.ts 冻结表逐字一致
 *    （该模块无缺失依赖，可真实导入并用 entryClassForPath 验证归类）
 * 4. src/app/router.ts 挂载面：仅追加 1 行 import + 1 行展开，且位于
 *    ...bidDetectionRoutes, 之后、NotFoundFallback 兜底之前
 */

import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { entryClassForPath } from '@/modules/performance-shared/periodDiscoveryEntryClass'

/** 旧路由表 9 条记录的期望值（path 完整路径 / name / meta.title=旧 meta.label） */
const EXPECTED_ROUTES = [
  { path: '/performance/my/report', name: 'PerfV2SelfForm', title: '工作内容及进度汇报' },
  { path: '/performance/evaluator/score', name: 'PerfV2EvaluatorScore', title: '员工绩效评分' },
  {
    path: '/performance/employee/objections',
    name: 'PerfV2ObjectionHandle',
    title: '我的异议处理'
  },
  { path: '/performance/my/result', name: 'PerfV2PersonalResult', title: '考核结果' },
  { path: '/performance/department/mutual', name: 'PerfV2Mutual', title: '部门互评' },
  { path: '/performance/department/final', name: 'PerfV2FinalRating', title: '部门最终评定' },
  { path: '/performance/department/official', name: 'PerfV2OfficialResult', title: '部门正式结果' },
  {
    path: '/performance/department/history',
    name: 'PerfV2DepartmentHistory',
    title: '部门正式结果历史'
  },
  {
    path: '/performance/department/mutual-withdraw',
    name: 'PerfV2MutualWithdraw',
    title: '部门互评撤回'
  }
] as const

/** 每条路由对应的懒加载视图文件名（与任务卡 §3 目标路径一致） */
const EXPECTED_VIEWS: Record<string, string> = {
  '/performance/my/report': 'SelfFormView.vue',
  '/performance/evaluator/score': 'EvaluatorScoreView.vue',
  '/performance/employee/objections': 'ObjectionHandleView.vue',
  '/performance/my/result': 'PersonalResultView.vue',
  '/performance/department/mutual': 'DeptV2MutualView.vue',
  '/performance/department/final': 'FinalRatingView.vue',
  '/performance/department/official': 'OfficialResultView.vue',
  '/performance/department/history': 'DepartmentHistoryView.vue',
  '/performance/department/mutual-withdraw': 'MutualWithdrawView.vue'
}

/** 冻结表中归属本模块的 9 个 subPath（HANDLING 5 个 + HISTORY 4 个） */
const FROZEN_SUB_PATHS = [
  'my/report',
  'evaluator/score',
  'department/mutual',
  'department/final',
  'department/mutual-withdraw',
  'my/result',
  'employee/objections',
  'department/official',
  'department/history'
] as const

const HERE = path.dirname(fileURLToPath(import.meta.url))

function findProjectRoot(start: string): string {
  let current = start
  for (let i = 0; i < 8; i += 1) {
    if (fs.existsSync(path.join(current, 'package.json'))) return current
    current = path.dirname(current)
  }
  return start
}

const PROJECT_ROOT = findProjectRoot(HERE)
const ROUTES_SRC = fs.readFileSync(
  path.join(PROJECT_ROOT, 'src/modules/performance-v2-eval/routes.ts'),
  'utf-8'
)
const ROUTER_SRC = fs.readFileSync(path.join(PROJECT_ROOT, 'src/app/router.ts'), 'utf-8')

/** 构造单条路由记录的源码匹配正则（空白宽容，逐字匹配四个字段） */
function routeRecordRegExp(route: (typeof EXPECTED_ROUTES)[number]): RegExp {
  const view = EXPECTED_VIEWS[route.path]
  const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(
    "path:\\s*'" +
      escape(route.path) +
      "',\\s*" +
      "name:\\s*'" +
      escape(route.name) +
      "',\\s*" +
      "component:\\s*\\(\\)\\s*=>\\s*import\\('@/" +
      'modules/performance-v2-eval/views/' +
      escape(view) +
      "'\\),\\s*" +
      "meta:\\s*\\{\\s*title:\\s*'" +
      escape(route.title) +
      "'\\s*\\}"
  )
}

describe('performanceV2EvalRoutes 路由记录（T-0039，源码断言）', () => {
  it('routes.ts 导出 performanceV2EvalRoutes 数组', () => {
    expect(ROUTES_SRC).toContain('export const performanceV2EvalRoutes: RouteRecordRaw[]')
  })

  it('恰好声明 9 条 /performance/* 路由记录', () => {
    const matches = ROUTES_SRC.match(/path:\s*'\/performance\//g) || []
    expect(matches).toHaveLength(9)
  })

  it.each(EXPECTED_ROUTES)('$path 的 path/name/component/meta.title 逐字对齐旧路由表', (route) => {
    expect(ROUTES_SRC, `缺少或偏离路由记录 ${route.path}`).toMatch(routeRecordRegExp(route))
  })

  it('路由 name 在模块内唯一', () => {
    const names = ROUTES_SRC.match(/name:\s*'PerfV2[A-Za-z]+'/g) || []
    expect(names).toHaveLength(9)
    expect(new Set(names).size).toBe(names.length)
  })

  it('subPath 与 periodDiscoveryEntryClass 冻结表逐字一致', () => {
    const subPaths = (ROUTES_SRC.match(/path:\s*'\/performance\/([^']+)'/g) || []).map((matched) =>
      matched.replace(/path:\s*'\/performance\//, '').replace(/'$/, '')
    )
    expect([...subPaths].sort()).toEqual([...FROZEN_SUB_PATHS].sort())
  })

  it('每条路由均可经冻结表解析出 HANDLING/HISTORY entryClass', () => {
    for (const route of EXPECTED_ROUTES) {
      expect(entryClassForPath(route.path), route.path).not.toBeNull()
    }
  })

  it('router.ts 挂载面：1 行模块 import + 1 行数组展开', () => {
    expect(ROUTER_SRC).toContain(
      "import { performanceV2EvalRoutes } from '@/modules/performance-v2-eval/routes'"
    )
    expect(ROUTER_SRC.match(/\.\.\.performanceV2EvalRoutes,/g) || []).toHaveLength(1)
  })

  it('router.ts 挂载位置：bidDetectionRoutes 之后、NotFoundFallback 兜底之前', () => {
    const bidIndex = ROUTER_SRC.indexOf('...bidDetectionRoutes,')
    const evalIndex = ROUTER_SRC.indexOf('...performanceV2EvalRoutes,')
    const fallbackIndex = ROUTER_SRC.indexOf("name: 'NotFoundFallback'")
    expect(bidIndex).toBeGreaterThanOrEqual(0)
    expect(evalIndex).toBeGreaterThan(bidIndex)
    expect(evalIndex).toBeLessThan(fallbackIndex)
  })
})
