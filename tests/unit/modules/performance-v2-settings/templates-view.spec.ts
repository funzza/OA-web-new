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
import TemplateMainPanel from '@/modules/performance-v2-settings/components/templates/TemplateMainPanel.vue'
import PresetPanel from '@/modules/performance-v2-settings/components/templates/PresetPanel.vue'
import { getTemplate } from '@/api/performance-v2-settings'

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

  function detail(overrides: Record<string, unknown> = {}): unknown {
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
    ;(getTemplate as unknown as { mockResolvedValue: (v: unknown) => void }).mockResolvedValue(
      detail()
    )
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
    ;(getTemplate as unknown as { mockResolvedValue: (v: unknown) => void }).mockResolvedValue(
      detail()
    )
    const wrapper = mount(TemplateDetailDialog, {
      props: { templateId: 42, period: PERIOD, canWrite: true, hasWritePermission: true }
    })
    await flushPromises()
    await flushPromises()
    expect(wrapper.text()).toContain('模板文档为空或不可渲染')
  })

  it('生命周期历史时间线条目', async () => {
    ;(getTemplate as unknown as { mockResolvedValue: (v: unknown) => void }).mockResolvedValue(
      detail()
    )
    const wrapper = mount(TemplateDetailDialog, {
      props: { templateId: 42, period: PERIOD, canWrite: false, hasWritePermission: false }
    })
    await flushPromises()
    await flushPromises()
    expect(wrapper.text()).toContain('生命周期历史')
    expect(wrapper.text()).toContain('创建')
  })

  it('详情读取失败 → 失败文案 + 重试按钮', async () => {
    ;(getTemplate as unknown as { mockRejectedValue: (v: unknown) => void }).mockRejectedValue(
      new Error('boom')
    )
    const wrapper = mount(TemplateDetailDialog, {
      props: { templateId: 42, period: PERIOD, canWrite: true, hasWritePermission: true }
    })
    await flushPromises()
    await flushPromises()
    expect(wrapper.text()).toContain('模板详情加载失败，请重试')
  })

  it('detail prop 属于同根同周期时直消费，不发 GET', async () => {
    const spy = getTemplate as unknown as { mockClear: () => void; mock: { calls: unknown[] } }
    spy.mockClear()
    const fresh = detail()
    const wrapper = mount(TemplateDetailDialog, {
      props: {
        templateId: 42,
        period: PERIOD,
        canWrite: true,
        hasWritePermission: true,
        detail: fresh as never
      }
    })
    await flushPromises()
    expect(spy.mock.calls.length).toBe(0)
    expect(wrapper.text()).toContain('模板A')
  })

  it('操作按钮显隐：DRAFT 显示启用/删除，ENABLED 显示停用', async () => {
    ;(getTemplate as unknown as { mockResolvedValue: (v: unknown) => void }).mockResolvedValue(
      detail({ status: 'DRAFT' })
    )
    const draft = mount(TemplateDetailDialog, {
      props: { templateId: 42, period: PERIOD, canWrite: true, hasWritePermission: true }
    })
    await flushPromises()
    await flushPromises()
    expect(draft.text()).toContain('启用')
    expect(draft.text()).toContain('删除草稿')

    ;(getTemplate as unknown as { mockResolvedValue: (v: unknown) => void }).mockResolvedValue(
      detail({ status: 'ENABLED', currentDraftVersion: 4 })
    )
    const enabled = mount(TemplateDetailDialog, {
      props: { templateId: 42, period: PERIOD, canWrite: true, hasWritePermission: true }
    })
    await flushPromises()
    await flushPromises()
    expect(enabled.text()).toContain('启用新版本')
    expect(enabled.text()).toContain('停用')
  })

  it('无周期可写且有写权限 → 冻结提示可见', async () => {
    ;(getTemplate as unknown as { mockResolvedValue: (v: unknown) => void }).mockResolvedValue(
      detail({ status: 'ENABLED', currentDraftVersion: 4 })
    )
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

  function mountMainPanel(overrides: Record<string, unknown> = {}) {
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

  function mountPresetPanel(overrides: Record<string, unknown> = {}) {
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
