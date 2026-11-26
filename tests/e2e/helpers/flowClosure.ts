/**
 * T-0056 第四层流程表单写库闭环共享助手（layer4-flow-write-closure[-part2].spec.ts 共用）
 * 依据：docs/tasks/T-0056.md §2.2（Subagent D 分片）
 * 从原单文件 spec 抽取（单文件 ≤ 400 行自律规范），仅本目录写库闭环用例使用。
 * T-0060 升级：openNewForm 经 /oa/wf/listCateWf 解析真实 wfId 后以 ?wfId= 打开新建页。
 */

import { existsSync, readFileSync } from 'node:fs'
import { expect, type Locator, type Page } from '@playwright/test'
import { AUTH_STATE_FILE, STORAGE_PREFIX } from './authSession'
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

/**
 * 路由路径规范化：小写、去首尾斜杠、去 hash 前缀与 query，用于与 listCateWf 的
 * baseUrl 做忽略大小写的等值匹配（对齐旧前端 buildFlowLaunchPath 的 baseUrl 口径）。
 */
function normalizeRoutePath(path: string): string {
  return path
    .toLowerCase()
    .trim()
    .replace(/^#/, '')
    .replace(/[?#].*$/, '')
    .replace(/^\/+|\/+$/g, '')
}

/**
 * 优先从当前 page 同源文档的 localStorage 读取 `_SW_PRODUCTION_token` 信封值（MF-3 多角色隔离）。
 * 页面未导航至同源文档或未播种时返回空串，由调用方回退至磁盘缓存。
 * token 仅在内存中流转，严禁打印或写入报告。
 */
async function readPageSessionToken(page: Page): Promise<string> {
  try {
    if (!/^https?:\/\//i.test(page.url())) return ''
    return await page.evaluate((storageKey) => {
      const raw = window.localStorage.getItem(storageKey)
      if (!raw) return ''
      try {
        const parsed = JSON.parse(raw) as {
          value?: unknown
          expires?: unknown
          time?: unknown
        } | null
        if (!parsed || typeof parsed !== 'object') return ''
        if (
          typeof parsed.time === 'number' &&
          typeof parsed.expires === 'number' &&
          Date.now() - parsed.time >= parsed.expires
        ) {
          return ''
        }
        return typeof parsed.value === 'string' ? parsed.value.trim() : ''
      } catch {
        return ''
      }
    }, `${STORAGE_PREFIX}token`)
  } catch {
    return ''
  }
}

/**
 * 读取 authSession 磁盘会话缓存中的 token（tests/e2e/helpers/authSession.ts 写入）。
 * token 仅经内存传递至请求头，严禁打印、严禁写入任何报告。
 */
function readCachedSessionToken(): string {
  try {
    if (!existsSync(AUTH_STATE_FILE)) return ''
    const parsed = JSON.parse(readFileSync(AUTH_STATE_FILE, 'utf8')) as { token?: unknown }
    return typeof parsed.token === 'string' ? parsed.token.trim() : ''
  } catch {
    return ''
  }
}

/** listCateWf 响应中的流程定义项（仅取映射所需字段） */
interface CateWfGroupLike {
  wfInfos?: Array<{ wfId?: unknown; baseUrl?: unknown }>
}

/** 按 token 隔离的流程路由映射缓存（MF-3：仅缓存非空映射，避免冷启动空映射污染） */
const wfIdMapCacheByToken = new Map<string, Map<string, string>>()

/**
 * 经 GET /oa/wf/listCateWf?wfFlag=0 构建「路由路径 → wfId」映射。
 * 优先使用当前 page localStorage 中的 `_SW_PRODUCTION_token`（适配多角色隔离 BrowserContext），
 * 未就绪时回退至 AUTH_STATE_FILE；缓存按 token 字符串隔离且仅写入非空映射。
 * 任何失败都降级为空映射（调用方保持原无参打开），严禁伪造数据。
 */
export async function loadFlowWfIdMap(page: Page): Promise<Map<string, string>> {
  const token = (await readPageSessionToken(page)) || readCachedSessionToken()
  if (!token) return new Map<string, string>()

  const cached = wfIdMapCacheByToken.get(token)
  if (cached) return cached

  const map = new Map<string, string>()
  try {
    const res = await page.request.get('/oa/wf/listCateWf?wfFlag=0', { headers: { token } })
    if (res.ok()) {
      const body = (await res.json()) as { code?: number; data?: CateWfGroupLike[] }
      if (body.code === 0 && Array.isArray(body.data)) {
        for (const group of body.data) {
          for (const wf of group?.wfInfos ?? []) {
            const baseUrl = typeof wf.baseUrl === 'string' ? wf.baseUrl : ''
            const wfId = wf.wfId
            if (baseUrl && (typeof wfId === 'string' || typeof wfId === 'number')) {
              map.set(normalizeRoutePath(baseUrl), String(wfId))
            }
          }
        }
      }
    }
  } catch {
    // 解析失败：降级为空映射，按无参打开兼容分支收尾
  }

  if (map.size > 0) {
    wfIdMapCacheByToken.set(token, map)
  }
  return map
}

/**
 * 解析指定路由对应的真实 wfId；隔离库无该表单流程定义（或账号无发起授权）时返回空串。
 */
export async function resolveFormWfId(page: Page, routePath: string): Promise<string> {
  const map = await loadFlowWfIdMap(page)
  const wfId = map.get(normalizeRoutePath(routePath)) ?? ''
  if (wfId) {
    console.log(`[E2E-WFID] ${routePath} → wfId=${wfId}（listCateWf 解析）`)
  } else {
    console.warn(`[E2E-DATA-LIMIT] ${routePath} 未解析到 wfId（隔离库无流程定义或无发起授权）`)
  }
  return wfId
}

/** 当前 URL 是否处于应用内 hash 路由（非 about:blank / 外部文档） */
function isInAppRoute(page: Page): boolean {
  return /#\/(?!auth\/).+/.test(page.url())
}

/**
 * 保证页面处于应用内路由：新建表单前若页面不在应用内（如 /flow/news 提交成功后
 * navigateBack 退回 about:blank），先经中继页 /#/flow/new 进入应用。
 * 这样表单页背后恒有应用内历史条目，提交/撤销成功后的 navigateBack() 只在应用内
 * 跳转（同文档 hash 变化），响应体与「取消成功！」提示不随文档卸载丢失
 * （真机实测：跨文档跳转时 Network.getResponseBody 失效、卸载期读 localStorage
 * 还会抛 SecurityError pageerror）。
 */
async function ensureInAppRoute(page: Page): Promise<void> {
  if (isInAppRoute(page)) return
  await page.goto('/#/flow/new')
  // 必须等中继页初始路由导航落定再继续：应用启动时的初始导航是异步的
  // （守卫可能先补拉会话），若在落定前改写 hash，初始导航完成时会把路由
  // 覆盖回中继页（真机实测：目标页 25s 未落定且 URL 停在中继页）。
  await page.waitForSelector('.flow-category-launch-grid', { timeout: 25000 })
}

/** 打开新建态流程表单并断言挂载与创建人默认值口径；noauth（账号菜单未授权）时返回 false */
export async function openNewForm(page: Page, path: string, title: string): Promise<boolean> {
  // T-0060：像真实用户从 /flow/new 点击发起一样先解析真实 wfId，再以
  // buildFlowLaunchPath 同口径 `?wfId=<真实ID>&tacheCode=wfApply` 打开新建页，
  // 规避后端 InstWfInfoServiceImpl.doAdd 对 defWfInfo=null 的 NPE（T-0059 实测）；
  // 未解析到 wfId（如 stay）时保持原无参打开，由调用方走数据前置受限分支。
  await ensureInAppRoute(page)
  const wfId = await resolveFormWfId(page, path)
  const launchPath = wfId ? `${path}?wfId=${wfId}&tacheCode=wfApply` : path
  const outcome = await gotoStage3Route(page, launchPath, { title })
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
  const target = `${path}?wfInstId=${id}`
  const outcome = await gotoStage3Route(page, target, { title })
  expect(outcome, `${path} 保存后按 wfInstId 重新打开详情页`).toBe('mounted')
  // T-0060：hash 仅 query 变化时 Vue Router 复用组件实例（onMounted 不重跑、
  // init() 不重跑），此时页面显示的仍是保存前的内存态，"读回断言"名不副实
  // （真机实测佐证：财务费用类表单因此态未重新初始化，撤销请求 wfInstId 为空）。
  // 整页刷新强制重新挂载并重跑 init()，使读回断言真正验证数据库落库结果。
  await page.reload()
  const deadline = Date.now() + 25000
  let settled = false
  while (Date.now() < deadline) {
    const url = page.url()
    if (/#\/auth\/noauth/.test(url)) {
      throw new Error(`${target} 刷新后被拦截至无权限页（系统性失败）`)
    }
    if (/#\/auth\/login/.test(url)) {
      throw new Error(`${target} 刷新后会话失效被弹回登录页（系统性失败）`)
    }
    if ((await page.title()).includes(title) && (await page.locator('.flow-shell').count()) > 0) {
      settled = true
      break
    }
    await page.waitForTimeout(150)
  }
  expect(settled, `${target} 刷新后 25s 内未重新落定（标题/流程外壳未就绪）`).toBe(true)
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
  const selectTrigger = cell(page, label).locator('.el-select').first()
  await selectTrigger.click()
  // 优先按 combobox aria-controls 精确锁定本次触发器的 listbox，避免命中上一轮退场动画中的 .el-select-dropdown
  const controlsId = await selectTrigger
    .locator('[role="combobox"]')
    .first()
    .getAttribute('aria-controls')
  const dropdown = controlsId
    ? page.locator(`#${controlsId}`)
    : page.locator('.el-select-dropdown:visible').last()
  await expect(dropdown, `${label} 下拉面板应展开`).toBeVisible()
  const options = dropdown.getByRole('option')
  await expect(options.first(), `${label} 下拉应有可选项`).toBeVisible()
  await (optionLabel ? options.filter({ hasText: optionLabel }).first() : options.first()).click()
  // 等待下拉完全收起，防止残余退场动画浮层遮挡或干扰后续字段操作
  await expect(page.locator('.el-select-dropdown:visible')).toHaveCount(0, { timeout: 5000 })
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
 * tolerateBusinessError=true 时容忍 code=-1 并返回空串（T-0060 起 openNewForm 已携带
 * 真实 ?wfId=，此时 code=-1 仅表示隔离库确无该表单 def_wf_info 定义致后端 doAdd NPE，
 * 属数据前置受限，报告 §六 单列；调用方据此收尾）。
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
 * tolerateBusinessError=true 时容忍 code=-1 并返回空串（T-0060 起 openNewForm 已携带
 * 真实 ?wfId=，此时 code=-1 仅表示隔离库确无该表单 def_wf_info 定义致后端
 * InstWfInfoServiceImpl.doAdd NPE，属数据前置受限，调用方据此收尾；
 * T-0059 参照 saveAndGetInstId 同口径）。
 */
export async function submitAndGetInstId(
  page: Page,
  probe: PageProbe,
  suffix: string,
  tolerateBusinessError = false
): Promise<string> {
  // T-0060：提交成功后前端立即 navigateBack() 跳离表单页
  // （useFlowActionController.submitProcess），响应体随跳转失效
  // （真机实测 /flow/news：Network.getResponseBody "No resource with
  // given identifier found"，先于跳转读取仍会输在竞态）。
  // 改用 page.route 拦截提交请求：由测试侧先读响应体、再原样 fulfill 给页面，
  // 页面行为与真实提交完全一致，wfInstId 获取与跳转彻底解耦。
  let captured: { code?: number; data?: unknown } | null = null
  const suffixPattern = new RegExp(`${suffix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\?|$)`)
  await page.route(suffixPattern, async (route) => {
    const response = await route.fetch()
    captured = (await response.json().catch(() => null)) as { code?: number; data?: unknown } | null
    await route.fulfill({ response })
  })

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
  // 回调内赋值的变量不被控制流分析跟踪（TS 仍窄为 null），显式断言读取类型
  const body = captured as { code?: number; data?: unknown } | null
  if (!body) {
    // 拦截读取失败：按真实缺陷失败，严禁伪造闭环
    expect(res.status(), `提交 ${suffix} HTTP 状态`).toBe(200)
    throw new Error(`提交 ${suffix} 响应体读取失败（已脱敏）`)
  }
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

/** 撤销清理：确认弹窗 → 等待撤销接口 code=0 → 断言成功；无撤销入口或接口失败时登记残留 */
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
  const res = await pending
  const body = (await res.json().catch(() => null)) as { code?: number } | null
  if (!body || body.code !== 0) {
    // 撤销接口未返回 code=0：先登记残留 wfInstId 供人工清理，再由 expectApiOk 按真实缺陷失败
    console.warn(`[E2E-RESIDUE] 撤销接口 code=${body?.code ?? 'N/A'}，残留 wfInstId=${instId}`)
  }
  await probe.expectApiOk(res, '撤销清理 /process/inst/cancelProcess')
  await expect(page.getByText('取消成功！')).toBeVisible()
}
