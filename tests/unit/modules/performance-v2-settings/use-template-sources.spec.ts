/**
 * T-0041 设计器「选择来源」composable 单测（返工缺陷 B4 / G8）。
 *
 * 对照旧 `src/views/performance/v2/templates/TemplateEditor.vue`（只读参照
 * 76d3468 基准）：
 * - B4：周期注入与自动加载部门（:1314-1319 的 `!presetMode` 守卫；
 *   :1360-1376 同部门查询对无部门/无周期 fail-closed）
 * - G8：打开面板重置口径（:1306-1320：tab 归位、清三个错误、重载母版、
 *   懒加载部门树）；watch 切 tab/切 org 递增 sourceDetailSeq 并重置
 *   sourceDeptPage（:554-561）
 * - 不回归：母版/同部门注入前消毒与确认框流程（:1428-1515）
 */
import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { useTemplateSources } from '@/modules/performance-v2-settings/composables/useTemplateSources'
import type {
  SourceDeptApi,
  UseTemplateSourcesOptions
} from '@/modules/performance-v2-settings/composables/useTemplateSources'

/** 页面周期（旧 period prop 的等价形态） */
const PERIOD = { periodType: 'MONTHLY', periodKey: '2026-08' }

/** 母版列表查询参数（断言用投影） */
interface PresetListParams {
  status?: string
  name?: string
  page?: number
  pageSize?: number
}

/** 同部门列表查询参数（断言用投影） */
interface DeptListParams {
  orgId: string | number
  periodType: string
  periodKey: string
  name?: string
  page?: number
  pageSize?: number
}

/** 同部门详情查询参数（断言用投影） */
interface DeptGetParams {
  orgId: string | number
  periodType: string
  periodKey: string
  versionId: string | number
}

/** 消毒后的文档投影（断言用） */
interface InjectedDoc {
  widgetList: Array<{ id?: string; options?: Record<string, unknown> }>
}

/** 来源文档：含一个可运行回填值，用于断言注入前消毒仍生效 */
function sourceDocument(label: string): unknown {
  return {
    formConfig: {},
    widgetList: [
      { id: 'staffInfo', type: 'static-text', options: { name: 'staffInfo', textContent: '' } },
      {
        id: 'input_kpi',
        type: 'input',
        options: { name: 'kpi_value', defaultValue: label, placeholder: '请输入' }
      }
    ]
  }
}

/** 母版来源行 */
function presetRow(status = 'ENABLED'): Record<string, unknown> {
  return { presetId: 8, name: '母版A', status }
}

/** 同部门来源行（enabledVersionId 必须精确回传） */
function deptRow(): Record<string, unknown> {
  return {
    templateRootId: 5,
    name: '同部门模板',
    orgId: 11,
    orgName: '研发部',
    enabledVersionId: 90
  }
}

/** 组装被测 composable（api/message/confirm 全注入，不连后端） */
function harness(
  options: {
    presetListData?: unknown
    deptListData?: unknown
    presetDetail?: unknown
    deptDetail?: unknown
    deptGet?: SourceDeptApi['get']
    failPresetList?: boolean
    /** getPeriod 注入值；不传表示不注入该选项 */
    period?: { periodType: string; periodKey: string } | null
    /** isPresetMode 注入值；不传表示不注入该选项 */
    presetMode?: boolean
    /** 确认框取消 */
    rejectConfirm?: boolean
  } = {}
) {
  const message = { success: vi.fn(), error: vi.fn() }
  // 用 vi.fn 泛型声明入参形状：`vi.fn(async () => ...)` 的 mock.calls 会被推断为
  // 空元组，之后 `confirmFn.mock.calls[0][0]` 报 TS2493（空元组无第 0 元素）。
  // 实现体不接收入参，规避 no-unused-vars。
  const confirmFn = vi.fn<
    (message: string, title: string, options?: Record<string, unknown>) => Promise<unknown>
  >(async () => {
    if (options.rejectConfirm) throw new Error('cancel')
    return undefined
  })
  const presetListCalls: PresetListParams[] = []
  const presetList = vi.fn(async (params: PresetListParams) => {
    presetListCalls.push(params)
    if (options.failPresetList) throw new Error('boom')
    return (options.presetListData ?? {
      items: [presetRow()],
      total: 1
    }) as never
  })
  const presetGet = vi.fn(
    async () =>
      (options.presetDetail ?? {
        presetId: 8,
        name: '母版A',
        status: 'ENABLED',
        templateDocument: sourceDocument('母版')
      }) as never
  )
  const deptListCalls: DeptListParams[] = []
  const deptList = vi.fn(async (params: DeptListParams) => {
    deptListCalls.push(params)
    return (options.deptListData ?? { items: [deptRow()], total: 1 }) as never
  })
  const deptGetCalls: Array<{ templateRootId: string | number; params: DeptGetParams }> = []
  const deptGet = vi.fn(async (templateRootId: string | number, params: DeptGetParams) => {
    deptGetCalls.push({ templateRootId, params })
    if (options.deptGet) return (await options.deptGet(templateRootId, params)) as never
    return (options.deptDetail ?? {
      templateRootId: 5,
      name: '同部门模板',
      orgName: '研发部',
      templateDocument: sourceDocument('同部门')
    }) as never
  })
  const orgTree = vi.fn(async () => [{ orgId: '11', orgName: '研发部', children: [] }])
  const onInject = vi.fn()
  const sourcesOptions: UseTemplateSourcesOptions = {
    presetApi: { list: presetList, get: presetGet },
    deptApi: { list: deptList, get: deptGet, orgTree },
    message,
    confirm: confirmFn,
    onInject
  }
  if (options.period !== undefined) sourcesOptions.getPeriod = () => options.period ?? null
  if (options.presetMode !== undefined) {
    sourcesOptions.isPresetMode = () => options.presetMode === true
  }
  const sources = useTemplateSources(sourcesOptions)
  return {
    sources,
    message,
    confirmFn,
    presetListCalls,
    presetGet,
    deptListCalls,
    deptGetCalls,
    orgTree,
    onInject
  }
}

describe('B4 周期注入（setPeriod → 同部门查询链路）', () => {
  it('setPeriod 注入后同部门查询带 periodType/periodKey', async () => {
    const h = harness()
    h.sources.setPeriod(PERIOD)
    h.sources.selectedOrgId.value = 11
    h.sources.loadDepartments(true)
    await flushPromises()
    expect(h.deptListCalls).toHaveLength(1)
    expect(h.deptListCalls[0]).toEqual({
      orgId: 11,
      periodType: 'MONTHLY',
      periodKey: '2026-08',
      page: 1,
      pageSize: 10
    })
    expect(h.sources.deptItems.value).toHaveLength(1)
    expect(h.sources.deptTotal.value).toBe(1)
  })

  it('未注入周期：不发请求、列表为空且给出可读原因', async () => {
    const h = harness()
    h.sources.selectedOrgId.value = 11
    h.sources.loadDepartments(true)
    await flushPromises()
    expect(h.deptListCalls).toHaveLength(0)
    expect(h.sources.deptItems.value).toEqual([])
    expect(h.sources.deptTotal.value).toBe(0)
    expect(h.sources.deptError.value).toBe('当前周期不可用，无法读取同部门模板')
  })

  it('未选部门：不发请求，绝不推断部门', async () => {
    const h = harness()
    h.sources.setPeriod(PERIOD)
    h.sources.loadDepartments(true)
    await flushPromises()
    expect(h.deptListCalls).toHaveLength(0)
  })

  it('open() 以打开时的页面周期注入，员工上下文入口自动加载部门', async () => {
    const h = harness({ period: PERIOD })
    h.sources.setSourceOrgContext(11, '研发部')
    h.sources.open()
    await flushPromises()
    expect(h.deptListCalls).toHaveLength(1)
    expect(h.deptListCalls[0]).toEqual({
      orgId: 11,
      periodType: 'MONTHLY',
      periodKey: '2026-08',
      page: 1,
      pageSize: 10
    })
  })

  it('open() 时页面无周期：员工上下文入口也不发部门侧请求', async () => {
    const h = harness({ period: null })
    h.sources.setSourceOrgContext(11, '研发部')
    h.sources.open()
    await flushPromises()
    expect(h.deptListCalls).toHaveLength(0)
    expect(h.sources.deptError.value).toBe('当前周期不可用，无法读取同部门模板')
  })
})

describe('G8 打开面板与切换 org 的重置/竞态纪律', () => {
  it('open() 重置 activeTab 为 preset、清空三个错误并重载母版列表', async () => {
    const h = harness({ period: PERIOD })
    h.sources.switchTab('dept')
    h.sources.presetError.value = '母版错误'
    h.sources.deptError.value = '部门错误'
    h.sources.detailError.value = '详情错误'
    h.sources.open()
    expect(h.sources.activeTab.value).toBe('preset')
    expect(h.sources.presetError.value).toBeNull()
    expect(h.sources.deptError.value).toBeNull()
    expect(h.sources.detailError.value).toBeNull()
    expect(h.sources.visible.value).toBe(true)
    expect(h.presetListCalls).toHaveLength(1)
    await flushPromises()
    expect(h.sources.presetItems.value).toHaveLength(1)
  })

  it('母版（preset）模式：只加载母版，不发任何部门侧请求', async () => {
    const h = harness({ period: PERIOD, presetMode: true })
    h.sources.setSourceOrgContext(11, '研发部')
    h.sources.open()
    await flushPromises()
    expect(h.presetListCalls).toHaveLength(1)
    expect(h.deptListCalls).toHaveLength(0)
    expect(h.orgTree).not.toHaveBeenCalled()
  })

  it('模板模式 + 员工部门上下文：打开即按当前部门加载同部门列表', async () => {
    const h = harness({ period: PERIOD })
    h.sources.setSourceOrgContext(11, '研发部')
    h.sources.open()
    await flushPromises()
    expect(h.deptListCalls).toHaveLength(1)
    expect(h.deptListCalls[0]).toMatchObject({ orgId: 11 })
    // 员工上下文入口不需要部门树
    expect(h.orgTree).not.toHaveBeenCalled()
  })

  it('模板模式 + 无员工上下文：懒加载部门树，未选部门不发列表请求且不重复加载', async () => {
    const h = harness({ period: PERIOD })
    h.sources.open()
    await flushPromises()
    expect(h.orgTree).toHaveBeenCalledTimes(1)
    expect(h.deptListCalls).toHaveLength(0)
    h.sources.close()
    h.sources.open()
    await flushPromises()
    expect(h.orgTree).toHaveBeenCalledTimes(1)
    expect(h.deptListCalls).toHaveLength(0)
  })

  it('切换 org 递增 detailSeq：迟到的在途详情响应绝不注入', async () => {
    // 用对象承载 resolve：直接 `let resolveFirst: (v) => void | null` 会在闭包
    // 赋值后仍被 TS 窄化为 null，调用处报 TS2349（never 不可调用）
    const pending: { resolve: ((value: unknown) => void) | null } = { resolve: null }
    const deptGet = vi.fn(async () => {
      // 第一次详情请求挂起不返回，用于制造在途响应
      if (deptGet.mock.calls.length === 1) {
        return new Promise((resolve) => {
          pending.resolve = resolve
        }) as never
      }
      return {
        templateRootId: 5,
        name: '同部门模板',
        orgName: '研发二部',
        templateDocument: sourceDocument('第二次')
      } as never
    })
    const h = harness({ period: PERIOD, deptGet })
    h.sources.open()
    await flushPromises()
    h.sources.selectedOrgId.value = 11
    // 第一次详情请求：发起后挂起不返回
    const first = h.sources.useDept(deptRow() as never)
    await flushPromises()
    expect(h.deptGetCalls).toHaveLength(1)
    expect(h.deptGetCalls[0].params).toMatchObject({
      orgId: 11,
      periodType: 'MONTHLY',
      periodKey: '2026-08',
      versionId: 90
    })
    // 切 org：在途详情立即失效 + 部门分页归 1 + 按新部门重载列表
    h.sources.deptPage.value = 3
    h.sources.changeOrg(22)
    expect(h.sources.deptPage.value).toBe(1)
    await flushPromises()
    expect(h.deptListCalls).toHaveLength(1)
    expect(h.deptListCalls[0]).toMatchObject({ orgId: 22 })
    // 迟到的第一次响应：不注入、不弹确认、不落错误
    pending.resolve?.({
      templateRootId: 5,
      name: '同部门模板',
      orgName: '研发部',
      templateDocument: sourceDocument('第一次')
    })
    await first
    await flushPromises()
    expect(h.confirmFn).not.toHaveBeenCalled()
    expect(h.onInject).not.toHaveBeenCalled()
    expect(h.sources.detailError.value).toBeNull()
    // 第二次详情请求：最新响应正常注入
    await h.sources.useDept(deptRow() as never)
    await flushPromises()
    expect(h.deptGetCalls).toHaveLength(2)
    expect(h.deptGetCalls[1].params).toMatchObject({ orgId: 22 })
    expect(h.confirmFn).toHaveBeenCalledTimes(1)
    expect(h.onInject).toHaveBeenCalledTimes(1)
    expect(h.sources.visible.value).toBe(false)
  })

  it('切换 org 在母版模式下不发部门侧请求', async () => {
    const h = harness({ period: PERIOD, presetMode: true })
    h.sources.open()
    await flushPromises()
    h.sources.changeOrg(22)
    await flushPromises()
    expect(h.deptListCalls).toHaveLength(0)
  })
})

describe('注入前消毒与确认框（既有语义不回归）', () => {
  it('母版来源：确认后注入消毒副本，可运行回填值被清空', async () => {
    const h = harness({ period: PERIOD })
    h.sources.open()
    await flushPromises()
    await h.sources.usePreset(presetRow() as never)
    await flushPromises()
    expect(h.confirmFn).toHaveBeenCalledTimes(1)
    expect(h.onInject).toHaveBeenCalledTimes(1)
    const doc = h.onInject.mock.calls[0]?.[0] as InjectedDoc
    const input = doc.widgetList.find((widget) => widget.id === 'input_kpi')
    expect(input?.options?.defaultValue).toBeUndefined()
    expect(input?.options?.textContent).toBe('')
    expect(input?.options?.placeholder).toBe('请输入')
    expect(h.message.success).toHaveBeenCalledWith('已参考来源设计，请检查后保存')
    expect(h.sources.visible.value).toBe(false)
  })

  it('母版来源：取消确认则当前设计不动、面板保持打开', async () => {
    const h = harness({ period: PERIOD, rejectConfirm: true })
    h.sources.open()
    await flushPromises()
    await h.sources.usePreset(presetRow() as never)
    await flushPromises()
    expect(h.confirmFn).toHaveBeenCalledTimes(1)
    expect(h.onInject).not.toHaveBeenCalled()
    expect(h.sources.visible.value).toBe(true)
    expect(h.sources.detailError.value).toBeNull()
  })

  it('DISABLED 母版被域门拒绝，不发详情 GET', async () => {
    const h = harness({ period: PERIOD })
    await h.sources.usePreset(presetRow('DISABLED') as never)
    await flushPromises()
    expect(h.presetGet).not.toHaveBeenCalled()
    expect(h.sources.detailError.value).toBe('该标准母版已停用，请刷新列表后重试')
    expect(h.onInject).not.toHaveBeenCalled()
  })

  it('同部门来源：精确 enabledVersionId 回传，确认后注入', async () => {
    const h = harness({ period: PERIOD })
    h.sources.setPeriod(PERIOD)
    h.sources.selectedOrgId.value = 11
    await h.sources.useDept(deptRow() as never)
    await flushPromises()
    expect(h.deptGetCalls).toHaveLength(1)
    expect(h.deptGetCalls[0].templateRootId).toBe(5)
    expect(h.deptGetCalls[0].params).toEqual({
      orgId: 11,
      periodType: 'MONTHLY',
      periodKey: '2026-08',
      versionId: 90
    })
    expect(h.confirmFn.mock.calls[0]?.[0]).toContain('部门：研发部')
    expect(h.onInject).toHaveBeenCalledTimes(1)
  })
})
