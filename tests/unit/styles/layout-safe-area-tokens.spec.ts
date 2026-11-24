/**
 * T-0082 安全区 / 标题栏 / 顶栏有效高度令牌与接线防回归单测（读源码断言，零 JSDOM 篡改）
 * 覆盖：
 * 1. tokens.scss 注册 8 项新令牌，且 --topbar-effective-height 按 §2.6.2 规约引用三项合成；
 * 2. 破测红线保留：--radius-checkbox: 3px 与 html[data-theme="dark"] 契约块原样存在；
 * 3. app-topbar.scss 顶栏高度/安全区内边距与 overlay 拖拽 + 交互元素 no-drag 全集；
 * 4. sidebar-menu.scss 侧栏顶部避让、左右安全区与底部 Home 横条避让；
 * 5. AppShell.vue 水印 stickyTop 升级与跨标签同步解绑句柄接线。
 */

import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseDefinedTokens } from '../../../scripts/check-hardcoded-colors.mjs'

const ROOT_DIR = path.resolve(__dirname, '../../..')
const TOKENS_FILE = path.join(ROOT_DIR, 'src/styles/tokens.scss')
const TOPBAR_SCSS_FILE = path.join(ROOT_DIR, 'src/layouts/components/app-topbar.scss')
const SIDEBAR_SCSS_FILE = path.join(ROOT_DIR, 'src/layouts/components/sidebar-menu.scss')
const APP_SHELL_FILE = path.join(ROOT_DIR, 'src/layouts/AppShell.vue')

describe('T-0082 安全区与标题栏令牌注册（tokens.scss）', () => {
  const tokensContent = fs.readFileSync(TOKENS_FILE, 'utf-8')

  it('注册全部 8 项安全区 / 标题栏 / 顶栏有效高度令牌', () => {
    const defined = parseDefinedTokens(tokensContent)
    const requiredTokens = [
      '--oa-safe-area-top',
      '--oa-safe-area-right',
      '--oa-safe-area-bottom',
      '--oa-safe-area-left',
      '--oa-titlebar-inset-top',
      '--oa-titlebar-inset-left',
      '--oa-titlebar-inset-right',
      '--topbar-effective-height'
    ]
    for (const token of requiredTokens) {
      expect(defined.has(token), `tokens.scss 缺少令牌 ${token}`).toBe(true)
    }
  })

  it('四向安全区令牌使用 env(safe-area-inset-*) 并带 0px 回退', () => {
    expect(tokensContent).toMatch(/--oa-safe-area-top:\s*env\(safe-area-inset-top,\s*0px\)/)
    expect(tokensContent).toMatch(/--oa-safe-area-right:\s*env\(safe-area-inset-right,\s*0px\)/)
    expect(tokensContent).toMatch(/--oa-safe-area-bottom:\s*env\(safe-area-inset-bottom,\s*0px\)/)
    expect(tokensContent).toMatch(/--oa-safe-area-left:\s*env\(safe-area-inset-left,\s*0px\)/)
  })

  it('--topbar-effective-height 由 --topbar-height + --oa-safe-area-top + --oa-titlebar-inset-top 合成', () => {
    const match = tokensContent.match(/--topbar-effective-height:\s*calc\(([\s\S]*?)\);/)
    expect(match).not.toBeNull()
    const formula = match![1]
    expect(formula).toContain('var(--topbar-height)')
    expect(formula).toContain('var(--oa-safe-area-top)')
    expect(formula).toContain('var(--oa-titlebar-inset-top)')
  })

  it('破测红线：--radius-checkbox: 3px 像素字面量与 html[data-theme="dark"] 契约块原样保留', () => {
    expect(tokensContent).toMatch(/--radius-checkbox:\s*3px\s*;/)
    expect(tokensContent).toContain('html[data-theme="dark"]')
  })
})

describe('T-0082 顶栏安全区与 overlay 拖拽区接线（app-topbar.scss）', () => {
  const topbarContent = fs.readFileSync(TOPBAR_SCSS_FILE, 'utf-8')

  it('.app-topbar 高度改用 --topbar-effective-height，移动断点不再写死 56px', () => {
    expect(topbarContent).toMatch(
      /\.app-topbar\s*\{[^}]*height:\s*var\(--topbar-effective-height\)/
    )
    expect(topbarContent).not.toMatch(/height:\s*56px\s*;/)
    expect(topbarContent).not.toMatch(/height:\s*var\(--topbar-height\)\s*;/)
  })

  it('.app-topbar 内边距叠加顶部安全区 + 标题栏内缩与左右安全区', () => {
    expect(topbarContent).toMatch(
      /padding:\s*calc\(var\(--oa-safe-area-top\)\s*\+\s*var\(--oa-titlebar-inset-top\)\)/
    )
    expect(topbarContent).toMatch(/var\(--page-pad\)\s*\+\s*var\(--oa-safe-area-right\)/)
    expect(topbarContent).toMatch(/var\(--page-pad\)\s*\+\s*var\(--oa-safe-area-left\)/)
  })

  it("html[data-shell-titlebar='overlay'] 态下顶栏整体可拖拽", () => {
    expect(topbarContent).toMatch(
      /html\[data-shell-titlebar='overlay'\]\s+\.app-topbar\s*\{[^}]*-webkit-app-region:\s*drag/
    )
  })

  it('overlay 态下顶栏全部交互元素显式 no-drag（严禁遗漏，否则按钮被拖拽区吞掉点击）', () => {
    const noDragSelectors = [
      'button',
      'a',
      'input',
      '.topbar-icon-btn',
      '.mobile-menu-btn',
      '.topbar-breadcrumb',
      '.topbar-search-btn',
      '.feedback-trigger-btn',
      '.message-badge-btn',
      '.user-trigger'
    ]
    for (const selector of noDragSelectors) {
      const pattern = new RegExp(
        `html\\[data-shell-titlebar='overlay'\\]\\s+\\.app-topbar\\s+${selector.replace(/\./g, '\\.')}`
      )
      expect(pattern.test(topbarContent), `overlay no-drag 缺少选择器 ${selector}`).toBe(true)
    }
    expect(topbarContent).toMatch(/-webkit-app-region:\s*no-drag/)
  })
})

describe('T-0082 / T-0083 侧栏安全区几何修正（sidebar-menu.scss）', () => {
  const sidebarContent = fs.readFileSync(SIDEBAR_SCSS_FILE, 'utf-8')
  const sidebarRoot = (sidebarContent.match(/\.app-sidebar\s*\{[\s\S]*?\.sidebar-brand/) || [''])[0]

  it('.app-sidebar 贴顶 top: 0 并以 padding-top 避让安全区与标题栏，杜绝右侧与标题栏横向内缩挤压', () => {
    expect(sidebarRoot).toMatch(/top:\s*0\s*;/)
    expect(sidebarRoot).toMatch(
      /padding-top:\s*calc\(var\(--oa-safe-area-top\)\s*\+\s*var\(--oa-titlebar-inset-top\)\)\s*;/
    )
    expect(sidebarRoot).toMatch(/padding-left:\s*var\(--oa-safe-area-left\)\s*;/)
    expect(sidebarRoot).toMatch(
      /width:\s*calc\(var\(--sidebar-width\)\s*\+\s*var\(--oa-safe-area-left\)\)\s*;/
    )
    expect(sidebarRoot).not.toMatch(/padding-right|--oa-titlebar-inset-(?:left|right)/)
  })

  it('.app-sidebar.is-collapsed 折叠态宽度同步补偿 --oa-safe-area-left', () => {
    expect(sidebarContent).toMatch(
      /&\.is-collapsed\s*\{[\s\S]*?width:\s*calc\(var\(--sidebar-width-collapsed\)\s*\+\s*var\(--oa-safe-area-left\)\)\s*;/
    )
  })

  it('.sidebar-footer 底部内边距叠加安全区，防 iPhone Home 横条重叠', () => {
    expect(sidebarContent).toMatch(
      /padding:\s*10px 10px calc\(12px \+ var\(--oa-safe-area-bottom\)\)/
    )
  })
})

describe('T-0082 / T-0083 AppShell 水印、侧栏宽补偿、切岗作用域与跨标签同步接线（AppShell.vue）', () => {
  const shellContent = fs.readFileSync(APP_SHELL_FILE, 'utf-8')

  it('水印 stickyTop 升级为 --topbar-effective-height，不再引用 --topbar-height', () => {
    expect(shellContent).toContain("stickyTop: 'var(--topbar-effective-height)'")
    expect(shellContent).not.toContain("stickyTop: 'var(--topbar-height)'")
  })

  it('跨标签同步句柄保存返回值并在 onUnmounted 判空调用，且被动登出触发跳回登录页', () => {
    expect(shellContent).toContain('let stopCrossTabSync: (() => void) | null = null')
    expect(shellContent).toMatch(/stopCrossTabSync\s*=\s*authStore\.initCrossTabSync\(/)
    expect(shellContent).toContain("router.replace('/auth/login')")
    expect(shellContent).toMatch(/onUnmounted\(\(\)\s*=>\s*\{[\s\S]*?stopCrossTabSync\?\.\(\)/)
  })

  it('router-view 舞台绑定覆盖同企切岗的 sessionScopeKey（staffId/entId/lastLoginPartTimeJob/orgId/sessionScopeVersion，SEC-029）', () => {
    expect(shellContent).toContain('const sessionScopeKey = computed(')
    expect(shellContent).toContain('lastLoginPartTimeJob')
    expect(shellContent).toContain('sessionScopeVersion')
    expect(shellContent).toContain(':key="`${sessionScopeKey}:${currentRoute.path}`"')
  })

  it('桌面态 --sidebar-current-width 补偿 --oa-safe-area-left，<= 960px 断点保持 0px', () => {
    expect(shellContent).toMatch(
      /--sidebar-current-width:\s*calc\(var\(--sidebar-width\)\s*\+\s*var\(--oa-safe-area-left\)\)\s*;/
    )
    expect(shellContent).toMatch(
      /--sidebar-current-width:\s*calc\(var\(--sidebar-width-collapsed\)\s*\+\s*var\(--oa-safe-area-left\)\)\s*;/
    )
    expect(shellContent).toMatch(
      /@media\s*\(max-width:\s*960px\)\s*\{[\s\S]*?--sidebar-current-width:\s*0px\s*;/
    )
  })

  it('.content 左右内边距叠加安全区', () => {
    expect(shellContent).toMatch(/var\(--page-pad\)\s*\+\s*var\(--oa-safe-area-right\)/)
    expect(shellContent).toMatch(/var\(--page-pad\)\s*\+\s*var\(--oa-safe-area-left\)/)
  })
})
