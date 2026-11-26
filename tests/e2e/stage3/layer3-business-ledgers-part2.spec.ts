import { test, expect, type Page } from '@playwright/test'
import { hasRealCredentials, ensureStage3Session, STAGE3_SKIP_REASON } from '../helpers/authSession'
import {
  attachPageProbe,
  gotoStage3Route,
  fallbackHeading,
  type PageProbe,
  type ExpectCleanOptions
} from '../helpers/pageProbe'

/**
 * 紧凑挂载断言（任务卡 §3.1）：导航落定 → 未落入「功能模块建设中」兜底 →
 * 页面级稳定文案 → 探针健康度。outcome 为 noauth 时如实记录 D15 软拦截
 * （测试账号无该菜单权限，后端 code=2 跳 /auth/noauth），不伪造 mounted（§3.2）。
 */
async function assertMounted(
  page: Page,
  probe: PageProbe,
  routePath: string,
  title: string,
  expectText?: string,
  cleanOptions?: ExpectCleanOptions
): Promise<void> {
  const outcome = await gotoStage3Route(page, routePath, { title })
  if (outcome === 'noauth') {
    await expect(page.getByRole('heading', { name: '抱歉，暂无访问权限' })).toBeVisible()
    await probe.expectClean({ allowCodes: [0, 2] })
    return
  }
  expect(outcome, `${routePath} 挂载结局`).toBe('mounted')
  await expect(fallbackHeading(page)).toHaveCount(0)
  if (expectText) {
    await expect(page.locator('.content')).toContainText(expectText)
  }
  await probe.expectClean(cleanOptions)
}

test.describe('阶段 3 第三层业务台账巡检（layer3-business-ledgers-part2.spec.ts，part2：考勤假期/财务/签章）', () => {
  test.beforeEach(async ({ page, request }) => {
    test.skip(!hasRealCredentials(), STAGE3_SKIP_REASON)
    await ensureStage3Session(page, request)
  })

  /* ===== 一、考勤与假期管理端（T-0023，/crm/* 6 条）===== */

  test('路由挂载：/crm/vacation（假期查询）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/crm/vacation', '假期查询', '姓名：')
  })

  test('路由挂载：/crm/vacationedit（加班评优假录入，添加弹窗）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/crm/vacationedit', '加班评优假录入', '休假类型：')
  })

  test('路由挂载：/crm/attenRecord（未打卡记录）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/crm/attenRecord', '未打卡记录', '员工姓名：')
  })

  test('路由挂载：/crm/expatriateVacationEdit（外派调休假录入）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/crm/expatriateVacationEdit', '外派调休假录入', '休假天数：')
  })

  test('路由挂载：/crm/usedVacationEdit（已休假期录入）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/crm/usedVacationEdit', '已休假期录入', '假期类型：')
  })

  test('路由挂载：/crm/AttendanceMange（考勤记录管理，大小写混写路径 LI-043）', async ({
    page
  }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/crm/AttendanceMange', '考勤记录管理', '选择月：')
  })

  /* ===== 二、假期自助家族（T-0023，/vacation 4 条；LI-096 根重定向修正）===== */

  test('路由挂载：/vacation（根重定向至 /vacation/MyVacation）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/vacation', '我的假期', '休假次数')
  })

  test('路由挂载：/vacation/MyVacation（我的假期，统计卡与三页签）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/vacation/MyVacation', '我的假期', '休假次数')
  })

  test('路由挂载：/vacation/LeaveRecord（我的休假记录）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/vacation/LeaveRecord', '我的休假记录', '关键字：')
  })

  test('路由挂载：/vacation/MyAttendance（我的考勤打卡记录，月份切换）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(
      page,
      probe,
      '/vacation/MyAttendance',
      '我的考勤打卡记录',
      '试运行，如数据异常请联系人资部或行政部系统管理员'
    )
  })

  /* ===== 三、考勤入口家族（T-0023，/attendance 2 条）===== */

  test('路由挂载：/attendance（根重定向至 /attendance/index）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/attendance', '考勤', '按类型与时间段查询个人休假记录')
  })

  test('路由挂载：/attendance/index（考勤入口卡片）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/attendance/index', '考勤', '按类型与时间段查询个人休假记录')
  })

  /* ===== 四、财务管理台账（T-0024，6 条；LI-091 根重定向修正）===== */

  test('路由挂载：/financialManagement（根重定向至 /financialManagement/InvoiceVerification）', async ({
    page
  }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/financialManagement', '发票查验', '批量上传')
  })

  test('路由挂载：/financialManagement/InvoiceVerification（发票查验上传面板）', async ({
    page
  }) => {
    const probe = attachPageProbe(page)
    await assertMounted(
      page,
      probe,
      '/financialManagement/InvoiceVerification',
      '发票查验',
      '批量上传'
    )
  })

  test('路由挂载：/financialManagement/EnterpriseTaxNumber（公司税号管理）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(
      page,
      probe,
      '/financialManagement/EnterpriseTaxNumber',
      '公司税号管理',
      '公司名称/税号：'
    )
  })

  test('路由挂载：/financialManagement/ExpenseCategories（费用类别树）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(
      page,
      probe,
      '/financialManagement/ExpenseCategories',
      '费用类别管理',
      '新增根科目'
    )
  })

  test('路由挂载：/financialManagement/ReimbursementPayment（报销费用付款）', async ({ page }) => {
    const probe = attachPageProbe(page)
    // 与下方 BankAccounts 同源（LI-171 / BD-584）：ReimburseController.java:97 在列表查询中调用
    // BankAccountsServiceImpl.decryptAccountNumber(:110) 解密银行卡号，隔离栈 AES 密钥配置异常
    // 致 /reimburse/getPayment 返回业务错误 code=-1；ReimbursementPaymentView.vue:78 已安全 catch
    // 置空，此处放行该环境性非零 code，同时硬断言页面正常渲染与零 pageerror/HTTP>=400。
    await assertMounted(
      page,
      probe,
      '/financialManagement/ReimbursementPayment',
      '报销费用付款',
      '付款状态：',
      { allowedNonZeroEndpoints: ['/reimburse/getPayment'] }
    )
  })

  test('路由挂载：/financialManagement/BankAccounts（银行账户信息管理）', async ({ page }) => {
    const probe = attachPageProbe(page)
    // [DEFECT-02 已修复，T-0058] 旧实现 BankAccountsView.loadData 仅有 try/finally 无 catch，
    // 隔离栈 AES 密钥长度配置异常（LI-171）致 /bankAccount/pageAccounts 返回业务错误，
    // 被 http 拦截器转成 BusinessError 后成为未捕获 pageerror「未知错误」。
    // 现视图已补 catch 安全置空：仍如实记录隔离栈该接口的非 0 code（环境项），
    // 但硬断言页面正常渲染且全程零未捕获 pageerror。
    await assertMounted(
      page,
      probe,
      '/financialManagement/BankAccounts',
      '银行账户信息管理',
      '银行账号：',
      { allowedNonZeroEndpoints: ['/bankAccount/pageAccounts'] }
    )
  })

  /* ===== 五、电子签章管理（T-0029，6 条；LI-104 根重定向修正）===== */

  test('路由挂载：/signatureManagement（根重定向至 /signatureManagement/SignRecord）', async ({
    page
  }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/signatureManagement', '签章记录', '签章申请人：')
  })

  test('路由挂载：/signatureManagement/SignRecord（签章记录查询）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/signatureManagement/SignRecord', '签章记录', '签章申请人：')
  })

  test('路由挂载：/signatureManagement/SignSetting（签章设置开关与字段）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/signatureManagement/SignSetting', '签章设置', '线上签章')
  })

  test('路由挂载：/signatureManagement/SealSetting（印章设置）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/signatureManagement/SealSetting', '印章设置', '印章编号：')
  })

  test('路由挂载：/signatureManagement/EntitySetting（签章主体设置）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/signatureManagement/EntitySetting', '签章主体设置', '添加')
  })

  test('路由挂载：/signatureManagement/SignFlowManage（签章流程管理）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(
      page,
      probe,
      '/signatureManagement/SignFlowManage',
      '签章流程管理',
      '签署状态：'
    )
  })

  /* ===== 六、查询筛选 / 弹窗交互深测 ===== */

  test('弹窗交互：/crm/vacationedit 点击添加打开假期录入弹窗后关闭', async ({ page }) => {
    const probe = attachPageProbe(page)
    const outcome = await gotoStage3Route(page, '/crm/vacationedit', { title: '加班评优假录入' })
    expect(outcome, '/crm/vacationedit 挂载结局').toBe('mounted')
    await expect(fallbackHeading(page)).toHaveCount(0)

    await page.locator('.crm-vacation-edit-view .table-toolbar .el-button').first().click()
    const dialog = page.locator('.oa-dialog')
    await expect(dialog).toBeVisible()
    // VacationRecordFormDialog 新增态：选择员工 + 休假类型 + 可休天数 + 有效截止日期
    await expect(dialog).toContainText('选择员工：')
    await expect(dialog).toContainText('可休天数：')
    await expect(dialog).toContainText('有效截止日期：')
    await dialog.locator('.cancel-btn').click()
    await expect(dialog).toBeHidden()
    await probe.expectClean()
  })

  test('弹窗交互：/financialManagement/BankAccounts 点击新增打开银行账户弹窗后关闭', async ({
    page
  }) => {
    const probe = attachPageProbe(page)
    // [DEFECT-02 已修复，T-0058] loadData 已补 catch：数据接口业务错误不再成为
    // 未捕获 pageerror，新增弹窗可正常打开关闭，页面全程零未捕获错误。
    const outcome = await gotoStage3Route(page, '/financialManagement/BankAccounts', {
      title: '银行账户信息管理'
    })
    expect(outcome, '/financialManagement/BankAccounts 挂载结局').toBe('mounted')
    await expect(fallbackHeading(page)).toHaveCount(0)

    await page.locator('.bank-accounts-view .table-toolbar .el-button').first().click()
    const dialog = page.locator('.oa-dialog')
    await expect(dialog).toBeVisible()
    // BankAccountDialog：是否为对公账户 / 账号持有人 / 银行账号 / 开户行
    await expect(dialog).toContainText('银行账号：')
    await expect(dialog).toContainText('开户行：')
    await dialog.locator('.cancel-btn').click()
    await expect(dialog).toBeHidden()
    await probe.expectClean({ allowedNonZeroEndpoints: ['/bankAccount/pageAccounts'] })
  })

  test('页签交互：/vacation/MyVacation 切换销假记录页签后表格刷新', async ({ page }) => {
    const probe = attachPageProbe(page)
    const outcome = await gotoStage3Route(page, '/vacation/MyVacation', { title: '我的假期' })
    expect(outcome, '/vacation/MyVacation 挂载结局').toBe('mounted')
    await expect(fallbackHeading(page)).toHaveCount(0)

    // el-radio-button 的真实点击目标是其内部 span（.el-radio-button__inner），
    // 直接点 radio input 会被该 span 拦截指针事件（真机实测 90s 点击超时）
    await page
      .locator('.el-radio-button')
      .filter({ hasText: '销假记录' })
      .locator('.el-radio-button__inner')
      .click()
    // 销假记录页签：假期类别/销假天数列渲染（MyVacationView.vue:159-164）
    await expect(page.locator('.my-vacation-view')).toContainText('销假天数')
    await probe.expectClean()
  })
})
