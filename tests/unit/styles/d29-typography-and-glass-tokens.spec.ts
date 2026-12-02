/**
 * T-0110 D29 全局字体清晰度重构与分层毛玻璃/瓷白卡令牌底座契约单测
 * 覆盖：
 * 1. DPI 分级抗锯齿（index.scss 常规屏恢复 ClearType，仅 2x/192dpi+ 开启 antialiased/grayscale）；
 * 2. 字体栈重排（标准 Microsoft YaHei 优先，移出偏细的 Segoe UI Variable Text 与 Microsoft YaHei UI）；
 * 3. 澄空浅色 / 星夜深色提浓墨色阶梯、只读文本令牌与 WCAG 对比度基线；
 * 4. 分层底板 / 壳层与浮层毛玻璃 6 项成对令牌 / 瓷白内容卡令牌（零 color-mix()、零 @container）；
 * 5. element-theme.scss 禁用态已填值可读性（保留 placeholder 浅色）与浮动弹层 @supports 毛玻璃回退；
 * 6. DEF-P3-004 死线零违例（全局/壳层祖先与路由切场容器零 backdrop-filter/filter/transform/will-change）。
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
const INDEX_SCSS_FILE = path.join(ROOT_DIR, 'src/styles/index.scss')
const ELEMENT_THEME_FILE = path.join(ROOT_DIR, 'src/styles/element-theme.scss')

function stripComments(content: string): string {
  return content.replace(/\/\*[\s\S]*?\*\//g, '')
}

function extractBlock(content: string, selectorRegex: RegExp): string {
  const match = stripComments(content).match(selectorRegex)
  return match ? match[1] : ''
}

function extractBraceBlockAfter(content: string, marker: string): string {
  const clean = stripComments(content)
  const start = clean.indexOf(marker)
  if (start === -1) return ''
  const open = clean.indexOf('{', start)
  if (open === -1) return ''
  let depth = 0
  for (let i = open; i < clean.length; i += 1) {
    if (clean[i] === '{') depth += 1
    if (clean[i] === '}') depth -= 1
    if (depth === 0) return clean.slice(open + 1, i)
  }
  return ''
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
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
}

describe('T-0110 D29：全局字体清晰度重构（DPI 分级抗锯齿 + 字体栈 + 提浓墨色）', () => {
  const indexContent = fs.readFileSync(INDEX_SCSS_FILE, 'utf-8')
  const tokensContent = fs.readFileSync(TOKENS_FILE, 'utf-8')
  const rootBlock = extractBlock(tokensContent, /:root\s*\{([\s\S]*?)\}/)
  const darkBlock = extractBlock(tokensContent, /html\[data-theme=['"]dark['"]\]\s*\{([\s\S]*?)\}/)

  it('index.scss 常规 body 移除无条件 font-smoothing，仅在 2x / 192dpi 高分屏开启灰度抗锯齿', () => {
    const baseBodyBlock = extractBlock(indexContent, /(?:^|\n)body\s*\{([\s\S]*?)\}/)
    expect(baseBodyBlock).toContain('font-family: var(--font-family-base)')
    expect(baseBodyBlock).not.toContain('-webkit-font-smoothing')
    expect(baseBodyBlock).not.toContain('-moz-osx-font-smoothing')

    const hidpiMedia = extractBraceBlockAfter(
      indexContent,
      '@media (-webkit-min-device-pixel-ratio: 2), (min-resolution: 192dpi)'
    )
    expect(hidpiMedia).toMatch(
      /body\s*\{[^}]*-webkit-font-smoothing:\s*antialiased;[^}]*-moz-osx-font-smoothing:\s*grayscale;/s
    )
  })

  it('tokens.scss 重排 --font-family-base，标准 Microsoft YaHei 优先且移出偏细字体', () => {
    const fontMatch = rootBlock.match(/--font-family-base:\s*([\s\S]*?);/)
    expect(fontMatch).not.toBeNull()
    const normalizedStack = fontMatch![1].replace(/\s+/g, ' ').trim()
    expect(normalizedStack).toBe(
      "'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Noto Sans CJK SC', system-ui, sans-serif"
    )
    expect(normalizedStack).not.toContain('Segoe UI Variable Text')
    expect(normalizedStack).not.toContain('Microsoft YaHei UI')
  })

  it('澄空浅色与星夜深色墨色阶梯、只读文本令牌全链路提浓且对比度达标', () => {
    // 浅色墨色 + 只读令牌
    expect(rootBlock).toMatch(/--text:\s*#0f172a\s*;/)
    expect(rootBlock).toMatch(/--text-2:\s*#1e293b\s*;/)
    expect(rootBlock).toMatch(/--muted:\s*#526277\s*;/)
    expect(rootBlock).toMatch(/--text-disabled:\s*#78879c\s*;/)
    expect(rootBlock).toMatch(/--input-readonly-text:\s*#0f172a\s*;/)
    expect(rootBlock).toMatch(/--readonly-text:\s*#0f172a\s*;/)
    expect(rootBlock).toMatch(/--readonly-label:\s*#475569\s*;/)

    expect(contrastRatio('#0f172a', '#ffffff')).toBeGreaterThanOrEqual(17.0)
    expect(contrastRatio('#1e293b', '#ffffff')).toBeGreaterThanOrEqual(14.0)
    expect(contrastRatio('#526277', '#ffffff')).toBeGreaterThanOrEqual(6.0)
    expect(contrastRatio('#78879c', '#ffffff')).toBeGreaterThanOrEqual(3.5)
    expect(contrastRatio('#475569', '#ffffff')).toBeGreaterThanOrEqual(7.0)

    // 深色墨色 + 只读令牌
    expect(darkBlock).toMatch(/--text:\s*#f1f5f9\s*;/)
    expect(darkBlock).toMatch(/--text-2:\s*#d8e2f0\s*;/)
    expect(darkBlock).toMatch(/--muted:\s*#94a3b8\s*;/)
    expect(darkBlock).toMatch(/--text-disabled:\s*#64748b\s*;/)
    expect(darkBlock).toMatch(/--input-readonly-text:\s*#f1f5f9\s*;/)
    expect(darkBlock).toMatch(/--readonly-text:\s*#f1f5f9\s*;/)
    expect(darkBlock).toMatch(/--readonly-label:\s*#94a3b8\s*;/)

    expect(contrastRatio('#f1f5f9', '#162238')).toBeGreaterThanOrEqual(14.0)
    expect(contrastRatio('#d8e2f0', '#162238')).toBeGreaterThanOrEqual(12.0)
    expect(contrastRatio('#94a3b8', '#162238')).toBeGreaterThanOrEqual(6.0)
  })
})

describe('T-0110 D29：三层表面体系（微冷底板 + 双主题毛玻璃令牌 + 瓷白实体卡）', () => {
  const tokensContent = fs.readFileSync(TOKENS_FILE, 'utf-8')
  const rootBlock = extractBlock(tokensContent, /:root\s*\{([\s\S]*?)\}/)
  const darkBlock = extractBlock(tokensContent, /html\[data-theme=['"]dark['"]\]\s*\{([\s\S]*?)\}/)

  it('三层底板与瓷白卡令牌精确落地，零 color-mix() / @container', () => {
    expect(rootBlock).toMatch(/--bg:\s*#eef2f8\s*;/)
    expect(rootBlock).toMatch(/--card:\s*#ffffff\s*;/)
    expect(rootBlock).toMatch(/--line:\s*#dce4f0\s*;/)

    expect(darkBlock).toMatch(/--bg:\s*#0b1220\s*;/)
    expect(darkBlock).toMatch(/--card:\s*#162238\s*;/)

    expect(scanUnsupportedCssSyntax(tokensContent, 'src/styles/tokens.scss')).toEqual([])
  })

  it('浅/深双主题成对声明 6 项 --glass-* 令牌，并对齐 --topbar-backdrop', () => {
    expect(rootBlock).toMatch(/--glass-shell-bg:\s*rgba\(255,\s*255,\s*255,\s*0\.78\)\s*;/)
    expect(rootBlock).toMatch(/--glass-shell-border:\s*rgba\(220,\s*228,\s*240,\s*0\.85\)\s*;/)
    expect(rootBlock).toMatch(/--glass-float-bg:\s*rgba\(255,\s*255,\s*255,\s*0\.86\)\s*;/)
    expect(rootBlock).toMatch(/--glass-float-border:\s*rgba\(210,\s*222,\s*238,\s*0\.9\)\s*;/)
    expect(rootBlock).toMatch(/--glass-blur-shell:\s*blur\(16px\)\s+saturate\(160%\)\s*;/)
    expect(rootBlock).toMatch(/--glass-blur-float:\s*blur\(20px\)\s+saturate\(180%\)\s*;/)
    expect(rootBlock).toMatch(/--topbar-backdrop:\s*var\(--glass-shell-bg\)\s*;/)

    expect(darkBlock).toMatch(/--glass-shell-bg:\s*rgba\(17,\s*26,\s*46,\s*0\.82\)\s*;/)
    expect(darkBlock).toMatch(/--glass-shell-border:\s*rgba\(51,\s*68,\s*99,\s*0\.72\)\s*;/)
    expect(darkBlock).toMatch(/--glass-float-bg:\s*rgba\(28,\s*42,\s*68,\s*0\.88\)\s*;/)
    expect(darkBlock).toMatch(/--glass-float-border:\s*rgba\(62,\s*84,\s*122,\s*0\.78\)\s*;/)
    expect(darkBlock).toMatch(/--glass-blur-shell:\s*blur\(16px\)\s+saturate\(160%\)\s*;/)
    expect(darkBlock).toMatch(/--glass-blur-float:\s*blur\(20px\)\s+saturate\(180%\)\s*;/)
    expect(darkBlock).toMatch(/--topbar-backdrop:\s*var\(--glass-shell-bg\)\s*;/)
  })
})

describe('T-0110 D29：禁用控件可读性、浮层毛玻璃回退与 DEF-P3-004 零违例死线', () => {
  const tokensContent = fs.readFileSync(TOKENS_FILE, 'utf-8')
  const indexContent = fs.readFileSync(INDEX_SCSS_FILE, 'utf-8')
  const elementThemeContent = fs.readFileSync(ELEMENT_THEME_FILE, 'utf-8')
  const definedTokens = parseDefinedTokens(tokensContent)

  it('element-theme.scss 提升禁用态已填值可读性至 var(--text-2)，占位符保持 var(--input-placeholder)', () => {
    const clean = stripComments(elementThemeContent)
    expect(clean).toMatch(
      /\.el-input\.is-disabled\s+\.el-input__inner,\s*\.el-textarea\.is-disabled\s+\.el-textarea__inner\s*\{[^}]*color:\s*var\(--text-2\);[^}]*-webkit-text-fill-color:\s*var\(--text-2\);/s
    )
    expect(clean).toMatch(
      /&::placeholder\s*\{[^}]*color:\s*var\(--input-placeholder\);[^}]*-webkit-text-fill-color:\s*var\(--input-placeholder\);/s
    )
    expect(clean).toMatch(
      /\.el-select\s+\.el-select__wrapper\.is-disabled\s+\.el-select__selected-item:not\(\.is-transparent\)\s*\{\s*color:\s*var\(--text-2\);/s
    )
  })

  it('element-theme.scss 为浮动弹层提供实色回退与 @supports 毛玻璃增强，零裸色与未定义变量', () => {
    const clean = stripComments(elementThemeContent)
    // 实色回退
    expect(clean).toMatch(
      /\.el-popper\.is-light,[\s\S]*?\.el-dropdown__popper[\s\S]*?\.el-picker__popper[\s\S]*?\{\s*background:\s*var\(--bg-overlay\);\s*border-color:\s*var\(--line\);\s*\}/
    )
    // @supports 毛玻璃增强
    const supportsBlock = extractBraceBlockAfter(
      elementThemeContent,
      '@supports (backdrop-filter: blur(1px))'
    )
    expect(supportsBlock).toContain('.el-popper.is-light')
    expect(supportsBlock).toContain('.el-dropdown__popper')
    expect(supportsBlock).toContain('.el-picker__popper')
    expect(supportsBlock).toContain('background: var(--glass-float-bg);')
    expect(supportsBlock).toContain('border-color: var(--glass-float-border);')
    expect(supportsBlock).toContain('backdrop-filter: var(--glass-blur-float);')
    expect(supportsBlock).toContain('-webkit-backdrop-filter: var(--glass-blur-float);')

    expect(scanContent(elementThemeContent, 'src/styles/element-theme.scss')).toEqual([])
    expect(
      scanUndefinedCssVars(elementThemeContent, 'src/styles/element-theme.scss', definedTokens)
    ).toEqual([])
  })

  it('DEF-P3-004 死线：全局/壳层祖先及路由切场容器零 backdrop-filter / filter / transform / will-change', () => {
    const forbiddenAncestors = [
      /(?:^|\n|\})\s*html(?:\[[^\]]*\])?\s*\{([^}]*)\}/g,
      /(?:^|\n|\})\s*body\s*\{([^}]*)\}/g,
      /(?:^|\n|\})\s*#app\s*\{([^}]*)\}/g,
      /\.app-layout\s*\{([^}]*)\}/g,
      /\.workspace\s*\{([^}]*)\}/g,
      /\.content-area\s*\{([^}]*)\}/g,
      /\.content\s*\{([^}]*)\}/g,
      /\.route-stage\s*\{([^}]*)\}/g,
      /\.oa-page-[a-z-]+\s*\{([^}]*)\}/g
    ]
    const forbiddenProp =
      /\b(?:backdrop-filter|-webkit-backdrop-filter|filter|transform|will-change)\s*:/

    for (const [label, content] of [
      ['src/styles/index.scss', stripComments(indexContent)],
      ['src/styles/element-theme.scss', stripComments(elementThemeContent)]
    ] as const) {
      for (const regex of forbiddenAncestors) {
        regex.lastIndex = 0
        let match: RegExpExecArray | null
        while ((match = regex.exec(content)) !== null) {
          expect(match[1], `${label} 命中 DEF-P3-004 禁用属性：${match[0]}`).not.toMatch(
            forbiddenProp
          )
        }
      }
    }
  })
})
