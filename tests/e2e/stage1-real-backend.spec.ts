import { test, expect } from '@playwright/test'

test.describe('阶段 1 本机后端联调测试 (stage1-real-backend.spec.ts, D19)', () => {
  const loginCode = process.env.E2E_LOGIN_CODE
  const loginPwd = process.env.E2E_LOGIN_PWD

  test('真机联调：直连本地启动的非生产后端执行完整登录与数据渲染', async ({ page }) => {
    // 依据 D19：未配置测试账号时安全跳过，严禁伪造测试结果
    if (!loginCode || !loginPwd) {
      test.skip(
        true,
        '未在环境变量或 .env.local 中配置 E2E_LOGIN_CODE / E2E_LOGIN_PWD，跳过真机联调测试（D19）'
      )
      return
    }

    // 1. 访问登录页面
    await page.goto('/#/auth/login')
    await expect(page.locator('.login-card')).toBeVisible()

    // 2. 注入测试凭据并提交登录（严禁在任何日志、断言或快照中明文回显）
    await page.locator('input[autocomplete="username"]').fill(loginCode)
    await page.locator('input[autocomplete="current-password"]').fill(loginPwd)
    await page.locator('.submit-btn').click()

    // 3. 验证真实登录跳转与工作台首页加载
    await expect(page).toHaveURL(/.*#\/index\/mfindex/, { timeout: 15000 })
    await expect(page.locator('.home-hero-banner')).toBeVisible()
    await expect(page.locator('.app-sidebar')).toBeVisible()

    // 4. 验证三端视口无报错崩溃
    await page.setViewportSize({ width: 1440, height: 900 })
    await expect(page.locator('.portal-dashboard-grid')).toBeVisible()

    await page.setViewportSize({ width: 820, height: 1180 })
    await expect(page.locator('.app-topbar')).toBeVisible()

    await page.setViewportSize({ width: 390, height: 844 })
    await expect(page.locator('.quick-access-grid')).toBeVisible()

    // 5. 退出登录
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.locator('.user-trigger').click()
    await page.locator('.el-dropdown-menu .danger-item').click()
    await page.locator('.el-message-box__btns .el-button--primary').click()
    await expect(page).toHaveURL(/.*#\/auth\/login/)
  })
})
