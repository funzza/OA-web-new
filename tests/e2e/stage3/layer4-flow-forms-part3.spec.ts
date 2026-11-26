/**
 * T-0056 阶段 3 第四层流程表单真机巡检 · part3
 * 依据：docs/tasks/T-0056.md §2.2（Subagent D 分片）
 * 覆盖范围：行政印章证照类 9 条（T-0049）+ 行政后勤类 6 条（T-0050）
 *
 * 断言口径（求真务实，严禁伪造、严禁弱化）：
 *   1. 逐路由导航落定（mounted），且不落入 NotFoundFallback「功能模块建设中」兜底页；
 *   2. FlowShell 三页签（流程表单/流程图/流程日志）可切换，切换后对应面板可见；
 *   3. 申请人/日期等默认值回填非空，且新建态状态徽标为「填写中」（证明创建人口径命中）；
 *   4. 关联项目/证照/物资弹窗可正常拉取接口（HTTP 200 且后端 code=0）；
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
      .locator('.field, .field-cell, .field-group')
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
  // 必须等待弹窗完全隐藏（el-dialog 关闭有过渡动画）：否则后续「提交申请」点击会被
  // 仍在退场中的模态遮罩拦截指针事件（真机实测 90s 点击超时）
  await expect(dialog, `${cfg.title} 弹窗应关闭`).toBeHidden()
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

/** part3 巡检路由清单（标题取 src/app/router.ts 与各模块 routes.ts 的 meta.title 原样） */
const ROUTES: FlowRouteCase[] = [
  // ===== 行政印章与证照类 9 条（T-0049）=====
  {
    path: '/flow/uselicenceapply',
    title: '使用证照申请',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: ['/busi/licenceuse/save', '/busi/licenceuse/submit'],
    dialog: {
      open: '添加证照',
      title: '选择证照',
      api: { method: 'GET', pathSuffix: '/licence/info/page' }
    }
  },
  {
    path: '/flow/licencebackapply',
    title: '证照归还申请',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: ['/busi/licenceBack/save', '/busi/licenceBack/submit'],
    dialog: {
      open: '点击选择证照申请单',
      title: '选择证照申请单',
      api: { method: 'POST', pathSuffix: '/busi/licenceuse/listLicenceuseByUser' }
    }
  },
  {
    path: '/flow/LicenceTransferApply',
    title: '证照转出、借调、注销申请',
    defaultFields: ['申请人', '申请时间'],
    submitEndpoints: ['/busi/licenceTransfer/save', '/busi/licenceTransfer/submit'],
    dialog: {
      open: '添加证照',
      title: '选择证照',
      api: { method: 'GET', pathSuffix: '/licence/info/page' }
    }
  },
  {
    path: '/flow/usecachetapply',
    title: '公章使用申请',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: ['/busi/sealuse/save', '/busi/sealuse/submit']
    // 无 dialog：关联项目区仅在「项目类用印分支」渲染（useUseCachetForm.ts:93-95，
    // showProjectArea = isProjectSealBranch(wfBranch) || projectCode，对齐旧 :80/:92）。
    // 新建态默认分支（公章通用）不渲染该入口，故本路由不做关联弹窗巡检，
    // 项目类分支的弹窗由 /flow/projectsealuse 等路由覆盖。
  },
  {
    path: '/flow/projectsealuse',
    title: '项目章使用申请',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: ['/busi/sealuse/save', '/busi/sealuse/submit'],
    dialog: {
      open: '点击选择项目',
      title: '选择项目',
      api: { method: 'POST', pathSuffix: '/project/build/pageProjectAndBid' }
    }
  },
  {
    path: '/flow/contractcachetapply',
    title: '合同用章申报审批备案',
    defaultFields: ['流程标题'],
    submitEndpoints: ['/busi/pccrecord/save', '/busi/pccrecord/submit'],
    dialog: {
      open: '点击选择项目',
      title: '选择项目',
      api: { method: 'POST', pathSuffix: '/project/build/page' }
    }
  },
  {
    path: '/flow/projectCachetApply',
    title: '实验室项目合同用章申报审批备案',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: ['/busi/lab/save', '/busi/lab/submit']
  },
  {
    path: '/flow/ProjectCachetSubjectReport',
    title: '检测业务报告出具审批',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: ['/busi/lab/subjectReport/save', '/busi/lab/subjectReport/submit']
  },
  {
    path: '/flow/projectCachet',
    title: '南昌县分公司合同用章申报审批备案',
    defaultFields: ['流程标题'],
    submitEndpoints: ['/sellmanage/projectcachet/save', '/sellmanage/projectcachet/submit']
  },
  // ===== 行政后勤类 6 条（T-0050）=====
  {
    path: '/flow/usecarapply',
    title: '用车申请',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: ['/busi/caruse/save', '/busi/caruse/submit']
  },
  {
    path: '/flow/CarSpotting',
    title: '车辆调配申请',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: ['/busi/carSpotting/save', '/busi/carSpotting/submit'],
    dialog: {
      open: '点击选择车辆原所在项目部',
      title: '选择项目',
      api: { method: 'POST', pathSuffix: '/project/build/page' },
      // 旧 CarSpotting.vue:510-521：仅「车辆原所在地 = 项目部」时才渲染项目部选择入口
      preselect: { label: '车辆原所在地', option: '项目部' }
    }
  },
  {
    path: '/flow/officetoolapply',
    title: '办公用品领取',
    defaultFields: ['领用人'],
    submitEndpoints: ['/busi/osUse/save', '/busi/osUse/submit'],
    dialog: {
      open: '添加物资',
      title: '选择物资',
      api: { method: 'GET', pathSuffix: '/drp/goodsbase/info' }
    }
  },
  {
    path: '/flow/purchaseApply',
    title: '采购申请',
    defaultFields: ['申请人'],
    submitEndpoints: ['/busi/purchase/save', '/busi/purchase/submit'],
    dialog: {
      open: '点击选择项目',
      title: '选择项目',
      api: { method: 'POST', pathSuffix: '/project/build/page' },
      // 旧 PurchaseApply.vue:78,290-291（新 PurchaseApplyView.vue:84）：新建态 isProject 默认为 '0'，
      // 仅切换「是否与项目关联 = 是」后才渲染「点击选择项目」入口，需先联动选择
      preselect: { label: '是否与项目关联', option: '是' }
    }
  },
  {
    path: '/flow/financialInvitationApply',
    title: '请款单申请',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: ['/busi/finPay/save', '/busi/finPay/submit'],
    dialog: {
      open: '点击选择项目',
      title: '选择项目',
      api: { method: 'POST', pathSuffix: '/project/build/page' }
    }
  },
  {
    // 旧 StateOutApply.vue:547-553/585-592 的 validateForm 整体被注释，新实现保真复刻：
    // 空表单提交不会被前端校验拦截，为避免挂载用例产生无谓写库，此处不执行空表单点击，
    // 真实保存/提交链路由 layer4-flow-write-closure.spec.ts 的写库闭环用例覆盖。
    path: '/flow/stateOutApply',
    title: '入退宿申请',
    defaultFields: ['申请人', '申请日期']
  }
]

test.describe('阶段 3 第四层流程表单巡检（layer4-flow-forms-part3.spec.ts：行政印章证照 + 行政后勤）', () => {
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
