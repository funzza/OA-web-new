/**
 * T-0056 阶段 3 第四层流程表单真机写库闭环（layer4-flow-write-closure.spec.ts，part1）
 * 依据：docs/tasks/T-0056.md §2.2（Subagent D 分片）
 * 覆盖 10 张跨业务域代表性表单中的前 8 张（后 2 张见 layer4-flow-write-closure-part2.spec.ts）：
 * /flow/holiday、/flow/stateOutApply、/flow/financialInvitationApply、/flow/news、
 * /flow/unusual、/flow/usecarapply、/flow/bidproject、/flow/projectFundsApply。
 * 闭环链路（求真务实，严禁伪造）：读源码推导填写步骤 → 模拟真实填写（[E2E-AUTO] 前缀 + 必填合法值）
 *   → 点击「保存」（无保存按钮的表单走「提交申请」，见各用例注释）并等待真实 POST 保存响应、
 *      从响应取 wfInstId → 以 ?wfInstId=<返回ID> 重新打开流程详情页 → 硬断言 [E2E-AUTO]
 *      字段值真实从数据库读回 → 支持撤销则执行撤销清理并断言成功（不支持则注释登记残留 wfInstId）。
 * 共享助手已抽取至 tests/e2e/helpers/flowClosure.ts（单文件 ≤ 400 行自律规范）。
 */

import { test, expect } from '@playwright/test'
import { hasRealCredentials, ensureStage3Session, STAGE3_SKIP_REASON } from '../helpers/authSession'
import { attachPageProbe } from '../helpers/pageProbe'
import {
  nextDay,
  ymd,
  fieldById,
  openNewForm,
  reopenDetail,
  fillDateInCell,
  selectInCell,
  selectInCellIfAvailable,
  expectReadback,
  saveAndGetInstId,
  submitAndGetInstId,
  selectFirstProject,
  cleanupByCancel
} from '../helpers/flowClosure'

test.describe('阶段 3 第四层流程表单真机写库闭环 part1（8 张跨业务域代表性表单）', () => {
  test.beforeEach(async ({ page, request }) => {
    test.skip(!hasRealCredentials(), STAGE3_SKIP_REASON)
    await ensureStage3Session(page, request)
  })

  test('写库闭环：/flow/holiday 请假申请（T-0053 修复项）', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await openNewForm(page, '/flow/holiday', '休假流程申请'))) return

    const reason = '[E2E-AUTO] 请假事由巡检（阶段3真机写库闭环）'
    const leaveDay = ymd(nextDay())
    await fieldById(page, 'wfTitle').fill('[E2E-AUTO] 请假申请巡检')
    // holidayType 字典在隔离库为 0 条（真机实测）：无「事假」可选时如实记录数据前置受限并收尾
    if (!(await selectInCellIfAvailable(page, '请假类型', '事假'))) {
      console.warn('[E2E-DATA-LIMIT] /flow/holiday：隔离库 holidayType 字典无值，请假类型不可选')
      await probe.expectClean()
      return
    }
    await fillDateInCell(page, '请假开始时间', leaveDay)
    await selectInCell(page, '请假开始时间', '08:30时')
    await fillDateInCell(page, '请假结束时间', leaveDay)
    await selectInCell(page, '请假结束时间', '17:30时')
    await selectInCell(page, '岗位类别', '外派人员(单休/大小周)')
    await fieldById(page, 'tripReason').fill(reason)
    // 前端联动折算天数应为 1.00 天（否则保存会被 validateHolidayForm 拦截）
    await expect(
      page
        .locator('.field, .field-cell, .field-group')
        .filter({ hasText: '请假天数' })
        .locator('.readonly-value')
        .first()
    ).toHaveText('1.00 天')

    const instId = await saveAndGetInstId(page, probe, '/busi/holiday/save')
    await reopenDetail(page, '/flow/holiday', '休假流程申请', instId)
    await expectReadback(page, 'tripReason', reason)
    await expectReadback(page, 'wfTitle', '[E2E-AUTO] 请假申请巡检')
    await cleanupByCancel(page, probe, instId)
    await probe.expectClean()
  })

  test('写库闭环：/flow/stateOutApply 入退宿申请', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await openNewForm(page, '/flow/stateOutApply', '入退宿申请'))) return

    const remark = '[E2E-AUTO] 入退宿说明巡检（阶段3真机写库闭环）'
    await fieldById(page, 'stayPerson').fill('[E2E-AUTO] 测试入住人')
    await fieldById(page, 'stayNumber').fill('[E2E-AUTO]-101')
    await fieldById(page, 'phone').fill('13800000000')
    await selectInCell(page, '性别', '男')
    await selectInCell(page, '入退住', '入宿')
    await selectInCell(page, '是否长期入住', '是')
    await fieldById(page, 'remark').fill(remark)

    const instId = await saveAndGetInstId(page, probe, '/busi/stay/save')
    await reopenDetail(page, '/flow/stateOutApply', '入退宿申请', instId)
    await expectReadback(page, 'remark', remark)
    await expectReadback(page, 'stayPerson', '[E2E-AUTO] 测试入住人')
    await cleanupByCancel(page, probe, instId)
    await probe.expectClean()
  })

  test('写库闭环：/flow/financialInvitationApply 请款单申请', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await openNewForm(page, '/flow/financialInvitationApply', '请款单申请'))) return

    const remark = '[E2E-AUTO] 请款备注巡检（阶段3真机写库闭环）'
    await selectFirstProject(page, probe, { method: 'POST', pathSuffix: '/project/build/page' })
    await fieldById(page, 'depositDisplay').fill('1000')
    await fieldById(page, 'transferAmount').fill('100')
    await fieldById(page, 'outBank').fill('[E2E-AUTO] 转出开户行')
    await fieldById(page, 'remark').fill(remark)

    const instId = await saveAndGetInstId(page, probe, '/busi/finPay/save')
    await reopenDetail(page, '/flow/financialInvitationApply', '请款单申请', instId)
    await expectReadback(page, 'remark', remark)
    await expectReadback(page, 'outBank', '[E2E-AUTO] 转出开户行')
    await cleanupByCancel(page, probe, instId)
    await probe.expectClean()
  })

  test('写库闭环：/flow/news 公司新闻（无保存按钮，走提交申请落库）', async ({ page }) => {
    const probe = attachPageProbe(page)
    // [DEFECT-05] 真机实测：RichEditorWidget 拆分模式下工具栏（.w-e-toolbar）已渲染，
    // 但可编辑区（.w-e-text）始终缺失（20s 轮询未出现），富文本内容无法填写。
    // 疑因模板 v-if="editorInstance" 的 Toolbar 在编辑器创建后才挂载，与
    // @wangeditor/editor-for-vue 5.x 的拆分用法时序不匹配。影响全部 9 条信息发布类
    // 表单（共用 PublishInfoCommonForm → RichEditorWidget）的编辑填写；只读展示不受影响。
    // 保留「编辑区可点击填写」的精确断言作为复现，待修复后连同本标注一并移除。
    test.fail(
      true,
      '[DEFECT-05] 富文本编辑区未渲染：toolbar 已渲染但 .w-e-text 缺失（RichEditorWidget 拆分时序）'
    )
    if (!(await openNewForm(page, '/flow/news', '公司新闻'))) return

    const title = '[E2E-AUTO] 公司新闻标题巡检（阶段3真机写库闭环）'
    const remark = '[E2E-AUTO] 公司新闻备注巡检'
    const content = '[E2E-AUTO] 信息内容巡检'
    await fieldById(page, 'infoTitle').fill(title)
    await fieldById(page, 'remark').fill(remark)
    // 信息内容富文本（wangEditor 编辑区）模拟真实填写。
    // [DEFECT-05] 真机实测编辑区始终缺失：显式 15s 超时快速失败（避免 90s 测试级超时），
    // 由开头的 test.fail 标注为已知预期失败
    const editor = page.locator('.w-e-text').first()
    await editor.click({ timeout: 15000 })
    await editor.pressSequentially(content)

    // 旧 NewsContent.vue:48-50 保存按钮整段被注释，新实现 showSave:false 无「保存」入口；
    // 后端 POST /busi/info/submit 的 doSave(next=true) 同样先落库并返回 wfInstId，故走提交申请
    const instId = await submitAndGetInstId(page, probe, '/busi/info/submit')
    await reopenDetail(page, '/flow/news', '公司新闻', instId)
    await expectReadback(page, 'infoTitle', title)
    await expectReadback(page, 'remark', remark)
    await expect(page.locator('.publish-rich-body'), '信息内容从数据库读回').toContainText(content)
    await cleanupByCancel(page, probe, instId)
    await probe.expectClean()
  })

  test('写库闭环：/flow/unusual 考勤异常申述', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await openNewForm(page, '/flow/unusual', '考勤异常申述'))) return

    const reason = '[E2E-AUTO] 未打卡原因巡检（阶段3真机写库闭环）'
    // 取当月 1 日：落在「申请日期所在月」内，避开考勤异常申请截止时限拦截
    const monthFirst = new Date()
    monthFirst.setDate(1)
    await fillDateInCell(page, '未打卡日期', ymd(monthFirst))
    await selectInCell(page, '未打卡类别', '上班卡')
    // 未打卡原因为自定义插槽 el-input textarea（无 field- id），按占位符定位
    await page.getByPlaceholder('请输入未打卡原因..').fill(reason)

    // 同 projectFundsApply：隔离库缺该表单对应流程定义（def_wf_info）时后端 doAdd 抛 NPE
    // （真机实测 code=-1，后端日志 InstWfInfoServiceImpl.doAdd:170），属数据前置受限
    const instId = await saveAndGetInstId(page, probe, '/busi/atten/save', true)
    if (!instId) {
      await probe.expectClean({ allowedNonZeroEndpoints: ['/busi/atten/save'] })
      return
    }
    await reopenDetail(page, '/flow/unusual', '考勤异常申述', instId)
    await expect(page.getByPlaceholder('请输入未打卡原因..'), '未打卡原因从数据库读回').toHaveValue(
      reason
    )
    await cleanupByCancel(page, probe, instId)
    await probe.expectClean()
  })

  test('写库闭环：/flow/usecarapply 用车申请', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await openNewForm(page, '/flow/usecarapply', '用车申请'))) return

    const reason = '[E2E-AUTO] 用车事由巡检（阶段3真机写库闭环）'
    const useDay = ymd(nextDay())
    // 申请用途走字典驱动：隔离库无该字典值时如实记录数据前置受限并收尾
    if (!(await selectInCellIfAvailable(page, '申请用途'))) {
      console.warn('[E2E-DATA-LIMIT] /flow/usecarapply：申请用途字典无值，闭环无法执行')
      await probe.expectClean()
      return
    }
    await fieldById(page, 'destination').fill('[E2E-AUTO] 目的地')
    await fillDateInCell(page, '出发时间', useDay)
    await fillDateInCell(page, '预计返回时间', useDay)
    await fieldById(page, 'useReason').fill(reason)

    const instId = await saveAndGetInstId(page, probe, '/busi/caruse/save')
    await reopenDetail(page, '/flow/usecarapply', '用车申请', instId)
    await expectReadback(page, 'useReason', reason)
    await expectReadback(page, 'destination', '[E2E-AUTO] 目的地')
    await cleanupByCancel(page, probe, instId)
    await probe.expectClean()
  })

  test('写库闭环：/flow/bidproject 公司投标项目立项', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await openNewForm(page, '/flow/bidproject', '公司投标项目立项'))) return

    const projectName = '[E2E-AUTO] 投标立项测试项目（阶段3真机写库闭环）'
    const openDay = ymd(nextDay())
    // 省市/类别/招标方式均走字典或区域数据：隔离库缺数据时如实记录数据前置受限并收尾
    if (!(await selectInCellIfAvailable(page, '项目所在省份'))) {
      console.warn('[E2E-DATA-LIMIT] /flow/bidproject：省份数据无值，闭环无法执行')
      await probe.expectClean()
      return
    }
    await selectInCellIfAvailable(page, '项目所在城市')
    await fieldById(page, 'projectName').fill(projectName)
    await selectInCellIfAvailable(page, '项目类别')
    await fieldById(page, 'projectCost').fill('88.8')
    await selectInCellIfAvailable(page, '招标方式')
    await fieldById(page, 'tenderee').fill('[E2E-AUTO] 招标人')
    await fillDateInCell(page, '开标时间', openDay)
    await fieldById(page, 'projectOverview').fill('[E2E-AUTO] 项目概况巡检')
    // 公告链接字段按源码条件渲染（无该项目类别时不渲染）：存在才填，避免挂起
    const urlField = fieldById(page, 'biddingUrl')
    if ((await urlField.count()) > 0) {
      await urlField.fill('http://www.example.com/[E2E-AUTO]')
    }

    // 同 projectFundsApply：隔离库缺该表单对应流程定义（def_wf_info）时后端 doAdd 抛 NPE
    // （真机实测 code=-1，后端日志 InstWfInfoServiceImpl.doAdd:170），属数据前置受限
    const instId = await saveAndGetInstId(page, probe, '/busi/bid/save', true)
    if (!instId) {
      await probe.expectClean({ allowedNonZeroEndpoints: ['/busi/bid/save'] })
      return
    }
    await reopenDetail(page, '/flow/bidproject', '公司投标项目立项', instId)
    await expectReadback(page, 'projectName', projectName)
    await cleanupByCancel(page, probe, instId)
    await probe.expectClean()
  })

  test('写库闭环：/flow/projectFundsApply 工程项目请款申请', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await openNewForm(page, '/flow/projectFundsApply', '工程项目请款申请'))) return

    const useDesc = '[E2E-AUTO] 本次款项用途说明巡检（阶段3真机写库闭环）'
    await selectFirstProject(page, probe, { method: 'POST', pathSuffix: '/project/build/page' })
    const fields: Array<[string, string]> = [
      ['fundManName', '[E2E-AUTO] 请款人'],
      ['oldPrice', '100'],
      ['newPrice', '100'],
      ['fundName', '[E2E-AUTO] 本次业主支付款项名称'],
      ['currPay', '10'],
      ['totalCurrPay', '10'],
      ['lastTotalPay', '0'],
      ['rate', '1'],
      ['manFee', '1'],
      ['totalManFee', '0'],
      ['accountName', '[E2E-AUTO] 项目账户名称'],
      ['relaPhone', '13800000000'],
      ['bankAddr', '[E2E-AUTO] 开户银行地址'],
      ['bankAccount', '[E2E-AUTO] 银行账号'],
      ['feePayMethod', '[E2E-AUTO] 管理费缴纳方式规定'],
      ['useDesc', useDesc]
    ]
    for (const [key, value] of fields) {
      await fieldById(page, key).fill(value)
    }

    // 隔离库缺该表单对应流程定义（def_wf_info）时后端 doAdd 抛 NPE（真机实测 code=-1）：
    // 属数据前置受限（报告 §六），容忍并收尾；非该场景时按真实缺陷失败
    const instId = await saveAndGetInstId(page, probe, '/busi/projectFunds/save', true)
    if (!instId) {
      await probe.expectClean({ allowedNonZeroEndpoints: ['/busi/projectFunds/save'] })
      return
    }
    await reopenDetail(page, '/flow/projectFundsApply', '工程项目请款申请', instId)
    await expectReadback(page, 'useDesc', useDesc)
    await expectReadback(page, 'fundManName', '[E2E-AUTO] 请款人')
    await cleanupByCancel(page, probe, instId)
    await probe.expectClean()
  })
})
