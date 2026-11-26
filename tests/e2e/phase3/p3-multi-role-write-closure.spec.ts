/**
 * Phase 3（T-0088）多角色物理隔离真写库闭环、跨账号流程五态流转、
 * P0 富文本零 ?token= 落库、导出二进制魔数与绩效 V2 实网验真
 *
 * 依据：docs/tasks/T-0088.md §2（DoD 2~6）、MF-2、MF-3、D19、D25.3
 * 严守硬门禁：单文件有效行 <= 400、零暴力强转/any、零明文凭据/PII 输出。
 */

import { test, expect } from '@playwright/test'
import {
  hasRealCredentials,
  ensureStage3Session,
  isSessionAlive,
  STAGE3_SKIP_REASON
} from '../helpers/authSession'
import {
  assertSafeAuxiliaryLogout,
  createIsolatedRoleContext,
  ensureRoleSession,
  hasMultiRoleCredentials
} from '../helpers/multiRoleAuth'
import { attachPageProbe, gotoStage3Route } from '../helpers/pageProbe'
import * as cleanH from './p3-cleanup-helpers'
import {
  runExpenseCategoryCrudClosure,
  runInfoModCrudClosure,
  runScheduleCrudClosure
} from './p3-crud-helpers'
import {
  APPROVER_STAFF_NAME,
  assertCleanLoadedImages,
  assertExcelMagicBytes,
  confirmMessageBox,
  CULTURE_LAUNCH_PATH,
  CULTURE_TITLE,
  ensureInFlowShell,
  executeBackDirectToApply,
  expectAbsentInWaitdeal,
  openFlowFromCenter,
  shortRunTag,
  submitPublishFormWithApprover,
  TOKEN_QUERY_PATTERN,
  uploadPngInWangEditor,
  verifyOrCleanupFlowAfterApprove,
  verifySensitiveTextLifecycle
} from './p3-write-helpers'

test.describe('Phase 3（T-0088）多角色隔离真写库闭环与安全实证', () => {
  test.beforeEach(async ({ page, request }) => {
    test.skip(!hasRealCredentials() || process.env.E2E_FORCE_OFFLINE === '1', STAGE3_SKIP_REASON)
    await ensureStage3Session(page, request)
  })

  /* ==================== 场景 1：3 个不同业务域代表性台账真实 CRUD 闭环 ==================== */

  test('1-域1（个人中心）：/personal/index 个人日程 CRUD 闭环与弹窗连续重开零残留', async ({
    page,
    request
  }) => {
    const probe = attachPageProbe(page)
    await runScheduleCrudClosure(page, request, probe)
    await probe.expectClean()
  })

  test('1-域2（财务管理）：/financialManagement/ExpenseCategories 费用科目 CRUD 闭环与重开零残留', async ({
    page,
    request
  }) => {
    const probe = attachPageProbe(page)
    await runExpenseCategoryCrudClosure(page, request, probe)
    await probe.expectClean()
  })

  test('1-域3（信息管理）：/info/mod 信息模板 CRUD 闭环、预览读回与重开零残留', async ({
    page,
    request
  }) => {
    const probe = attachPageProbe(page)
    await runInfoModCrudClosure(page, request, probe)
    await probe.expectClean()
  })

  /* ==================== 场景 2：MF-2 跨账号流程五态全生命周期闭环 + OaSensitiveText ==================== */

  test('2A-MF-2 跨账号流程五态全生命周期闭环（提交→撤回→重提→退回→再提→通过→清理）', async ({
    browser,
    request
  }) => {
    test.skip(!hasMultiRoleCredentials(), '缺少多角色测试凭据，跳过跨账号五态闭环')
    test.setTimeout(180000)

    const tag = shortRunTag()
    const flowTitle = `[E2E-AUTO] 跨账号五态-${tag}`
    const remarkFirst = `[E2E-AUTO] 首次提交备注-${tag}`
    const remarkResubmit = `[E2E-AUTO] 撤回重提备注-${tag}`
    const remarkAfterBack = `[E2E-AUTO] 退回再提备注-${tag}`
    const backReason = `[E2E-AUTO] 审批退回意见-${tag}`
    const approveNote = `[E2E-AUTO] 审批通过意见-${tag}`

    const ctxA = await createIsolatedRoleContext(browser, request, 'main')
    const ctxB = await createIsolatedRoleContext(browser, request, 'approver')
    const probeA = attachPageProbe(ctxA.page)
    const probeB = attachPageProbe(ctxB.page)
    let wfInstId = ''
    let settled = false
    const tokenA = ctxA.session.token
    const guard = new cleanH.CleanupGuard()

    try {
      // 【态 1】发起人（Context A）提交给审批辅号
      await ensureInFlowShell(ctxA.page)
      const outcome = await gotoStage3Route(ctxA.page, CULTURE_LAUNCH_PATH, {
        title: CULTURE_TITLE
      })
      expect(outcome, '发起人打开企业文化新建页').toBe('mounted')
      await expect(ctxA.page.locator('.flow-shell .status-badge')).toHaveText('填写中')
      await ctxA.page.locator('#field-infoTitle').fill(flowTitle)
      await ctxA.page.locator('#field-remark').fill(remarkFirst)
      const editor = ctxA.page.locator('.w-e-text-container [contenteditable="true"]').first()
      await editor.click()
      await editor.pressSequentially(`[E2E-AUTO] 五态正文-${tag}`)

      const submitted = await submitPublishFormWithApprover(ctxA.page, probeA, APPROVER_STAFF_NAME)
      wfInstId = submitted.wfInstId
      console.log(`[E2E-FLOW] 态1提交成功 wfInstId=${wfInstId}`)

      await openFlowFromCenter(ctxB.page, probeB, 'waitdeal', flowTitle)
      await expect(ctxB.page.locator('.flow-shell .status-badge')).toHaveText('待办理')

      // 【态 2】发起人撤回 toWfApply → 回到 wfApply 可编辑态验真
      await openFlowFromCenter(ctxA.page, probeA, 'index', flowTitle)
      const recallBtn = ctxA.page.locator('.action-btn-recall').first()
      await expect(recallBtn, '发起人打开流转中申请应可见撤回按钮').toBeVisible()
      const recallPending = probeA.waitForApi('GET', '/process/inst/toWfApply')
      await recallBtn.click()
      await confirmMessageBox(ctxA.page)
      await probeA.expectApiOk(await recallPending, '发起人撤回 GET /process/inst/toWfApply')

      await openFlowFromCenter(ctxA.page, probeA, 'waitdeal', flowTitle)
      expect(ctxA.page.url(), '撤回后 URL 应处于 tacheCode=wfApply').toContain('tacheCode=wfApply')
      await expect(ctxA.page.locator('.flow-shell .status-badge')).toHaveText('填写中')
      await expect(ctxA.page.locator('#field-infoTitle')).toHaveValue(flowTitle)
      await expect(ctxA.page.locator('#field-remark')).toHaveValue(remarkFirst)
      await expectAbsentInWaitdeal(ctxB.page, probeB, flowTitle)

      // 【态 3】发起人修改备注并重提 → 审批人待办可见最新字段
      await ctxA.page.locator('#field-remark').fill(remarkResubmit)
      await submitPublishFormWithApprover(ctxA.page, probeA, APPROVER_STAFF_NAME)

      await openFlowFromCenter(ctxB.page, probeB, 'waitdeal', flowTitle)
      await expect(ctxB.page.locator('.flow-shell .status-badge')).toHaveText('待办理')
      await expect(ctxB.page.locator('.flow-shell')).toContainText(remarkResubmit)

      // 【态 4】审批人退回 backDirect → 发起人待办可见退回意见且可编辑
      await executeBackDirectToApply(ctxB.page, probeB, backReason)

      await openFlowFromCenter(ctxA.page, probeA, 'waitdeal', flowTitle)
      await expect(ctxA.page.locator('.flow-shell .status-badge')).toHaveText('填写中')
      await ctxA.page.locator('.form-tabbar button[role="tab"]', { hasText: '流程日志' }).click()
      await expect(
        ctxA.page.locator('.flow-log-panel'),
        '流程日志应显示审批退回意见'
      ).toContainText(backReason)
      await ctxA.page.locator('.form-tabbar button[role="tab"]', { hasText: '流程表单' }).click()

      // 【态 5】发起人再提 → 审批人 finishTask 通过 → 在途撤销清理
      await ctxA.page.locator('#field-remark').fill(remarkAfterBack)
      await submitPublishFormWithApprover(ctxA.page, probeA, APPROVER_STAFF_NAME)

      await openFlowFromCenter(ctxB.page, probeB, 'waitdeal', flowTitle)
      await expect(ctxB.page.locator('.flow-shell')).toContainText(remarkAfterBack)
      await ctxB.page.locator('#flow-opinion-input').fill(approveNote)
      const finishPending = probeB.waitForApi('POST', '/process/inst/finishTask')
      await ctxB.page.locator('.btn-finish-proc').first().click()
      await probeB.expectApiOk(await finishPending, '审批人通过 POST /process/inst/finishTask')

      await openFlowFromCenter(ctxA.page, probeA, 'index', flowTitle)
      const cleanup = await verifyOrCleanupFlowAfterApprove(
        ctxA.page,
        probeA,
        request,
        ctxA.session.token,
        wfInstId
      )
      settled = true
      expect(cleanup.outcome, `五态闭环流程清理不得失败：${cleanup.detail}`).not.toBe('failed')
      await probeA.expectClean()
      await probeB.expectClean()
    } catch (err: unknown) {
      throw guard.mark(err)
    } finally {
      try {
        if (!settled && wfInstId) {
          await guard.cancelFlow(`2A 五态流程 wfInstId=${wfInstId}`, request, tokenA, wfInstId)
        }
      } finally {
        await ctxA.context.close()
        await ctxB.context.close()
      }
    }
  })

  test('2B-<OaSensitiveText> 实网验真（默认掩码无明文 → 显隐切换 → 打印明文隐藏按钮 → 恢复掩码）', async ({
    page
  }) => {
    const probe = attachPageProbe(page)
    let bankApiErrored = false

    const bankPending = probe.waitForApi('POST', '/bankAccount/pageAccounts')
    const bankOutcome = await gotoStage3Route(page, '/financialManagement/BankAccounts', {
      title: '银行账户信息管理'
    })
    expect(bankOutcome, '/financialManagement/BankAccounts 应正常挂载').toBe('mounted')
    const bankRes = await bankPending
    const bankBody = (await bankRes.json().catch(() => null)) as { code?: number } | null
    if (bankBody?.code !== 0) {
      bankApiErrored = true
    }

    const bankWidget = page.locator('.bank-accounts-view .oa-sensitive-text:not(.is-empty)').first()
    if (!bankApiErrored && (await bankWidget.count()) > 0) {
      await verifySensitiveTextLifecycle(page, bankWidget, '银行账户管理-银行账号')
      console.log('[E2E-SENSITIVE] /financialManagement/BankAccounts <OaSensitiveText> 验真通过')
      await probe.expectClean()
      return
    }

    const rosterPending = probe.waitForApi('POST', '/roster/pageRoster')
    const rosterOutcome = await gotoStage3Route(page, '/crm/rosterManage', { title: '花名册管理' })
    expect(rosterOutcome, '/crm/rosterManage 应正常挂载').toBe('mounted')
    await probe.expectApiOk(await rosterPending, '花名册分页查询')
    const rosterWidget = page.locator('.crm-roster-view .oa-sensitive-text:not(.is-empty)').first()
    await verifySensitiveTextLifecycle(page, rosterWidget, '花名册管理-敏感字段')
    console.log('[E2E-SENSITIVE] /crm/rosterManage <OaSensitiveText> 验真通过')
    await probe.expectClean(
      bankApiErrored ? { allowedNonZeroEndpoints: ['/bankAccount/pageAccounts'] } : undefined
    )
  })

  /* ==================== 场景 3：绩效 V2 关键链路实网验真 ==================== */

  test('3-绩效 V2 配置/考评/汇总核心链路实网验真（含审批辅号跨角色考评路由）', async ({
    page,
    browser,
    request
  }) => {
    await cleanH.runPerfV2LiveChainClosure(page, browser, request)
  })

  /* ==================== 场景 4：P0 富文本/上传零 ?token= 落库与跨账号零裂图铁证 ==================== */

  test('4-P0 富文本真实 PNG 上传零 ?token= 落库与跨账号零裂图铁证（SEC-001 ~ SEC-008）', async ({
    browser,
    request
  }) => {
    test.skip(!hasMultiRoleCredentials(), '缺少多角色测试凭据，跳过跨账号零裂图铁证')
    test.setTimeout(150000)

    const tag = shortRunTag()
    const flowTitle = `[E2E-AUTO] 富文本零token-${tag}`
    const ctxA = await createIsolatedRoleContext(browser, request, 'main')
    const ctxB = await createIsolatedRoleContext(browser, request, 'approver')
    const probeA = attachPageProbe(ctxA.page)
    const probeB = attachPageProbe(ctxB.page)
    let wfInstId = ''
    let infoId = ''
    let cleanupDone = false
    const tokenA = ctxA.session.token
    const guard = new cleanH.CleanupGuard()

    try {
      await ensureInFlowShell(ctxA.page)
      const outcome = await gotoStage3Route(ctxA.page, CULTURE_LAUNCH_PATH, {
        title: CULTURE_TITLE
      })
      expect(outcome, '发起人打开企业文化富文本页').toBe('mounted')
      await ctxA.page.locator('#field-infoTitle').fill(flowTitle)

      const upName = `[E2E-AUTO]zero-token-${tag}.png`
      const uploaded = await uploadPngInWangEditor(ctxA.page, probeA, upName)
      cleanH.logUploadedFile('p3-multi-role-write-closure', upName, uploaded)
      await assertCleanLoadedImages(ctxA.page, '.w-e-text-container', '编辑态富文本图片')

      const submitted = await submitPublishFormWithApprover(ctxA.page, probeA, APPROVER_STAFF_NAME)
      wfInstId = submitted.wfInstId
      expect(
        TOKEN_QUERY_PATTERN.test(submitted.requestBody),
        'POST 提交载荷严禁含 ?token=/&token='
      ).toBe(false)
      expect(submitted.requestBody.toLowerCase(), 'POST 提交载荷应包含上传的图片标签').toContain(
        '<img'
      )

      const infoResAPending = probeA.waitForApi('GET', '/busi/info/info')
      const detailOutcomeA = await gotoStage3Route(ctxA.page, `/info/detail?wfInstId=${wfInstId}`, {
        title: '信息详情'
      })
      expect(detailOutcomeA, '发起人打开信息详情页').toBe('mounted')
      const infoRawA = await (await infoResAPending).text()
      infoId = cleanH.readInfoIdFromDetail(infoRawA)
      expect(
        infoId.length,
        '详情接口响应应含 data.info.infoId 以便清场 removeInfo'
      ).toBeGreaterThan(0)
      expect(TOKEN_QUERY_PATTERN.test(infoRawA), '详情接口响应严禁含 ?token=/&token=').toBe(false)
      expect(infoRawA.toLowerCase(), '详情接口响应应回传 <img>').toContain('<img')
      const imgAuditA = await assertCleanLoadedImages(
        ctxA.page,
        '.info-detail-view .oa-rich-text-readonly',
        '发起人重开只读详情图片'
      )

      const infoResBPending = probeB.waitForApi('GET', '/busi/info/info')
      const detailOutcomeB = await gotoStage3Route(ctxB.page, `/info/detail?wfInstId=${wfInstId}`, {
        title: '信息详情'
      })
      expect(detailOutcomeB, '审批辅号跨账号打开信息详情页').toBe('mounted')
      const infoRawB = await (await infoResBPending).text()
      expect(TOKEN_QUERY_PATTERN.test(infoRawB), '跨账号详情响应严禁含 ?token=/&token=').toBe(false)
      const imgAuditB = await assertCleanLoadedImages(
        ctxB.page,
        '.info-detail-view .oa-rich-text-readonly',
        '审批辅号跨账号只读详情图片'
      )
      console.log(
        `[E2E-SEC-IMG] wfInstId=${wfInstId} 发起人=${imgAuditA.count}(${imgAuditA.srcKinds.join(',')}) 跨账号=${imgAuditB.count}(${imgAuditB.srcKinds.join(',')})`
      )
      await probeA.expectClean()
      await probeB.expectClean()

      // 先撤流程再 removeInfo（对照 B4 双 true），断言清理必须成功
      const cl = await cleanH.cleanupFlowAndInfo(request, tokenA, wfInstId, infoId)
      cleanupDone = true
      console.log(
        `[E2E-CLEANED] 富文本零token wfInstId=${wfInstId} infoId=${cl.infoId} cancelOk=${cl.cancelOk} removeInfoOk=${cl.removeInfoOk}`
      )
      expect(cl.cancelOk, '用例 4 流程须已 cancelProcess 撤销').toBe(true)
      expect(cl.removeInfoOk, '用例 4 信息记录须已 removeInfo 删除').toBe(true)
      expect(cl.errors, '用例 4 写库清理过程严禁报错').toEqual([])
    } catch (err: unknown) {
      throw guard.mark(err)
    } finally {
      try {
        if (!cleanupDone && wfInstId) {
          await guard.flowAndInfo(
            `用例4 流程 wfInstId=${wfInstId}`,
            request,
            tokenA,
            wfInstId,
            infoId
          )
        }
      } finally {
        await ctxA.context.close()
        await ctxB.context.close()
      }
    }
  })

  /* ==================== 场景 5：导出二进制魔数与无 URL 凭据下载验真 ==================== */

  test('5-导出二进制魔数与无 URL 凭据下载验真（downloadAndSaveBlob + headers.token）', async ({
    page
  }) => {
    const probe = attachPageProbe(page)
    const listPending = probe.waitForApi('GET', '/process/inst/pageReqProc')
    const outcome = await gotoStage3Route(page, '/flow/index?type=1', { title: '我的请求' })
    expect(outcome, '/flow/index?type=1 应正常挂载').toBe('mounted')
    await probe.expectApiOk(await listPending, '我的请求列表加载')

    const exportBtn = page.getByRole('button', { name: '导出', exact: true }).first()
    await expect(exportBtn, '我的请求页导出按钮应可见').toBeVisible()

    const exportPending = probe.waitForApi('GET', '/process/inst/exportProc')
    await exportBtn.click()
    const exportRes = await exportPending

    expect(TOKEN_QUERY_PATTERN.test(exportRes.url()), '导出请求 URL 严禁含 ?token=/&token=').toBe(
      false
    )
    const reqToken = exportRes.request().headers()['token'] ?? ''
    expect(reqToken.length, '导出请求应通过 headers.token 鉴权').toBeGreaterThan(0)
    expect(exportRes.status(), '导出接口 HTTP 状态').toBe(200)
    const contentType = (exportRes.headers()['content-type'] ?? '').toLowerCase()
    expect(contentType.includes('application/json'), '导出响应不得为 JSON 错误包').toBe(false)

    const buf = await exportRes.body()
    const kind = assertExcelMagicBytes(buf, '流程列表导出 /process/inst/exportProc')
    console.log(
      `[E2E-EXPORT] /process/inst/exportProc 命中 ${kind.toUpperCase()} 魔数，bytes=${buf.length}`
    )
    await probe.expectClean()
  })

  /* ==================== 场景 6：辅助账号低权隔离与安全主动登出守卫（末尾执行） ==================== */

  test('6-辅助账号 e2e_auto_staff 低权隔离与主动登出守卫（绝不破坏主账号共享会话）', async ({
    browser,
    request
  }) => {
    test.skip(!hasMultiRoleCredentials(), '缺少多角色测试凭据，跳过辅助账号安全登出验真')
    const mainSession = await ensureRoleSession(request, 'main')
    const ctxStaff = await createIsolatedRoleContext(browser, request, 'staff')
    const probeStaff = attachPageProbe(ctxStaff.page)

    try {
      const homeOutcome = await gotoStage3Route(ctxStaff.page, '/index/mfindex')
      expect(homeOutcome, 'e2e_auto_staff 应可正常进入门户首页').toBe('mounted')

      await expect(
        assertSafeAuxiliaryLogout(ctxStaff.page, 'main'),
        '主账号登出守卫必须抛错拦截'
      ).rejects.toThrow(/禁止对主账号/)

      await assertSafeAuxiliaryLogout(ctxStaff.page, 'staff')
      expect(
        await isSessionAlive(request, mainSession.token),
        '辅助账号退出后主账号共享会话必须依然存活'
      ).toBe(true)

      await probeStaff.expectClean({ allowCodes: [0, 2] })
    } finally {
      await ctxStaff.context.close()
    }
  })
})
