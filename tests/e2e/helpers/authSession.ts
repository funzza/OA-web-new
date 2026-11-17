/**
 * T-0056 阶段 3 真机 E2E 共享登录态辅助层
 * 依据：docs/tasks/T-0056.md §2.2.1、docs/decisions.md（D19 / D25）
 *
 * 设计要点：
 * 1. 纯 Node HTTP 登录换取会话态，凭据全程不进入浏览器页面——从根上杜绝断言失败瞬间
 *    Playwright 将输入框明文写入 test-results 下 error-context.md 的风险（承接 T-0055 7.3）；
 * 2. 仅经 Vite 代理（`request` 夹具的 baseURL = http://localhost:5174）访问 /oa 接口（D19）；
 * 3. 会话态经 page.addInitScript 以 localStorage 信封（_SW_<ENV>_ 前缀）播种，
 *    路由守卫随后自动补拉 /sm/user/getCurrUser 与 /sm/menu/nav（src/app/guards.ts:53-85）；
 * 4. 套件复用同一 token 期间严禁调用 /sm/logout（登出仅由 stage1-real-backend.spec.ts 独立验证）；
 * 5. 凭据读取后必须 trim：登录页输入框带 v-model.trim（src/modules/auth/views/LoginView.vue:30），
 *    而后端 SysLoginController.java:171 用 equalsIgnoreCase 精确比对，未 trim 的空格会导致拒登。
 */

import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { type APIRequestContext, type Page } from '@playwright/test'

/** localStorage 信封前缀（src/core/storage/index.ts buildStorePrefix 默认生产环境；stage1-smoke.spec.ts:300 同口径） */
const STORAGE_PREFIX = '_SW_PRODUCTION_'
/** 存储信封默认有效期：365 天（对齐 src/core/storage/index.ts DEFAULT_EXPIRES_MS） */
const ENVELOPE_EXPIRES_MS = 1000 * 3600 * 24 * 365
/**
 * 磁盘会话缓存（test-results/ 已被 .gitignore:11 忽略）。
 * 注意：Playwright 每轮运行会清空 test-results/，故该文件实际只在同一轮内跨进程复用；
 * 文件含会话令牌，严禁提交、外传或写入报告。
 */
export const AUTH_STATE_FILE = 'test-results/.e2e-auth-state.json'
/** 缓存复用上限 90 分钟（后端 token expire 为 7200 秒，留足余量） */
const CACHE_TTL_MS = 90 * 60 * 1000

/** 未配置凭据时的统一安全跳过理由（D19：严禁伪造测试结果） */
export const STAGE3_SKIP_REASON =
  '未配置 E2E_LOGIN_CODE / E2E_LOGIN_PWD（进程环境变量或工程根目录 .env.local），跳过真机联调测试（D19）'

interface SessionState {
  /** 登录时间戳（毫秒）；仅用于缓存 TTL 判定 */
  loginAt: number
  token: string
  jwtToken: string
  isTemporary: boolean
  days: number | null
}

/** 进程内缓存：workers:1 下整套套件只登录一次 */
let memoryCache: SessionState | null = null

/** 是否配置了真机测试账号（playwright.config.ts 已从 .env.local 载入进程环境） */
export function hasRealCredentials(): boolean {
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
function md5Hex(input: string): string {
  return createHash('md5').update(input, 'utf8').digest('hex')
}

/** 读取磁盘会话缓存；损坏或过期返回 null */
function readCachedAuth(): SessionState | null {
  try {
    if (!existsSync(AUTH_STATE_FILE)) return null
    const parsed = JSON.parse(readFileSync(AUTH_STATE_FILE, 'utf8')) as Partial<SessionState>
    if (!parsed || typeof parsed.token !== 'string' || !parsed.token) return null
    if (typeof parsed.loginAt !== 'number' || Date.now() - parsed.loginAt >= CACHE_TTL_MS)
      return null
    return {
      loginAt: parsed.loginAt,
      token: parsed.token,
      jwtToken: typeof parsed.jwtToken === 'string' ? parsed.jwtToken : '',
      isTemporary: parsed.isTemporary === true,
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

/**
 * 经 Vite 代理执行真实登录（D19：Agent 仅经代理访问隔离后端）。
 * 失败时抛出仅含 code/msg 的脱敏错误，交由主 Agent 熔断处置，严禁调用方重试。
 */
async function loginViaHttp(request: APIRequestContext): Promise<SessionState> {
  const loginCode = (process.env.E2E_LOGIN_CODE ?? '').trim()
  const loginPwd = (process.env.E2E_LOGIN_PWD ?? '').trim()
  const res = await request.post('/oa/sm/login', {
    data: { loginCode, loginPwd: md5Hex(loginPwd), clientType: 'web' }
  })
  if (!res.ok()) {
    throw new Error(`/sm/login HTTP ${res.status()}（已脱敏；熔断：停止并上报，严禁重试）`)
  }
  const body = (await res.json()) as {
    code?: number
    msg?: string
    data?: unknown
  }
  if (body.code !== 0) {
    throw new Error(
      `/sm/login 被拒绝：code=${body.code} msg=${body.msg ?? ''}（已脱敏；熔断：停止并上报，严禁重试）`
    )
  }
  const data = body.data as
    | { token?: unknown; jwtToken?: unknown; isTemporary?: unknown; days?: unknown }
    | unknown[]
    | null
    | undefined
  if (Array.isArray(data)) {
    throw new Error('/sm/login 返回兼职多岗位数组（LI-049），共享层无法处理选岗流程，需人工介入')
  }
  const tokenData = data as
    | { token?: unknown; jwtToken?: unknown; isTemporary?: unknown; days?: unknown }
    | null
    | undefined
  if (!tokenData || typeof tokenData.token !== 'string' || !tokenData.token) {
    throw new Error('/sm/login 响应缺少 token（已脱敏）')
  }
  if (tokenData.isTemporary === true) {
    throw new Error('/sm/login 返回 isTemporary=true（强制改密）；熔断：停止并上报，严禁重试')
  }
  return {
    loginAt: Date.now(),
    token: tokenData.token,
    jwtToken: typeof tokenData.jwtToken === 'string' ? tokenData.jwtToken : '',
    isTemporary: false,
    days: typeof tokenData.days === 'number' ? tokenData.days : null
  }
}

/** 经 GET /oa/sm/checkLogin 校验磁盘缓存 token 的会话有效性（后端返回 Result.success(true|false)） */
async function isSessionAlive(request: APIRequestContext, token: string): Promise<boolean> {
  try {
    const res = await request.get('/oa/sm/checkLogin', { headers: { token } })
    if (!res.ok()) return false
    const body = (await res.json()) as { code?: number; data?: unknown }
    return body.code === 0 && body.data === true
  } catch {
    return false
  }
}

/** 在浏览器页面脚本执行前播种 localStorage 会话信封 */
async function seedSession(page: Page, state: SessionState): Promise<void> {
  await page.addInitScript(
    (arg: { prefix: string; expires: number; state: SessionState }) => {
      const records: Record<string, unknown> = {
        token: arg.state.token,
        jwtToken: arg.state.jwtToken,
        isLogend: true,
        isTemporary: false,
        lastChgPwdTime: arg.state.days ?? null
      }
      const now = Date.now()
      for (const [key, value] of Object.entries(records)) {
        window.localStorage.setItem(
          `${arg.prefix}${key}`,
          JSON.stringify({ value, expires: arg.expires, time: now })
        )
      }
    },
    { prefix: STORAGE_PREFIX, expires: ENVELOPE_EXPIRES_MS, state }
  )
}

/**
 * 阶段 3 真机用例统一会话准备（在各 spec 的 test.beforeEach 中调用）。
 * 调用方须先执行 test.skip(!hasRealCredentials(), STAGE3_SKIP_REASON) 完成离线安全跳过。
 */
export async function ensureStage3Session(page: Page, request: APIRequestContext): Promise<void> {
  if (!hasRealCredentials()) {
    throw new Error('ensureStage3Session 被调用但未配置凭据：请先在 beforeEach 执行 test.skip')
  }
  let state = memoryCache
  if (!state) {
    const cached = readCachedAuth()
    if (cached && (await isSessionAlive(request, cached.token))) {
      state = cached
    }
  }
  if (!state) {
    state = await loginViaHttp(request)
  }
  memoryCache = state
  writeCachedAuth(state)
  await seedSession(page, state)
}
