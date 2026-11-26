/**
 * Phase 3（T-0088）多角色真写库闭环、跨账号流程五态与安全实证共享助手
 * 依据：docs/tasks/T-0088.md §2（DoD 2~6）、MF-2、SEC-001 ~ SEC-008
 * 严守硬门禁：单文件有效行 <= 400、零暴力强转/any、零凭据/PII 明文输出。
 */

import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test'
import { gotoStage3Route, type PageProbe } from '../helpers/pageProbe'
import { readWfInstId } from '../helpers/flowClosure'
import {
  cancelFlowViaApiFallback,
  readUploadedFile,
  type UploadedFileRef
} from './p3-cleanup-helpers'

/** 首选跨账号五态闭环与富文本上传靶标（企业文化，13307 实查唯一活跃，明确避开 ReimburseApply） */
export const CULTURE_WF_ID = '400510404100096'
export const CULTURE_PATH = '/flow/culture'
export const CULTURE_TITLE = '企业文化'
export const CULTURE_LAUNCH_PATH = `/flow/culture?bigCate=6&wfId=${CULTURE_WF_ID}&tacheCode=wfApply`

/** D25.3 审批辅号员工名（在 SelDealManDialog 中可直接检索选中） */
export const APPROVER_STAFF_NAME = '[E2E-AUTO]审批辅号'

/** URL 查询串凭据禁止模式（SEC-001 ~ SEC-008） */
export const TOKEN_QUERY_PATTERN = /[?&]token=/i

/** 标准 1x1 RGBA 合法 PNG（前 8 字节严格命中 89 50 4E 47 0D 0A 1A 0A） */
const VALID_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

/** 生成合法 PNG 魔数测试图 Buffer 并自校验魔数头 */
export function createValidPngBuffer(): Buffer {
  const buf = Buffer.from(VALID_PNG_BASE64, 'base64')
  for (let i = 0; i < PNG_MAGIC.length; i += 1) {
    if (buf[i] !== PNG_MAGIC[i]) {
      throw new Error(`PNG 测试图魔数头第 ${i} 字节不匹配`)
    }
  }
  return buf
}

/** 生成短运行标签（6 位，保证日程标题等 maxlength=30 场景不截断） */
export function shortRunTag(): string {
  return Date.now().toString(36).slice(-6)
}

/** 今日日期 yyyy-MM-dd（本机时区，对齐 PersonalScheduleView getTodayYmd） */
export function todayYmd(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** 断言响应字节头命中 XLSX（50 4B 03 04）或 XLS（D0 CF 11 E0）二进制魔数 */
export function assertExcelMagicBytes(buf: Buffer, label: string): 'xlsx' | 'xls' {
  expect(buf.length, `${label} 导出响应体长度应 >= 4 字节`).toBeGreaterThanOrEqual(4)
  const b0 = buf[0]
  const b1 = buf[1]
  const b2 = buf[2]
  const b3 = buf[3]
  const isXlsx = b0 === 0x50 && b1 === 0x4b && b2 === 0x03 && b3 === 0x04
  const isXls = b0 === 0xd0 && b1 === 0xcf && b2 === 0x11 && b3 === 0xe0
  const hexHead = [b0, b1, b2, b3]
    .map((v) => v.toString(16).padStart(2, '0').toUpperCase())
    .join(' ')
  expect(isXlsx || isXls, `${label} 前 4 字节应命中 XLSX/XLS 魔数，实得 ${hexHead}`).toBe(true)
  return isXlsx ? 'xlsx' : 'xls'
}

/** 确认 Element Plus 二次确认弹窗 */
export async function confirmMessageBox(page: Page): Promise<void> {
  const box = page.locator('.el-message-box:visible').last()
  await expect(box, '二次确认弹窗应可见').toBeVisible()
  await box.locator('.el-message-box__btns .el-button--primary').first().click()
  await expect(box, '二次确认弹窗点击确定后应关闭').toBeHidden()
}

/** 确保当前页面在应用外壳内且具备同源历史栈（防 router.back() 退至 about:blank） */
export async function ensureInFlowShell(page: Page, path = '/flow/new'): Promise<void> {
  const outcome = await gotoStage3Route(page, path)
  expect(outcome, `${path} 外壳预热路由应正常挂载`).toBe('mounted')
}

/** 在流程中心（待办/我的请求）按标题关键字查询，返回匹配行链接（含重试等待落库） */
async function queryFlowCenterRow(
  page: Page,
  probe: PageProbe,
  listType: 'waitdeal' | 'index',
  titleKeyword: string
): Promise<Locator> {
  const isWait = listType === 'waitdeal'
  const route = isWait ? '/flow/waitdeal?type=3' : '/flow/index?type=1'
  const title = isWait ? '待办事项' : '我的请求'
  const apiSuffix = isWait ? '/process/inst/pageWaitDealTask' : '/process/inst/pageReqProc'

  const outcome = await gotoStage3Route(page, route, { title })
  expect(outcome, `${route} 应正常挂载`).toBe('mounted')

  if (!isWait) {
    const toggleBtn = page.getByRole('button', { name: '高级筛选', exact: true })
    if ((await toggleBtn.count()) > 0 && (await toggleBtn.isVisible())) {
      await toggleBtn.click()
    }
  }

  const input = isWait
    ? page.getByPlaceholder('输入流程名称或标题关键字查询')
    : page.getByPlaceholder('请输入流程标题关键字')
  const searchBtn = isWait
    ? page.locator('.top-search-btn').first()
    : page.locator('.advanced-actions-row').getByRole('button', { name: '查询' }).first()

  await expect(input, `${route} 关键字输入框应可见`).toBeVisible()
  await input.fill(titleKeyword)
  const searchPending = probe.waitForApi('GET', apiSuffix)
  await searchBtn.click()
  await probe.expectApiOk(await searchPending, `${route} 按标题检索`)

  return page.locator('.flow-table .flow-title-link', { hasText: titleKeyword }).first()
}

/** 在待办或我的请求检索目标流程并点击进入详情页（等待 .flow-shell 挂载与详情回填） */
export async function openFlowFromCenter(
  page: Page,
  probe: PageProbe,
  listType: 'waitdeal' | 'index',
  titleKeyword: string
): Promise<void> {
  let rowLink: Locator | null = null
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const candidate = await queryFlowCenterRow(page, probe, listType, titleKeyword)
    if ((await candidate.count()) > 0 && (await candidate.isVisible())) {
      rowLink = candidate
      break
    }
    await page.waitForTimeout(800)
  }
  expect(rowLink, `${listType} 列表应检索到标题含「${titleKeyword}」的流程`).not.toBeNull()
  const detailPending = probe.waitForApi('GET', '/busi/info/info')
  await rowLink!.click()
  await expect(page.locator('.flow-shell'), '点击流程行后应挂载 FlowShell').toBeVisible({
    timeout: 20000
  })
  await probe.expectApiOk(await detailPending, '流程详情 GET /busi/info/info')
  await page.waitForTimeout(400)
}

/** 断言指定标题的流程已不在当前角色的待办列表中 */
export async function expectAbsentInWaitdeal(
  page: Page,
  probe: PageProbe,
  titleKeyword: string
): Promise<void> {
  const link = await queryFlowCenterRow(page, probe, 'waitdeal', titleKeyword)
  await expect(link, `待办列表不应再包含「${titleKeyword}」`).toHaveCount(0)
}

/** 在 SelDealManDialog 中检索并选中目标处理人后点击确认 */
export async function selectApproverInDialog(
  page: Page,
  probe: PageProbe,
  staffName: string
): Promise<void> {
  const dialog = page.locator('.el-dialog:visible').filter({ hasText: '选择人员' }).last()
  await expect(dialog, '选人弹窗（SelDealManDialog）应可见').toBeVisible({ timeout: 10000 })
  const nameInput = dialog.getByPlaceholder('请输入姓名')
  await expect(nameInput, '选人弹窗姓名输入框应可见').toBeVisible()
  await nameInput.fill(staffName)
  const searchPending = probe.waitForApi('GET', '/staff/base/page')
  await dialog.getByRole('button', { name: '查询', exact: true }).click()
  await probe.expectApiOk(await searchPending, '选人弹窗检索员工')

  const radioItem = dialog.locator('.staff-radio-item', { hasText: staffName }).first()
  await expect(radioItem, `选人弹窗应命中处理人「${staffName}」`).toBeVisible()
  await radioItem.click()
  await dialog.getByRole('button', { name: '确认', exact: true }).click()
  await expect(dialog, '选人弹窗确认后应关闭').toBeHidden()
}

export interface SubmitCaptureResult {
  wfInstId: string
  requestBody: string
}

/**
 * 提交信息发布流程（如 /flow/culture）：
 * 无竞态抓包 POST /busi/info/submit 请求体与响应体（规避提交后立即 router.back() 销毁文档），
 * 并按 checkManTask 结果决定是否走 SelDealManDialog 选择指定审批人。
 */
export async function submitPublishFormWithApprover(
  page: Page,
  probe: PageProbe,
  approverName: string
): Promise<SubmitCaptureResult> {
  let capturedBody: { code?: number; data?: unknown } | null = null
  let capturedRequest = ''
  const routePattern = /\/busi\/info\/submit(\?|$)/

  await page.route(routePattern, async (route) => {
    capturedRequest = route.request().postData() ?? ''
    const response = await route.fetch()
    capturedBody = (await response.json().catch(() => null)) as {
      code?: number
      data?: unknown
    } | null
    await route.fulfill({ response })
  })

  try {
    const checkManPending = probe.waitForApi('GET', '/process/inst/checkManTask')
    const submitPending = probe.waitForApi('POST', '/busi/info/submit')
    await page.locator('.btn-submit').first().click()

    const checkManRes = await checkManPending
    const checkManJson = (await checkManRes.json()) as { code?: number; data?: unknown }
    expect(checkManJson.code, 'checkManTask 后端 code').toBe(0)
    const needMan = checkManJson.data === true || checkManJson.data === 'true'
    if (needMan) {
      await selectApproverInDialog(page, probe, approverName)
    }

    const submitRes = await submitPending
    expect(submitRes.status(), 'POST /busi/info/submit HTTP 状态').toBe(200)
    const parsed = capturedBody as { code?: number; data?: unknown } | null
    expect(parsed, 'POST /busi/info/submit 响应体应可解析').not.toBeNull()
    expect(parsed?.code, 'POST /busi/info/submit 后端 code').toBe(0)

    const wfInstId = readWfInstId(parsed?.data)
    return { wfInstId, requestBody: capturedRequest }
  } finally {
    await page.unroute(routePattern).catch(() => undefined)
  }
}

/** 在 wangEditor 5 富文本工具栏触发真实本地 PNG 上传（校验 POST /oa/upload 成功并返还 fileId/相对路径登记） */
export async function uploadPngInWangEditor(
  page: Page,
  probe: PageProbe,
  filename: string
): Promise<UploadedFileRef> {
  const editor = page.locator('.w-e-text-container [contenteditable="true"]').first()
  await expect(editor, 'wangEditor 可编辑区应可见').toBeVisible()
  await editor.click()
  await editor.pressSequentially('[E2E-AUTO] ')

  const uploadMenuBtn = page.locator('.w-e-bar button[data-menu-key="uploadImage"]').first()
  const groupImgBtn = page
    .locator('.w-e-bar button[data-menu-key="group-image"], .w-e-bar button[title="图片"]')
    .first()

  if ((await uploadMenuBtn.count()) > 0 && (await uploadMenuBtn.isVisible())) {
    await expect(uploadMenuBtn, 'wangEditor 上传图片按钮应解除禁用').not.toHaveClass(/disabled/)
  }
  const uploadPending = probe.waitForApi('POST', '/upload')
  const fileChooserPromise = page.waitForEvent('filechooser', { timeout: 15000 })

  if ((await uploadMenuBtn.count()) > 0 && (await uploadMenuBtn.isVisible())) {
    await uploadMenuBtn.click()
  } else {
    await expect(groupImgBtn, 'wangEditor 图片菜单入口应可见').toBeVisible()
    await groupImgBtn.click()
    const subUpload = page.locator('.w-e-drop-panel button[data-menu-key="uploadImage"]').first()
    await expect(subUpload, 'wangEditor 上传图片子项应可见').toBeVisible()
    await subUpload.click()
  }

  const chooser = await fileChooserPromise
  await chooser.setFiles({
    name: filename,
    mimeType: 'image/png',
    buffer: createValidPngBuffer()
  })

  const uploadRes = await uploadPending
  const uploaded = readUploadedFile(
    await probe.expectApiOk(uploadRes, `富文本图片上传 ${filename}`)
  )
  expect(uploaded.fileId.length, '上传响应 data[0] 应返回 fileId 以便清场登记').toBeGreaterThan(0)
  await expect(
    page.locator('.w-e-text-container img').first(),
    '富文本编辑区应渲染刚上传的 PNG 图片'
  ).toBeVisible({ timeout: 15000 })
  return uploaded
}

/** 硬断言指定容器内全部 <img> 零 ?token=/&token= 且 naturalWidth > 0（非裂图） */
export async function assertCleanLoadedImages(
  page: Page,
  containerSelector: string,
  label: string
): Promise<{ count: number; srcKinds: string[] }> {
  const imgs = page.locator(`${containerSelector} img`)
  await expect(imgs.first(), `${label} 应至少包含 1 张图片`).toBeVisible({ timeout: 15000 })

  await expect
    .poll(
      async () => {
        return imgs.evaluateAll((nodes) =>
          nodes.every((node) => {
            const img = node as HTMLImageElement
            const src = img.getAttribute('src') ?? ''
            return src.length > 0 && img.complete && img.naturalWidth > 0
          })
        )
      },
      { timeout: 15000, message: `${label} 所有 <img> 应完成加载且 naturalWidth > 0` }
    )
    .toBe(true)

  const inspected = await imgs.evaluateAll((nodes) =>
    nodes.map((node) => {
      const img = node as HTMLImageElement
      return {
        src: img.getAttribute('src') ?? '',
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight
      }
    })
  )

  const srcKinds: string[] = []
  for (const item of inspected) {
    expect(TOKEN_QUERY_PATTERN.test(item.src), `${label} <img src> 严禁含 ?token=/&token=`).toBe(
      false
    )
    expect(item.naturalWidth, `${label} 图片 naturalWidth 应 > 0`).toBeGreaterThan(0)
    expect(item.naturalHeight, `${label} 图片 naturalHeight 应 > 0`).toBeGreaterThan(0)
    if (item.src.startsWith('blob:')) {
      srcKinds.push('blob:')
    } else if (item.src.includes('/dlfile/')) {
      srcKinds.push('/dlfile/')
    } else {
      srcKinds.push('other')
    }
  }
  return { count: inspected.length, srcKinds }
}

/**
 * 实网验证 <OaSensitiveText> 全生命周期（严禁向日志/断言输出任何真实敏感明文）：
 * 1. 屏幕默认掩码态（含 * 且 toggle aria-pressed=false）；
 * 2. 点击 .oa-sensitive-toggle 切明文（显露态 != 掩码态），再点击复位掩码且 DOM 不含明文副本；
 * 3. emulateMedia('print') + beforeprint：立即切完整明文且显隐按钮隐藏（display: none）；
 * 4. afterprint + emulateMedia('screen')：立即恢复掩码态且显隐按钮恢复可见。
 */
export async function verifySensitiveTextLifecycle(
  page: Page,
  widget: Locator,
  label: string
): Promise<void> {
  const valueEl = widget.locator('.oa-sensitive-value').first()
  const toggleBtn = widget.locator('.oa-sensitive-toggle').first()

  await expect(widget, `${label} <OaSensitiveText> 应可见`).toBeVisible()
  await expect(toggleBtn, `${label} 显隐切换按钮应可见`).toBeVisible()
  await expect(toggleBtn, `${label} 默认态 aria-pressed 应为 false`).toHaveAttribute(
    'aria-pressed',
    'false'
  )

  const maskedText = ((await valueEl.textContent()) ?? '').trim()
  expect(maskedText.includes('*'), `${label} 屏幕默认态应包含掩码星号 *`).toBe(true)

  await toggleBtn.click()
  await expect(toggleBtn, `${label} 点击显露后 aria-pressed 应为 true`).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  const revealedText = ((await valueEl.textContent()) ?? '').trim()
  expect(revealedText.length, `${label} 显露态文本应非空`).toBeGreaterThan(0)
  expect(revealedText !== maskedText, `${label} 显露态文本应区别于掩码态`).toBe(true)

  // 复位为默认掩码态并硬断言屏幕态 DOM 绝不常驻明文副本
  await toggleBtn.click()
  await expect(toggleBtn, `${label} 再次点击后应复位 aria-pressed=false`).toHaveAttribute(
    'aria-pressed',
    'false'
  )
  const restoredText = ((await valueEl.textContent()) ?? '').trim()
  expect(restoredText === maskedText, `${label} 复位后应严格恢复原掩码文本`).toBe(true)
  const screenDomText = ((await widget.textContent()) ?? '').trim()
  expect(screenDomText.includes(revealedText), `${label} 屏幕掩码态 DOM 严禁残留明文副本`).toBe(
    false
  )

  // 打印态：emulateMedia(print) 激活 @media print 隐藏按钮 + beforeprint 切完整明文
  try {
    await page.emulateMedia({ media: 'print' })
    await page.evaluate(() => {
      window.dispatchEvent(new Event('beforeprint'))
    })
    await expect
      .poll(async () => ((await valueEl.textContent()) ?? '').trim() === revealedText, {
        timeout: 5000,
        message: `${label} 打印态应切换为完整明文`
      })
      .toBe(true)
    const toggleDisplay = await toggleBtn.evaluate((el) => window.getComputedStyle(el).display)
    expect(toggleDisplay, `${label} 打印态显隐按钮应通过 @media print 隐藏`).toBe('none')
  } finally {
    await page.evaluate(() => {
      window.dispatchEvent(new Event('afterprint'))
    })
    await page.emulateMedia({ media: 'screen' })
  }

  await expect
    .poll(async () => ((await valueEl.textContent()) ?? '').trim() === maskedText, {
      timeout: 5000,
      message: `${label} 打印结束后应立即恢复掩码态`
    })
    .toBe(true)
  await expect(toggleBtn, `${label} 打印结束后显隐按钮应恢复可见`).toBeVisible()
}

/** 审批人执行 backDirect 退回至填写申请单节点（封装 BackDirectDialog 交互） */
export async function executeBackDirectToApply(
  page: Page,
  probe: PageProbe,
  backReason: string
): Promise<void> {
  const refundablePending = probe.waitForApi('GET', '/process/inst/getRefundableAct')
  await page.locator('.action-btn-back').first().click()
  const backDialog = page.locator('.el-dialog:visible').filter({ hasText: '回退流程' }).last()
  await expect(backDialog, '回退流程弹窗应可见').toBeVisible()
  await probe.expectApiOk(await refundablePending, '获取可退回节点')

  await backDialog.locator('.el-select').first().click()
  const backDropdown = page.locator('.el-select-dropdown:visible').last()
  const applyOpt = backDropdown.getByRole('option', { name: /填写申请/ }).first()
  if ((await applyOpt.count()) > 0) {
    await applyOpt.click()
  } else {
    await backDropdown.getByRole('option').first().click()
  }
  await backDialog.locator('#back-note').fill(backReason)
  const backPending = probe.waitForApi('POST', '/process/inst/backDirect')
  await backDialog.getByRole('button', { name: '确定', exact: true }).click()
  await probe.expectApiOk(await backPending, '审批人退回 POST /process/inst/backDirect')
  await expect(backDialog, '回退流程弹窗确认后应关闭').toBeHidden()
}

export interface FlowApproveCleanupOutcome {
  outcome: 'cleaned' | 'archived' | 'failed'
  detail: string
}

/** 审批通过后由发起人检查终态：已归档验证只读态并登记（archived），在途则撤销清理（cleaned / failed） */
export async function verifyOrCleanupFlowAfterApprove(
  page: Page,
  probe: PageProbe,
  request: APIRequestContext,
  token: string,
  wfInstId: string
): Promise<FlowApproveCleanupOutcome> {
  const badge = ((await page.locator('.flow-shell .status-badge').textContent()) ?? '').trim()
  if (badge === '已归档') {
    await expect(page.locator('.btn-submit')).toHaveCount(0)
    await expect(page.locator('.btn-finish-proc')).toHaveCount(0)
    console.warn(`[E2E-ARCHIVED] 单节点办结归档待 T-0091 清场 wfInstId=${wfInstId}`)
    return { outcome: 'archived', detail: '流程已归档，只读态验真通过，交 T-0091 清场' }
  }
  const cancelBtn = page.locator('.action-btn-cancel').first()
  if ((await cancelBtn.count()) > 0 && (await cancelBtn.isVisible())) {
    const cancelPending = probe.waitForApi('POST', '/process/inst/cancelProcess')
    await cancelBtn.click()
    await confirmMessageBox(page)
    await probe.expectApiOk(await cancelPending, '发起人撤销清理在途流程')
    console.log(`[E2E-CLEANED] 五态闭环在途流程 wfInstId=${wfInstId} 已 UI 撤销清理`)
    return { outcome: 'cleaned', detail: 'UI 撤销 cancelProcess 成功' }
  }
  const api = await cancelFlowViaApiFallback(request, token, wfInstId)
  console.log(`[E2E-CLEANED] 五态闭环流程 wfInstId=${wfInstId} API 清理=${api.ok}(${api.detail})`)
  return { outcome: api.ok ? 'cleaned' : 'failed', detail: `API 撤销 ${api.detail}` }
}
