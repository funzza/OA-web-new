/**
 * T-0056 阶段 3 第四层流程表单真机巡检 · part1
 * 依据：docs/tasks/T-0056.md §2.2（Subagent D 分片）
 * 覆盖范围：人事考勤假勤类 6 条 + 阶段 2 试点 2 条（/flow/holiday、/flow/ReimburseApply）+ 壳外 /404
 *
 * 断言口径（求真务实，严禁伪造、严禁弱化）：
 *   1. 逐路由导航落定（mounted），且不落入 NotFoundFallback「功能模块建设中」兜底页；
 *   2. FlowShell 三页签（流程表单/流程图/流程日志）可切换，切换后对应面板可见；
 *   3. 申请人/日期等默认值回填非空，且新建态状态徽标为「填写中」（证明创建人口径命中）；
 *   4. 关联项目/同行人员弹窗可正常拉取接口（HTTP 200 且后端 code=0）；
 *   5. 空表单点击「提交申请」必须被前端校验拦截（未发出任何保存/提交类 POST，且停留在原页）；
 *   6. 文档标题为「<meta.title> | <企业名> · 协同办公平台」，全程零未捕获 pageerror。
 */

import { test, expect, type Page, type Response } from '@playwright/test'
import { hasRealCredentials, ensureStage3Session, STAGE3_SKIP_REASON } from '../helpers/authSession'
import {
  attachPageProbe,
  gotoStage3Route,
  fallbackHeading,
  type PageProbe
} from '../helpers/pageProbe'

/** 正则特殊字符转义（文档标题与 URL 断言用） */
function escapeRegExp(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** 关联弹窗巡检配置 */
interface DialogCase {
  /** 弹窗触发文案（可见文本或输入框占位符，二者取其一命中即可） */
  open: string
  /** 弹窗标题 */
  title: string
  /** 弹窗打开时拉取的接口 */
  api: { method: 'GET' | 'POST'; pathSuffix: string }
  /** 打开弹窗前需先联动的下拉（标签文案 → 选项文案），用于入口被前置联动遮挡的路由 */
  preselect?: { label: string; option: string }
}

/** 单条流程表单路由巡检配置（字段标签与端点均取自各视图/composable 源码） */
interface FlowRouteCase {
  path: string
  title: string
  /** 新建态应回填非空的只读字段标签 */
  defaultFields?: string[]
  /** 保存/提交端点后缀（空表单提交拦截断言用；缺省表示旧代码无前端校验，不执行点击） */
  submitEndpoints?: string[]
  /** 关联弹窗巡检配置（有点击入口的路由才配） */
  dialog?: DialogCase
  /** 允许返回非 0 业务码的后端接口后缀（仅限已登记的隔离栈既有后端缺陷，调用处须注释依据） */
  allowedNonZeroEndpoints?: string[]
}

/** FlowShell 三页签切换断言（src/flow/components/FlowShell.vue 的 role=tab 结构） */
async function expectShellTabs(page: Page): Promise<void> {
  const formTab = page.getByRole('tab', { name: '流程表单' })
  const diagramTab = page.getByRole('tab', { name: '流程图' })
  const logTab = page.getByRole('tab', { name: '流程日志' })
  await expect(formTab).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('.form-tabpanel')).toBeVisible()
  await diagramTab.click()
  await expect(diagramTab).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('.process-panel').first()).toBeVisible()
  await logTab.click()
  await expect(logTab).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('heading', { name: '流程日志' })).toBeVisible()
  await formTab.click()
  await expect(page.locator('.form-tabpanel')).toBeVisible()
}

/** 默认值回填断言：FlowFieldGrid 只读格（.field-readonly）或标签+只读输入框，值不得为空或占位符 */
async function expectDefaultFields(page: Page, labels: string[]): Promise<void> {
  for (const label of labels) {
    const gridCell = page
      .locator('.field-readonly')
      .filter({ has: page.locator('label', { hasText: label }) })
    if (await gridCell.count()) {
      await expect(
        gridCell.first().locator('.readonly-value'),
        `${label} 默认值回填`
      ).not.toHaveText(['—', ''])
      continue
    }
    const cell = page
      .locator('.field-cell, .field-group')
      .filter({ has: page.locator('label', { hasText: label }) })
      .first()
    await expect(cell.locator('input').first(), `${label} 默认值回填`).not.toHaveValue('')
  }
}

/** 文档标题断言：router.afterEach 覆写为「<meta.title> | <企业名> · 协同办公平台」 */
async function expectDocTitle(page: Page, title: string): Promise<void> {
  const docTitle = await page.title()
  expect(docTitle, '文档标题格式').toMatch(
    new RegExp(`^${escapeRegExp(title)} \\| .+ · 协同办公平台$`)
  )
}

/** 关联弹窗巡检：点击入口 → 弹窗可见 → 等到接口 code=0 → 关闭弹窗 */
async function expectDialogPullsApi(page: Page, probe: PageProbe, cfg: DialogCase): Promise<void> {
  if (cfg.preselect) {
    const cell = page
      .locator('.field, .field-cell, .field-group')
      .filter({ has: page.locator('label', { hasText: cfg.preselect.label }) })
      .first()
    await cell.locator('.el-select').first().click()
    await page
      .locator('.el-select-dropdown:visible')
      .getByRole('option')
      .filter({ hasText: cfg.preselect.option })
      .first()
      .click()
  }
  const pending = probe.waitForApi(cfg.api.method, cfg.api.pathSuffix)
  await page
    .getByText(cfg.open, { exact: true })
    .or(page.getByPlaceholder(cfg.open))
    .first()
    .click()
  const dialog = page.locator('.el-dialog:visible').filter({ hasText: cfg.title })
  await expect(dialog, `${cfg.title} 弹窗应可见`).toBeVisible()
  const res = await pending
  await probe.expectApiOk(res, `${cfg.title} 弹窗接口 ${cfg.api.method} ${cfg.api.pathSuffix}`)
  await dialog.getByRole('button', { name: '取消' }).click()
}

/** 空表单提交拦截断言：点击「提交申请」后必须被前端校验拦截，且停留在原流程页 */
async function expectEmptySubmitIntercepted(
  page: Page,
  endpoints: string[],
  routePath: string
): Promise<void> {
  const fired: string[] = []
  const onResponse = (res: Response): void => {
    if (res.request().method() !== 'POST') return
    const url = new URL(res.url())
    if (endpoints.some((suffix) => url.pathname.endsWith(suffix))) fired.push(url.pathname)
  }
  page.on('response', onResponse)
  await page.getByRole('button', { name: '提交申请', exact: true }).click()
  await page.waitForTimeout(2500)
  page.off('response', onResponse)
  expect(fired, '空表单提交未被前端校验拦截（发出了保存/提交类请求）').toEqual([])
  await expect(page, '空表单提交后应停留在原流程页').toHaveURL(
    new RegExp(`#${escapeRegExp(routePath)}`)
  )
  // checkManTask 命中「需人工指定下一环节处理人」时会弹出选人窗口，关闭以免影响后续断言
  const dealMan = page.locator('.el-dialog:visible').filter({ hasText: '选择人员' })
  if (await dealMan.count()) {
    await dealMan.getByRole('button', { name: '取消' }).click()
  }
}

/** part1 巡检路由清单（标题取 src/app/router.ts 与各模块 routes.ts 的 meta.title 原样） */
const ROUTES: FlowRouteCase[] = [
  {
    path: '/flow/unusual',
    title: '考勤异常申述',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: ['/busi/atten/save', '/busi/atten/submit']
  },
  {
    path: '/flow/worktravel',
    title: '出差流程申请',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: ['/busi/trip/save', '/busi/trip/submit'],
    dialog: {
      open: '选择同行人员',
      title: '选择同行人员',
      api: { method: 'GET', pathSuffix: '/staff/base/page' }
    }
  },
  {
    path: '/flow/outapply',
    title: '外出申请',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: ['/busi/out/save', '/busi/out/submit']
  },
  {
    path: '/flow/overtime',
    title: '加班申请',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: ['/busi/overtime/save', '/busi/overtime/submit']
  },
  {
    path: '/flow/ResumptionFromLeave',
    title: '销假流程',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: ['/busi/resumptionFromLeave/save', '/busi/resumptionFromLeave/submit']
  },
  {
    path: '/flow/ReturnToWorkEarlyApply',
    title: '【外出/出差】提前返岗',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: ['/busi/returnToWorkEarly/save', '/busi/returnToWorkEarly/submit']
  },
  {
    path: '/flow/holiday',
    title: '休假流程申请',
    defaultFields: ['申请人', '申请时间'],
    submitEndpoints: ['/busi/holiday/save', '/busi/holiday/submit']
  },
  {
    path: '/flow/ReimburseApply',
    title: '报销流程',
    defaultFields: ['申请人'],
    submitEndpoints: ['/reimburse/save', '/reimburse/submit'],
    dialog: {
      open: '点击选择项目',
      title: '选择项目',
      api: { method: 'POST', pathSuffix: '/project/build/page' },
      // 旧 PaymentInfoSection：关联项目行仅在「是否与项目关联 = 是」时渲染，需先联动
      preselect: { label: '是否与项目关联', option: '是' }
    },
    // LI-171 同源：隔离栈 BankAccountController.getAccounts → BankAccountsServiceImpl.java:85-93,110
    // 触发 AESGCMUtils 密钥长度异常返回 code=-1；前端 useReimburseForm.ts:220 已 .catch(() => []) 稳健降级、零 pageerror
    allowedNonZeroEndpoints: ['/bankAccount/getAccounts']
  }
]

test.describe('阶段 3 第四层流程表单巡检（layer4-flow-forms.spec.ts，part1：人事考勤假勤 + 试点 + /404）', () => {
  test.beforeEach(async ({ page, request }) => {
    test.skip(!hasRealCredentials(), STAGE3_SKIP_REASON)
    await ensureStage3Session(page, request)
  })

  for (const c of ROUTES) {
    test(`流程表单挂载巡检：${c.path}`, async ({ page }) => {
      const probe = attachPageProbe(page)
      const outcome = await gotoStage3Route(page, c.path, { title: c.title })
      if (outcome === 'noauth') {
        // D15 软拦截：测试账号对该页面无菜单权限时如实记录（任务卡 §3.2 权限受限项）
        await expect(page.getByRole('heading', { name: '抱歉，暂无访问权限' })).toBeVisible()
        await probe.expectClean({ allowCodes: [0, 2] })
        return
      }
      expect(outcome, `${c.path} 挂载结局`).toBe('mounted')
      await expect(fallbackHeading(page)).toHaveCount(0)
      // 新建态编辑徽标：isFormEdit 命中（当前用户 == 创建人），证明默认值已由会话回填
      await expect(page.locator('.flow-shell .status-badge')).toHaveText('填写中')
      await expectDefaultFields(page, c.defaultFields ?? [])
      await expectShellTabs(page)
      await expectDocTitle(page, c.title)
      if (c.dialog) await expectDialogPullsApi(page, probe, c.dialog)
      if (c.submitEndpoints) {
        await expectEmptySubmitIntercepted(page, c.submitEndpoints, c.path)
      }
      await probe.expectClean(
        c.allowedNonZeroEndpoints
          ? { allowedNonZeroEndpoints: c.allowedNonZeroEndpoints }
          : undefined
      )
    })
  }

  test('壳外错误页挂载：/404', async ({ page }) => {
    const probe = attachPageProbe(page)
    const outcome = await gotoStage3Route(page, '/404', { shell: false, title: '404' })
    expect(outcome, '/404 挂载结局').toBe('mounted')
    await expect(page.getByRole('heading', { name: '404' })).toBeVisible()
    await expect(page.getByText('哎呀!你迷路了。')).toBeVisible()
    await expect(page.getByRole('button', { name: '返回' })).toBeVisible()
    await expect(page.getByRole('button', { name: '去主页' })).toBeVisible()
    await expect(fallbackHeading(page)).toHaveCount(0)
    await expectDocTitle(page, '404')
    await probe.expectClean()
  })
})
