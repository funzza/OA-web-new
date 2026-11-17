import { test, expect, type Locator, type Page } from '@playwright/test'
import { hasRealCredentials, ensureStage3Session, STAGE3_SKIP_REASON } from '../helpers/authSession'
import {
  attachPageProbe,
  gotoStage3Route,
  fallbackHeading,
  type PageProbe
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
  expectText?: string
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
  await probe.expectClean()
}

/**
 * 分页表格跨页查找含标记文本的行（新增数据落库排序位置不确定，逐页翻找，上限 10 页）。
 * 先原地轮询约 5 秒等待保存/删除后的列表重查落定，再翻页；找不到时计数为 0，由调用方断言。
 */
async function locateRowAcrossPages(
  page: Page,
  viewClass: string,
  marker: string
): Promise<Locator> {
  const row = page.locator(`${viewClass} .el-table__row`, { hasText: marker })
  // 先原地轮询约 5 秒等待保存/删除后的列表重查落定
  for (let i = 0; i < 25 && (await row.count()) === 0; i++) await page.waitForTimeout(200)
  if ((await row.count()) > 0) return row.first()
  // 再逐页翻找（上限 10 页）：翻页后等待激活页码变化，确保列表已刷新；
  // 无分页控件（数据不足一页）时 .btn-next 不存在，直接结束翻找（真机实测：菜系表无分页）
  for (let turn = 0; turn < 10; turn++) {
    if ((await row.count()) > 0) return row.first()
    const nextBtn = page.locator('.el-pagination .btn-next')
    if ((await nextBtn.count()) === 0) break
    if (!(await nextBtn.isEnabled())) break
    const active = page.locator('.el-pagination li.is-active')
    const before = ((await active.textContent()) ?? '').trim()
    await nextBtn.click()
    for (let i = 0; i < 20; i++) {
      const now = ((await active.textContent()) ?? '').trim()
      if (now && now !== before) break
      await page.waitForTimeout(150)
    }
  }
  return row.first()
}

/**
 * 重定向记录断言（LI-103：/licence/index、/licencemanage/index 等旧空占位页 redirect）。
 * 这些记录的重定向目标与原路径无前缀关系（如 /licence/index → /licence/search），
 * 共享导航辅助按「原路径仍在 URL 中」判定会一直等待到超时，故本文件自建落点轮询：
 * 兼容 mounted 与 noauth（D15 软拦截）两种真实结局，如实记录、不伪造。
 */
async function assertRedirectLanded(
  page: Page,
  probe: PageProbe,
  fromPath: string,
  toPathPattern: RegExp,
  title: string,
  expectText: string
): Promise<void> {
  await page.goto(`/#${fromPath}`)
  let noauth = false
  const deadline = Date.now() + 20000
  while (Date.now() < deadline && !toPathPattern.test(page.url())) {
    if (/#\/auth\/noauth/.test(page.url())) {
      noauth = true
      break
    }
    await page.waitForTimeout(150)
  }
  if (noauth) {
    await expect(page.getByRole('heading', { name: '抱歉，暂无访问权限' })).toBeVisible()
    await probe.expectClean({ allowCodes: [0, 2] })
    return
  }
  expect(toPathPattern.test(page.url()), `${fromPath} 重定向落点`).toBe(true)
  await expect(page).toHaveTitle(new RegExp(`${title} \\|`))
  await expect(fallbackHeading(page)).toHaveCount(0)
  await expect(page.locator('.content')).toContainText(expectText)
  await probe.expectClean()
}

test.describe('阶段 3 第三层业务台账巡检（layer3-business-ledgers-part3.spec.ts，part3：车辆资质/行政快递/证照）', () => {
  test.beforeEach(async ({ page, request }) => {
    test.skip(!hasRealCredentials(), STAGE3_SKIP_REASON)
    await ensureStage3Session(page, request)
  })

  /* ===== 一、车辆管理域（T-0025，/car 根重定向 + 7 条子路由；LI-100）===== */

  test('路由挂载：/car（根重定向至 /car/caruse）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/car', '车辆使用情况汇总', '申请人：')
  })

  test('路由挂载：/car/caruse（车辆使用情况汇总）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/car/caruse', '车辆使用情况汇总', '申请人：')
  })

  test('路由挂载：/car/carusedetail（使用情况详情，参数依赖 wfInstId）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/car/carusedetail', '使用情况详情', '用车申请单')
  })

  test('路由挂载：/car/cartype（车辆类型配置，添加弹窗）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/car/cartype', '车辆类型配置', '车牌类型名称')
  })

  test('路由挂载：/car/bmenter（车辆基础信息录入）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/car/bmenter', '车辆基础信息录入', '导入')
  })

  test('路由挂载：/car/bmdefend（车辆基础信息维护）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/car/bmdefend', '车辆基础信息维护', '车牌号：')
  })

  test('路由挂载：/car/fbregist（车辆油费报销登记）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/car/fbregist', '车辆油费报销登记', '添加')
  })

  test('路由挂载：/car/fbsearch（车辆油费报销查询）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/car/fbsearch', '车辆油费报销查询', '车牌号：')
  })

  /* ===== 二、企业资质管理域（T-0025，/qualInfo 根重定向 + 1 条子路由）===== */

  test('路由挂载：/qualInfo（根重定向至 /qualInfo/index）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/qualInfo', '资质信息管理', '添加顶级')
  })

  test('路由挂载：/qualInfo/index（资质信息管理树）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/qualInfo/index', '资质信息管理', '添加顶级')
  })

  /* ===== 三、行政后勤与快递收发（T-0026，7 条；LI-101 根重定向修正）===== */

  test('路由挂载：/administrator（根重定向至 /administrator/myParcel）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/administrator', '我的快递', '包裹类型：')
  })

  test('路由挂载：/administrator/vegeTables（菜系添加）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/administrator/vegeTables', '菜系添加', '菜名：')
  })

  test('路由挂载：/administrator/myParcel（我的快递）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/administrator/myParcel', '我的快递', '包裹类型：')
  })

  test('路由挂载：/administrator/Receive（行政收件）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/administrator/Receive', '收件', '单号：')
  })

  test('路由挂载：/administrator/Express（行政寄件）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/administrator/Express', '寄件', '单号：')
  })

  test('路由挂载：/administrator/MyReceive（个人收件）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/administrator/MyReceive', '收件', '单号：')
  })

  test('路由挂载：/administrator/MYExpress（个人寄件，大小写别名 LI-101）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/administrator/MYExpress', '寄件', '发起寄件')
  })

  /* ===== 四、证件办理（T-0028，/licence 家族 5 条；LI-103 根与 index 重定向）===== */

  test('路由挂载：/licence（根重定向至 /licence/search）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/licence', '证件查询', '专业：')
  })

  test('路由挂载：/licence/index（旧空占位重定向至 /licence/search）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertRedirectLanded(
      page,
      probe,
      '/licence/index',
      /#\/licence\/search/i,
      '证件查询',
      '专业：'
    )
  })

  test('路由挂载：/licence/edit（证件信息录入）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/licence/edit', '证件信息录入', '公司名称：')
  })

  test('路由挂载：/licence/maintain（证件信息维护）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/licence/maintain', '证件信息维护', '专业：')
  })

  test('路由挂载：/licence/search（证件查询）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/licence/search', '证件查询', '专业：')
  })

  /* ===== 五、证照管理（T-0028，/licencemanage 家族 11 条；LI-103 根与 index 重定向）===== */

  test('路由挂载：/licencemanage（根重定向至 /licencemanage/search）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/licencemanage', '证照查询', '公司证照')
  })

  test('路由挂载：/licencemanage/index（旧空占位重定向至 /licencemanage/search）', async ({
    page
  }) => {
    const probe = attachPageProbe(page)
    await assertRedirectLanded(
      page,
      probe,
      '/licencemanage/index',
      /#\/licencemanage\/search/i,
      '证照查询',
      '公司证照'
    )
  })

  test('路由挂载：/licencemanage/edit（证照信息录入）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/licencemanage/edit', '证照信息录入', '公司证照')
  })

  test('路由挂载：/licencemanage/maintain（证件信息维护）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/licencemanage/maintain', '证件信息维护', '公司证照')
  })

  test('路由挂载：/licencemanage/search（证照查询）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/licencemanage/search', '证照查询', '公司证照')
  })

  test('路由挂载：/licencemanage/typesetting（证照类别树设置）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/licencemanage/typesetting', '类别设置', '添加顶级')
  })

  test('路由挂载：/licencemanage/expiresearch（证照到期查询）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/licencemanage/expiresearch', '到期查询', '证书编号：')
  })

  test('路由挂载：/licencemanage/backwarnset（证照归还提醒设置）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/licencemanage/backwarnset', '归还提醒设置', '提前预警天数')
  })

  test('路由挂载：/licencemanage/expense（证件费用登记）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/licencemanage/expense', '证件费用登记', '证照类别名称：')
  })

  test('路由挂载：/licencemanage/account（证件费用台账）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/licencemanage/account', '证件费用台账', '证照类别名称：')
  })

  test('路由挂载：/licencemanage/bill（证件费用账单）', async ({ page }) => {
    const probe = attachPageProbe(page)
    await assertMounted(page, probe, '/licencemanage/bill', '证件费用账单', '导出账单')
  })

  /* ===== 六、[E2E-AUTO] 写库闭环一：/car/cartype 车辆类型 新增→列表回显→删除 ===== */

  test('写库闭环：/car/cartype 车辆类型 [E2E-AUTO] 新增→跨页回显→删除清理', async ({ page }) => {
    const probe = attachPageProbe(page)
    const outcome = await gotoStage3Route(page, '/car/cartype', { title: '车辆类型配置' })
    expect(outcome, '/car/cartype 挂载结局').toBe('mounted')
    await expect(fallbackHeading(page)).toHaveCount(0)

    const marker = `[E2E-AUTO] 车型闭环-${Date.now()}`
    // 1) 新增：添加弹窗填写车辆类型名称 → 确定（GET /car/type/save/carType，旧契约 carTypeNames）
    await page.locator('.car-type-view .table-toolbar .el-button').first().click()
    const dialog = page.locator('.oa-dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('车辆类型名称：')
    await dialog.locator('.el-input__inner').fill(marker)
    const saveWait = probe.waitForApi('GET', '/car/type/save/carType')
    const reloadWait = probe.waitForApi('GET', '/car/type/page/carType')
    await dialog.locator('.confirm-btn').click()
    await probe.expectApiOk(await saveWait, '车辆类型新增保存')
    // 保存成功后列表自动重查，等待其落定后再查找回显行
    await reloadWait
    await expect(dialog).toBeHidden()

    // 2) 列表查询回显：跨页查找刚写入的标记行（落库排序位置不确定，翻页查找上限 10 页）
    const savedRow = await locateRowAcrossPages(page, '.car-type-view', marker)
    await expect(savedRow, '新增的 [E2E-AUTO] 车型应在列表中回显').toHaveCount(1)

    // 3) 删除：行内删除 → 消息框确定（GET /car/type/batchRemove/carType）→ 跨页确认不再显示
    const delWait = probe.waitForApi('GET', '/car/type/batchRemove/carType')
    const delReloadWait = probe.waitForApi('GET', '/car/type/page/carType')
    await savedRow.getByRole('button', { name: '删除' }).click()
    await page.locator('.el-message-box .el-button--primary').click()
    await probe.expectApiOk(await delWait, '车辆类型删除')
    await delReloadWait
    const afterDelete = await locateRowAcrossPages(page, '.car-type-view', marker)
    await expect(afterDelete, '删除后列表不得再显示 [E2E-AUTO] 车型').toHaveCount(0)
    await probe.expectClean()
  })

  /* ===== 七、[E2E-AUTO] 写库闭环二：/administrator/vegeTables 菜系 新增→列表回显→删除 ===== */

  test('写库闭环：/administrator/vegeTables 菜系 [E2E-AUTO] 新增→列表回显→删除清理', async ({
    page
  }) => {
    const probe = attachPageProbe(page)
    const outcome = await gotoStage3Route(page, '/administrator/vegeTables', { title: '菜系添加' })
    expect(outcome, '/administrator/vegeTables 挂载结局').toBe('mounted')
    await expect(fallbackHeading(page)).toHaveCount(0)

    const marker = `[E2E-AUTO] 菜系闭环-${Date.now()}`
    // 1) 新增：菜系添加弹窗填写菜系1 → 确定（POST /administrator/vegetables/save）
    await page.locator('.vegetable-edit-view .table-toolbar .el-button').first().click()
    const dialog = page.locator('.oa-dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('菜系1：')
    await dialog.locator('.el-input__inner').first().fill(marker)
    const saveWait = probe.waitForApi('POST', '/administrator/vegetables/save')
    const reloadWait = probe.waitForApi('POST', '/administrator/vegetables/info')
    await dialog.locator('.confirm-btn').click()
    await probe.expectApiOk(await saveWait, '菜系新增保存')
    // 保存成功后列表自动重查，等待其落定后再查找回显行
    await reloadWait
    await expect(dialog).toBeHidden()

    // 2) 列表查询回显：跨页查找刚写入的标记行
    const savedRow = await locateRowAcrossPages(page, '.vegetable-edit-view', marker)
    await expect(savedRow, '新增的 [E2E-AUTO] 菜系应在列表中回显').toHaveCount(1)

    // 3) 删除：行内删除 → 消息框确认（GET /administrator/vegetables/deleteVegetables）→ 不再显示
    const delWait = probe.waitForApi('GET', '/administrator/vegetables/deleteVegetables')
    const delReloadWait = probe.waitForApi('POST', '/administrator/vegetables/info')
    await savedRow.getByRole('button', { name: '删除' }).click()
    await page.locator('.el-message-box .el-button--primary').click()
    await probe.expectApiOk(await delWait, '菜系删除')
    await delReloadWait
    const afterDelete = await locateRowAcrossPages(page, '.vegetable-edit-view', marker)
    await expect(afterDelete, '删除后列表不得再显示 [E2E-AUTO] 菜系').toHaveCount(0)
    await probe.expectClean()
  })

  /* ===== 八、弹窗交互深测 ===== */

  test('弹窗交互：/licencemanage/typesetting 点击添加顶级打开类别弹窗后关闭', async ({ page }) => {
    const probe = attachPageProbe(page)
    const outcome = await gotoStage3Route(page, '/licencemanage/typesetting', { title: '类别设置' })
    expect(outcome, '/licencemanage/typesetting 挂载结局').toBe('mounted')
    await expect(fallbackHeading(page)).toHaveCount(0)

    await page.getByRole('button', { name: '添加顶级' }).click()
    const dialog = page.locator('.oa-dialog')
    await expect(dialog).toBeVisible()
    // 新增态：证照类型名称必填（LicenceTypeSettingView.vue:230）
    await expect(dialog).toContainText('证照类型名称：')
    await dialog.locator('.cancel-btn').click()
    await expect(dialog).toBeHidden()
    await probe.expectClean()
  })
})
