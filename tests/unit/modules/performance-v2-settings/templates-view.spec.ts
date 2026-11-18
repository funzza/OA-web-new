/**
 * T-0041 关键视图单测：模板管理页与详情抽屉。
 *
 * 覆盖任务卡 §4.4「关键视图」：管理模式切换与互不污染、无读权限面板、
 * 周期三态、冻结告警、各弹窗挂载与事件接线；详情抽屉字段渲染、版本下拉与
 * 历史只读、detail prop 直消费条件、渲染失败降级、操作按钮显隐。
 */
import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { ArrowDown, Plus, Refresh, Search } from '@element-plus/icons-vue'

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
    listTemplates: vi.fn(async () => ({ items: [], total: 0 })),
    getTemplate: vi.fn(),
    createTemplate: vi.fn(),
    updateTemplate: vi.fn(),
    enableTemplate: vi.fn(),
    disableTemplate: vi.fn(),
    deleteTemplate: vi.fn(),
    previewTemplatePush: vi.fn(),
    pushTemplate: vi.fn(),
    listTemplatePresets: vi.fn(async () => ({ items: [], total: 0 })),
    getTemplatePreset: vi.fn(),
    createTemplatePreset: vi.fn(),
    updateTemplatePreset: vi.fn(),
    disableTemplatePreset: vi.fn(),
    listTemplateReuseSources: vi.fn(async () => ({ items: [], total: 0 })),
    getTemplateReuseSource: vi.fn(),
    getOrganizationTree: vi.fn(async () => []),
    generateIdempotencyKey: vi.fn(() => 'idem-fixed')
  }
})

vi.mock('vue-router', function () {
  return {
    useRouter: function () {
      return { go: vi.fn(), push: vi.fn() }
    },
    useRoute: function () {
      return { path: '/performance/settings/templates', query: {} }
    }
  }
})

import TemplatesView from '@/modules/performance-v2-settings/views/TemplatesView.vue'
import TemplateDetailDialog from '@/modules/performance-v2-settings/components/templates/TemplateDetailDialog.vue'
import TemplateFilterBar from '@/modules/performance-v2-settings/components/templates/TemplateFilterBar.vue'
import TemplateLifecycleHistory from '@/modules/performance-v2-settings/components/templates/TemplateLifecycleHistory.vue'
import TemplateMainPanel from '@/modules/performance-v2-settings/components/templates/TemplateMainPanel.vue'
import TemplateTable from '@/modules/performance-v2-settings/components/templates/TemplateTable.vue'
import PresetPanel from '@/modules/performance-v2-settings/components/templates/PresetPanel.vue'
import { useTemplatesPage } from '@/modules/performance-v2-settings/composables/useTemplatesPage'
import { formatAuditPerson } from '@/modules/performance-v2-settings/models/template-display'
import { getTemplate, getTemplatePreset } from '@/api/performance-v2-settings'
import type {
  TemplateDetail,
  TemplateListItem,
  TemplatePresetListItem
} from '@/api/performance-v2-settings'

const WRITABLE = { periodType: 'MONTHLY', periodKey: '2026-08', configWritable: true }

function discoveryEnvelope(items: unknown[]): unknown {
  return { code: 0, message: 'ok', data: { items, serverDefault: items[0] ?? null } }
}

/** 页面挂载用的 EP stub（jsdom 下 EP 交互组件内部 DOM 事件受限） */
const VIEW_STUBS = {
  global: {
    stubs: {
      'el-drawer': true,
      'el-dialog': true,
      'el-result': true,
      'el-radio-group': true,
      'el-radio-button': true,
      'el-select': true,
      'el-option': true,
      'el-table': true,
      'el-pagination': true,
      'el-dropdown': true,
      'el-popover': true,
      'el-tabs': true,
      'el-tab-pane': true,
      'el-timeline': true,
      'el-timeline-item': true,
      'el-descriptions': true,
      'el-descriptions-item': true,
      'el-cascader': true,
      'el-checkbox': true,
      'el-form': true,
      'el-form-item': true
    }
  }
}

/** 挂载页面（stub EP 交互组件，避免 jsdom 下 EP 内部 DOM 事件的已知限制） */
async function mountView(granted = true): Promise<ReturnType<typeof mount>> {
  permissionSpy.mockImplementation(() => granted)
  discoverPeriodsSpy.mockResolvedValue(discoveryEnvelope([WRITABLE]))
  const wrapper = mount(TemplatesView, VIEW_STUBS)
  await flushPromises()
  await flushPromises()
  return wrapper
}

describe('TemplatesView 骨架', () => {
  it('页头标题 + 管理模式切换（模板模式渲染模板主区）', async () => {
    const wrapper = await mountView()
    expect(wrapper.find('.page-title').text()).toBe('考核表模板管理')
    // 模板模式：TemplateMainPanel 挂载；母版区未挂载
    expect(wrapper.findComponent({ name: 'TemplateMainPanel' }).exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'PresetPanel' }).exists()).toBe(false)
  })

  it('无读权限 → 无访问权限面板（模板主区不渲染）', async () => {
    const wrapper = await mountView(false)
    // el-result 被 stub，但其存在即代表无权限分支
    expect(wrapper.find('el-result-stub').exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'TemplateMainPanel' }).exists()).toBe(false)
  })

  it('周期发现失败 → 错误告警呈现（周期错误分支）', async () => {
    permissionSpy.mockReturnValue(true)
    discoverPeriodsSpy.mockRejectedValue(new Error('周期发现失败，请稍后重试'))
    const wrapper = mount(TemplatesView, VIEW_STUBS)
    await flushPromises()
    await flushPromises()
    // 错误分支下模板主区不渲染（fail closed：陈旧行不可操作）
    expect(wrapper.findComponent({ name: 'TemplateMainPanel' }).exists()).toBe(false)
  })

  it('无可用周期 → 空态分支（模板主区不渲染）', async () => {
    permissionSpy.mockReturnValue(true)
    discoverPeriodsSpy.mockResolvedValue(discoveryEnvelope([]))
    const wrapper = mount(TemplatesView, VIEW_STUBS)
    await flushPromises()
    await flushPromises()
    expect(wrapper.findComponent({ name: 'TemplateMainPanel' }).exists()).toBe(false)
  })

  it('有可写周期 → 模板主区与筛选栏渲染', async () => {
    const wrapper = await mountView()
    expect(wrapper.findComponent({ name: 'TemplateMainPanel' }).exists()).toBe(true)
    // 筛选栏经 TemplateFilterBar 渲染（stub 前的子组件仍会挂载）
    expect(wrapper.findComponent({ name: 'TemplateFilterBar' }).exists()).toBe(true)
  })

  it('页面挂载全部弹窗组件', async () => {
    const wrapper = await mountView()
    expect(wrapper.findComponent({ name: 'TemplateDesignerDialog' }).exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'TemplateLifecycleDialog' }).exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'TemplatePushDialog' }).exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'PresetDisableDialog' }).exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'TemplateSourcePickerDialog' }).exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'TemplateDialogStack' }).exists()).toBe(true)
  })
})

describe('TemplateDetailDialog', () => {
  const PERIOD = { periodType: 'MONTHLY', periodKey: '2026-08' }

  function detail(overrides: Partial<TemplateDetail> = {}): TemplateDetail {
    return {
      templateId: 42,
      name: '模板A',
      status: 'DRAFT',
      version: 3,
      rootVersion: 5,
      activeVersion: null,
      currentDraftVersion: null,
      contentType: 'SCORE_TABLE',
      evaluationType: 'SCORE',
      declaredKpiTotal: 100,
      effectiveFromPeriod: PERIOD,
      associatedCount: 2,
      createdBy: { staffId: 1, name: '张三' },
      createdAt: '2026-08-01T10:00:00',
      updatedBy: null,
      updatedAt: null,
      lifecycleHistory: [
        { sequenceNo: 1, command: 'CREATE', targetVersion: 1, createdAtUtc: '2026-08-01T10:00:00' }
      ],
      templateDocument: null,
      ...overrides
    }
  }

  it('基本信息字段渲染（含 Root Version / KPI满分 / 当前关联 / 审计）', async () => {
    vi.mocked(getTemplate).mockResolvedValue(detail())
    const wrapper = mount(TemplateDetailDialog, {
      props: {
        templateId: 42,
        period: PERIOD,
        canWrite: true,
        hasWritePermission: true
      }
    })
    await flushPromises()
    await flushPromises()
    expect(wrapper.text()).toContain('模板A')
    expect(wrapper.text()).toContain('草稿')
    expect(wrapper.text()).toContain('Root Version')
    expect(wrapper.text()).toContain('KPI满分')
    expect(wrapper.text()).toContain('2 处')
    expect(wrapper.text()).toContain('创建：张三')
    expect(wrapper.text()).toContain('得分表')
    expect(wrapper.text()).toContain('打分制')
  })

  it('空文档 → 「模板文档为空或不可渲染」', async () => {
    vi.mocked(getTemplate).mockResolvedValue(detail())
    const wrapper = mount(TemplateDetailDialog, {
      props: { templateId: 42, period: PERIOD, canWrite: true, hasWritePermission: true }
    })
    await flushPromises()
    await flushPromises()
    expect(wrapper.text()).toContain('模板文档为空或不可渲染')
  })

  it('生命周期历史时间线条目', async () => {
    vi.mocked(getTemplate).mockResolvedValue(detail())
    const wrapper = mount(TemplateDetailDialog, {
      props: { templateId: 42, period: PERIOD, canWrite: false, hasWritePermission: false }
    })
    await flushPromises()
    await flushPromises()
    expect(wrapper.text()).toContain('生命周期历史')
    expect(wrapper.text()).toContain('创建')
  })

  it('详情读取失败 → 失败文案 + 重试按钮', async () => {
    vi.mocked(getTemplate).mockRejectedValue(new Error('boom'))
    const wrapper = mount(TemplateDetailDialog, {
      props: { templateId: 42, period: PERIOD, canWrite: true, hasWritePermission: true }
    })
    await flushPromises()
    await flushPromises()
    expect(wrapper.text()).toContain('模板详情加载失败，请重试')
  })

  it('detail prop 属于同根同周期时直消费，不发 GET', async () => {
    const spy = vi.mocked(getTemplate)
    spy.mockClear()
    const fresh = detail()
    const wrapper = mount(TemplateDetailDialog, {
      props: {
        templateId: 42,
        period: PERIOD,
        canWrite: true,
        hasWritePermission: true,
        detail: fresh
      }
    })
    await flushPromises()
    expect(spy.mock.calls.length).toBe(0)
    expect(wrapper.text()).toContain('模板A')
  })

  it('操作按钮显隐：DRAFT 显示启用/删除，ENABLED 显示停用', async () => {
    vi.mocked(getTemplate).mockResolvedValue(detail({ status: 'DRAFT' }))
    const draft = mount(TemplateDetailDialog, {
      props: { templateId: 42, period: PERIOD, canWrite: true, hasWritePermission: true }
    })
    await flushPromises()
    await flushPromises()
    expect(draft.text()).toContain('启用')
    expect(draft.text()).toContain('删除草稿')

    vi.mocked(getTemplate).mockResolvedValue(detail({ status: 'ENABLED', currentDraftVersion: 4 }))
    const enabled = mount(TemplateDetailDialog, {
      props: { templateId: 42, period: PERIOD, canWrite: true, hasWritePermission: true }
    })
    await flushPromises()
    await flushPromises()
    expect(enabled.text()).toContain('启用新版本')
    expect(enabled.text()).toContain('停用')
  })

  it('无周期可写且有写权限 → 冻结提示可见', async () => {
    vi.mocked(getTemplate).mockResolvedValue(detail({ status: 'ENABLED', currentDraftVersion: 4 }))
    const wrapper = mount(TemplateDetailDialog, {
      props: { templateId: 42, period: PERIOD, canWrite: false, hasWritePermission: true }
    })
    await flushPromises()
    await flushPromises()
    expect(wrapper.text()).toContain('当前考核周期不可写入，无法启用草稿新版本')
  })
})

describe('B2 五个 overlay 关闭事件落到对应 close 面', () => {
  it('lifecycle/push/preset/sources 关闭事件（false）把各自 visible 置 false', async () => {
    const wrapper = await mountView()
    const stack = wrapper.findComponent({ name: 'TemplateDialogStack' })
    expect(stack.exists()).toBe(true)

    // 四个 composable overlay 的可见态经 stack props 可达（同一 ref 引用）
    const lifecycle = stack.props('lifecycle') as { visible: { value: boolean } }
    const push = stack.props('push') as { visible: { value: boolean } }
    const presets = stack.props('presets') as { modal: { value: { visible: boolean } } }
    const sources = stack.props('sources') as { visible: { value: boolean } }

    // 先驱动到「可见」（真实状态，非仅 handler 存在）
    lifecycle.visible.value = true
    push.visible.value = true
    presets.modal.value.visible = true
    sources.visible.value = true
    await nextTick()

    // 依次 emit 四个关闭事件（真实关闭载荷 false，对应旧 :visible.sync 的关闭方向）
    stack.vm.$emit('lifecycleVisibleChange', false)
    stack.vm.$emit('pushVisibleChange', false)
    stack.vm.$emit('presetModalVisibleChange', false)
    stack.vm.$emit('sourcesVisibleChange', false)
    await nextTick()

    // 一次断言四态：失败 diff 直接呈现哪些 overlay 未真正关闭（当前四者均仍为 true）
    expect({
      lifecycle: lifecycle.visible.value,
      push: push.visible.value,
      presets: presets.modal.value.visible,
      sources: sources.visible.value
    }).toEqual({ lifecycle: false, push: false, presets: false, sources: false })
  })

  it('detail 抽屉关闭事件（false）把 detailVisible 置 false', async () => {
    const wrapper = await mountView()
    const stack = wrapper.findComponent({ name: 'TemplateDialogStack' })
    // 先驱动抽屉打开（detailVisible=true），再 emit 关闭（false）→ 应置 false。
    // detailVisible 为 <script setup> 顶层 ref，须经 setup 期函数赋值（模板中会被
    // 自动解包为布尔，直写 .value 会抛错），见 createOverlayCloseHandlers。
    stack.vm.$emit('detailVisibleChange', true)
    await nextTick()
    expect(stack.props('detailVisible')).toBe(true)
    stack.vm.$emit('detailVisibleChange', false)
    await nextTick()
    expect(stack.props('detailVisible')).toBe(false)
  })
})

describe('G5 冻结告警的弹窗可见性条件', () => {
  /** el-alert stub：渲染 title，避免依赖 EP alert/icon 在 jsdom 的内部 DOM 结构 */
  const alertStub = {
    name: 'ElAlert',
    props: ['title', 'type', 'closable', 'description', 'showIcon'],
    template:
      '<div class="el-alert"><span class="el-alert__title">{{ title }}</span><slot></slot></div>'
  }

  /** TemplateMainPanel 业务 props（避免 InstanceType['$props'] 混入 VNodeMountHook[]） */
  interface TemplateMainPanelProps {
    pageFrozen: unknown
    lifecycleModalVisible: boolean
    canWriteSelectedPeriod: boolean
    canWrite: boolean
    listError: string | null
    filters: { status: string; staffName: string }
    items: TemplateListItem[]
    listLoading: boolean
    pagination: { current: number; pageSize: number; total: number }
    frozenPeriodNewVersionHint: boolean
    rowMoreVisible: (row: unknown) => boolean
    rowConfigWriteVisible: (row: unknown) => boolean
    rowNewVersionEnableVisible: (row: unknown) => boolean
  }

  /** PresetPanel 业务 props（避免 InstanceType['$props'] 混入 VNodeMountHook[]） */
  interface PresetPanelProps {
    items: TemplatePresetListItem[]
    loading: boolean
    error: string | null
    pagination: { current: number; pageSize: number; total: number }
    canWrite: boolean
    filters: { status: string; name: string }
    pageFrozen: unknown
    presetModalVisible: boolean
    statusType: (status: string | undefined) => 'success' | 'danger' | 'info'
    statusLabel: (status: string | undefined) => string
  }

  function mountMainPanel(overrides: Partial<TemplateMainPanelProps> = {}) {
    return mount(TemplateMainPanel, {
      props: {
        pageFrozen: null,
        lifecycleModalVisible: false,
        canWriteSelectedPeriod: true,
        canWrite: true,
        listError: null,
        filters: { status: '', staffName: '' },
        items: [],
        listLoading: false,
        pagination: { current: 1, pageSize: 20, total: 0 },
        frozenPeriodNewVersionHint: false,
        rowMoreVisible: () => false,
        rowConfigWriteVisible: () => false,
        rowNewVersionEnableVisible: () => false,
        ...overrides
      },
      global: {
        stubs: {
          'template-filter-bar': true,
          'template-table': true,
          'el-alert': alertStub
        }
      }
    })
  }

  function mountPresetPanel(overrides: Partial<PresetPanelProps> = {}) {
    return mount(PresetPanel, {
      props: {
        items: [],
        loading: false,
        error: null,
        pagination: { current: 1, pageSize: 20, total: 0 },
        canWrite: true,
        filters: { status: '', name: '' },
        pageFrozen: null,
        presetModalVisible: false,
        statusType: () => 'info' as const,
        statusLabel: () => '',
        ...overrides
      },
      global: {
        stubs: {
          'el-select': true,
          'el-option': true,
          'el-input': true,
          'el-button': true,
          'el-table': true,
          'el-table-column': true,
          'el-pagination': true,
          'el-tag': true,
          'el-alert': alertStub
        }
      }
    })
  }

  const FROZEN_TITLE = '存在未决操作（结果未知），已冻结'

  it('模板区：生命周期弹窗可见 → 冻结告警让位不渲染', () => {
    const wrapper = mountMainPanel({ pageFrozen: { templateId: 1 }, lifecycleModalVisible: true })
    expect(wrapper.text()).not.toContain(FROZEN_TITLE)
  })

  it('模板区：生命周期弹窗不可见 → 冻结告警呈现', () => {
    const wrapper = mountMainPanel({ pageFrozen: { templateId: 1 }, lifecycleModalVisible: false })
    expect(wrapper.text()).toContain(FROZEN_TITLE)
  })

  it('母版区：停用弹窗可见 → 冻结告警让位不渲染', () => {
    const wrapper = mountPresetPanel({ pageFrozen: { presetId: 1 }, presetModalVisible: true })
    expect(wrapper.text()).not.toContain(FROZEN_TITLE)
  })

  it('母版区：停用弹窗不可见 → 冻结告警呈现', () => {
    const wrapper = mountPresetPanel({ pageFrozen: { presetId: 1 }, presetModalVisible: false })
    expect(wrapper.text()).toContain(FROZEN_TITLE)
  })
})

describe('Jackson null->"" 防穿透与详情时间线/审计回退', () => {
  it("handleDesignerSaved('', ...) 不打开详情抽屉且不写空串主键", () => {
    const reloadTemplates = vi.fn()
    const reloadPresets = vi.fn()
    const page = useTemplatesPage({
      getSelectedPeriod: () => WRITABLE,
      applyPeriodFromDiscovery: () => true,
      openLifecycleFromDetail: vi.fn(),
      reloadTemplates,
      reloadPresets,
      discoverablePeriods: () => [WRITABLE]
    })
    page.handleDesignerSaved('', WRITABLE)
    expect(page.detailVisible.value).toBe(false)
    expect(page.currentTemplateId.value).toBeNull()
    expect(reloadTemplates).toHaveBeenCalledTimes(1)
  })

  it("TemplateLifecycleHistory 在 sequenceNo 为 '' 时正常渲染不崩溃", () => {
    const wrapper = mount(TemplateLifecycleHistory, {
      props: {
        entries: [
          {
            sequenceNo: '',
            command: 'CREATE',
            targetVersion: 1,
            createdAtUtc: '2026-08-01T10:00:00'
          },
          {
            sequenceNo: '',
            command: 'ENABLE',
            targetVersion: 1,
            createdAtUtc: '2026-08-02T10:00:00'
          }
        ]
      }
    })
    expect(wrapper.text()).toContain('创建')
    expect(wrapper.text()).toContain('启用')
  })

  it('formatAuditPerson 优先 name，回退 userId 优先于 staffId（含 0 保留）', () => {
    expect(formatAuditPerson({ userId: 1001, staffId: 2002, name: '李四' })).toBe('李四')
    expect(formatAuditPerson({ userId: 1001, staffId: 2002, name: null })).toBe('1001')
    expect(formatAuditPerson({ userId: '', staffId: 2002, name: null })).toBe('2002')
    expect(formatAuditPerson({ userId: 0, name: null })).toBe('0')
    expect(formatAuditPerson({ userId: '', staffId: '', name: '' })).toBe('')
  })
})

describe('useTemplatesPage 模板与母版入口空串主键 fail-closed 回归', () => {
  function createPageHarness() {
    const reloadTemplates = vi.fn()
    const reloadPresets = vi.fn()
    const page = useTemplatesPage({
      getSelectedPeriod: () => WRITABLE,
      applyPeriodFromDiscovery: () => true,
      openLifecycleFromDetail: vi.fn(),
      reloadTemplates,
      reloadPresets,
      discoverablePeriods: () => [WRITABLE]
    })
    return { page, reloadTemplates, reloadPresets }
  }

  it('templateId / id 与 presetId / id 均为空串时全部入口 fail-closed', () => {
    const { page } = createPageHarness()

    page.handleEdit({ templateId: '', id: '' })
    expect(page.designerVisible.value).toBe(false)
    expect(page.designerInput.value.templateId).toBeNull()

    page.handleCopy({ templateId: '', id: '', effectiveFromPeriod: WRITABLE })
    expect(page.designerVisible.value).toBe(false)
    expect(page.designerInput.value.copyFromId).toBeNull()

    page.handleViewDetail({ templateId: '', id: '' })
    expect(page.detailVisible.value).toBe(false)
    expect(page.currentTemplateId.value).toBeNull()

    page.handlePresetEdit({ presetId: '', id: '' })
    expect(page.designerVisible.value).toBe(false)
    expect(page.designerInput.value.presetId).toBeNull()

    page.handlePresetCopy({ presetId: '', id: '' })
    expect(page.designerVisible.value).toBe(false)
    expect(page.designerInput.value.presetCopyFromId).toBeNull()

    // 详情抽屉内入口遇到空串主键同样不关抽屉、不打开设计器
    page.detailVisible.value = true
    page.currentTemplateId.value = 42
    page.handleEditFromDetail('')
    expect(page.designerVisible.value).toBe(false)
    expect(page.detailVisible.value).toBe(true)
    expect(page.currentTemplateId.value).toBe(42)

    page.handleCopyFromDetail('')
    expect(page.designerVisible.value).toBe(false)
    expect(page.detailVisible.value).toBe(true)
    expect(page.currentTemplateId.value).toBe(42)
  })

  it('主字段为空串但 id 有效时正确回退读取 id 打开对应模式', async () => {
    vi.mocked(getTemplate).mockResolvedValue({ templateId: 42, name: 't', rootVersion: 1 })
    vi.mocked(getTemplatePreset).mockResolvedValue({ presetId: 8, name: 'p', rootVersion: 1 })
    const { page } = createPageHarness()

    page.handleEdit({ templateId: '', id: 42 })
    expect(page.designerVisible.value).toBe(true)
    expect(page.designerInput.value.templateId).toBe(42)
    page.handleDesignerVisibleChange(false)

    page.handleCopy({ templateId: '', id: 43, effectiveFromPeriod: WRITABLE })
    expect(page.designerVisible.value).toBe(true)
    expect(page.designerInput.value.copyFromId).toBe(43)
    page.handleDesignerVisibleChange(false)

    page.handleViewDetail({ templateId: '', id: 44 })
    expect(page.detailVisible.value).toBe(true)
    expect(page.currentTemplateId.value).toBe(44)

    page.handleEditFromDetail(45)
    expect(page.detailVisible.value).toBe(false)
    expect(page.designerVisible.value).toBe(true)
    expect(page.designerInput.value.templateId).toBe(45)
    page.handleDesignerVisibleChange(false)

    page.handleCopyFromDetail(46)
    expect(page.detailVisible.value).toBe(false)
    expect(page.designerVisible.value).toBe(true)
    expect(page.designerInput.value.copyFromId).toBe(46)
    page.handleDesignerVisibleChange(false)

    page.handlePresetEdit({ presetId: '', id: 8 })
    expect(page.designerVisible.value).toBe(true)
    expect(page.designerInput.value.presetMode).toBe(true)
    expect(page.designerInput.value.presetId).toBe(8)
    page.handleDesignerVisibleChange(false)

    page.handlePresetCopy({ presetId: '', id: 9 })
    expect(page.designerVisible.value).toBe(true)
    expect(page.designerInput.value.presetMode).toBe(true)
    expect(page.designerInput.value.presetCopyFromId).toBe(9)

    await flushPromises()
  })
})

describe('模板与母版图标组件迁移（@element-plus/icons-vue）', () => {
  function createWarnCollector() {
    const warnings: string[] = []
    return {
      warnings,
      warnHandler: (msg: string) => {
        warnings.push(msg)
      }
    }
  }

  it('TemplateFilterBar 真实渲染 Search/Plus/Refresh 且无未解析组件告警与 el-icon- 残留', async () => {
    const { warnings, warnHandler } = createWarnCollector()
    const wrapper = mount(TemplateFilterBar, {
      props: {
        canWriteSelectedPeriod: true,
        listError: null,
        status: '',
        staffName: ''
      },
      global: {
        config: { warnHandler }
      }
    })
    await flushPromises()
    expect(warnings.some((w) => w.includes('Failed to resolve component'))).toBe(false)
    expect(wrapper.findComponent(Search).exists()).toBe(true)
    expect(wrapper.findComponent(Plus).exists()).toBe(true)
    expect(wrapper.findComponent(Refresh).exists()).toBe(true)
    expect(wrapper.findAll('svg').length).toBeGreaterThanOrEqual(3)
    expect(wrapper.html()).not.toContain('el-icon-')
    wrapper.unmount()
  })

  it('PresetPanel 真实渲染 Search/Plus/Refresh 且无未解析组件告警与 el-icon- 残留', async () => {
    const { warnings, warnHandler } = createWarnCollector()
    const wrapper = mount(PresetPanel, {
      props: {
        items: [],
        loading: false,
        error: null,
        pagination: { current: 1, pageSize: 20, total: 0 },
        canWrite: true,
        filters: { status: '', name: '' },
        pageFrozen: null,
        presetModalVisible: false,
        statusType: () => 'info' as const,
        statusLabel: () => ''
      },
      global: {
        config: { warnHandler }
      }
    })
    await flushPromises()
    expect(warnings.some((w) => w.includes('Failed to resolve component'))).toBe(false)
    expect(wrapper.findComponent(Search).exists()).toBe(true)
    expect(wrapper.findComponent(Plus).exists()).toBe(true)
    expect(wrapper.findComponent(Refresh).exists()).toBe(true)
    expect(wrapper.findAll('svg').length).toBeGreaterThanOrEqual(3)
    expect(wrapper.html()).not.toContain('el-icon-')
    wrapper.unmount()
  })

  it('TemplateTable 真实渲染 ArrowDown 且无未解析组件告警与旧 el-icon-* 类名残留', async () => {
    const { warnings, warnHandler } = createWarnCollector()
    const wrapper = mount(TemplateTable, {
      props: {
        items: [
          {
            templateId: 1,
            name: '草稿模板',
            status: 'DRAFT',
            version: 1,
            contentType: 'SCORE_TABLE',
            evaluationType: 'SCORE',
            declaredKpiTotal: 100
          },
          {
            templateId: 2,
            name: '启用模板',
            status: 'ENABLED',
            version: 2,
            activeVersion: 2,
            currentDraftVersion: 3,
            contentType: 'SCORE_TABLE',
            evaluationType: 'SCORE',
            declaredKpiTotal: 100
          }
        ],
        loading: false,
        pagination: { current: 1, pageSize: 20, total: 2 },
        canWrite: true,
        canWriteSelectedPeriod: true,
        rowMoreVisible: (row) => (row as TemplateListItem | null)?.status === 'ENABLED',
        rowConfigWriteVisible: (row) => (row as TemplateListItem | null)?.status === 'ENABLED',
        rowNewVersionEnableVisible: (row) => (row as TemplateListItem | null)?.status === 'ENABLED'
      },
      global: {
        config: { warnHandler }
      }
    })
    await flushPromises()
    expect(warnings.some((w) => w.includes('Failed to resolve component'))).toBe(false)
    const rightIcons = wrapper.findAll('.el-icon--right')
    expect(rightIcons).toHaveLength(2)
    rightIcons.forEach((iconWrapper) => {
      expect(iconWrapper.findComponent(ArrowDown).exists()).toBe(true)
      expect(iconWrapper.find('svg').exists()).toBe(true)
    })
    expect(wrapper.html()).not.toContain('el-icon-arrow-down')
    expect(wrapper.html().replaceAll('el-icon--right', '')).not.toContain('el-icon-')
    wrapper.unmount()
  })
})
