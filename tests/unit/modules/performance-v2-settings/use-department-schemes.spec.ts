/**
 * T-0038 G2 useDepartmentSchemes composable 单元测试
 *
 * 对照旧 src/views/performance/v2/schemes/DepartmentSchemes.vue（只读参照
 * 76d3468 基准）：
 * - 初始周期选择（settings/department-schemes → CONFIG，可写优先）并在
 *   选中后自动首次加载（旧 onPeriodChanged → loadSchemes 管道）
 * - loadSchemes 参数组装（旧 :277-278：周期 + page/pageSize + 可选 status）
 * - 无有效周期不发请求（旧 :275）
 * - D17 修复①：切周期清旧行（旧 :268 缺陷；对照旧 PersonalSchemes.vue:330-340）
 * - D17 修复②：listDepartmentSchemes 迟到响应守卫（旧 :272-289 缺陷；对照
 *   旧 PersonalSchemes.vue:345-347/380-403：seq + 周期双守卫）
 * - 普通读失败不重复提示（旧 :284-288，全局拦截器已提示一次）
 * 全部经 mock/注入，不依赖真实后端（D19）。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { configurePermissionAccessor } from '@/core/permission'
import {
  discoverPeriods,
  enableDepartmentScheme,
  getDepartmentScheme,
  listDepartmentSchemes
} from '@/api/performance-v2-settings'
import type { SchemePageData, SchemeQuery } from '@/api/performance-v2-settings'
import {
  recordSchemeId,
  toLifecycleRecord,
  useDepartmentSchemes
} from '@/modules/performance-v2-settings/composables/useDepartmentSchemes'
import { useSchemeLifecycle } from '@/modules/performance-v2-settings/composables/useSchemeLifecycle'
import DepartmentSchemesView from '@/modules/performance-v2-settings/views/DepartmentSchemesView.vue'

// 周期发现经 performance-shared usePeriodDiscovery 的 discover 注入，来源
// 是本模块 api；mock 之（列表 api 另经 options.api 注入 spy，见 setup）
vi.mock('@/api/performance-v2-settings', () => ({
  discoverPeriods: vi.fn(),
  listDepartmentSchemes: vi.fn(),
  getDepartmentScheme: vi.fn(),
  enableDepartmentScheme: vi.fn(),
  disableDepartmentScheme: vi.fn(),
  deleteDepartmentScheme: vi.fn()
}))

vi.mock('vue-router', () => ({
  useRoute: () => ({ path: '/performance/settings/department-schemes', query: {} }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn() })
}))

const discoverMock = vi.mocked(discoverPeriods)

/** 发现项：2026-10 为可写周期（CONFIG 初始选择目标）；2026-09 已办理 */
const periodItems = [
  { periodType: 'MONTHLY', periodKey: '2026-10', periodStatus: 'DRAFT', configWritable: true },
  { periodType: 'MONTHLY', periodKey: '2026-09', periodStatus: 'OPEN' }
]

/** 组装被测 composable：列表 api 注入 spy（默认空页响应）+ 副作用 spy */
function setup() {
  const list = vi.fn<(params?: SchemeQuery) => Promise<SchemePageData>>()
  list.mockResolvedValue(pageData([]))
  const onCleanup = vi.fn()
  const ctl = useDepartmentSchemes({
    route: { path: '/performance/settings/department-schemes' },
    api: { list },
    onPeriodSwitchCleanup: onCleanup
  })
  return { ctl, list, onCleanup }
}

/** 完成周期发现；CONFIG 下自动选中可写周期（2026-10）并触发首次加载 */
async function discoverConfigPeriod(ctl: ReturnType<typeof setup>['ctl']): Promise<void> {
  discoverMock.mockResolvedValue({
    code: 0,
    message: 'ok',
    data: { items: periodItems, serverDefault: periodItems[0] }
  })
  await ctl.period.loadDiscoveredPeriods()
}

/** 分页数据构造 */
function pageData(items: SchemePageData['items'], total = items.length): SchemePageData {
  return { items, total, page: 1, pageSize: 20 }
}

beforeEach(function () {
  vi.clearAllMocks()
  configurePermissionAccessor({
    getPermissions: () => ['perf:scheme:read', 'perf:scheme:save'],
    getMenuList: () => []
  })
})

describe('T-0038 useDepartmentSchemes：周期选择与参数组装（旧 DepartmentSchemes.vue）', function () {
  it('CONFIG 发现后选中可写周期并自动加载：参数含周期 + page/pageSize（旧 :277）', async function () {
    const { ctl, list } = setup()
    list.mockResolvedValueOnce(pageData([{ schemeId: 1, name: '方案A' }], 1))
    await discoverConfigPeriod(ctl)
    await Promise.resolve()
    expect(ctl.period.hasValidPeriod.value).toBe(true)
    expect(list).toHaveBeenCalledTimes(1)
    expect(list.mock.calls[0][0]).toEqual({
      periodType: 'MONTHLY',
      periodKey: '2026-10',
      page: 1,
      pageSize: 20
    })
    expect(ctl.schemes.value).toEqual([{ schemeId: 1, name: '方案A' }])
    expect(ctl.pagination.total).toBe(1)
    expect(ctl.listLoading.value).toBe(false)
  })

  it('未选中有效周期时不发请求（旧 :275 fail closed）', function () {
    const { ctl, list } = setup()
    ctl.loadSchemes()
    expect(list).not.toHaveBeenCalled()
    expect(ctl.listLoading.value).toBe(false)
  })

  it('状态筛选生效：params.status 附加且页码重置（旧 :269/:278）', async function () {
    const { ctl, list } = setup()
    await discoverConfigPeriod(ctl)
    await Promise.resolve()
    ctl.pagination.current = 3
    ctl.filters.status = 'DRAFT'
    ctl.handleFilterChange()
    await Promise.resolve()
    expect(list).toHaveBeenCalledTimes(2)
    expect(list.mock.calls[1][0]).toMatchObject({
      periodType: 'MONTHLY',
      periodKey: '2026-10',
      status: 'DRAFT',
      page: 1
    })
  })

  it('分页：改页大小重置页码，翻页沿用当前筛选（旧 :270-271）', async function () {
    const { ctl, list } = setup()
    await discoverConfigPeriod(ctl)
    await Promise.resolve()
    ctl.handleSizeChange(50)
    expect(ctl.pagination.pageSize).toBe(50)
    expect(ctl.pagination.current).toBe(1)
    ctl.handleCurrentChange(2)
    expect(list).toHaveBeenCalledTimes(3)
    expect(list.mock.calls[1][0]).toMatchObject({ page: 1, pageSize: 50 })
    expect(list.mock.calls[2][0]).toMatchObject({ page: 2, pageSize: 50 })
  })
})

describe('T-0038 useDepartmentSchemes：D17 修复①切周期清旧行（对照旧 PersonalSchemes.vue:330-340）', function () {
  it('切周期：清行/清总数/重置页码/触发页面清理回调/立即以新周期重载', async function () {
    const { ctl, list, onCleanup } = setup()
    // 周期 A 的行已在案（首次自动加载消费）
    list.mockResolvedValueOnce(pageData([{ schemeId: 1, name: 'A 方案' }], 5))
    await discoverConfigPeriod(ctl)
    await Promise.resolve()
    expect(ctl.schemes.value).toHaveLength(1)

    // 切到周期 B：旧行立即清空（缺陷修复前旧行会一直挂到新响应到达）
    list.mockResolvedValueOnce(pageData([{ schemeId: 2, name: 'B 方案' }], 7))
    ctl.period.applyPeriodFromDiscovery({ periodType: 'MONTHLY', periodKey: '2026-09' })
    expect(ctl.schemes.value).toEqual([])
    expect(ctl.pagination.total).toBe(0)
    expect(ctl.pagination.current).toBe(1)
    // 首次选中周期（CONFIG 初始化）与本次显式切换各触发一次清理回调；
    // 首次时抽屉本就未打开，回调幂等无害（旧 mixin 初始加载同走
    // onPeriodChanged，见 usePeriodDiscovery.ts:174-182）
    expect(onCleanup).toHaveBeenCalledTimes(2)
    expect(list).toHaveBeenCalledTimes(2)
    expect(list.mock.calls[1][0]).toMatchObject({ periodType: 'MONTHLY', periodKey: '2026-09' })
    await Promise.resolve()
    expect(ctl.schemes.value).toEqual([{ schemeId: 2, name: 'B 方案' }])
    expect(ctl.pagination.total).toBe(7)
  })
})

describe('T-0038 useDepartmentSchemes：D17 修复②迟到响应守卫（对照旧 PersonalSchemes.vue:345-347）', function () {
  it('慢响应绝不覆盖已切换周期的展示', async function () {
    const { ctl, list } = setup()
    // 周期 A 的首次请求挂起
    let resolveA!: (data: SchemePageData) => void
    list.mockImplementationOnce(function () {
      return new Promise(function (resolve) {
        resolveA = resolve
      })
    })
    await discoverConfigPeriod(ctl)
    expect(list).toHaveBeenCalledTimes(1)
    // 切到周期 B，B 响应先回
    list.mockResolvedValueOnce(pageData([{ schemeId: 2, name: 'B 方案' }], 7))
    ctl.period.applyPeriodFromDiscovery({ periodType: 'MONTHLY', periodKey: '2026-09' })
    await Promise.resolve()
    expect(ctl.schemes.value).toEqual([{ schemeId: 2, name: 'B 方案' }])
    // A 的慢响应迟到：必须整包拒收（旧行为会把 A 行写进 B 周期）
    resolveA(pageData([{ schemeId: 1, name: 'A 方案' }], 5))
    await Promise.resolve()
    await Promise.resolve()
    expect(ctl.schemes.value).toEqual([{ schemeId: 2, name: 'B 方案' }])
    expect(ctl.pagination.total).toBe(7)
    expect(ctl.listLoading.value).toBe(false)
  })

  it('同周期刷新失败保留已展示行；失败不重复提示（旧 :284-288）', async function () {
    const { ctl, list } = setup()
    list.mockResolvedValueOnce(pageData([{ schemeId: 1, name: 'A 方案' }], 5))
    await discoverConfigPeriod(ctl)
    await Promise.resolve()
    expect(ctl.schemes.value).toEqual([{ schemeId: 1, name: 'A 方案' }])
    // 同周期刷新失败：行保留（响应周期 === 当前周期），仅复位 loading
    list.mockRejectedValueOnce(new Error('network'))
    ctl.loadSchemes()
    await Promise.resolve()
    await Promise.resolve()
    expect(ctl.schemes.value).toEqual([{ schemeId: 1, name: 'A 方案' }])
    expect(ctl.pagination.total).toBe(5)
    expect(ctl.listLoading.value).toBe(false)
  })

  it('Jackson null -> "" 防御：recordSchemeId 在 schemeId 为空串时回退 id，保留 0', function () {
    expect(recordSchemeId({ schemeId: '', id: 42 })).toBe(42)
    expect(recordSchemeId({ schemeId: 0, id: 42 })).toBe(0)
    expect(recordSchemeId({ schemeId: '', id: '' })).toBe('')
    expect(
      toLifecycleRecord({ schemeId: '', id: 42, name: '方案A', rootVersion: 1 }).schemeId
    ).toBe(42)
  })

  it('useSchemeLifecycle 与 DepartmentSchemesView：空串 schemeId 全入口 fail-closed', async function () {
    const lifecycle = useSchemeLifecycle({
      api: {
        enable: vi.mocked(enableDepartmentScheme),
        disable: vi.fn(),
        delete: vi.fn()
      },
      getPeriodParams: () => ({ periodType: 'MONTHLY', periodKey: '2026-10' })
    })
    lifecycle.open('enable', { schemeId: '', name: '空方案', rootVersion: 1 })
    expect(lifecycle.visible.value).toBe(false)

    discoverMock.mockResolvedValue({
      code: 0,
      message: 'ok',
      data: { items: periodItems, serverDefault: periodItems[0] }
    })
    vi.mocked(listDepartmentSchemes).mockResolvedValue({
      items: [
        { schemeId: '', id: '', name: '空主键方案', status: 'DRAFT', version: 1, rootVersion: 1 }
      ],
      total: 1,
      page: 1,
      pageSize: 20
    })
    const wrapper = mount(DepartmentSchemesView, {
      global: {
        plugins: [ElementPlus],
        stubs: {
          teleport: true,
          'el-select': {
            props: ['modelValue'],
            template: '<div class="select-stub"><slot /></div>'
          },
          'el-option': {
            props: ['label', 'value', 'disabled'],
            template: '<div class="option-stub"><slot>{{ label }}</slot></div>'
          },
          'el-dropdown': {
            name: 'ElDropdown',
            emits: ['command'],
            template: '<div class="el-dropdown-stub"><slot /><slot name="dropdown" /></div>'
          },
          'el-dropdown-menu': {
            template: '<div class="el-dropdown-menu-stub"><slot /></div>'
          },
          'el-dropdown-item': {
            props: ['command'],
            template: '<div class="el-dropdown-item-stub"><slot /></div>'
          },
          DepartmentSchemeDetailDrawer: {
            name: 'DepartmentSchemeDetailDrawer',
            props: ['visible', 'schemeId', 'period', 'canWrite'],
            template: '<div class="detail-drawer-stub" :data-visible="String(visible)" />'
          },
          DepartmentSchemeEditorDialog: {
            name: 'DepartmentSchemeEditorDialog',
            props: ['visible', 'schemeId', 'copyFromId', 'period'],
            template: '<div class="editor-dialog-stub" :data-visible="String(visible)" />'
          },
          SchemeLifecycleDialog: {
            name: 'SchemeLifecycleDialog',
            props: ['visible', 'action', 'schemeName', 'periodLabel'],
            template: '<div class="lifecycle-dialog-stub" :data-visible="String(visible)" />'
          }
        }
      }
    })
    await flushPromises()
    await flushPromises()

    const viewBtn = wrapper.findAll('button').find((b) => b.text().trim() === '查看')
    const copyBtn = wrapper.findAll('button').find((b) => b.text().trim() === '复制')
    expect(viewBtn).toBeTruthy()
    expect(copyBtn).toBeTruthy()
    await viewBtn!.trigger('click')
    await copyBtn!.trigger('click')

    const drawer = wrapper.findComponent({ name: 'DepartmentSchemeDetailDrawer' })
    const editor = wrapper.findComponent({ name: 'DepartmentSchemeEditorDialog' })
    const lifecycleDialog = wrapper.findComponent({ name: 'SchemeLifecycleDialog' })
    const dropdown = wrapper.findComponent({ name: 'ElDropdown' })
    expect(dropdown.exists()).toBe(true)

    dropdown.vm.$emit('command', 'edit')
    dropdown.vm.$emit('command', 'enable')
    dropdown.vm.$emit('command', 'disable')
    dropdown.vm.$emit('command', 'delete')
    drawer.vm.$emit('edit', '')
    drawer.vm.$emit('copy', '')
    drawer.vm.$emit('lifecycle', {
      action: 'enable',
      record: { schemeId: '', id: '', name: '空主键方案', rootVersion: 1 }
    })
    await flushPromises()

    expect(drawer.props('visible')).toBe(false)
    expect(editor.props('visible')).toBe(false)
    expect(lifecycleDialog.props('visible')).toBe(false)
    expect(vi.mocked(getDepartmentScheme)).not.toHaveBeenCalled()
    expect(vi.mocked(enableDepartmentScheme)).not.toHaveBeenCalled()
  })
})
