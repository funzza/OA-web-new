/**
 * T-0041 模板列表 composable 单测。
 *
 * 对照旧 `src/views/performance/v2/templates/Templates.vue`（基准 76d3468）：
 * 权限与 canWriteSelectedPeriod（:766-771,867-877）、loadTemplates 参数装配与
 * seq 守卫（:988-1023）、fail-closed 清行（:1012-1022）、筛选/分页重置、
 * 周期切换清空（:920-928）、三个行可见性谓词（:1472-1489）、
 * staffAssociationView 三态（:954-978）。
 */
import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { isReactive, watch } from 'vue'

const { permissionSpy, discoverPeriodsSpy } = vi.hoisted(function () {
  return { permissionSpy: vi.fn(), discoverPeriodsSpy: vi.fn() }
})

vi.mock('@/core/permission', function () {
  return {
    usePermission: function () {
      return { hasPermission: permissionSpy }
    }
  }
})

vi.mock('@/api/performance-v2-settings', function () {
  return {
    discoverPeriods: discoverPeriodsSpy,
    listTemplates: vi.fn(),
    generateIdempotencyKey: vi.fn()
  }
})

import {
  staffAssociationView,
  useTemplateList
} from '@/modules/performance-v2-settings/composables/useTemplateList'
import type { TemplateListApi } from '@/modules/performance-v2-settings/composables/useTemplateList'
import type { TemplateListData, TemplateListQuery } from '@/api/performance-v2-settings'

const WRITABLE = { periodType: 'MONTHLY', periodKey: '2026-08', configWritable: true }
/** 不可写周期（CONFIG 初始选择会把它作为「下一个未冻结窗口」选中） */
const FROZEN = {
  periodType: 'QUARTERLY',
  periodKey: '2026-Q3',
  configWritable: false,
  periodStatus: 'PREFLIGHTED'
}

/** 完整 Result 信封（共享层 parsePeriodDiscovery 的线格式） */
function discoveryEnvelope(items: unknown[], serverDefault: unknown = null): unknown {
  return { code: 0, message: 'ok', data: { items, serverDefault } }
}

/** 模板页路由（settings/templates 归 CONFIG 类，见 periodDiscoveryEntryClass.ts:29） */
const TEMPLATES_ROUTE = { path: '/performance/settings/templates', query: {} }

/**
 * 构造周期发现 spy。CONFIG 类的 chooseInitialPeriod 会优先选**可写**周期，
 * 因此 frozenOnly=true 时只给不可写项，才能构造「选中周期不可写」场景。
 */
function makeDiscover(selected: unknown = WRITABLE, frozenOnly = false) {
  const items = frozenOnly ? [FROZEN] : [WRITABLE, FROZEN]
  return vi.fn(async () => discoveryEnvelope(items, selected))
}

function pageData(items: unknown[], total = items.length): TemplateListData {
  return { items, total } as TemplateListData
}

describe('useTemplateList', () => {
  it('权限一次性判定；canWrite 为假时写入口全关', async () => {
    permissionSpy.mockImplementation((code: string) => code === 'perf:template:read')
    const api = { list: vi.fn(async () => pageData([])) }
    const list = useTemplateList({ discoverPeriods: makeDiscover(), api, route: TEMPLATES_ROUTE })
    await flushPromises()
    expect(list.canRead.value).toBe(true)
    expect(list.canWrite.value).toBe(false)
    expect(list.canWriteSelectedPeriod.value).toBe(false)
    expect(list.rowMoreVisible({ status: 'ENABLED' })).toBe(false)
  })

  it('周期可写闸门 = 平台授权 + 已选周期 + 周期域事实', async () => {
    permissionSpy.mockImplementation(() => true)
    const api = { list: vi.fn(async () => pageData([])) }
    const list = useTemplateList({
      discoverPeriods: makeDiscover(WRITABLE),
      api,
      route: TEMPLATES_ROUTE
    })
    await flushPromises()
    expect(list.canWriteSelectedPeriod.value).toBe(true)
    // 选中不可写周期时闸门关闭
    permissionSpy.mockImplementation(() => true)
    const frozenList = useTemplateList({
      discoverPeriods: makeDiscover(null, true),
      api,
      route: TEMPLATES_ROUTE
    })
    await flushPromises()
    expect(frozenList.canWriteSelectedPeriod.value).toBe(false)
  })

  it('loadTemplates 参数装配：周期双键 + page/pageSize 必带，status/staffName 有值才带', async () => {
    permissionSpy.mockImplementation(() => true)
    const api = { list: vi.fn(async () => pageData([])) }
    const list = useTemplateList({ discoverPeriods: makeDiscover(), api, route: TEMPLATES_ROUTE })
    await flushPromises()
    api.list.mockClear()
    list.filters.status = 'DRAFT'
    list.filters.staffName = '张三'
    list.pagination.current = 2
    list.pagination.pageSize = 50
    list.loadTemplates()
    await flushPromises()
    expect(api.list).toHaveBeenCalledWith({
      periodType: 'MONTHLY',
      periodKey: '2026-08',
      page: 2,
      pageSize: 50,
      status: 'DRAFT',
      staffName: '张三'
    } satisfies TemplateListQuery)
  })

  it('姓名搜索 trim 后重置到第 1 页', async () => {
    permissionSpy.mockImplementation(() => true)
    const api = { list: vi.fn(async () => pageData([])) }
    const list = useTemplateList({ discoverPeriods: makeDiscover(), api, route: TEMPLATES_ROUTE })
    await flushPromises()
    list.pagination.current = 4
    list.filters.staffName = '  李四 '
    list.handleStaffNameSearch()
    await flushPromises()
    expect(list.filters.staffName).toBe('李四')
    expect(list.pagination.current).toBe(1)
    expect(api.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ staffName: '李四', page: 1 })
    )
  })

  it('B1：filters/pagination 为 reactive，翻页后可回显（普通对象不会驱动子组件 prop）', async () => {
    permissionSpy.mockImplementation(() => true)
    const api = { list: vi.fn(async () => pageData([])) }
    const list = useTemplateList({ discoverPeriods: makeDiscover(), api, route: TEMPLATES_ROUTE })
    await flushPromises()
    expect(isReactive(list.filters)).toBe(true)
    expect(isReactive(list.pagination)).toBe(true)
    // 分页器回显的数据源：翻页后观察者必须看到更新后的 current
    const seen: number[] = []
    watch(
      () => list.pagination.current,
      (value) => seen.push(value)
    )
    list.handleCurrentChange(3)
    await flushPromises()
    expect(seen).toEqual([3])
    expect(list.pagination.current).toBe(3)
    expect(api.list).toHaveBeenLastCalledWith(expect.objectContaining({ page: 3 }))
  })

  it('B1：状态筛选写入 filters.status（空串=全部）→ 重置到第 1 页 → 值进列表 GET', async () => {
    permissionSpy.mockImplementation(() => true)
    const api = { list: vi.fn(async () => pageData([])) }
    const list = useTemplateList({ discoverPeriods: makeDiscover(), api, route: TEMPLATES_ROUTE })
    await flushPromises()
    list.pagination.current = 4
    list.handleFilterChange('DRAFT')
    await flushPromises()
    expect(list.filters.status).toBe('DRAFT')
    expect(list.pagination.current).toBe(1)
    expect(api.list).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'DRAFT', page: 1 }))
    // 清空（空串=全部状态）回到全量：请求不再携带 status
    api.list.mockClear()
    list.handleFilterChange('')
    await flushPromises()
    expect(list.filters.status).toBe('')
    expect(api.list).toHaveBeenLastCalledWith({
      periodType: 'MONTHLY',
      periodKey: '2026-08',
      page: 1,
      pageSize: 20
    })
  })

  it('B1：姓名键入只写过滤器值不重载；搜索载荷 trim 后进参数并重置分页', async () => {
    permissionSpy.mockImplementation(() => true)
    const api = { list: vi.fn(async () => pageData([])) }
    const list = useTemplateList({ discoverPeriods: makeDiscover(), api, route: TEMPLATES_ROUTE })
    await flushPromises()
    list.pagination.current = 3
    api.list.mockClear()
    // 输入框实时回显（旧 v-model 语义）：只写过滤器值，绝不触发重载
    list.updateStaffNameFilter('  张三 ')
    expect(api.list).not.toHaveBeenCalled()
    expect(list.filters.staffName).toBe('  张三 ')
    // Enter / 清空 / 搜索按钮：trim 后随同一列表 GET 下发并重置分页
    list.handleStaffNameSearch('  张三 ')
    await flushPromises()
    expect(list.filters.staffName).toBe('张三')
    expect(list.pagination.current).toBe(1)
    expect(api.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ staffName: '张三', page: 1 })
    )
  })

  it('迟到响应被丢弃（seq 守卫）', async () => {
    permissionSpy.mockImplementation(() => true)
    // 可调用的挂起解析器：初值给 no-op，避免 `| null` 声明把调用面收窄成 never
    let resolveFirst: (value: TemplateListData) => void = () => {}
    const api = {
      list: vi
        .fn()
        .mockImplementationOnce(
          () => new Promise<TemplateListData>((resolve) => (resolveFirst = resolve))
        )
        .mockImplementationOnce(async () => pageData([{ id: 2 }]))
    } as unknown as TemplateListApi
    const list = useTemplateList({ discoverPeriods: makeDiscover(), api, route: TEMPLATES_ROUTE })
    await flushPromises()
    // 第一次请求在途时触发第二次（筛选变化）
    list.handleFilterChange()
    await flushPromises()
    // 迟到的第一次响应绝不可覆盖新结果
    resolveFirst(pageData([{ id: 1 }], 1))
    await flushPromises()
    expect(list.items.value).toEqual([{ id: 2 }])
  })

  it('失败 fail-closed：置错误文案并清空行与总数', async () => {
    permissionSpy.mockImplementation(() => true)
    const api = { list: vi.fn(async () => Promise.reject(new Error('boom'))) }
    const list = useTemplateList({ discoverPeriods: makeDiscover(), api, route: TEMPLATES_ROUTE })
    await flushPromises()
    expect(list.listError.value).toBe('模板列表加载失败，请点击重试')
    expect(list.items.value).toEqual([])
    expect(list.pagination.total).toBe(0)
    expect(list.listLoading.value).toBe(false)
  })

  it('周期切换清空行/总数/页码/错误后重载', async () => {
    permissionSpy.mockImplementation(() => true)
    const api = { list: vi.fn(async () => pageData([{ id: 1 }], 1)) }
    const list = useTemplateList({ discoverPeriods: makeDiscover(), api, route: TEMPLATES_ROUTE })
    await flushPromises()
    list.items.value = [{ id: 9 }] as never
    list.pagination.total = 9
    list.pagination.current = 3
    list.listError.value = 'err'
    list.resetForPeriodChange()
    await flushPromises()
    expect(list.items.value).toEqual([{ id: 1 }])
    expect(list.pagination.total).toBe(1)
    expect(list.pagination.current).toBe(1)
    expect(list.listError.value).toBeNull()
  })

  it('冻结期提示：canWrite + 周期不可写 + 存在 ENABLED 且有草稿的行', async () => {
    permissionSpy.mockImplementation(() => true)
    const api = {
      list: vi.fn(async () => pageData([{ id: 1, status: 'ENABLED', currentDraftVersion: 2 }], 1))
    }
    const list = useTemplateList({
      discoverPeriods: makeDiscover(null, true),
      api,
      route: TEMPLATES_ROUTE
    })
    await flushPromises()
    expect(list.frozenPeriodNewVersionHint.value).toBe(true)
  })
})

describe('行可见性三谓词', () => {
  it('只读会话下 rowMoreVisible 全 false', async () => {
    permissionSpy.mockImplementation(() => false)
    const api = { list: vi.fn(async () => pageData([])) }
    const list = useTemplateList({ discoverPeriods: makeDiscover(), api, route: TEMPLATES_ROUTE })
    await flushPromises()
    expect(list.rowMoreVisible({ status: 'ENABLED' })).toBe(false)
    expect(list.rowConfigWriteVisible({ status: 'ENABLED' })).toBe(false)
    expect(list.rowNewVersionEnableVisible({ status: 'ENABLED', currentDraftVersion: 2 })).toBe(
      false
    )
  })

  it('可写会话：rowMoreVisible/rowConfigWriteVisible 需 ENABLED；新版本启用还需草稿', async () => {
    permissionSpy.mockImplementation(() => true)
    const api = { list: vi.fn(async () => pageData([])) }
    const list = useTemplateList({
      discoverPeriods: makeDiscover(WRITABLE),
      api,
      route: TEMPLATES_ROUTE
    })
    await flushPromises()
    expect(list.rowMoreVisible({ status: 'ENABLED' })).toBe(true)
    expect(list.rowMoreVisible({ status: 'DRAFT' })).toBe(false)
    expect(list.rowConfigWriteVisible({ status: 'ENABLED' })).toBe(true)
    expect(list.rowConfigWriteVisible({ status: 'DRAFT' })).toBe(false)
    expect(list.rowNewVersionEnableVisible({ status: 'ENABLED', currentDraftVersion: 3 })).toBe(
      true
    )
    expect(list.rowNewVersionEnableVisible({ status: 'ENABLED', currentDraftVersion: null })).toBe(
      false
    )
  })

  it('不可写周期：rowConfigWriteVisible 与 rowNewVersionEnableVisible 关闭，rowMoreVisible 仍开', async () => {
    permissionSpy.mockImplementation(() => true)
    const api = { list: vi.fn(async () => pageData([])) }
    const list = useTemplateList({
      discoverPeriods: makeDiscover(null, true),
      api,
      route: TEMPLATES_ROUTE
    })
    await flushPromises()
    expect(list.rowMoreVisible({ status: 'ENABLED' })).toBe(true)
    expect(list.rowConfigWriteVisible({ status: 'ENABLED' })).toBe(false)
    expect(list.rowNewVersionEnableVisible({ status: 'ENABLED', currentDraftVersion: 3 })).toBe(
      false
    )
  })
})

describe('staffAssociationView 三态（旧 :954-978）', () => {
  it('非数组 → unavailable', () => {
    const view = staffAssociationView({ associatedStaffs: undefined })
    expect(view.unavailable).toBe(true)
    expect(view.empty).toBe(false)
  })

  it('空数组 → empty', () => {
    const view = staffAssociationView({ associatedStaffs: [] })
    expect(view.empty).toBe(true)
  })

  it('正常：visible 前 2、overflow 其余、all 全量', () => {
    const staffs = Array.from({ length: 5 }, (_unused, i) => ({
      staffId: i + 1,
      staffName: `员工${i + 1}`,
      orgName: `部门${i + 1}`
    }))
    const view = staffAssociationView({ associatedStaffs: staffs })
    expect(view.unavailable).toBe(false)
    expect(view.empty).toBe(false)
    expect(view.visible).toHaveLength(2)
    expect(view.overflow).toHaveLength(3)
    expect(view.all).toHaveLength(5)
  })

  it('null 行 → unavailable', () => {
    expect(staffAssociationView(null).unavailable).toBe(true)
  })
})
