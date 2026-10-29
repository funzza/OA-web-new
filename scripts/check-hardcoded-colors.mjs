import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const HEX_COLOR_REGEX =
  /(?<![\w/#&])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})\b(?![\w/-])/g
const FUNC_COLOR_REGEX = /\b(rgb|rgba|hsl|hsla)\s*\(/gi

// 仅精确豁免根目录下的设计令牌入口文件
export const ALLOWED_RELATIVE_PATH = 'src/styles/tokens.scss'

/**
 * 剥离代码行中的单行注释（//），准确跳过 http://、https://、ftp:// 等协议 URL
 * @param {string} line - 原始代码行
 * @returns {string} 剥离注释后的有效代码行
 */
export function stripLineComment(line) {
  let searchFrom = 0
  while (true) {
    const slashIdx = line.indexOf('//', searchFrom)
    if (slashIdx === -1) break

    const isHttp = slashIdx >= 5 && line.slice(slashIdx - 5, slashIdx) === 'http:'
    const isHttps = slashIdx >= 6 && line.slice(slashIdx - 6, slashIdx) === 'https:'
    const isFtp = slashIdx >= 4 && line.slice(slashIdx - 4, slashIdx) === 'ftp:'

    if (isHttp || isHttps || isFtp) {
      searchFrom = slashIdx + 2
    } else {
      return line.slice(0, slashIdx)
    }
  }
  return line
}

/**
 * 扫描单份内容中的硬编码色值（过滤注释与误判）
 * @param {string} content - 文件内容
 * @param {string} filePath - 文件相对路径
 * @returns {Array<{ file: string, line: number, match: string, content: string }>}
 */
export function scanContent(content, filePath = 'anonymous') {
  const violations = []
  const lines = content.split(/\r?\n/)

  let inBlockComment = false
  let inHtmlComment = false

  for (let index = 0; index < lines.length; index++) {
    const originalLine = lines[index]
    let line = originalLine
    const lineNum = index + 1

    // 处理跨行 HTML 注释 <!-- ... -->
    if (inHtmlComment) {
      const endIdx = line.indexOf('-->')
      if (endIdx !== -1) {
        line = line.slice(endIdx + 3)
        inHtmlComment = false
      } else {
        continue
      }
    }

    // 处理跨行 JS/CSS 注释 /* ... */
    if (inBlockComment) {
      const endIdx = line.indexOf('*/')
      if (endIdx !== -1) {
        line = line.slice(endIdx + 2)
        inBlockComment = false
      } else {
        continue
      }
    }

    // 移除单行内的 HTML 注释 <!-- ... -->
    line = line.replace(/<!--[\s\S]*?-->/g, '')
    if (line.includes('<!--')) {
      line = line.slice(0, line.indexOf('<!--'))
      inHtmlComment = true
    }

    // 移除单行内的块注释 /* ... */
    line = line.replace(/\/\*[\s\S]*?\*\//g, '')
    if (line.includes('/*')) {
      line = line.slice(0, line.indexOf('/*'))
      inBlockComment = true
    }

    // 移除行注释 // ...（保留 http://、https:// 等有效 URL）
    line = stripLineComment(line)

    if (!line.trim()) continue

    // 检查十六进制色值
    let match
    HEX_COLOR_REGEX.lastIndex = 0
    while ((match = HEX_COLOR_REGEX.exec(line)) !== null) {
      violations.push({
        file: filePath,
        line: lineNum,
        match: match[0],
        content: originalLine.trim()
      })
    }

    // 检查函数式色值（不区分大小写）
    FUNC_COLOR_REGEX.lastIndex = 0
    while ((match = FUNC_COLOR_REGEX.exec(line)) !== null) {
      violations.push({
        file: filePath,
        line: lineNum,
        match: match[0],
        content: originalLine.trim()
      })
    }
  }

  return violations
}

/**
 * 扫描指定目录下的源码文件
 * @param {string} targetDir - 扫描目录
 * @param {string} rootDir - 工程根目录
 * @returns {{ violations: Array<any>, scannedCount: number }}
 */
export function scanProject(targetDir, rootDir = path.resolve(targetDir, '..')) {
  const violations = []
  let scannedCount = 0

  function walk(currentDir) {
    if (!fs.existsSync(currentDir)) return
    const entries = fs.readdirSync(currentDir, { withFileTypes: true })

    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name)

      if (entry.isDirectory()) {
        walk(fullPath)
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase()
        if (['.vue', '.ts', '.scss', '.css'].includes(ext)) {
          scannedCount++
          const relFromRoot = path.relative(rootDir, fullPath).replace(/\\/g, '/')
          if (relFromRoot === ALLOWED_RELATIVE_PATH) {
            continue
          }

          const content = fs.readFileSync(fullPath, 'utf-8')
          const relPath = path.relative(process.cwd(), fullPath).replace(/\\/g, '/')
          const fileViolations = scanContent(content, relPath)
          violations.push(...fileViolations)
        }
      }
    }
  }

  walk(targetDir)
  return { violations, scannedCount }
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])

if (isMain) {
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  const srcDir = path.resolve(rootDir, 'src')

  const { violations, scannedCount } = scanProject(srcDir, rootDir)

  if (violations.length > 0) {
    console.error(
      `[check:colors] 失败：共发现 ${violations.length} 处硬编码颜色违规（扫描 ${scannedCount} 个文件）：`
    )
    for (const item of violations) {
      console.error(`  ${item.file}:${item.line} -> [${item.match}] ${item.content}`)
    }
    console.error('[check:colors] 请将颜色收口至 src/styles/tokens.scss 中定义，或使用 CSS 变量。')
    process.exit(1)
  } else {
    console.log(
      `[check:colors] 通过：未在 src/ 中发现硬编码色值（共扫描 ${scannedCount} 个文件）。`
    )
    process.exit(0)
  }
}
