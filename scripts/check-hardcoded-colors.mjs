import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const HEX_COLOR_REGEX =
  /(?<![\w/#&])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})\b(?![\w/-])/g
const FUNC_COLOR_REGEX = /\b(rgb|rgba|hsl|hsla)\s*\(/gi

/** 360 极速模式（低内核 Chromium）禁用现代 CSS 语法 */
const COLOR_MIX_REGEX = /\bcolor-mix\s*\(/gi
const CONTAINER_QUERY_REGEX = /@container\b/gi

/** 常见 CSS 具名硬编码色值（显式放行 transparent / currentColor / inherit / initial / unset / none） */
const NAMED_COLOR_PATTERN =
  'white|black|red|blue|green|yellow|orange|purple|pink|gray|grey|silver|gold|navy|teal|aqua|cyan|magenta|maroon|olive|lime|fuchsia|indigo|violet|brown|beige|ivory|coral|salmon|crimson|tomato|khaki|plum|orchid|tan|wheat|azure|linen|snow|aliceblue|whitesmoke|lightgray|lightgrey|darkgray|darkgrey|dimgray|dimgrey|slategray|slategrey'

/** CSS 样式声明（及同名内联样式键）中的颜色属性 */
const COLOR_CSS_DECL_REGEX =
  /(?:^|[\s;{,])(?:color|background(?:-color)?|border(?:-(?:top|right|bottom|left))?(?:-color)?|outline(?:-color)?|fill|stroke|text-decoration-color|caret-color|column-rule-color|stop-color|flood-color|lighting-color|backgroundColor|borderColor|outlineColor|caretColor|textDecorationColor|stopColor)\s*:\s*([^;}\n]+)/gi

/** 从颜色属性值中提取具名色词（排除 --blue 等自定义属性、url() 路径、函数调用） */
const NAMED_COLOR_TOKEN_REGEX = new RegExp(
  `(?<![-\\w$/])(${NAMED_COLOR_PATTERN})(?![-\\w(.])`,
  'gi'
)

/** SVG / HTML 属性中的具名色值（如 fill="white"、stroke="black"） */
const NAMED_COLOR_ATTR_REGEX = new RegExp(
  `\\b(?:fill|stroke|stop-color|bgcolor)\\s*=\\s*['"]\\s*(${NAMED_COLOR_PATTERN})\\s*['"]`,
  'gi'
)

/** 参与扫描的源码扩展名（.vue/.ts/.scss/.css） */
const SOURCE_EXTENSIONS = ['.vue', '.ts', '.scss', '.css']

// 仅精确豁免根目录下的设计令牌入口文件
export const ALLOWED_RELATIVE_PATH = 'src/styles/tokens.scss'

/** Element Plus 官方 CSS 变量命名空间（合法放行，见 scanUndefinedCssVars） */
const ELEMENT_PLUS_VAR_PREFIX = '--el-'

/** 匹配 var( 调用（\b 防止误匹配 myVar( 之类标识符） */
const VAR_CALL_REGEX = /\bvar\s*\(/g

/** 样式块内的自定义属性声明：--xxx: （须以行首/空白/分号/花括号开头，避免误匹配 $scss-var 等） */
const LOCAL_DECL_REGEX = /(?:^|[\s;{}])(--[A-Za-z0-9_-]+)\s*:/g

/**
 * Vue 模板动态内联样式键：:style="{ '--xxx': ... }"（对象字面量键位：行首或 {/, 之后，
 * 引号键 + 同行冒号；逐行匹配，避开 TS 同行三元 cond ? '--x' : '--y' 的误匹配）
 */
const LOCAL_QUOTED_KEY_REGEX = /(?:^|[{,])\s*['"](--[A-Za-z0-9_-]+)['"]\s*:/g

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
 * 按行剥离 HTML / 块 / 行注释，产出有效代码行（硬编码色值与未定义 CSS 变量两类检查共用）
 * 跨行注释状态在行间保持；空行（剥离后无内容）不产出
 * @param {string} content - 文件内容
 * @yields {{ lineNum: number, code: string, original: string }} 行号、剥离注释后的代码、原始行
 */
function* iterateCodeLines(content) {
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

    yield { lineNum, code: line, original: originalLine }
  }
}

/**
 * 扫描 360 低内核不兼容的现代 CSS 语法（color-mix() 与 @container）
 * @param {string} content - 文件内容
 * @param {string} filePath - 文件相对路径
 * @returns {Array<{ file: string, line: number, match: string, content: string }>}
 */
export function scanUnsupportedCssSyntax(content, filePath = 'anonymous') {
  const violations = []

  for (const { lineNum, code: line, original: originalLine } of iterateCodeLines(content)) {
    let match
    COLOR_MIX_REGEX.lastIndex = 0
    while ((match = COLOR_MIX_REGEX.exec(line)) !== null) {
      violations.push({
        file: filePath,
        line: lineNum,
        match: match[0],
        content: originalLine.trim()
      })
    }

    CONTAINER_QUERY_REGEX.lastIndex = 0
    while ((match = CONTAINER_QUERY_REGEX.exec(line)) !== null) {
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
 * 扫描单份内容中的硬编码色值（hex / rgb / hsl / 具名色）与不兼容 CSS 语法（color-mix / @container）
 * @param {string} content - 文件内容
 * @param {string} filePath - 文件相对路径
 * @returns {Array<{ file: string, line: number, match: string, content: string }>}
 */
export function scanContent(content, filePath = 'anonymous') {
  const violations = []

  for (const { lineNum, code: line, original: originalLine } of iterateCodeLines(content)) {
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

    // 检查 360 极速模式不兼容的 color-mix() 与 @container
    COLOR_MIX_REGEX.lastIndex = 0
    while ((match = COLOR_MIX_REGEX.exec(line)) !== null) {
      violations.push({
        file: filePath,
        line: lineNum,
        match: match[0],
        content: originalLine.trim()
      })
    }

    CONTAINER_QUERY_REGEX.lastIndex = 0
    while ((match = CONTAINER_QUERY_REGEX.exec(line)) !== null) {
      violations.push({
        file: filePath,
        line: lineNum,
        match: match[0],
        content: originalLine.trim()
      })
    }

    // 检查 CSS 属性声明中的具名硬编码色值（剥离 url(...) 避免误伤资源文件名）
    COLOR_CSS_DECL_REGEX.lastIndex = 0
    while ((match = COLOR_CSS_DECL_REGEX.exec(line)) !== null) {
      const valueWithoutUrls = match[1].replace(/\burl\s*\([^)]*\)/gi, '')
      NAMED_COLOR_TOKEN_REGEX.lastIndex = 0
      let colorMatch
      while ((colorMatch = NAMED_COLOR_TOKEN_REGEX.exec(valueWithoutUrls)) !== null) {
        violations.push({
          file: filePath,
          line: lineNum,
          match: colorMatch[1],
          content: originalLine.trim()
        })
      }
    }

    // 检查 SVG / HTML 属性中的具名硬编码色值（如 fill="white"、stroke="black"）
    NAMED_COLOR_ATTR_REGEX.lastIndex = 0
    while ((match = NAMED_COLOR_ATTR_REGEX.exec(line)) !== null) {
      violations.push({
        file: filePath,
        line: lineNum,
        match: match[1],
        content: originalLine.trim()
      })
    }
  }

  return violations
}

/**
 * 提取内容（剥离注释后）中全部样式块自定义属性声明名 --xxx（tokens.scss 仅含声明形态）
 * @param {string} content - 文件内容
 * @returns {Set<string>} 已定义的变量名集合
 */
function collectDeclaredNames(content) {
  const names = new Set()
  for (const { code } of iterateCodeLines(content)) {
    LOCAL_DECL_REGEX.lastIndex = 0
    let match
    while ((match = LOCAL_DECL_REGEX.exec(code)) !== null) {
      names.add(match[1])
    }
  }
  return names
}

/**
 * 解析设计令牌文件中定义的全部 --* 变量名集合
 * @param {string} content - src/styles/tokens.scss 文件内容
 * @returns {Set<string>} 令牌变量名集合
 */
export function parseDefinedTokens(content) {
  return collectDeclaredNames(content)
}

/**
 * 收集当前文件自身局部定义的 --* 变量名集合（合法放行条件③，严禁文件名白名单）：
 * 1. 样式块内的 --xxx: 声明；
 * 2. Vue 模板动态内联样式键，如 :style="{ '--palette-fill': ... }"（引号键 + 同行冒号）。
 * @param {string} content - 文件内容
 * @returns {Set<string>} 局部定义变量名集合
 */
export function collectLocalDefinedVars(content) {
  const names = collectDeclaredNames(content)
  for (const { code } of iterateCodeLines(content)) {
    LOCAL_QUOTED_KEY_REGEX.lastIndex = 0
    let match
    while ((match = LOCAL_QUOTED_KEY_REGEX.exec(code)) !== null) {
      names.add(match[1])
    }
  }
  return names
}

/**
 * 提取 var( 调用的第一个参数（自定义属性名，或含 ${} 的动态表达式）
 * 括号配平扫描，支持嵌套 fallback：var(--a, var(--b)) 由调用方对每个 var( 分别提取
 * @param {string} line - 剥离注释后的代码行
 * @param {number} afterOpenParenIndex - var( 左括号之后的首字符下标
 * @returns {string} 第一个参数的原文（已 trim）
 */
function extractFirstArg(line, afterOpenParenIndex) {
  let index = afterOpenParenIndex
  let depth = 1
  const start = index

  while (index < line.length) {
    const char = line[index]
    if (char === '(') {
      depth++
    } else if (char === ')') {
      depth--
      if (depth === 0) break
    } else if (char === ',' && depth === 1) {
      break
    }
    index++
  }

  return line.slice(start, index).trim()
}

/**
 * 判断 CSS 变量引用是否合法放行（满足任一即可）：
 * ① 以 --el- 开头（Element Plus 官方变量）；
 * ② 在 src/styles/tokens.scss 中已定义；
 * ③ 在当前文件自身局部定义；
 * 动态插值（如 var(--chart-color-${i})）按静态前缀匹配定义集 / 局部集，
 * 前缀不命中（如 var(--oa-${x})）同样视为违规——静态可判定的拼写错误零逃逸
 * @param {string} name - 静态变量名或动态引用的静态前缀
 * @param {boolean} isDynamic - 是否为含 ${} 的动态插值引用
 * @param {Set<string>} definedTokens - tokens.scss 定义集
 * @param {Set<string>} localDefined - 当前文件局部定义集
 * @returns {boolean} true 表示放行
 */
function isCssVarNameAllowed(name, isDynamic, definedTokens, localDefined) {
  if (!name) return true // 空参数（如 var(${x}) 整体插值）无法静态判定，不误报
  if (name.startsWith(ELEMENT_PLUS_VAR_PREFIX)) return true
  if (definedTokens.has(name)) return true
  if (isDynamic) {
    return hasTokenWithPrefix(definedTokens, name) || hasTokenWithPrefix(localDefined, name)
  }
  return localDefined.has(name)
}

/**
 * 判断令牌集中是否存在以指定前缀开头的令牌
 * @param {Set<string>} tokenSet - 令牌集合
 * @param {string} prefix - 静态前缀
 * @returns {boolean} 是否存在
 */
function hasTokenWithPrefix(tokenSet, prefix) {
  for (const token of tokenSet) {
    if (token.startsWith(prefix)) return true
  }
  return false
}

/**
 * 扫描单份内容中的未定义 CSS 变量引用（var(--xxx)，含嵌套 fallback 与动态插值）
 * @param {string} content - 文件内容
 * @param {string} filePath - 文件相对路径
 * @param {Set<string>} definedTokens - tokens.scss 定义集
 * @returns {Array<{ file: string, line: number, match: string, content: string }>}
 */
export function scanUndefinedCssVars(content, filePath = 'anonymous', definedTokens = new Set()) {
  const violations = []
  const localDefined = collectLocalDefinedVars(content)

  for (const { lineNum, code, original } of iterateCodeLines(content)) {
    VAR_CALL_REGEX.lastIndex = 0
    let callMatch
    while ((callMatch = VAR_CALL_REGEX.exec(code)) !== null) {
      const firstArg = extractFirstArg(code, callMatch.index + callMatch[0].length)
      if (!firstArg.startsWith('--')) continue // var(${tokenName}) 等整体插值无法静态判定

      const interpIndex = firstArg.indexOf('${')
      const isDynamic = interpIndex !== -1
      const name = isDynamic ? firstArg.slice(0, interpIndex).trim() : firstArg

      if (isCssVarNameAllowed(name, isDynamic, definedTokens, localDefined)) continue

      violations.push({
        file: filePath,
        line: lineNum,
        match: isDynamic ? name + '${...}' : name,
        content: original.trim()
      })
    }
  }

  return violations
}

/**
 * 遍历目标目录下全部参与扫描的源码文件（深度优先，保持目录读取顺序）
 * @param {string} targetDir - 扫描目录
 * @returns {string[]} 文件绝对路径列表
 */
function walkSourceFiles(targetDir) {
  const files = []

  function walk(currentDir) {
    if (!fs.existsSync(currentDir)) return
    const entries = fs.readdirSync(currentDir, { withFileTypes: true })

    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name)

      if (entry.isDirectory()) {
        walk(fullPath)
      } else if (
        entry.isFile() &&
        SOURCE_EXTENSIONS.includes(path.extname(entry.name).toLowerCase())
      ) {
        files.push(fullPath)
      }
    }
  }

  walk(targetDir)
  return files
}

/**
 * 扫描指定目录下的源码文件
 * @param {string} targetDir - 扫描目录
 * @param {string} rootDir - 工程根目录
 * @returns {{ violations: Array<any>, scannedCount: number }}
 */
export function scanProject(targetDir, rootDir = path.resolve(targetDir, '..')) {
  const violations = []
  const sourceFiles = walkSourceFiles(targetDir)
  const scannedCount = sourceFiles.length

  for (const fullPath of sourceFiles) {
    const content = fs.readFileSync(fullPath, 'utf-8')
    const relFromRoot = path.relative(rootDir, fullPath).replace(/\\/g, '/')
    const relPath = path.relative(process.cwd(), fullPath).replace(/\\/g, '/')
    if (relFromRoot === ALLOWED_RELATIVE_PATH) {
      // tokens.scss 豁免色值声明，但仍禁查 360 低内核不兼容的 color-mix() 与 @container
      violations.push(...scanUnsupportedCssSyntax(content, relPath))
      continue
    }

    const fileViolations = scanContent(content, relPath)
    violations.push(...fileViolations)
  }

  return { violations, scannedCount }
}

/**
 * 扫描指定目录下引用的未定义 CSS 变量（对照 src/styles/tokens.scss 定义集）
 * @param {string} targetDir - 扫描目录
 * @param {string} rootDir - 工程根目录
 * @param {string} tokensFile - 设计令牌文件路径（默认 <rootDir>/src/styles/tokens.scss）
 * @returns {{ violations: Array<any>, scannedCount: number }}
 */
export function scanProjectCssVars(
  targetDir,
  rootDir = path.resolve(targetDir, '..'),
  tokensFile = path.join(rootDir, ALLOWED_RELATIVE_PATH)
) {
  if (!fs.existsSync(tokensFile)) {
    throw new Error(`[check:colors] 未找到设计令牌定义文件：${tokensFile}，无法判定未定义 CSS 变量`)
  }

  const definedTokens = parseDefinedTokens(fs.readFileSync(tokensFile, 'utf-8'))
  const violations = []
  const sourceFiles = walkSourceFiles(targetDir)
  const scannedCount = sourceFiles.length

  for (const fullPath of sourceFiles) {
    const relFromRoot = path.relative(rootDir, fullPath).replace(/\\/g, '/')
    if (relFromRoot === ALLOWED_RELATIVE_PATH) {
      continue
    }

    const content = fs.readFileSync(fullPath, 'utf-8')
    const relPath = path.relative(process.cwd(), fullPath).replace(/\\/g, '/')
    const fileViolations = scanUndefinedCssVars(content, relPath, definedTokens)
    violations.push(...fileViolations)
  }

  return { violations, scannedCount }
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])

if (isMain) {
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  const srcDir = path.resolve(rootDir, 'src')

  const colorResult = scanProject(srcDir, rootDir)
  const cssVarResult = scanProjectCssVars(srcDir, rootDir)
  const totalCount = colorResult.violations.length + cssVarResult.violations.length

  if (totalCount > 0) {
    console.error(
      `[check:colors] 失败：共发现 ${colorResult.violations.length} 处硬编码颜色违规、` +
        `${cssVarResult.violations.length} 处未定义 CSS 变量引用（共扫描 ${colorResult.scannedCount} 个文件）：`
    )
    if (colorResult.violations.length > 0) {
      console.error(
        '[check:colors] 一、硬编码色值（请收口至 src/styles/tokens.scss 或改用 CSS 变量）：'
      )
      for (const item of colorResult.violations) {
        console.error(`  ${item.file}:${item.line} -> [${item.match}] ${item.content}`)
      }
    }
    if (cssVarResult.violations.length > 0) {
      console.error(
        '[check:colors] 二、未定义 CSS 变量引用（请改用 src/styles/tokens.scss 已定义令牌、' +
          'Element Plus 官方 --el-* 变量或本文件局部声明）：'
      )
      for (const item of cssVarResult.violations) {
        console.error(`  ${item.file}:${item.line} -> [${item.match}] ${item.content}`)
      }
    }
    process.exit(1)
  } else {
    console.log(
      `[check:colors] 通过：未在 src/ 中发现硬编码色值或未定义 CSS 变量引用（共扫描 ${colorResult.scannedCount} 个文件）。`
    )
    process.exit(0)
  }
}
