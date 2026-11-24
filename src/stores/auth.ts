/**
 * 用户认证与权限会话状态 Store
 * 依据：docs/decisions.md (D15, D17) 及 docs/legacy-issues.md (LI-009, LI-049)
 * 对齐旧前端：src/store/modules/frame/auth/index.js
 */

import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
  checkLoginApi,
  getCurrUserApi,
  getNavMenuApi,
  loginApi,
  logoutApi,
  selectJobLoginApi,
  switchPartTimeJobApi,
  type LoginParams,
  type LoginTokenData,
  type MenuNode,
  type NavData,
  type SelectJobLoginParams,
  type StaffPartTimeJob,
  type SwitchJobParams,
  type UserInfo
} from '@/api'
import { md5Hex } from '@/core/crypto/md5'
import { clearDiagnosticErrors } from '@/core/feedback/errorBuffer'
import {
  configurePermissionAccessor,
  flattenEnabledMenus,
  isSessionInvalidError,
  type MenuItemLike
} from '@/core/permission'
import { swStorage } from '@/core/storage'
import {
  abortInFlightOnLogout,
  sessionTempStorage,
  subscribeExternalStorageChange
} from '@/core/platform'
import { ensureArray } from '@/core/utils/safeArray'
import { clearDictCache } from '@/components/dict/useDict'
import { useSettingStore } from './setting'

/** 会话认证持久化硬上限：12 小时（对齐后端 SmUserTokenServiceImpl EXPIRE=3600*12，SEC-030） */
export const AUTH_SESSION_TTL_MS = 12 * 3600 * 1000

export interface CrossTabSyncHandlers {
  onUserChanged?: (newUserId: number | string) => void
  onRemoteLogout?: () => void
}

let remoteLogoutRedirectHandler: (() => void) | null = null

/** 注册被动跨标签登出后的默认登录页跳转回调（由 core/setup.ts 装配，单测可传 null 复位） */
export function configureRemoteLogoutHandler(handler: (() => void) | null): void {
  remoteLogoutRedirectHandler = handler
}

export type ColdStartVerifyResult = 'valid' | 'invalid' | 'network-error'

export interface LoginActionResult {
  isPartTimeJob: boolean
  tokenData?: LoginTokenData
  jobs?: StaffPartTimeJob[]
}

interface StoredAuthMenus {
  menus?: MenuNode[]
  permissions?: string[]
}

/**
 * 水合并兼容解析 authMenus 存储（D8 同域灰度共享）
 * 兼容旧前端存储的 { menus, permissions } 对象格式与新前端派生属性
 */
function hydrateAuthMenus(): {
  menus: MenuNode[]
  perms: string[]
  menuList: MenuNode[]
} {
  const raw = swStorage.get<StoredAuthMenus | MenuNode[]>('authMenus')
  let menus: MenuNode[] = []
  let perms: string[] = []

  if (raw) {
    if (Array.isArray(raw)) {
      menus = raw
    } else if (typeof raw === 'object') {
      if (Array.isArray(raw.menus)) {
        menus = raw.menus
      }
      if (Array.isArray(raw.permissions)) {
        perms = raw.permissions
      }
    }
  }

  // 权威来源：严格以 authMenus.permissions 为准（D8 同域灰度与旧前端一致），清理可能残留的旧独立 permissions 键
  swStorage.remove('permissions')

  // authMenuList 优先读取独立键，缺失但 menus 存在时自动派生平铺菜单树
  let menuList = swStorage.get<MenuNode[]>('authMenuList') || []
  if ((!menuList || menuList.length === 0) && menus.length > 0) {
    menuList = flattenEnabledMenus(menus)
  }

  return { menus, perms, menuList }
}

export const useAuthStore = defineStore('auth', () => {
  const initialAuth = hydrateAuthMenus()

  // 核心认证状态（初始化自 swStorage；SEC-030 停用并清理全仓零消费的 jwtToken 磁盘持久化）
  swStorage.remove('jwtToken')
  const token = ref<string | null>(swStorage.get<string>('token'))
  const jwtToken = ref<string | null>(null)
  const isLogend = ref<boolean>(swStorage.get<boolean>('isLogend') ?? false)
  const isTemporary = ref<boolean>(swStorage.get<boolean>('isTemporary') ?? false)
  const lastChgPwdTime = ref<number | null>(swStorage.get<number>('lastChgPwdTime'))
  const userInfo = ref<UserInfo | null>(swStorage.get<UserInfo>('userInfo'))
  const authMenus = ref<MenuNode[]>(initialAuth.menus)
  const authMenuList = ref<MenuNode[]>(initialAuth.menuList)
  const permissions = ref<string[]>(initialAuth.perms)

  // 仅内存态（非持久化）：当前页面生命周期内是否已经服务端验活或主动登录确认（LI-088）
  const sessionVerified = ref<boolean>(false)
  // 仅内存态（SEC-029）：登录/选岗/切岗/登出/跨标签同步时单调递增，驱动 AppShell 重建视图树
  const sessionScopeVersion = ref<number>(0)
  let coldStartVerifyPromise: Promise<ColdStartVerifyResult> | null = null

  // 待选兼职多岗位暂存（LI-049）
  const pendingPartTimeJobs = ref<StaffPartTimeJob[] | null>(null)

  configurePermissionAccessor({
    getPermissions: () => permissions.value,
    getMenuList: () => authMenuList.value as MenuItemLike[]
  })

  function clearAuxiliaryCaches(): void {
    clearDiagnosticErrors()
    clearDictCache()
    try {
      useSettingStore().resetToDefault()
    } catch {
      // Pinia 未激活时安全兜底
    }
  }

  function setLoginTokenData(data: LoginTokenData): void {
    token.value = data.token
    // jwtToken 仅保留内存态兼容，严禁写入磁盘持久化（SEC-030）
    jwtToken.value = data.jwtToken
    isLogend.value = Boolean(data.token)
    isTemporary.value = Boolean(data.isTemporary)
    lastChgPwdTime.value = data.days ?? null
    sessionVerified.value = Boolean(data.token)
    sessionScopeVersion.value += 1

    // 认证键统一设置 12h TTL，保持 _SW_PRODUCTION_token 键名与 { value, expires, time } 信封不变（D8/SEC-030）
    swStorage.set('token', data.token, AUTH_SESSION_TTL_MS)
    swStorage.remove('jwtToken')
    swStorage.set('isLogend', Boolean(data.token), AUTH_SESSION_TTL_MS)
    swStorage.set('isTemporary', Boolean(data.isTemporary), AUTH_SESSION_TTL_MS)
    swStorage.set('lastChgPwdTime', data.days ?? null, AUTH_SESSION_TTL_MS)
  }

  /**
   * 账号登录：自动摘要密码，并识别多岗位数组 vs 直接发 Token（LI-049）
   */
  async function login(params: LoginParams): Promise<LoginActionResult> {
    const encryptedPwd = params.loginPwd ? md5Hex(params.loginPwd) : undefined
    const payload: LoginParams = {
      ...params,
      clientType: params.clientType ?? 'web',
      loginPwd: encryptedPwd
    }
    const res = await loginApi(payload)

    if (Array.isArray(res)) {
      // 兼职多岗位分支
      pendingPartTimeJobs.value = res
      return {
        isPartTimeJob: true,
        jobs: res
      }
    }

    // 常规登录分支
    const tokenData = res as LoginTokenData
    setLoginTokenData(tokenData)
    pendingPartTimeJobs.value = null
    return {
      isPartTimeJob: false,
      tokenData
    }
  }

  /**
   * 兼职多岗位选岗登录（LI-049 补齐接通）
   */
  async function selectJobLogin(params: SelectJobLoginParams): Promise<LoginTokenData> {
    const payload: SelectJobLoginParams = {
      ...params,
      clientType: params.clientType ?? 'web'
    }
    const res = await selectJobLoginApi(payload)
    setLoginTokenData(res)
    pendingPartTimeJobs.value = null
    return res
  }

  /**
   * 切换兼职岗位（LI-049 / SEC-031, SEC-032）：
   * 切岗成功后立即中断旧岗位在途请求并清空临时会话存储、诊断错误缓存、偏好设置与企业字典缓存，
   * 再写入新岗位 Token 并拉取新岗位用户信息与菜单树。
   */
  async function switchPartTimeJob(params: SwitchJobParams): Promise<LoginTokenData | void> {
    const payload: SwitchJobParams = {
      ...params,
      clientType: params.clientType ?? 'web'
    }
    const res = await switchPartTimeJobApi(payload)
    abortInFlightOnLogout('auth-switch-job')
    sessionTempStorage.clearTracked()
    clearAuxiliaryCaches()
    if (res && typeof res === 'object' && 'token' in res) {
      setLoginTokenData(res as LoginTokenData)
    } else {
      sessionScopeVersion.value += 1
    }
    // 切岗后刷新用户信息与菜单权限
    await fetchCurrentUser()
    await fetchNavMenus()
    return res
  }

  function applyCurrentUser(user: UserInfo): void {
    const oldUser = swStorage.get<UserInfo>('userInfo')
    if (oldUser && oldUser.userId && user && user.userId && oldUser.userId !== user.userId) {
      swStorage.set('multipleUserId', user.userId, AUTH_SESSION_TTL_MS)
    }
    userInfo.value = user
    swStorage.set('userInfo', user, AUTH_SESSION_TTL_MS)
  }

  function applyNavMenus(nav: NavData): void {
    const menus = ensureArray<MenuNode>(nav?.menus)
    const perms = ensureArray<string>(nav?.permissions)

    authMenus.value = menus
    permissions.value = perms
    const flatList = flattenEnabledMenus(menus)
    authMenuList.value = flatList

    // 关键：按旧前端格式将 { menus, permissions } 持久化至 'authMenus' 键（D8 同域灰度共享，12h TTL，严禁写入独立 permissions 键）
    swStorage.set('authMenus', { menus, permissions: perms }, AUTH_SESSION_TTL_MS)
    swStorage.set('authMenuList', flatList, AUTH_SESSION_TTL_MS)
    swStorage.remove('permissions')
  }

  /**
   * 获取当前用户信息（比对并维护跨标签页 multipleUserId）
   */
  async function fetchCurrentUser(): Promise<UserInfo> {
    const user = await getCurrUserApi()
    applyCurrentUser(user)
    sessionVerified.value = true
    return user
  }

  /**
   * 获取导航菜单树与权限码列表
   */
  async function fetchNavMenus(): Promise<NavData> {
    const nav = await getNavMenuApi()
    applyNavMenus(nav)
    return nav
  }

  /**
   * 冷启动单飞静默会话验活（LI-088）：
   * 同域灰度下旧前端可能残留已过期的 _SW_PRODUCTION_ 鉴权缓存，路由放行前静默核验服务端会话。
   * - 有效：刷新用户信息（缺菜单时顺带静默拉取），标记 sessionVerified=true 返回 'valid'
   * - 失效（code=1 / HTTP 401）：静默清空旧鉴权缓存（保留 rememberStatus/loginCode），返回 'invalid'
   * - 网络或 5xx 异常：保留本地缓存不误清，返回 'network-error'
   */
  async function verifyColdStartSession(): Promise<ColdStartVerifyResult> {
    if (!token.value || !isLogend.value) {
      sessionVerified.value = false
      return 'invalid'
    }
    if (sessionVerified.value) {
      return 'valid'
    }
    if (coldStartVerifyPromise) {
      return coldStartVerifyPromise
    }

    const requestToken = token.value
    const silentOptions = {
      showError: false,
      skipAuthRedirect: true,
      showLoading: false
    }

    coldStartVerifyPromise = (async (): Promise<ColdStartVerifyResult> => {
      try {
        const user = await getCurrUserApi(silentOptions)
        if (token.value !== requestToken || !isLogend.value) {
          return 'invalid'
        }
        applyCurrentUser(user)
        if (!authMenus.value || authMenus.value.length === 0) {
          const nav = await getNavMenuApi(silentOptions)
          if (token.value !== requestToken || !isLogend.value) {
            return 'invalid'
          }
          applyNavMenus(nav)
        }
        sessionVerified.value = true
        return 'valid'
      } catch (err: unknown) {
        if (isSessionInvalidError(err)) {
          await logout(false)
          return 'invalid'
        }
        return 'network-error'
      } finally {
        coldStartVerifyPromise = null
      }
    })()

    return coldStartVerifyPromise
  }

  /**
   * 检查登录状态：isServer=true 校验服务端 session，否则仅校验本地缓存
   */
  async function checkLogined(isServer: boolean = false): Promise<boolean> {
    const clientLogined = Boolean(token.value && isLogend.value && userInfo.value)
    if (!isServer) {
      return clientLogined
    }

    try {
      return await checkLoginApi()
    } catch {
      return false
    }
  }

  /**
   * 仅重置内存中各响应式会话状态（跨标签页被动同步时不重复写 localStorage）
   * T-0082 / SEC-032：清会话即断流——同步取消在途请求并清空临时会话存储、诊断错误、设置内存态与字典缓存
   */
  function resetLocalState(): void {
    abortInFlightOnLogout('auth-logout')
    sessionTempStorage.clearTracked()
    clearAuxiliaryCaches()
    token.value = null
    jwtToken.value = null
    isLogend.value = false
    isTemporary.value = false
    lastChgPwdTime.value = null
    userInfo.value = null
    authMenus.value = []
    authMenuList.value = []
    permissions.value = []
    pendingPartTimeJobs.value = null
    sessionVerified.value = false
    sessionScopeVersion.value += 1
    coldStartVerifyPromise = null
  }

  /**
   * 退出登录：仅清除本环境 _SW_<ENV>_ 前缀，严禁 localStorage.clear()（D15/LI-009）
   * T-0082：首行断流——立即取消本会话在途请求（ERR_CANCELED 由 http 拦截器静默短路），
   * 后续 logoutApi 走平台续签后的全新会话信号，不受断流影响
   */
  async function logout(isServer: boolean = true): Promise<void> {
    abortInFlightOnLogout('auth-logout')
    sessionTempStorage.clearTracked()

    if (isServer) {
      try {
        await logoutApi(false)
      } catch {
        // 登出失败静默继续完成客户端清理
      }
    }

    resetLocalState()

    // 仅主动登出时清理本地持久化，保留记住账号状态
    swStorage.clearOwnPrefix(['rememberStatus', 'loginCode'])
  }

  /**
   * 设置多标签页 storage 同步监听（T-0082 / SEC-033）：
   * - 经平台跨标签同步桥订阅并返回解绑函数（AppShell 卸载时释放防泄漏）；
   * - 检测到其他标签页退出或清空存储时，同步重置本地敏感缓存并触发被动跳回 /auth/login。
   */
  function initCrossTabSync(
    handlersOrOnUserChanged?: ((newUserId: number | string) => void) | CrossTabSyncHandlers
  ): () => void {
    if (typeof window === 'undefined') return () => {}

    const onUserChanged =
      typeof handlersOrOnUserChanged === 'function'
        ? handlersOrOnUserChanged
        : handlersOrOnUserChanged?.onUserChanged
    const onRemoteLogout =
      typeof handlersOrOnUserChanged === 'function'
        ? undefined
        : handlersOrOnUserChanged?.onRemoteLogout

    const handleRemoteLogout = (): void => {
      resetLocalState()
      const redirectFn = onRemoteLogout ?? remoteLogoutRedirectHandler
      redirectFn?.()
    }

    const unsubscribe = subscribeExternalStorageChange((change) => {
      // 1. 同域旧前端登出调用 localStorage.clear() 时，浏览器派发 key === null 的事件
      if (change.key === null) {
        handleRemoteLogout()
        return
      }

      const prefix = swStorage.prefix
      if (change.key === prefix + 'multipleUserId' && change.newValue) {
        try {
          const parsed = JSON.parse(change.newValue)
          if (parsed && parsed.value) {
            onUserChanged?.(parsed.value)
          }
        } catch {
          // ignore
        }
      }
      if (change.key === prefix + 'token' && !change.newValue) {
        // 其他标签页退出，仅重置本页面内存状态并触发撤离受保护页面，不重复回写/清理 localStorage
        handleRemoteLogout()
      }
    })

    return unsubscribe
  }

  return {
    token,
    jwtToken,
    isLogend,
    isTemporary,
    lastChgPwdTime,
    userInfo,
    authMenus,
    authMenuList,
    permissions,
    pendingPartTimeJobs,
    sessionVerified,
    sessionScopeVersion,
    login,
    selectJobLogin,
    switchPartTimeJob,
    fetchCurrentUser,
    fetchNavMenus,
    verifyColdStartSession,
    checkLogined,
    logout,
    initCrossTabSync
  }
})
