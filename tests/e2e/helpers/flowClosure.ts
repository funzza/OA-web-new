/**
 * T-0056 第四层流程表单写库闭环共享助手（layer4-flow-write-closure[-part2].spec.ts 共用）
 * 依据：docs/tasks/T-0056.md §2.2（Subagent D 分片）
 * 从原单文件 spec 抽取（单文件 ≤ 400 行自律规范），仅本目录写库闭环用例使用。
 */

import { expect, type Locator, type Page } from '@playwright/test'
import { gotoStage3Route, type PageProbe } from './pageProbe'

/** 日期格式化为 yyyy-MM */
export function ym(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

/** 日期格式化为 yyyy-MM-dd */
export function ymd(date: Date): string {
  return `${ym(date)}-${String(date.getDate()).padStart(2, '0')}`
}

/** 明天（请假类表单不允许后补，取次日；起止同日以满足「不可跨月」规则） */
export function nextDay(): Date {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  return d
}

/** FlowFieldGrid 内置控件（id=field-<key>） */
export function fieldById(page: Page, key: string): Locator {
  return page.locator(`#field-${key}`)
}

/** 按标签定位字段容器（FlowFieldGrid .field / 财务类 .field-cell / .field-group） */
export function cell(page: Page, label: string): Locator {
  const byLabel = page.locator('label', { hasText: label })
  return page.locator('.field, .field-cell, .field-group').filter({ has: byLabel }).first()
}

/** 打开新建态流程表单并断言挂载与创建人默认值口径；noauth（账号菜单未授权）时返回 false */
export async function openNewForm(page: Page, path: string, title: string): Promise<boolean> {
  const outcome = await gotoStage3Route(page, path, { title })
  if (outcome === 'noauth') {
    // 权限受限（账号菜单未授权且非白名单路由）：如实断言拦截态，
    // 写库闭环无法执行，验收报告 §六 单列（任务卡 §3.2 第三子项）
    await expect(page.getByRole('heading', { name: '抱歉，暂无访问权限' })).toBeVisible()
    return false
  }
  expect(outcome, `${path} 挂载结局`).toBe('mounted')
  await expect(page.locator('.flow-shell .status-badge')).toHaveText('填写中')
  return true
}

/** 以保存返回的 wfInstId 重新打开流程详情页 */
export async function reopenDetail(
  page: Page,
  path: string,
  title: string,
  id: string
): Promise<void> {
  const outcome = await gotoStage3Route(page, `${path}?wfInstId=${id}`, { title })
  expect(outcome, `${path} 保存后按 wfInstId 重新打开详情页`).toBe('mounted')
}

/** 容器内文本/多行输入框填写 */
export async function fillTextInCell(page: Page, label: string, value: string): Promise<void> {
  await cell(page, label).locator('input, textarea').first().fill(value)
}

/** 容器内日期选择器填写（fill + Enter 提交，Element Plus 日期控件口径） */
export async function fillDateInCell(page: Page, label: string, dateText: string): Promise<void> {
  const input = cell(page, label).locator('input, textarea').first()
  await input.fill(dateText)
  await input.press('Enter')
}

/** 容器内下拉选择（optionLabel 缺省时选第一项，用于字典驱动下拉） */
export async function selectInCell(page: Page, label: string, optionLabel?: string): Promise<void> {
  await cell(page, label).locator('.el-select').first().click()
  // 等待下拉面板展开与选项渲染稳定后再点击（el-select 下拉有出现动画，
  // 真机实测：动画期间点击会命中「元素不稳定/不可见」而超时）
  const dropdown = page.locator('.el-select-dropdown:visible').last()
  await expect(dropdown, `${label} 下拉面板应展开`).toBeVisible()
  const options = dropdown.getByRole('option')
  await expect(options.first(), `${label} 下拉应有可选项`).toBeVisible()
  await (optionLabel ? options.filter({ hasText: optionLabel }).first() : options.first()).click()
}

/**
 * 容器内下拉选择（数据前置受限容忍版）：字典无值（隔离库缺字典项，如 holidayType）
 * 时返回 false 并如实记录，由调用方按「数据前置受限」收尾，不伪造选择。
 */
export async function selectInCellIfAvailable(
  page: Page,
  label: string,
  optionLabel?: string
): Promise<boolean> {
  // 点击加上限：字段不存在时避免挂起至测试级超时（真机实测 90s）
  const clicked = await cell(page, label)
    .locator('.el-select')
    .first()
    .click({ timeout: 8000 })
    .then(() => true)
    .catch(() => false)
  if (!clicked) return false
  const dropdown = page.locator('.el-select-dropdown:visible').last()
  try {
    await expect(dropdown, `${label} 下拉面板应展开`).toBeVisible({ timeout: 5000 })
    const options = dropdown.getByRole('option')
    if ((await options.count()) === 0) return false
    await (optionLabel ? options.filter({ hasText: optionLabel }).first() : options.first()).click()
    // 等待下拉收起：未收起的浮层会遮挡后续字段填写（真机实测 fill 被遮挡挂起至超时）
    await expect(page.locator('.el-select-dropdown:visible')).toHaveCount(0, { timeout: 5000 })
    return true
  } catch {
    // 兜底：Esc 关闭可能残留的下拉浮层，避免遮挡后续填写
    await page.keyboard.press('Escape').catch(() => undefined)
    return false
  }
}

/** 容器内勾选第一个复选框（付款类型/付款单位等多选组） */
export async function checkFirstInCell(page: Page, label: string): Promise<void> {
  await cell(page, label).locator('.el-checkbox').first().click()
}

/** 硬断言 FlowFieldGrid 字段值从数据库读回 */
export async function expectReadback(page: Page, key: string, expected: string): Promise<void> {
  await expect(fieldById(page, key), `${key} 从数据库读回`).toHaveValue(expected)
}

/** 硬断言标签字段容器内输入值从数据库读回（非 FlowFieldGrid 表单） */
export async function expectCellReadback(
  page: Page,
  label: string,
  expected: string
): Promise<void> {
  const target = cell(page, label).locator('input, textarea').first()
  await expect(target, `${label} 从数据库读回`).toHaveValue(expected)
}

/** 从保存响应 data 取 wfInstId（兼容裸 ID 与 { wfInstId } 两种后端形状） */
export function readWfInstId(data: unknown): string {
  if (typeof data === 'string' || typeof data === 'number') return String(data)
  const id = (data as { wfInstId?: unknown } | null)?.wfInstId
  if (typeof id === 'string' || typeof id === 'number') return String(id)
  throw new Error('保存响应未返回 wfInstId（已脱敏）')
}

/**
 * 点击「保存」并等待真实 POST 保存响应，返回新流程实例 ID。
 * tolerateBusinessError=true 时容忍 code=-1 并返回空串（隔离库缺对应流程定义
 * def_wf_info 时后端 doAdd 抛 NPE，属数据前置受限，报告 §六 单列；调用方据此收尾）。
 */
export async function saveAndGetInstId(
  page: Page,
  probe: PageProbe,
  saveSuffix: string,
  tolerateBusinessError = false
): Promise<string> {
  const pending = probe.waitForApi('POST', saveSuffix)
  await page.getByRole('button', { name: '保存', exact: true }).click()
  const res = await pending
  const body = (await res.json()) as { code?: number; data?: unknown }
  if (body.code !== 0) {
    expect(
      tolerateBusinessError,
      `保存 ${saveSuffix} 返回 code=${body.code}：非文档化数据前置受限场景，按真实缺陷失败`
    ).toBe(true)
    console.warn(`[E2E-DATA-LIMIT] 保存 ${saveSuffix} code=${body.code}（隔离库缺对应流程定义）`)
    return ''
  }
  expect(res.status(), `保存 ${saveSuffix} HTTP 状态`).toBe(200)
  await expect(page.getByText('保存成功！')).toBeVisible()
  return readWfInstId(body.data)
}

/**
 * 点击「提交申请」并等待真实 POST 提交响应（用于无保存按钮的表单，如公司新闻）。
 * tolerateBusinessError=true 时容忍 code=-1 并返回空串（隔离库缺对应流程定义、
 * 前端新建态直开未带 ?wfId= 时后端 InstWfInfoServiceImpl.doAdd:170 NPE，
 * 属数据前置受限，调用方据此收尾；T-0059 参照 saveAndGetInstId 同口径）。
 */
export async function submitAndGetInstId(
  page: Page,
  probe: PageProbe,
  suffix: string,
  tolerateBusinessError = false
): Promise<string> {
  const pending = probe.waitForApi('POST', suffix)
  await page.getByRole('button', { name: '提交申请', exact: true }).click()
  // checkManTask 命中「需人工指定下一环节处理人」时弹选人窗口：选第一人后确认
  const dealMan = page.getByRole('dialog', { name: '选择人员' })
  try {
    await dealMan.waitFor({ state: 'visible', timeout: 6000 })
    await dealMan.locator('.staff-radio-item').first().click()
    await dealMan.getByRole('button', { name: '确认' }).click()
  } catch {
    // 未弹选人窗口：后端直接放行提交
  }
  const res = await pending
  const body = (await res.json()) as { code?: number; data?: unknown }
  if (body.code !== 0) {
    expect(
      tolerateBusinessError,
      `提交 ${suffix} 返回 code=${body.code}：非文档化数据前置受限场景，按真实缺陷失败`
    ).toBe(true)
    console.warn(`[E2E-DATA-LIMIT] 提交 ${suffix} code=${body.code}（隔离库缺对应流程定义）`)
    return ''
  }
  expect(res.status(), `提交 ${suffix} HTTP 状态`).toBe(200)
  return readWfInstId((body as { data?: unknown }).data)
}

/** 在建/投标项目选择弹窗：点击入口 → 等接口 code=0 → 选中第一行 → 确定 */
export async function selectFirstProject(
  page: Page,
  probe: PageProbe,
  api: { method: 'GET' | 'POST'; pathSuffix: string }
): Promise<void> {
  const pending = probe.waitForApi(api.method, api.pathSuffix)
  // 两个调用方（请款单/工程请款）入口均为占位符「点击选择项目」的只读输入框，点击冒泡至外层容器
  await page.getByPlaceholder('点击选择项目').first().click()
  const dialog = page.getByRole('dialog', { name: '选择项目' })
  await expect(dialog).toBeVisible()
  await probe.expectApiOk(await pending, `项目选择弹窗 ${api.method} ${api.pathSuffix}`)
  await dialog.locator('tbody tr').first().click()
  await dialog.getByRole('button', { name: '确定' }).click()
  await expect(dialog).toBeHidden()
}

/** 撤销清理：确认弹窗 → 等待撤销接口 code=0 → 断言成功；无撤销入口时注释登记残留 */
export async function cleanupByCancel(page: Page, probe: PageProbe, instId: string): Promise<void> {
  const cancelBtn = page.getByRole('button', { name: '撤销', exact: true })
  if (!(await cancelBtn.count())) {
    // 当前状态不提供撤销入口（isCancel 未命中）：残留 wfInstId 登记于此，供验收报告人工清理
    console.warn(`[E2E-RESIDUE] 无撤销入口，残留 wfInstId=${instId}`)
    return
  }
  const pending = probe.waitForApi('POST', '/process/inst/cancelProcess')
  await cancelBtn.click()
  const box = page.locator('.el-message-box')
  await expect(box).toBeVisible()
  await box.getByRole('button', { name: '确定' }).click()
  await probe.expectApiOk(await pending, '撤销清理 /process/inst/cancelProcess')
  await expect(page.getByText('取消成功！')).toBeVisible()
}
