/**
 * T-0118 专项契约单测：
 * 1. 全站内置自托管 HarmonyOS Sans SC 按需分片 WebFont（Regular 400 / Medium 500 / Semibold 600 / Bold 700），
 *    排除低频 Thin/Light/Black，零外部 http(s):// 字体 URL，零全局 :lang(...) 劫持；
 * 2. tokens.scss 中 --font-family-base 与 --font-family-num 首位统一为 'HarmonyOS Sans SC'；
 * 3. 默认主题切换为「象牙清朗（ivory-blue）」：settingStore.DEFAULT_THEME、THEME_PRESETS 顺序、:root 对齐象牙清朗、
 *    独立保留 html[data-theme='xuanzhi-blue'] 原味宣纸块与暖浅色三套 --readonly-label: #474642 收深对比度；
 * 4. 华为《HarmonyOS Sans Fonts License Agreement》合规声明：public/fonts/HARMONYOS-SANS-LICENSE.txt 存在，
 *    个人中心 CurrUserQuickPrefs.vue 底部展示克制署名文案且通过色值与 CSS 变量门禁。
 */

import fs from 'node:fs'
import path from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import CurrUserQuickPrefs from '@/modules/personal/components/CurrUserQuickPrefs.vue'
import {
  DEFAULT_THEME,
  IVORY_BLUE_THEME,
  LIGHT_THEME_PRESETS,
  THEME_PRESETS,
  useSettingStore,
  XUANZHI_BLUE_THEME
} from '@/stores/setting'
import {
  parseDefinedTokens,
  scanContent,
  scanUndefinedCssVars
} from '../../../scripts/check-hardcoded-colors.mjs'

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() })
}))

const ROOT_DIR = path.resolve(__dirname, '../../..')
const HARMONY_FONT_SCSS = path.join(ROOT_DIR, 'src/styles/harmonyos-font.scss')
const INDEX_SCSS = path.join(ROOT_DIR, 'src/styles/index.scss')
const TOKENS_SCSS = path.join(ROOT_DIR, 'src/styles/tokens.scss')
const QUICK_PREFS_VUE = path.join(
  ROOT_DIR,
  'src/modules/personal/components/CurrUserQuickPrefs.vue'
)
const LICENSE_TXT = path.join(ROOT_DIR, 'public/fonts/HARMONYOS-SANS-LICENSE.txt')
const FONT_PKG_DIST_DIR = path.join(
  ROOT_DIR,
  'node_modules/harmonyos-sans-sc-webfont-splitted/dist'
)

function stripCssComments(content: string): string {
  return content.replace(/\/\*[\s\S]*?\*\//g, '')
}

function extractCssBlock(content: string, selectorRegex: RegExp): string {
  const match = stripCssComments(content).match(selectorRegex)
  return match ? match[1] : ''
}

describe('T-0118：内置 HarmonyOS Sans SC 分片字体、象牙清朗默认主题与合规声明契约', () => {
  const fontScss = fs.readFileSync(HARMONY_FONT_SCSS, 'utf-8')
  const indexScss = fs.readFileSync(INDEX_SCSS, 'utf-8')
  const tokensScss = fs.readFileSync(TOKENS_SCSS, 'utf-8')
  const quickPrefsVue = fs.readFileSync(QUICK_PREFS_VUE, 'utf-8')
  const definedTokens = parseDefinedTokens(tokensScss)

  beforeEach(() => {
    delete document.documentElement.dataset.theme
    setActivePinia(createPinia())
  })

  it('harmonyos-font.scss 按需引入 Regular/Medium/Semibold/Bold 四档真字重且零外部字体 URL', () => {
    expect(indexScss).toMatch(/@use\s+['"]\.\/harmonyos-font\.scss['"]\s*;/)
    expect(indexScss.indexOf('./harmonyos-font.scss')).toBeLessThan(
      indexScss.indexOf('./tokens.scss')
    )

    const cleanFontScss = stripCssComments(fontScss)
    expect(cleanFontScss).not.toMatch(/https?:\/\//i)
    expect(cleanFontScss).not.toContain('index.css')
    expect(cleanFontScss).not.toContain('Thin.css')
    expect(cleanFontScss).not.toContain('Light.css')
    expect(cleanFontScss).not.toContain('Black.css')

    const expectedWeights: Array<[string, string]> = [
      ['Regular.css', '400'],
      ['Medium.css', '500'],
      ['Semibold.css', '600'],
      ['Bold.css', '700']
    ]

    for (const [cssFile, expectedWeight] of expectedWeights) {
      expect(cleanFontScss).toContain(`harmonyos-sans-sc-webfont-splitted/dist/${cssFile}`)
      const fullPath = path.join(FONT_PKG_DIST_DIR, cssFile)
      expect(fs.existsSync(fullPath), `缺失字体分片 CSS：${cssFile}`).toBe(true)

      const rawCss = stripCssComments(fs.readFileSync(fullPath, 'utf-8'))
      // 零外部 URL、零全局 :lang(...) 劫持
      expect(rawCss).not.toMatch(/https?:\/\//i)
      expect(rawCss).not.toContain(':lang(')

      // 全部 @font-face 统一注册为 "HarmonyOS Sans SC"、对应精确字重与 font-display: swap
      const fontFaces = rawCss.match(/@font-face\s*\{[\s\S]*?\}/g) ?? []
      expect(fontFaces.length).toBeGreaterThanOrEqual(50)
      for (const block of fontFaces) {
        expect(block).toMatch(/font-family:\s*["']HarmonyOS Sans SC["']\s*;/)
        expect(block).toMatch(new RegExp(`font-weight:\\s*${expectedWeight}\\s*;`))
        expect(block).toMatch(/font-display:\s*swap\s*;/)
        expect(block).toMatch(/url\(["']\.\/[A-Za-z0-9_]+\.woff2["']\)\s*format\(["']woff2["']\)/)
        expect(block).toContain('unicode-range:')
      }
    }

    expect(scanContent(fontScss, 'src/styles/harmonyos-font.scss')).toEqual([])
    expect(scanUndefinedCssVars(fontScss, 'src/styles/harmonyos-font.scss', definedTokens)).toEqual(
      []
    )
  })

  it('tokens.scss 将 HarmonyOS Sans SC 设为 --font-family-base 与 --font-family-num 首位，对齐象牙清朗默认令牌并收深 --readonly-label', () => {
    const rootBlock = extractCssBlock(tokensScss, /:root\s*\{([\s\S]*?)\}/)
    const xuanzhiBlueBlock = extractCssBlock(
      tokensScss,
      /html\[data-theme=['"]xuanzhi-blue['"]\]\s*\{([\s\S]*?)\}/
    )
    const xuanzhiCopperBlock = extractCssBlock(
      tokensScss,
      /html\[data-theme=['"]xuanzhi-copper['"]\]\s*\{([\s\S]*?)\}/
    )

    const baseMatch = rootBlock.match(/--font-family-base:\s*([\s\S]*?);/)
    expect(baseMatch).not.toBeNull()
    expect(baseMatch![1].replace(/\s+/g, ' ').trim()).toBe(
      "'HarmonyOS Sans SC', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Noto Sans SC', system-ui, sans-serif"
    )

    const numMatch = rootBlock.match(/--font-family-num:\s*([\s\S]*?);/)
    expect(numMatch).not.toBeNull()
    expect(numMatch![1].replace(/\s+/g, ' ').trim()).toBe(
      "'HarmonyOS Sans SC', 'Segoe UI', sans-serif"
    )

    // :root 默认对齐象牙清朗（ivory-blue）
    expect(rootBlock).toMatch(/--bg:\s*#f5f3ec\s*;/)
    expect(rootBlock).toMatch(/--card:\s*#fcfbf6\s*;/)
    expect(rootBlock).toMatch(/--nav:\s*#f9f8f2\s*;/)
    expect(rootBlock).toMatch(/--line:\s*#e6e4dc\s*;/)
    expect(rootBlock).toMatch(/--readonly-label:\s*#474642\s*;/)

    // 独立保留 html[data-theme='xuanzhi-blue'] 原味宣纸块与暖铜原味宣纸底板
    for (const block of [xuanzhiBlueBlock, xuanzhiCopperBlock]) {
      expect(block).toMatch(/--bg:\s*#f2f0e5\s*;/)
      expect(block).toMatch(/--card:\s*#fffcf0\s*;/)
      expect(block).toMatch(/--nav:\s*#f7f5ea\s*;/)
      expect(block).toMatch(/--line:\s*#e6e4d9\s*;/)
      expect(block).toMatch(/--readonly-label:\s*#474642\s*;/)
    }
  })

  it('settingStore 默认主题为 ivory-blue（象牙清朗），浅色组首位象牙清朗、次位宣纸墨蓝', () => {
    expect(DEFAULT_THEME).toBe('ivory-blue')
    expect(IVORY_BLUE_THEME).toBe('ivory-blue')
    expect(XUANZHI_BLUE_THEME).toBe('xuanzhi-blue')
    expect(THEME_PRESETS).toHaveLength(7)
    expect(LIGHT_THEME_PRESETS[0].id).toBe(IVORY_BLUE_THEME)
    expect(LIGHT_THEME_PRESETS[0].label).toBe('象牙清朗')
    expect(LIGHT_THEME_PRESETS[1].id).toBe(XUANZHI_BLUE_THEME)
    expect(LIGHT_THEME_PRESETS[1].label).toBe('宣纸墨蓝')

    const store = useSettingStore()
    expect(store.theme).toBe('ivory-blue')
    expect(store.currentThemeMeta.label).toBe('象牙清朗')
    expect(document.documentElement.dataset.theme).toBe('ivory-blue')
  })

  it('合规落盘 public/fonts/HARMONYOS-SANS-LICENSE.txt 并在个人中心外观偏好卡片展示克制署名说明', () => {
    expect(fs.existsSync(LICENSE_TXT)).toBe(true)
    const licenseText = fs.readFileSync(LICENSE_TXT, 'utf-8')
    expect(licenseText).toContain('Huawei Device Co., Ltd.')
    expect(licenseText).toContain('HarmonyOS Sans SC')
    expect(licenseText).toContain('HarmonyOS Sans Fonts License Agreement')

    const wrapper = mount(CurrUserQuickPrefs, {
      global: { plugins: [ElementPlus] }
    })
    const notice = wrapper.find('.pref-font-license')
    expect(notice.exists()).toBe(true)
    expect(notice.text()).toBe(
      '界面排版采用 HarmonyOS Sans SC 字体（遵循华为 HarmonyOS Sans 字体许可协议）'
    )
    wrapper.unmount()

    expect(
      scanContent(quickPrefsVue, 'src/modules/personal/components/CurrUserQuickPrefs.vue')
    ).toEqual([])
    expect(
      scanUndefinedCssVars(
        quickPrefsVue,
        'src/modules/personal/components/CurrUserQuickPrefs.vue',
        definedTokens
      )
    ).toEqual([])
  })
})
