import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

/** 参与防回退扫描的源码扩展名 */
export const SOURCE_EXTENSIONS = ['.ts', '.tsx', '.vue', '.js', '.jsx']

/** 规则 1（weak-type）作用域前缀：仅业务模块与接口层 */
export const WEAK_TYPE_SCOPE_PREFIXES = ['src/modules/', 'src/api/']

/** 规则 5（api-unknown）作用域前缀：仅接口层 */
export const API_UNKNOWN_SCOPE_PREFIX = 'src/api/'

/** 规则 6（test-cast）白名单目录前缀：仅底层测试环境桥接辅助库 */
export const TEST_CAST_EXEMPT_PREFIXES = ['tests/helpers/']

/** 规则 6（test-cast）白名单文件：仅 2 份门禁自测反例文件，严禁扩大 */
export const TEST_CAST_EXEMPT_FILES = [
  'tests/unit/hardening-gates.spec.ts',
  'tests/unit/flow/flow-field-grid-gate.spec.ts'
]

/** 自动生成的接口类型文件：规则 1 / 规则 4 豁免，由规则 7 防篡改守卫 */
export const OA_API_RELATIVE_PATH = 'src/types/api/oa-api.ts'

/** 规则 7（oa-api-tamper）：自动生成接口类型文件首部横幅 */
export const OA_API_GENERATED_BANNER = `/**
 * 自动生成的 OpenAPI / Swagger 类型定义文件
 * 本文件由 \`pnpm api:gen\` 自动生成，严禁手工修改。
 */`

/** 规则 7（oa-api-tamper）：src/types/api/oa-api.ts 归一 LF 后的预期 SHA-256 指纹 */
export const OA_API_EXPECTED_SHA256 =
  '1889b5576a6ed6f7bf0741db97408d2c725f9ccd4249fd8f411bf2f38f649a74'

/** 规则 5：受监管的 http 客户端对象、方法、直调函数与响应泛型名 */
const API_HTTP_CLIENTS = new Set(['http', 'httpClient'])
const API_HTTP_METHODS = new Set(['get', 'post', 'put', 'delete', 'request'])
const API_DIRECT_CALLS = new Set(['uploadFiles', 'requestPreserving'])
const API_UNKNOWN_TYPE_NAMES = new Set(['Promise', 'ApiResult'])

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
 * 将任意文件路径归一为以 tests/ 开头的项目相对路径；无法识别时返回 null
 * @param {string} filePath - 原始文件路径
 * @returns {string | null} tests 相对路径
 */
function toTestRelativePath(filePath) {
  const normalized = String(filePath).replace(/\\/g, '/').replace(/^\.\//, '')
  const markerIndex = normalized.lastIndexOf('/tests/')
  if (markerIndex !== -1) return normalized.slice(markerIndex + 1)
  if (normalized.startsWith('tests/')) return normalized
  return null
}

/**
 * 根据扩展名确定 TypeScript 解析器 ScriptKind
 * @param {string} filePath - 文件路径
 * @returns {import('typescript').ScriptKind}
 */
function resolveScriptKind(filePath) {
  const ext = path.extname(String(filePath)).toLowerCase()
  if (ext === '.tsx') return ts.ScriptKind.TSX
  if (ext === '.jsx') return ts.ScriptKind.JSX
  if (ext === '.js' || ext === '.mjs' || ext === '.cjs') return ts.ScriptKind.JS
  return ts.ScriptKind.TS
}

/**
 * 读取类型引用节点的类型名称（支持 Identifier 与 QualifiedName）
 * @param {import('typescript').EntityName} typeName - AST 类型名节点
 * @returns {string}
 */
function getTypeNameText(typeName) {
  if (ts.isIdentifier(typeName)) return typeName.text
  if (ts.isQualifiedName(typeName)) return typeName.right.text
  return ''
}

/**
 * 判断文件是否处于规则 5（api-unknown）作用域（src/api/**）
 * 无项目路径信息时按全量规则扫描，供纯函数直测
 * @param {string} filePath - 文件路径
 * @returns {boolean}
 */
function isApiUnknownScope(filePath) {
  const normalized = String(filePath).replace(/\\/g, '/').toLowerCase()
  if (normalized.endsWith('.d.ts') || normalized.endsWith('.vue')) return false
  const projectPath = toProjectRelativePath(filePath)
  if (projectPath !== null) return projectPath.startsWith(API_UNKNOWN_SCOPE_PREFIX)
  if (toTestRelativePath(filePath) !== null) return false
  return true
}

/**
 * 判断相对路径是否属于规则 6（test-cast）待扫测试文件（排除白名单）
 * @param {string} relPath - 项目相对路径
 * @returns {boolean}
 */
function isTestCastTargetRelativePath(relPath) {
  const normalized = String(relPath).replace(/\\/g, '/')
  const lower = normalized.toLowerCase()
  if (lower.endsWith('.d.ts') || lower.endsWith('.vue')) return false
  if (!normalized.startsWith('tests/')) return false
  if (TEST_CAST_EXEMPT_PREFIXES.some((prefix) => normalized.startsWith(prefix))) return false
  if (TEST_CAST_EXEMPT_FILES.includes(normalized)) return false
  return true
}

/**
 * 判断任意路径是否处于规则 6（test-cast）作用域
 * 无项目路径信息时按全量规则扫描，供纯函数直测
 * @param {string} filePath - 文件路径
 * @returns {boolean}
 */
function isTestCastScope(filePath) {
  const normalized = String(filePath).replace(/\\/g, '/').toLowerCase()
  if (normalized.endsWith('.d.ts') || normalized.endsWith('.vue')) return false
  if (toProjectRelativePath(filePath) !== null) return false
  const testPath = toTestRelativePath(filePath)
  if (testPath !== null) return isTestCastTargetRelativePath(testPath)
  return true
}

/**
 * 基于 TypeScript AST 收集规则 5（api-unknown）违规
 * @param {string} content - 文件内容
 * @param {string} filePath - 文件路径
 * @returns {Array<{ rule: string, file: string, line: number, match: string, content: string }>}
 */
function collectApiUnknownViolations(content, filePath) {
  const violations = []
  const lines = content.split(/\r?\n/)
  const sourceFile = ts.createSourceFile(
    filePath,
    content,
    ts.ScriptTarget.Latest,
    true,
    resolveScriptKind(filePath)
  )

  function pushViolation(pos, match) {
    const line = sourceFile.getLineAndCharacterOfPosition(pos).line + 1
    violations.push({
      rule: 'api-unknown',
      file: filePath,
      line,
      match,
      content: (lines[line - 1] ?? '').trim()
    })
  }

  function visit(node) {
    if (ts.isTypeReferenceNode(node)) {
      const typeName = getTypeNameText(node.typeName)
      if (
        API_UNKNOWN_TYPE_NAMES.has(typeName) &&
        node.typeArguments?.some((arg) => arg.kind === ts.SyntaxKind.UnknownKeyword)
      ) {
        pushViolation(node.getStart(sourceFile), `${typeName}<unknown>`)
      }
    } else if (ts.isCallExpression(node)) {
      let callName = null
      const expr = node.expression
      if (
        ts.isPropertyAccessExpression(expr) &&
        ts.isIdentifier(expr.expression) &&
        API_HTTP_CLIENTS.has(expr.expression.text) &&
        API_HTTP_METHODS.has(expr.name.text)
      ) {
        callName = `${expr.expression.text}.${expr.name.text}`
      } else if (
        ts.isElementAccessExpression(expr) &&
        ts.isIdentifier(expr.expression) &&
        API_HTTP_CLIENTS.has(expr.expression.text) &&
        ts.isStringLiteral(expr.argumentExpression) &&
        API_HTTP_METHODS.has(expr.argumentExpression.text)
      ) {
        callName = `${expr.expression.text}.${expr.argumentExpression.text}`
      } else if (ts.isIdentifier(expr) && API_DIRECT_CALLS.has(expr.text)) {
        callName = expr.text
      }

      if (callName !== null) {
        const typeArgs = node.typeArguments
        if (!typeArgs || typeArgs.length === 0) {
          pushViolation(node.getStart(sourceFile), `${callName}(`)
        } else if (typeArgs.some((arg) => arg.kind === ts.SyntaxKind.UnknownKeyword)) {
          pushViolation(node.getStart(sourceFile), `${callName}<unknown>(`)
        }
      }
    }

    ts.forEachChild(node, visit)
  }

  visit(sourceFile)
  return violations
}

/**
 * 扫描接口层弱响应类型与裸调用（规则 5，仅 src/api/**）
 * @param {string} content - 文件内容
 * @param {string} filePath - 文件路径
 * @returns {Array<{ rule: string, file: string, line: number, match: string, content: string }>}
 */
export function scanApiUnknown(content, filePath = 'anonymous') {
  if (!isApiUnknownScope(filePath)) return []
  return collectApiUnknownViolations(content, filePath)
}

/**
 * 基于 TypeScript AST 收集规则 6（test-cast）违规
 * @param {string} content - 文件内容
 * @param {string} filePath - 文件路径
 * @returns {Array<{ rule: string, file: string, line: number, match: string, content: string }>}
 */
function collectTestCastViolations(content, filePath) {
  const violations = []
  const lines = content.split(/\r?\n/)
  const sourceFile = ts.createSourceFile(
    filePath,
    content,
    ts.ScriptTarget.Latest,
    true,
    resolveScriptKind(filePath)
  )

  function pushViolation(pos, match) {
    const line = sourceFile.getLineAndCharacterOfPosition(pos).line + 1
    violations.push({
      rule: 'test-cast',
      file: filePath,
      line,
      match,
      content: (lines[line - 1] ?? '').trim()
    })
  }

  function visit(node) {
    if (ts.isAsExpression(node)) {
      let inner = node.expression
      while (ts.isParenthesizedExpression(inner)) {
        inner = inner.expression
      }
      if (ts.isAsExpression(inner) && inner.type.kind === ts.SyntaxKind.UnknownKeyword) {
        pushViolation(inner.type.getStart(sourceFile), 'as unknown as')
      } else if (node.type.kind === ts.SyntaxKind.AnyKeyword) {
        pushViolation(node.type.getStart(sourceFile), 'as any')
      } else if (node.type.kind === ts.SyntaxKind.NeverKeyword) {
        pushViolation(node.type.getStart(sourceFile), 'as never')
      }
    } else if (node.kind === ts.SyntaxKind.AnyKeyword) {
      const isAsAnyType = node.parent && ts.isAsExpression(node.parent) && node.parent.type === node
      if (!isAsAnyType) {
        let match = 'any'
        if (node.parent && ts.isArrayTypeNode(node.parent) && node.parent.elementType === node) {
          match = 'any[]'
        } else if (
          node.parent &&
          (ts.isVariableDeclaration(node.parent) ||
            ts.isParameter(node.parent) ||
            ts.isPropertySignature(node.parent) ||
            ts.isPropertyDeclaration(node.parent) ||
            ts.isFunctionLike(node.parent))
        ) {
          match = ': any'
        }
        pushViolation(node.getStart(sourceFile), match)
      }
    }

    ts.forEachChild(node, visit)
  }

  visit(sourceFile)
  return violations
}

/**
 * 扫描测试目录暴力强转与 any 注解（规则 6，仅 tests/**，白名单仅限 helpers 与 2 份门禁自测文件）
 * @param {string} content - 文件内容
 * @param {string} filePath - 文件路径
 * @returns {Array<{ rule: string, file: string, line: number, match: string, content: string }>}
 */
export function scanTestCasts(content, filePath = 'anonymous') {
  if (!isTestCastScope(filePath)) return []
  return collectTestCastViolations(content, filePath)
}

/**
 * 计算 oa-api.ts 归一 LF 后的 SHA-256 指纹
 * @param {string} content - 文件内容
 * @returns {string} 64 位小写十六进制 SHA-256 指纹
 */
export function computeOaApiSha256(content) {
  const normalized = String(content).replace(/\r\n/g, '\n')
  return crypto.createHash('sha256').update(normalized, 'utf8').digest('hex')
}

/**
 * 收集规则 7（oa-api-tamper）违规：校验首部自动生成横幅与 SHA-256 指纹
 * @param {string} content - 文件内容
 * @param {string} filePath - 文件路径
 * @returns {Array<{ rule: string, file: string, line: number, match: string, content: string }>}
 */
function collectOaApiTamperViolations(content, filePath) {
  const violations = []
  const normalized = String(content).replace(/\r\n/g, '\n')
  const lines = normalized.split('\n')

  if (!normalized.startsWith(OA_API_GENERATED_BANNER)) {
    violations.push({
      rule: 'oa-api-tamper',
      file: filePath,
      line: 1,
      match: 'missing-generated-banner',
      content: (lines[0] ?? '').trim()
    })
  }

  const actualSha256 = computeOaApiSha256(normalized)
  if (actualSha256 !== OA_API_EXPECTED_SHA256) {
    violations.push({
      rule: 'oa-api-tamper',
      file: filePath,
      line: 1,
      match: `sha256-mismatch:${actualSha256.slice(0, 12)}`,
      content: `expected=${OA_API_EXPECTED_SHA256.slice(0, 12)} actual=${actualSha256.slice(0, 12)}`
    })
  }

  return violations
}

/**
 * 扫描自动生成接口类型文件是否被手工篡改（规则 7，仅 src/types/api/oa-api.ts）
 * @param {string} content - 文件内容
 * @param {string} filePath - 文件路径
 * @returns {Array<{ rule: string, file: string, line: number, match: string, content: string }>}
 */
export function scanOaApiTamper(content, filePath = OA_API_RELATIVE_PATH) {
  const projectPath = toProjectRelativePath(filePath)
  if (projectPath !== null && projectPath !== OA_API_RELATIVE_PATH) return []
  return collectOaApiTamperViolations(content, filePath)
}

/**
 * 按已归一的项目相对路径聚合防回退规则（规则 1～7）
 * @param {string} content - 文件内容
 * @param {string} filePath - 对外展示的文件路径
 * @param {string} scopePath - 用于作用域判断的项目相对路径
 * @returns {Array<{ rule: string, file: string, line: number, match: string, content: string }>}
 */
function scanFileContentWithScope(content, filePath, scopePath) {
  const normalizedScope = String(scopePath).replace(/\\/g, '/')
  const violations = []

  if (normalizedScope === OA_API_RELATIVE_PATH) {
    return collectOaApiTamperViolations(content, filePath)
  }

  if (normalizedScope.startsWith('tests/')) {
    if (isTestCastTargetRelativePath(normalizedScope)) {
      violations.push(...collectTestCastViolations(content, filePath))
    }
    return violations
  }

  if (WEAK_TYPE_SCOPE_PREFIXES.some((prefix) => normalizedScope.startsWith(prefix))) {
    violations.push(...collectWeakTypeViolations(content, filePath))
  }
  if (
    normalizedScope.startsWith(API_UNKNOWN_SCOPE_PREFIX) &&
    !normalizedScope.toLowerCase().endsWith('.vue')
  ) {
    violations.push(...collectApiUnknownViolations(content, filePath))
  }
  if (!normalizedScope.startsWith('src/')) {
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
 * 按文件路径作用域聚合防回退规则（规则 1～7）
 * @param {string} content - 文件内容
 * @param {string} filePath - 文件路径
 * @returns {Array<{ rule: string, file: string, line: number, match: string, content: string }>}
 */
export function scanFileContent(content, filePath = 'anonymous') {
  // 与 scanProjectHardening 扫描集保持一致：*.d.ts 声明文件不参与门禁
  if (String(filePath).replace(/\\/g, '/').toLowerCase().endsWith('.d.ts')) return []

  const projectPath = toProjectRelativePath(filePath)
  if (projectPath !== null) {
    return scanFileContentWithScope(content, filePath, projectPath)
  }

  const testPath = toTestRelativePath(filePath)
  if (testPath !== null) {
    return scanFileContentWithScope(content, filePath, testPath)
  }

  // 无项目路径信息（匿名内容/临时目录等）：按规则 1～5 扫描，供纯函数直测
  return [
    ...collectWeakTypeViolations(content, filePath),
    ...collectInlineDialogViolations(content, filePath),
    ...collectRawVHtmlViolations(content, filePath),
    ...collectGateBypassViolations(content, filePath),
    ...collectApiUnknownViolations(content, filePath)
  ]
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
 * 扫描指定工程的七项防回退门禁（src/**、tests/** 与 oa-api.ts）
 * @param {string} targetDir - 源码扫描目录（通常为 src）
 * @param {string} rootDir - 工程根目录
 * @returns {{ violations: Array<{ rule: string, file: string, line: number, match: string, content: string }>, scannedCount: number }}
 */
export function scanProjectHardening(targetDir, rootDir = path.resolve(targetDir, '..')) {
  if (!fs.existsSync(targetDir)) {
    return { violations: [], scannedCount: 0 }
  }

  const violations = []
  const resolvedTargetDir = path.resolve(targetDir)
  const resolvedRootDir = path.resolve(rootDir)
  const sourceFiles = walkSourceFiles(targetDir).filter((fullPath) => {
    const relFromRoot = path.relative(resolvedRootDir, fullPath).replace(/\\/g, '/')
    return relFromRoot !== OA_API_RELATIVE_PATH
  })

  for (const fullPath of sourceFiles) {
    const content = fs.readFileSync(fullPath, 'utf-8')
    const relPath = path.relative(process.cwd(), fullPath).replace(/\\/g, '/')
    const relFromRoot = path.relative(resolvedRootDir, fullPath).replace(/\\/g, '/')
    violations.push(...scanFileContentWithScope(content, relPath, relFromRoot))
  }

  // 规则 7：校验 src/types/api/oa-api.ts 首部横幅与 SHA-256 指纹
  const oaApiFullPath = path.resolve(resolvedRootDir, OA_API_RELATIVE_PATH)
  if (fs.existsSync(oaApiFullPath)) {
    const oaApiContent = fs.readFileSync(oaApiFullPath, 'utf-8')
    const oaApiRelPath = path.relative(process.cwd(), oaApiFullPath).replace(/\\/g, '/')
    violations.push(...collectOaApiTamperViolations(oaApiContent, oaApiRelPath))
  }

  // 规则 6：扫描 tests/** 暴力强转（排除白名单 tests/helpers/** 与 2 份门禁自测文件）
  const testsDir = path.resolve(resolvedRootDir, 'tests')
  let scannedTestCount = 0
  if (fs.existsSync(testsDir) && testsDir !== resolvedTargetDir) {
    const testFiles = walkSourceFiles(testsDir)
    for (const fullPath of testFiles) {
      const relFromRoot = path.relative(resolvedRootDir, fullPath).replace(/\\/g, '/')
      if (!isTestCastTargetRelativePath(relFromRoot)) continue
      scannedTestCount++
      const content = fs.readFileSync(fullPath, 'utf-8')
      const relPath = path.relative(process.cwd(), fullPath).replace(/\\/g, '/')
      violations.push(...collectTestCastViolations(content, relPath))
    }
  }

  return { violations, scannedCount: sourceFiles.length + scannedTestCount }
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
      `[check:hardening] 通过：未在 src/ 与 tests/ 中发现伪类型、内联弹窗、未净化 v-html、门禁绕过、API 弱类型、测试强转或 oa-api 篡改（共扫描 ${scannedCount} 个文件）。`
    )
    process.exit(0)
  }
}
