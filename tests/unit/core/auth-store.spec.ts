import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { AUTH_SESSION_TTL_MS, useAuthStore } from '@/stores/auth'
import { DEFAULT_THEME, useSettingStore } from '@/stores/setting'
import { swStorage } from '@/core/storage'
import {
  clearDiagnosticErrors,
  getRecentDiagnosticErrors,
  recordDiagnosticError
} from '@/core/feedback/errorBuffer'
import { clearDictCache, fetchDictItems } from '@/components/dict/useDict'
import * as authApi from '@/api/sys/auth'
import * as dictApi from '@/api/sys/dict'
import type { MenuNode, StaffPartTimeJob, UserInfo } from '@/api'

describe('会话与设置 Store 验证 (auth-store.spec.ts)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    swStorage.clearOwnPrefix()
    vi.restoreAllMocks()
  })

  it('普通登录：密码经 md5Hex 加密，缺省 clientType 补 web，认证键设 12h TTL 且停写 jwtToken 磁盘持久化（SEC-030）', async () => {
    const loginApiSpy = vi.spyOn(authApi, 'loginApi').mockResolvedValue({
      token: 'mock-token-abc',
      jwtToken: 'mock-jwt-xyz',
      isTemporary: false,
      days: 0,
      expire: 7200
    })

    const authStore = useAuthStore()
    const result = await authStore.login({
      loginCode: 'testuser',
      loginPwd: 'plainPassword'
    })

    expect(result.isPartTimeJob).toBe(false)
    expect(authStore.token).toBe('mock-token-abc')
    expect(authStore.jwtToken).toBe('mock-jwt-xyz')
    expect(authStore.isLogend).toBe(true)

    // 验证调用参数中的密码被 MD5 哈希且 clientType 默认补 'web'
    expect(loginApiSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        loginCode: 'testuser',
        loginPwd: expect.stringMatching(/^[a-f0-9]{32}$/),
        clientType: 'web'
      })
    )

    // 验证 swStorage 持久化一致性与 12h TTL 信封（D8 键名与 { value, expires, time } 不变）
    expect(swStorage.get('token')).toBe('mock-token-abc')
    expect(swStorage.get('jwtToken')).toBeNull()
    expect(swStorage.get('isLogend')).toBe(true)
    const tokenEnvelope = JSON.parse(swStorage.raw('token') ?? '{}') as {
      value?: string
      expires?: number
      time?: number
    }
    expect(tokenEnvelope.value).toBe('mock-token-abc')
    expect(tokenEnvelope.expires).toBe(AUTH_SESSION_TTL_MS)
    expect(typeof tokenEnvelope.time).toBe('number')
    const isLogendEnvelope = JSON.parse(swStorage.raw('isLogend') ?? '{}') as { expires?: number }
    expect(isLogendEnvelope.expires).toBe(AUTH_SESSION_TTL_MS)
  })

  it('多岗位兼职分支（LI-049）：识别数组响应并挂起选岗，不提前写入空 Token', async () => {
    const mockJobs: StaffPartTimeJob[] = [
      { seqId: 1, orgName: '一公司', stationName: '项目经理' },
      { seqId: 2, orgName: '二公司', stationName: '技术负责人' }
    ]

    vi.spyOn(authApi, 'loginApi').mockResolvedValue(mockJobs)

    const authStore = useAuthStore()
    const result = await authStore.login({
      loginCode: 'multiJobUser',
      loginPwd: '123'
    })

    expect(result.isPartTimeJob).toBe(true)
    expect(result.jobs).toEqual(mockJobs)
    expect(authStore.pendingPartTimeJobs).toEqual(mockJobs)
    // 尚未选岗，token 必须保持为空
    expect(authStore.token).toBeNull()
    expect(authStore.isLogend).toBe(false)
  })

  it('选岗登录（selectJobLogin）：缺省 clientType 补 web，选岗后写入 Token 并清空待选岗位', async () => {
    const selectSpy = vi.spyOn(authApi, 'selectJobLoginApi').mockResolvedValue({
      token: 'job-token-456',
      jwtToken: 'job-jwt-456',
      isTemporary: false
    })

    const authStore = useAuthStore()
    authStore.pendingPartTimeJobs = [{ seqId: 101, orgName: '分公司' }]

    const res = await authStore.selectJobLogin({
      loginCode: 'multiJobUser',
      partTimeJobId: 101
    })

    expect(selectSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        loginCode: 'multiJobUser',
        partTimeJobId: 101,
        clientType: 'web'
      })
    )
    expect(res.token).toBe('job-token-456')
    expect(authStore.token).toBe('job-token-456')
    expect(authStore.isLogend).toBe(true)
    expect(authStore.pendingPartTimeJobs).toBeNull()
  })

  it('切岗（switchPartTimeJob）：缺省 clientType 补 web，切换岗位并刷新用户信息与菜单树', async () => {
    const switchSpy = vi.spyOn(authApi, 'switchPartTimeJobApi').mockResolvedValue({
      token: 'new-job-token',
      jwtToken: 'new-job-jwt'
    })
    const userSpy = vi.spyOn(authApi, 'getCurrUserApi').mockResolvedValue({
      userId: 1,
      userName: '切岗用户',
      loginCode: 'user1',
      staffName: '张三',
      isAdmin: 1,
      entName: '宏发集团',
      orgName: '财务部',
      stationName: '出纳'
    })
    const navSpy = vi.spyOn(authApi, 'getNavMenuApi').mockResolvedValue({
      menus: [{ menuId: 1, menuName: '首页', menuUrl: '/home', state: 1 }],
      permissions: ['sys:user:view']
    })

    const authStore = useAuthStore()
    await authStore.switchPartTimeJob({
      loginCode: 'user1',
      partTimeJobId: 202
    })

    expect(switchSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        loginCode: 'user1',
        partTimeJobId: 202,
        clientType: 'web'
      })
    )
    expect(authStore.token).toBe('new-job-token')
    expect(userSpy).toHaveBeenCalled()
    expect(navSpy).toHaveBeenCalled()
    expect(authStore.userInfo?.staffName).toBe('张三')
    expect(authStore.userInfo?.isAdmin).toBe(1)
    expect(authStore.authMenuList.length).toBe(1)
    const userEnvelope = JSON.parse(swStorage.raw('userInfo') ?? '{}') as { expires?: number }
    const menusEnvelope = JSON.parse(swStorage.raw('authMenus') ?? '{}') as { expires?: number }
    const menuListEnvelope = JSON.parse(swStorage.raw('authMenuList') ?? '{}') as {
      expires?: number
    }
    expect(userEnvelope.expires).toBe(AUTH_SESSION_TTL_MS)
    expect(menusEnvelope.expires).toBe(AUTH_SESSION_TTL_MS)
    expect(menuListEnvelope.expires).toBe(AUTH_SESSION_TTL_MS)
  })

  it('登出与切岗联动清理诊断错误、设置内存态与企业字典缓存（SEC-032）', async () => {
    clearDiagnosticErrors()
    clearDictCache()

    vi.spyOn(authApi, 'logoutApi').mockResolvedValue()
    const dictSpy = vi
      .spyOn(dictApi, 'getSmDictValByKeyCodeApi')
      .mockResolvedValue([{ keyValue: '1', valueName: '项A' }])

    const settingStore = useSettingStore()
    settingStore.setTheme('dark')
    settingStore.setSidebarCollapsed(true)
    recordDiagnosticError({ source: 'http', pathname: '/secret/api', message: '旧账号报错' })
    await fetchDictItems('sm', 'biz_type')
    expect(dictSpy).toHaveBeenCalledTimes(1)
    expect(getRecentDiagnosticErrors().length).toBe(1)

    const authStore = useAuthStore()
    authStore.token = 'tok-1'
    authStore.isLogend = true

    await authStore.logout(true)
    expect(getRecentDiagnosticErrors().length).toBe(0)
    expect(settingStore.theme).toBe(DEFAULT_THEME)
    expect(settingStore.sidebarCollapsed).toBe(false)
    expect(document.documentElement.dataset.theme).toBe(DEFAULT_THEME)

    // 字典缓存已被清空，再次拉取重新发起请求
    await fetchDictItems('sm', 'biz_type')
    expect(dictSpy).toHaveBeenCalledTimes(2)

    // 切岗同样触发全链清理并递增 sessionScopeVersion（SEC-029 / SEC-032）
    const versionBeforeSwitch = authStore.sessionScopeVersion
    settingStore.setTheme('dark')
    recordDiagnosticError({ source: 'http', pathname: '/job1/api', message: '岗位1报错' })
    vi.spyOn(authApi, 'switchPartTimeJobApi').mockResolvedValue({
      token: 'job2-token',
      jwtToken: 'job2-jwt'
    })
    vi.spyOn(authApi, 'getCurrUserApi').mockResolvedValue({
      userId: 1,
      userName: '张三',
      loginCode: 'user1',
      staffId: 101,
      entId: 200,
      lastLoginPartTimeJob: 2
    })
    vi.spyOn(authApi, 'getNavMenuApi').mockResolvedValue({ menus: [], permissions: [] })

    await authStore.switchPartTimeJob({ loginCode: 'user1', partTimeJobId: 2 })
    expect(authStore.sessionScopeVersion).toBeGreaterThan(versionBeforeSwitch)
    expect(getRecentDiagnosticErrors().length).toBe(0)
    expect(settingStore.theme).toBe(DEFAULT_THEME)
    await fetchDictItems('sm', 'biz_type')
    expect(dictSpy).toHaveBeenCalledTimes(3)
  })

  it('同域灰度 authMenus 双向读写兼容（D8）：新旧前端格式互通', async () => {
    const mockMenus: MenuNode[] = [
      { menuId: 1, menuName: '首页', menuUrl: '/home', state: 1 },
      { menuId: 2, menuName: '流程', menuUrl: '/flow', state: 1 }
    ]
    const mockPerms = ['oa:flow:add', 'oa:flow:edit']

    // 1. 验证新前端 fetchNavMenus 持久化格式为 { menus, permissions }
    vi.spyOn(authApi, 'getNavMenuApi').mockResolvedValue({
      menus: mockMenus,
      permissions: mockPerms
    })

    const authStore1 = useAuthStore()
    await authStore1.fetchNavMenus()

    const storedAuthMenus = swStorage.get<{ menus: MenuNode[]; permissions: string[] }>('authMenus')
    expect(storedAuthMenus).not.toBeNull()
    expect(storedAuthMenus?.menus).toEqual(mockMenus)
    expect(storedAuthMenus?.permissions).toEqual(mockPerms)

    // 2. 模拟旧前端先写 localStorage（仅写入 authMenus 对象，无 authMenuList 独立键）
    setActivePinia(createPinia())
    swStorage.clearOwnPrefix()
    swStorage.set('authMenus', {
      menus: mockMenus,
      permissions: mockPerms
    })

    // 新前端初始化读取：能够从 authMenus.menus 水合并自动派生 authMenuList
    const authStore2 = useAuthStore()
    expect(authStore2.authMenus).toEqual(mockMenus)
    expect(authStore2.permissions).toEqual(mockPerms)
    expect(authStore2.authMenuList.length).toBe(2)
    expect(authStore2.authMenuList[0].menuUrl).toBe('/home')
  })

  it('同域灰度权限共享：新前端写入后不调 clearOwnPrefix，旧前端覆写 authMenus（含权限缩减/置空）后新前端水合严格一致（D8）', async () => {
    // 1. 新前端先执行 fetchNavMenus 写入全量权限
    vi.spyOn(authApi, 'getNavMenuApi').mockResolvedValue({
      menus: [{ menuId: 1, menuName: '首页', menuUrl: '/home', state: 1 }],
      permissions: ['oa:doc:read', 'oa:doc:write', 'oa:doc:delete']
    })

    const authStore1 = useAuthStore()
    await authStore1.fetchNavMenus()
    expect(authStore1.permissions).toEqual(['oa:doc:read', 'oa:doc:write', 'oa:doc:delete'])
    expect(swStorage.get('permissions')).toBeNull() // 确认不写独立 permissions 键

    // 2. 不调用 clearOwnPrefix()！模拟用户切至同域旧前端发生角色权限缩减，旧前端直接覆写 authMenus
    swStorage.set('authMenus', {
      menus: [{ menuId: 1, menuName: '首页', menuUrl: '/home', state: 1 }],
      permissions: ['oa:doc:read'] // 权限缩减，仅剩 read
    })

    // 新前端重新初始化 Pinia 并水合
    setActivePinia(createPinia())
    const authStore2 = useAuthStore()
    // 核心断言：permissions 必须精确等于旧前端最新写入的缩减权限，不可残留旧权限
    expect(authStore2.permissions).toEqual(['oa:doc:read'])

    // 3. 再次模拟旧前端换号重登或被回收全部按钮权限（permissions 置空 []）
    swStorage.set('authMenus', {
      menus: [{ menuId: 1, menuName: '首页', menuUrl: '/home', state: 1 }],
      permissions: []
    })

    setActivePinia(createPinia())
    const authStore3 = useAuthStore()
    // 核心断言：permissions 必须精确等于空数组 []
    expect(authStore3.permissions).toEqual([])
  })

  it('跨标签页同步：兼容旧前端 clear() 派发 key === null 与被动退出不重复清理', () => {
    const authStore = useAuthStore()
    authStore.token = 'existing-token'
    authStore.isLogend = true

    const clearSpy = vi.spyOn(swStorage, 'clearOwnPrefix')

    const cleanup = authStore.initCrossTabSync()

    // 模拟旧前端 localStorage.clear() 产生的 key === null 事件
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: null,
        newValue: null
      })
    )

    // 内存状态已被重置
    expect(authStore.token).toBeNull()
    expect(authStore.isLogend).toBe(false)
    // 被动响应严禁重复写回或清理 localStorage
    expect(clearSpy).not.toHaveBeenCalled()

    cleanup()
  })

  it('登出（logout）：调用后端后仅清除本前缀键，保留 rememberStatus 和 loginCode（D15/LI-009）', async () => {
    vi.spyOn(authApi, 'logoutApi').mockResolvedValue()

    // 预设本地存储
    swStorage.set('token', 'active-token')
    swStorage.set('rememberStatus', 'accepted')
    swStorage.set('loginCode', 'saved-admin')

    const authStore = useAuthStore()
    authStore.token = 'active-token'
    authStore.isLogend = true

    await authStore.logout(true)

    expect(authStore.token).toBeNull()
    expect(authStore.isLogend).toBe(false)
    expect(swStorage.get('token')).toBeNull()

    // 记住账号信息被安全保留
    expect(swStorage.get('rememberStatus')).toBe('accepted')
    expect(swStorage.get('loginCode')).toBe('saved-admin')
  })

  it('设置 Store：声音与消息弹窗状态持久化', () => {
    const settingStore = useSettingStore()

    // 默认开启
    expect(settingStore.voiceStatus).toBe(true)
    expect(settingStore.msgWinAllowed).toBe(true)

    // 切换状态
    settingStore.toggleVoice()
    expect(settingStore.voiceStatus).toBe(false)
    expect(swStorage.get('voiceStatus')).toBe(false)

    settingStore.setMsgWin(false)
    expect(settingStore.msgWinAllowed).toBe(false)
    expect(swStorage.get('msgWinAllowed')).toBe(false)
  })

  it('LI-088 冷启动验活：有效会话刷新用户信息与缺失菜单，单飞复用并置 sessionVerified=true', async () => {
    let resolveUser: ((u: UserInfo) => void) | null = null
    const userSpy = vi.spyOn(authApi, 'getCurrUserApi').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveUser = resolve
        })
    )
    const navSpy = vi.spyOn(authApi, 'getNavMenuApi').mockResolvedValue({
      menus: [{ menuId: 1, menuName: '首页', menuUrl: '#/index/mfindex', state: 1 }],
      permissions: ['oa:read']
    })

    const authStore = useAuthStore()
    authStore.token = 'live-token'
    authStore.isLogend = true
    authStore.authMenus = []
    expect(authStore.sessionVerified).toBe(false)

    // 并发调用两次 verifyColdStartSession，应单飞复用同一次 getCurrUserApi
    const p1 = authStore.verifyColdStartSession()
    const p2 = authStore.verifyColdStartSession()
    expect(userSpy).toHaveBeenCalledTimes(1)
    expect(userSpy).toHaveBeenCalledWith({
      showError: false,
      skipAuthRedirect: true,
      showLoading: false
    })

    resolveUser!({ userId: 9, userName: '测试员', loginCode: 'tester' })
    const [r1, r2] = await Promise.all([p1, p2])

    expect(r1).toBe('valid')
    expect(r2).toBe('valid')
    expect(authStore.sessionVerified).toBe(true)
    expect(authStore.userInfo?.userId).toBe(9)
    expect(navSpy).toHaveBeenCalledWith({
      showError: false,
      skipAuthRedirect: true,
      showLoading: false
    })
    expect(authStore.authMenus.length).toBe(1)
  })

  it('LI-088 冷启动验活：后端返回 code=1 / HTTP 401 时静默清空旧缓存且保留 rememberStatus 与 loginCode', async () => {
    const { BusinessError, CODE_UNAUTHORIZED } = await import('@/core/http/types')
    swStorage.set('token', 'stale-token')
    swStorage.set('isLogend', true)
    swStorage.set('userInfo', { userId: 1, userName: '旧用户', loginCode: 'old' })
    swStorage.set('authMenus', { menus: [], permissions: [] })
    swStorage.set('rememberStatus', 'accepted')
    swStorage.set('loginCode', 'saved-user')

    setActivePinia(createPinia())
    vi.spyOn(authApi, 'getCurrUserApi').mockRejectedValue(
      new BusinessError(CODE_UNAUTHORIZED, '登录已失效', null)
    )
    const logoutApiSpy = vi.spyOn(authApi, 'logoutApi').mockResolvedValue()

    const authStore = useAuthStore()
    const res = await authStore.verifyColdStartSession()

    expect(res).toBe('invalid')
    expect(authStore.token).toBeNull()
    expect(authStore.isLogend).toBe(false)
    expect(authStore.sessionVerified).toBe(false)
    expect(logoutApiSpy).not.toHaveBeenCalled()
    expect(swStorage.get('token')).toBeNull()
    expect(swStorage.get('isLogend')).toBeNull()
    expect(swStorage.get('rememberStatus')).toBe('accepted')
    expect(swStorage.get('loginCode')).toBe('saved-user')
  })

  it('LI-088 冷启动验活：网络 5xx 异常保留本地缓存不误清并返回 network-error', async () => {
    swStorage.set('token', 'keep-token')
    swStorage.set('isLogend', true)
    setActivePinia(createPinia())
    vi.spyOn(authApi, 'getCurrUserApi').mockRejectedValue(new Error('Network Error'))

    const authStore = useAuthStore()
    const res = await authStore.verifyColdStartSession()

    expect(res).toBe('network-error')
    expect(authStore.token).toBe('keep-token')
    expect(authStore.isLogend).toBe(true)
    expect(authStore.sessionVerified).toBe(false)
    expect(swStorage.get('token')).toBe('keep-token')
  })
})
