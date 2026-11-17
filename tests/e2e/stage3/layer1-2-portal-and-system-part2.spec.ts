import { test, expect, type Page } from '@playwright/test'
import { hasRealCredentials, ensureStage3Session, STAGE3_SKIP_REASON } from '../helpers/authSession'
import {
  attachPageProbe,
  gotoStage3Route,
  fallbackHeading,
  type PageProbe
} from '../helpers/pageProbe'

/**
 * 路由落定断言（容忍 D15 软拦截）：mounted 时返回 true 由调用方继续页面级断言；
 * noauth 时如实断言无权限页可见与探针健康度后返回 false，严禁改写成 mounted 断言。
 */
async function expectRouteSettled(
  page: Page,
  probe: PageProbe,
  routePath: string,
  title: string
): Promise<boolean> {
  const outcome = await gotoStage3Route(page, routePath, { title })
  if (outcome === 'noauth') {
    await expect(page.getByRole('heading', { name: '抱歉，暂无访问权限' })).toBeVisible()
    await probe.expectClean({ allowCodes: [0, 2] })
    return false
  }
  expect(outcome, `${routePath} 挂载结局`).toBe('mounted')
  await expect(fallbackHeading(page)).toHaveCount(0)
  return true
}

/**
 * 经页面上下文拉取真实流程模板 ID / 流程 ID 供 /workflow 画布深测；token 仅内存读取
 * （不落盘、不打印），无数据返回空串由调用方退回「参数依赖」空态断言，严禁伪造 ID。
 */
async function fetchDiagramIds(page: Page): Promise<{ modId: string; wfId: string }> {
  return page.evaluate(async (): Promise<{ modId: string; wfId: string }> => {
    const readToken = (): string => {
      try {
        const raw = window.localStorage.getItem('_SW_PRODUCTION_token') ?? ''
        const envelope = JSON.parse(raw) as { value?: unknown }
        return typeof envelope.value === 'string' ? envelope.value : ''
      } catch {
        return ''
      }
    }
    const pickId = async (path: string, key: string): Promise<string> => {
      try {
        const res = await fetch(path, { headers: { token: readToken() } })
        const body = (await res.json()) as { code?: number; data?: unknown }
        if (body.code !== 0) return ''
        const rows = (body.data ?? {}) as { list?: unknown[] }
        const list: unknown[] = Array.isArray(body.data) ? body.data : (rows.list ?? [])
        const value = (list[0] as Record<string, unknown> | undefined)?.[key]
        return value === undefined || value === null || value === '' ? '' : String(value)
      } catch {
        return ''
      }
    }
    const [modId, wfId] = await Promise.all([
      pickId('/oa/process/mod/page?pageNo=1&pageSize=5', 'modId'),
      pickId('/oa/wf/list?state=1', 'wfId')
    ])
    return { modId, wfId }
  })
}

test.describe('阶段 3 第一、二层巡检（layer1-2-portal-and-system-part2.spec.ts）', () => {
  test.beforeEach(async ({ page, request }) => {
    test.skip(!hasRealCredentials(), STAGE3_SKIP_REASON)
    await ensureStage3Session(page, request)
  })

  // ---------- 一、系统管理：用户流程权限 2 页（T-0015 续） ----------
  test('系统管理：/system/userauth 用户流程发起权限双栏', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/system/userauth', '用户流程发起权限'))) return
    await expect(page.getByText('用户列表')).toBeVisible()
    await expect(page.getByText('系统流程【未选择用户】')).toBeVisible()
    await probe.expectClean()
  })
  test('系统管理：/system/usersearchauth 用户流程查询权限双栏', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/system/usersearchauth', '用户流程查询权限')))
      return
    await expect(page.getByText('用户列表')).toBeVisible()
    await expect(page.getByText('系统流程【未选择用户】')).toBeVisible()
    await probe.expectClean()
  })

  // ---------- 二、系统管理：字典 / 菜单 / 机构（T-0014） ----------
  test('系统管理：/system/smdict 系统字典 KEY/值双栏与点选联动', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/system/smdict', '系统字典'))) return
    await expect(page.getByPlaceholder('字典名称')).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '字典编码' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '字典值名称' })).toBeVisible()
    // 联动交互：点击左栏首个字典 KEY，右栏应加载该 KEY 的字典值分页（LI-069 空查防火墙）
    const keyRows = page.locator('.dict-panel .el-table__row')
    if ((await keyRows.count()) > 0) {
      const valApi = probe.waitForApi('GET', '/sm/dict/pageDictVal')
      await keyRows.first().click()
      await probe.expectApiOk(await valApi, '/system/smdict 字典值分页')
    }
    await probe.expectClean()
  })

  test('系统管理：/system/userdict 自定义字典双栏渲染', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/system/userdict', '自定义字典'))) return
    await expect(page.getByPlaceholder('字典名称')).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '字典值名称' })).toBeVisible()
    // 批量删除按钮仅出现在自定义字典值面板（旧 user/value/DictKeyGrid.vue 多选语义）
    await expect(page.getByRole('button', { name: '批量删除' })).toBeVisible()
    await probe.expectClean()
  })

  test('系统管理：/system/menu 系统菜单树渲染与工具栏', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/system/menu', '系统菜单'))) return
    await expect(page.getByRole('button', { name: '添加顶级' })).toBeVisible()
    await expect(page.getByRole('button', { name: '全部展开' })).toBeVisible()
    await expect(page.getByRole('button', { name: '全部折叠' })).toBeVisible()
    await expect(page.getByPlaceholder('菜单名称')).toBeVisible()
    // 虚拟根「系统菜单」：无数据时展示空态文案（旧 MenuTree.vue:136-138）
    const tree = page.locator('.el-tree')
    if ((await tree.count()) > 0) {
      await expect(tree.first()).toBeVisible()
    } else {
      await expect(page.getByText('暂无菜单数据')).toBeVisible()
    }
    await probe.expectClean()
  })

  test('系统管理：/system/org 机构部门左树右栏联动', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/system/org', '机构部门'))) return
    await expect(page.getByText('当前机构：')).toBeVisible()
    // 初始未选机构：右栏渲染下属机构列表，且操作按钮按旧 isEnabled 语义全部禁用
    await expect(page.getByRole('columnheader', { name: '机构类型' })).toBeVisible()
    await expect(page.getByRole('button', { name: '添加' })).toBeDisabled()
    // 联动交互：点击左栏首个机构节点，右栏应渲染该机构详情表并发起 /sm/org/info
    const orgNodes = page.locator('.org-tree-panel .el-tree__node')
    if ((await orgNodes.count()) > 0) {
      const infoApi = probe.waitForApi('GET', '/sm/org/info')
      await orgNodes.first().click()
      await probe.expectApiOk(await infoApi, '/system/org 机构详情')
      await expect(page.getByRole('columnheader', { name: '负责人' })).toBeVisible()
      await expect(page.getByRole('columnheader', { name: '分管领导' })).toBeVisible()
    }
    await probe.expectClean()
  })

  // ---------- 三、系统管理：企业 / 区域 / 日历 / 短信（T-0016） ----------
  test('系统管理：/system/open 企业开通列表渲染', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/system/open', '企业开通'))) return
    await expect(page.getByText('企业名称：')).toBeVisible()
    await expect(page.getByRole('button', { name: '添加' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '企业全称' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '企业管理员账号' })).toBeVisible()
    await probe.expectClean()
  })

  test('系统管理：/system/entmenu 企业菜单分配（参数依赖空态容错）', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/system/entmenu', '企业菜单分配'))) return
    // 旧代码经 vuex 传企业信息，新实现由 /system/open 跳转时以 query 携带 entId/entUserId；
    // 缺参数时应容错展示空态标题而非白屏或报错
    await expect(page.getByRole('button', { name: '返回' })).toBeVisible()
    await expect(page.getByText('系统菜单【未获取到企业管理员用户】')).toBeVisible()
    await expect(page.getByText('暂无菜单数据')).toBeVisible()
    await expect(page.getByRole('button', { name: '保存' })).toBeDisabled()
    await probe.expectClean()
  })

  test('系统管理：/system/area 地域管理懒加载树渲染', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/system/area', '地域管理'))) return
    await expect(page.getByRole('button', { name: '添加顶级' })).toBeVisible()
    await expect(page.getByRole('button', { name: '刷新' })).toBeVisible()
    // 懒加载根节点：有省份数据时展示「系统区域」，无数据时展示空态文案（旧 Area.vue:118）；
    // Element Plus 2.x 的树节点类名为 .el-tree-node（非 Element UI 的 .el-tree__node）
    const rootNode = page.locator('.tree-card .tree-node-label').first()
    if ((await rootNode.count()) > 0) {
      await expect(rootNode).toHaveText(/系统区域|区域管理【尚未配置】/)
    } else {
      await expect(page.getByText('区域管理【尚未配置】')).toBeVisible()
    }
    await probe.expectClean()
  })

  test('系统管理：/system/sysCalendar 系统日历全年 12 个月网格渲染', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/system/sysCalendar', '系统日历'))) return
    await expect(page.getByRole('button', { name: '工作时间设置' })).toBeVisible()
    await expect(page.getByText(/当前工作时间模式：/)).toBeVisible()
    // 无变更时「保存设置」禁用；全年 12 个月卡片与首个月首个日期格子应渲染
    await expect(page.getByRole('button', { name: '保存设置' })).toBeDisabled()
    await expect(page.locator('.month-card')).toHaveCount(12)
    await expect(page.locator('.day-cell').first()).toBeVisible()
    await probe.expectClean()
  })

  test('系统管理：/system/sms 短信配置列表与新增弹窗开合', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/system/sms', '短信配置'))) return
    await expect(page.getByText('短信类型：')).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '姓名' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '部门' })).toBeVisible()
    // 新增弹窗交互：打开后可见且可关闭（Sms 弹窗标题「新增短信人员」）
    await page.getByRole('button', { name: '添加' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(page.getByRole('heading', { name: '新增短信人员' })).toBeVisible()
    await page.getByRole('button', { name: '取消' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
    await probe.expectClean()
  })

  // ---------- 四、系统管理：日志 / 文件审计 / 开标人员（T-0017） ----------
  test('系统管理：/system/log 系统日志查询栏与表格渲染', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/system/log', '系统日志'))) return
    await expect(page.getByText('日志类型：')).toBeVisible()
    await expect(page.getByText('操作人：')).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '日志内容' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: 'IP地址' })).toBeVisible()
    await probe.expectClean()
  })

  test('系统管理：/system/FileOperationRecord 文件操作记录查询栏与表格渲染', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/system/FileOperationRecord', '文件操作记录')))
      return
    await expect(page.getByText('操作类型：')).toBeVisible()
    await expect(page.getByText('客户端：')).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '用户名' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '文件名' })).toBeVisible()
    await probe.expectClean()
  })

  test('系统管理：/system/FileAccessReqRecord 文件权限申请记录列表渲染', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/system/FileAccessReqRecord', '文件权限申请记录')))
      return
    // LI-077：页面标题由视图内 h2 提供（旧代码 caption 误复制为「文件操作日志」）
    await expect(page.getByRole('heading', { name: '文件访问请求记录' })).toBeVisible()
    await expect(page.getByText('请求人姓名：')).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '请求状态' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '处理人' })).toBeVisible()
    await probe.expectClean()
  })

  test('系统管理：/system/bidopen 开标人员查询与新增弹窗选人回显', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/system/bidopen', '开标人员管理'))) return
    await expect(page.getByText('是否总公司：')).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '开标人员姓名' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '是否为总公司' })).toBeVisible()
    // 新增弹窗：打开即拉取员工信息库分页（GET /staff/base/page，委托 pageStaffApi；旧 UserGrid.vue:51-58 同源），且可关闭
    const staffApi = probe.waitForApi('GET', '/staff/base/page')
    await page.getByRole('button', { name: '添加' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(page.getByRole('heading', { name: '新增开标人员' })).toBeVisible()
    await probe.expectApiOk(await staffApi, '/system/bidopen 新增弹窗员工分页')
    // 选人回显：切到「开标人员信息库」页签，点首行「选择」应回填员工姓名（无数据时跳过回显断言）
    await page.getByRole('tab', { name: '开标人员信息库' }).click()
    const pickButtons = page.getByRole('button', { name: '选择' })
    if ((await pickButtons.count()) > 0) {
      const staffName = ((await page.locator('.staff-name').first().textContent()) ?? '').trim()
      await pickButtons.first().click()
      await expect(page.locator('.staff-picker input')).toHaveValue(staffName)
    }
    await page.getByRole('button', { name: '取消' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
    await probe.expectClean()
  })

  // ---------- 五、流程引擎配置（二）：环节 / 模板 / 应用 / 规则组 / 流程图（T-0019） ----------
  test('流程引擎配置：/flow/tache 环节配置列表渲染', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/flow/tache', '环节配置'))) return
    await expect(page.getByText('环节名称：')).toBeVisible()
    await expect(page.getByRole('button', { name: '添加' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '环节名称' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '环节简介' })).toBeVisible()
    await probe.expectClean()
  })

  test('流程引擎配置：/flow/procmod 流程模板列表与「绘制流程」画布页签', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/flow/procmod', '流程模板'))) return
    await expect(page.getByRole('tab', { name: '流程模板' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '模板名称' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '模板描述' })).toBeVisible()
    // 未选模板时「流程绘制」页签禁用（el-tabs 以 is-disabled 类表达，无 aria-disabled）
    const drawTab = page.getByRole('tab', { name: '流程绘制' })
    await expect(drawTab).toHaveClass(/is-disabled/)
    // 交互：点首行「绘制流程」应启用绘制页签并挂载设计器画布（无模板数据时仅断言禁用态）
    const drawButtons = page.getByRole('button', { name: '绘制流程' })
    if ((await drawButtons.count()) > 0) {
      await drawButtons.first().click()
      await expect(drawTab).not.toHaveClass(/is-disabled/)
      await expect(drawTab).toHaveClass(/is-active/)
      await expect(page.locator('.designer-canvas')).toBeVisible()
      await expect(page.getByText('节点工具箱')).toBeVisible()
    }
    await probe.expectClean()
  })

  test('流程引擎配置：/flow/apply 流程应用配置三页签与配置说明弹窗', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/flow/apply', '流程应用'))) return
    await expect(page.getByRole('heading', { name: '流程应用配置' })).toBeVisible()
    await expect(page.getByRole('tab', { name: '流程模板配置' })).toBeVisible()
    await expect(page.getByRole('tab', { name: '调度规则配置' })).toBeVisible()
    await expect(page.getByRole('tab', { name: '规则组配置' })).toBeVisible()
    await expect(page.getByText('流程名称：')).toBeVisible()
    // 配置说明弹窗：打开后可见，点「我知道了」应关闭
    // [DEFECT-04] OaDialog.onConfirm 仅发 confirm 事件不置 visible=false（OaDialog.vue:57-59），
    // FlowApplyView 只绑 v-model 未处理 @confirm， informational 弹窗无法经确认键关闭（只能点 X）。
    // 真机实测：点击「我知道了」后弹窗仍可见。保留精确复现断言，待修复后本标注一并移除。
    test.fail(true, '[DEFECT-04] OaDialog 确认键不关闭弹窗：onConfirm 未置 visible=false')
    await page.getByRole('button', { name: '配置说明' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(page.getByRole('heading', { name: '配置说明' })).toBeVisible()
    await page.getByRole('button', { name: '我知道了' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
    await probe.expectClean()
  })

  test('流程引擎配置：/flow/manage/ruleGroup 规则组与虚拟部门双页签', async ({ page }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/flow/manage/ruleGroup', '流程规则组'))) return
    await expect(page.getByRole('tab', { name: '规则组' })).toBeVisible()
    // 页签交互：切到「虚拟部门」后渲染虚拟部门表格（旧 VirtualOrgGrid 同源）
    await page.getByRole('tab', { name: '虚拟部门' }).click()
    await expect(page.getByRole('columnheader', { name: '部门名称' })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: '部门编码' })).toBeVisible()
    await expect(page.getByRole('button', { name: '添加' })).toBeVisible()
    await probe.expectClean()
  })

  test('流程引擎配置：/workflow 根路由重定向至 /workflow/wfdraw', async ({ page }) => {
    const probe = attachPageProbe(page)
    // 旧 router/workflow/index.js:5-14：/workflow 重定向至 /workflow/wfdraw；
    // redirect 记录不适用 gotoStage3Route 的目标 URL 判定，改为按落点分流断言
    await page.goto('/#/workflow')
    await page.waitForURL(/#\/workflow\/wfdraw|#\/auth\/noauth/i, { timeout: 20000 })
    if (/#\/auth\/noauth/.test(page.url())) {
      await expect(page.getByRole('heading', { name: '抱歉，暂无访问权限' })).toBeVisible()
      await probe.expectClean({ allowCodes: [0, 2] })
      return
    }
    await expect(page).toHaveURL(/#\/workflow\/wfdraw/i)
    await expect(page).toHaveTitle(/绘制模板 \| .+ · 协同办公平台/)
    await expect(page.getByRole('heading', { name: '绘制模板' })).toBeVisible()
    await probe.expectClean()
  })

  test('流程引擎配置：/workflow/wfdraw 模板绘制画布渲染（modId 参数依赖）', async ({ page }) => {
    const probe = attachPageProbe(page)
    // 先按「参数依赖」口径验证无 modId 时的空态容错（旧页面为硬编码演示桩，新页面严禁硬编码模板 ID）
    if (!(await expectRouteSettled(page, probe, '/workflow/wfdraw', '绘制模板'))) return
    await expect(page.getByRole('heading', { name: '绘制模板' })).toBeVisible()
    await expect(page.getByText(/未获取到流程模板参数/)).toBeVisible()
    // 携带真实 modId 深测画布：无模板数据时保持上面的空态断言，严禁伪造 ID
    const { modId } = await fetchDiagramIds(page)
    if (modId) {
      await page.goto(`/#/workflow/wfdraw?modId=${encodeURIComponent(modId)}`)
      await expect(page).toHaveTitle(/绘制模板 \| .+ · 协同办公平台/)
      await expect(page.locator('.designer-canvas')).toBeVisible()
      await expect(page.getByText('节点工具箱')).toBeVisible()
      await expect(page.getByRole('button', { name: '保存流程设计图' })).toBeVisible()
    }
    await probe.expectClean()
  })

  test('流程引擎配置：/workflow/wfshow 模板展示画布渲染（wfId/modId 参数依赖）', async ({
    page
  }) => {
    const probe = attachPageProbe(page)
    if (!(await expectRouteSettled(page, probe, '/workflow/wfshow', '模板展示'))) return
    await expect(page.getByRole('heading', { name: '模板展示' })).toBeVisible()
    await expect(page.getByText(/未获取到流程参数/)).toBeVisible()
    // 携带真实 wfId（优先）/ modId 深测画布：有节点则断言画布，无节点则断言空态文案
    const { modId, wfId } = await fetchDiagramIds(page)
    const idParam = wfId
      ? `wfId=${encodeURIComponent(wfId)}`
      : modId
        ? `modId=${encodeURIComponent(modId)}`
        : ''
    if (idParam) {
      await page.goto(`/#/workflow/wfshow?${idParam}`)
      await expect(page.locator('.preview-canvas-scroll')).toBeVisible()
      const canvas = page.locator('.preview-canvas')
      if ((await canvas.count()) > 0) {
        await expect(canvas).toBeVisible()
      } else {
        await expect(page.getByText('暂无流程图数据')).toBeVisible()
      }
    }
    await probe.expectClean()
  })
})
