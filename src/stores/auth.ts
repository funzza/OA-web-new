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
import {
  configurePermissionAccessor,
  flattenEnabledMenus,
  type MenuItemLike
} from '@/core/permission'
import { swStorage } from '@/core/storage'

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

  // 核心认证状态（初始化自 swStorage）
  const token = ref<string | null>(swStorage.get<string>('token'))
  const jwtToken = ref<string | null>(swStorage.get<string>('jwtToken'))
  const isLogend = ref<boolean>(swStorage.get<boolean>('isLogend') ?? false)
  const isTemporary = ref<boolean>(swStorage.get<boolean>('isTemporary') ?? false)
  const lastChgPwdTime = ref<number | null>(swStorage.get<number>('lastChgPwdTime'))
  const userInfo = ref<UserInfo | null>(swStorage.get<UserInfo>('userInfo'))
  const authMenus = ref<MenuNode[]>(initialAuth.menus)
  const authMenuList = ref<MenuNode[]>(initialAuth.menuList)
  const permissions = ref<string[]>(initialAuth.perms)

  // 待选兼职多岗位暂存（LI-049）
  const pendingPartTimeJobs = ref<StaffPartTimeJob[] | null>(null)

  configurePermissionAccessor({
    getPermissions: () => permissions.value,
    getMenuList: () => authMenuList.value as MenuItemLike[]
  })

  function setLoginTokenData(data: LoginTokenData): void {
    token.value = data.token
    jwtToken.value = data.jwtToken
    isLogend.value = Boolean(data.token)
    isTemporary.value = Boolean(data.isTemporary)
    lastChgPwdTime.value = data.days ?? null

    swStorage.set('token', data.token)
    swStorage.set('jwtToken', data.jwtToken)
    swStorage.set('isLogend', Boolean(data.token))
    swStorage.set('isTemporary', Boolean(data.isTemporary))
    swStorage.set('lastChgPwdTime', data.days ?? null)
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
   * 切换兼职岗位（LI-049 补齐接通）
   */
  async function switchPartTimeJob(params: SwitchJobParams): Promise<LoginTokenData | void> {
    const payload: SwitchJobParams = {
      ...params,
      clientType: params.clientType ?? 'web'
    }
    const res = await switchPartTimeJobApi(payload)
    if (res && typeof res === 'object' && 'token' in res) {
      setLoginTokenData(res as LoginTokenData)
    }
    // 切岗后刷新用户信息与菜单权限
    await fetchCurrentUser()
    await fetchNavMenus()
    return res
  }

  /**
   * 获取当前用户信息（比对并维护跨标签页 multipleUserId）
   */
  async function fetchCurrentUser(): Promise<UserInfo> {
    const user = await getCurrUserApi()
    const oldUser = swStorage.get<UserInfo>('userInfo')
    if (oldUser && oldUser.userId && user && user.userId && oldUser.userId !== user.userId) {
      swStorage.set('multipleUserId', user.userId)
    }

    userInfo.value = user
    swStorage.set('userInfo', user)
    return user
  }

  /**
   * 获取导航菜单树与权限码列表
   */
  async function fetchNavMenus(): Promise<NavData> {
    const nav = await getNavMenuApi()
    const menus = nav.menus || []
    const perms = nav.permissions || []

    authMenus.value = menus
    permissions.value = perms
    const flatList = flattenEnabledMenus(menus)
    authMenuList.value = flatList

    // 关键：按旧前端格式将 { menus, permissions } 持久化至 'authMenus' 键（D8 同域灰度共享，严禁写入独立 permissions 键）
    swStorage.set('authMenus', { menus, permissions: perms })
    swStorage.set('authMenuList', flatList)
    swStorage.remove('permissions')

    return nav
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
   */
  function resetLocalState(): void {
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
  }

  /**
   * 退出登录：仅清除本环境 _SW_<ENV>_ 前缀，严禁 localStorage.clear()（D15/LI-009）
   */
  async function logout(isServer: boolean = true): Promise<void> {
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
   * 设置多标签页 storage 同步监听
   */
  function initCrossTabSync(onUserChanged?: (newUserId: number | string) => void): () => void {
    if (typeof window === 'undefined') return () => {}

    const handler = (event: StorageEvent) => {
      // 1. 同域旧前端登出调用 localStorage.clear() 时，浏览器派发 key === null 的事件
      if (event.key === null) {
        resetLocalState()
        return
      }

      const prefix = swStorage.prefix
      if (event.key === prefix + 'multipleUserId' && event.newValue) {
        try {
          const parsed = JSON.parse(event.newValue)
          if (parsed && parsed.value) {
            onUserChanged?.(parsed.value)
          }
        } catch {
          // ignore
        }
      }
      if (event.key === prefix + 'token' && !event.newValue) {
        // 其他标签页退出，仅重置本页面内存状态，不重复回写/清理 localStorage
        resetLocalState()
      }
    }

    window.addEventListener('storage', handler)
    return () => {
      window.removeEventListener('storage', handler)
    }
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
    login,
    selectJobLogin,
    switchPartTimeJob,
    fetchCurrentUser,
    fetchNavMenus,
    checkLogined,
    logout,
    initCrossTabSync
  }
})
