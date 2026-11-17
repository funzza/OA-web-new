/**
 * T-0056 阶段 3 第四层流程表单真机巡检 · part2
 * 依据：docs/tasks/T-0056.md §2.2（Subagent D 分片）
 * 覆盖范围：信息发布类 9 条（NewsContent 体系 8 条 + 红头文件）+ 人事招聘入转离 7 条
 *
 * 断言口径（求真务实，严禁伪造、严禁弱化）：
 *   1. 逐路由导航落定（mounted），且不落入 NotFoundFallback「功能模块建设中」兜底页；
 *   2. FlowShell 三页签（流程表单/流程图/流程日志）可切换，切换后对应面板可见；
 *   3. 流程标题等默认值回填非空，且新建态状态徽标为「填写中」（证明创建人口径命中）；
 *   4. 发布范围/关联项目/选择上级等弹窗可正常拉取接口（HTTP 200 且后端 code=0）；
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

/** 信息发布类 9 条共用配置（PublishInfoCommonForm / RedHeadFileForm 同构） */
const publishInfoDialog: DialogCase = {
  open: '选择人员',
  title: '选择接收人员',
  api: { method: 'GET', pathSuffix: '/staff/base/page' }
}

/** part2 巡检路由清单（标题取 src/app/router.ts 与各模块 routes.ts 的 meta.title 原样） */
const ROUTES: FlowRouteCase[] = [
  // ===== 信息发布类 9 条（T-0046；发布范围选人弹窗拉取 /staff/base/page）=====
  {
    path: '/flow/news',
    title: '公司新闻',
    defaultFields: ['流程标题'],
    submitEndpoints: ['/busi/info/save', '/busi/info/submit'],
    dialog: publishInfoDialog
  },
  {
    path: '/flow/incom',
    title: '收文流程',
    defaultFields: ['流程标题'],
    submitEndpoints: ['/busi/info/save', '/busi/info/submit'],
    dialog: publishInfoDialog
  },
  {
    path: '/flow/announce',
    title: '公告',
    defaultFields: ['流程标题'],
    submitEndpoints: ['/busi/info/save', '/busi/info/submit'],
    dialog: publishInfoDialog
  },
  {
    path: '/flow/cahier',
    title: '会议记录',
    defaultFields: ['流程标题'],
    submitEndpoints: ['/busi/info/save', '/busi/info/submit'],
    dialog: publishInfoDialog
  },
  {
    path: '/flow/culture',
    title: '企业文化',
    defaultFields: ['流程标题'],
    submitEndpoints: ['/busi/info/save', '/busi/info/submit'],
    dialog: publishInfoDialog
  },
  {
    path: '/flow/notice',
    title: '通知',
    defaultFields: ['流程标题'],
    submitEndpoints: ['/busi/info/save', '/busi/info/submit'],
    dialog: publishInfoDialog
  },
  {
    path: '/flow/processexplain',
    title: '流程说明',
    defaultFields: ['流程标题'],
    submitEndpoints: ['/busi/info/save', '/busi/info/submit'],
    dialog: publishInfoDialog
  },
  {
    path: '/flow/rules',
    title: '规章制度',
    defaultFields: ['流程标题'],
    submitEndpoints: ['/busi/info/save', '/busi/info/submit'],
    dialog: publishInfoDialog
  },
  {
    path: '/flow/redheadfile',
    title: '红头文件',
    defaultFields: ['流程标题'],
    submitEndpoints: ['/busi/info/save', '/busi/info/submit'],
    dialog: publishInfoDialog
  },
  // ===== 人事招聘、入转离与合同社保 7 条（T-0048）=====
  {
    path: '/flow/jobapply',
    title: '求职申请',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: ['/busi/jobApply/save', '/busi/jobApply/submit'],
    dialog: {
      open: '点击选择项目',
      title: '选择项目',
      api: { method: 'POST', pathSuffix: '/project/build/page' }
    }
  },
  {
    path: '/flow/RecruitApply',
    title: '招聘申请',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: ['/busi/recruit/save', '/busi/recruit/submit'],
    dialog: {
      open: '如与项目相关请选择相应项目',
      title: '选择项目',
      api: { method: 'POST', pathSuffix: '/project/build/page' }
    }
  },
  {
    path: '/flow/StaffEntryApply',
    title: '员工入职流程',
    defaultFields: ['申请人', '申请时间'],
    submitEndpoints: ['/busi/staffEntry/save', '/busi/staffEntry/submit'],
    dialog: {
      open: '选择上级',
      title: '选择直接上级',
      api: { method: 'GET', pathSuffix: '/staff/base/page' }
    }
  },
  {
    path: '/flow/StaffContractSignApply',
    title: '员工合同签署',
    defaultFields: ['申请人', '申请时间'],
    submitEndpoints: ['/busi/staffContractSignApply/save', '/busi/staffContractSignApply/submit'],
    dialog: {
      open: '选择员工',
      title: '选择签署对象',
      api: { method: 'GET', pathSuffix: '/staff/base/page' }
    }
  },
  {
    path: '/flow/RegularWorkerApply',
    title: '员工转正申请',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: ['/busi/regularWorker/save', '/busi/regularWorker/submit'],
    dialog: {
      open: '项目上人员请点击选择项目，非项目人员勿选',
      title: '选择项目',
      api: { method: 'POST', pathSuffix: '/project/build/page' }
    }
  },
  {
    path: '/flow/resignApply',
    title: '离职申请',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: ['/busi/resignApply/save', '/busi/resignApply/submit'],
    dialog: {
      open: '如与项目相关请选择相应项目',
      title: '选择项目',
      api: { method: 'POST', pathSuffix: '/project/build/page' }
    }
  },
  {
    path: '/flow/SocialSecurityTransfer',
    title: '社保增、减员申请',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: ['/busi/socialSecurityTransfer/save', '/busi/socialSecurityTransfer/submit']
  }
]

test.describe('阶段 3 第四层流程表单巡检（layer4-flow-forms-part2.spec.ts：信息发布 + 人事招聘入转离）', () => {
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
      await probe.expectClean()
    })
  }
})
