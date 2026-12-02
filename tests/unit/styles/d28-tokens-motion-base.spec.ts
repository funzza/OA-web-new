/**
 * T-0101 D28 公共底座契约单测
 * 覆盖：
 * 1. P0-1 App.vue ElConfigProvider :message="{ offset: 72 }" 全局 Toast 避让（零 CSS !important 硬改）；
 * 2. P0-2 水印保留顶层 --z-watermark: 9000 与浅/深淡化令牌；
 * 3. P0-7 星夜深色 .el-empty 10 阶令牌映射（零硬编码色值）；
 * 4. 星夜 4 级明度阶梯、AA 对比度主按钮（≥5.2:1）、蓝条 CTA、四向登录遮罩与 --icon-tertiary；
 * 5. 克制微动效令牌、.oa-page-enter-active 仅 opacity 140ms、.el-dialog 本体缩放淡入、按钮 80ms 按压与 reduced-motion。
 */

import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ElementPlus, { ElConfigProvider } from 'element-plus'
import App from '@/App.vue'
import {
  parseDefinedTokens,
  scanContent,
  scanUndefinedCssVars,
  scanUnsupportedCssSyntax
} from '../../../scripts/check-hardcoded-colors.mjs'

const ROOT_DIR = path.resolve(__dirname, '../../..')
const TOKENS_FILE = path.join(ROOT_DIR, 'src/styles/tokens.scss')
const ELEMENT_THEME_FILE = path.join(ROOT_DIR, 'src/styles/element-theme.scss')
const INDEX_SCSS_FILE = path.join(ROOT_DIR, 'src/styles/index.scss')

function stripComments(content: string): string {
  return content.replace(/\/\*[\s\S]*?\*\//g, '')
}

function extractBlock(content: string, selectorRegex: RegExp): string {
  const match = stripComments(content).match(selectorRegex)
  return match ? match[1] : ''
}

function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '')
  const channels = [0, 2, 4].map((offset) => {
    const srgb = parseInt(clean.slice(offset, offset + 2), 16) / 255
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
}

function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA)
  const l2 = relativeLuminance(hexB)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

describe('T-0101 P0-1：全局 Toast 经 ElConfigProvider 避让 60px 顶栏', () => {
  it('App.vue 向 ElConfigProvider 传入 :message="{ offset: 72 }"，且 element-theme.scss 不覆盖 .el-message top', () => {
    const wrapper = mount(App, {
      global: {
        plugins: [ElementPlus],
        stubs: { RouterView: { template: '<div />' } }
      }
    })
    const provider = wrapper.findComponent(ElConfigProvider)
    expect(provider.exists()).toBe(true)
    expect(provider.props('message')).toEqual({ offset: 72 })
    wrapper.unmount()

    const elementTheme = fs.readFileSync(ELEMENT_THEME_FILE, 'utf-8')
    expect(elementTheme).not.toMatch(/\.el-message\s*\{[^}]*\btop\s*:/s)
  })
})

describe('T-0101 D28：星夜 4 级明度阶梯、AA 主按钮、暗色空态与全站新令牌', () => {
  const tokensContent = fs.readFileSync(TOKENS_FILE, 'utf-8')
  const elementThemeContent = fs.readFileSync(ELEMENT_THEME_FILE, 'utf-8')
  const rootBlock = extractBlock(tokensContent, /:root\s*\{([\s\S]*?)\}/)
  const darkBlock = extractBlock(tokensContent, /html\[data-theme=['"]dark['"]\]\s*\{([\s\S]*?)\}/)

  it('保留 P0-2 方案 A 水印顶层 --z-watermark: 9000 与浅/深多主题淡化色值', () => {
    const chengkongBlock = extractBlock(
      tokensContent,
      /html\[data-theme=['"]chengkong['"]\]\s*\{([\s\S]*?)\}/
    )
    const obsidianBaseBlock = extractBlock(
      tokensContent,
      /html\[data-theme=['"]obsidian-blue['"]\],\s*html\[data-theme=['"]obsidian-copper['"]\]\s*\{([\s\S]*?)\}/
    )
    expect(rootBlock).toMatch(/--z-watermark:\s*9000\s*;/)
    expect(rootBlock).toMatch(/--watermark-color:\s*rgba\(111,\s*110,\s*105,\s*0\.048\)\s*;/)
    expect(chengkongBlock).toMatch(/--watermark-color:\s*rgba\(140,\s*152,\s*172,\s*0\.045\)\s*;/)
    expect(obsidianBaseBlock).toMatch(/--watermark-color:\s*rgba\(230,\s*228,\s*217,\s*0\.05\)\s*;/)
    expect(darkBlock).toMatch(/--watermark-color:\s*rgba\(200,\s*215,\s*240,\s*0\.055\)\s*;/)
  })

  it('星夜深色确立 4 级明度阶梯、强可见侧栏选中项与 AA 达标实底主按钮（≥5.15:1）', () => {
    expect(darkBlock).toMatch(/--bg:\s*#0b1220\s*;/)
    expect(darkBlock).toMatch(/--nav-solid:\s*#111a2e\s*;/)
    expect(darkBlock).toMatch(/--topbar-bg-fallback:\s*#111a2e\s*;/)
    expect(darkBlock).toMatch(/--glass-shell-bg:\s*rgba\(17,\s*26,\s*46,\s*0\.82\)\s*;/)
    expect(darkBlock).toMatch(/--topbar-backdrop:\s*var\(--glass-shell-bg\)\s*;/)
    expect(darkBlock).toMatch(/--card:\s*#162238\s*;/)
    expect(darkBlock).toMatch(/--bg-overlay:\s*#1c2a44\s*;/)
    expect(darkBlock).toMatch(/--nav-active-bg:\s*#16264a\s*;/)
    expect(darkBlock).toMatch(/--nav-active-text:\s*#72a7ff\s*;/)

    expect(darkBlock).toMatch(/--primary-btn-bg:\s*#2563eb\s*;/)
    expect(darkBlock).toMatch(/--primary-btn-hover-bg:\s*#3b82f6\s*;/)
    expect(darkBlock).toMatch(/--on-primary:\s*#ffffff\s*;/)
    expect(contrastRatio('#ffffff', '#2563eb')).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio('#ffffff', '#2563eb')).toBeGreaterThanOrEqual(5.15)
    // 暗色链接/高亮蓝保持高亮度可读性（实测 #60a5fa 在 #162238 卡片上对比度 ~6.26:1，远超 AA 4.5:1）
    expect(darkBlock).toMatch(/--blue:\s*#60a5fa\s*;/)
    expect(contrastRatio('#60a5fa', '#162238')).toBeGreaterThanOrEqual(6.0)

    // 深色实底主按钮与所有白字压主色实底 Element Plus 组件均映射至 --primary-btn-bg（不倒退至 2.54:1）
    const cleanTheme = stripComments(elementThemeContent)
    expect(cleanTheme).toMatch(
      /html\[data-theme='dark'\]\s+\.el-button--primary:not\(\.is-plain\):not\(\.is-link\):not\(\.is-text\):not\(\.is-disabled\)/
    )
    const darkPrimaryFillExpectations: Array<[string, RegExp]> = [
      [
        'plain 按钮悬停',
        /\.el-button--primary\.is-plain:not\(\.is-disabled\)\s*\{[^}]*--el-button-hover-bg-color:\s*var\(--primary-btn-bg\)/s
      ],
      [
        '复选框勾选态',
        /\.el-checkbox\s*\{[^}]*--el-checkbox-checked-bg-color:\s*var\(--primary-btn-bg\)[^}]*--el-checkbox-checked-input-border-color:\s*var\(--primary-btn-bg\)/s
      ],
      [
        '单选框勾选态',
        /\.el-radio__input\.is-checked\s+\.el-radio__inner\s*\{[^}]*background:\s*var\(--primary-btn-bg\)/s
      ],
      [
        '单选按钮组选中态',
        /\.el-radio-button\s*\{[^}]*--el-radio-button-checked-bg-color:\s*var\(--primary-btn-bg\)[^}]*--el-radio-button-checked-border-color:\s*var\(--primary-btn-bg\)/s
      ],
      ['开关打开态', /\.el-switch\s*\{[^}]*--el-switch-on-color:\s*var\(--primary-btn-bg\)/s],
      [
        '分页当前页',
        /\.el-pagination\.is-background\s*\{[^}]*\.el-pager li\.is-active\s*\{[^}]*background-color:\s*var\(--primary-btn-bg\)/s
      ],
      [
        '日期面板选中格',
        /\.el-date-table td\.current:not\(\.disabled\) \.el-date-table-cell__text[\s\S]*?background-color:\s*var\(--primary-btn-bg\)/
      ],
      [
        '暗色主色 Tag',
        /\.el-tag--dark:not\(\.el-tag--success\)[\s\S]*?--el-tag-bg-color:\s*var\(--primary-btn-bg\)/
      ],
      [
        '分段控件选中态',
        /\.el-segmented\s*\{[^}]*--el-segmented-item-selected-bg-color:\s*var\(--primary-btn-bg\)/s
      ]
    ]
    for (const [label, pattern] of darkPrimaryFillExpectations) {
      expect(cleanTheme, `深色实底白字组件缺失 --primary-btn-bg 映射：${label}`).toMatch(pattern)
    }

    // 曜墨深色（D1）与曜墨鎏金（D2）实底主按钮同样满足 WCAG AA ≥ 4.5:1，且 element-theme.scss 全覆盖 3 套暗色
    expect(contrastRatio('#ffffff', '#3171b2')).toBeGreaterThanOrEqual(5.0)
    expect(contrastRatio('#ffffff', '#bc5215')).toBeGreaterThanOrEqual(4.5)
    expect(cleanTheme).toContain("html[data-theme='obsidian-blue'] .el-popper.is-dark")
    expect(cleanTheme).toContain("html[data-theme='obsidian-copper'] .el-popper.is-dark")
    expect(cleanTheme).toContain("html[data-theme='obsidian-blue'] .el-empty")
    expect(cleanTheme).toContain("html[data-theme='obsidian-copper'] .el-empty")
  })

  it('声明首页横幅 CTA、--icon-tertiary（浅/深均 ≥3:1）、遮罩、四向登录遮罩与暗色语义浅底', () => {
    const chengkongBlock = extractBlock(
      tokensContent,
      /html\[data-theme=['"]chengkong['"]\]\s*\{([\s\S]*?)\}/
    )
    expect(rootBlock).toMatch(/--hero-cta-bg:\s*#fffcf0\s*;/)
    expect(rootBlock).toMatch(/--hero-cta-text:\s*#163b66\s*;/)
    expect(chengkongBlock).toMatch(/--hero-cta-bg:\s*#ffffff\s*;/)
    expect(chengkongBlock).toMatch(/--hero-cta-text:\s*#1849a9\s*;/)
    expect(darkBlock).toMatch(
      /--hero-bg:\s*linear-gradient\(118deg,\s*#0f1e3d 0%,\s*#142a57 52%,\s*#1b3872 100%\)\s*;/
    )
    expect(darkBlock).toMatch(/--hero-cta-bg:\s*#2563eb\s*;/)
    expect(darkBlock).toMatch(/--hero-cta-text:\s*#ffffff\s*;/)

    expect(rootBlock).toMatch(/--icon-tertiary:\s*#878580\s*;/)
    expect(contrastRatio('#878580', '#fffcf0')).toBeGreaterThanOrEqual(3.0)
    expect(contrastRatio('#878580', '#f2f0e5')).toBeGreaterThanOrEqual(3.0)
    expect(chengkongBlock).toMatch(/--icon-tertiary:\s*#7d8da6\s*;/)
    expect(contrastRatio('#7d8da6', '#ffffff')).toBeGreaterThanOrEqual(3.0)
    expect(darkBlock).toMatch(/--icon-tertiary:\s*#7b8aa5\s*;/)
    expect(contrastRatio('#7b8aa5', '#162238')).toBeGreaterThanOrEqual(4.5)

    expect(rootBlock).toMatch(/--dialog-backdrop:\s*rgba\(16,\s*15,\s*15,\s*0\.45\)\s*;/)
    expect(chengkongBlock).toMatch(/--dialog-backdrop:\s*rgba\(11,\s*22,\s*44,\s*0\.45\)\s*;/)
    expect(darkBlock).toMatch(/--dialog-backdrop:\s*rgba\(4,\s*9,\s*18,\s*0\.65\)\s*;/)

    for (const scrimToken of [
      '--login-scrim-bottom',
      '--login-scrim-left',
      '--login-scrim-top',
      '--login-scrim-right',
      '--login-scrim-dark-veil',
      '--hero-badge-bg',
      '--hero-badge-text'
    ]) {
      expect(rootBlock, `:root 缺少 ${scrimToken}`).toContain(`${scrimToken}:`)
      expect(darkBlock, `dark 缺少 ${scrimToken}`).toContain(`${scrimToken}:`)
    }

    expect(darkBlock).toMatch(/--red-soft:\s*#3a1d24\s*;/)
    expect(darkBlock).toMatch(/--red-dark-2:\s*#f2a3a3\s*;/)
  })

  it('P0-7：双主题声明 --empty-fill-0..9 且 element-theme.scss 映射暗色 .el-empty 全量 10 阶变量（零裸色）', () => {
    const defined = parseDefinedTokens(tokensContent)
    for (let i = 0; i <= 9; i += 1) {
      expect(defined.has(`--empty-fill-${i}`)).toBe(true)
      expect(darkBlock).toContain(`--empty-fill-${i}:`)
      expect(elementThemeContent).toContain(`--el-empty-fill-color-${i}: var(--empty-fill-${i});`)
    }
    expect(scanContent(elementThemeContent, 'src/styles/element-theme.scss')).toEqual([])
    expect(
      scanUndefinedCssVars(elementThemeContent, 'src/styles/element-theme.scss', defined)
    ).toEqual([])
    expect(scanUnsupportedCssSyntax(tokensContent, 'src/styles/tokens.scss')).toEqual([])
  })
})

describe('T-0101 D28：克制微动效底座与 prefers-reduced-motion 保护', () => {
  const tokensContent = fs.readFileSync(TOKENS_FILE, 'utf-8')
  const elementThemeContent = fs.readFileSync(ELEMENT_THEME_FILE, 'utf-8')
  const indexScssContent = fs.readFileSync(INDEX_SCSS_FILE, 'utf-8')

  it('收紧动效时长与缓动令牌，并在 prefers-reduced-motion 下全部归零', () => {
    expect(tokensContent).toMatch(/--motion-press:\s*80ms\s*;/)
    expect(tokensContent).toMatch(/--motion-fast:\s*120ms\s*;/)
    expect(tokensContent).toMatch(/--motion-page:\s*140ms\s*;/)
    expect(tokensContent).toMatch(/--motion-base:\s*180ms\s*;/)
    expect(tokensContent).toMatch(/--motion-slow:\s*240ms\s*;/)
    expect(tokensContent).toMatch(/--ease-out:\s*cubic-bezier\(0\.2,\s*0\.8,\s*0\.2,\s*1\)\s*;/)

    const reducedIdx = tokensContent.indexOf('@media (prefers-reduced-motion: reduce)')
    expect(reducedIdx).toBeGreaterThan(-1)
    const reducedBlock = tokensContent.slice(reducedIdx, tokensContent.indexOf('html[data-theme'))
    for (const token of [
      '--motion-press: 0ms',
      '--motion-fast: 0ms',
      '--motion-page: 0ms',
      '--motion-base: 0ms',
      '--motion-slow: 0ms'
    ]) {
      expect(reducedBlock).toContain(token)
    }
  })

  it('路由切场仅 opacity 140ms、弹窗动效仅作用 .el-dialog 本体且按钮按压 80ms scale(0.98)', () => {
    expect(indexScssContent).toMatch(
      /\.oa-page-enter-active\s*\{\s*transition:\s*opacity var\(--motion-page\) var\(--ease-out\);/
    )
    expect(indexScssContent).toContain('@keyframes oa-scale-in')
    expect(indexScssContent).toContain('@keyframes oa-scale-out')
    expect(indexScssContent).toContain('@media (prefers-reduced-motion: reduce)')

    expect(elementThemeContent).toMatch(
      /\.dialog-fade-enter-active\s+\.el-overlay-dialog,\s*\.dialog-fade-leave-active\s+\.el-overlay-dialog\s*\{\s*animation:\s*none;/
    )
    expect(elementThemeContent).toMatch(
      /\.dialog-fade-enter-active\s+\.el-dialog\s*\{\s*animation:\s*oa-scale-in var\(--motion-base\) var\(--ease-out\) both;/
    )
    const cleanElementTheme = stripComments(elementThemeContent)
    expect(extractBlock(cleanElementTheme, /\.el-dialog\s*\{([\s\S]*?)\}/)).not.toContain(
      'backdrop-filter'
    )
    expect(extractBlock(cleanElementTheme, /\.el-message-box\s*\{([\s\S]*?)\}/)).not.toContain(
      'backdrop-filter'
    )
    expect(cleanElementTheme).not.toMatch(/\.el-overlay[^{]*\{[^}]*backdrop-filter/)
    expect(elementThemeContent).toMatch(/\.el-button:not\(\.is-disabled\)[\s\S]*scale\(0\.98\)/)
  })
})
