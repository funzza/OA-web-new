/**
 * Phase 3（T-0090）基础服务、严苛 CSP 响应头、独立 App 跨域包与打印探测监控辅助模块
 * 依据：docs/tasks/T-0090.md（SEC-039 / T-0082 / MF-5 / MF-6）
 * 约束：零暴力强转/any/eslint-disable、单文件有效行 <= 400、严禁修改 dist/ 或 scripts/preview-gray-next.mjs。
 */

import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import * as fs from 'node:fs'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { Socket } from 'node:net'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { expect, type Page } from '@playwright/test'

export const PHASE3_REPO_ROOT = path.resolve(fileURLToPath(new URL('../../..', import.meta.url)))
export const GRAY_PREVIEW_PORT = Number.parseInt(process.env.GRAY_PREVIEW_PORT ?? '5175', 10)
export const GRAY_PREVIEW_ORIGIN = `http://localhost:${GRAY_PREVIEW_PORT}`
export const GRAY_PREVIEW_BASE = `${GRAY_PREVIEW_ORIGIN}/next/`
export const STANDALONE_APP_DEFAULT_PORT = 5176
export const APP_COMPAT_OUT_DIR_REL = 'test-results/dist-app-compat'
export const APP_COMPAT_API_BASE_URL = 'http://127.0.0.1:14930/oa'
export const APP_COMPAT_API_ORIGIN = 'http://127.0.0.1:14930'

const DIST_INDEX = path.join(PHASE3_REPO_ROOT, 'dist', 'index.html')
const VITE_BIN = path.join(PHASE3_REPO_ROOT, 'node_modules', 'vite', 'bin', 'vite.js')
const BUILD_META_FILE = '.p3-app-compat-meta.json'
const CSP_CONSOLE_ERROR_RE =
  /content security policy|\bcsp\b|refused to (?:load|execute|connect|eval|frame|apply)/i
const CLODOP_REQUEST_RE =
  /^https?:\/\/(?:localhost|127\.0\.0\.1):(?:8000|18000)(?:\/|$)|clodopfuncs\.js/i

const STATIC_MIME = new Map<string, string>(
  '.js=text/javascript|.mjs=text/javascript|.css=text/css|.html=text/html; charset=utf-8|.json=application/json|.svg=image/svg+xml|.png=image/png|.jpg=image/jpeg|.webp=image/webp|.ico=image/x-icon|.woff=font/woff|.woff2=font/woff2|.ttf=font/ttf|.mp3=audio/mpeg'
    .split('|')
    .map((entry) => [entry.slice(0, entry.indexOf('=')), entry.slice(entry.indexOf('=') + 1)])
)

export interface GrayPreviewServerHandle {
  readonly child: ChildProcess
  readonly port: number
  readonly origin: string
  readonly baseUrl: string
  readonly healthUrl: string
}

export interface StandaloneAppServerHandle {
  readonly server: Server
  readonly port: number
  readonly origin: string
  readonly loopbackOrigin: string
  readonly distDir: string
  readonly cspHeader: string
  stop: () => Promise<void>
}

export interface StrictSecurityHeadersSummary {
  readonly csp: string
  readonly xContentTypeOptions: string
  readonly referrerPolicy: string
  readonly permissionsPolicy: string
}

export interface CspViolationEntry {
  readonly blockedURI: string
  readonly violatedDirective: string
  readonly effectiveDirective: string
  readonly sourceFile: string
  readonly lineNumber: number
  readonly columnNumber: number
  readonly disposition: string
}

export interface CspAndPrintMonitorHandle {
  readonly consoleCspErrors: string[]
  readonly pageErrors: string[]
  readonly grayAsset404s: string[]
  readonly clodopRequests: string[]
  readViolations: () => Promise<CspViolationEntry[]>
  reset: () => Promise<void>
  assertClean: (label?: string) => Promise<void>
}

export interface WindowPrintStubHandle {
  getCallCount: () => Promise<number>
  reset: () => Promise<void>
}

interface CspMonitorWindow extends Window {
  __p3CspViolations?: CspViolationEntry[]
  __p3CspListenerBound?: boolean
  __p3ReportCspViolation?: (entry: CspViolationEntry) => void
  __p3PrintCallCount?: number
  __p3PrintStubbed?: boolean
}

/** 构造模拟原生壳严苛 CSP 头：显式放行跨源后端 connect-src 与 img-src */
export function buildStandaloneAppCspHeader(apiOrigin = APP_COMPAT_API_ORIGIN): string {
  return `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: ${apiOrigin}; font-src 'self' data:; media-src 'self' blob:; connect-src 'self' ${apiOrigin}; frame-src 'self' blob:; frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self'`
}

/** 确保 dist/ 为 /next/ 灰度构建产物（缺失或非 /next/ 产物时串行补建） */
export function ensureGrayDist(): void {
  const ready = () =>
    fs.existsSync(DIST_INDEX) && fs.readFileSync(DIST_INDEX, 'utf8').includes('/next/assets/')
  if (ready()) return
  const opts = { cwd: PHASE3_REPO_ROOT, stdio: 'inherit' as const }
  const res = spawnSync(process.execPath, [VITE_BIN, 'build', '--base=/next/'], opts)
  if (res.status !== 0) throw new Error('vite build --base=/next/ 灰度产物构建失败（已熔断）')
  if (!ready()) throw new Error('构建后 dist/index.html 仍未包含 /next/assets/ 灰度标记')
}

function waitChildExit(child: ChildProcess, timeoutMs: number): Promise<boolean> {
  if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve(true)
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(false), timeoutMs)
    child.once('exit', () => {
      clearTimeout(timer)
      resolve(true)
    })
  })
}

/** 停止 5175 灰度预览子进程并确保端口彻底释放 */
export async function stopGrayPreviewServer(
  handle: GrayPreviewServerHandle | null | undefined
): Promise<void> {
  const child = handle?.child
  if (!child || child.exitCode !== null || child.signalCode !== null) return
  child.kill('SIGTERM')
  if (!(await waitChildExit(child, 5000))) {
    child.kill('SIGKILL')
    await waitChildExit(child, 2000)
  }
}

/** 拉起 scripts/preview-gray-next.mjs（5175）并轮询健康探针直至就绪 */
export async function startGrayPreviewServer(
  port = GRAY_PREVIEW_PORT,
  timeoutMs = 30000
): Promise<GrayPreviewServerHandle> {
  const child = spawn(
    process.execPath,
    [path.join(PHASE3_REPO_ROOT, 'scripts', 'preview-gray-next.mjs')],
    {
      cwd: PHASE3_REPO_ROOT,
      env: { ...process.env, GRAY_PREVIEW_PORT: String(port) },
      stdio: ['ignore', 'pipe', 'pipe']
    }
  )
  child.stdout?.on('data', (c: Buffer) => process.stdout.write(`[gray-preview] ${c}`))
  child.stderr?.on('data', (c: Buffer) => process.stderr.write(`[gray-preview] ${c}`))

  const handle: GrayPreviewServerHandle = {
    child,
    port,
    origin: `http://localhost:${port}`,
    baseUrl: `http://localhost:${port}/next/`,
    healthUrl: `http://127.0.0.1:${port}/__gray_health__`
  }
  const deadline = Date.now() + timeoutMs
  let lastError = '未知'
  while (Date.now() < deadline) {
    if (child.exitCode !== null)
      throw new Error(`灰度预览子进程提前退出（exitCode=${child.exitCode}，端口 ${port}）`)
    try {
      const res = await fetch(handle.healthUrl, { signal: AbortSignal.timeout(3000) })
      if (res.ok) return handle
      lastError = `HTTP ${res.status}`
    } catch (err: unknown) {
      lastError = err instanceof Error ? err.message : String(err)
    }
    await new Promise((r) => setTimeout(r, 400))
  }
  await stopGrayPreviewServer(handle)
  throw new Error(`灰度预览 ${handle.healthUrl} 在 ${timeoutMs}ms 内未就绪：${lastError}`)
}

/** MF-5 串行构建独立 App 兼容包至 test-results/dist-app-compat（严禁覆盖 dist/ 与并发竞写） */
export function ensureAppCompatDist(
  options: { apiBaseUrl?: string; forceRebuild?: boolean } = {}
): string {
  const apiBaseUrl = options.apiBaseUrl ?? APP_COMPAT_API_BASE_URL
  const outDir = path.join(PHASE3_REPO_ROOT, APP_COMPAT_OUT_DIR_REL)
  const indexPath = path.join(outDir, 'index.html')
  const metaPath = path.join(outDir, BUILD_META_FILE)
  if (!options.forceRebuild && fs.existsSync(indexPath) && fs.existsSync(metaPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as { apiBaseUrl?: string }
      if (parsed.apiBaseUrl === apiBaseUrl) return outDir
    } catch {
      // 元信息异常时重建
    }
  }
  fs.mkdirSync(outDir, { recursive: true })
  const args = [VITE_BIN, 'build', '--outDir', APP_COMPAT_OUT_DIR_REL, '--emptyOutDir']
  const env = { ...process.env, VITE_PUBLIC_BASE: '/', VITE_API_BASE_URL: apiBaseUrl }
  const res = spawnSync(process.execPath, args, { cwd: PHASE3_REPO_ROOT, env, stdio: 'inherit' })
  if (res.status !== 0) throw new Error(`独立 App 兼容包构建失败（${apiBaseUrl}）`)
  if (!fs.existsSync(indexPath)) throw new Error(`独立 App 兼容包缺少入口：${indexPath}`)
  fs.writeFileSync(metaPath, JSON.stringify({ apiBaseUrl }), 'utf8')
  return outDir
}

function resolveStaticFile(distDir: string, urlPath: string): string | null {
  try {
    const clean = decodeURIComponent(urlPath).replace(/^\/+/, '')
    const candidate = path.normalize(path.join(distDir, clean))
    if (candidate !== distDir && !candidate.startsWith(distDir + path.sep)) return null
    return fs.existsSync(candidate) && fs.statSync(candidate).isFile() ? candidate : null
  } catch {
    return null
  }
}

/** 启动 5176 独立 App 纯静态托管服务（严禁 /oa 代理，附模拟原生壳 CSP，stop 强毁全部 Socket） */
export async function startStandaloneAppServer(
  port = STANDALONE_APP_DEFAULT_PORT,
  options: { distDir?: string; apiOrigin?: string } = {}
): Promise<StandaloneAppServerHandle> {
  const distDir = options.distDir ?? path.join(PHASE3_REPO_ROOT, APP_COMPAT_OUT_DIR_REL)
  const indexHtml = path.join(distDir, 'index.html')
  if (!fs.existsSync(indexHtml)) throw new Error(`独立 App 静态包未就绪：缺少 ${indexHtml}`)
  const cspHeader = buildStandaloneAppCspHeader(options.apiOrigin ?? APP_COMPAT_API_ORIGIN)
  const headers: Readonly<Record<string, string>> = {
    'Content-Security-Policy': cspHeader,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
  }
  const sendPlain = (res: ServerResponse, status: number, text: string) => {
    res.writeHead(status, { ...headers, 'content-type': 'text/plain; charset=utf-8' })
    res.end(text)
  }
  const activeSockets = new Set<Socket>()
  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    const urlPath = (req.url ?? '/').split('?')[0] || '/'
    if (req.method === 'GET' && urlPath === '/__app_compat_health__')
      return sendPlain(res, 200, 'ok')
    if (urlPath === '/favicon.ico') return res.writeHead(204, headers).end()
    if (urlPath === '/oa' || urlPath.startsWith('/oa/')) return sendPlain(res, 404, 'no /oa proxy')
    if (req.method !== 'GET' && req.method !== 'HEAD')
      return sendPlain(res, 405, 'method not allowed')
    const filePath = resolveStaticFile(distDir, urlPath) ?? indexHtml
    const ext = path.extname(filePath).toLowerCase()
    res.writeHead(200, {
      ...headers,
      'content-type': STATIC_MIME.get(ext) ?? 'application/octet-stream',
      'cache-control': ext === '.html' ? 'no-store' : 'no-cache'
    })
    if (req.method === 'HEAD') res.end()
    else fs.createReadStream(filePath).pipe(res)
  })
  server.on('connection', (s: Socket) => {
    activeSockets.add(s)
    s.once('close', () => activeSockets.delete(s))
  })
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', () => {
      server.off('error', reject)
      resolve()
    })
  })
  const stop = async (): Promise<void> => {
    server.closeAllConnections?.()
    for (const s of activeSockets) s.destroy()
    activeSockets.clear()
    await new Promise<void>((r) => (!server.listening ? r() : server.close(() => r())))
  }
  return {
    server,
    port,
    origin: `http://localhost:${port}`,
    loopbackOrigin: `http://127.0.0.1:${port}`,
    distDir,
    cspHeader,
    stop
  }
}

/** 硬断言灰度预览 /next/ 严格安全响应头（SEC-039） */
export function assertStrictGraySecurityHeaders(
  headers: Readonly<Record<string, string>>
): StrictSecurityHeadersSummary {
  const lower = new Map(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v.trim()]))
  const csp = lower.get('content-security-policy') ?? ''
  const xContentTypeOptions = lower.get('x-content-type-options') ?? ''
  const referrerPolicy = lower.get('referrer-policy') ?? ''
  const permissionsPolicy = lower.get('permissions-policy') ?? ''

  expect(csp, '响应必须包含 Content-Security-Policy 头').not.toBe('')
  const directives = new Map<string, string[]>()
  for (const part of csp.split(';')) {
    const tokens = part.trim().split(/\s+/).filter(Boolean)
    if (tokens.length > 0) directives.set(tokens[0].toLowerCase(), tokens.slice(1))
  }
  const scriptSrc = directives.get('script-src') ?? []
  expect(scriptSrc, "script-src 必须严格为 'self'").toEqual(["'self'"])
  expect(scriptSrc, "script-src 严禁含 'unsafe-inline'").not.toContain("'unsafe-inline'")
  expect(scriptSrc, "script-src 严禁含 'unsafe-eval'").not.toContain("'unsafe-eval'")
  for (const [name, expected] of [
    ['object-src', "'none'"],
    ['base-uri', "'self'"],
    ['form-action', "'self'"]
  ] as const) {
    expect(directives.get(name) ?? [], `${name} 必须为 ${expected}`).toEqual([expected])
  }
  expect(xContentTypeOptions.toLowerCase(), 'X-Content-Type-Options 必须为 nosniff').toBe('nosniff')
  expect(referrerPolicy.toLowerCase(), 'Referrer-Policy 必须为 same-origin').toBe('same-origin')
  expect(permissionsPolicy, 'Permissions-Policy 必须非空').not.toBe('')
  return { csp, xContentTypeOptions, referrerPolicy, permissionsPolicy }
}

/** 注入 securitypolicyviolation 收集器并同步监控 CSP 报错、pageerror、/next/assets/* 404 及 C-Lodop 请求 */
export async function attachCspAndPrintMonitor(page: Page): Promise<CspAndPrintMonitorHandle> {
  const recorded: CspViolationEntry[] = []
  const consoleCspErrors: string[] = []
  const pageErrors: string[] = []
  const grayAsset404s: string[] = []
  const clodopRequests: string[] = []

  await page
    .exposeFunction('__p3ReportCspViolation', (entry: CspViolationEntry) => recorded.push(entry))
    .catch(() => undefined)
  await page.addInitScript(() => {
    const win: CspMonitorWindow = window
    win.__p3CspViolations = Array.isArray(win.__p3CspViolations) ? win.__p3CspViolations : []
    if (win.__p3CspListenerBound) return
    win.__p3CspListenerBound = true
    window.addEventListener(
      'securitypolicyviolation',
      (e: SecurityPolicyViolationEvent) => {
        const entry: CspViolationEntry = {
          blockedURI: e.blockedURI ?? '',
          violatedDirective: e.violatedDirective ?? '',
          effectiveDirective: e.effectiveDirective ?? '',
          sourceFile: e.sourceFile ?? '',
          lineNumber: e.lineNumber ?? 0,
          columnNumber: e.columnNumber ?? 0,
          disposition: e.disposition ?? ''
        }
        win.__p3CspViolations?.push(entry)
        try {
          win.__p3ReportCspViolation?.(entry)
        } catch {
          // 保留页面数组兜底
        }
      },
      true
    )
  })
  page.on('console', (m) => {
    if (m.type() === 'error' && CSP_CONSOLE_ERROR_RE.test(m.text())) consoleCspErrors.push(m.text())
  })
  page.on('pageerror', (err) => pageErrors.push(err.message))
  page.on('response', (res) => {
    try {
      const p = new URL(res.url()).pathname
      if (p.startsWith('/next/assets/') && res.status() >= 400)
        grayAsset404s.push(`HTTP ${res.status()} ${p}`)
    } catch {
      // 忽略非标准 URL
    }
  })
  page.on('request', (req) => {
    if (CLODOP_REQUEST_RE.test(req.url())) clodopRequests.push(`${req.method()} ${req.url()}`)
  })

  const readViolations = async (): Promise<CspViolationEntry[]> => {
    const pageList = await page
      .evaluate(() => ((window as CspMonitorWindow).__p3CspViolations ?? []).slice())
      .catch(() => [] as CspViolationEntry[])
    const seen = new Set<string>()
    return [...recorded, ...pageList].filter((item) => {
      const k = `${item.effectiveDirective}|${item.violatedDirective}|${item.blockedURI}|${item.sourceFile}:${item.lineNumber}`
      if (seen.has(k)) return false
      seen.add(k)
      return true
    })
  }
  const reset = async (): Promise<void> => {
    for (const arr of [recorded, consoleCspErrors, pageErrors, grayAsset404s, clodopRequests]) {
      arr.length = 0
    }
    await page
      .evaluate(() => {
        ;(window as CspMonitorWindow).__p3CspViolations = []
      })
      .catch(() => undefined)
  }
  const assertClean = async (label = 'CSP 与打印通道巡检'): Promise<void> => {
    expect(await readViolations(), `${label}：须零 securitypolicyviolation`).toEqual([])
    expect(consoleCspErrors, `${label}：须零 console CSP 报错`).toEqual([])
    expect(pageErrors, `${label}：须零未捕获 pageerror`).toEqual([])
    expect(grayAsset404s, `${label}：须零 /next/assets/* 404/异常`).toEqual([])
    expect(clodopRequests, `${label}：严禁向 localhost:8000/18000 发起 C-Lodop 请求`).toEqual([])
  }
  return {
    consoleCspErrors,
    pageErrors,
    grayAsset404s,
    clodopRequests,
    readViolations,
    reset,
    assertClean
  }
}

/** 桩替换 window.print，防止打印通道验收阻塞系统原生打印弹窗 */
export async function stubWindowPrint(page: Page): Promise<WindowPrintStubHandle> {
  const applyStub = () => {
    const win: CspMonitorWindow = window
    if (win.__p3PrintStubbed) return
    win.__p3PrintStubbed = true
    win.__p3PrintCallCount = 0
    win.print = () => {
      win.__p3PrintCallCount = (win.__p3PrintCallCount ?? 0) + 1
      window.dispatchEvent(new Event('beforeprint'))
      window.dispatchEvent(new Event('afterprint'))
    }
  }
  await page.addInitScript(applyStub)
  if (/^https?:\/\//i.test(page.url())) await page.evaluate(applyStub).catch(() => undefined)
  return {
    getCallCount: () => page.evaluate(() => (window as CspMonitorWindow).__p3PrintCallCount ?? 0),
    reset: () =>
      page.evaluate(() => {
        ;(window as CspMonitorWindow).__p3PrintCallCount = 0
      })
  }
}
