import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, it, expect } from 'vitest'
import {
  scanContent,
  parseDefinedTokens,
  collectLocalDefinedVars,
  scanUndefinedCssVars,
  scanProjectCssVars,
  ALLOWED_RELATIVE_PATH,
  type ColorViolation
} from '../../scripts/check-hardcoded-colors.mjs'

/**
 * T-0054 门禁单测：`pnpm check:colors` 未定义 CSS 变量引用检测
 *
 * 背景（任务卡 §2.1）：全仓曾有 11 个文件 44 处引用了 src/styles/tokens.scss
 * 未定义的自定义属性（--font-size-body / --text-regular / --oa-* / --font-size-large），
 * 浏览器按「无 fallback 的未定义变量」处理导致卡片无背景色、边框透明失效等缺陷。
 * 本门禁把该类令牌名拼写错误纳入 D18 机器检查，零豁免白名单。
 *
 * 合法放行条件（满足任一）：
 * ① 以 --el- 开头（Element Plus 官方变量）；
 * ② 在 src/styles/tokens.scss 中已定义；
 * ③ 在当前文件自身局部定义（样式块 --xxx: 声明，或 Vue 模板动态内联样式键
 *    :style="{ '--palette-fill': ... }"）。
 */

/** 取自 src/styles/tokens.scss 真实值的令牌定义样例（含 --el-* 之外的合法锚点） */
const DEFINED_TOKENS = new Set([
  '--blue',
  '--text',
  '--muted',
  '--line',
  '--card',
  '--table-hover-bg',
  '--tree-selected-bg',
  '--flow-node-wait',
  '--font-size-small',
  '--form-instructions-title',
  '--z-watermark',
  '--chart-color-1',
  '--chart-color-2',
  '--chart-color-3',
  '--chart-color-4',
  '--chart-color-5',
  '--chart-color-6',
  '--chart-color-7',
  '--chart-color-8'
])

describe('T-0054 未定义 CSS 变量门禁：合法放行（正向）', () => {
  it('正例 1：tokens.scss 已定义令牌与 Element Plus 官方 --el-* 变量放行', () => {
    const snippet = [
      '<style scoped lang="scss">',
      '.safe-panel {',
      '  color: var(--text);',
      '  background: var(--card);',
      '  border-color: var(--el-border-color-light);',
      '  fill: var(--el-text-color-primary);',
      '  font-size: var(--font-size-small);',
      '}',
      '</style>'
    ].join('\n')

    const violations: ColorViolation[] = scanUndefinedCssVars(
      snippet,
      'src/modules/safe/SafePanel.vue',
      DEFINED_TOKENS
    )
    expect(violations).toEqual([])
  })

  it('正例 2：同文件样式块局部声明 --xxx: 放行（作用域样式自定义属性）', () => {
    const snippet = [
      '<style scoped lang="scss">',
      '.local-box {',
      '  --local-tint: var(--blue);',
      '  color: var(--local-tint);',
      '  border: 1px solid var(--local-tint);',
      '}',
      '</style>'
    ].join('\n')

    const violations = scanUndefinedCssVars(
      snippet,
      'src/modules/safe/LocalBox.vue',
      DEFINED_TOKENS
    )
    expect(violations).toEqual([])
  })

  it('正例 3：Vue 模板动态内联样式键 :style="{ \'--palette-fill\': ... }" 放行（WfDiagramDesigner/WfDrawHelpDialog 真实形态）', () => {
    const snippet = [
      '<template>',
      '  <button class="palette-item" :style="{ \'--palette-fill\': fill }" />',
      '  <span class="help-badge" :style="{ \'--badge-fill\': token }" />',
      '</template>',
      '<style scoped lang="scss">',
      '.palette-item { background: var(--palette-fill, var(--flow-node-wait)); }',
      '.help-badge { background: var(--badge-fill, var(--flow-node-wait)); }',
      '</style>'
    ].join('\n')

    const violations = scanUndefinedCssVars(
      snippet,
      'src/modules/flow/engine-manage/components/WfDiagramDesigner.vue',
      DEFINED_TOKENS
    )
    expect(violations).toEqual([])
  })

  it('正例 4：动态插值 var(--chart-color-${i}) 静态前缀命中已定义令牌放行（useSubordinateResult.ts:96 真实形态）', () => {
    const snippet = [
      '/** 年度图例文字色：令牌 CSS 变量循环 */',
      'function legendColor(index: number): string {',
      '  return `var(--chart-color-${(index % 8) + 1})`',
      '}'
    ].join('\n')

    const violations = scanUndefinedCssVars(
      snippet,
      'src/modules/performance-v1/composables/useSubordinateResult.ts',
      DEFINED_TOKENS
    )
    expect(violations).toEqual([])
  })

  it('正例 5：字符串内带 fallback 的已定义引用放行（watermark/index.ts:105 真实形态）', () => {
    const snippet = "div.style.zIndex = 'var(--z-watermark, 9000)'"

    const violations = scanUndefinedCssVars(snippet, 'src/core/watermark/index.ts', DEFINED_TOKENS)
    expect(violations).toEqual([])
  })

  it('正例 6：整体插值 var(${tokenName}) 不含 -- 前缀，无法静态判定不误报（convert.ts:387 真实形态）', () => {
    const snippet = [
      'function resolveModNodeFill(stepType: string): string {',
      "  const tokenName = stepType === ActType.START ? '--flow-mod-start' : '--flow-mod-end'",
      '  return `var(${tokenName})`',
      '}'
    ].join('\n')

    const violations = scanUndefinedCssVars(snippet, 'src/flow/diagram/convert.ts', DEFINED_TOKENS)
    expect(violations).toEqual([])
  })
})

describe('T-0054 未定义 CSS 变量门禁：违规检出（负向）', () => {
  it('负例 1：未定义 var(--non-existent) 报错，且 file/line/match/content 字段完整', () => {
    const snippet = [
      '<style scoped lang="scss">',
      '.bad-card {',
      '  color: var(--oa-text-primary);',
      '  background: var(--oa-bg-card);',
      '}',
      '</style>'
    ].join('\n')

    const violations = scanUndefinedCssVars(
      snippet,
      'src/modules/personal/views/BadCard.vue',
      DEFINED_TOKENS
    )
    expect(violations).toHaveLength(2)
    expect(violations[0]).toEqual({
      file: 'src/modules/personal/views/BadCard.vue',
      line: 3,
      match: '--oa-text-primary',
      content: 'color: var(--oa-text-primary);'
    })
    expect(violations[1].match).toBe('--oa-bg-card')
  })

  it('负例 2：嵌套 fallback var(--bad1, var(--bad2)) 双重检出（CurrUserView.vue:300 真实形态）', () => {
    const snippet = '.nav-item.active { background: var(--oa-bg-active, var(--oa-bg-hover)); }'

    const violations = scanUndefinedCssVars(
      snippet,
      'src/modules/personal/views/CurrUserView.vue',
      DEFINED_TOKENS
    )
    expect(violations).toHaveLength(2)
    expect(violations.map((v) => v.match)).toEqual(['--oa-bg-active', '--oa-bg-hover'])
    expect(violations.every((v) => v.line === 1)).toBe(true)
  })

  it('负例 3：混合 fallback var(--card, var(--oa-bg-card)) 仅检出未定义的那一条', () => {
    const snippet = '.a { background: var(--card, var(--oa-bg-card)); }'

    const violations = scanUndefinedCssVars(snippet, 'src/modules/mixed.vue', DEFINED_TOKENS)
    expect(violations).toHaveLength(1)
    expect(violations[0].match).toBe('--oa-bg-card')
  })

  it('负例 4：动态插值静态前缀不命中任何令牌同样报错（var(--oa-${x})）', () => {
    const snippet = 'return `var(--oa-${suffix})`'

    const violations = scanUndefinedCssVars(snippet, 'src/modules/bad-dynamic.ts', DEFINED_TOKENS)
    expect(violations).toHaveLength(1)
    expect(violations[0].match).toBe('--oa-${...}')
    expect(violations[0].line).toBe(1)
  })

  it('负例 5：行 / 块 / HTML / 跨行块注释内的 var(--fake) 一律忽略', () => {
    const snippet = [
      '// color: var(--fake-line-comment);',
      '/* background: var(--fake-block-comment); */',
      '<!-- <div style="color: var(--fake-html-comment)"></div> -->',
      '/*',
      '   color: var(--fake-multiline-comment);',
      '*/',
      '.real { color: var(--blue); }'
    ].join('\n')

    const violations = scanUndefinedCssVars(snippet, 'src/modules/commented.vue', DEFINED_TOKENS)
    expect(violations).toEqual([])
  })

  it('负例 6：职责分离——scanContent 只报硬编码色值，scanUndefinedCssVars 只报未定义变量', () => {
    expect(scanContent('.a { color: var(--totally-undefined); }', 'src/modules/x.vue')).toEqual([])
    expect(
      scanUndefinedCssVars(
        '.a { color: #176be5; border: 1px solid rgba(0, 0, 0, 0.5); }',
        'src/modules/x.vue',
        DEFINED_TOKENS
      )
    ).toEqual([])
  })
})

describe('T-0054 未定义 CSS 变量门禁：定义解析与工程级扫描', () => {
  it('parseDefinedTokens：提取 :root 与媒体查询块内声明，注释内声明不计', () => {
    const tokens = parseDefinedTokens(
      [
        ':root {',
        '  --blue: #176be5;',
        '  /* --commented-token: #ffffff; */',
        '  --font-size-small: 14px;',
        '}',
        '@media (max-width: 540px) {',
        '  :root { --font-size-base: 16px; }',
        '}'
      ].join('\n')
    )

    expect(tokens.has('--blue')).toBe(true)
    expect(tokens.has('--font-size-small')).toBe(true)
    expect(tokens.has('--font-size-base')).toBe(true)
    expect(tokens.has('--commented-token')).toBe(false)
  })

  it('collectLocalDefinedVars：样式块声明计入，同行三元引号不误计为局部定义', () => {
    const local = collectLocalDefinedVars(
      [
        '<style scoped lang="scss">',
        '.a {',
        '  --tint: var(--blue);',
        '  color: var(--tint);',
        '}',
        '</style>',
        '<script setup lang="ts">',
        "const pick = (x: string) => (x === 'a' ? '--flow-mod-start' : '--flow-mod-end')",
        '</script>'
      ].join('\n')
    )

    expect(local.has('--tint')).toBe(true)
    expect(local.has('--flow-mod-start')).toBe(false)
    expect(local.has('--flow-mod-end')).toBe(false)
  })

  it('scanProjectCssVars：临时工程精准检出（干净文件 0 误报、tokens.scss 计入扫描数但自身豁免）', () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oa-css-var-gate-'))
    try {
      const tokensFile = path.join(tempDir, 'src', 'styles', 'tokens.scss')
      const badFile = path.join(tempDir, 'src', 'modules', 'bad', 'BadView.vue')
      const cleanFile = path.join(tempDir, 'src', 'modules', 'good', 'CleanView.vue')

      fs.mkdirSync(path.dirname(tokensFile), { recursive: true })
      fs.mkdirSync(path.dirname(badFile), { recursive: true })
      fs.mkdirSync(path.dirname(cleanFile), { recursive: true })

      fs.writeFileSync(
        tokensFile,
        [':root {', '  --blue: #176be5;', '  --text: #233246;', '}'].join('\n'),
        'utf-8'
      )
      fs.writeFileSync(
        badFile,
        [
          '<style>',
          '.a {',
          '  color: var(--oa-text-primary);',
          '  background: var(--blue, var(--oa-bg-card));',
          '}',
          '</style>'
        ].join('\n'),
        'utf-8'
      )
      fs.writeFileSync(
        cleanFile,
        [
          '<style>',
          '.a {',
          '  color: var(--text);',
          '  border-color: var(--el-border-color-light);',
          '}',
          '</style>'
        ].join('\n'),
        'utf-8'
      )

      const result = scanProjectCssVars(path.join(tempDir, 'src'), tempDir)

      expect(result.scannedCount).toBe(3)
      expect(result.violations).toHaveLength(2)
      expect(result.violations.map((v) => v.match)).toEqual(['--oa-text-primary', '--oa-bg-card'])
      expect(
        result.violations.every((v) =>
          v.file.replace(/\\/g, '/').includes('modules/bad/BadView.vue')
        )
      ).toBe(true)
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true })
    }
  })

  it('scanProjectCssVars：令牌定义文件缺失时快速抛错，避免空定义集误报全仓', () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oa-css-var-gate-empty-'))
    try {
      expect(() => scanProjectCssVars(path.join(tempDir, 'src'), tempDir)).toThrow(
        /未找到设计令牌定义文件/
      )
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true })
    }
  })

  it('全仓回归锚点：真实 src/ 扫描 0 处未定义 CSS 变量引用（T-0054 修复后常驻断言）', () => {
    // vitest 以工程根为 cwd（与 gates.spec.ts 中 ESLint 实例的配置发现同源）
    const repoRoot = process.cwd()
    const { violations, scannedCount } = scanProjectCssVars(path.join(repoRoot, 'src'), repoRoot)

    expect(violations).toEqual([])
    expect(scannedCount).toBeGreaterThan(1000)
    expect(ALLOWED_RELATIVE_PATH).toBe('src/styles/tokens.scss')
  })
})
