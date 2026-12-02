/**
 * T-0112 全站统一 A4 一页精简打印样式契约单测（src/styles/print.scss）
 * 覆盖：
 * 1. @page A4 竖向窄边距声明；
 * 2. 彻底移除 .form-section { break-inside: avoid } 消灭首屏大空白，改仅在 .section-heading 设 break-after: avoid；
 * 3. 跨页签打印保真（强制展开 .form-tabpanel 与 .flow-print-log-section，隐藏 .process-panel / 右栏 / 页签栏 / 切换胶囊）；
 * 4. 星夜深色模式打印无循环白底黑字令牌覆写；
 * 5. 清除编辑态打印噪音与合并细线公文格样式；
 * 6. 零硬编码色值、零未定义 CSS 变量、零 color-mix() / @container。
 */

import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  parseDefinedTokens,
  scanContent,
  scanUndefinedCssVars
} from '../../../scripts/check-hardcoded-colors.mjs'

const ROOT_DIR = path.resolve(__dirname, '../../..')
const PRINT_SCSS_FILE = path.join(ROOT_DIR, 'src/styles/print.scss')
const TOKENS_SCSS_FILE = path.join(ROOT_DIR, 'src/styles/tokens.scss')

function stripComments(content: string): string {
  return content.replace(/\/\*[\s\S]*?\*\//g, '')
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

describe('T-0112 D29 #9：全站统一 A4 一页精简打印契约 (src/styles/print.scss)', () => {
  const printContent = fs.readFileSync(PRINT_SCSS_FILE, 'utf-8')
  const tokensContent = fs.readFileSync(TOKENS_SCSS_FILE, 'utf-8')
  const definedTokens = parseDefinedTokens(tokensContent)
  const cleanPrint = stripComments(printContent)

  it('声明 @page A4 竖向窄边距（10mm 12mm）且零硬编码色值/未定义变量', () => {
    const pageBlock = extractBraceBlockAfter(printContent, '@page')
    expect(pageBlock).toMatch(/size:\s*A4\s+portrait\s*;/)
    expect(pageBlock).toMatch(/margin:\s*10mm\s+12mm\s*;/)

    expect(scanContent(printContent, 'src/styles/print.scss')).toEqual([])
    expect(scanUndefinedCssVars(printContent, 'src/styles/print.scss', definedTokens)).toEqual([])
  })

  it('彻底移除 .form-section { break-inside: avoid } 并在 .section-heading 设置 break-after: avoid', () => {
    const formSectionBlock = extractBraceBlockAfter(printContent, '.flow-shell .form-section')
    expect(formSectionBlock).not.toBe('')
    expect(formSectionBlock).not.toContain('break-inside: avoid')
    expect(cleanPrint).not.toMatch(/\.form-section\s*\{[^}]*break-inside:\s*avoid/s)

    const headingBlock = extractBraceBlockAfter(printContent, '.flow-shell .section-heading')
    expect(headingBlock).toContain('break-after: avoid;')
  })

  it('跨页签打印保真：强制展开 .form-tabpanel 与 .flow-print-log-section，隐藏 .process-panel 与右栏/页签切换器', () => {
    const tabpanelBlock = extractBraceBlockAfter(printContent, '.flow-shell .form-tabpanel')
    expect(tabpanelBlock).toContain('display: block !important;')

    const printLogBlock = extractBraceBlockAfter(
      printContent,
      '.flow-shell .flow-print-log-section'
    )
    expect(printLogBlock).toContain('display: block !important;')

    expect(cleanPrint).toContain('.flow-shell .process-panel')
    expect(cleanPrint).toContain('.form-tabbar-row')
    expect(cleanPrint).toContain('.flow-view-mode-switch')
    expect(cleanPrint).toContain('.form-rail-stack')
    expect(cleanPrint).toContain('.rail-log-card')
  })

  it('全部 7 套浅/深主题打印均强制无循环覆写为纯白纸底与墨黑文字令牌', () => {
    const printMediaBlock = extractBraceBlockAfter(printContent, '@media print')
    for (const themeSelector of [
      'html[data-theme]:root',
      "html[data-theme='xuanzhi-blue']:root",
      "html[data-theme='ivory-blue']:root",
      "html[data-theme='xuanzhi-copper']:root",
      "html[data-theme='chengkong']:root",
      "html[data-theme='obsidian-blue']:root",
      "html[data-theme='obsidian-copper']:root",
      "html[data-theme='dark']:root"
    ]) {
      expect(printMediaBlock, `print.scss 缺少主题打印覆写选择器：${themeSelector}`).toContain(
        themeSelector
      )
    }

    const printResetBlock = extractBraceBlockAfter(printContent, "html[data-theme='dark']:root")
    expect(printResetBlock).toContain('color-scheme: light;')
    expect(printResetBlock).toContain('--card: var(--print-paper);')
    expect(printResetBlock).toContain('--bg: var(--print-paper);')
    expect(printResetBlock).toContain('--text: var(--print-ink);')
    expect(printResetBlock).toContain('--text-2: var(--print-ink-2);')
    expect(printResetBlock).toContain('--line-strong: var(--print-line);')
    expect(printResetBlock).toContain('--el-bg-color: var(--print-paper);')
    expect(printResetBlock).toContain('--el-text-color-primary: var(--print-ink);')

    // 断言该块内所有自定义属性赋值零循环引用（右侧 var(--x) 不能命中同块左侧声明的 --x）
    const declared = new Set<string>()
    const referenced = new Set<string>()
    for (const line of printResetBlock.split('\n')) {
      const m = line.match(/^\s*(--[a-z0-9-]+)\s*:\s*var\((--[a-z0-9-]+)\)/i)
      if (m) {
        declared.add(m[1])
        referenced.add(m[2])
      }
    }
    expect(declared.size).toBeGreaterThanOrEqual(20)
    for (const refVar of referenced) {
      expect(declared.has(refVar), `检测到打印令牌循环引用：${refVar}`).toBe(false)
    }

    // 恒定 --print-* 令牌仅在 :root 声明，严禁在任何子主题块覆写
    const themeBlocksStart = tokensContent.indexOf("html[data-theme='")
    const subThemesSlice = tokensContent.slice(themeBlocksStart)
    expect(subThemesSlice).not.toMatch(/--print-[a-z0-9-]+\s*:/)
    expect(tokensContent).toMatch(/--print-paper:\s*#ffffff\s*;/)
    expect(tokensContent).toMatch(/--print-ink:\s*#100f0f\s*;/)
  })

  it('清除全部编辑态打印噪音并将表单区收敛为合并细线紧凑公文格', () => {
    for (const selector of [
      '.flow-shell .section-status',
      '.flow-shell .readonly-label',
      '.flow-shell .required',
      '.flow-shell .el-select__suffix',
      '.flow-shell .el-input__suffix',
      '.flow-shell .el-input__count',
      '.flow-shell .attachment-area',
      '.flow-shell .el-select__placeholder.is-transparent'
    ]) {
      expect(cleanPrint).toContain(selector)
    }
    expect(cleanPrint).toMatch(
      /\.flow-shell\s+input::placeholder,\s*\.flow-shell\s+textarea::placeholder\s*\{[^}]*color:\s*transparent\s*!important;/s
    )

    const fieldGridBlock = extractBraceBlockAfter(printContent, '.flow-shell .field-grid {')
    expect(fieldGridBlock).toContain('gap: 0 !important;')
    expect(fieldGridBlock).toContain('border-top: 1px solid var(--line-strong) !important;')

    const fieldBlock = extractBraceBlockAfter(printContent, '.flow-shell .field {')
    expect(fieldBlock).toContain('grid-template-columns: 92px minmax(0, 1fr) !important;')
    expect(fieldBlock).toContain('min-height: 26px !important;')

    const tableBlock = extractBraceBlockAfter(printContent, '.flow-shell .el-table {')
    expect(tableBlock).toContain('padding: 3px 6px !important;')
  })
})
