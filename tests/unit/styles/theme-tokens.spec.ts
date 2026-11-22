import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseDefinedTokens } from '../../../scripts/check-hardcoded-colors.mjs'

describe('W3-Theme-Prep 换皮令牌闭环与 Element Plus 18 项映射校验', () => {
  const repoRoot = process.cwd()
  const tokensContent = fs.readFileSync(path.join(repoRoot, 'src/styles/tokens.scss'), 'utf-8')
  const elementThemeContent = fs.readFileSync(
    path.join(repoRoot, 'src/styles/element-theme.scss'),
    'utf-8'
  )

  it('tokens.scss 声明全部换皮必需语义令牌，且复合渐变改为引用核心令牌而非写死 hex', () => {
    const defined = parseDefinedTokens(tokensContent)
    const requiredTokens = [
      '--bg-overlay',
      '--fill-blank',
      '--fill',
      '--fill-light',
      '--fill-lighter',
      '--fill-extra-light',
      '--fill-dark',
      '--fill-darker',
      '--mask-bg',
      '--mask-bg-extra-light',
      '--text-disabled',
      '--info',
      '--info-light-3',
      '--info-light-5',
      '--info-light-7',
      '--info-light-8',
      '--info-light-9',
      '--info-dark-2',
      '--dialog-backdrop'
    ]
    for (const token of requiredTokens) {
      expect(defined.has(token), `tokens.scss 缺少令牌 ${token}`).toBe(true)
    }

    // 复合渐变引用核心令牌（禁止写死 hex）
    expect(tokensContent).toMatch(/--primary-gradient:\s*linear-gradient\([^;]*var\(--blue\)/)
    expect(tokensContent).toMatch(/--hall-hd-bg:\s*linear-gradient\([^;]*var\(--card\)/)
    expect(tokensContent).toMatch(/--nav:\s*linear-gradient\([^;]*var\(--card\)/)
    expect(tokensContent).toMatch(/--nav-active-bg:\s*linear-gradient\([^;]*var\(--blue-pale\)/)
    // 末尾包含 html[data-theme="..."] 最小覆写契约注释模板
    expect(tokensContent).toContain('html[data-theme="dark"]')
  })

  it('element-theme.scss 完整补齐 18 项 Element Plus 表面/填充/遮罩/Info/禁用态映射', () => {
    const requiredMappings = [
      '--el-bg-color-overlay: var(--bg-overlay)',
      '--el-fill-color-blank: var(--fill-blank)',
      '--el-fill-color: var(--fill)',
      '--el-fill-color-light: var(--fill-light)',
      '--el-fill-color-lighter: var(--fill-lighter)',
      '--el-fill-color-extra-light: var(--fill-extra-light)',
      '--el-fill-color-dark: var(--fill-dark)',
      '--el-fill-color-darker: var(--fill-darker)',
      '--el-mask-color: var(--mask-bg)',
      '--el-overlay-color-lighter: var(--dialog-backdrop)',
      '--el-color-info: var(--info)',
      '--el-color-info-light-3: var(--info-light-3)',
      '--el-color-info-light-5: var(--info-light-5)',
      '--el-color-info-light-7: var(--info-light-7)',
      '--el-color-info-light-8: var(--info-light-8)',
      '--el-color-info-light-9: var(--info-light-9)',
      '--el-color-info-dark-2: var(--info-dark-2)',
      '--el-text-color-disabled: var(--text-disabled)'
    ]
    for (const mapping of requiredMappings) {
      expect(elementThemeContent, `element-theme.scss 缺少映射：${mapping}`).toContain(mapping)
    }
  })
})
