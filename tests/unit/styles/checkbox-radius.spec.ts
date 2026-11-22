/**
 * 全站复选框圆角令牌防回归单测（W3-01 P0-4）
 * 防止 --el-border-radius-small 被误绑为 --radius-button (8px)，
 * 导致 14px × 14px 的 Element Plus 复选框被压成空心圆圈。
 */

import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT_DIR = path.resolve(__dirname, '../../..')
const TOKENS_FILE = path.join(ROOT_DIR, 'src/styles/tokens.scss')
const ELEMENT_THEME_FILE = path.join(ROOT_DIR, 'src/styles/element-theme.scss')

describe('全站复选框圆角与边框令牌约束 (W3-01 P0-4)', () => {
  it('tokens.scss 定义精致微圆角 --radius-checkbox（2px~4px）', () => {
    const tokensContent = fs.readFileSync(TOKENS_FILE, 'utf-8')
    const match = tokensContent.match(/--radius-checkbox:\s*(\d+)px\s*;/)
    expect(match).not.toBeNull()
    const radiusPx = Number(match![1])
    expect(radiusPx).toBeGreaterThanOrEqual(2)
    expect(radiusPx).toBeLessThanOrEqual(4)
  })

  it('element-theme.scss 将 --el-border-radius-small 绑定为 var(--radius-checkbox) 并加固复选框边框对比度', () => {
    const themeContent = fs.readFileSync(ELEMENT_THEME_FILE, 'utf-8')
    expect(themeContent).toMatch(/--el-border-radius-small:\s*var\(--radius-checkbox\)\s*;/)
    expect(themeContent).not.toMatch(/--el-border-radius-small:\s*var\(--radius-button\)\s*;/)
    expect(themeContent).toMatch(/--el-checkbox-border-radius:\s*var\(--radius-checkbox\)\s*;/)
    expect(themeContent).toMatch(/--el-checkbox-input-border:\s*1px solid var\(--line-strong\)\s*;/)
  })
})
