/**
 * T-0056 阶段 3 第四层流程表单真机巡检 · part4
 * 依据：docs/tasks/T-0056.md §2.2（Subagent D 分片）
 * 覆盖范围：投标检测项目类 14 条（T-0051）+ 财务费用类 8 条（T-0052）
 *
 * 断言口径（求真务实，严禁伪造、严禁弱化）：逐路由导航落定且不落入 NotFoundFallback →
 * FlowShell 三页签可切换 → 申请人/日期/流程标题等默认值回填非空且徽标为「填写中」 →
 * 关联投标/在建项目弹窗拉取接口 code=0 → 空表单「提交申请」被前端校验拦截（未发保存/提交 POST） →
 * 文档标题「<meta.title> | <企业名> · 协同办公平台」→ 全程零未捕获 pageerror。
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
  // 仍在退场中的模态遮罩拦截指针事件（真机实测 90s 点击超时）。
  // [DEFECT-07 已修复，T-0058] BuildProjectSelectModal.onCancel 现同时 emit
  // ('update:visible', false) 与 'cancel'，onVisibleChange 也回写 update:visible，
  // 只绑 v-model:visible 的父组件（projectpayapply / projectFundsApply /
  // finMonthPlan / ProjectContractApply）取消与右上角 X 均可正常关窗。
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

/** 在建项目选择弹窗（BuildProjectSelectModal 与共享 ProjectSelectDialog，POST /project/build/page） */
const buildProjectDialog: DialogCase = {
  open: '点击选择项目',
  title: '选择项目',
  api: { method: 'POST', pathSuffix: '/project/build/page' }
}

/**
 * [DEFECT-07 已修复，T-0058] 原「命中缺陷的在建项目弹窗变体」：4 条父组件
 * （ProjectPayApply/ProjectFundsApply/FinMonthPlan/ProjectContractApply）仅绑
 * v-model:visible 未处理 @cancel，旧 BuildProjectSelectModal.onCancel 不 emit
 * update:visible，导致「取消」与「X」均无法关闭弹窗。修复后与普通变体一致，
 * 保留本别名以便阅读路由清单时仍能识别这 4 条历史命中路由。
 */
const buildProjectDialogFormerDefect: DialogCase = { ...buildProjectDialog }

/** 投标项目选择弹窗（BidProjectSelectModal，POST /busi/bid/page） */
const bidProjectDialog: DialogCase = {
  open: '点击选择项目',
  title: '选择项目',
  api: { method: 'POST', pathSuffix: '/busi/bid/page' }
}

/** 财务费用类在建项目弹窗（占位文案与共用弹窗不同，端点一致） */
const finProjectDialog: DialogCase = {
  open: '如与项目相关请选择相应项目',
  title: '选择项目',
  api: { method: 'POST', pathSuffix: '/project/build/page' }
}

/** part4 巡检路由清单（标题取 src/app/router.ts 与各模块 routes.ts 的 meta.title 原样） */
const ROUTES: FlowRouteCase[] = [
  // ===== 投标、检测与工程项目资金/保函/外经证类 14 条（T-0051）=====
  {
    path: '/flow/bidproject',
    title: '公司投标项目立项',
    defaultFields: ['登记人'],
    submitEndpoints: ['/busi/bid/save', '/busi/bid/submit']
  },
  {
    path: '/flow/result',
    title: '公司中标结果反馈',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: ['/busi/bidResult/save', '/busi/bidResult/submit'],
    dialog: bidProjectDialog
  },
  {
    // 检测采购明细「新增检测采购物品」为纯本地弹窗（不拉取接口），故不配弹窗巡检
    path: '/flow/detectionPurchase',
    title: '检测采购申请',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: ['/detection/purchase/save', '/detection/purchase/submit']
  },
  {
    path: '/flow/bailpayapply',
    title: '保证金支付申请',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: ['/busi/depPay/save', '/busi/depPay/submit'],
    dialog: bidProjectDialog
  },
  {
    path: '/flow/bailbackapply',
    title: '保证金返还申请',
    defaultFields: ['流程标题'],
    submitEndpoints: ['/busi/depBack/save', '/busi/depBack/submit'],
    dialog: bidProjectDialog
  },
  {
    path: '/flow/LetterOfGuaranteeApply',
    title: '项目保函开具申请',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: ['/busi/guar/save', '/busi/guar/submit'],
    dialog: buildProjectDialog
  },
  {
    path: '/flow/projectpayapply',
    title: '工程款支付申请',
    defaultFields: ['请款人', '请款日期'],
    submitEndpoints: ['/busi/bidPay/save', '/busi/bidPay/submit'],
    dialog: buildProjectDialogFormerDefect
  },
  {
    path: '/flow/projectFundsApply',
    title: '工程项目请款申请',
    defaultFields: ['申请人', '请款日期'],
    submitEndpoints: ['/busi/projectFunds/save', '/busi/projectFunds/submit'],
    dialog: buildProjectDialogFormerDefect
  },
  {
    path: '/flow/finMonthPlan',
    title: '自营项目月底资金使用计划申请表',
    defaultFields: ['申请人'],
    submitEndpoints: ['/busi/finmonth/save', '/busi/finmonth/submit'],
    dialog: buildProjectDialogFormerDefect
  },
  {
    path: '/flow/ProjectContractApply',
    title: '项目合同担保申请',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: [
      '/busi/projectGuaranteeApplication/save',
      '/busi/projectGuaranteeApplication/submit'
    ],
    dialog: buildProjectDialogFormerDefect
  },
  {
    // 旧 ForeignBusiCert.vue：新建态 form.wfTitle 不赋值（仅提交时随载荷发送 defaultWfTitle），
    // 页面无可回填非空的只读字段，故仅以「填写中」徽标断言创建人默认值口径
    path: '/flow/foreignBusiCert',
    title: '外地经营证明审批申请',
    submitEndpoints: ['/busi/furtherOper/save', '/busi/furtherOper/submit'],
    dialog: buildProjectDialog
  },
  {
    path: '/flow/foreignbusicancel',
    title: '外地经营证明注销审批申请',
    submitEndpoints: ['/busi/furtherOper/save', '/busi/furtherOper/submit'],
    dialog: buildProjectDialog
  },
  {
    path: '/flow/accountbusi',
    title: '项目开销续户申请',
    defaultFields: ['流程标题'],
    submitEndpoints: ['/busi/accoutbusi/save', '/busi/accoutbusi/submit'],
    dialog: buildProjectDialog
  },
  {
    path: '/flow/ProjectProgressRegistration',
    title: '项目进度登记',
    defaultFields: ['登记人', '申请登记日期'],
    submitEndpoints: ['/busi/projectProgress/save', '/busi/projectProgress/submit'],
    dialog: buildProjectDialog
  },
  // ===== 财务费用与专项审批 8 条（T-0052）=====
  {
    path: '/flow/InterTransferApply',
    title: '内转资金申请',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: ['/busi/intertransfer/save', '/busi/intertransfer/submit']
  },
  {
    path: '/flow/finexpense',
    title: '费用审批单（不用于费用报销）',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: ['/busi/expapproval/save', '/busi/expapproval/submit'],
    dialog: {
      open: '点击选择项目',
      title: '选择项目',
      api: { method: 'POST', pathSuffix: '/project/build/pageProjectAndBid' }
    }
  },
  {
    path: '/flow/PrivateCarUse',
    title: '私车公用费用审批',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: ['/busi/privateCarUse/save', '/busi/privateCarUse/submit'],
    dialog: finProjectDialog
  },
  {
    path: '/flow/HotelExpense',
    title: '招待费-住宿费月结审批',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: ['/busi/hotelExpense/save', '/busi/hotelExpense/submit'],
    dialog: finProjectDialog
  },
  {
    path: '/flow/BoardExpense',
    title: '招待费-酒店签单审批',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: ['/busi/boardExpense/save', '/busi/boardExpense/submit'],
    dialog: finProjectDialog
  },
  {
    path: '/flow/ConstructorExpense',
    title: '建造师费用审批',
    defaultFields: ['申请人', '申请日期'],
    submitEndpoints: ['/busi/constructorExpense/save', '/busi/constructorExpense/submit']
  },
  {
    // 旧 ConstructorLicenceExpense.vue:991-1023 checkForm：仅校验「证照计费明细行
    // dateStart 非空」与「开户银行/银行卡账号成对出现」；明细为空、bank/bankAccount
    // 均为空串时 checkForm 恒返回 true，空表单「提交申请」不会被前端校验拦截
    // （新实现保真复刻，见 useConstructorLicenceExpenseForm.ts:188-203）。
    // 该路由在 T-0056 因账号菜单未授权走 noauth 早退、从未真正执行过本断言；
    // T-0059 按 D25.2 补授后才首次真实命中，故按 /flow/PerformanceOfContract
    // 同口径处理：不执行空表单点击（避免向隔离库写入无标识垃圾数据），仅巡检挂载。
    path: '/flow/ConstructorLicenceExpense',
    title: '建造师证照费用审批',
    defaultFields: ['申请人', '申请日期']
  },
  {
    // 旧 PerformanceOfContract.vue：各字段未声明 rules，validateForm 恒真，保存/提交均不拦截
    // （新实现保真复刻），为避免挂载用例产生无谓写库不执行空表单点击，仅巡检弹窗接口
    path: '/flow/PerformanceOfContract',
    title: '履约出场审批',
    defaultFields: ['申请人', '申请日期'],
    dialog: {
      open: '请选择履约相应项目',
      title: '选择项目',
      api: { method: 'POST', pathSuffix: '/project/build/page' }
    }
  }
]

test.describe('阶段 3 第四层流程表单巡检（layer4-flow-forms-part4.spec.ts：投标检测项目 + 财务费用）', () => {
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
