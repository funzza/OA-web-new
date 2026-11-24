/**
 * T-0075 / LI-088 同域 /next/ 旧版过期 _SW_PRODUCTION_ 缓存冷启动加固 E2E
 * - 离线 Mock 套件（无后端依赖，E2E_FORCE_OFFLINE=1 下必过）：覆盖 code=1 与 HTTP 401，
 *   验证冷启动打开首页、业务深链、直接打开登录页均不闪现 AppShell/水印、无红框风暴、无死循环、
 *   清理旧鉴权缓存但保留 rememberStatus/loginCode、重新登录后精准回跳原业务深链。
 * - 14930 真后端套件：未设置 E2E_LOGIN_CODE / E2E_LOGIN_PWD 时自动 skip（D19），严禁打印任何凭据。
 */
import { test, expect, type Page } from '@playwright/test'
import { hasRealCredentials, STAGE3_SKIP_REASON } from './helpers/authSession'

const STORAGE_PREFIX = '_SW_PRODUCTION_'
const ENVELOPE_EXPIRES_MS = 1000 * 3600 * 24 * 365

interface ColdStartProbeWindow extends Window {
  __sawAppShell?: boolean
  __sawWatermark?: boolean
}

/** 预写模拟旧前端遗留的已过期 _SW_PRODUCTION_ 鉴权与记住账号缓存 */
async function seedStaleLegacyCache(page: Page, staleToken = 'stale-legacy-token-0001') {
  await page.addInitScript(
    (arg: { prefix: string; expires: number; token: string }) => {
      // 仅首次加载写入（防止登录后跳转或刷新重新覆盖新会话）
      if (window.sessionStorage.getItem('__li088_seeded__')) return
      window.sessionStorage.setItem('__li088_seeded__', '1')

      const now = Date.now()
      const entries: Record<string, unknown> = {
        token: arg.token,
        jwtToken: 'stale-legacy-jwt-0001',
        isLogend: true,
        isTemporary: false,
        userInfo: { userId: 9999, userName: '过期旧缓存用户', loginCode: 'stale_user' },
        authMenus: {
          menus: [
            { menuId: 1, menuName: '首页', menuUrl: '#/index/mfindex', state: 1 },
            { menuId: 2, menuName: '请假申请', menuUrl: '#/flow/holiday', state: 1 }
          ],
          permissions: ['oa:flow:view']
        },
        rememberStatus: 'accepted',
        loginCode: 'remembered_demo_user'
      }
      for (const [k, v] of Object.entries(entries)) {
        window.localStorage.setItem(
          `${arg.prefix}${k}`,
          JSON.stringify({ value: v, expires: arg.expires, time: now })
        )
      }
    },
    { prefix: STORAGE_PREFIX, expires: ENVELOPE_EXPIRES_MS, token: staleToken }
  )
}

/** 断言旧鉴权键已清空且 rememberStatus / loginCode 保留 */
async function expectStaleAuthClearedAndRememberKept(page: Page, expectedLoginCode?: string) {
  const snapshot = await page.evaluate((prefix: string) => {
    const read = (k: string) => {
      const raw = window.localStorage.getItem(`${prefix}${k}`)
      if (!raw) return null
      try {
        return JSON.parse(raw).value
      } catch {
        return raw
      }
    }
    return {
      token: read('token'),
      isLogend: read('isLogend'),
      userInfo: read('userInfo'),
      authMenus: read('authMenus'),
      rememberStatus: read('rememberStatus'),
      loginCode: read('loginCode')
    }
  }, STORAGE_PREFIX)

  expect(snapshot.token).toBeNull()
  expect(snapshot.isLogend).toBeNull()
  expect(snapshot.userInfo).toBeNull()
  expect(snapshot.authMenus).toBeNull()
  expect(snapshot.rememberStatus).toBe('accepted')
  if (expectedLoginCode) {
    expect(snapshot.loginCode).toBe(expectedLoginCode)
  }
}

test.describe('LI-088 离线 Mock：同域旧版过期 _SW_PRODUCTION_ 缓存冷启动加固', () => {
  test('1. 业务深链冷启动（code=1）：不闪现壳层/水印、清缓存保留记住账号、带 redirect 落登录页并重登回跳', async ({
    page
  }) => {
    let authed = false
    let appShellEverMounted = false
    let watermarkEverMounted = false

    await seedStaleLegacyCache(page)
    await page.addInitScript(() => {
      const probeWindow: ColdStartProbeWindow = window
      const observer = new MutationObserver(() => {
        if (document.querySelector('.app-layout')) {
          probeWindow.__sawAppShell = true
        }
        if (document.querySelector('#oa-watermark-container, .oa-watermark')) {
          probeWindow.__sawWatermark = true
        }
      })
      observer.observe(document.documentElement, { childList: true, subtree: true })
    })

    await page.route('**/oa/sm/user/getCurrUser**', async (route) => {
      if (!authed) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ code: 1, msg: '登录已失效', data: null })
        })
        return
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 0,
          data: {
            userId: 101,
            userName: '测试用户',
            loginCode: 'tester',
            entShortName: '宏发路桥',
            entName: '宏发路桥'
          }
        })
      })
    })

    await page.route('**/oa/sm/login**', async (route) => {
      authed = true
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 0,
          data: {
            token: 'fresh-token-2026',
            jwtToken: 'fresh-jwt-2026',
            isTemporary: false,
            days: 0
          }
        })
      })
    })

    await page.route('**/oa/sm/menu/nav**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 0,
          data: {
            menus: [
              { menuId: 1, menuName: '首页', menuUrl: '#/index/mfindex', state: 1, subMenus: [] },
              { menuId: 2, menuName: '请假申请', menuUrl: '#/flow/holiday', state: 1, subMenus: [] }
            ],
            permissions: ['oa:flow:view']
          }
        })
      })
    })

    // 拦截业务页面后续辅助接口，避免离线环境 500 噪音
    await page.route('**/oa/**', async (route) => {
      const url = route.request().url()
      if (
        url.includes('/sm/user/getCurrUser') ||
        url.includes('/sm/login') ||
        url.includes('/sm/menu/nav')
      ) {
        return route.fallback()
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ code: 0, data: { list: [], total: 0 } })
      })
    })

    await page.goto('/#/flow/holiday?wfInstId=123')
    await expect(page).toHaveURL(/#\/auth\/login\?redirect=/)
    const loginRedirect1 = await page.evaluate(() => {
      const hash = window.location.hash
      const idx = hash.indexOf('?')
      return idx >= 0 ? new URLSearchParams(hash.slice(idx + 1)).get('redirect') : null
    })
    expect(loginRedirect1).toBe('/flow/holiday?wfInstId=123')
    await expect(page.locator('.login-page')).toBeVisible()

    // 断言 ① 不闪现业务壳层与水印，且无红框报错风暴
    appShellEverMounted = await page.evaluate(() => {
      const probeWindow: ColdStartProbeWindow = window
      return Boolean(probeWindow.__sawAppShell)
    })
    watermarkEverMounted = await page.evaluate(() => {
      const probeWindow: ColdStartProbeWindow = window
      return Boolean(probeWindow.__sawWatermark)
    })
    expect(appShellEverMounted).toBe(false)
    expect(watermarkEverMounted).toBe(false)
    expect(await page.locator('.el-message--error').count()).toBe(0)

    // 断言 ② 旧鉴权缓存已清空且 rememberStatus / loginCode 保留
    await expectStaleAuthClearedAndRememberKept(page, 'remembered_demo_user')

    // 断言 ④ 重新登录后精准回跳原业务深链
    await page.locator('input[autocomplete="username"]').fill('tester')
    await page.locator('input[autocomplete="current-password"]').fill('DemoPwd123')
    await page.locator('button.submit-btn').click()

    await expect(page).toHaveURL(/#\/flow\/holiday\?wfInstId=123/)
    await expect(page.locator('.app-layout')).toBeVisible()
    // 正向断言：重新登录进入业务壳层后真实水印 DOM 已挂载可见，反向证明冷启动观测选择器有效
    await expect(page.locator('#oa-watermark-container.oa-watermark')).toBeVisible()
  })

  test('2. 首页冷启动（HTTP 401）：静默清缓存落登录页，无红框风暴且不闪现壳层', async ({
    page
  }) => {
    await seedStaleLegacyCache(page)
    await page.route('**/oa/sm/user/getCurrUser**', async (route) => {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ code: 401, msg: 'Unauthorized' })
      })
    })

    await page.goto('/#/index/mfindex')
    await expect(page).toHaveURL(/#\/auth\/login\?redirect=/)
    const loginRedirect2 = await page.evaluate(() => {
      const hash = window.location.hash
      const idx = hash.indexOf('?')
      return idx >= 0 ? new URLSearchParams(hash.slice(idx + 1)).get('redirect') : null
    })
    expect(loginRedirect2).toBe('/index/mfindex')
    await expect(page.locator('.login-page')).toBeVisible()
    await expect(page.locator('.app-layout')).toHaveCount(0)
    await expect(page.locator('#oa-watermark-container, .oa-watermark')).toHaveCount(0)
    await expect(page.locator('.el-message--error')).toHaveCount(0)
    await expectStaleAuthClearedAndRememberKept(page, 'remembered_demo_user')
  })

  test('3. 直接打开 /#/auth/login（HTTP 401）：原地停留登录页，彻底杜绝往返死循环', async ({
    page
  }) => {
    let verifyCount = 0
    await seedStaleLegacyCache(page)
    await page.route('**/oa/sm/user/getCurrUser**', async (route) => {
      verifyCount += 1
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ code: 401, msg: 'Unauthorized' })
      })
    })

    await page.goto('/#/auth/login')
    await expect(page).toHaveURL(/#\/auth\/login$/)
    await expect(page.locator('.login-page')).toBeVisible()
    await page.waitForTimeout(300)
    expect(verifyCount).toBe(1)
    await expect(page.locator('.app-layout')).toHaveCount(0)
    await expect(page.locator('#oa-watermark-container, .oa-watermark')).toHaveCount(0)
    await expect(page.locator('.el-message--error')).toHaveCount(0)
    await expectStaleAuthClearedAndRememberKept(page, 'remembered_demo_user')
  })
})

test.describe('LI-088 14930 真后端：过期旧缓存冷启动深链与真实登录回跳', () => {
  test.beforeEach(() => {
    test.skip(!hasRealCredentials(), STAGE3_SKIP_REASON)
  })

  test('注入过期旧缓存冷启动深链 → 真后端拒绝清缓存落登录页 → 真实登录精准回跳原深链', async ({
    page
  }) => {
    const loginCode = (process.env.E2E_LOGIN_CODE ?? '').trim()
    const loginPwd = (process.env.E2E_LOGIN_PWD ?? '').trim()

    await seedStaleLegacyCache(page, 'expired-real-backend-token-0000')
    await page.goto('/#/flow/holiday?from=li088')

    await expect(page).toHaveURL(/#\/auth\/login\?redirect=/)
    const realRedirect = await page.evaluate(() => {
      const hash = window.location.hash
      const idx = hash.indexOf('?')
      return idx >= 0 ? new URLSearchParams(hash.slice(idx + 1)).get('redirect') : null
    })
    expect(realRedirect).toBe('/flow/holiday?from=li088')
    await expect(page.locator('.login-page')).toBeVisible()
    await expect(page.locator('.app-layout')).toHaveCount(0)
    await expect(page.locator('#oa-watermark-container, .oa-watermark')).toHaveCount(0)
    await expect(page.locator('.el-message--error')).toHaveCount(0)
    await expectStaleAuthClearedAndRememberKept(page, 'remembered_demo_user')

    await page.locator('input[autocomplete="username"]').fill(loginCode)
    await page.locator('input[autocomplete="current-password"]').fill(loginPwd)
    await page.locator('button.submit-btn').click()

    await expect(page).toHaveURL(/#\/flow\/holiday\?from=li088/)
    await expect(page.locator('.app-layout')).toBeVisible()
    await expect(page.locator('#oa-watermark-container.oa-watermark')).toBeVisible()
  })
})
