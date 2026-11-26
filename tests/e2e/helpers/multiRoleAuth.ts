/**
 * Phase 3（T-0088）多角色物理隔离会话基础设施
 * 依据：docs/tasks/T-0088.md（MF-1 / MF-3）、docs/decisions.md（D19 / D25 / D25.3）
 *
 * 设计要点：
 * 1. 按角色（main / staff / approver）独立维护内存会话缓存与验活校验；
 * 2. 通过 browser.newContext() 为每个角色创建物理隔离的 BrowserContext / Page，
 *    彻底杜绝 Cookie / localStorage 跨角色串号；
 * 3. 登录前（缓存命中复用前）与登录后均严格校验 isTemporary !== true 且非多岗位数组；
 * 4. 主动登出硬守卫：严禁对 main 执行登出，仅允许对辅助角色（如 staff）执行并同步清缓存；
 * 5. 环境变量由 playwright.config.ts 从 .env.local 加载，全程严禁打印任何凭据或 Token。
 */

import {
  expect,
  type APIRequestContext,
  type Browser,
  type BrowserContext,
  type BrowserContextOptions,
  type Page
} from '@playwright/test'
import {
  CACHE_TTL_MS,
  STORAGE_PREFIX,
  getCachedMainSession,
  invalidateMainSessionMemoryCache,
  isSessionAlive,
  loginWithCredentials,
  seedSession,
  syncMainSessionCache,
  type LoginCredentials,
  type SessionState
} from './authSession'

export type E2eRole = 'main' | 'staff' | 'approver'

export interface RoleSession {
  role: E2eRole
  loginAt: number
  token: string
  jwtToken: string
  isTemporary: boolean
  days: number | null
}

/** 角色环境变量映射（与 db-provisioner 写入 .env.local 契约严格对齐） */
const ROLE_ENV_KEYS: Record<E2eRole, { code: string; pwd: string }> = {
  main: { code: 'E2E_LOGIN_CODE', pwd: 'E2E_LOGIN_PWD' },
  staff: { code: 'E2E_STAFF_LOGIN_CODE', pwd: 'E2E_STAFF_LOGIN_PWD' },
  approver: { code: 'E2E_APPROVER_LOGIN_CODE', pwd: 'E2E_APPROVER_LOGIN_PWD' }
}

/** 独立 BrowserContext 默认 baseURL（与 playwright.config.ts use.baseURL 对齐） */
const DEFAULT_CONTEXT_BASE_URL = (process.env.E2E_BASE_URL ?? '').trim() || 'http://localhost:5174'

/** 角色独立内存会话缓存 */
const roleSessionCache = new Map<E2eRole, RoleSession>()

function readRoleCredentials(role: E2eRole): LoginCredentials {
  const keys = ROLE_ENV_KEYS[role]
  return {
    loginCode: (process.env[keys.code] ?? '').trim(),
    loginPwd: (process.env[keys.pwd] ?? '').trim()
  }
}

function toRoleSession(role: E2eRole, state: SessionState): RoleSession {
  return {
    role,
    loginAt: state.loginAt,
    token: state.token,
    jwtToken: state.jwtToken,
    isTemporary: state.isTemporary,
    days: state.days
  }
}

function isCacheCandidateValid(session: RoleSession): boolean {
  return (
    Boolean(session.token) &&
    session.isTemporary !== true &&
    Date.now() - session.loginAt < CACHE_TTL_MS
  )
}

/** 判断指定角色是否已配置非空凭据（E2E_FORCE_OFFLINE === '1' 时恒返回 false） */
export function hasRoleCredentials(role: E2eRole): boolean {
  if (process.env.E2E_FORCE_OFFLINE === '1') return false
  const { loginCode, loginPwd } = readRoleCredentials(role)
  return Boolean(loginCode) && Boolean(loginPwd)
}

/** 判断多角色闭环所需的 main / staff / approver 三组凭据是否全部就绪 */
export function hasMultiRoleCredentials(): boolean {
  return hasRoleCredentials('main') && hasRoleCredentials('staff') && hasRoleCredentials('approver')
}

/**
 * 确保指定角色具备已验活的真实会话：
 * - 按 role 独立内存缓存 + isSessionAlive 校验；
 * - 复用前与登录后均严格校验 isTemporary !== true 且非多岗位数组；
 * - 支持可选 baseURL（如 http://127.0.0.1:14930）供跨源场景复用，默认经 /oa/sm/login。
 */
export async function ensureRoleSession(
  request: APIRequestContext,
  role: E2eRole,
  options?: { forceRefresh?: boolean; baseURL?: string }
): Promise<RoleSession> {
  if (!hasRoleCredentials(role)) {
    throw new Error(`角色 [${role}] 未配置有效测试凭据或处于离线模式（E2E_FORCE_OFFLINE=1）`)
  }

  const baseURL = options?.baseURL
  const forceRefresh = options?.forceRefresh === true

  if (!forceRefresh) {
    let candidate = roleSessionCache.get(role) ?? null
    if (!candidate && role === 'main') {
      const mainCached = getCachedMainSession()
      if (mainCached) {
        candidate = toRoleSession('main', mainCached)
      }
    }

    if (candidate && isCacheCandidateValid(candidate)) {
      if (await isSessionAlive(request, candidate.token, baseURL)) {
        roleSessionCache.set(role, candidate)
        return candidate
      }
    }
    roleSessionCache.delete(role)
    if (role === 'main') {
      invalidateMainSessionMemoryCache()
    }
  } else {
    roleSessionCache.delete(role)
    if (role === 'main') {
      invalidateMainSessionMemoryCache()
    }
  }

  const state = await loginWithCredentials(request, readRoleCredentials(role), {
    baseURL,
    roleLabel: role
  })
  if (state.isTemporary === true) {
    throw new Error(`角色 [${role}] 登录后命中 isTemporary=true（强制改密），已熔断中止`)
  }

  const session = toRoleSession(role, state)
  roleSessionCache.set(role, session)
  if (role === 'main') {
    syncMainSessionCache(state)
  }
  return session
}

/** 按 Phase 2 存储信封（12h TTL、不写 jwtToken）将角色会话播种至指定 page */
export async function seedRoleSessionOnPage(page: Page, session: RoleSession): Promise<void> {
  if (session.isTemporary === true) {
    throw new Error(`角色 [${session.role}] 会话处于 isTemporary=true 状态，禁止播种`)
  }
  await seedSession(page, session)
}

/**
 * 为指定角色创建物理隔离的新 BrowserContext 与 Page 并完成会话播种。
 * 调用方必须在 finally 中执行 await context.close() 释放资源。
 */
export async function createIsolatedRoleContext(
  browser: Browser,
  request: APIRequestContext,
  role: E2eRole,
  options?: { contextOptions?: BrowserContextOptions; forceRefresh?: boolean }
): Promise<{ context: BrowserContext; page: Page; session: RoleSession }> {
  const session = await ensureRoleSession(request, role, {
    forceRefresh: options?.forceRefresh
  })
  const context = await browser.newContext({
    baseURL: DEFAULT_CONTEXT_BASE_URL,
    ...options?.contextOptions
  })
  try {
    const page = await context.newPage()
    await seedRoleSessionOnPage(page, session)
    return { context, page, session }
  } catch (err: unknown) {
    await context.close().catch(() => undefined)
    throw err
  }
}

/** 读取当前 page 本地存储中的 token（仅用于辅助角色兜底登出，严禁打印） */
async function readTokenFromPage(page: Page): Promise<string> {
  if (!/^https?:\/\//i.test(page.url())) return ''
  try {
    return await page.evaluate((storageKey) => {
      const raw = window.localStorage.getItem(storageKey)
      if (!raw) return ''
      try {
        const parsed = JSON.parse(raw) as { value?: unknown } | null
        return typeof parsed?.value === 'string' ? parsed.value.trim() : ''
      } catch {
        return ''
      }
    }, `${STORAGE_PREFIX}token`)
  } catch {
    return ''
  }
}

/**
 * 辅助角色安全主动登出守卫（MF-3）：
 * - 硬守卫：若 role === 'main' 立即抛错禁止登出主账号，避免破坏同轮共享会话；
 * - 优先经 AppTopbar UI 完成真实退出并断言跳转 /#/auth/login 与本地 token 清空；
 * - 若页面未处于外壳页，降级直调 /oa/sm/logout 并清理本前缀认证存储键；
 * - 无论路径如何，必定清除该角色在进程内的本地内存缓存。
 */
export async function assertSafeAuxiliaryLogout(page: Page, role: E2eRole): Promise<void> {
  if (role === 'main') {
    throw new Error(
      '禁止对主账号（main）执行主动登出：会顶掉共享会话导致同轮后续用例 401，仅允许对辅助角色执行（MF-3）'
    )
  }

  try {
    const userTrigger = page.locator('.user-trigger').first()
    const canLogoutViaUi = await userTrigger.isVisible().catch(() => false)

    if (canLogoutViaUi) {
      await userTrigger.click()
      const logoutItem = page.locator('.el-dropdown-menu:visible .danger-item').first()
      await expect(logoutItem, `角色 [${role}] 退出登录菜单项应可见`).toBeVisible()
      await logoutItem.click()
      const confirmBtn = page.locator('.el-message-box__btns .el-button--primary').first()
      await expect(confirmBtn, `角色 [${role}] 退出确认按钮应可见`).toBeVisible()
      await confirmBtn.click()
      await expect(page, `角色 [${role}] 退出后应跳转登录页`).toHaveURL(/.*#\/auth\/login/)

      const remainingToken = await readTokenFromPage(page)
      expect(remainingToken, `角色 [${role}] 退出后 localStorage token 应清空`).toBe('')
    } else {
      const token = (await readTokenFromPage(page)) || roleSessionCache.get(role)?.token || ''
      if (token) {
        await page.request.post('/oa/sm/logout', { headers: { token } }).catch(() => undefined)
      }
      if (/^https?:\/\//i.test(page.url())) {
        await page
          .evaluate((prefix) => {
            const authKeys = [
              'token',
              'jwtToken',
              'isLogend',
              'isTemporary',
              'lastChgPwdTime',
              'userInfo',
              'authMenus',
              'authMenuList'
            ]
            for (const key of authKeys) {
              window.localStorage.removeItem(`${prefix}${key}`)
            }
          }, STORAGE_PREFIX)
          .catch(() => undefined)
      }
    }
  } finally {
    roleSessionCache.delete(role)
  }
}
