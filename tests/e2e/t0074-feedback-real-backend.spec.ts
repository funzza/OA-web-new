/**
 * T-0074 PC 端双模式反馈（顶栏 AppTopbar 优化建议 + 流程页 FlowShell 问题报错）14930 真后端 E2E
 * - 遵循 authSession.ts：未配置 E2E_LOGIN_CODE / E2E_LOGIN_PWD 时自动 skip（D19），严禁打印任何凭据。
 * - 写库测试数据统一带 [E2E-AUTO] 前缀。
 */
import { test, expect } from '@playwright/test'
import { ensureStage3Session, hasRealCredentials, STAGE3_SKIP_REASON } from './helpers/authSession'

const HEX32_REGEX = /[a-f0-9]{32,}/i

test.describe('T-0074 14930 真后端：双模式反馈（优化建议 + 问题报错）联调验证', () => {
  test.beforeEach(async ({ page, request }) => {
    test.skip(!hasRealCredentials(), STAGE3_SKIP_REASON)
    await ensureStage3Session(page, request)
  })

  test('顶栏优化建议 + 流程页问题报错真实提交 POST /oa/msg/feedBack 并核验载荷与脱敏', async ({
    page
  }) => {
    const loginPwd = (process.env.E2E_LOGIN_PWD ?? '').trim()

    // 1. 首页顶栏 AppTopbar 入口提交「优化建议」
    await page.goto('/#/index/mfindex')
    await expect(page.locator('.app-layout')).toBeVisible()

    const currentToken = await page.evaluate(() => {
      const raw = window.localStorage.getItem('_SW_PRODUCTION_token')
      if (!raw) return ''
      try {
        return String(JSON.parse(raw).value ?? '')
      } catch {
        return ''
      }
    })

    const activeFeedbackDialog = page
      .locator('.el-dialog:visible')
      .filter({ has: page.locator('.feedback-body') })

    await page.locator('button[aria-label="问题报错 / 优化建议"]').click()
    await expect(activeFeedbackDialog).toBeVisible()
    await activeFeedbackDialog.locator('button[data-mode="suggestion"]').click()
    await activeFeedbackDialog
      .locator('#feedback-content-input')
      .fill('[E2E-AUTO] 顶栏优化建议真机联调测试：希望首页快捷入口更紧凑')

    const suggestionReqPromise = page.waitForRequest(
      (req) => req.url().includes('/oa/msg/feedBack') && req.method() === 'POST'
    )
    const suggestionResPromise = page.waitForResponse(
      (res) => res.url().includes('/oa/msg/feedBack') && res.request().method() === 'POST'
    )

    await activeFeedbackDialog.locator('.el-dialog__footer button.el-button--primary').click()

    const suggestionReq = await suggestionReqPromise
    const suggestionRes = await suggestionResPromise
    const suggestionBody = suggestionReq.postDataJSON() as { msgDetail?: string }
    const suggestionMsg = String(suggestionBody?.msgDetail ?? '')

    expect(suggestionMsg.length).toBeGreaterThan(0)
    expect(suggestionMsg.length).toBeLessThanOrEqual(1800)
    expect(suggestionMsg.startsWith('[PC网页版][优化建议]')).toBe(true)
    expect(suggestionMsg).not.toContain('--- 现场诊断上下文 ---')
    expect(suggestionMsg).not.toContain('近期脱敏报错')
    if (loginPwd) expect(suggestionMsg).not.toContain(loginPwd)
    if (currentToken) expect(suggestionMsg).not.toContain(currentToken)
    expect(HEX32_REGEX.test(suggestionMsg)).toBe(false)

    expect(suggestionRes.status()).toBe(200)
    const suggestionResJson = (await suggestionRes.json()) as { code?: number; data?: unknown }
    expect(suggestionResJson.code).toBe(0)
    expect(String(suggestionResJson.data ?? '').length).toBeGreaterThan(0)

    await expect(activeFeedbackDialog).toHaveCount(0)

    // 2. 流程页经顶栏 AppTopbar 入口提交「问题报错」（T-0104 已撤除桌面流程页头重复按钮，由 FlowShell 自动注入流程上下文）
    await page.goto('/#/flow/holiday')
    await expect(page.locator('.flow-shell')).toBeVisible()
    const flowFeedbackBtn = page.locator('button[aria-label="问题报错 / 优化建议"]')
    await expect(flowFeedbackBtn).toBeVisible()
    await flowFeedbackBtn.click()
    await expect(activeFeedbackDialog).toBeVisible()

    // 勾选第一枚快捷标签 + 填补充描述
    await activeFeedbackDialog.locator('.quick-tag').first().click()
    await activeFeedbackDialog
      .locator('#feedback-content-input')
      .fill('[E2E-AUTO] 流程页问题报错真机联调测试：核验流程上下文与脱敏')

    const bugReqPromise = page.waitForRequest(
      (req) => req.url().includes('/oa/msg/feedBack') && req.method() === 'POST'
    )
    const bugResPromise = page.waitForResponse(
      (res) => res.url().includes('/oa/msg/feedBack') && res.request().method() === 'POST'
    )

    await activeFeedbackDialog.locator('.el-dialog__footer button.el-button--primary').click()

    const bugReq = await bugReqPromise
    const bugRes = await bugResPromise
    const bugBody = bugReq.postDataJSON() as { msgDetail?: string }
    const bugMsg = String(bugBody?.msgDetail ?? '')

    expect(bugMsg.length).toBeGreaterThan(0)
    expect(bugMsg.length).toBeLessThanOrEqual(1800)
    expect(bugMsg.startsWith('[PC网页版][问题报错]')).toBe(true)
    expect(bugMsg).toContain('--- 现场诊断上下文 ---')
    expect(bugMsg).toContain('流程上下文:')
    expect(bugMsg).toContain('/flow/holiday')
    if (loginPwd) expect(bugMsg).not.toContain(loginPwd)
    if (currentToken) expect(bugMsg).not.toContain(currentToken)
    expect(HEX32_REGEX.test(bugMsg)).toBe(false)

    expect(bugRes.status()).toBe(200)
    const bugResJson = (await bugRes.json()) as { code?: number; data?: unknown }
    expect(bugResJson.code).toBe(0)
    expect(String(bugResJson.data ?? '').length).toBeGreaterThan(0)
  })
})
