import { test, expect } from '@playwright/test'

test.describe('基础端到端冒烟验证 (smoke.spec.ts)', () => {
  test('应用页面正常承载且标题正确', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveTitle(/宏发路桥/)
    const appElement = page.locator('#app')
    await expect(appElement).toBeVisible()
  })
})
