/**
 * Phase 3（T-0090）真 HTTP CSP 头零违规、双企业主题实拍、跨域无 Cookie 独立 App 兼容与三视口验真
 * 依据：docs/tasks/T-0090.md（SEC-039 / T-0084 / T-0082 / MF-5 / MF-6）
 */

import { test, expect, type APIRequestContext, type Browser, type Page } from '@playwright/test'
import * as authH from '../helpers/authSession'
import * as roleH from '../helpers/multiRoleAuth'
import * as cleanupH from './p3-cleanup-helpers'
import * as appH from './p3-csp-app-helpers'
import * as themeH from './p3-csp-theme-helpers'

type Snap = themeH.ThemeMetricsSnapshot
type VpRoute = readonly [string, string, string, 'login' | 'std' | 'flow']
type Id = number | string
const GB = appH.GRAY_PREVIEW_BASE
const GO = appH.GRAY_PREVIEW_ORIGIN
const THEME_KEY = `${authH.STORAGE_PREFIX}theme`
const OFF_FLOW = '/flow/holiday?wfInstId=9101&wfId=201'
const CORE_EPS = ['/sm/login', '/sm/menu/nav', '/sm/user/getCurrUser'] as const
const T = { timeout: 20000 }
let graySrv: appH.GrayPreviewServerHandle | null = null

test.beforeAll(async () => {
  test.setTimeout(300000)
  appH.ensureGrayDist()
  graySrv = await appH.startGrayPreviewServer(appH.GRAY_PREVIEW_PORT)
})
test.afterAll(async () => {
  await appH.stopGrayPreviewServer(graySrv)
  graySrv = null
})

const envTrim = (k: string) => (process.env[k] ?? '').trim()
const readCookie = (p: Page) => p.evaluate(() => document.cookie)
const offLogin = (p: Page) => uiLogin(p, GB, 'admin', 'Offline123')
const hasBlobImg = (p: Page) =>
  p.evaluate(() =>
    [...document.images].some((i) => i.src.startsWith('blob:') && i.naturalWidth > 0)
  )

async function goWait(p: Page, hash: string, sel: string) {
  await p.goto(`${GB}#${hash}`)
  await expect(p.locator(sel).first()).toBeVisible(T)
}

async function uiLogin(p: Page, base: string, code: string, pwd: string) {
  await p.goto(`${base}#/auth/login`)
  await expect(p.locator('.login-card')).toBeVisible()
  await p.locator('input[autocomplete="username"]').fill(code)
  await p.locator('input[autocomplete="current-password"]').fill(pwd)
  await p.locator('button.submit-btn').click()
  await expect(p).toHaveURL(/#\/index\/mfindex/i, T)
}

async function gotoStrictHeaders(p: Page, url: string) {
  const jsWait = p.waitForResponse((r) => /\/next\/assets\/.*\.js(\?|$)/.test(r.url()))
  const docRes = await p.goto(url)
  const hdr = appH.assertStrictGraySecurityHeaders(docRes ? docRes.headers() : {})
  appH.assertStrictGraySecurityHeaders((await jsWait).headers())
  return hdr
}

function checkContrast(l: Snap, d: Snap, rich = false, fails?: string[]) {
  try {
    expect([l.theme, d.theme]).toEqual(['chengkong', 'dark'])
    const ks = ['tokenBg', 'tokenCard', 'tokenText', 'bodyBg', 'bodyColor'] as const
    ks.forEach((k) => expect(d[k], `${d.label}.${k}`).not.toBe(l[k]))
    expect(d.wangTextareaBg !== l.wangTextareaBg && d.wangToolbarBg !== l.wangToolbarBg).toBe(true)
    if (!rich) return
    expect(l.hasRichEditor && d.hasRichEditor).toBe(true)
    expect(d.richTextareaComputedBg).not.toBe(l.richTextareaComputedBg)
    expect(d.richToolbarComputedBg).not.toBe(l.richToolbarComputedBg)
  } catch (err: unknown) {
    if (!fails) throw err
    fails.push(`${d.label}: ${err instanceof Error ? err.message.split('\n')[0] : String(err)}`)
  }
}

type CspCfg = { infoId: string; flowHash: string; avatar: boolean }
type Pr = appH.WindowPrintStubHandle
type Mon = appH.CspAndPrintMonitorHandle

async function runCspJourney(p: Page, c: CspCfg, pr: Pr, mon: Mon) {
  const wm = p.locator('#oa-watermark-container')
  await expect(wm).toBeVisible(T)
  const bg = await wm.evaluate((el) => getComputedStyle(el).backgroundImage)
  expect(bg).toContain('data:image/png;base64,')
  if (c.avatar) await expect(p.locator('.user-avatar-img')).toHaveAttribute('src', /^blob:/)
  const hasBlob = await hasBlobImg(p)
  if (c.avatar) expect(hasBlob).toBe(true)
  if (c.infoId) await goWait(p, `/info/detail?wfInstId=${c.infoId}`, '.detail-card')
  await goWait(p, '/stat/attenallege', '.stat-atten-allege-view')
  await p.locator('.el-radio-button', { hasText: '统计图表' }).click()
  await expect(p.locator(c.avatar ? '.oa-chart canvas' : '.oa-chart').first()).toBeVisible(T)
  await pr.reset()
  await goWait(p, c.flowHash, '.flow-shell')
  await p.locator('.form-actionbar .action-btn-print').click()
  await expect.poll(() => pr.getCallCount(), { timeout: 5000 }).toBeGreaterThanOrEqual(1)
  expect(mon.clodopRequests).toEqual([])
  await p.locator('.form-tabbar button[role="tab"]', { hasText: '流程图' }).click()
  await expect(p.locator('.lf-canvas-container svg').first()).toBeVisible(T)
  await goWait(p, '/performance/evaluator/score', '.evaluator-score-page')
  await expect(p.locator('a[href^="javascript:"]')).toHaveCount(0)
  return { hasWatermarkDataUri: bg.includes('data:image/png;base64,'), hasBlob }
}

async function inspectOverflow(page: Page) {
  return page.evaluate(() => {
    const cw = document.documentElement.clientWidth
    const hits: Array<[number, string]> = []
    for (const e of document.querySelectorAll<HTMLElement>('*')) {
      const r = Math.round(e.getBoundingClientRect().right)
      if (r > cw + 1) hits.push([r, `${e.tagName}.${String(e.className).slice(0, 20)}=${r}`])
    }
    const top = hits.sort((a, b) => b[0] - a[0]).slice(0, 6)
    return `${document.documentElement.scrollWidth}/${cw}[${top.map((x) => x[1]).join(',')}]`
  })
}

type VpOpt = { p: string; flow: string; auth: () => Promise<void>; dark?: boolean }
async function runVpSuite(page: Page, { p, flow, auth, dark = false }: VpOpt) {
  const mon = await appH.attachCspAndPrintMonitor(page)
  const [out, fails]: [string[], string[]] = [[], []]
  const scan = async (routes: readonly VpRoute[]) => {
    for (const [label, hash, sel, kind] of routes) {
      await page.setViewportSize({ width: 1280, height: 720 })
      await goWait(page, hash, sel)
      for (const vp of Object.values(themeH.PHASE3_VIEWPORTS)) {
        const tag = `${label}@${vp.name}`
        const mob = vp.width <= 960
        try {
          const r = await themeH.assertViewportFit(page, vp, {
            label: tag,
            checkMobileDrawer: kind !== 'login' && mob,
            checkFlowActionBar: kind === 'flow' && mob
          })
          const s = `${r.scrollWidth}/${r.clientWidth}:${+r.mobileDrawerVerified}${+r.flowActionBarVerified}`
          out.push(`${tag}:${s}`)
        } catch (err: unknown) {
          const info = await inspectOverflow(page)
          fails.push(`${tag}(${info}): ${err instanceof Error ? err.message.split('\n')[0] : ''}`)
          out.push(`${tag}:FAIL(${info})`)
        }
      }
    }
    await page.setViewportSize({ width: 1280, height: 720 })
  }
  await scan([[`${p}-login`, '/auth/login', '.login-card', 'login']])
  await auth()
  await scan([
    [`${p}-home`, '/index/mfindex', '.home-hero-banner', 'std'],
    [`${p}-list`, '/system/user', '.el-table', 'std'],
    [`${p}-flow`, flow, '.flow-shell', 'flow']
  ])
  if (dark) {
    await themeH.toggleThemeAndAssert(page, 'dark')
    await scan([[`${p}-home-dark`, '/index/mfindex', '.home-hero-banner', 'std']])
    await themeH.toggleThemeAndAssert(page, 'chengkong')
  }
  console.log(`[P3-VP-${p.toUpperCase()}] ${JSON.stringify({ out, fails })}`)
  expect(fails, `${p} 三视口严禁横向溢出或适配失败`).toEqual([])
  await mon.assertClean(`${p} · 三视口与安全区`)
}

async function discoverLiveIds(req: APIRequestContext, token: string) {
  type Row = { wfInstId?: Id; wfId?: Id; baseUrl?: string; wfName?: string }
  type FRow = { fileId?: Id; attachId?: Id; logoId?: Id; photoId?: Id }
  type Box = FRow & { infos?: Row[]; fileInfos?: FRow[]; list?: FRow[] }
  const get = async <R>(ep: string) => {
    const r = await req.get(`${GO}${ep}`, { headers: { token } })
    return r.ok() ? ((await r.json()) as { data?: R }).data : undefined
  }
  const postOpts = { headers: { token }, data: [1, 2, 3, 4] }
  const ir = await req.post(`${GO}/oa/busi/index/listInfoByBigCates`, postOpts)
  const infos = ir.ok() ? (((await ir.json()) as { data?: Box[] }).data ?? []) : []
  const infoId = String(infos.flatMap((g) => g.infos ?? []).find((x) => x.wfInstId)?.wfInstId ?? '')
  const wfs = (await get<Row[]>('/oa/wf/list')) ?? []
  const wf = wfs.find((i) => /holiday/i.test(i.baseUrl ?? '') || (i.wfName ?? '').includes('请假'))
  const det = infoId ? await get<Box>(`/oa/busi/info/info?wfInstId=${infoId}`) : undefined
  const usr = await get<Box>('/oa/sm/user/getCurrUser')
  const fdl = (await get<FRow[]>('/oa/busi/index/filedownList')) ?? []
  const ids: Array<Id | undefined> = [usr?.logoId, usr?.photoId]
  ;[...(det?.fileInfos ?? []), ...fdl].forEach((x) => ids.push(x.fileId ?? x.attachId))
  const uniq = [...new Set(ids.map((x) => String(x ?? '')).filter((x) => Number(x) > 0))]
  const wfId = String((wf ?? wfs[0])?.wfId ?? '')
  const flowHash = `/flow/holiday${wfId ? `?wfId=${wfId}` : ''}`
  return { infoId, flowHash, fileIds: uniq.slice(0, 8) }
}

async function snapState(p: Page, name: string, isDialog: boolean) {
  if (isDialog) {
    await p.locator('.feedback-trigger-btn').click()
    await expect(p.locator('.el-dialog:visible').first()).toBeVisible()
  }
  await p.waitForTimeout(450)
  const m = await themeH.collectThemeMetrics(p, name)
  await themeH.savePhase3Screenshot(p, `${name}.png`, { fullPage: !isDialog })
  if (isDialog) await p.keyboard.press('Escape')
  return m
}

async function captureDarkLogin(browser: Browser) {
  const ctx = await browser.newContext({ baseURL: GO })
  try {
    const p = await ctx.newPage()
    const seed = (k: string) =>
      localStorage.setItem(k, JSON.stringify({ value: 'dark', expires: 864e5, time: Date.now() }))
    await p.addInitScript(seed, THEME_KEY)
    await goWait(p, '/auth/login', '.login-card')
    return await snapState(p, 'live-login-dark', false)
  } finally {
    await ctx.close()
  }
}

async function assertStaffLogoutReset(p: Page) {
  await roleH.assertSafeAuxiliaryLogout(p, 'staff')
  await expect(p.locator('html')).toHaveAttribute('data-theme', 'chengkong')
  expect(await p.evaluate((k) => localStorage.getItem(k), THEME_KEY)).toBeNull()
}

async function verifyStaffLogoutReset(browser: Browser, req: APIRequestContext) {
  if (!roleH.hasRoleCredentials('staff')) return
  const opts = { contextOptions: { baseURL: GO } }
  const { context, page } = await roleH.createIsolatedRoleContext(browser, req, 'staff', opts)
  try {
    await goWait(page, '/index/mfindex', '.home-hero-banner')
    await themeH.toggleThemeAndAssert(page, 'dark')
    await assertStaffLogoutReset(page)
  } finally {
    await context.close()
  }
}

async function assertDarkAfterReload(p: Page) {
  await p.reload()
  await expect(p.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(p.locator('.theme-toggle-btn')).toHaveAttribute('aria-pressed', 'true')
}

async function seedAndBootMain(page: Page, request: APIRequestContext) {
  await authH.ensureStage3Session(page, request)
  await page.goto(`${GO}/__gray_health__`)
}

const PNG1X1 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='

/** 跨源 /dlid/ 探测；候选 fileId 全失败时回退上传并结构化返回登记（交 T-0091 清理 sm_file 行与物理文件） */
const fallbackProbeDlid = (p: Page, fids: string[]) => {
  const key = `${authH.STORAGE_PREFIX}token`
  return cleanupH.probeDlidWithFallbackUpload(p, appH.APP_COMPAT_API_BASE_URL, key, fids, PNG1X1)
}

/* ========================= 块 A：离线必跑（零 14930 依赖） ========================= */

test.describe('Phase 3（T-0090）块 A · 离线必跑真 CSP / 双主题 / 三视口', () => {
  test('A1-真 HTTP CSP 响应头硬断言 + 严格 CSP 零违规全关键场景遍历', async ({ page }) => {
    const mocks = await themeH.installGrayOfflineMocks(page)
    const mon = await appH.attachCspAndPrintMonitor(page)
    const printStub = await appH.stubWindowPrint(page)
    const hdr = await gotoStrictHeaders(page, GB)
    console.log(`[P3-OFFLINE-CSP] ${JSON.stringify(hdr)}`)
    await offLogin(page)
    await runCspJourney(page, { infoId: '9001', flowHash: OFF_FLOW, avatar: true }, printStub, mon)
    expect(mocks.dlidRequestUrls.length).toBeGreaterThan(0)
    await mon.assertClean('块 A1 · 离线严格 CSP 全场景遍历')
  })

  test('A2-双企业主题切换、刷新持久化、wangEditor 令牌对比与登出复位', async ({ page }) => {
    await themeH.installGrayOfflineMocks(page)
    const mon = await appH.attachCspAndPrintMonitor(page)
    await offLogin(page)
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'chengkong')
    await goWait(page, '/flow/culture', '.w-e-text-container')
    const richLight = await themeH.collectThemeMetrics(page, 'offline-rich-light')
    await themeH.toggleThemeAndAssert(page, 'dark')
    checkContrast(richLight, await themeH.collectThemeMetrics(page, 'offline-rich-dark'), true)
    await assertDarkAfterReload(page)
    await assertStaffLogoutReset(page)
    await mon.assertClean('块 A2 · 离线双主题与登出复位')
  })

  test('A3-三档视口零横向溢出与 H5 抽屉/流程底栏/安全区验真', async ({ page }) => {
    await themeH.installGrayOfflineMocks(page)
    await runVpSuite(page, { p: 'off', flow: OFF_FLOW, auth: () => offLogin(page) })
  })
})

/* ========================= 块 B：14930 实网验证（离线跳过） ========================= */

test.describe('Phase 3（T-0090）块 B · 14930 实网真 CSP / 双主题 / 5176 独立 App / 三视口', () => {
  test.beforeEach(() => {
    const off = !authH.hasRealCredentials() || process.env.E2E_FORCE_OFFLINE === '1'
    test.skip(off, authH.STAGE3_SKIP_REASON)
  })

  test('B1-实网 /next/ 严格 CSP 响应头与全关键场景零违规遍历', async ({ page, request }) => {
    const mon = await appH.attachCspAndPrintMonitor(page)
    const printStub = await appH.stubWindowPrint(page)
    const hdr = await gotoStrictHeaders(page, `${GB}#/auth/login`)
    await expect(page.locator('.login-card')).toBeVisible()
    const main = await roleH.ensureRoleSession(request, 'main')
    const ids = await discoverLiveIds(request, main.token)
    await seedAndBootMain(page, request)
    await goWait(page, '/index/mfindex', '.home-hero-banner')
    const cfg = { infoId: ids.infoId, flowHash: ids.flowHash, avatar: false }
    const homeMedia = await runCspJourney(page, cfg, printStub, mon)
    console.log(`[P3-LIVE-B1] ${JSON.stringify({ cspLen: hdr.csp.length, ids, homeMedia })}`)
    await mon.assertClean('块 B1 · 14930 实网严格 CSP 全场景遍历')
  })

  test('B2-实网双主题 7 类页面量化对比截图与辅号登出复位', async ({ browser, page, request }) => {
    const mon = await appH.attachCspAndPrintMonitor(page)
    const main = await roleH.ensureRoleSession(request, 'main')
    const ids = await discoverLiveIds(request, main.token)
    const themeFails: string[] = []
    await goWait(page, '/auth/login', '.login-card')
    const loginL = await snapState(page, 'live-login-light', false)
    const loginD = await captureDarkLogin(browser)
    checkContrast(loginL, loginD, false, themeFails)
    const pairs = [{ page: 'login', light: loginL, dark: loginD }]
    await seedAndBootMain(page, request)
    const targets = [
      ['home', '/index/mfindex', '.home-hero-banner', 'std'],
      ['list', '/system/user', '.el-table', 'std'],
      ['flow', ids.flowHash, '.flow-shell', 'std'],
      ['wangeditor', '/flow/culture', '.w-e-text-container', 'rich'],
      ['echarts', '/stat/attenallege', '.stat-atten-allege-view', 'chart'],
      ['dialog', '/index/mfindex', '.home-hero-banner', 'dialog']
    ] as const
    for (const [key, hash, sel, mode] of targets) {
      await goWait(page, hash, sel)
      if (mode === 'chart') {
        await page.locator('.el-radio-button', { hasText: '统计图表' }).click()
        await expect(page.locator('.oa-chart').first()).toBeVisible(T)
      }
      const light = await snapState(page, `live-${key}-light`, mode === 'dialog')
      await themeH.toggleThemeAndAssert(page, 'dark')
      if (key === 'home') await assertDarkAfterReload(page)
      const dark = await snapState(page, `live-${key}-dark`, mode === 'dialog')
      checkContrast(light, dark, mode === 'rich', themeFails)
      pairs.push({ page: key, light, dark })
      await themeH.toggleThemeAndAssert(page, 'chengkong')
    }
    await verifyStaffLogoutReset(browser, request)
    expect(await authH.isSessionAlive(request, main.token)).toBe(true)
    console.log(`[P3-LIVE-THEME] ${JSON.stringify({ pairs, themeFails })}`)
    expect(themeFails, '全部 7 类代表页双主题切换须全部生效').toEqual([])
    await mon.assertClean('块 B2 · 14930 实网双企业主题验收')
  })

  test('B3-MF-5 独立 App 跨域无 Cookie 实证（5176 → 14930）', async ({ browser, request }) => {
    test.setTimeout(300000)
    const apiBase = appH.APP_COMPAT_API_BASE_URL
    const main = await roleH.ensureRoleSession(request, 'main')
    const ids = await discoverLiveIds(request, main.token)
    const distDir = appH.ensureAppCompatDist({ apiBaseUrl: apiBase })
    const srv = await appH.startStandaloneAppServer(appH.STANDALONE_APP_DEFAULT_PORT, { distDir })
    const role = roleH.hasRoleCredentials('approver') ? 'approver' : 'main'
    const pf = role === 'approver' ? 'E2E_APPROVER_LOGIN_' : 'E2E_LOGIN_'
    const [code, pwd] = [envTrim(`${pf}CODE`), envTrim(`${pf}PWD`)]
    expect(Boolean(code && pwd)).toBe(true)
    const ctx = await browser.newContext({ baseURL: srv.origin })
    try {
      const p = await ctx.newPage()
      const mon = await appH.attachCspAndPrintMonitor(p)
      const netFails: string[] = []
      const apiRes = new Map<string, { url: string; status: number; code: number | null }>()
      const dlids: Array<{ status: number; ct: string }> = []
      const oaPre = `${srv.origin}/oa/`
      p.on('request', (q) => q.url().startsWith(oaPre) && netFails.push(`oa:${q.url()}`))
      p.on('requestfailed', (q) => q.url().startsWith(apiBase) && netFails.push(`cors:${q.url()}`))
      p.on('response', (res) => {
        const u = res.url()
        if (!u.startsWith(apiBase)) return
        const st = res.status()
        if (u.includes('/dlid/')) {
          return void dlids.push({ status: st, ct: res.headers()['content-type'] ?? '' })
        }
        const hit = CORE_EPS.find((ep) => new URL(u).pathname.endsWith(ep))
        if (!hit) return
        const put = (code: number | null) => apiRes.set(hit, { url: u, status: st, code })
        void res.json().then(
          (b: { code?: number }) => put(b.code ?? null),
          () => put(null)
        )
      })
      await p.goto(`${srv.origin}/#/auth/login`)
      expect(await readCookie(p)).toBe('')
      await uiLogin(p, `${srv.origin}/`, code, pwd)
      await expect(p.locator('.home-hero-banner')).toBeVisible(T)
      await p.waitForTimeout(1000)
      for (const ep of CORE_EPS) {
        const r = apiRes.get(ep)
        expect([r?.url.startsWith(apiBase), r?.status, r?.code], ep).toEqual([true, 200, 0])
      }
      const isBin = (d: { status: number; ct: string }) =>
        d.status === 200 && !d.ct.includes('json')
      const domOk = (await hasBlobImg(p)) && dlids.some(isBin)
      const fb = domOk ? null : await fallbackProbeDlid(p, ids.fileIds)
      if (fb?.uploadedFileId) {
        cleanupH.logUploadedFile('p3-csp-theme-app-compat', fb.uploadedFileName, {
          fileId: fb.uploadedFileId,
          filePath: fb.uploadedFilePath
        })
      }
      const blobOk = domOk || Boolean(fb?.ok)
      const log = { role, eps: Object.fromEntries(apiRes), dlids, blobOk, candIds: ids.fileIds }
      console.log(`[P3-LIVE-B3-APP] ${JSON.stringify(log)}`)
      expect(dlids.some(isBin) && blobOk, '跨源 /dlid/ 须返回 200 非 JSON 并转 blob:').toBe(true)
      expect([await readCookie(p), netFails]).toEqual(['', []])
      await mon.assertClean('块 B3 · 独立 App 5176 -> 14930 跨源无 Cookie')
    } finally {
      await ctx.close()
      await srv.stop()
    }
    expect(await authH.isSessionAlive(request, main.token)).toBe(true)
  })

  test('B4-实网三档视口零横向溢出与 H5 抽屉/流程底栏/安全区', async ({ page, request }) => {
    const auth = () => seedAndBootMain(page, request)
    await runVpSuite(page, { p: 'live', flow: '/flow/holiday', auth, dark: true })
  })
})
