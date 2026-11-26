/**
 * Phase 3（T-0090）离线全量 Mock、双企业主题采集、截图落盘与三视口安全区验收辅助模块
 * 依据：docs/tasks/T-0090.md（SEC-039 / T-0084 / T-0082 / MF-6）
 * 约束：零后端依赖、零暴力强转/any/eslint-disable、单文件有效行 <= 400、截图仅落 test-results/。
 */

import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { expect, type Page } from '@playwright/test'
import { STORAGE_PREFIX } from '../helpers/authSession'
import { PHASE3_REPO_ROOT } from './p3-csp-app-helpers'

export type EnterpriseThemeId = 'dark' | 'chengkong'

export interface ViewportSpec {
  readonly name: string
  readonly width: number
  readonly height: number
}

/** T-0090 三档标准视口：桌面宽屏 / 常规本 / H5 移动 */
export const PHASE3_VIEWPORTS = {
  desktopWide: { name: 'desktop-1680x960', width: 1680, height: 960 },
  desktopStandard: { name: 'desktop-1280x720', width: 1280, height: 720 },
  mobileH5: { name: 'mobile-375x812', width: 375, height: 812 }
} as const satisfies Record<string, ViewportSpec>

export const PHASE3_SCREENSHOT_DIR = path.join(
  PHASE3_REPO_ROOT,
  'test-results',
  'phase3-screenshots'
)

export interface GrayOfflineMockOptions {
  loginCode?: string
  userName?: string
  token?: string
  avatarId?: string
}

export interface GrayOfflineMockHandle {
  readonly dlidRequestUrls: string[]
  readonly interceptedPaths: string[]
  readonly tokenHeadersSeen: number
}

export interface ThemeToggleSnapshot {
  readonly theme: EnterpriseThemeId
  readonly ariaPressed: string
  readonly storedValue: string | null
}

export interface ThemeMetricsSnapshot {
  readonly label: string
  readonly url: string
  readonly theme: string
  readonly bodyBg: string
  readonly bodyColor: string
  readonly cardSelector: string
  readonly cardBg: string
  readonly cardColor: string
  readonly tokenBg: string
  readonly tokenCard: string
  readonly tokenText: string
  readonly hasRichEditor: boolean
  readonly wangTextareaBg: string
  readonly wangToolbarBg: string
  readonly richTextareaComputedBg: string
  readonly richToolbarComputedBg: string
}

export interface ViewportFitOptions {
  label?: string
  checkMobileDrawer?: boolean
  checkFlowActionBar?: boolean
}

export interface ViewportFitReport {
  readonly label: string
  readonly viewport: ViewportSpec
  readonly scrollWidth: number
  readonly clientWidth: number
  readonly safeAreaTop: string
  readonly safeAreaBottom: string
  readonly topbarEffectiveHeight: string
  readonly mobileDrawerVerified: boolean
  readonly flowActionBarVerified: boolean
}

/** 1×1 合法 PNG 二进制（用于 /dlid/ 受保护头像 Blob 离线验真，确保 <img> 真实 onload） */
const VALID_1X1_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
)

const parseFixture = (raw: string): unknown => JSON.parse(raw)
const jsonOk = (data: unknown) => ({
  status: 200,
  contentType: 'application/json',
  body: JSON.stringify({ code: 0, msg: 'success', data })
})

/** 离线菜单与权限夹具（覆盖首页、富文本详情/编辑、统计图表、请假流程与绩效 V2 评分页） */
const OFFLINE_MENUS_JSON =
  '{"menus":[{"menuId":1,"menuName":"工作台首页","menuUrl":"#/index/mfindex","state":1,"subMenus":[]},{"menuId":2,"menuName":"信息发布","menuUrl":"#","state":1,"subMenus":[{"menuId":21,"menuName":"信息管理","menuUrl":"#/info/manage","state":1,"subMenus":[]},{"menuId":22,"menuName":"模板管理","menuUrl":"#/info/mod","state":1,"subMenus":[]}]},{"menuId":3,"menuName":"流程中心","menuUrl":"#","state":1,"subMenus":[{"menuId":31,"menuName":"新建流程","menuUrl":"#/flow/new","state":1,"subMenus":[]},{"menuId":32,"menuName":"请假申请","menuUrl":"#/flow/holiday","state":1,"subMenus":[]}]},{"menuId":4,"menuName":"统计分析","menuUrl":"#","state":1,"subMenus":[{"menuId":41,"menuName":"考勤异常统计","menuUrl":"#/stat/attenallege","state":1,"subMenus":[]}]},{"menuId":5,"menuName":"绩效考评","menuUrl":"#","state":1,"subMenus":[{"menuId":51,"menuName":"员工绩效评分","menuUrl":"#/performance/evaluator/score","state":1,"subMenus":[]}]},{"menuId":6,"menuName":"系统用户","menuUrl":"#/system/user","state":1,"subMenus":[]}],"permissions":["flow:holiday:add","rpt:attenAllege:export","perf:score:read","perf:score:save","perf:score:reject","perf:score:submit"]}'

/** 路径前缀到离线 JSON 响应夹具映射（零后端依赖覆盖 T-0090 全部关键业务页） */
const OFFLINE_PATH_FIXTURES: readonly (readonly [string, string])[] = [
  [
    '/busi/index/listInfoByBigCates',
    '[{"bigCate":1,"bigCateName":"行业动态","infos":[{"wfInstId":9001,"infoTitle":"交通强国建设试点纪实报道","important":2,"issueDate":"2026-11-25"}]},{"bigCate":2,"bigCateName":"公司通知","infos":[{"wfInstId":9002,"infoTitle":"冬季施工安全管理专项通知","important":3,"issueDate":"2026-11-25"}]}]'
  ],
  [
    '/process/inst/pageWaitDealTask',
    '{"list":[{"wfInstId":9101,"procInstId":9201,"taskId":9301,"wfTitle":"测试工程师-事假-1天","wfName":"请假申请","createMan":"测试工程师","createTime":"2026-11-25 09:00","baseUrl":"/flow/holiday"}],"total":1,"pageNum":1}'
  ],
  [
    '/busi/index/filedownList',
    '[{"datumId":801,"datumName":"施工安全手册2026版.pdf","modifyTime":"2026-11-25"}]'
  ],
  [
    '/busi/info/info',
    '{"info":{"infoId":9001,"wfInstId":9001,"entId":1,"bigCate":1,"bigCateName":"行业动态","infoTitle":"交通强国建设试点纪实报道","issueMan":1001,"issueManName":"测试工程师","issueDate":"2026-11-25","createTime":"2026-11-25 09:30:00","importance":"1","infoDetail":"<p>离线 CSP 验真富文本正文内容。</p><p><strong>严格净化通过</strong></p>"},"wfBaseMsg":{"wfId":101,"wfInstId":9001,"wfTitle":"交通强国建设试点纪实报道","importance":"1"},"orgs":[{"orgId":10,"orgName":"工程一部"}],"receives":[],"fileInfos":[]}'
  ],
  [
    '/busi/info/getMod',
    '{"infoModId":9001,"modName":"通用信息模板","infoDetail":"<p>模板正文</p>","attachs":[]}'
  ],
  [
    '/rpt/attenAllege/page',
    '{"list":[{"wfInstId":9401,"applyManName":"测试工程师","orgName":"工程一部","clockDate":"2026-11-25","clockTime":"09:00","clockReason":"外出施工","applyDate":"2026-11-25"}],"total":1,"pageNum":1}'
  ],
  ['/rpt/attenAllege/statTrend', '[{"xAxis":"2026-10","yAxis":3},{"xAxis":"2026-11","yAxis":5}]'],
  [
    '/rpt/attenAllege/statTimes',
    '[{"orgId":10,"orgName":"工程一部","times":5},{"orgId":11,"orgName":"综合办","times":2}]'
  ],
  [
    '/busi/holiday/info',
    '{"holiday":{"wfInstId":9101,"wfId":201,"holidayType":"1","holidayTypeName":"事假","beginDate":"2026-11-26","endDate":"2026-11-26","beginHour":"08:30","endHour":"17:30","applyDate":"2026-11-25","applyMan":1001,"applyManName":"测试工程师","orgName":"工程一部","totalDays":1,"tripReason":"离线 CSP 与主题验真样本","importance":"1"},"wfBaseMsg":{"wfId":201,"wfInstId":9101,"wfTitle":"测试工程师-事假-1天","importance":"1"},"attachs":[]}'
  ],
  [
    '/process/inst/getProcess',
    '{"procInstId":9201,"wfInstId":9101,"flowInfo":{"id":9201,"type":1,"actInfos":[{"actId":1,"actType":"0","actName":"开始","actState":1},{"actId":2,"actType":"2","actName":"部门审批","actState":2},{"actId":3,"actType":"1","actName":"结束","actState":6}],"moveInfos":[{"moveId":11,"fromActId":1,"toActId":2},{"moveId":12,"fromActId":2,"toActId":3}]}}'
  ],
  [
    '/process/mod/infoDetail',
    '{"modId":201,"modName":"请假流程模板","nodeDataArray":"[{\\"key\\":\\"1\\",\\"stepType\\":\\"0\\",\\"text\\":\\"开始\\",\\"loc\\":\\"100 100\\"},{\\"key\\":\\"2\\",\\"stepType\\":\\"2\\",\\"text\\":\\"审批\\",\\"loc\\":\\"280 100\\"},{\\"key\\":\\"3\\",\\"stepType\\":\\"1\\",\\"text\\":\\"结束\\",\\"loc\\":\\"460 100\\"}]","linkDataArray":"[{\\"lineId\\":\\"l1\\",\\"from\\":\\"1\\",\\"to\\":\\"2\\"},{\\"lineId\\":\\"l2\\",\\"from\\":\\"2\\",\\"to\\":\\"3\\"}]"}'
  ],
  [
    '/process/inst/pageProcTaskLog',
    '{"list":[{"id":1,"actName":"发起申请","dealUserName":"测试工程师","actionName":"提交","dealTime":"2026-11-25 09:00:00","suggest":"同意"}],"total":1,"pageNum":1}'
  ],
  [
    '/performance/appraisal/v2/periods/discover',
    '{"items":[{"periodType":"MONTHLY","periodKey":"2026-11","label":"2026年11月","status":"SCORING","writable":true,"version":1}],"serverDefault":{"periodType":"MONTHLY","periodKey":"2026-11","label":"2026年11月","status":"SCORING","writable":true,"version":1}}'
  ],
  [
    '/performance/appraisal/v2/scores/assignments',
    '{"periodType":"MONTHLY","periodKey":"2026-11","assignmentSetVersion":"10001","assignmentSetHash":"mock-hash-001","items":[{"staffId":2001,"staffName":"被考核员工","orgName":"工程一部","scoreCopyId":3001,"formStatus":"SUBMITTED","scoreStatus":"DRAFT","requiredForCurrentSubmission":true}]}'
  ],
  [
    '/sm/user/page',
    '{"list":[{"userId":1001,"loginCode":"admin","userName":"测试工程师","orgName":"工程一部","state":1}],"total":1,"pageNum":1}'
  ],
  ['/sm/org/', '[{"orgId":10,"orgName":"工程一部","children":[]}]'],
  ['/sys/area/', '[{"areaId":"360000","areaName":"江西省"}]']
]

function resolveOfflineBusinessPayload(pathname: string, search: string): unknown {
  if (pathname.includes('/sm/dict/getDictValByKeyCode')) {
    return parseFixture(
      /holiday/i.test(search)
        ? '[{"keyCode":"holidayType","keyValue":"1","valueName":"事假"},{"keyCode":"holidayType","keyValue":"2","valueName":"年假"}]'
        : '[{"keyCode":"infoBigCate","keyValue":1,"valueName":"行业动态"},{"keyCode":"infoBigCate","keyValue":2,"valueName":"公司通知"}]'
    )
  }
  for (const [marker, json] of OFFLINE_PATH_FIXTURES) {
    if (pathname.includes(marker)) return parseFixture(json)
  }
  if (pathname.includes('/staff/hol/')) return 5
  if (pathname.includes('/msg/getNewestMsg')) return null
  if (
    /\/(?:sm\/user\/availablePartTimeJobs|msg\/listUnreadMsg|busi\/index\/|sm\/exceptionDays\/|process\/inst\/listActTaskLog)/i.test(
      pathname
    )
  ) {
    return []
  }
  return /page/i.test(pathname) ? { list: [], total: 0, pageNum: 1 } : {}
}

// 全量拦截所有 /oa 路由请求，确保 E2E_FORCE_OFFLINE='1' 停栈态零后端依赖全绿
export async function installGrayOfflineMocks(
  page: Page,
  options: GrayOfflineMockOptions = {}
): Promise<GrayOfflineMockHandle> {
  const loginCode = options.loginCode ?? 'admin'
  const userName = options.userName ?? '测试工程师'
  const token = options.token ?? 'mock-p3-gray-token-123456'
  const avatarId = options.avatarId ?? '900101'
  const dlidRequestUrls: string[] = []
  const interceptedPaths: string[] = []
  let tokenHeadersSeen = 0

  await page.route('**/oa/**', async (route) => {
    const req = route.request()
    const parsed = new URL(req.url())
    const pathname = parsed.pathname
    interceptedPaths.push(pathname)
    if (req.headers()['token']) tokenHeadersSeen += 1

    if (pathname.includes('/dlid/')) {
      dlidRequestUrls.push(req.url())
      return route.fulfill({ status: 200, contentType: 'image/png', body: VALID_1X1_PNG_BUFFER })
    }
    if (pathname.includes('/sm/login')) {
      return route.fulfill(jsonOk({ token, jwtToken: 'mock-p3-jwt', isTemporary: false, days: 0 }))
    }
    if (pathname.includes('/sm/logout')) return route.fulfill(jsonOk(''))
    if (pathname.includes('/sm/user/getCurrUser')) {
      return route.fulfill(
        jsonOk({
          userId: 1001,
          staffId: 1001,
          entId: 1,
          orgId: 10,
          userType: 1,
          loginCode,
          userName,
          entShortName: '宏发路桥',
          entName: '宏发路桥',
          orgName: '工程一部',
          avatarId
        })
      )
    }
    if (pathname.includes('/sm/menu/nav'))
      return route.fulfill(jsonOk(parseFixture(OFFLINE_MENUS_JSON)))
    return route.fulfill(jsonOk(resolveOfflineBusinessPayload(pathname, parsed.search)))
  })

  return {
    dlidRequestUrls,
    interceptedPaths,
    get tokenHeadersSeen() {
      return tokenHeadersSeen
    }
  }
}

/** 点击顶栏主题按钮并硬断言 html[data-theme]、aria-pressed 与 localStorage 持久化键 */
export async function toggleThemeAndAssert(
  page: Page,
  expectedTheme: EnterpriseThemeId
): Promise<ThemeToggleSnapshot> {
  const toggleBtn = page.locator('.theme-toggle-btn')
  await expect(toggleBtn, '顶栏主题切换按钮 .theme-toggle-btn 须可见').toBeVisible()
  await toggleBtn.click()
  const expectedPressed = expectedTheme === 'dark' ? 'true' : 'false'
  await expect(page.locator('html'), `html[data-theme] 须为 ${expectedTheme}`).toHaveAttribute(
    'data-theme',
    expectedTheme
  )
  await expect(toggleBtn, `aria-pressed 须为 ${expectedPressed}`).toHaveAttribute(
    'aria-pressed',
    expectedPressed
  )
  const storedValue = await page.evaluate((key: string) => {
    const raw = window.localStorage.getItem(key)
    if (!raw) return null
    try {
      const parsed = JSON.parse(raw) as { value?: unknown }
      return typeof parsed.value === 'string' ? parsed.value : null
    } catch {
      return null
    }
  }, `${STORAGE_PREFIX}theme`)
  expect(storedValue, `${STORAGE_PREFIX}theme 持久化值须为 ${expectedTheme}`).toBe(expectedTheme)
  return { theme: expectedTheme, ariaPressed: expectedPressed, storedValue }
}

/** 采集当前页面的主题属性、body/主卡片计算色值与 wangEditor 变量实测值 */
export async function collectThemeMetrics(
  page: Page,
  label: string
): Promise<ThemeMetricsSnapshot> {
  return page.evaluate((currentLabel: string) => {
    const rootStyle = window.getComputedStyle(document.documentElement)
    const bodyStyle = window.getComputedStyle(document.body)
    const selectors = [
      '.detail-card',
      '.login-card',
      '.flow-section',
      '.el-card',
      '.home-card',
      '.oa-card',
      '.table-card',
      '.el-dialog',
      '.content-area'
    ]
    let cardSelector = 'body'
    let cardEl: Element = document.body
    for (const selector of selectors) {
      const found = document.querySelector(selector)
      if (found instanceof HTMLElement && found.getBoundingClientRect().height > 0) {
        cardSelector = selector
        cardEl = found
        break
      }
    }
    const cardStyle = window.getComputedStyle(cardEl)
    const textareaEl = document.querySelector('.w-e-text-container')
    const toolbarEl = document.querySelector('.w-e-toolbar')
    const v = (name: string) => rootStyle.getPropertyValue(name).trim()
    return {
      label: currentLabel,
      url: window.location.href,
      theme: document.documentElement.dataset.theme ?? '',
      bodyBg: bodyStyle.backgroundColor,
      bodyColor: bodyStyle.color,
      cardSelector,
      cardBg: cardStyle.backgroundColor,
      cardColor: cardStyle.color,
      tokenBg: v('--bg'),
      tokenCard: v('--card'),
      tokenText: v('--text'),
      hasRichEditor: Boolean(
        textareaEl || document.querySelector('.oa-rich-text, .vfj-rich-editor')
      ),
      wangTextareaBg: v('--w-e-textarea-bg-color'),
      wangToolbarBg: v('--w-e-toolbar-bg-color'),
      richTextareaComputedBg: textareaEl ? window.getComputedStyle(textareaEl).backgroundColor : '',
      richToolbarComputedBg: toolbarEl ? window.getComputedStyle(toolbarEl).backgroundColor : ''
    }
  }, label)
}

/** 将高清截图安全写入 test-results/phase3-screenshots/（已被 .gitignore 忽略，绝不污染受管目录） */
export async function savePhase3Screenshot(
  page: Page,
  fileName: string,
  options: { fullPage?: boolean } = {}
): Promise<string> {
  const safeBase = path.basename(fileName).replace(/[^a-zA-Z0-9._-]/g, '_')
  const normalizedName = safeBase.toLowerCase().endsWith('.png') ? safeBase : `${safeBase}.png`
  mkdirSync(PHASE3_SCREENSHOT_DIR, { recursive: true })
  const targetPath = path.join(PHASE3_SCREENSHOT_DIR, normalizedName)
  await page.screenshot({ path: targetPath, fullPage: options.fullPage ?? true })
  return targetPath
}

/** 验证三档视口零横向溢出；375×812 下同步核验移动抽屉菜单、流程底栏 .form-actionbar 与安全区变量 */
export async function assertViewportFit(
  page: Page,
  viewport: ViewportSpec,
  options: ViewportFitOptions = {}
): Promise<ViewportFitReport> {
  const label = options.label ?? viewport.name
  await page.setViewportSize({ width: viewport.width, height: viewport.height })
  await page.evaluate(
    () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))
  )
  const metrics = await page.evaluate(() => {
    const docEl = document.documentElement
    const s = window.getComputedStyle(docEl)
    return {
      scrollWidth: docEl.scrollWidth,
      clientWidth: docEl.clientWidth,
      safeAreaTop: s.getPropertyValue('--oa-safe-area-top').trim(),
      safeAreaBottom: s.getPropertyValue('--oa-safe-area-bottom').trim(),
      topbarEffectiveHeight: s.getPropertyValue('--topbar-effective-height').trim()
    }
  })

  expect(metrics.scrollWidth, `${label} 主文档严禁横向溢出`).toBeLessThanOrEqual(
    metrics.clientWidth + 1
  )
  // 元素级越界：外壳/顶栏/主卡/底栏自身不得越出视口（防 overflow-x: clip 裁切掩盖真实溢出；不检查 .el-table 内部横滚子元素）
  const shellOverflow = await page.evaluate((vw) => {
    const shells =
      '.app-topbar,.topbar-right,.login-card,.home-hero-banner,.flow-shell,.form-actionbar'
    return [...document.querySelectorAll<HTMLElement>(shells)].flatMap((el) => {
      const cs = window.getComputedStyle(el)
      const r = el.getBoundingClientRect()
      if (cs.display === 'none' || cs.visibility === 'hidden' || (!r.width && !r.height)) return []
      const bad = r.right > vw + 2 || r.left < -2
      return bad
        ? [`${el.className.toString().slice(0, 30)}[${Math.round(r.left)},${Math.round(r.right)}]`]
        : []
    })
  }, viewport.width)
  expect(
    shellOverflow,
    `${label} 关键壳体节点 rect 严禁越出视口 ${viewport.width}px：${shellOverflow.join(',')}`
  ).toEqual([])
  expect(metrics.safeAreaTop, `${label} 须声明 --oa-safe-area-top`).not.toBe('')
  expect(metrics.safeAreaBottom, `${label} 须声明 --oa-safe-area-bottom`).not.toBe('')
  expect(metrics.topbarEffectiveHeight, `${label} 须声明 --topbar-effective-height`).not.toBe('')

  let mobileDrawerVerified = false
  let flowActionBarVerified = false
  if (viewport.width <= 960) {
    const drawerTrigger = page.locator('.mobile-menu-btn')
    if (options.checkMobileDrawer ?? (await drawerTrigger.count()) > 0) {
      await expect(drawerTrigger, `${label} 移动抽屉按钮须可见`).toBeVisible()
      await drawerTrigger.click()
      const sidebar = page.locator('.app-sidebar')
      await expect(sidebar, `${label} 侧栏抽屉须展开`).toHaveClass(/drawer-open/)
      await expect(sidebar).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(sidebar, `${label} 按 Esc 后侧栏抽屉须关闭`).not.toHaveClass(/drawer-open/)
      mobileDrawerVerified = true
    }
    const actionBar = page.locator('.form-actionbar')
    if (options.checkFlowActionBar ?? (await actionBar.count()) > 0) {
      await expect(actionBar, `${label} 流程底栏 .form-actionbar 须可见`).toBeVisible()
      const box = await actionBar.boundingBox()
      expect(box, `${label} .form-actionbar 须具备有效布局尺寸`).not.toBeNull()
      if (box) {
        expect(box.width).toBeGreaterThan(0)
        expect(box.height).toBeGreaterThan(0)
        expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 2)
      }
      const visibleBtns = actionBar.locator('.form-actions button:visible')
      expect(await visibleBtns.count(), `${label} 底栏须有可见操作按钮`).toBeGreaterThan(0)
      await expect(visibleBtns.first()).toBeEnabled()
      flowActionBarVerified = true
    }
  }
  return { label, viewport, ...metrics, mobileDrawerVerified, flowActionBarVerified }
}
