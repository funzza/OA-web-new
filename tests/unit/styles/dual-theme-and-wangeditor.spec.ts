/**
 * T-0084 双企业主题（澄空浅色 / 星夜深色）与 wangEditor --w-e-* 令牌全链路映射单测
 * 覆盖：
 * 1. tokens.scss 正式生效的 html[data-theme="dark"] 规则块、令牌集与 :root 100% 对齐、零 color-mix/@container；
 * 2. wangeditor-theme.scss 在 :root:root 全覆盖 @wangeditor/editor 全部 --w-e-* 变量，零硬编码色值、零未定义变量；
 * 3. index.scss 引入 wangeditor-theme.scss 并声明 .oa-w-full 满宽工具类；
 * 4. app-topbar.scss overlay 拖拽区包含 .theme-toggle-btn 显式 no-drag 豁免。
 */

import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  parseDefinedTokens,
  scanContent,
  scanUndefinedCssVars,
  scanUnsupportedCssSyntax
} from '../../../scripts/check-hardcoded-colors.mjs'

const ROOT_DIR = path.resolve(__dirname, '../../..')
const TOKENS_FILE = path.join(ROOT_DIR, 'src/styles/tokens.scss')
const WANGEDITOR_THEME_FILE = path.join(ROOT_DIR, 'src/styles/wangeditor-theme.scss')
const INDEX_SCSS_FILE = path.join(ROOT_DIR, 'src/styles/index.scss')
const TOPBAR_SCSS_FILE = path.join(ROOT_DIR, 'src/layouts/components/app-topbar.scss')
const WANGEDITOR_PKG_CSS_FILE = path.join(
  ROOT_DIR,
  'node_modules/@wangeditor/editor/dist/css/style.css'
)

function stripCssComments(content: string): string {
  return content.replace(/\/\*[\s\S]*?\*\//g, '')
}

function extractCssBlock(content: string, selectorRegex: RegExp): string {
  const match = stripCssComments(content).match(selectorRegex)
  return match ? match[1] : ''
}

function extractCustomPropertyNames(blockContent: string): Set<string> {
  const names = new Set<string>()
  const regex = /(?:^|[\s;{}])(--[A-Za-z0-9_-]+)\s*:/g
  let match: RegExpExecArray | null
  while ((match = regex.exec(blockContent)) !== null) {
    names.add(match[1])
  }
  return names
}

describe('T-0084 双企业主题：html[data-theme="dark"] 正式生效与令牌对齐', () => {
  const tokensContent = fs.readFileSync(TOKENS_FILE, 'utf-8')
  const rootBlock = extractCssBlock(tokensContent, /:root\s*\{([\s\S]*?)\}/)
  const darkBlock = extractCssBlock(
    tokensContent,
    /html\[data-theme=['"]dark['"]\]\s*\{([\s\S]*?)\}/
  )
  const rootTokens = extractCustomPropertyNames(rootBlock)
  const darkTokens = extractCustomPropertyNames(darkBlock)

  it('html[data-theme="dark"] 为正式生效 CSS 规则块（非注释模板）并声明 color-scheme: dark', () => {
    expect(darkBlock.trim().length).toBeGreaterThan(200)
    expect(darkBlock).toMatch(/color-scheme:\s*dark\s*;/)
    expect(rootBlock).toMatch(/color-scheme:\s*light\s*;/)
  })

  it('html[data-theme="dark"] 覆写全部核心深色语义令牌与 8 组分类色/图表色盘', () => {
    const requiredDarkTokens = [
      '--blue',
      '--blue-hover',
      '--blue-pale',
      '--pale',
      '--blue-light-3',
      '--blue-light-5',
      '--blue-light-7',
      '--blue-light-8',
      '--blue-light-9',
      '--blue-dark-2',
      '--primary-light-2',
      '--focus-ring',
      '--bg',
      '--bg-ambient',
      '--card',
      '--bg-overlay',
      '--surface-2',
      '--fill-blank',
      '--fill',
      '--fill-light',
      '--fill-lighter',
      '--fill-extra-light',
      '--fill-dark',
      '--fill-darker',
      '--mask-bg',
      '--mask-bg-extra-light',
      '--line',
      '--line-soft',
      '--line-strong',
      '--divider-color',
      '--text',
      '--text-2',
      '--muted',
      '--text-disabled',
      '--green',
      '--green-soft',
      '--warn',
      '--warn-soft',
      '--warn-line',
      '--red',
      '--red-soft',
      '--info',
      '--seal',
      '--shadow-base',
      '--shadow-2',
      '--shadow-3',
      '--shadow-primary',
      '--watermark-color',
      '--hero-bg',
      '--hall-hd-bg',
      '--nav',
      '--nav-solid',
      '--topbar-bg-fallback',
      '--topbar-backdrop',
      '--topbar-border',
      '--dialog-backdrop',
      '--dialog-border',
      '--seg-bg',
      '--seg-active',
      '--toast-bg',
      '--toast-text',
      '--login-page-bg',
      '--login-panel-bg',
      '--art-sky-1',
      '--art-stars-opacity',
      '--input-readonly-bg',
      '--input-border',
      '--table-header-bg',
      '--form-actionbar-bg'
    ]
    for (let i = 1; i <= 8; i += 1) {
      requiredDarkTokens.push(
        `--cat-${i}`,
        `--cat-${i}-soft`,
        `--cat-${i}-line`,
        `--chart-color-${i}`
      )
    }

    for (const token of requiredDarkTokens) {
      expect(darkTokens.has(token), `html[data-theme="dark"] 缺少令牌 ${token}`).toBe(true)
    }
    expect(darkBlock).toMatch(/--art-stars-opacity:\s*1\s*;/)
  })

  it('全部 7 套主题覆写块均不引入 :root 未声明的游离变量名，且零 color-mix()/@container', () => {
    const themeSelectors: Array<[string, RegExp]> = [
      ['xuanzhi-blue', /html\[data-theme=['"]xuanzhi-blue['"]\]\s*\{([\s\S]*?)\}/],
      ['xuanzhi-copper', /html\[data-theme=['"]xuanzhi-copper['"]\]\s*\{([\s\S]*?)\}/],
      ['chengkong', /html\[data-theme=['"]chengkong['"]\]\s*\{([\s\S]*?)\}/],
      [
        'obsidian-base',
        /html\[data-theme=['"]obsidian-blue['"]\],\s*html\[data-theme=['"]obsidian-copper['"]\]\s*\{([\s\S]*?)\}/
      ],
      ['obsidian-blue', /html\[data-theme=['"]obsidian-blue['"]\]\s*\{([\s\S]*?)\}/],
      ['obsidian-copper', /html\[data-theme=['"]obsidian-copper['"]\]\s*\{([\s\S]*?)\}/],
      ['dark', /html\[data-theme=['"]dark['"]\]\s*\{([\s\S]*?)\}/]
    ]

    for (const [label, regex] of themeSelectors) {
      const block = extractCssBlock(tokensContent, regex)
      expect(block.trim().length, `缺少主题块 ${label}`).toBeGreaterThan(100)
      const tokens = extractCustomPropertyNames(block)
      const strayTokens = [...tokens].filter((token) => !rootTokens.has(token))
      expect(strayTokens, `主题块 ${label} 存在游离变量`).toEqual([])
    }

    expect(rootTokens.has('--hero-photo-filter')).toBe(true)
    expect(scanUnsupportedCssSyntax(tokensContent, 'src/styles/tokens.scss')).toEqual([])

    // 核验 HomeHeroBanner 仅在叶子装饰图 .hero-backdrop-img 绑定 --hero-photo-filter（严守 DEF-P3-004）
    const heroVue = fs.readFileSync(
      path.join(ROOT_DIR, 'src/modules/home/components/HomeHeroBanner.vue'),
      'utf-8'
    )
    const imgBlock = extractCssBlock(heroVue, /\.hero-backdrop-img\s*\{([\s\S]*?)\}/)
    expect(imgBlock).toContain('filter: var(--hero-photo-filter, none);')
  })
})

describe('T-0084 wangEditor --w-e-* 令牌映射与全局工具类门禁', () => {
  const tokensContent = fs.readFileSync(TOKENS_FILE, 'utf-8')
  const definedTokens = parseDefinedTokens(tokensContent)
  const wangThemeContent = fs.readFileSync(WANGEDITOR_THEME_FILE, 'utf-8')
  const indexScssContent = fs.readFileSync(INDEX_SCSS_FILE, 'utf-8')
  const topbarScssContent = fs.readFileSync(TOPBAR_SCSS_FILE, 'utf-8')

  it('wangeditor-theme.scss 在 :root:root 全覆盖 @wangeditor/editor 源码中的全部 --w-e-* 变量', () => {
    const pkgCss = fs.readFileSync(WANGEDITOR_PKG_CSS_FILE, 'utf-8')
    const pkgVars = new Set(pkgCss.match(/--w-e-[a-zA-Z0-9-]+/g) ?? [])
    expect(pkgVars.size).toBeGreaterThanOrEqual(16)

    const rootRootBlock = extractCssBlock(wangThemeContent, /:root:root\s*\{([\s\S]*?)\}/)
    expect(rootRootBlock.trim().length).toBeGreaterThan(0)

    const mappedVars = extractCustomPropertyNames(rootRootBlock)
    for (const varName of pkgVars) {
      expect(mappedVars.has(varName), `wangeditor-theme.scss 缺少映射 ${varName}`).toBe(true)
    }
  })

  it('wangeditor-theme.scss 零硬编码色值、零未定义 CSS 变量、零不兼容现代 CSS 语法', () => {
    expect(scanContent(wangThemeContent, 'src/styles/wangeditor-theme.scss')).toEqual([])
    expect(
      scanUndefinedCssVars(wangThemeContent, 'src/styles/wangeditor-theme.scss', definedTokens)
    ).toEqual([])
  })

  it('index.scss 引入 wangeditor-theme.scss 并声明 .oa-w-full 满宽工具类', () => {
    expect(indexScssContent).toMatch(/@use\s+['"]\.\/wangeditor-theme\.scss['"]\s*;/)
    expect(indexScssContent).toMatch(/\.oa-w-full\s*\{[^}]*width:\s*100%\s*;/)
  })

  it('app-topbar.scss overlay 标题栏 no-drag 豁免列表包含 .theme-toggle-btn', () => {
    expect(topbarScssContent).toMatch(
      /html\[data-shell-titlebar='overlay'\]\s+\.app-topbar\s+\.theme-toggle-btn/
    )
  })
})
