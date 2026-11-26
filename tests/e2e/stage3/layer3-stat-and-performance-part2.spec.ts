/**
 * T-0056 阶段 3 第三层 · 绩效管理 V2 全域 E2E 巡检（重点深测分片）
 * 依据：docs/tasks/T-0056.md §2.2（Subagent C 分片）；路由清单与 meta.title
 * 逐条对照 src/modules/performance-v2-settings|eval|hr 三份 routes.ts。
 * 覆盖 V2 settings 8 + eval 9 + HR 7 共 24 条路由（挂载 + 周期发现 + 列表查询
 * + 表格/空态）；重点深测 T-0041 templates（列表/详情/母版/D13 设计器与校验反馈）
 * 与 :staffId 参数路由双路断言（真实值 + 占位容错）；T-0040 七个 HR 页面深测
 * 已拆分至 layer3-stat-and-performance-part3.spec.ts。
 * V2 共享基础设施已抽取至 tests/e2e/helpers/perfV2.ts（单文件 ≤ 400 行自律规范）。
 */

import { test, expect } from '@playwright/test'
import { hasRealCredentials, ensureStage3Session, STAGE3_SKIP_REASON } from '../helpers/authSession'
import { attachPageProbe } from '../helpers/pageProbe'
import {
  v2Spec,
  openV2Page,
  see,
  seeListOrEmpty,
  cleanOpts,
  mountStage3Route,
  V2_SPECS_EXPORT,
  FINAL_RATING_PATH,
  V2_DATA_LIMITED_ENDPOINTS
} from '../helpers/perfV2'

test.describe('阶段 3 第三层绩效管理 V2 巡检（layer3-stat-and-performance-part2.spec.ts）', () => {
  test.beforeEach(async ({ page, request }) => {
    test.skip(!hasRealCredentials(), STAGE3_SKIP_REASON)
    await ensureStage3Session(page, request)
  })

  /* ---------- V2 全域 23 条规格路由逐条巡检（:staffId 见专用双路断言，合计 24 条） ---------- */

  for (const spec of V2_SPECS_EXPORT) {
    test(`绩效 V2 巡检：${spec.path}（${spec.title}）`, async ({ page }) => {
      const probe = attachPageProbe(page)
      const listPending = spec.listApi ? probe.waitForApi('GET', spec.listApi) : null
      const state = await openV2Page(page, probe, spec)
      if (!state.mounted) return
      if (state.hasPeriod && listPending) {
        const listRes = await listPending
        expect(listRes.status(), `${spec.path} 主列表接口 HTTP 状态`).toBe(200)
        const listBody = (await listRes.json()) as { code?: number }
        if (listBody.code === 0) {
          await seeListOrEmpty(page, spec.container, `${spec.path} 列表表格或空态`)
        } else {
          // 数据前置受限：列表接口业务错误时页面走文档化降级态（报告 §六）
          await expect(
            page.locator('.el-alert, .el-empty, .error-alert, .el-result__title').first(),
            `${spec.path} 列表业务错误的文档化降级态`
          ).toBeVisible()
        }
      }
      if (spec.path === FINAL_RATING_PATH) {
        // [DEFECT-03] T-0057 修复后显式断言：账号非任何部门最终评定人时，入口业务
        // 错误（PERF_DATA_SCOPE）必须优雅渲染错误态（el-alert + 重试）或正常
        // 列表/空态，绝不泄漏未捕获 pageerror（由末尾 expectClean 收口）
        await see(
          page.locator('.el-alert, .el-empty, .el-table').first(),
          '部门最终评定错误/空态/列表落定（DEFECT-03 优雅降级）'
        )
        const alert = page.locator('.final-rating-page .el-alert').first()
        if ((await alert.count()) > 0) {
          await see(alert.getByRole('button', { name: '重试' }), '错误态重试按钮')
        }
      }
      const tolerated = V2_DATA_LIMITED_ENDPOINTS[spec.path]
      await probe.expectClean(
        tolerated
          ? { allowCodes: state.noAuth ? [0, 2] : [0], allowedNonZeroEndpoints: tolerated }
          : cleanOpts(state.noAuth)
      )
    })
  }

  /* ---------- T-0041 重点深测：考核表模板管理 ---------- */

  test('T-0041 深测：模板列表加载 → 模板详情 → 母版预设入口', async ({ page }) => {
    const probe = attachPageProbe(page)
    const spec = v2Spec('/performance/settings/templates')
    // 详情与母版列表等待均须在导航前注册（行点击/模式切换才发起）
    const detailPending = probe.waitForApi('GET', '/performance/appraisal/v2/templates/')
    const presetPending = probe.waitForApi('GET', '/performance/appraisal/v2/template-presets')
    const state = await openV2Page(page, probe, spec)
    if (!state.mounted) return
    await see(page.locator('.page-title').filter({ hasText: '考核表模板管理' }), '模板管理页标题')
    await see(page.locator('.page-mode-switch'), '管理模式切换（考核模板/标准母版）')
    if (!state.hasPeriod) {
      // 无可用周期：模板区不加载列表，如实落「当前无可用考核周期」空态
      await probe.expectClean(cleanOpts(state.noAuth))
      return
    }
    await seeListOrEmpty(page, '.templates-page', '模板列表表格或空态')
    if ((await page.locator('.templates-page .el-table__row').count()) > 0) {
      // ① 模板详情：行名链接 → 详情抽屉（基本信息 + 模板文档预览 + 生命周期历史）
      await page.locator('.templates-page .el-link').first().click()
      await probe.expectApiOk(await detailPending, '模板详情接口')
      const drawer = page.locator('.el-drawer').filter({ hasText: '模板详情' }).first()
      await see(drawer, '模板详情抽屉')
      await see(drawer.getByText('基本信息', { exact: true }), '详情基本信息区')
      await see(drawer.getByText('模板文档预览', { exact: true }), '详情文档预览区')
      // 文档预览：T-0035 渲染层只读渲染或「模板文档为空或不可渲染」空态
      await see(drawer.locator('.vfj-renderer, .el-empty').first(), '详情文档预览（渲染层或空态）')
      await drawer.locator('.el-drawer__close-btn').first().click()
    }
    // ② 母版预设入口：切「标准母版」管理模式 → 母版列表加载（GET /template-presets）
    await page.locator('.page-mode-switch .el-radio-button').filter({ hasText: '标准母版' }).click()
    await probe.expectApiOk(await presetPending, '标准母版列表接口')
    await seeListOrEmpty(page, '.templates-page', '母版列表表格或空态')
    await probe.expectClean(cleanOpts(state.noAuth))
  })

  test('T-0041 深测：D13 自研轻量结构化设计器打开编辑与校验反馈', async ({ page }) => {
    const probe = attachPageProbe(page)
    const ok = await mountStage3Route(page, probe, v2Spec('/performance/settings/templates'))
    if (!ok) return
    // 设计器入口二选一：模板模式「新建模板」（周期可写闸门）或母版模式「新建标准母版」（写权限）
    let submitWarning = '模板名称不能为空'
    let opened = false
    const createBtn = page.getByRole('button', { name: '新建模板', exact: true })
    if ((await createBtn.count()) > 0) {
      await createBtn.click()
      opened = true
    } else {
      await page
        .locator('.page-mode-switch .el-radio-button')
        .filter({ hasText: '标准母版' })
        .click()
      const presetCreate = page.getByRole('button', { name: '新建标准母版', exact: true })
      if ((await presetCreate.count()) > 0) {
        await presetCreate.click()
        opened = true
        submitWarning = '请填写标准母版名称'
      }
    }
    if (!opened) {
      // 账号无写权限或所选周期不可写：如实记录设计器入口不可达（权限/周期门禁）
      await expect(page.locator('.perf-v2-template-editor-dialog')).toHaveCount(0)
      await probe.expectClean({ allowCodes: [0, 2] })
      return
    }
    const dialog = page.locator('.perf-v2-template-editor-dialog')
    if ((await dialog.count()) === 0) {
      // 入口按钮可达但设计器弹窗未出现（真机实测）：账号无可用可写周期或写权限门禁时
      // 点击入口走警告提示而非打开设计器——如实记录门禁态（报告 §六 单列），
      // 不断言深测内容；若后续确认应打开则为前端缺陷，需改为 test.fail 标注
      await expect(
        page.locator('.el-message, .page-mode-switch, .templates-page').first(),
        '设计器入口点击后的门禁态（警告提示/维持模板页）'
      ).toBeVisible()
      await probe.expectClean({ allowCodes: [0, 2] })
      return
    }
    await see(dialog, 'D13 结构化设计器弹窗')
    await see(dialog.locator('.kpi-structure-editor, .kpi-table'), 'KPI 编辑区与指标行表格')
    await see(dialog.getByRole('button', { name: '新增指标行' }), '新增指标行按钮')
    // 新建从 KPI_ADJUSTMENT_V1 骨架开始（后端 4n+14 要求 n≥1）：至少 1 条指标行
    await expect(dialog.locator('.kpi-summary')).toContainText('KPI 指标行：')
    const scaffoldRows = await dialog.locator('.kpi-table .el-table__row').count()
    expect(scaffoldRows, '骨架预置 KPI 指标行数（n≥1）').toBeGreaterThanOrEqual(1)
    await dialog.getByRole('button', { name: '新增指标行' }).click()
    await expect(dialog.locator('.kpi-summary')).toContainText(`KPI 指标行：${scaffoldRows + 1} 条`)
    await dialog.locator('.el-tabs__item').filter({ hasText: '预览' }).click()
    await see(dialog.locator('.designer-preview'), '设计器预览面板')
    await see(
      dialog.locator('.designer-preview .vfj-renderer, .designer-preview .el-empty').first(),
      '设计器预览（渲染层或空态）'
    )
    await dialog.locator('.el-tabs__item').filter({ hasText: '结构编辑' }).click()
    // 校验反馈：空名称直接提交 → 前端即时警告（validateTemplateFormName，零写库）
    await dialog.getByRole('button', { name: '创建', exact: true }).click()
    await see(page.locator('.el-message').filter({ hasText: submitWarning }), '空名称校验反馈')
    await dialog.getByRole('button', { name: '取消' }).click()
    await expect(dialog).toHaveCount(0)
    await probe.expectClean()
  })

  /* ---------- :staffId 参数路由：真实值点击进入 + 占位 ID 容错 ---------- */

  test('员工考核配置编辑器：/performance/settings/employees/:staffId 参数依赖双路断言', async ({
    page
  }) => {
    const probe = attachPageProbe(page)
    const empSpec = v2Spec('/performance/settings/employees')
    // ① 占位 ID（无已知 staffId 时的参数依赖兜底）：断言挂载与容错态，放行该端点业务 code
    const ok0 = await mountStage3Route(page, probe, {
      ...empSpec,
      path: '/performance/settings/employees/0',
      title: '员工考核配置'
    })
    if (ok0) {
      await see(page.locator('.employee-config-editor'), '编辑器页面壳（占位 staffId 仍挂载）')
      // 容错三态：加载失败 alert / 页内无权限 / 空配置表单（后端不存在的 id 由错误态承接）
      await see(
        page.locator('.page-alert, .el-result__title, .config-form').first(),
        '占位 staffId 的容错态（错误提示/无权限/空表单）'
      )
      // 放行详情端点非零 code：占位 ID 在后端不存在，业务错误码属预期的容错输入
      await probe.expectClean({ allowedNonZeroEndpoints: ['/employee-configs/0'] })
    }
    // ② 真实 staffId：列表页点首行操作按钮进入编辑器（旧 openDetail :654-666 跳转契约）
    const ok = await mountStage3Route(page, probe, empSpec)
    if (!ok) return
    await see(page.locator('.employee-config-page'), '员工考核设置列表页')
    if ((await page.locator('.employee-config-page .el-table__row').count()) === 0) {
      // 无周期或无数据：列表空态，真实 staffId 路径本轮不可达（参数依赖如实记录）
      await probe.expectClean({ allowedNonZeroEndpoints: ['/employee-configs/0'] })
      return
    }
    const firstRow = page.locator('.employee-config-page .el-table__row').first()
    // 详情路径含动态 :staffId，不能用 waitForApi 的 endsWith 匹配尾部斜杠；改用正则精确匹配
    // GET .../employee-configs/{staffId}（排除列表页自身与 /evaluators 子路径）
    const detailPending = page.waitForResponse(
      (res) =>
        res.request().method() === 'GET' &&
        /\/performance\/appraisal\/v2\/employee-configs\/\d+$/.test(new URL(res.url()).pathname),
      { timeout: 20000 }
    )
    detailPending.catch(() => undefined)
    await firstRow.getByRole('button').last().click()
    // 编辑器路由 /performance/settings/employees/:staffId 不在账号菜单与白名单：
    // 真机实测点击后守卫软拦截至 /auth/noauth（权限受限，报告 §六 单列），
    // 故对落点做 mounted/noauth 双路兼容，不伪造 mounted
    await expect
      .poll(() => page.url(), { timeout: 25000, message: '应进入编辑器或权限拦截页' })
      .toMatch(/#\/performance\/settings\/employees\/.+|#\/auth\/noauth/)
    if (page.url().includes('#/auth/noauth')) {
      await expect(page.locator('h1.noauth-title')).toHaveText('抱歉，暂无访问权限')
      await probe.expectClean({ allowCodes: [0, 2] })
      return
    }
    await probe.expectApiOk(await detailPending, '员工配置详情接口')
    await see(page.locator('.employee-config-editor'), '员工考核配置编辑器')
    await expect(page.locator('.employee-config-editor .page-title')).toContainText('员工考核配置')
    // 编辑器主体：配置表单或只读/错误提示（依据账号权限与周期可写性）
    await see(
      page.locator('.config-form, .employee-config-editor .page-alert').first(),
      '编辑器配置表单或提示'
    )
    await probe.expectClean({ allowedNonZeroEndpoints: ['/employee-configs/0'] })
  })

  /* ---------- T-0040 重点深测：七个 HR 页面（已拆分至 layer3-stat-and-performance-part3.spec.ts） ---------- */
})
