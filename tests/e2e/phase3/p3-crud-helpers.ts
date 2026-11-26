/**
 * Phase 3（T-0088）三大业务域代表性台账 CRUD 闭环与弹窗重开零残留执行助手
 * 依据：docs/tasks/T-0088.md §2（DoD 2）
 * 覆盖：
 * - 域 1（个人中心）：/personal/index 个人日程
 * - 域 2（财务管理）：/financialManagement/ExpenseCategories 费用科目
 * - 域 3（信息管理）：/info/mod 信息模板（含 OaRichText + /info/detail 预览）
 * 严守硬门禁：单文件有效行 <= 400、零暴力强转/any、零凭据/PII 明文输出。
 */

import { expect, type APIRequestContext, type Page } from '@playwright/test'
import { ensureRoleSession } from '../helpers/multiRoleAuth'
import { gotoStage3Route, type PageProbe } from '../helpers/pageProbe'
import { assertApiCleanupOk, callCleanupApi, CleanupGuard } from './p3-cleanup-helpers'
import { confirmMessageBox, shortRunTag, todayYmd } from './p3-write-helpers'

/** 在弹窗内填写日期时间输入框（Enter 提交后点弹窗标题失焦收起面板，严禁按 Escape 误关 OaDialog） */
async function fillDatetimeInput(page: Page, placeholder: string, value: string): Promise<void> {
  const input = page.getByPlaceholder(placeholder).first()
  await expect(input, `时间输入框（${placeholder}）应可见`).toBeVisible()
  await input.click()
  await input.fill(value)
  await input.press('Enter')
  const title = page.locator('.el-dialog:visible .el-dialog__title').last()
  if ((await title.count()) > 0) {
    await title.click({ force: true })
  }
}

/** 域 1（个人中心）：/personal/index 个人日程新增→检索→重开零残留→编辑→详情读回→删除清理 */
export async function runScheduleCrudClosure(
  page: Page,
  request: APIRequestContext,
  probe: PageProbe
): Promise<void> {
  const tag = shortRunTag()
  const today = todayYmd()
  const createdTitle = `[E2E-AUTO]日程A-${tag}`
  const editedTitle = `[E2E-AUTO]日程B-${tag}`
  let createdSchId = ''
  let deleted = false
  const guard = new CleanupGuard()

  const initListPending = probe.waitForApi('GET', '/busi/index/listSchedule')
  const outcome = await gotoStage3Route(page, '/personal/index', { title: '个人日程' })
  expect(outcome, '/personal/index 应正常挂载').toBe('mounted')
  await probe.expectApiOk(await initListPending, '个人日程初始列表')

  try {
    await page.getByRole('button', { name: '添加', exact: true }).click()
    const dialog = page.locator('.el-dialog:visible').filter({ hasText: '新增日程' }).last()
    await expect(dialog, '新增日程弹窗应可见').toBeVisible()
    await dialog.getByPlaceholder('请输入日程标题').fill(createdTitle)
    await dialog.getByPlaceholder('请输入日程内容').fill(`[E2E-AUTO] 日程新增内容-${tag}`)
    await fillDatetimeInput(page, '请选择开始时间', `${today} 09:00:00`)
    await fillDatetimeInput(page, '请选择结束时间', `${today} 10:00:00`)
    await dialog.locator('.schedule-type-select').click()
    const firstTypeOpt = page
      .locator('.el-select-dropdown:visible .el-select-dropdown__item')
      .first()
    await expect(firstTypeOpt, '日程类型下拉项应可见').toBeVisible()
    await firstTypeOpt.click()

    const savePending = probe.waitForApi('POST', '/busi/index/saveSchedule')
    const reloadAfterAdd = probe.waitForApi('GET', '/busi/index/listSchedule')
    await dialog.getByRole('button', { name: '确定', exact: true }).click()
    const saveData = await probe.expectApiOk(await savePending, '新增个人日程')
    if (typeof saveData === 'string' || typeof saveData === 'number') {
      createdSchId = String(saveData)
    }
    await probe.expectApiOk(await reloadAfterAdd, '新增后列表刷新')
    await expect(dialog).toBeHidden()

    const searchPending = probe.waitForApi('GET', '/busi/index/listSchedule')
    await page.getByRole('button', { name: '查询', exact: true }).click()
    await probe.expectApiOk(await searchPending, '按日期检索日程')
    const createdRow = page.locator('.schedule-table tbody tr', { hasText: createdTitle }).first()
    await expect(createdRow, '新增日程应在列表读回').toBeVisible()

    // 编辑打开 → 取消 → 连续重开新增弹窗硬断言零残留上一条脏字段
    await createdRow.getByRole('button', { name: '修改' }).click()
    const editDialog = page.locator('.el-dialog:visible').filter({ hasText: '修改日程' }).last()
    await expect(editDialog).toBeVisible()
    await expect(editDialog.getByPlaceholder('请输入日程标题')).toHaveValue(createdTitle)
    await editDialog.getByRole('button', { name: '取消', exact: true }).click()
    await expect(editDialog).toBeHidden()

    await page.getByRole('button', { name: '添加', exact: true }).click()
    const reopenedAdd = page.locator('.el-dialog:visible').filter({ hasText: '新增日程' }).last()
    await expect(reopenedAdd, '连续重开新增日程弹窗应可见').toBeVisible()
    await expect(reopenedAdd.getByPlaceholder('请输入日程标题'), '重开新增标题零残留').toHaveValue(
      ''
    )
    await expect(reopenedAdd.getByPlaceholder('请输入日程内容'), '重开新增内容零残留').toHaveValue(
      ''
    )
    await reopenedAdd.getByRole('button', { name: '取消', exact: true }).click()
    await expect(reopenedAdd).toBeHidden()

    // 编辑修改并详情读回
    await createdRow.getByRole('button', { name: '修改' }).click()
    await expect(editDialog).toBeVisible()
    await editDialog.getByPlaceholder('请输入日程标题').fill(editedTitle)
    await editDialog.getByPlaceholder('请输入日程内容').fill(`[E2E-AUTO] 日程编辑内容-${tag}`)
    const updatePending = probe.waitForApi('POST', '/busi/index/updateSchedule')
    const reloadAfterEdit = probe.waitForApi('GET', '/busi/index/listSchedule')
    await editDialog.getByRole('button', { name: '确定', exact: true }).click()
    await probe.expectApiOk(await updatePending, '修改个人日程')
    await probe.expectApiOk(await reloadAfterEdit, '修改后刷新日程')
    await expect(editDialog).toBeHidden()

    const editedRow = page.locator('.schedule-table tbody tr', { hasText: editedTitle }).first()
    await expect(editedRow, '编辑后的日程标题应在列表读回').toBeVisible()
    await editedRow.getByRole('button', { name: '修改' }).click()
    await expect(editDialog.getByPlaceholder('请输入日程标题')).toHaveValue(editedTitle)
    await expect(editDialog.getByPlaceholder('请输入日程内容')).toHaveValue(
      `[E2E-AUTO] 日程编辑内容-${tag}`
    )
    await editDialog.getByRole('button', { name: '取消', exact: true }).click()
    await expect(editDialog).toBeHidden()

    // 删除清理
    const delPending = probe.waitForApi('GET', '/busi/index/removeSchedule')
    const reloadAfterDel = probe.waitForApi('GET', '/busi/index/listSchedule')
    await editedRow.getByRole('button', { name: '删除' }).click()
    await confirmMessageBox(page)
    await probe.expectApiOk(await delPending, '删除个人日程')
    await probe.expectApiOk(await reloadAfterDel, '删除后刷新日程')
    deleted = true
    await expect(page.locator('.schedule-table tbody tr', { hasText: editedTitle })).toHaveCount(0)
    console.log(`[E2E-CLEANED] 域1个人日程 schId=${createdSchId || 'N/A'} 已彻底删除清理`)
  } catch (err: unknown) {
    throw guard.mark(err)
  } finally {
    if (!deleted && createdSchId) {
      await guard.run(`域1个人日程 schId=${createdSchId}`, async () => {
        const session = await ensureRoleSession(request, 'main')
        const url = `/oa/busi/index/removeSchedule?schId=${encodeURIComponent(createdSchId)}`
        assertApiCleanupOk(
          '域1个人日程兜底删除',
          await callCleanupApi(request, session.token, 'GET', url)
        )
      })
    }
  }
}

interface ExpenseCategoryRow {
  id?: number | string
  code?: string
  parentCode?: string
}
interface CreatedCategory {
  id: string
  code: string
  parentCode: string
}

/** 在 fetchAll 返回列表中按 code 精准定位科目（须带非空主键，兼容 Jackson null->"" 陷阱） */
function pickCategory(list: unknown, code: string): CreatedCategory | null {
  const rows = Array.isArray(list) ? (list as ExpenseCategoryRow[]) : []
  const found = rows.find((item) => String(item.code ?? '') === code)
  const id = found && found.id != null && found.id !== '' ? String(found.id) : ''
  return found && id ? { id, code, parentCode: String(found.parentCode ?? '') } : null
}

/** 域 2（财务管理）：/financialManagement/ExpenseCategories 费用科目 CRUD 与重开零残留 */
export async function runExpenseCategoryCrudClosure(
  page: Page,
  request: APIRequestContext,
  probe: PageProbe
): Promise<void> {
  const tag = shortRunTag()
  const createdName = `[E2E-AUTO] 费用科目新增-${tag}`
  const editedName = `[E2E-AUTO] 费用科目编辑-${tag}`
  const guard = new CleanupGuard()
  let createdItem: CreatedCategory | null = null
  let addAttempted = false
  let deleted = false
  let freeCode = ''

  const fetchPending = probe.waitForApi('GET', '/expenseCategories/fetchAll')
  const outcome = await gotoStage3Route(page, '/financialManagement/ExpenseCategories', {
    title: '费用类别管理'
  })
  expect(outcome, '/financialManagement/ExpenseCategories 应正常挂载').toBe('mounted')
  const rawList = await probe.expectApiOk(await fetchPending, '费用科目列表')
  const existingCodes = new Set(
    (Array.isArray(rawList) ? (rawList as ExpenseCategoryRow[]) : []).map((item) =>
      String(item.code ?? '')
    )
  )
  for (let num = 9899; num >= 9100; num -= 1) {
    if (!existingCodes.has(String(num))) {
      freeCode = String(num)
      break
    }
  }
  expect(freeCode.length, '应分配到未占用的 4 位测试科目编码').toBe(4)

  try {
    await page.getByRole('button', { name: '新增根科目', exact: true }).click()
    const addDialog = page.locator('.el-dialog:visible').filter({ hasText: '新增科目' }).last()
    await expect(addDialog).toBeVisible()
    await addDialog.locator('input').nth(0).fill(freeCode)
    await addDialog.locator('input').nth(1).fill(createdName)
    const addPending = probe.waitForApi('POST', '/expenseCategories/add')
    const reloadAfterAdd = probe.waitForApi('GET', '/expenseCategories/fetchAll')
    addAttempted = true
    await addDialog.getByRole('button', { name: '确定', exact: true }).click()
    await probe.expectApiOk(await addPending, '新增费用科目')
    createdItem = pickCategory(
      await probe.expectApiOk(await reloadAfterAdd, '新增后刷新费用科目'),
      freeCode
    )
    expect(createdItem, `新增科目 code=${freeCode} 应在 fetchAll 返回中带主键读回`).not.toBeNull()
    await expect(addDialog).toBeHidden()

    const createdRow = page.locator('.category-table tbody tr', { hasText: freeCode }).first()
    await expect(createdRow, '新增科目应在树表读回').toContainText(createdName)

    // 编辑打开 → 取消 → 重开新增弹窗硬断言编码与名称零残留
    await createdRow.getByRole('button', { name: '编辑', exact: true }).click()
    const editDialog = page.locator('.el-dialog:visible').filter({ hasText: '编辑科目' }).last()
    await expect(editDialog).toBeVisible()
    await expect(editDialog.locator('input').nth(0)).toHaveValue(freeCode)
    await expect(editDialog.locator('input').nth(1)).toHaveValue(createdName)
    await editDialog.getByRole('button', { name: '取消', exact: true }).click()
    await expect(editDialog).toBeHidden()

    await page.getByRole('button', { name: '新增根科目', exact: true }).click()
    const reopenedAdd = page.locator('.el-dialog:visible').filter({ hasText: '新增科目' }).last()
    await expect(reopenedAdd).toBeVisible()
    await expect(reopenedAdd.locator('input').nth(0), '重开新增编码零残留').toHaveValue('')
    await expect(reopenedAdd.locator('input').nth(1), '重开新增名称零残留').toHaveValue('')
    await reopenedAdd.getByRole('button', { name: '取消', exact: true }).click()
    await expect(reopenedAdd).toBeHidden()

    // 编辑修改并读回
    await createdRow.getByRole('button', { name: '编辑', exact: true }).click()
    await expect(editDialog).toBeVisible()
    await editDialog.locator('input').nth(1).fill(editedName)
    const updPending = probe.waitForApi('POST', '/expenseCategories/update')
    const reloadAfterUpd = probe.waitForApi('GET', '/expenseCategories/fetchAll')
    await editDialog.getByRole('button', { name: '确定', exact: true }).click()
    await probe.expectApiOk(await updPending, '修改费用科目')
    await probe.expectApiOk(await reloadAfterUpd, '修改后刷新费用科目')
    await expect(editDialog).toBeHidden()

    const editedRow = page.locator('.category-table tbody tr', { hasText: freeCode }).first()
    await expect(editedRow, '编辑后科目名称应读回').toContainText(editedName)

    // 删除清理
    const delPending = probe.waitForApi('POST', '/expenseCategories/delete')
    const reloadAfterDel = probe.waitForApi('GET', '/expenseCategories/fetchAll')
    await editedRow.getByRole('button', { name: '删除', exact: true }).click()
    await confirmMessageBox(page)
    await probe.expectApiOk(await delPending, '删除费用科目')
    deleted = true
    await probe.expectApiOk(await reloadAfterDel, '删除后刷新费用科目')
    await expect(page.locator('.category-table tbody tr', { hasText: freeCode })).toHaveCount(0)
    console.log(`[E2E-CLEANED] 域2费用科目 code=${freeCode} 已彻底删除清理`)
  } catch (err: unknown) {
    throw guard.mark(err)
  } finally {
    if (!deleted && addAttempted) {
      await guard.run(`域2费用科目 code=${freeCode}`, async () => {
        const session = await ensureRoleSession(request, 'main')
        let target = createdItem
        if (!target) {
          const res = await request.get('/oa/expenseCategories/fetchAll', {
            headers: { token: session.token }
          })
          const body = (await res.json().catch(() => null)) as { data?: unknown } | null
          target = pickCategory(body?.data, freeCode)
        }
        if (!target) return // 新增请求未落库，无残留
        assertApiCleanupOk(
          `域2费用科目 code=${freeCode} 兜底删除`,
          await callCleanupApi(request, session.token, 'POST', '/oa/expenseCategories/delete', {
            id: target.id,
            code: target.code,
            parentCode: target.parentCode
          })
        )
      })
    }
  }
}

/** 域 3（信息管理）：/info/mod 信息模板 CRUD、预览读回与重开零残留 */
export async function runInfoModCrudClosure(
  page: Page,
  request: APIRequestContext,
  probe: PageProbe
): Promise<void> {
  const tag = shortRunTag()
  const createdName = `[E2E-AUTO] 模板新增-${tag}`
  const editedName = `[E2E-AUTO] 模板编辑-${tag}`
  const richBody = `[E2E-AUTO] 模板正文-${tag}`
  let infoModId = ''
  let deleted = false
  const guard = new CleanupGuard()

  const initPending = probe.waitForApi('POST', '/busi/info/pageMod')
  const outcome = await gotoStage3Route(page, '/info/mod', { title: '模板管理' })
  expect(outcome, '/info/mod 应正常挂载').toBe('mounted')
  await probe.expectApiOk(await initPending, '信息模板列表')

  try {
    await page.getByRole('button', { name: '添加', exact: true }).click()
    const panel = page.locator('.info-mod-edit-panel')
    await expect(panel).toBeVisible()
    await panel.locator('input').nth(0).fill(createdName)
    await panel.locator('input').nth(1).fill(`[E2E-AUTO] 模板描述新增-${tag}`)
    const editor = panel.locator('.w-e-text-container [contenteditable="true"]').first()
    await expect(editor).toBeVisible()
    await editor.click()
    await editor.pressSequentially(richBody)

    const savePending = probe.waitForApi('POST', '/busi/info/saveMod')
    const reloadAfterSave = probe.waitForApi('POST', '/busi/info/pageMod')
    await panel.getByRole('button', { name: '保存模板', exact: true }).click()
    const saveData = await probe.expectApiOk(await savePending, '新增信息模板')
    if (typeof saveData === 'string' || typeof saveData === 'number') {
      infoModId = String(saveData)
    }
    await probe.expectApiOk(await reloadAfterSave, '新增模板后列表刷新')

    await page.getByPlaceholder('请输入模板名称关键字搜索..').fill(createdName)
    const searchPending = probe.waitForApi('POST', '/busi/info/pageMod')
    await page.getByRole('button', { name: '查询', exact: true }).click()
    await probe.expectApiOk(await searchPending, '按名称检索模板')
    const createdRow = page.locator('.el-table tbody tr', { hasText: createdName }).first()
    await expect(createdRow, '新增模板应在列表读回').toBeVisible()

    // 进入编辑 → 返回 → 点添加重开：硬断言零残留上一条名称与主键删除按钮
    const getModPending = probe.waitForApi('GET', '/busi/info/getMod')
    await createdRow.getByRole('button', { name: '编辑', exact: true }).click()
    await probe.expectApiOk(await getModPending, '加载模板详情进入编辑')
    await expect(panel.locator('input').nth(0)).toHaveValue(createdName)
    await panel.getByRole('button', { name: '返回列表', exact: true }).click()

    await page.getByRole('button', { name: '添加', exact: true }).click()
    await expect(panel.locator('input').nth(0), '重开新增模板名称零残留').toHaveValue('')
    await expect(panel.locator('input').nth(1), '重开新增模板描述零残留').toHaveValue('')
    await expect(
      panel.getByRole('button', { name: '删除模板' }),
      '新增态不得残留删除按钮'
    ).toHaveCount(0)
    await panel.getByRole('button', { name: '返回列表', exact: true }).click()

    // 编辑保存
    const getModForEdit = probe.waitForApi('GET', '/busi/info/getMod')
    await createdRow.getByRole('button', { name: '编辑', exact: true }).click()
    await probe.expectApiOk(await getModForEdit, '再次加载模板编辑')
    await panel.locator('input').nth(0).fill(editedName)
    await panel.locator('input').nth(1).fill(`[E2E-AUTO] 模板描述编辑-${tag}`)
    const updPending = probe.waitForApi('POST', '/busi/info/updateMod')
    const reloadAfterUpd = probe.waitForApi('POST', '/busi/info/pageMod')
    await panel.getByRole('button', { name: '保存模板', exact: true }).click()
    await probe.expectApiOk(await updPending, '修改信息模板')
    await probe.expectApiOk(await reloadAfterUpd, '修改模板后刷新')

    // 检索并预览详情页读回
    await page.getByPlaceholder('请输入模板名称关键字搜索..').fill(editedName)
    const searchEdited = probe.waitForApi('POST', '/busi/info/pageMod')
    await page.getByRole('button', { name: '查询', exact: true }).click()
    await probe.expectApiOk(await searchEdited, '检索编辑后模板')
    const editedRow = page.locator('.el-table tbody tr', { hasText: editedName }).first()
    await expect(editedRow).toBeVisible()

    const previewPending = probe.waitForApi('GET', '/busi/info/getMod')
    await editedRow.getByRole('button', { name: '预览', exact: true }).click()
    await probe.expectApiOk(await previewPending, '预览信息模板详情')
    await expect(page.locator('.oa-rich-text-readonly')).toContainText(richBody)

    // 返回列表删除清理
    const backListPending = probe.waitForApi('POST', '/busi/info/pageMod')
    await gotoStage3Route(page, '/info/mod', { title: '模板管理' })
    await probe.expectApiOk(await backListPending, '返回模板列表')
    await page.getByPlaceholder('请输入模板名称关键字搜索..').fill(editedName)
    const searchForDel = probe.waitForApi('POST', '/busi/info/pageMod')
    await page.getByRole('button', { name: '查询', exact: true }).click()
    await probe.expectApiOk(await searchForDel, '检索待删模板')
    const delRow = page.locator('.el-table tbody tr', { hasText: editedName }).first()
    await expect(delRow).toBeVisible()

    const delPending = probe.waitForApi('POST', '/busi/info/removeMod')
    const reloadAfterDel = probe.waitForApi('POST', '/busi/info/pageMod')
    await delRow.getByRole('button', { name: '删除', exact: true }).click()
    await confirmMessageBox(page)
    await probe.expectApiOk(await delPending, '删除信息模板')
    await probe.expectApiOk(await reloadAfterDel, '删除模板后刷新')
    deleted = true
    await expect(page.locator('.el-table tbody tr', { hasText: editedName })).toHaveCount(0)
    console.log(`[E2E-CLEANED] 域3信息模板 infoModId=${infoModId || 'N/A'} 已彻底删除清理`)
  } catch (err: unknown) {
    throw guard.mark(err)
  } finally {
    if (!deleted && infoModId) {
      await guard.run(`域3信息模板 infoModId=${infoModId}`, async () => {
        const session = await ensureRoleSession(request, 'main')
        assertApiCleanupOk(
          '域3信息模板兜底删除',
          await callCleanupApi(request, session.token, 'POST', '/oa/busi/info/removeMod', [
            infoModId
          ])
        )
      })
    }
  }
}
