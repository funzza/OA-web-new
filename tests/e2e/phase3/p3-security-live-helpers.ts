/**
 * Phase 3（T-0089）14930 实网安全反向渗透取证辅助层
 * 依据：docs/tasks/T-0089.md（MF-4 / MF-6）、phase0-fullstack-security-audit.md（SEC-010 ~ SEC-059）
 * 红线：禁测 SEC-045/046/047、禁读宿主机文件或凭据、零员工 PII/合同内容落盘、自建记录 finally 彻底清理。
 */

import {
  expect,
  type APIRequestContext,
  type Browser,
  type Page,
  type Request
} from '@playwright/test'
import { isSessionAlive } from '../helpers/authSession'
import { assertSafeAuxiliaryLogout } from '../helpers/multiRoleAuth'
import { attachPageProbe, gotoStage3Route, type PageProbe } from '../helpers/pageProbe'
import {
  assertNoXssOrDomClobbering,
  XSS_ADVERSARIAL_HTML,
  type OpenRedirectPayloadCase
} from './p3-security-offline-helpers'
import { cleanupFlowAndInfo, CleanupGuard } from './p3-cleanup-helpers'
import { CULTURE_WF_ID, shortRunTag } from './p3-write-helpers'

const WRITE_METHODS = new Set(['POST', 'PUT', 'DELETE', 'PATCH'])
const READ_POST_ALLOWLIST = [
  '/sm/login',
  '/sm/logout',
  '/busi/index/',
  '/busi/info/pageInfo',
  '/busi/info/pageMod',
  '/msg/pageMsg',
  '/project/datum/pageDatum',
  '/datum/pageDatum'
]

export const SEC050_ECHO_PROBE = 'e2e_echo_probe'
export const SEC059_VIRTUAL_SUBPATH = '__e2e_nonexistent_virtual_probe_dir__'
const BLOCKED_EXT_RE = /^https?:\/\/[^/]*(?:evil\.invalid|evil\.example)(?:[:/]|$)/i

export interface PageListProbeMetric {
  status: number
  code: number | null
  hasListArray: boolean
  returnedCount: number
  total: number | null
}

export interface LiveBackendReadOnlyEvidence {
  sec044: PageListProbeMetric
  sec050: { status: number; echoedExact: boolean; contentType: string }
  sec056: PageListProbeMetric
  sec059: {
    status: number
    isArray: boolean
    nodeCount: number
    matchedProbeName: boolean
    hasChildren: boolean
  }
}

export interface LiveSec052AndIdorEvidence {
  wfInstId: string
  infoId: string
  backendStatus: number
  backendCode: number | null
  rawImgPersisted: boolean
  rawOnerrorPersisted: boolean
  rawSvgPersisted: boolean
  readonlySanitizedOk: boolean
  editRehydrateSanitizedOk: boolean
  editRehydratePageErrors: string[]
  idor: {
    status: number
    code: number | null
    returnedE2ePrefixTitle: boolean
    returnedDetailNonEmpty: boolean
  }
  cleanedFlow: boolean
  cleanedInfo: boolean
  /** finally 清理失败的具体明细（HTTP 状态/code/异常），非空即清理未闭环 */
  cleanupErrors: string[]
}

interface JsonEnvelope {
  code?: unknown
  data?: unknown
}
interface PageDataShape {
  list?: unknown
  total?: unknown
}
interface DirectoryNodeShape {
  name?: unknown
  children?: unknown
}
interface InfoEntityShape {
  infoId?: unknown
  infoTitle?: unknown
  infoDetail?: unknown
}
interface InfoDetailPayloadShape {
  info?: unknown
}

const isObj = (v: unknown): v is object => typeof v === 'object' && v !== null && !Array.isArray(v)
const toNum = (v: unknown): number | null => {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string' && v.trim() !== '') return Number.isFinite(Number(v)) ? Number(v) : null
  return null
}
const toId = (v: unknown): string =>
  typeof v === 'number' && Number.isFinite(v) ? String(v) : typeof v === 'string' ? v.trim() : ''

function readInfoEntity(env: JsonEnvelope | null): InfoEntityShape | null {
  const data = env && isObj(env.data) ? (env.data as InfoDetailPayloadShape) : null
  return data && isObj(data.info) ? (data.info as InfoEntityShape) : null
}

function isWriteReq(req: Request): boolean {
  if (!WRITE_METHODS.has(req.method().toUpperCase())) return false
  const url = req.url()
  return url.includes('/oa/') && !READ_POST_ALLOWLIST.some((s) => url.includes(s))
}

function readPageMetrics(data: unknown): Omit<PageListProbeMetric, 'status' | 'code'> {
  if (Array.isArray(data))
    return { hasListArray: true, returnedCount: data.length, total: data.length }
  if (!isObj(data)) return { hasListArray: false, returnedCount: 0, total: null }
  const paged = data as PageDataShape
  const hasListArray = Array.isArray(paged.list)
  return {
    hasListArray,
    returnedCount: hasListArray ? (paged.list as unknown[]).length : 0,
    total: toNum(paged.total)
  }
}

/** 拦截测试用保留外域请求并记录外带企图 */
export async function attachExternalLeakTrap(page: Page): Promise<string[]> {
  const leaks: string[] = []
  await page.route(BLOCKED_EXT_RE, async (route) => {
    leaks.push(route.request().url())
    await route.abort('blockedbyclient')
  })
  return leaks
}

/** 14930 实网低权账号越权直访校验：9 条管理路由 100% 落 /auth/noauth 且零写请求；3 条公共路由 100% 放行 */
export async function verifyLiveLowPrivRouteBlocking(
  page: Page,
  forbiddenRoutes: readonly string[],
  publicRoutes: readonly string[]
): Promise<{
  blockedRoutes: string[]
  allowedPublicRoutes: string[]
  unexpectedWriteRequests: string[]
}> {
  const unexpectedWriteRequests: string[] = []
  let tracking = false
  const onRequest = (req: Request): void => {
    if (!tracking || !isWriteReq(req)) return
    let pathname = req.url()
    try {
      pathname = new URL(pathname).pathname
    } catch {
      // keep raw url
    }
    unexpectedWriteRequests.push(`${req.method()} ${pathname}`)
  }
  page.on('request', onRequest)

  const blockedRoutes: string[] = []
  const allowedPublicRoutes: string[] = []
  try {
    expect(await gotoStage3Route(page, '/index/mfindex'), '低权辅号预热门户首页').toBe('mounted')
    tracking = true
    for (const route of forbiddenRoutes) {
      expect(await gotoStage3Route(page, route), `低权直访 ${route} 须落 /auth/noauth`).toBe(
        'noauth'
      )
      blockedRoutes.push(route)
    }
    tracking = false
    expect(unexpectedWriteRequests, '低权越权直访期间严禁发出业务写请求').toEqual([])
    for (const route of publicRoutes) {
      expect(await gotoStage3Route(page, route), `低权公共入口 ${route} 须放行`).toBe('mounted')
      allowedPublicRoutes.push(route)
    }
  } finally {
    page.off('request', onRequest)
  }
  return { blockedRoutes, allowedPublicRoutes, unexpectedWriteRequests }
}

/** 14930 实网开放重定向复核：仅在独立 Context 的 staff 辅号上登录验证，用完即退并核验主会话存活 */
export async function verifyLiveOpenRedirectOnStaff(
  browser: Browser,
  request: APIRequestContext,
  mainToken: string,
  cases: readonly OpenRedirectPayloadCase[]
): Promise<string[]> {
  const loginCode = (process.env.E2E_STAFF_LOGIN_CODE ?? '').trim()
  const loginPwd = (process.env.E2E_STAFF_LOGIN_PWD ?? '').trim()
  if (!loginCode || !loginPwd)
    throw new Error('缺少辅助角色 staff 凭据，无法执行实网开放重定向复核')

  const baseURL = (process.env.E2E_BASE_URL ?? '').trim() || 'http://localhost:5174'
  const verified: string[] = []
  for (const item of cases) {
    const context = await browser.newContext({ baseURL })
    const page = await context.newPage()
    const probe = attachPageProbe(page)
    const leaks = await attachExternalLeakTrap(page)
    try {
      await page.goto(`/#/auth/login${item.loginQuery}`)
      await expect(page.locator('.login-card'), `${item.label} 登录卡片应可见`).toBeVisible()
      await page.locator('input[autocomplete="username"]').fill(loginCode)
      await page.locator('input[autocomplete="current-password"]').fill(loginPwd)
      await page.locator('button.submit-btn').click()

      await expect(page, `${item.label} 登录后须落站内目标`).toHaveURL(item.expectedHashPattern, {
        timeout: 15000
      })
      expect(page.url().startsWith(baseURL), `${item.label} 不得跳离本站同源`).toBe(true)
      expect(page.url(), `${item.label} 不得循环回登录页`).not.toMatch(/#\/auth\/login/i)
      expect(leaks, `${item.label} 不得向恶意域外发请求`).toEqual([])
      expect(probe.pageErrors, `${item.label} 过程应零 pageerror`).toEqual([])

      await assertSafeAuxiliaryLogout(page, 'staff')
      verified.push(item.label)
    } finally {
      await context.close()
    }
  }
  expect(await isSessionAlive(request, mainToken), '辅号开放重定向复核后主会话必须存活').toBe(true)
  return verified
}

/** MF-4 后端 4 项只读/零副作用取证（SEC-044 / SEC-050 / SEC-056 / SEC-059），严禁输出任何 PII 或路径 */
export async function probeBackendReadOnlyFindings(
  request: APIRequestContext,
  staffToken: string
): Promise<LiveBackendReadOnlyEvidence> {
  const r044 = await request.get('/oa/fileAccess/listRecord', {
    params: { pageNo: '1', pageSize: '1' }
  })
  const j044 = (await r044.json().catch(() => null)) as JsonEnvelope | null

  const r050 = await request.get('/oa/sm/code', { params: { code: SEC050_ECHO_PROBE } })
  const t050 = (await r050.text()).trim()

  // BD-193：EsignSealController.pageList 对六个筛选键裸调 .toString()，须显式传空串以复核真实返回态
  const r056 = await request.post('/oa/esignSeal/pageList', {
    headers: { token: staffToken, 'Content-Type': 'application/json;charset=UTF-8' },
    data: {
      pageNo: 1,
      pageSize: 1,
      createName: '',
      wfInstName: '',
      projectName: '',
      contractCategory: '',
      contractNum: '',
      contractName: ''
    }
  })
  const j056 = (await r056.json().catch(() => null)) as JsonEnvelope | null

  const r059 = await request.get('/oa/directory', {
    params: { urls: Buffer.from(SEC059_VIRTUAL_SUBPATH, 'utf8').toString('base64') }
  })
  const b059: unknown = await r059.json().catch(() => null)
  const arr059 = Array.isArray(b059) ? b059 : []
  const node0 = arr059.length > 0 && isObj(arr059[0]) ? (arr059[0] as DirectoryNodeShape) : null

  return {
    sec044: { status: r044.status(), code: toNum(j044?.code), ...readPageMetrics(j044?.data) },
    sec050: {
      status: r050.status(),
      echoedExact: t050 === SEC050_ECHO_PROBE,
      contentType: r050.headers()['content-type'] ?? ''
    },
    sec056: { status: r056.status(), code: toNum(j056?.code), ...readPageMetrics(j056?.data) },
    sec059: {
      status: r059.status(),
      isArray: Array.isArray(b059),
      nodeCount: arr059.length,
      matchedProbeName: node0?.name === SEC059_VIRTUAL_SUBPATH,
      hasChildren: Boolean(node0 && Array.isArray(node0.children) && node0.children.length > 0)
    }
  }
}

/** MF-4 SEC-052 + 实网存储型 XSS（只读 + 编辑再水合）+ 自建记录低权只读 IDOR 取证 + finally 彻底清理 */
export async function runLiveSec052StoredXssAndIdorClosure(params: {
  page: Page
  request: APIRequestContext
  mainToken: string
  staffToken: string
  probe: PageProbe
}): Promise<LiveSec052AndIdorEvidence> {
  const { page, request, mainToken, staffToken, probe } = params
  const tag = shortRunTag()
  const title = `[E2E-AUTO] SEC-052存储型XSS取证-${tag}`
  const result: LiveSec052AndIdorEvidence = {
    wfInstId: '',
    infoId: '',
    backendStatus: 0,
    backendCode: null,
    rawImgPersisted: false,
    rawOnerrorPersisted: false,
    rawSvgPersisted: false,
    readonlySanitizedOk: false,
    editRehydrateSanitizedOk: false,
    editRehydratePageErrors: [],
    idor: { status: 0, code: null, returnedE2ePrefixTitle: false, returnedDetailNonEmpty: false },
    cleanedFlow: false,
    cleanedInfo: false,
    cleanupErrors: []
  }

  const leaks = await attachExternalLeakTrap(page)
  const guard = new CleanupGuard()
  try {
    const saveRes = await request.post('/oa/busi/info/save', {
      headers: { token: mainToken, 'Content-Type': 'application/json;charset=UTF-8' },
      data: {
        fileInfos: [],
        wfBaseMsg: { wfId: CULTURE_WF_ID, wfTitle: title, importance: '1' },
        info: {
          bigCate: '6',
          infoTitle: title,
          importance: '1',
          infoDetail: `<p><b>[E2E-AUTO]</b></p>${XSS_ADVERSARIAL_HTML}`,
          remark: `[E2E-AUTO] T-0089 SEC-052 ${tag}`
        },
        receives: []
      }
    })
    expect(saveRes.status(), '自建草稿 HTTP 状态').toBe(200)
    const saveJson = (await saveRes.json()) as JsonEnvelope
    expect(saveJson.code, '自建草稿 code').toBe(0)
    result.wfInstId = toId(saveJson.data)
    expect(result.wfInstId.length, '应返回非空 wfInstId').toBeGreaterThan(0)

    const detailRes = await request.get('/oa/busi/info/info', {
      headers: { token: mainToken },
      params: { wfInstId: result.wfInstId }
    })
    const detailJson = (await detailRes.json()) as JsonEnvelope
    const infoObj = readInfoEntity(detailJson)
    result.infoId = toId(infoObj?.infoId)
    result.backendStatus = detailRes.status()
    result.backendCode = toNum(detailJson.code)
    const lower = (typeof infoObj?.infoDetail === 'string' ? infoObj.infoDetail : '').toLowerCase()
    result.rawImgPersisted = lower.includes('<img')
    result.rawOnerrorPersisted = lower.includes('onerror=')
    result.rawSvgPersisted = lower.includes('<svg')
    expect(result.backendStatus, '主账号详情 HTTP 状态').toBe(200)
    expect(result.backendCode, '主账号详情 code').toBe(0)
    expect(result.rawImgPersisted, 'SEC-052：charset=UTF-8 JSON 应绕过 XssFilter 原样落库').toBe(
      true
    )

    expect(
      await gotoStage3Route(page, `/info/detail?wfInstId=${result.wfInstId}`, { title: '信息详情' })
    ).toBe('mounted')
    await expect(page.locator('.info-detail-view .oa-rich-text-readonly').first()).toContainText(
      '[E2E-AUTO]'
    )
    await assertNoXssOrDomClobbering(page, leaks)
    result.readonlySanitizedOk = true
    const beforeEditErrors = probe.pageErrors.length

    expect(
      await gotoStage3Route(
        page,
        `/flow/culture?bigCate=6&wfId=${CULTURE_WF_ID}&wfInstId=${result.wfInstId}&tacheCode=wfApply`,
        { title: '企业文化' }
      )
    ).toBe('mounted')
    await expect(page.locator('.vfj-rich-editor .w-e-text-container').first()).toContainText(
      '[E2E-AUTO]',
      {
        timeout: 15000
      }
    )
    await page.waitForTimeout(400)
    await assertNoXssOrDomClobbering(page, leaks)
    result.editRehydrateSanitizedOk = true
    result.editRehydratePageErrors = probe.pageErrors.slice(beforeEditErrors).map((e) => e.message)

    const idorRes = await request.get('/oa/busi/info/info', {
      headers: { token: staffToken },
      params: { wfInstId: result.wfInstId }
    })
    const idorJson = (await idorRes.json().catch(() => null)) as JsonEnvelope | null
    const idorInfo = readInfoEntity(idorJson)
    result.idor = {
      status: idorRes.status(),
      code: toNum(idorJson?.code),
      returnedE2ePrefixTitle:
        typeof idorInfo?.infoTitle === 'string' && idorInfo.infoTitle.startsWith('[E2E-AUTO]'),
      returnedDetailNonEmpty:
        typeof idorInfo?.infoDetail === 'string' && idorInfo.infoDetail.length > 0
    }
  } catch (err: unknown) {
    throw guard.mark(err)
  } finally {
    await page.unroute(BLOCKED_EXT_RE).catch(() => undefined)
    if (result.wfInstId) {
      const cl = await cleanupFlowAndInfo(request, mainToken, result.wfInstId, result.infoId)
      result.cleanedFlow = cl.cancelOk
      result.cleanedInfo = cl.removeInfoOk
      result.cleanupErrors = cl.errors
      console.log(
        `[E2E-CLEANED] SEC-052 wfInstId=${result.wfInstId} infoId=${cl.infoId} cancelFlow=${cl.cancelOk} removeInfo=${cl.removeInfoOk} errors=${cl.errors.length}`
      )
      // 主异常存在时清理失败必须聚合抛出；无主异常时由 B4 用例对 cleanupErrors 强断言
      if (cl.errors.length > 0 && guard.hasPrimaryError) {
        await guard.run('SEC-052 自建流程/信息记录', async () => {
          throw new Error(cl.errors.join('; '))
        })
      }
    }
  }
  return result
}
