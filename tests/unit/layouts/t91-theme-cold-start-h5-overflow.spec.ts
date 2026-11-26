/**
 * T-0091 Slice A-2 回归契约单测（DEF-P3-003 / DEF-P3-004 / DEF-P3-005 / DEF-P3-006）
 * 纯离线：读取源码做结构契约断言 + 真实 Pinia store 行为断言，不依赖后端与浏览器。
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { DARK_THEME, DEFAULT_THEME, useSettingStore } from '@/stores/setting'
import { swStorage } from '@/core/storage'

function readSource(relativePath: string): string {
  return readFileSync(resolve(process.cwd(), relativePath), 'utf-8')
}

/** 提取指定媒体查询块的原始文本（按花括号配平） */
function extractMediaBlock(source: string, query: string): string {
  const start = source.indexOf(`@media (${query})`)
  expect(start).toBeGreaterThanOrEqual(0)
  const open = source.indexOf('{', start)
  let depth = 0
  for (let i = open; i < source.length; i += 1) {
    if (source[i] === '{') depth += 1
    if (source[i] === '}') depth -= 1
    if (depth === 0) return source.slice(open, i + 1)
  }
  throw new Error(`媒体查询块未闭合：${query}`)
}

describe('DEF-P3-003 双主题冷启动：无 AppShell 路由同步应用持久化主题', () => {
  beforeEach(() => {
    swStorage.remove('theme')
    delete document.documentElement.dataset.theme
  })

  afterEach(() => {
    swStorage.remove('theme')
    delete document.documentElement.dataset.theme
  })

  it('main.ts 在 registerPlugins 之后、app.mount 之前实例化 useSettingStore()', () => {
    const main = readSource('src/main.ts')
    expect(main).toContain("import { useSettingStore } from '@/stores/setting'")
    const register = main.indexOf('registerPlugins(app)')
    const store = main.indexOf('useSettingStore()', register)
    const mount = main.indexOf("app.mount('#app')")
    expect(register).toBeGreaterThan(-1)
    expect(store).toBeGreaterThan(register)
    expect(mount).toBeGreaterThan(store)
  })

  it('持久化 dark 主题时仅实例化 store（不挂载 AppShell）即写入 html[data-theme=dark]', () => {
    swStorage.set('theme', DARK_THEME)
    expect(document.documentElement.dataset.theme).toBeUndefined()
    setActivePinia(createPinia())
    const store = useSettingStore()
    expect(store.theme).toBe(DARK_THEME)
    expect(document.documentElement.dataset.theme).toBe(DARK_THEME)
  })

  it('无持久化主题冷启动为 chengkong，登出复位仍回 chengkong', () => {
    setActivePinia(createPinia())
    const store = useSettingStore()
    expect(document.documentElement.dataset.theme).toBe(DEFAULT_THEME)
    store.setTheme(DARK_THEME)
    expect(document.documentElement.dataset.theme).toBe(DARK_THEME)
    store.resetToDefault()
    expect(document.documentElement.dataset.theme).toBe(DEFAULT_THEME)
  })
})

describe('DEF-P3-005 命令式 Element Plus 样式导入顺序契约', () => {
  it('base.css 之后、styles/index.scss 之前显式导入 message / message-box / notification / loading 样式', () => {
    const main = readSource('src/main.ts')
    const order = [
      "import 'element-plus/theme-chalk/base.css'",
      "import 'element-plus/theme-chalk/el-message.css'",
      "import 'element-plus/theme-chalk/el-message-box.css'",
      "import 'element-plus/theme-chalk/el-notification.css'",
      "import 'element-plus/theme-chalk/el-loading.css'",
      "import './styles/index.scss'"
    ].map((line) => {
      const idx = main.indexOf(line)
      expect(idx, `缺失导入：${line}`).toBeGreaterThan(-1)
      return idx
    })
    expect([...order].sort((a, b) => a - b)).toEqual(order)
  })
})

describe('DEF-P3-004 H5 375px 横向溢出防护结构契约', () => {
  it('app-topbar.scss：左侧容器与面包屑可收缩并省略，≤540px 收紧间距并隐藏装饰分割线', () => {
    const scss = readSource('src/layouts/components/app-topbar.scss')
    const left = scss.slice(scss.indexOf('.topbar-left {'), scss.indexOf('.topbar-icon-btn {'))
    expect(left).toContain('min-width: 0')
    expect(left).toContain('overflow: hidden')
    const crumb = scss.slice(scss.indexOf('.topbar-breadcrumb {'), scss.indexOf('.topbar-right {'))
    expect(crumb).toContain('min-width: 0')
    expect(crumb).toContain('overflow: hidden')
    expect(crumb).toContain('text-overflow: ellipsis')
    expect(crumb).toContain('white-space: nowrap')

    const narrow = extractMediaBlock(scss, 'max-width: 540px')
    expect(narrow).toContain('.topbar-divider')
    expect(narrow).toContain('display: none')
    expect(narrow).toContain('.topbar-right')
    expect(narrow).toMatch(/\.user-trigger\s*\{[^}]*padding:\s*2px/)
    // 主题切换按钮、移动端抽屉触发器与用户菜单不得在窄屏被隐藏
    expect(narrow).not.toMatch(/\.theme-toggle-btn\s*[,{]/)
    expect(narrow).not.toMatch(/\.mobile-menu-btn\s*[,{]/)
    expect(narrow).not.toMatch(/\.user-trigger\s*\{[^}]*display:\s*none/)
  })

  it('AppShell.vue：.app-layout / .workspace / .content-area 均有 min-width:0 与 overflow-x:clip，且不使用会破坏 sticky 的 overflow:hidden', () => {
    const vue = readSource('src/layouts/AppShell.vue')
    const style = vue.slice(vue.indexOf('<style'))
    for (const selector of ['.app-layout {', '.workspace {', '.content-area {']) {
      const start = style.indexOf(selector)
      expect(start, `缺失选择器 ${selector}`).toBeGreaterThan(-1)
      const block = style.slice(start, style.indexOf('}', start))
      expect(block).toContain('min-width: 0')
      expect(block).toContain('max-width: 100%')
      expect(block).toContain('overflow-x: clip')
    }
    expect(style).not.toMatch(/overflow(-x)?:\s*hidden/)
  })

  it('AppShell.vue：≤960px 下 .workspace 左边距即时归零（transition: none），跨断点缩放不残留侧栏宽度偏移', () => {
    const vue = readSource('src/layouts/AppShell.vue')
    const style = vue.slice(vue.indexOf('<style'))
    // 桌面态保留折叠/展开 margin-left 过渡
    const desktop = style.slice(style.indexOf('.workspace {'), style.indexOf('.content-area {'))
    expect(desktop).toMatch(/transition:\s*margin-left/)
    const mobile = extractMediaBlock(style, 'max-width: 960px')
    const workspace = mobile.slice(mobile.indexOf('.workspace {'))
    expect(workspace).toMatch(/margin-left:\s*0/)
    expect(workspace).toMatch(/transition:\s*none/)
  })

  it('index.scss：oa-page 路由切场过渡仅 opacity，不含 transform（否则过渡期间 fixed 吸底操作栏锚定到内容底部）', () => {
    const scss = readSource('src/styles/index.scss')
    const start = scss.indexOf('.oa-page-enter-active {')
    const end = scss.indexOf('.oa-list-enter-active')
    expect(start).toBeGreaterThan(-1)
    const block = scss.slice(start, end)
    expect(block).toContain('opacity')
    expect(block).not.toMatch(/transform|filter|will-change|perspective/)
  })

  it('OaTable.vue：宽表在 .table-body 内独立横向滚动，容器自身 min-width:0 不撑破父级', () => {
    const vue = readSource('src/components/table/OaTable.vue')
    const style = vue.slice(vue.indexOf('<style'))
    const root = style.slice(style.indexOf('.oa-table {'), style.indexOf('.table-toolbar {'))
    expect(root).toContain('min-width: 0')
    const body = style.slice(style.indexOf('.table-body {'), style.indexOf('.oa-el-table {'))
    expect(body).toContain('min-width: 0')
    expect(body).toContain('overflow-x: auto')
  })
})

describe('DEF-P3-006 深色 el-tooltip 令牌契约', () => {
  it('element-theme.scss 为 dark 主题的 .el-popper.is-dark 绑定 toast 与描边令牌', () => {
    const scss = readSource('src/styles/element-theme.scss')
    const start = scss.indexOf("html[data-theme='dark'] .el-popper.is-dark")
    expect(start).toBeGreaterThan(-1)
    const block = scss.slice(start)
    expect(block).toContain('var(--toast-bg)')
    expect(block).toContain('var(--toast-text)')
    expect(block).toContain('var(--line-strong)')
  })
})
