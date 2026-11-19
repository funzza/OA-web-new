import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

/** 参与防回退扫描的源码扩展名 */
export const SOURCE_EXTENSIONS = ['.ts', '.tsx', '.vue', '.js', '.jsx']

/** 规则 1（weak-type）作用域前缀：仅业务模块与接口层 */
export const WEAK_TYPE_SCOPE_PREFIXES = ['src/modules/', 'src/api/']

/** 自动生成的接口类型文件：不纳入扫描集，规则 1 / 规则 4 永久豁免 */
export const OA_API_RELATIVE_PATH = 'src/types/api/oa-api.ts'

/** 规则 1：伪类型与暴力强转（逐条精确匹配） */
const WEAK_TYPE_PATTERNS = [
  /Record<\s*string\s*,\s*unknown\s*>/g,
  /\[\s*\w+\s*:\s*string\s*\]\s*:\s*unknown/g,
  /\bas\s+unknown\s+as\b/g,
  /\bas\s+never\b/g,
  /(?:[:<]\s*any\b|\bas\s+any\b|\bany\[\])/g
]

/** 规则 2：内联弹窗挂载 */
const INLINE_DIALOG_PATTERN = /:append-to-body\s*=\s*['"]false['"]|appendToBody\s*:\s*false/g

/** 规则 4：门禁绕过指令（对原始源码行扫描，注释中的指令同样命中） */
const GATE_BYPASS_PATTERN = /eslint-disable(?!\w)|@ts-ignore\b|@ts-expect-error\b/g

/** 规则 3：v-html 属性、裸指令与净化调用静态核实 */
const V_HTML_ATTRIBUTE_PATTERN = /\bv-html\s*=\s*["']([^"']*)["']/g
const V_HTML_REMOVE_PATTERN = /\bv-html\s*=\s*["'][^"']*["']/g
const V_HTML_BARE_PATTERN = /\bv-html\b/
const SANITIZE_CALL_PATTERN = /\bsanitizeHtml\s*\(/
const SIMPLE_IDENTIFIER_PATTERN = /^[A-Za-z_$][\w$]*$/
const SANITIZE_IMPORT_PATTERN =
  /import\s+[^'"]*?\bsanitizeHtml\b[^'"]*?\bfrom\s*['"](?:@\/core\/utils\/sanitizeHtml|\.{1,2}\/[^'"]*sanitizeHtml)(?:\.(?:ts|js))?['"]/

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
 * 按行剥离 HTML / 块 / 行注释，产出有效代码行；跨行注释状态在行间保持
 * @param {string} content - 文件内容
 * @yields {{ lineNum: number, code: string, original: string }} 行号、剥离注释后的代码、原始行
 */
export function* iterateCodeLines(content) {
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
 * 将任意文件路径归一为以 src/ 开头的项目相对路径；无法识别时返回 null
 * @param {string} filePath - 原始文件路径
 * @returns {string | null} 项目相对路径
 */
function toProjectRelativePath(filePath) {
  const normalized = String(filePath).replace(/\\/g, '/').replace(/^\.\//, '')
  const markerIndex = normalized.lastIndexOf('/src/')
  if (markerIndex !== -1) return normalized.slice(markerIndex + 1)
  if (normalized.startsWith('src/')) return normalized
  return null
}

/**
 * 判断文件是否处于规则 1 的作用域（src/modules/** 与 src/api/**）
 * 无项目路径信息时按全量规则扫描，供纯函数直测
 * @param {string} filePath - 文件路径
 * @returns {boolean} 是否在作用域内
 */
function isWeakTypeScope(filePath) {
  const projectPath = toProjectRelativePath(filePath)
  if (projectPath === null) return true
  return WEAK_TYPE_SCOPE_PREFIXES.some((prefix) => projectPath.startsWith(prefix))
}

/**
 * 收集规则 1 违规（不判断文件作用域，由调用方前置过滤）
 * @param {string} content - 文件内容
 * @param {string} filePath - 文件路径
 * @returns {Array<{ rule: string, file: string, line: number, match: string, content: string }>}
 */
function collectWeakTypeViolations(content, filePath) {
  const violations = []

  for (const { lineNum, code, original } of iterateCodeLines(content)) {
    for (const pattern of WEAK_TYPE_PATTERNS) {
      pattern.lastIndex = 0
      let match
      while ((match = pattern.exec(code)) !== null) {
        violations.push({
          rule: 'weak-type',
          file: filePath,
          line: lineNum,
          match: match[0],
          content: original.trim()
        })
      }
    }
  }

  return violations
}

/**
 * 扫描伪类型与暴力强转（规则 1，仅 src/modules/** 与 src/api/**）
 * @param {string} content - 文件内容
 * @param {string} filePath - 文件路径
 * @returns {Array<{ rule: string, file: string, line: number, match: string, content: string }>}
 */
export function scanWeakTypes(content, filePath = 'anonymous') {
  if (!isWeakTypeScope(filePath)) return []
  return collectWeakTypeViolations(content, filePath)
}

/**
 * 收集规则 2 违规
 * @param {string} content - 文件内容
 * @param {string} filePath - 文件路径
 * @returns {Array<{ rule: string, file: string, line: number, match: string, content: string }>}
 */
function collectInlineDialogViolations(content, filePath) {
  const violations = []

  for (const { lineNum, code, original } of iterateCodeLines(content)) {
    INLINE_DIALOG_PATTERN.lastIndex = 0
    let match
    while ((match = INLINE_DIALOG_PATTERN.exec(code)) !== null) {
      violations.push({
        rule: 'inline-dialog',
        file: filePath,
        line: lineNum,
        match: match[0],
        content: original.trim()
      })
    }
  }

  return violations
}

/**
 * 扫描内联弹窗挂载（规则 2，全仓 src/**）
 * @param {string} content - 文件内容
 * @param {string} filePath - 文件路径
 * @returns {Array<{ rule: string, file: string, line: number, match: string, content: string }>}
 */
export function scanInlineDialogs(content, filePath = 'anonymous') {
  return collectInlineDialogViolations(content, filePath)
}

/**
 * 判断标识符是否存在“定义行至后续 1～3 行内真实调用 sanitizeHtml(”的赋值
 * @param {Array<{ code: string }>} codeLines - 剥离注释后的代码行
 * @param {string} identifier - 简单标识符
 * @returns {boolean} 是否为净化后的定义
 */
function hasSanitizerDefinition(codeLines, identifier) {
  const escaped = identifier.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const definitionPattern = new RegExp(`(?:const|let|var)\\s+${escaped}\\b`)

  for (let index = 0; index < codeLines.length; index++) {
    if (!definitionPattern.test(codeLines[index].code)) continue
    const windowCode = codeLines
      .slice(index, index + 4)
      .map((item) => item.code)
      .join('\n')
    if (SANITIZE_CALL_PATTERN.test(windowCode)) return true
  }

  return false
}

/**
 * 判断单个 v-html 表达式是否合法净化
 * @param {string} expression - 指令表达式（已 trim）
 * @param {Array<{ code: string }>} codeLines - 剥离注释后的代码行
 * @param {boolean} hasImport - 是否真实导入 sanitizeHtml
 * @returns {boolean} 是否放行
 */
function isSanitizedExpression(expression, codeLines, hasImport) {
  // ① 表达式内直接调用 sanitizeHtml(...) 即放行（任务卡 §4.1 条件①，不要求 import）
  if (SANITIZE_CALL_PATTERN.test(expression)) return true

  // ② 单个简单标识符：同时核实真实 import 与定义处真实 sanitizeHtml( 调用
  if (!SIMPLE_IDENTIFIER_PATTERN.test(expression)) return false
  return hasImport && hasSanitizerDefinition(codeLines, expression)
}

/**
 * 收集规则 3 违规（仅 .vue 文件）
 * @param {string} content - 文件内容
 * @param {string} filePath - 文件路径
 * @returns {Array<{ rule: string, file: string, line: number, match: string, content: string }>}
 */
function collectRawVHtmlViolations(content, filePath) {
  const codeLines = [...iterateCodeLines(content)]
  const strippedText = codeLines.map((item) => item.code).join('\n')
  const hasImport = SANITIZE_IMPORT_PATTERN.test(strippedText)
  const violations = []

  for (const { lineNum, code, original } of codeLines) {
    V_HTML_ATTRIBUTE_PATTERN.lastIndex = 0
    let attrMatch
    while ((attrMatch = V_HTML_ATTRIBUTE_PATTERN.exec(code)) !== null) {
      const expression = attrMatch[1].trim()
      if (isSanitizedExpression(expression, codeLines, hasImport)) continue
      violations.push({
        rule: 'raw-v-html',
        file: filePath,
        line: lineNum,
        match: attrMatch[0],
        content: original.trim()
      })
    }

    // 裸 v-html（无 = 绑定）同样违规
    const withoutAttribute = code.replace(V_HTML_REMOVE_PATTERN, '')
    if (V_HTML_BARE_PATTERN.test(withoutAttribute)) {
      violations.push({
        rule: 'raw-v-html',
        file: filePath,
        line: lineNum,
        match: 'v-html',
        content: original.trim()
      })
    }
  }

  return violations
}

/**
 * 扫描未净化 v-html（规则 3，仅全仓 src/** 的 .vue 文件）
 * @param {string} content - 文件内容
 * @param {string} filePath - 文件路径
 * @returns {Array<{ rule: string, file: string, line: number, match: string, content: string }>}
 */
export function scanRawVHtml(content, filePath = 'anonymous') {
  const normalizedPath = String(filePath).replace(/\\/g, '/')
  if (normalizedPath !== 'anonymous' && !normalizedPath.toLowerCase().endsWith('.vue')) {
    return []
  }
  return collectRawVHtmlViolations(content, filePath)
}

/**
 * 收集规则 4 违规（扫描原始源码行，不剥离注释）
 * @param {string} content - 文件内容
 * @param {string} filePath - 文件路径
 * @returns {Array<{ rule: string, file: string, line: number, match: string, content: string }>}
 */
function collectGateBypassViolations(content, filePath) {
  const violations = []
  const lines = content.split(/\r?\n/)

  for (let index = 0; index < lines.length; index++) {
    GATE_BYPASS_PATTERN.lastIndex = 0
    let match
    while ((match = GATE_BYPASS_PATTERN.exec(lines[index])) !== null) {
      violations.push({
        rule: 'gate-bypass',
        file: filePath,
        line: index + 1,
        match: match[0],
        content: lines[index].trim()
      })
    }
  }

  return violations
}

/**
 * 扫描门禁绕过指令（规则 4，全仓 src/**，排除自动生成的 oa-api.ts）
 * @param {string} content - 文件内容
 * @param {string} filePath - 文件路径
 * @returns {Array<{ rule: string, file: string, line: number, match: string, content: string }>}
 */
export function scanGateBypass(content, filePath = 'anonymous') {
  if (toProjectRelativePath(filePath) === OA_API_RELATIVE_PATH) return []
  return collectGateBypassViolations(content, filePath)
}

/**
 * 按已归一的项目相对路径聚合四类规则
 * @param {string} content - 文件内容
 * @param {string} filePath - 对外展示的文件路径
 * @param {string} scopePath - 用于作用域判断的项目相对路径
 * @returns {Array<{ rule: string, file: string, line: number, match: string, content: string }>}
 */
function scanFileContentWithScope(content, filePath, scopePath) {
  const normalizedScope = String(scopePath).replace(/\\/g, '/')
  const violations = []

  if (WEAK_TYPE_SCOPE_PREFIXES.some((prefix) => normalizedScope.startsWith(prefix))) {
    violations.push(...collectWeakTypeViolations(content, filePath))
  }
  if (!normalizedScope.startsWith('src/') || normalizedScope === OA_API_RELATIVE_PATH) {
    return violations
  }

  violations.push(...collectInlineDialogViolations(content, filePath))
  if (normalizedScope.toLowerCase().endsWith('.vue')) {
    violations.push(...collectRawVHtmlViolations(content, filePath))
  }
  violations.push(...collectGateBypassViolations(content, filePath))

  return violations
}

/**
 * 按文件路径作用域聚合四类规则
 * @param {string} content - 文件内容
 * @param {string} filePath - 文件路径
 * @returns {Array<{ rule: string, file: string, line: number, match: string, content: string }>}
 */
export function scanFileContent(content, filePath = 'anonymous') {
  // 与 scanProjectHardening 扫描集保持一致：*.d.ts 声明文件不参与门禁
  if (String(filePath).replace(/\\/g, '/').toLowerCase().endsWith('.d.ts')) return []

  const projectPath = toProjectRelativePath(filePath)

  // 无项目路径信息（匿名内容/临时目录等）：按完整规则集扫描，供纯函数直测
  if (projectPath === null) {
    return [
      ...collectWeakTypeViolations(content, filePath),
      ...collectInlineDialogViolations(content, filePath),
      ...collectRawVHtmlViolations(content, filePath),
      ...collectGateBypassViolations(content, filePath)
    ]
  }

  return scanFileContentWithScope(content, filePath, projectPath)
}

/**
 * 遍历目标目录下全部参与扫描的源码文件（排除 *.d.ts 声明文件）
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
        SOURCE_EXTENSIONS.includes(path.extname(entry.name).toLowerCase()) &&
        !entry.name.toLowerCase().endsWith('.d.ts')
      ) {
        files.push(fullPath)
      }
    }
  }

  walk(targetDir)
  return files
}

/**
 * 扫描指定目录下的四项防回退门禁
 * @param {string} targetDir - 扫描目录
 * @param {string} rootDir - 工程根目录
 * @returns {{ violations: Array<{ rule: string, file: string, line: number, match: string, content: string }>, scannedCount: number }}
 */
export function scanProjectHardening(targetDir, rootDir = path.resolve(targetDir, '..')) {
  const violations = []
  const sourceFiles = walkSourceFiles(targetDir).filter((fullPath) => {
    const relFromRoot = path.relative(rootDir, fullPath).replace(/\\/g, '/')
    return relFromRoot !== OA_API_RELATIVE_PATH
  })

  for (const fullPath of sourceFiles) {
    const content = fs.readFileSync(fullPath, 'utf-8')
    const relPath = path.relative(process.cwd(), fullPath).replace(/\\/g, '/')
    const relFromRoot = path.relative(rootDir, fullPath).replace(/\\/g, '/')
    violations.push(...scanFileContentWithScope(content, relPath, relFromRoot))
  }

  return { violations, scannedCount: sourceFiles.length }
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])

if (isMain) {
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  const srcDir = path.resolve(rootDir, 'src')
  const { violations, scannedCount } = scanProjectHardening(srcDir, rootDir)

  if (violations.length > 0) {
    console.error(
      `[check:hardening] 失败：共发现 ${violations.length} 处防回退违规（共扫描 ${scannedCount} 个文件）：`
    )
    for (const item of violations) {
      console.error(`  ${item.rule}/${item.file}:${item.line} -> [${item.match}] ${item.content}`)
    }
    process.exit(1)
  } else {
    console.log(
      `[check:hardening] 通过：未在 src/ 中发现伪类型、内联弹窗、未净化 v-html 或门禁绕过（共扫描 ${scannedCount} 个文件）。`
    )
    process.exit(0)
  }
}
