/**
 * 阶段 3 / Phase 3 真机 E2E 共享登录态辅助层（MF-3 / SEC-030 加固版）
 * 依据：docs/tasks/T-0056.md §2.2.1、docs/tasks/T-0088.md（MF-3）、docs/decisions.md（D19 / D25）
 *
 * 设计要点：
 * 1. 纯 Node HTTP 登录换取会话态，凭据全程不进入浏览器页面——从根上杜绝断言失败瞬间
 *    Playwright 将输入框明文写入 test-results 下 error-context.md 的风险（承接 T-0055 7.3）；
 * 2. 默认经 Vite 代理（`request` 夹具的 baseURL = http://localhost:5174）访问 /oa 接口（D19）；
 * 3. 会话态按 Phase 2 存储信封（_SW_PRODUCTION_ 前缀、12h TTL，不写 jwtToken）播种，
 *    路由守卫随后自动补拉 /sm/user/getCurrUser 与 /sm/menu/nav（src/app/guards.ts）；
 * 4. MF-3：memoryCache 命中时同步复核 TTL 与 /sm/user/getCurrUser（走 OAuth2Filter），防单 worker 串跑主账号 token 被顶掉；
 * 5. 凭据读取后必须 trim：登录页输入框带 v-model.trim，后端 SysLoginController 精确比对。
 */

import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { type APIRequestContext, type Page } from '@playwright/test'

/** localStorage 信封前缀（对齐 src/core/storage/index.ts buildStorePrefix 默认生产环境） */
export const STORAGE_PREFIX = '_SW_PRODUCTION_'
/** 会话认证持久化上限：12 小时（对齐 Phase 2 src/stores/auth.ts AUTH_SESSION_TTL_MS / SEC-030） */
export const AUTH_SESSION_TTL_MS = 12 * 3600 * 1000
/**
 * 磁盘会话缓存（test-results/ 已被 .gitignore 忽略）。
 * 注意：Playwright 每轮运行会清空 test-results/，故该文件实际只在同一轮内跨进程复用；
 * 文件含会话令牌，严禁提交、外传或写入报告。
 */
export const AUTH_STATE_FILE = 'test-results/.e2e-auth-state.json'
/** 缓存复用上限 90 分钟（后端 token expire 为 7200 秒，留足余量） */
export const CACHE_TTL_MS = 90 * 60 * 1000

/** 播种一次性防覆盖标记键（位于 sessionStorage，避免 reload 覆盖登出态或后续状态） */
const SEED_ONCE_SESSION_KEY = '__e2e_auth_seed_seq__'
let seedSequence = 0

/** 未配置凭据时的统一安全跳过理由（D19：严禁伪造测试结果） */
export const STAGE3_SKIP_REASON =
  '未配置 E2E_LOGIN_CODE / E2E_LOGIN_PWD（进程环境变量或工程根目录 .env.local），跳过真机联调测试（D19）'

export interface SessionState {
  /** 登录时间戳（毫秒）；仅用于缓存 TTL 判定 */
  loginAt: number
  token: string
  jwtToken: string
  isTemporary: boolean
  days: number | null
}

export interface LoginCredentials {
  loginCode: string
  loginPwd: string
}

export interface LoginRequestOptions {
  baseURL?: string
  roleLabel?: string
}

/** 进程内缓存：workers:1 下整套套件共享主账号会话，每次命中均做轻验活（MF-3） */
let memoryCache: SessionState | null = null

/** 是否配置了真机测试主账号（E2E_FORCE_OFFLINE === '1' 时恒返回 false） */
export function hasRealCredentials(): boolean {
  if (process.env.E2E_FORCE_OFFLINE === '1') return false
  return (
    Boolean((process.env.E2E_LOGIN_CODE ?? '').trim()) &&
    Boolean((process.env.E2E_LOGIN_PWD ?? '').trim())
  )
}

/**
 * MD5 摘要（小写十六进制）。
 * 与 src/core/crypto/md5.ts（RFC 1321、UTF-8 输入、小写输出）逐字节一致，
 * 此处用 Node 内置实现避免测试代码引用 src 别名路径。
 */
export function md5Hex(input: string): string {
  return createHash('md5').update(input, 'utf8').digest('hex')
}

/** 拼接 /oa 接口路径与可选 baseURL（支持跨源隔离栈直连或默认走 Vite 代理） */
export function buildOaApiUrl(path: string, baseURL?: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const trimmedBase = (baseURL ?? '').trim().replace(/\/+$/, '')
  return trimmedBase ? `${trimmedBase}${normalizedPath}` : normalizedPath
}

/** 读取磁盘会话缓存；损坏、过期或临时密码态返回 null */
function readCachedAuth(): SessionState | null {
  try {
    if (!existsSync(AUTH_STATE_FILE)) return null
    const parsed = JSON.parse(readFileSync(AUTH_STATE_FILE, 'utf8')) as Partial<SessionState>
    if (!parsed || typeof parsed.token !== 'string' || !parsed.token) return null
    if (parsed.isTemporary === true) return null
    if (typeof parsed.loginAt !== 'number' || Date.now() - parsed.loginAt >= CACHE_TTL_MS) {
      return null
    }
    return {
      loginAt: parsed.loginAt,
      token: parsed.token,
      jwtToken: typeof parsed.jwtToken === 'string' ? parsed.jwtToken : '',
      isTemporary: false,
      days: typeof parsed.days === 'number' ? parsed.days : null
    }
  } catch {
    return null
  }
}

/** 写入磁盘会话缓存（失败静默，不影响主流程） */
function writeCachedAuth(state: SessionState): void {
  try {
    mkdirSync(dirname(AUTH_STATE_FILE), { recursive: true })
    writeFileSync(AUTH_STATE_FILE, JSON.stringify(state), 'utf8')
  } catch {
    // 缓存写入失败不影响登录态使用
  }
}

/** 读取主账号当前缓存（内存优先，其次磁盘；仅作只读查询，调用方须自行验活） */
export function getCachedMainSession(): SessionState | null {
  if (
    memoryCache &&
    memoryCache.isTemporary !== true &&
    Date.now() - memoryCache.loginAt < CACHE_TTL_MS
  ) {
    return memoryCache
  }
  return readCachedAuth()
}

/** 同步更新主账号内存与磁盘缓存（供 multiRoleAuth 复用主账号会话时保持单一真相） */
export function syncMainSessionCache(state: SessionState): void {
  memoryCache = state
  writeCachedAuth(state)
}

/** 清空主账号内存缓存（主账号验活失败时由同进程模块调用） */
export function invalidateMainSessionMemoryCache(): void {
  memoryCache = null
}

/**
 * 经指定入口执行真实登录（默认走 Vite 代理 /oa/sm/login）。
 * 失败时抛出仅含角色标签与 code/msg 的脱敏错误，严禁泄露账号、密码或 Token，严禁调用方重试。
 */
export async function loginWithCredentials(
  request: APIRequestContext,
  credentials: LoginCredentials,
  options?: LoginRequestOptions
): Promise<SessionState> {
  const loginCode = credentials.loginCode.trim()
  const loginPwd = credentials.loginPwd.trim()
  const rolePrefix = options?.roleLabel ? `[${options.roleLabel}] ` : ''
  if (!loginCode || !loginPwd) {
    throw new Error(`${rolePrefix}/sm/login 缺少非空凭据（已脱敏；熔断：停止并上报）`)
  }
  const url = buildOaApiUrl('/oa/sm/login', options?.baseURL)
  const res = await request.post(url, {
    data: { loginCode, loginPwd: md5Hex(loginPwd), clientType: 'web' }
  })
  if (!res.ok()) {
    throw new Error(
      `${rolePrefix}/sm/login HTTP ${res.status()}（已脱敏；熔断：停止并上报，严禁重试）`
    )
  }
  const body = (await res.json()) as {
    code?: number
    message?: string
    msg?: string
    data?: unknown
  }
  if (body.code !== 0) {
    throw new Error(
      `${rolePrefix}/sm/login 被拒绝：code=${body.code} msg=${body.message ?? body.msg ?? ''}（已脱敏；熔断：停止并上报，严禁重试）`
    )
  }
  const data = body.data as
    | { token?: unknown; jwtToken?: unknown; isTemporary?: unknown; days?: unknown }
    | unknown[]
    | null
    | undefined
  if (Array.isArray(data)) {
    throw new Error(
      `${rolePrefix}/sm/login 返回兼职多岗位数组（LI-049），共享层无法处理选岗流程，需人工介入`
    )
  }
  const tokenData = data as
    | { token?: unknown; jwtToken?: unknown; isTemporary?: unknown; days?: unknown }
    | null
    | undefined
  if (!tokenData || typeof tokenData.token !== 'string' || !tokenData.token) {
    throw new Error(`${rolePrefix}/sm/login 响应缺少 token（已脱敏）`)
  }
  if (tokenData.isTemporary === true) {
    throw new Error(
      `${rolePrefix}/sm/login 返回 isTemporary=true（强制改密）；熔断：停止并上报，严禁重试`
    )
  }
  return {
    loginAt: Date.now(),
    token: tokenData.token,
    jwtToken: typeof tokenData.jwtToken === 'string' ? tokenData.jwtToken : '',
    isTemporary: false,
    days: typeof tokenData.days === 'number' ? tokenData.days : null
  }
}

/** 经 Vite 代理执行主账号登录 */
async function loginViaHttp(request: APIRequestContext): Promise<SessionState> {
  return loginWithCredentials(
    request,
    {
      loginCode: process.env.E2E_LOGIN_CODE ?? '',
      loginPwd: process.env.E2E_LOGIN_PWD ?? ''
    },
    { roleLabel: 'main' }
  )
}

/**
 * 经 GET /oa/sm/user/getCurrUser 校验 token 的服务端会话有效性。
 * 注意：后端 ShiroConfig 将 /sm/checkLogin 配为 anon，纯 Header token 请求不经 OAuth2Filter
 * 会恒返 false；/sm/user/getCurrUser 走 OAuth2Filter，可准确反映 token 服务端活跃态。
 */
export async function isSessionAlive(
  request: APIRequestContext,
  token: string,
  baseURL?: string
): Promise<boolean> {
  if (!token) return false
  try {
    const url = buildOaApiUrl('/oa/sm/user/getCurrUser', baseURL)
    const res = await request.get(url, { headers: { token } })
    if (!res.ok()) return false
    const body = (await res.json()) as { code?: number; data?: unknown }
    if (body.code !== 0 || !body.data || typeof body.data !== 'object') return false
    const userId = (body.data as { userId?: unknown }).userId
    if (typeof userId === 'string') return userId.trim().length > 0
    if (typeof userId === 'number') return Number.isFinite(userId)
    return false
  } catch {
    return false
  }
}

/** 供 page.addInitScript 与 page.evaluate 共用的 Phase 2 认证存储信封写入参数 */
interface SeedEnvelopePayload {
  prefix: string
  expires: number
  onceKey: string
  seq: number
  token: string
  isTemporary: boolean
  days: number | null
}

/** 浏览器端执行：按 Phase 2（12h TTL、不持久化 jwtToken）信封写入 localStorage */
function applySeedEnvelopeInBrowser(arg: SeedEnvelopePayload): void {
  try {
    const appliedSeq = Number(window.sessionStorage.getItem(arg.onceKey) ?? '0')
    if (Number.isFinite(appliedSeq) && appliedSeq >= arg.seq) return
  } catch {
    // sessionStorage 不可用时继续写入 localStorage
  }

  const now = Date.now()
  const entries: Array<[string, string | boolean | number | null]> = [
    ['token', arg.token],
    ['isLogend', Boolean(arg.token)],
    ['isTemporary', arg.isTemporary],
    ['lastChgPwdTime', arg.days]
  ]
  for (const [key, value] of entries) {
    window.localStorage.setItem(
      `${arg.prefix}${key}`,
      JSON.stringify({ value, expires: arg.expires, time: now })
    )
  }
  // SEC-030：同步清理旧残留 jwtToken 磁盘持久化键，与 src/stores/auth.ts 保持一致
  window.localStorage.removeItem(`${arg.prefix}jwtToken`)

  try {
    window.sessionStorage.setItem(arg.onceKey, String(arg.seq))
  } catch {
    // ignore
  }
}

/**
 * 在浏览器页面播种 Phase 2 兼容的 localStorage 会话信封（12h TTL，不写 jwtToken）。
 * 兼顾「导航前 addInitScript 预播种」与「已在同源文档上即时播种」。
 */
export async function seedSession(
  page: Page,
  state: Pick<SessionState, 'token' | 'isTemporary' | 'days'>
): Promise<void> {
  if (!state.token) {
    throw new Error('seedSession 拒绝播种空 token（已脱敏）')
  }
  if (state.isTemporary === true) {
    throw new Error('seedSession 拒绝播种 isTemporary=true 会话（已脱敏）')
  }
  seedSequence += 1
  const payload: SeedEnvelopePayload = {
    prefix: STORAGE_PREFIX,
    expires: AUTH_SESSION_TTL_MS,
    onceKey: SEED_ONCE_SESSION_KEY,
    seq: seedSequence,
    token: state.token,
    isTemporary: false,
    days: state.days ?? null
  }
  await page.addInitScript(applySeedEnvelopeInBrowser, payload)
  if (/^https?:\/\//i.test(page.url())) {
    try {
      await page.evaluate(applySeedEnvelopeInBrowser, payload)
    } catch {
      // 文档切换瞬间忽略，后续导航将由 addInitScript 完成播种
    }
  }
}

/**
 * 阶段 3 真机用例统一会话准备（在各 spec 的 test.beforeEach 中调用）。
 * 调用方须先执行 test.skip(!hasRealCredentials(), STAGE3_SKIP_REASON) 完成离线安全跳过。
 * MF-3：memoryCache 命中时同样执行 TTL 与 isSessionAlive 轻量校验，失效即自动重登刷新缓存。
 */
export async function ensureStage3Session(page: Page, request: APIRequestContext): Promise<void> {
  if (!hasRealCredentials()) {
    throw new Error('ensureStage3Session 被调用但未配置凭据：请先在 beforeEach 执行 test.skip')
  }
  let state: SessionState | null = null
  let deadToken = ''

  if (memoryCache !== null) {
    const withinTtl = Date.now() - memoryCache.loginAt < CACHE_TTL_MS
    if (
      withinTtl &&
      memoryCache.isTemporary !== true &&
      (await isSessionAlive(request, memoryCache.token))
    ) {
      state = memoryCache
    } else {
      deadToken = memoryCache.token
      memoryCache = null
    }
  }

  if (!state) {
    const cached = readCachedAuth()
    if (cached && cached.token !== deadToken && (await isSessionAlive(request, cached.token))) {
      state = cached
    }
  }

  if (!state) {
    state = await loginViaHttp(request)
  }

  syncMainSessionCache(state)
  await seedSession(page, state)
}
