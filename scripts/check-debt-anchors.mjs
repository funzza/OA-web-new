import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

/** 参与债务锚点扫描的源码扩展名 */
export const SOURCE_EXTENSIONS = ['.ts', '.tsx', '.vue', '.js', '.jsx']

/** 自动生成的接口类型文件：不纳入扫描集 */
export const OA_API_RELATIVE_PATH = 'src/types/api/oa-api.ts'

/** 底层 HTTP 请求与流程工厂原语标识符 */
const DEFAULT_PRIMITIVE_CALLS = new Set([
  'uploadFiles',
  'downloadBlob',
  'downloadAndSaveBlob',
  'createFlowFormApi',
  'requestPreserving'
])

/** 底层 HTTP 客户端实例对象名 */
const DEFAULT_PRIMITIVE_OBJECTS = new Set(['http', 'httpClient'])

/** 原始行中出现的 @backend-debt / @security-debt 候选片段 */
const RAW_DEBT_TAG_PATTERN =
  /@(backend|security)-debt(?:\s*\([^()@\r\n]*\)?|\s+(?:BD|SEC)-[\w-]*|[^\s*/;,()]+)?/g

const STRICT_BACKEND_TAG_PATTERN = /^@backend-debt\(BD-(\d{3})\)$/
const STRICT_SECURITY_TAG_PATTERN = /^@security-debt\(SEC-(\d{3})\)$/

/** Markdown 表格首列精确锚点定义（排除 BD-001 ~ BD-014 等区间说明行） */
const TABLE_FIRST_COL_ANCHOR_PATTERN =
  /^\s*\|\s*(?:\*\*)?`?((?:BD|SEC)-(?!000)\d{3})`?(?:\*\*)?\s*\|/

/** Markdown 标题精确单条锚点定义（排除标题中的区间说明如 BD-001 ~ BD-099） */
const HEADING_ANCHOR_PATTERN =
  /^#{2,6}\s+(?:(?:\d+\.)+\d*\s+)?(?:\*\*)?\[?`?((?:BD|SEC)-(?!000)\d{3})`?\]?(?:\*\*)?(?=\s*$|[\s:：\-—（(])(?!\s*[~～\-—至到]\s*(?:(?:BD|SEC)-)?\d{3})/

const HTTP_VERBS = new Set([
  'GET',
  'POST',
  'PUT',
  'DELETE',
  'PATCH',
  'HEAD',
  'OPTIONS',
  'ALL',
  'Critical',
  'High',
  'Medium',
  'Low'
])

/**
 * 归一化为相对工程根的 POSIX 路径；无法归一时回退提取 src/ 段
 * @param {string} filePath - 文件路径
 * @param {string} [rootDir] - 工程根目录
 * @returns {string} POSIX 相对路径
 */
function toNormalizedRelPath(filePath, rootDir) {
  if (rootDir && path.isAbsolute(filePath)) {
    return path.relative(rootDir, filePath).replace(/\\/g, '/')
  }
  const normalized = String(filePath).replace(/\\/g, '/').replace(/^\.\//, '')
  const srcIdx = normalized.lastIndexOf('/src/')
  if (srcIdx !== -1) return normalized.slice(srcIdx + 1)
  return normalized
}

/**
 * 解析 src/ 下具体文件允许使用的模块专属号段（100~699）
 * 对齐 docs/FINAL-HARDENING-MASTER-PLAN.md §二 子目录号段分配表
 * @param {string} relPath - 相对工程根的 POSIX 路径（如 src/api/flow/holiday.ts）
 * @returns {Array<[number, number]>} 允许的闭区间列表
 */
export function resolveAllowedModuleRanges(relPath) {
  const norm = String(relPath).replace(/\\/g, '/').replace(/^\.\//, '')

  if (norm === 'src/api/index.ts') return [[100, 199]]
  if (norm === 'src/api/file-url.ts' || norm.startsWith('src/api/file/')) return [[160, 169]]
  if (norm.startsWith('src/api/sys/')) return [[100, 119]]
  if (norm.startsWith('src/api/system/')) return [[120, 149]]
  if (norm.startsWith('src/api/staff/')) return [[150, 159]]
  if (norm.startsWith('src/api/msg/') || norm.startsWith('src/api/home/')) return [[170, 179]]
  if (norm.startsWith('src/api/profile-entrust/')) return [[180, 184]]
  if (norm.startsWith('src/api/info/')) return [[185, 192]]
  if (norm.startsWith('src/api/signature/')) return [[193, 199]]

  if (
    norm === 'src/api/flow/holiday.ts' ||
    norm === 'src/api/flow/reimburse.ts' ||
    norm.startsWith('src/api/flow/holiday/') ||
    norm.startsWith('src/api/flow/reimburse/')
  ) {
    return [[250, 264]]
  }
  if (norm.startsWith('src/api/flow/admin-general/')) return [[265, 279]]
  if (
    norm.startsWith('src/api/flow/admin-seal-licence/') ||
    norm.startsWith('src/api/flow/contract-manage/')
  ) {
    return [[280, 299]]
  }
  if (norm.startsWith('src/api/flow/publish-info/')) return [[300, 314]]
  if (norm.startsWith('src/api/flow/hr-attendance/')) return [[315, 329]]
  if (norm.startsWith('src/api/flow/hr-staff/')) return [[330, 349]]
  if (norm.startsWith('src/api/flow/fin-expense/')) return [[350, 369]]
  if (norm.startsWith('src/api/flow/project-bid/')) return [[370, 399]]
  if (/^src\/api\/flow\/[^/]+$/.test(norm) || norm.startsWith('src/flow/')) return [[200, 249]]

  if (/^src\/api\/project\/core(?:\/|[^/]*$)/.test(norm)) return [[400, 429]]
  if (/^src\/api\/project\/ledger(?:\/|[^/]*$)/.test(norm)) return [[430, 449]]
  if (/^src\/api\/project\/(?:contract|build)(?:\/|[^/]*$)/.test(norm)) return [[450, 469]]
  if (norm.startsWith('src/api/bid-detection/')) return [[470, 499]]

  if (/^src\/api\/crm\/hr(?:\/|[^/]*$)/.test(norm)) return [[500, 524]]
  if (/^src\/api\/crm\/attendance(?:\/|[^/]*$)/.test(norm)) return [[525, 539]]
  if (norm.startsWith('src/api/licence/')) return [[540, 554]]
  if (norm.startsWith('src/api/car-qual/')) return [[555, 564]]
  if (norm.startsWith('src/api/drp-material/')) return [[565, 579]]
  if (norm.startsWith('src/api/financial/')) return [[580, 589]]
  if (norm.startsWith('src/api/administrator/') || norm.startsWith('src/api/management/')) {
    return [[590, 599]]
  }

  if (norm.startsWith('src/api/stat/')) return [[600, 624]]
  if (norm.startsWith('src/api/performance-v1/')) return [[625, 649]]
  if (norm.startsWith('src/api/performance-v2-settings/')) return [[650, 669]]
  if (norm.startsWith('src/api/performance-v2-eval/')) return [[670, 684]]
  if (norm.startsWith('src/api/performance-v2-hr/')) return [[685, 699]]

  // src/modules/** 兼容对应模块专属号段
  if (norm.startsWith('src/modules/auth/'))
    return [
      [100, 119],
      [150, 159]
    ]
  if (norm.startsWith('src/modules/home/')) return [[170, 179]]
  if (norm.startsWith('src/modules/personal/'))
    return [
      [100, 119],
      [160, 179]
    ]
  if (norm.startsWith('src/modules/profile-entrust/')) return [[180, 184]]
  if (norm.startsWith('src/modules/info/'))
    return [
      [170, 179],
      [185, 192]
    ]
  if (norm.startsWith('src/modules/signature/')) return [[193, 199]]
  if (/^src\/modules\/system\/(?:user|dict|menu)\//.test(norm)) return [[100, 119]]
  if (norm.startsWith('src/modules/system/org/'))
    return [
      [100, 119],
      [150, 159]
    ]
  if (/^src\/modules\/system\/(?:role-auth|ent-config|audit-bid)\//.test(norm)) return [[120, 149]]
  if (norm.startsWith('src/modules/system/')) return [[100, 149]]

  if (/^src\/modules\/flow\/(?:center|fm-config|engine-manage)\//.test(norm)) return [[200, 249]]
  if (/^src\/modules\/flow\/(?:holiday|reimburse)\//.test(norm)) return [[250, 264]]
  if (norm.startsWith('src/modules/flow/admin-general/')) return [[265, 279]]
  if (
    norm.startsWith('src/modules/flow/admin-seal-licence/') ||
    norm.startsWith('src/modules/flow/contract-manage/')
  ) {
    return [[280, 299]]
  }
  if (norm.startsWith('src/modules/flow/publish-info/')) return [[300, 314]]
  if (norm.startsWith('src/modules/flow/hr-attendance/')) return [[315, 329]]
  if (norm.startsWith('src/modules/flow/hr-staff/')) return [[330, 349]]
  if (norm.startsWith('src/modules/flow/fin-expense/')) return [[350, 369]]
  if (norm.startsWith('src/modules/flow/project-bid/')) return [[370, 399]]

  if (norm.startsWith('src/modules/project-core/')) return [[400, 429]]
  if (norm.startsWith('src/modules/project-ledger/')) return [[430, 449]]
  if (norm.startsWith('src/modules/project-contract/')) return [[450, 469]]
  if (norm.startsWith('src/modules/bid-detection/')) return [[470, 499]]
  if (norm.startsWith('src/modules/crm-hr/')) return [[500, 524]]
  if (norm.startsWith('src/modules/crm-attendance/')) return [[525, 539]]
  if (norm.startsWith('src/modules/licence/')) return [[540, 554]]
  if (norm.startsWith('src/modules/car-qual/')) return [[555, 564]]
  if (norm.startsWith('src/modules/drp-material/')) return [[565, 579]]
  if (norm.startsWith('src/modules/financial/')) return [[580, 589]]
  if (norm.startsWith('src/modules/administrator/') || norm.startsWith('src/modules/management/')) {
    return [[590, 599]]
  }
  if (norm.startsWith('src/modules/stat/')) return [[600, 624]]
  if (norm.startsWith('src/modules/performance-v1/')) return [[625, 649]]
  if (norm.startsWith('src/modules/performance-v2-settings/')) return [[650, 669]]
  if (norm.startsWith('src/modules/performance-v2-eval/')) return [[670, 684]]
  if (norm.startsWith('src/modules/performance-v2-hr/')) return [[685, 699]]
  if (norm.startsWith('src/modules/performance-shared/')) return [[625, 699]]

  return []
}

/**
 * 判断合法锚点编号在指定源码路径下是否处于允许号段内
 * @param {string} anchorId - 如 BD-001 或 SEC-250
 * @param {string} relPath - 相对工程根路径
 * @returns {boolean} 是否未越界
 */
export function isAnchorInAllowedRange(anchorId, relPath) {
  const match = /^(?:BD|SEC)-(\d{3})$/.exec(anchorId)
  if (!match) return false
  const num = Number(match[1])
  if (num <= 0 || num >= 700) return false
  if (num <= 99) return true
  const ranges = resolveAllowedModuleRanges(relPath)
  return ranges.some(([min, max]) => num >= min && num <= max)
}

/**
 * 扫描单份源码内容中的 @backend-debt / @security-debt 语法与子目录号段归属
 * @param {string} content - 文件文本
 * @param {string} filePath - 文件路径
 * @param {string} [rootDir] - 工程根目录
 */
export function scanSourceAnchorsInContent(content, filePath, rootDir) {
  const relPath = toNormalizedRelPath(filePath, rootDir)
  if (relPath.toLowerCase().endsWith('.d.ts') || relPath === OA_API_RELATIVE_PATH) {
    return { references: [], violations: [] }
  }

  const references = []
  const violations = []
  const lines = content.split(/\r?\n/)

  for (let index = 0; index < lines.length; index++) {
    const rawLine = lines[index]
    const lineNum = index + 1
    RAW_DEBT_TAG_PATTERN.lastIndex = 0
    let match
    while ((match = RAW_DEBT_TAG_PATTERN.exec(rawLine)) !== null) {
      const token = match[0]
      const kind = match[1]
      const strictMatch =
        kind === 'backend'
          ? STRICT_BACKEND_TAG_PATTERN.exec(token)
          : STRICT_SECURITY_TAG_PATTERN.exec(token)

      if (!strictMatch || strictMatch[1] === '000') {
        violations.push({
          rule: 'invalid-syntax',
          file: relPath,
          line: lineNum,
          match: token,
          content: rawLine.trim()
        })
        continue
      }

      const digits = strictMatch[1]
      const prefix = kind === 'backend' ? 'BD' : 'SEC'
      const id = `${prefix}-${digits}`
      const num = Number(digits)

      if (!isAnchorInAllowedRange(id, relPath)) {
        violations.push({
          rule: 'range-out-of-bounds',
          file: relPath,
          line: lineNum,
          match: id,
          content: rawLine.trim()
        })
        continue
      }

      references.push({
        id,
        prefix,
        num,
        file: relPath,
        line: lineNum,
        match: token,
        content: rawLine.trim()
      })
    }
  }

  return { references, violations }
}

/**
 * 从表格单元格中提取登记的导出请求函数或 *FlowApi 标识符（排除 URL 路径与 HTTP 动词）
 * @param {string} cell - 单个 Markdown 表格单元格内容
 * @param {Set<string>} target - 标识符收集集合
 */
function extractIdentifiersFromTableCell(cell, target) {
  const trimmed = cell.trim()
  if (!trimmed) return

  let hasBacktick = false
  const backtickPattern = /`([^`]+)`/g
  let spanMatch
  while ((spanMatch = backtickPattern.exec(trimmed)) !== null) {
    hasBacktick = true
    const inner = spanMatch[1].trim()
    if (
      !inner ||
      inner.startsWith('/') ||
      inner.startsWith('http:') ||
      inner.startsWith('https:') ||
      /^(?:GET|POST|PUT|DELETE|PATCH|ALL|HEAD|OPTIONS)\s+/i.test(inner)
    ) {
      continue
    }

    const qualified = /\.ts(?:#|::|:)([A-Za-z_$][\w$]*)$/.exec(inner)
    if (qualified) {
      target.add(qualified[1])
      continue
    }

    const parts = inner.split(/\s*[,、]\s*/)
    for (const part of parts) {
      const single = /^([A-Za-z_$][\w$]*)(?:<[^>]*>)?(?:\([^)]*\))?$/.exec(part.trim())
      if (single && !HTTP_VERBS.has(single[1])) {
        target.add(single[1])
      }
    }
  }

  if (!hasBacktick) {
    const plain = /^(?:\*\*)?([A-Za-z_$][\w$]*)(?:\([^)]*\))?(?:\*\*)?$/.exec(trimmed)
    if (plain && !HTTP_VERBS.has(plain[1])) {
      target.add(plain[1])
    }
  }
}

/**
 * 从单份 Markdown 台账或底稿中提取锚点定义（表格首列或标题）、同文档重号违规与已登记 API 标识符
 * 说明：允许同一文档中存在「1 条总览表行 + 1 条详述标题」配对（如 phase0 安全审计报告的 SEC-001~SEC-039），
 * 若同一锚点在同一文档内出现 2 条及以上表格行或 2 条及以上标题定义，则记为 duplicate-anchor。
 * @param {string} content - Markdown 文本
 * @param {string} filePath - 文档相对路径
 * @param {{ extractApis?: boolean }} [options] - 提取选项
 */
export function extractDocDefinitionsAndApis(content, filePath, options = {}) {
  const { extractApis = false } = options
  const definitions = new Map()
  const seenTableAnchors = new Map()
  const seenHeadingAnchors = new Map()
  const duplicates = []
  const registeredApis = new Set()
  const lines = content.split(/\r?\n/)
  let inFence = false

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]
    const trimmed = line.trim()

    if (/^(?:```|~~~)/.test(trimmed)) {
      inFence = !inFence
      continue
    }
    if (inFence) continue

    const tableMatch = TABLE_FIRST_COL_ANCHOR_PATTERN.exec(line)
    const headingMatch = tableMatch ? null : HEADING_ANCHOR_PATTERN.exec(line)
    const anchorMatch = tableMatch || headingMatch
    if (anchorMatch) {
      const id = anchorMatch[1]
      const entry = {
        id,
        file: filePath,
        line: index + 1,
        content: trimmed
      }
      const sameKindMap = tableMatch ? seenTableAnchors : seenHeadingAnchors
      if (sameKindMap.has(id)) {
        const first = sameKindMap.get(id)
        duplicates.push({
          rule: 'duplicate-anchor',
          file: filePath,
          line: index + 1,
          match: id,
          content: `${trimmed}（与同文档 ${first.file}:${first.line} 重复定义）`
        })
      } else {
        sameKindMap.set(id, entry)
      }
      if (!definitions.has(id)) {
        definitions.set(id, entry)
      }
    }

    if (extractApis && /^\s*\|.*\|/.test(line) && !/^[\s|:-]+$/.test(trimmed)) {
      const cells = line.split('|').slice(1, -1)
      for (const cell of cells) {
        extractIdentifiersFromTableCell(cell, registeredApis)
      }
    }
  }

  return { definitions, registeredApis, duplicates }
}

/**
 * 推导单份 phase1-bd-draft-*.md 覆盖的模块 BD 号段范围
 * @param {string} fileName - 底稿文件名
 * @param {Iterable<string>} definedIds - 该底稿内实际定义的锚点集合
 * @returns {Array<[number, number]>} 覆盖区间
 */
function inferDraftCoveredRanges(fileName, definedIds) {
  const ranges = []
  const stem = fileName.replace(/^phase1-bd-draft-/i, '').replace(/\.md$/i, '')
  const numTokens = (stem.match(/\b\d{3}\b/g) || []).map((t) => Number(t))

  if (numTokens.length === 2 && numTokens[0] < numTokens[1] && numTokens[1] % 100 !== 0) {
    ranges.push([numTokens[0], numTokens[1]])
    return ranges
  }

  for (const num of numTokens) {
    if (num === 100) ranges.push([100, 199])
    else if (num === 200) ranges.push([200, 399])
    else if (num === 300) ranges.push([300, 399])
    else if (num === 400) ranges.push([400, 499])
    else if (num === 500) ranges.push([500, 599])
    else if (num === 600) ranges.push([600, 699])
    else if (num >= 100 && num <= 699) {
      const century = Math.floor(num / 100) * 100
      ranges.push(century === 200 || century === 300 ? [200, 399] : [century, century + 99])
    }
  }

  if (ranges.length === 0) {
    for (const id of definedIds) {
      const m = /^BD-([1-6]\d{2})$/.exec(id)
      if (!m) continue
      const n = Number(m[1])
      if (n >= 200 && n <= 399) ranges.push([200, 399])
      else {
        const century = Math.floor(n / 100) * 100
        ranges.push([century, century + 99])
      }
    }
  }

  return ranges
}

/**
 * 剥离括号、as 与 satisfies 包装表达式，返回底层核心节点
 * @param {import('typescript').Expression} node
 */
function unwrapExpression(node) {
  let curr = node
  while (
    ts.isParenthesizedExpression(curr) ||
    ts.isAsExpression(curr) ||
    ts.isSatisfiesExpression(curr)
  ) {
    curr = curr.expression
  }
  return curr
}

/**
 * 在同文件声明表内运行传递闭包推导（支持本地 helper 与跨模块已识别请求调用）
 * @param {Map<string, object>} declarations
 * @param {Set<string>} [externalRequestLocals]
 * @param {Set<string>} [externalRequestMembers]
 * @returns {boolean} 是否产生新增命中
 */
function propagateIntraFileHits(
  declarations,
  externalRequestLocals = new Set(),
  externalRequestMembers = new Set()
) {
  let anyNewHit = false
  let changed = true
  while (changed) {
    changed = false
    for (const item of declarations.values()) {
      if (item.directHit || item.transitiveHit) continue
      let hit = false
      for (const dep of item.deps) {
        if (externalRequestLocals.has(dep)) {
          hit = true
          break
        }
        const depDecl = declarations.get(dep)
        if (depDecl && (depDecl.directHit || depDecl.transitiveHit)) {
          hit = true
          break
        }
      }
      if (!hit && externalRequestMembers.size > 0) {
        for (const memberDep of item.memberDeps) {
          if (externalRequestMembers.has(memberDep)) {
            hit = true
            break
          }
        }
      }
      if (hit) {
        item.transitiveHit = true
        changed = true
        anyNewHit = true
      }
    }
  }
  return anyNewHit
}

/**
 * 解析单份 src/api/ .ts 模块的 AST 声明、跨模块值导入与桶重导出信息
 * @param {string} content - TS 源码
 * @param {string} filePath - 相对路径
 */
function parseApiModuleAst(content, filePath) {
  const sf = ts.createSourceFile(filePath, content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const primitiveCalls = new Set(DEFAULT_PRIMITIVE_CALLS)
  const primitiveObjects = new Set(DEFAULT_PRIMITIVE_OBJECTS)
  const apiImports = []
  const reExports = []

  for (const stmt of sf.statements) {
    if (!ts.isImportDeclaration(stmt) || !ts.isStringLiteral(stmt.moduleSpecifier)) continue
    if (stmt.importClause?.isTypeOnly) continue
    const spec = stmt.moduleSpecifier.text
    const isHttpOrFactory =
      spec === '@/core/http' ||
      spec.startsWith('@/core/http/') ||
      spec === '@/api/flow/form-factory' ||
      spec.endsWith('/form-factory')

    const named = stmt.importClause?.namedBindings
    if (isHttpOrFactory) {
      if (named && ts.isNamedImports(named)) {
        for (const el of named.elements) {
          if (el.isTypeOnly) continue
          const importedName = (el.propertyName ?? el.name).text
          const localName = el.name.text
          if (DEFAULT_PRIMITIVE_CALLS.has(importedName)) primitiveCalls.add(localName)
          if (DEFAULT_PRIMITIVE_OBJECTS.has(importedName)) primitiveObjects.add(localName)
        }
      }
      continue
    }

    const isIntraApiImport =
      spec.startsWith('@/api/') || spec.startsWith('./') || spec.startsWith('../')
    if (!isIntraApiImport || !named) continue

    if (ts.isNamedImports(named)) {
      for (const el of named.elements) {
        if (el.isTypeOnly) continue
        apiImports.push({
          kind: 'named',
          localName: el.name.text,
          importedName: (el.propertyName ?? el.name).text,
          targetSpec: spec
        })
      }
    } else if (ts.isNamespaceImport(named)) {
      apiImports.push({
        kind: 'namespace',
        localName: named.name.text,
        targetSpec: spec
      })
    }
  }

  const declarations = new Map()
  const lines = content.split(/\r?\n/)

  function analyzeNodeCalls(rootNode) {
    let directHit = false
    const deps = new Set()
    const memberDeps = new Set()

    function visit(node) {
      if (ts.isCallExpression(node)) {
        const expr = node.expression
        if (ts.isIdentifier(expr)) {
          if (primitiveCalls.has(expr.text)) directHit = true
          else deps.add(expr.text)
        } else if (ts.isPropertyAccessExpression(expr) && ts.isIdentifier(expr.expression)) {
          const objName = expr.expression.text
          if (primitiveObjects.has(objName)) directHit = true
          else {
            deps.add(objName)
            memberDeps.add(`${objName}.${expr.name.text}`)
          }
        } else if (ts.isElementAccessExpression(expr) && ts.isIdentifier(expr.expression)) {
          const objName = expr.expression.text
          if (primitiveObjects.has(objName)) directHit = true
          else deps.add(objName)
        }
      }
      ts.forEachChild(node, visit)
    }

    visit(rootNode)
    return { directHit, deps, memberDeps }
  }

  function getLineInfo(node) {
    const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf))
    const rawLine = lines[line] ?? ''
    return { line: line + 1, content: rawLine.trim() }
  }

  for (const stmt of sf.statements) {
    const isExported = Boolean(
      ts.canHaveModifiers(stmt) &&
      ts.getModifiers(stmt)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
    )

    if (ts.isFunctionDeclaration(stmt) && stmt.name && stmt.body) {
      const info = analyzeNodeCalls(stmt.body)
      const loc = getLineInfo(stmt)
      declarations.set(stmt.name.text, {
        localName: stmt.name.text,
        exportNames: isExported ? [stmt.name.text] : [],
        kind: 'function',
        isCallableOrFlowInstance: true,
        directHit: info.directHit,
        transitiveHit: false,
        deps: info.deps,
        memberDeps: info.memberDeps,
        line: loc.line,
        content: loc.content
      })
    } else if (ts.isVariableStatement(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        if (!ts.isIdentifier(decl.name) || !decl.initializer) continue
        const init = unwrapExpression(decl.initializer)
        const info = analyzeNodeCalls(decl.initializer)
        const isFnExpr = ts.isArrowFunction(init) || ts.isFunctionExpression(init)
        const isCallInit = ts.isCallExpression(init)
        const loc = getLineInfo(decl)
        declarations.set(decl.name.text, {
          localName: decl.name.text,
          exportNames: isExported ? [decl.name.text] : [],
          kind: isFnExpr ? 'function' : 'flow-api',
          isCallableOrFlowInstance: isFnExpr || isCallInit || decl.name.text.endsWith('FlowApi'),
          directHit: info.directHit,
          transitiveHit: false,
          deps: info.deps,
          memberDeps: info.memberDeps,
          line: loc.line,
          content: loc.content
        })
      }
    } else if (ts.isExportDeclaration(stmt) && !stmt.isTypeOnly) {
      if (!stmt.moduleSpecifier) {
        if (stmt.exportClause && ts.isNamedExports(stmt.exportClause)) {
          for (const el of stmt.exportClause.elements) {
            if (el.isTypeOnly) continue
            const localName = (el.propertyName ?? el.name).text
            const existing = declarations.get(localName)
            if (existing && !existing.exportNames.includes(el.name.text)) {
              existing.exportNames.push(el.name.text)
            }
          }
        }
      } else if (ts.isStringLiteral(stmt.moduleSpecifier)) {
        const targetSpec = stmt.moduleSpecifier.text
        if (!stmt.exportClause) {
          reExports.push({ kind: 'star', targetSpec })
        } else if (ts.isNamedExports(stmt.exportClause)) {
          for (const el of stmt.exportClause.elements) {
            if (el.isTypeOnly) continue
            reExports.push({
              kind: 'named',
              targetSpec,
              importedName: (el.propertyName ?? el.name).text,
              exportedName: el.name.text
            })
          }
        }
      }
    }
  }

  propagateIntraFileHits(declarations)
  return { file: filePath, declarations, apiImports, reExports }
}

/**
 * 从已解析的模块声明表中收集对外导出的请求函数与 *FlowApi 实例
 * @param {{ file: string, declarations: Map<string, object> }} parsedModule
 */
function collectModuleRequestExports(parsedModule) {
  const results = []
  for (const item of parsedModule.declarations.values()) {
    if (item.exportNames.length === 0) continue
    if (!item.isCallableOrFlowInstance) continue
    if (!item.directHit && !item.transitiveHit) continue

    for (const exportName of item.exportNames) {
      results.push({
        name: exportName,
        kind: item.kind,
        file: parsedModule.file,
        line: item.line,
        content: item.content
      })
    }
  }
  return results
}

/**
 * 将 src/api/ 内的相对或 @/api/ 模块说明符解析为归一化模块路径
 * @param {string} fromRelPath
 * @param {string} spec
 * @param {Map<string, object>} moduleMap
 * @returns {string | null}
 */
function resolveApiModulePath(fromRelPath, spec, moduleMap) {
  let rawBase
  if (spec.startsWith('@/api/')) {
    rawBase = `src/${spec.slice(2)}`
  } else if (spec.startsWith('./') || spec.startsWith('../')) {
    rawBase = path.posix.normalize(path.posix.join(path.posix.dirname(fromRelPath), spec))
  } else {
    return null
  }

  if (rawBase !== 'src/api' && !rawBase.startsWith('src/api/')) return null
  if (rawBase.endsWith('.ts') && moduleMap.has(rawBase)) return rawBase
  const withoutTs = rawBase.replace(/\.ts$/i, '')
  if (moduleMap.has(`${withoutTs}.ts`)) return `${withoutTs}.ts`
  if (moduleMap.has(`${withoutTs}/index.ts`)) return `${withoutTs}/index.ts`
  return null
}

/**
 * 使用 TypeScript AST 静态解析单份 src/api/ 下 .ts 文件中的导出请求函数与 *FlowApi 实例
 * @param {string} content - TS 源码
 * @param {string} filePath - 相对路径
 */
export function extractApiRequestExportsFromSource(content, filePath) {
  const parsed = parseApiModuleAst(content, filePath)
  return collectModuleRequestExports(parsed)
}

/**
 * 跨文件模块图传递闭包解析：识别直接调用底层 HTTP/工厂以及跨文件委托其他 src/api/ 请求函数的薄封装导出
 * @param {Array<{ file: string, content: string }>} fileEntries - src/api/ 下全部 .ts 模块
 */
export function extractApiRequestExportsFromFiles(fileEntries) {
  const moduleMap = new Map()
  const exportedRequestNames = new Map()

  for (const entry of fileEntries) {
    const parsed = parseApiModuleAst(entry.content, entry.file)
    moduleMap.set(entry.file, parsed)
    const names = new Set()
    for (const exp of collectModuleRequestExports(parsed)) {
      names.add(exp.name)
    }
    exportedRequestNames.set(entry.file, names)
  }

  let changed = true
  while (changed) {
    changed = false

    for (const [relPath, parsed] of moduleMap.entries()) {
      const ownNames = exportedRequestNames.get(relPath)

      for (const reExp of parsed.reExports) {
        const targetPath = resolveApiModulePath(relPath, reExp.targetSpec, moduleMap)
        if (!targetPath) continue
        const targetNames = exportedRequestNames.get(targetPath)
        if (!targetNames) continue

        if (reExp.kind === 'star') {
          for (const name of targetNames) {
            if (!ownNames.has(name)) {
              ownNames.add(name)
              changed = true
            }
          }
        } else if (targetNames.has(reExp.importedName) && !ownNames.has(reExp.exportedName)) {
          ownNames.add(reExp.exportedName)
          changed = true
        }
      }

      const externalRequestLocals = new Set()
      const externalRequestMembers = new Set()
      for (const imp of parsed.apiImports) {
        const targetPath = resolveApiModulePath(relPath, imp.targetSpec, moduleMap)
        if (!targetPath) continue
        const targetNames = exportedRequestNames.get(targetPath)
        if (!targetNames || targetNames.size === 0) continue

        if (imp.kind === 'named') {
          if (targetNames.has(imp.importedName)) {
            externalRequestLocals.add(imp.localName)
          }
        } else if (imp.kind === 'namespace') {
          for (const name of targetNames) {
            externalRequestMembers.add(`${imp.localName}.${name}`)
          }
        }
      }

      if (externalRequestLocals.size > 0 || externalRequestMembers.size > 0) {
        const hitNew = propagateIntraFileHits(
          parsed.declarations,
          externalRequestLocals,
          externalRequestMembers
        )
        if (hitNew) {
          for (const exp of collectModuleRequestExports(parsed)) {
            if (!ownNames.has(exp.name)) {
              ownNames.add(exp.name)
              changed = true
            }
          }
        }
      }
    }
  }

  const allExports = []
  for (const parsed of moduleMap.values()) {
    allExports.push(...collectModuleRequestExports(parsed))
  }
  return allExports
}

function walkFiles(dirPath, predicate) {
  const results = []
  function walk(current) {
    if (!fs.existsSync(current)) return
    const entries = fs.readdirSync(current, { withFileTypes: true })
    for (const entry of entries) {
      const fullPath = path.join(current, entry.name)
      if (entry.isDirectory()) {
        walk(fullPath)
      } else if (entry.isFile() && predicate(fullPath, entry.name)) {
        results.push(fullPath)
      }
    }
  }
  walk(dirPath)
  return results.sort()
}

/**
 * 收集工程内全部安全/重写台账定义、台账侧越界/重号违规、已落盘底稿覆盖区间与已登记接口标识符
 * @param {string} rootDir - 工程根目录
 */
function collectLedgerState(rootDir) {
  const allDefinedAnchors = new Map()
  const moduleDraftBdAnchors = new Map()
  const registeredApiIdentifiers = new Set()
  const coveredDraftBdRanges = []
  const ledgerViolations = []

  // 同级台账内严禁跨文档重号：
  // 1) checklistScopeAnchors：Phase 0 安全审计底表 + Phase 1 分批底稿 phase1-bd-draft-*.md
  // 2) handbookScopeAnchors：Phase 4 第 4 册安全活文档 04-*.md + 第 6 册后端重写蓝图 06-*.md
  const checklistScopeAnchors = new Map()
  const handbookScopeAnchors = new Map()

  function mergeDefinitions(defs, duplicates, scopeMap, intoModuleDraft = false) {
    ledgerViolations.push(...duplicates)
    for (const [id, info] of defs.entries()) {
      const idMatch = /^(?:BD|SEC)-(\d{3})$/.exec(id)
      const num = idMatch ? Number(idMatch[1]) : 0
      if (num >= 700) {
        ledgerViolations.push({
          rule: 'range-out-of-bounds',
          file: info.file,
          line: info.line,
          match: id,
          content: `${info.content}（台账锚点编号超出合法上限 001~699）`
        })
      }

      if (scopeMap.has(id)) {
        const first = scopeMap.get(id)
        ledgerViolations.push({
          rule: 'duplicate-anchor',
          file: info.file,
          line: info.line,
          match: id,
          content: `${info.content}（与同级台账 ${first.file}:${first.line} 重号）`
        })
      } else {
        scopeMap.set(id, info)
      }

      if (!allDefinedAnchors.has(id)) {
        allDefinedAnchors.set(id, info)
      }
      if (intoModuleDraft && /^BD-[1-9]\d{2}$/.test(id) && !moduleDraftBdAnchors.has(id)) {
        moduleDraftBdAnchors.set(id, info)
      }
    }
  }

  // 1. Phase 0 安全审计与全局 BD 底表
  const phase0AuditPath = path.join(
    rootDir,
    'docs',
    'checklists',
    'phase0-fullstack-security-audit.md'
  )
  if (fs.existsSync(phase0AuditPath)) {
    const rel = path.relative(rootDir, phase0AuditPath).replace(/\\/g, '/')
    const { definitions, duplicates } = extractDocDefinitionsAndApis(
      fs.readFileSync(phase0AuditPath, 'utf-8'),
      rel
    )
    mergeDefinitions(definitions, duplicates, checklistScopeAnchors, false)
  }

  // 2. Phase 4 第 4 册安全活文档 docs/handbook/04-*.md（兼容单文件或子目录）
  const handbookDir = path.join(rootDir, 'docs', 'handbook')
  if (fs.existsSync(handbookDir)) {
    const secEntries = fs
      .readdirSync(handbookDir, { withFileTypes: true })
      .filter((e) => e.name.startsWith('04-'))
      .sort((a, b) => a.name.localeCompare(b.name))
    for (const entry of secEntries) {
      const target = path.join(handbookDir, entry.name)
      const mdFiles = entry.isDirectory()
        ? walkFiles(target, (_f, name) => name.toLowerCase().endsWith('.md'))
        : entry.isFile() && entry.name.toLowerCase().endsWith('.md')
          ? [target]
          : []
      for (const full of mdFiles) {
        const rel = path.relative(rootDir, full).replace(/\\/g, '/')
        const { definitions, duplicates } = extractDocDefinitionsAndApis(
          fs.readFileSync(full, 'utf-8'),
          rel
        )
        mergeDefinitions(definitions, duplicates, handbookScopeAnchors, false)
      }
    }
  }

  // 3. Phase 1 分批底稿 docs/checklists/phase1-bd-draft-*.md
  const checklistsDir = path.join(rootDir, 'docs', 'checklists')
  if (fs.existsSync(checklistsDir)) {
    const draftEntries = fs
      .readdirSync(checklistsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && /^phase1-bd-draft-.*\.md$/i.test(e.name))
      .sort((a, b) => a.name.localeCompare(b.name))

    for (const entry of draftEntries) {
      const full = path.join(checklistsDir, entry.name)
      const rel = path.relative(rootDir, full).replace(/\\/g, '/')
      const { definitions, registeredApis, duplicates } = extractDocDefinitionsAndApis(
        fs.readFileSync(full, 'utf-8'),
        rel,
        { extractApis: true }
      )
      mergeDefinitions(definitions, duplicates, checklistScopeAnchors, true)
      for (const ident of registeredApis) registeredApiIdentifiers.add(ident)
      coveredDraftBdRanges.push(...inferDraftCoveredRanges(entry.name, definitions.keys()))
    }
  }

  // 4. Phase 4 第 6 册后端重写蓝图 docs/handbook/06-backend-blueprint/*.md（兼容 06-*.md）
  if (fs.existsSync(handbookDir)) {
    const blueprintDir = path.join(handbookDir, '06-backend-blueprint')
    const blueprintFiles = walkFiles(blueprintDir, (_f, name) => name.toLowerCase().endsWith('.md'))
    for (const entry of fs.readdirSync(handbookDir, { withFileTypes: true })) {
      if (entry.isFile() && /^06-.*\.md$/i.test(entry.name)) {
        blueprintFiles.push(path.join(handbookDir, entry.name))
      }
    }
    if (blueprintFiles.length > 0) {
      coveredDraftBdRanges.push([100, 699])
    }
    for (const full of blueprintFiles.sort()) {
      const rel = path.relative(rootDir, full).replace(/\\/g, '/')
      const { definitions, registeredApis, duplicates } = extractDocDefinitionsAndApis(
        fs.readFileSync(full, 'utf-8'),
        rel,
        { extractApis: true }
      )
      mergeDefinitions(definitions, duplicates, handbookScopeAnchors, true)
      for (const ident of registeredApis) registeredApiIdentifiers.add(ident)
    }
  }

  return {
    allDefinedAnchors,
    moduleDraftBdAnchors,
    registeredApiIdentifiers,
    coveredDraftBdRanges,
    ledgerViolations
  }
}

/**
 * 执行工程级双向债务锚点与接口登记覆盖扫描
 * @param {string} rootDir - 工程根目录
 * @param {{ mode?: 'syntax' | 'strict' }} [options] - 运行模式（默认 syntax）
 */
export function scanDebtAnchors(rootDir, options = {}) {
  const mode = options.mode === 'strict' ? 'strict' : 'syntax'
  const srcDir = path.join(rootDir, 'src')
  const apiDir = path.join(srcDir, 'api')

  const sourceFiles = walkFiles(
    srcDir,
    (fullPath, name) =>
      SOURCE_EXTENSIONS.includes(path.extname(name).toLowerCase()) &&
      !name.toLowerCase().endsWith('.d.ts') &&
      path.relative(rootDir, fullPath).replace(/\\/g, '/') !== OA_API_RELATIVE_PATH
  )

  const ledger = collectLedgerState(rootDir)
  const violations = [...ledger.ledgerViolations]
  const referencedIds = new Set()

  for (const fullPath of sourceFiles) {
    const relPath = path.relative(rootDir, fullPath).replace(/\\/g, '/')
    const content = fs.readFileSync(fullPath, 'utf-8')
    const { references, violations: fileViolations } = scanSourceAnchorsInContent(
      content,
      relPath,
      rootDir
    )
    violations.push(...fileViolations)

    for (const ref of references) {
      referencedIds.add(ref.id)

      const isDefined = ledger.allDefinedAnchors.has(ref.id)
      if (isDefined) continue

      if (mode === 'strict') {
        violations.push({
          rule: 'undefined-anchor',
          file: ref.file,
          line: ref.line,
          match: ref.id,
          content: ref.content
        })
      } else {
        const isGlobalOrSec = ref.prefix === 'SEC' || ref.num <= 99
        const isCoveredDraftRange = ledger.coveredDraftBdRanges.some(
          ([min, max]) => ref.num >= min && ref.num <= max
        )
        if (isGlobalOrSec || isCoveredDraftRange) {
          violations.push({
            rule: 'undefined-anchor',
            file: ref.file,
            line: ref.line,
            match: ref.id,
            content: ref.content
          })
        }
      }
    }
  }

  let scannedApiFileCount = 0
  let extractedApiCount = 0

  if (mode === 'strict') {
    for (const [bdId, defInfo] of ledger.moduleDraftBdAnchors.entries()) {
      if (!referencedIds.has(bdId)) {
        violations.push({
          rule: 'orphan-anchor',
          file: defInfo.file,
          line: defInfo.line,
          match: bdId,
          content: defInfo.content
        })
      }
    }

    const apiFiles = walkFiles(
      apiDir,
      (_full, name) => name.toLowerCase().endsWith('.ts') && !name.toLowerCase().endsWith('.d.ts')
    )
    scannedApiFileCount = apiFiles.length

    const apiFileEntries = apiFiles.map((fullPath) => ({
      file: path.relative(rootDir, fullPath).replace(/\\/g, '/'),
      content: fs.readFileSync(fullPath, 'utf-8')
    }))
    const apiExports = extractApiRequestExportsFromFiles(apiFileEntries)
    extractedApiCount = apiExports.length

    for (const exp of apiExports) {
      if (!ledger.registeredApiIdentifiers.has(exp.name)) {
        violations.push({
          rule: 'unregistered-api',
          file: exp.file,
          line: exp.line,
          match: exp.name,
          content: exp.content
        })
      }
    }
  }

  return {
    mode,
    violations,
    scannedSourceCount: sourceFiles.length,
    scannedApiFileCount,
    referencedAnchorCount: referencedIds.size,
    definedAnchorCount: ledger.allDefinedAnchors.size,
    extractedApiCount
  }
}

/**
 * 解析命令行参数
 * @param {string[]} argv - 参数列表（process.argv.slice(2)）
 * @returns {'syntax' | 'strict'}
 */
export function parseCliMode(argv) {
  let mode = 'syntax'
  for (const arg of argv) {
    if (arg === '--syntax') {
      mode = 'syntax'
    } else if (arg === '--strict') {
      mode = 'strict'
    } else {
      throw new Error(`未知命令行参数: ${arg}（仅支持 --syntax 或 --strict）`)
    }
  }
  return mode
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])

if (isMain) {
  let mode = 'syntax'
  try {
    mode = parseCliMode(process.argv.slice(2))
  } catch (err) {
    console.error(`[check:anchors] 参数错误：${err instanceof Error ? err.message : String(err)}`)
    process.exit(1)
  }

  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  const result = scanDebtAnchors(rootDir, { mode })

  if (result.violations.length > 0) {
    console.error(
      `[check:anchors] 失败（mode=${result.mode}）：共发现 ${result.violations.length} 处违规（扫描源码 ${result.scannedSourceCount} 个）：`
    )
    for (const item of result.violations) {
      console.error(`  ${item.rule}/${item.file}:${item.line} -> [${item.match}] ${item.content}`)
    }
    process.exit(1)
  } else {
    const strictSummary =
      result.mode === 'strict'
        ? `，校验 API 文件 ${result.scannedApiFileCount} 个 / 导出请求标识符 ${result.extractedApiCount} 个`
        : ''
    console.log(
      `[check:anchors] 通过（mode=${result.mode}）：扫描源码 ${result.scannedSourceCount} 个，引用锚点 ${result.referencedAnchorCount} 个，台账已定义锚点 ${result.definedAnchorCount} 个${strictSummary}，0 违规。`
    )
    process.exit(0)
  }
}
