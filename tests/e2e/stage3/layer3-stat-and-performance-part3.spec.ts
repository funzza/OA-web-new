/**
 * T-0056 阶段 3 第三层 · T-0040 七个 HR 页面重点深测（layer3-stat-and-performance-part3.spec.ts）
 * 依据：docs/tasks/T-0056.md §2.2（Subagent C 分片）；自原 part2 单文件拆分
 * （单文件 ≤ 400 行自律规范）。V2 共享基础设施见 tests/e2e/helpers/perfV2.ts。
 */

import { test, expect } from '@playwright/test'
import { hasRealCredentials, ensureStage3Session, STAGE3_SKIP_REASON } from '../helpers/authSession'
import { attachPageProbe } from '../helpers/pageProbe'
import { v2Spec, openV2Page, see, seeListOrEmpty, cleanOpts } from '../helpers/perfV2'

test.describe('阶段 3 第三层 T-0040 重点深测：七个 HR 页面（layer3-stat-and-performance-part3.spec.ts）', () => {
  test.beforeEach(async ({ page, request }) => {
    test.skip(!hasRealCredentials(), STAGE3_SKIP_REASON)
    await ensureStage3Session(page, request)
  })

  test('T-0040 深测：结果/进度列表查询与筛选重查', async ({ page }) => {
    const probe = attachPageProbe(page)
    // [path, 筛选下拉选择器, 下拉项下标]（结果=结果状态下拉；进度=考核进度下拉）
    const filterCases: Array<[string, string, number]> = [
      ['/performance/results', '.filter-status', 0],
      ['/performance/progress', '.filter-bar .filter-select', 1]
    ]
    for (const [path, filterSelect, filterIndex] of filterCases) {
      const spec = v2Spec(path)
      const pending = probe.waitForApi('GET', spec.listApi)
      const state = await openV2Page(page, probe, spec)
      if (!state.mounted) return
      if (state.hasPeriod) {
        await probe.expectApiOk(await pending, `${path} 列表接口`)
        await seeListOrEmpty(page, spec.container, `${path} 表格或空态`)
        // 筛选交互：下拉切换触发回第 1 页重查（结果页筛选栏仅在有行数据时渲染）
        if ((await page.locator(filterSelect).count()) > 0) {
          const reload = probe.waitForApi('GET', spec.listApi)
          await page.locator(filterSelect).nth(filterIndex).click()
          await page
            .locator('.el-select-dropdown:visible .el-select-dropdown__item')
            .first()
            .click()
          await probe.expectApiOk(await reload, `${path} 筛选重查`)
        }
      }
      await probe.expectClean(cleanOpts(state.noAuth))
    }
  })

  test('T-0040 深测：当期汇总导出探针与汇总页渲染', async ({ page }) => {
    const probe = attachPageProbe(page)
    const state = await openV2Page(page, probe, v2Spec('/performance/summaries'))
    if (!state.mounted) return
    if (state.hasPeriod) {
      await seeListOrEmpty(page, '.summary-page', '汇总表或空态')
      const exportBtn = page.getByRole('button', { name: '导出汇总表', exact: true })
      if ((await exportBtn.count()) > 0) {
        // 导出范围为所选周期全部匹配人员（按部门分 Sheet）；Blob 下载不断言文件本体
        const pending = probe.waitForApi('GET', '/performance/appraisal/v2/summaries/export')
        await exportBtn.click()
        expect((await pending).status(), '汇总导出接口 HTTP 状态').toBe(200)
      }
    }
    await probe.expectClean(cleanOpts(state.noAuth))
  })

  test('T-0040 深测：撤回/替换查询表单的前端校验（空值禁点）', async ({ page }) => {
    const probe = attachPageProbe(page)
    const withdraw = await openV2Page(page, probe, v2Spec('/performance/scores/withdraw'))
    if (withdraw.mounted && withdraw.hasPeriod) {
      // 撤回范围三件套：范围下拉 + 编号输入 + 查询（正整数才放行）
      await expect(page.locator('.section-card-title').first(), '撤回查询卡').toHaveText(
        '查询撤回目标'
      )
      const queryBtn = page.getByRole('button', { name: '查询', exact: true }).first()
      await expect(queryBtn, '未输入正整数编号时查询按钮禁用').toBeDisabled()
      await page.getByPlaceholder('请输入评分记录编号').fill('1')
      await expect(queryBtn, '输入编号后查询按钮可用').toBeEnabled()
    }
    await probe.expectClean(cleanOpts(withdraw.noAuth))
    const emp = await openV2Page(page, probe, v2Spec('/performance/assignment/employee-replace'))
    if (emp.mounted && emp.hasPeriod) {
      // 员工联想 + 查询（选中员工才放行）+ 未查询空态提示（系统不猜测）
      await expect(page.locator('.section-card-title').first(), '替换查询卡').toHaveText(
        '按员工编号查询考评人'
      )
      const queryBtn = page.getByRole('button', { name: '查询', exact: true }).first()
      await expect(queryBtn, '未选中员工时查询按钮禁用').toBeDisabled()
      await see(page.locator('.el-empty').filter({ hasText: '请输入员工编号' }), '未查询空态提示')
    }
    await probe.expectClean(cleanOpts(emp.noAuth))
  })
})
