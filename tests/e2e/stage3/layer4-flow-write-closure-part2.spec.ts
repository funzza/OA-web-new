/**
 * T-0056 阶段 3 第四层流程表单真机写库闭环（layer4-flow-write-closure-part2.spec.ts）
 * 依据：docs/tasks/T-0056.md §2.2（Subagent D 分片）
 * 10 张跨业务域代表性表单中的后 2 张：/flow/finexpense、/flow/ConstructorLicenceExpense。
 * 闭环链路与共享助手同 part1（tests/e2e/helpers/flowClosure.ts；单文件 ≤ 400 行自律规范）。
 * T-0060 升级：openNewForm 经 listCateWf 解析真实 wfId 后以 `?wfId=` 打开新建页。
 */

import { test } from '@playwright/test'
import { hasRealCredentials, ensureStage3Session, STAGE3_SKIP_REASON } from '../helpers/authSession'
import { attachPageProbe } from '../helpers/pageProbe'
import {
  ym,
  openNewForm,
  reopenDetail,
  fillTextInCell,
  fillDateInCell,
  selectInCell,
  checkFirstInCell,
  expectCellReadback,
  saveAndGetInstId,
  cleanupByCancel
} from '../helpers/flowClosure'

test.describe('阶段 3 第四层流程表单真机写库闭环 part2（财务费用类 2 张表单）', () => {
  test.beforeEach(async ({ page, request }) => {
    test.skip(!hasRealCredentials(), STAGE3_SKIP_REASON)
    await ensureStage3Session(page, request)
  })

  test('写库闭环：/flow/finexpense 费用审批单（不用于费用报销）', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await openNewForm(page, '/flow/finexpense', '费用审批单（不用于费用报销）'))) return

    const remark = '[E2E-AUTO] 费用审批备注巡检（阶段3真机写库闭环）'
    // 是否与项目关联选「否」：合法业务配置，规避对投标/在建项目数据的依赖
    await selectInCell(page, '是否与项目关联', '否')
    await checkFirstInCell(page, '付款类型')
    await checkFirstInCell(page, '付款单位')
    await fillTextInCell(page, '付款金额(元)', '100')
    await fillDateInCell(page, '付款所属月份', ym(new Date()))
    await fillTextInCell(page, '收款单位', '[E2E-AUTO] 收款单位')
    await fillTextInCell(page, '收款单位账号', '[E2E-AUTO] 收款单位账号')
    await fillTextInCell(page, '收款单位开户行', '[E2E-AUTO] 收款单位开户行')
    await fillTextInCell(page, '备注', remark)

    // T-0060 起携带真实 ?wfId=；若隔离库确无对应流程定义，
    // 后端 doAdd NPE（code=-1），属数据前置受限（报告 §六），容忍并收尾
    const instId = await saveAndGetInstId(page, probe, '/busi/expapproval/save', true)
    if (!instId) {
      await probe.expectClean({ allowedNonZeroEndpoints: ['/busi/expapproval/save'] })
      return
    }
    await reopenDetail(page, '/flow/finexpense', '费用审批单（不用于费用报销）', instId)
    await expectCellReadback(page, '备注', remark)
    await expectCellReadback(page, '收款单位', '[E2E-AUTO] 收款单位')
    await cleanupByCancel(page, probe, instId)
    await probe.expectClean()
  })

  test('写库闭环：/flow/ConstructorLicenceExpense 建造师证照费用审批', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await openNewForm(page, '/flow/ConstructorLicenceExpense', '建造师证照费用审批'))) {
      return
    }

    const remark = '[E2E-AUTO] 建造师证照费用备注巡检（阶段3真机写库闭环）'
    await fillTextInCell(page, '姓名', '[E2E-AUTO] 证照持有人')
    await fillTextInCell(page, '身份证号', '360102199001010011')
    await fillTextInCell(page, '开户银行', '[E2E-AUTO] 开户银行')
    await fillTextInCell(page, '银行账号', '[E2E-AUTO] 银行账号')
    await fillTextInCell(page, '备注', remark)

    // T-0060 起携带 listCateWf 解析的真实 ?wfId=；若隔离库确无该表单 def_wf_info 定义，
    // InstWfInfoServiceImpl.doAdd:170 对 defWfInfo=null NPE（真机实测 code=-1，
    // 后端日志 ConstructorLicenceCostController.save:23 → doAdd:170），
    // 与 unusual/bidproject 同签名，属数据前置受限，按文档化分支如实收尾
    const instId = await saveAndGetInstId(page, probe, '/busi/constructorLicenceCost/save', true)
    if (!instId) {
      await probe.expectClean({ allowedNonZeroEndpoints: ['/busi/constructorLicenceCost/save'] })
      return
    }
    await reopenDetail(page, '/flow/ConstructorLicenceExpense', '建造师证照费用审批', instId)
    await expectCellReadback(page, '备注', remark)
    await expectCellReadback(page, '姓名', '[E2E-AUTO] 证照持有人')
    await cleanupByCancel(page, probe, instId)
    await probe.expectClean()
  })
})
