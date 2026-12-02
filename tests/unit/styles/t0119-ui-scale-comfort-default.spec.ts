/**
 * T-0119 专项契约与交互单测：全站四档无损字号与界面比例自适应体系
 * 覆盖：
 * 1. tokens.scss :root 与四档 html[data-scale="compact|standard|comfortable|large"] 13 项排印/尺寸令牌精确数值、
 *    单调递增关系、<=540px H5 窄屏上限收束与零 zoom / transform: scale() 污染；
 * 2. element-theme.scss 9 项字体与控件尺寸全链路映射与内联硬编码像素覆写、核心局部 11px/11.5px 清理；
 * 3. print.scss A4 打印免疫四档缩放并锁定 --glance-label-width: 96px；
 * 4. 四处 UI 入口真实渲染与点击/搜索交互闭环（顶栏调色盘保留弹层、登录页下拉、个人中心四档卡、Ctrl+K 命令面板）。
 */

import fs from 'node:fs'
import path from 'node:path'
import { defineComponent, h, reactive } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import { swStorage } from '@/core/storage'
import TopbarThemePicker from '@/layouts/components/TopbarThemePicker.vue'
import { useCommandPalette } from '@/layouts/composables/useCommandPalette'
import LoginAppearanceMenu from '@/modules/auth/components/LoginAppearanceMenu.vue'
import CurrUserQuickPrefs from '@/modules/personal/components/CurrUserQuickPrefs.vue'
import {
  COMFORTABLE_UI_SCALE,
  COMPACT_UI_SCALE,
  DEFAULT_UI_SCALE,
  LARGE_UI_SCALE,
  STANDARD_UI_SCALE,
  UI_SCALE_PRESETS,
  UI_SCALE_STORAGE_KEY,
  useSettingStore,
  type UiScalePresetId
} from '@/stores/setting'
import {
  parseDefinedTokens,
  scanContent,
  scanUndefinedCssVars,
  scanUnsupportedCssSyntax
} from '../../../scripts/check-hardcoded-colors.mjs'

const mockPush = vi.fn(async () => undefined)
const mockRoute = reactive<{
  path: string
  query: Record<string, string>
  meta: Record<string, string>
}>({
  path: '/index/mfindex',
  query: {},
  meta: { title: '工作台' }
})

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: mockPush, replace: vi.fn() }),
  useRoute: () => mockRoute
}))

const ROOT_DIR = path.resolve(__dirname, '../../..')

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf-8')
}

function stripCssComments(content: string): string {
  return content.replace(/\/\*[\s\S]*?\*\//g, '')
}

function extractCssBlock(content: string, selectorRegex: RegExp): string {
  const match = stripCssComments(content).match(selectorRegex)
  return match ? match[1] : ''
}

function extractBraceBlockAfter(content: string, marker: string): string {
  const clean = stripCssComments(content)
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

const EXPECTED_SCALE_TOKENS: Record<UiScalePresetId, Record<string, string>> = {
  compact: {
    '--font-size-mini': '11.5px',
    '--font-size-caption': '12.5px',
    '--font-size-small': '13px',
    '--font-size-base': '14px',
    '--font-size-medium': '15px',
    '--font-size-section': '15.5px',
    '--font-size-display': '24px',
    '--ui-comp-size': '30px',
    '--ui-comp-size-small': '24px',
    '--ui-comp-size-large': '38px',
    '--sidebar-width': '228px',
    '--nav-item-min-height': '38px',
    '--glance-label-width': '94px'
  },
  standard: {
    '--font-size-mini': '12px',
    '--font-size-caption': '13px',
    '--font-size-small': '14px',
    '--font-size-base': '15px',
    '--font-size-medium': '16px',
    '--font-size-section': '16.5px',
    '--font-size-display': '26px',
    '--ui-comp-size': '32px',
    '--ui-comp-size-small': '24px',
    '--ui-comp-size-large': '40px',
    '--sidebar-width': '236px',
    '--nav-item-min-height': '40px',
    '--glance-label-width': '100px'
  },
  comfortable: {
    '--font-size-mini': '13.5px',
    '--font-size-caption': '14.5px',
    '--font-size-small': '15.5px',
    '--font-size-base': '16.5px',
    '--font-size-medium': '17.5px',
    '--font-size-section': '18px',
    '--font-size-display': '28px',
    '--ui-comp-size': '36px',
    '--ui-comp-size-small': '28px',
    '--ui-comp-size-large': '42px',
    '--sidebar-width': '248px',
    '--nav-item-min-height': '42px',
    '--glance-label-width': '112px'
  },
  large: {
    '--font-size-mini': '14.5px',
    '--font-size-caption': '15.5px',
    '--font-size-small': '17px',
    '--font-size-base': '18px',
    '--font-size-medium': '19px',
    '--font-size-section': '20px',
    '--font-size-display': '30px',
    '--ui-comp-size': '40px',
    '--ui-comp-size-small': '30px',
    '--ui-comp-size-large': '46px',
    '--sidebar-width': '264px',
    '--nav-item-min-height': '44px',
    '--glance-label-width': '126px'
  }
}

describe('T-0119：全站四档无损字号与界面比例令牌、Element Plus 桥接与打印/H5 保护', () => {
  const tokensScss = readRepoFile('src/styles/tokens.scss')
  const elementThemeScss = readRepoFile('src/styles/element-theme.scss')
  const printScss = readRepoFile('src/styles/print.scss')
  const definedTokens = parseDefinedTokens(tokensScss)

  it(':root 默认值对齐 comfortable（110% 舒适），且四档 html[data-scale] 全部 13 项令牌精确落地', () => {
    const rootBlock = extractCssBlock(tokensScss, /:root\s*\{([\s\S]*?)\}/)
    for (const [token, expectedValue] of Object.entries(EXPECTED_SCALE_TOKENS.comfortable)) {
      expect(rootBlock, `:root 缺少或偏离默认 comfortable 令牌 ${token}`).toMatch(
        new RegExp(`${token}:\\s*${expectedValue.replace('.', '\\.')}\\s*;`)
      )
    }

    for (const scaleId of [
      COMPACT_UI_SCALE,
      STANDARD_UI_SCALE,
      COMFORTABLE_UI_SCALE,
      LARGE_UI_SCALE
    ]) {
      const block = extractCssBlock(
        tokensScss,
        new RegExp(`html\\[data-scale=['"]${scaleId}['"]\\]\\s*\\{([\\s\\S]*?)\\}`)
      )
      expect(block, `缺少 html[data-scale='${scaleId}'] 块`).not.toBe('')
      for (const [token, expectedValue] of Object.entries(EXPECTED_SCALE_TOKENS[scaleId])) {
        expect(block, `html[data-scale='${scaleId}'] 缺少或偏离 ${token}`).toMatch(
          new RegExp(`${token}:\\s*${expectedValue.replace('.', '\\.')}\\s*;`)
        )
      }
    }

    // 窄屏 <=540px 安全收束大字档上限，保障 375px 零横向越界
    const narrowMedia = extractBraceBlockAfter(tokensScss, '@media (max-width: 540px)')
    expect(narrowMedia).toContain("html[data-scale='comfortable']")
    expect(narrowMedia).toContain("html[data-scale='large']")
    expect(narrowMedia).toContain('--font-size-base: 16px;')
    expect(narrowMedia).toContain('--sidebar-width: 240px;')
    expect(narrowMedia).toContain('--glance-label-width: 96px;')
    expect(scanUnsupportedCssSyntax(tokensScss, 'src/styles/tokens.scss')).toEqual([])
  })

  it('严禁使用 CSS zoom 或在 html[data-scale] 上叠加 transform: scale()，且全部变更样式零色值/未定义变量违规', () => {
    const inspectedFiles = [
      'src/styles/tokens.scss',
      'src/styles/element-theme.scss',
      'src/styles/print.scss',
      'src/flow/components/flow-shell-glance.scss',
      'src/layouts/components/topbar-theme-picker.scss',
      'src/layouts/components/TopbarThemePicker.vue',
      'src/modules/auth/components/LoginAppearanceMenu.vue',
      'src/modules/auth/views/login-theme-popper.scss',
      'src/modules/personal/components/CurrUserQuickPrefs.vue',
      'src/modules/personal/components/curr-user-quick-prefs.scss'
    ]

    for (const relPath of inspectedFiles) {
      const content = readRepoFile(relPath)
      const clean = stripCssComments(content)
      expect(clean, `${relPath} 禁止使用 CSS zoom`).not.toMatch(/\bzoom\s*:/i)
      expect(clean, `${relPath} 禁止对 html[data-scale] 使用 transform`).not.toMatch(
        /html\[data-scale[^\]]*\]\s*\{[^}]*transform\s*:/i
      )
      if (relPath !== 'src/styles/tokens.scss') {
        expect(scanContent(content, relPath), `${relPath} 存在硬编码色值`).toEqual([])
        expect(
          scanUndefinedCssVars(content, relPath, definedTokens),
          `${relPath} 存在未定义 CSS 变量`
        ).toEqual([])
      }
    }
  })

  it('element-theme.scss 完整桥接 Element Plus 字体与控件尺寸令牌并同步覆写写死像素控件', () => {
    const requiredMappings = [
      '--el-font-size-extra-small: var(--font-size-mini)',
      '--el-font-size-small: var(--font-size-caption)',
      '--el-font-size-base: var(--font-size-small)',
      '--el-font-size-medium: var(--font-size-base)',
      '--el-font-size-large: var(--font-size-medium)',
      '--el-font-size-extra-large: var(--font-size-section)',
      '--el-component-size: var(--ui-comp-size)',
      '--el-component-size-small: var(--ui-comp-size-small)',
      '--el-component-size-large: var(--ui-comp-size-large)'
    ]
    for (const mapping of requiredMappings) {
      expect(elementThemeScss, `element-theme.scss 缺少映射 ${mapping}`).toContain(mapping)
    }
    expect(elementThemeScss).toContain('min-height: var(--el-component-size)')
    expect(elementThemeScss).toContain('--el-button-size: var(--el-component-size-small)')
    expect(elementThemeScss).toContain('--el-button-size: var(--el-component-size-large)')
  })

  it('print.scss 在 @media print 中锁定全部四档打印字号与 --glance-label-width: 96px，免疫 120% 放大', () => {
    const printMedia = extractBraceBlockAfter(printScss, '@media print')
    for (const selector of [
      'html[data-scale]:root',
      "html[data-scale='compact']:root",
      "html[data-scale='standard']:root",
      "html[data-scale='comfortable']:root",
      "html[data-scale='large']:root"
    ]) {
      expect(printMedia, `print.scss 缺少打印比例免疫选择器 ${selector}`).toContain(selector)
    }
    expect(printMedia).toContain('--glance-label-width: 96px;')
    expect(printMedia).toContain('--font-size-base: 12.5px;')
    expect(printMedia).toContain('--el-component-size: 26px;')
  })

  it('核心局部联动：速览态标签宽/最小行高改用令牌，流程日志与首页三卡清零写死 11px/11.5px', () => {
    const glanceScss = readRepoFile('src/flow/components/flow-shell-glance.scss')
    expect(glanceScss).toContain('var(--glance-label-width, 112px)')
    expect(glanceScss).toContain('min-height: var(--ui-comp-size, 36px)')

    for (const relPath of [
      'src/flow/components/FlowRailLogCard.vue',
      'src/flow/components/flow-log-panel.scss',
      'src/modules/home/components/home-flow-center-card.scss',
      'src/modules/home/components/HomeContactCard.vue',
      'src/modules/home/components/HomeScheduleCard.vue'
    ]) {
      const clean = stripCssComments(readRepoFile(relPath))
      expect(clean, `${relPath} 仍残留写死的 font-size: 11px / 11.5px`).not.toMatch(
        /font-size:\s*11(?:\.5)?px\s*;/
      )
    }
  })
})

describe('T-0119：四处 UI 入口渲染与点击切换闭环', () => {
  beforeEach(() => {
    swStorage.clearOwnPrefix()
    delete document.documentElement.dataset.theme
    delete document.documentElement.dataset.scale
    document.body.innerHTML = ''
    setActivePinia(createPinia())
  })

  afterEach(() => {
    swStorage.clearOwnPrefix()
    delete document.documentElement.dataset.theme
    delete document.documentElement.dataset.scale
    document.body.innerHTML = ''
  })

  it('入口① 顶栏 TopbarThemePicker：弹层顶部渲染四档胶囊与 Aa 标识，点击实时切换且保留弹层不闪退', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const settingStore = useSettingStore()

    const wrapper = mount(TopbarThemePicker, {
      attachTo: document.body,
      global: { plugins: [pinia, ElementPlus] }
    })
    await flushPromises()

    const toggleBtn = wrapper.find('.theme-toggle-btn')
    expect(toggleBtn.attributes('data-ui-scale')).toBe(DEFAULT_UI_SCALE)
    await toggleBtn.trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 25))
    await flushPromises()

    const popperEl = document.body.querySelector<HTMLElement>('.theme-picker-popper')
    expect(popperEl).not.toBeNull()
    expect(popperEl?.getAttribute('aria-hidden')).toBe('false')

    const scaleSection = document.body.querySelector('.scale-picker-section')
    expect(scaleSection).not.toBeNull()
    expect(scaleSection?.textContent).toContain('Aa')
    expect(scaleSection?.textContent).toContain('界面字号比例')

    const btns = Array.from(document.body.querySelectorAll<HTMLButtonElement>('.scale-seg-btn'))
    expect(btns.map((b) => b.textContent?.trim())).toEqual([
      '95%',
      '100%',
      '110% 舒适',
      '120% 特大'
    ])

    // 点击 120% 特大：立即生效且弹层仍保持打开不闪退
    document.body
      .querySelector<HTMLButtonElement>(`.scale-seg-btn[data-scale-id="${LARGE_UI_SCALE}"]`)
      ?.click()
    await new Promise((resolve) => setTimeout(resolve, 25))
    await flushPromises()
    expect(settingStore.uiScale).toBe(LARGE_UI_SCALE)
    expect(document.documentElement.dataset.scale).toBe(LARGE_UI_SCALE)
    expect(swStorage.get<string>(UI_SCALE_STORAGE_KEY)).toBe(LARGE_UI_SCALE)
    expect(popperEl?.getAttribute('aria-hidden')).toBe('false')

    // 继续连点 95% 紧凑，仍保持弹层展开便于对比手感
    document.body
      .querySelector<HTMLButtonElement>(`.scale-seg-btn[data-scale-id="${COMPACT_UI_SCALE}"]`)
      ?.click()
    await new Promise((resolve) => setTimeout(resolve, 25))
    await flushPromises()
    expect(settingStore.uiScale).toBe(COMPACT_UI_SCALE)
    expect(document.documentElement.dataset.scale).toBe(COMPACT_UI_SCALE)
    expect(popperEl?.getAttribute('aria-hidden')).toBe('false')

    wrapper.unmount()
  })

  it('入口② 登录页 LoginAppearanceMenu：顶部渲染四档字号快捷行，点击秒切并同步徽章与 html[data-scale]', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const settingStore = useSettingStore()

    const wrapper = mount(LoginAppearanceMenu, {
      global: {
        plugins: [pinia],
        stubs: {
          'el-dropdown': {
            template: '<div><slot /><slot name="dropdown" /></div>'
          },
          'el-dropdown-menu': { template: '<div class="menu-stub"><slot /></div>' },
          'el-dropdown-item': { template: '<button type="button"><slot /></button>' }
        }
      }
    })
    await flushPromises()

    expect(wrapper.find('.login-scale-badge').text()).toBe('110%')
    const scaleBtns = wrapper.findAll('.login-scale-btn')
    expect(scaleBtns).toHaveLength(UI_SCALE_PRESETS.length)

    await wrapper.find(`.login-scale-btn[data-scale-id="${LARGE_UI_SCALE}"]`).trigger('click')
    expect(settingStore.uiScale).toBe(LARGE_UI_SCALE)
    expect(document.documentElement.dataset.scale).toBe(LARGE_UI_SCALE)
    expect(wrapper.find('.login-scale-badge').text()).toBe('120%')

    await wrapper.find(`.login-scale-btn[data-scale-id="${STANDARD_UI_SCALE}"]`).trigger('click')
    expect(settingStore.uiScale).toBe(STANDARD_UI_SCALE)
    expect(document.documentElement.dataset.scale).toBe(STANDARD_UI_SCALE)
    expect(wrapper.find('.login-scale-badge').text()).toBe('100%')

    wrapper.unmount()
  })

  it('入口③ 个人中心 CurrUserQuickPrefs：在主题色卡上方展示四档选择卡，点击实时更新状态与选中态', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const settingStore = useSettingStore()

    const wrapper = mount(CurrUserQuickPrefs, {
      global: { plugins: [pinia, ElementPlus] }
    })
    await flushPromises()

    const html = wrapper.html()
    expect(html.indexOf('pref-scale-switcher')).toBeGreaterThan(-1)
    expect(html.indexOf('pref-scale-switcher')).toBeLessThan(html.indexOf('pref-theme-switcher'))

    const cards = wrapper.findAll('.scale-option-card')
    expect(cards).toHaveLength(UI_SCALE_PRESETS.length)
    expect(
      wrapper.find(`.scale-option-card[data-scale-id="${COMFORTABLE_UI_SCALE}"]`).classes()
    ).toContain('is-active')

    await wrapper.find(`.scale-option-card[data-scale-id="${COMPACT_UI_SCALE}"]`).trigger('click')
    expect(settingStore.uiScale).toBe(COMPACT_UI_SCALE)
    expect(document.documentElement.dataset.scale).toBe(COMPACT_UI_SCALE)
    expect(
      wrapper.find(`.scale-option-card[data-scale-id="${COMPACT_UI_SCALE}"]`).classes()
    ).toContain('is-active')

    wrapper.unmount()
  })

  it('入口④ Ctrl+K 命令面板：自动注册 4 条字号比例命令，按关键词（字号/比例/放大/大字/110/120/紧凑）检索并一键生效', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const settingStore = useSettingStore()

    let palette!: ReturnType<typeof useCommandPalette>
    const Host = defineComponent({
      setup() {
        palette = useCommandPalette({
          onToggleTheme: vi.fn(),
          onOpenFeedback: vi.fn(),
          onStartTour: vi.fn()
        })
        return () => h('div')
      }
    })
    const wrapper = mount(Host, { global: { plugins: [pinia] } })
    await flushPromises()

    // 搜「字号」与「比例」均命中全部 4 条比例命令
    for (const groupKeyword of ['字号', '比例']) {
      palette.openPalette()
      palette.query.value = groupKeyword
      await flushPromises()
      const matched = palette.flatResults.value.filter((item) => item.actionId === 'set-ui-scale')
      expect(matched, `搜索 ${groupKeyword} 应命中全部 4 档比例命令`).toHaveLength(
        UI_SCALE_PRESETS.length
      )
    }

    // 搜「放大」命中舒适/特大档
    palette.openPalette()
    palette.query.value = '放大'
    await flushPromises()
    expect(
      palette.flatResults.value.some(
        (item) => item.actionId === 'set-ui-scale' && item.uiScaleId === LARGE_UI_SCALE
      )
    ).toBe(true)

    // 精准关键词逐一命中并执行生效
    const cases: Array<[string, UiScalePresetId]> = [
      ['紧凑', COMPACT_UI_SCALE],
      ['120', LARGE_UI_SCALE],
      ['110', COMFORTABLE_UI_SCALE],
      ['大字', LARGE_UI_SCALE],
      ['100', STANDARD_UI_SCALE]
    ]
    for (const [keyword, expectedScale] of cases) {
      palette.openPalette()
      palette.query.value = keyword
      await flushPromises()
      await palette.executeActive()
      expect(settingStore.uiScale, `关键词 ${keyword} 应切至 ${expectedScale}`).toBe(expectedScale)
      expect(document.documentElement.dataset.scale).toBe(expectedScale)
    }

    wrapper.unmount()
  })
})
