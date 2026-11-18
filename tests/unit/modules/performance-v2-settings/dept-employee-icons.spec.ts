/**
 * S4-3 部门/员工配置图标迁移（el-icon-* → @element-plus/icons-vue）与 Jackson "" 防御挂载单测。
 *
 * 验证要点：
 * - 不 stub el-icon / el-button，保证真实组件与图标 SVG 解析；
 * - 安装 Vue warnHandler 断言零 "Failed to resolve component" 告警；
 * - 断言 6 个组件/视图均渲染真实 SVG 图标且 wrapper.html() 不含残留 "el-icon-"；
 * - 覆盖 DepartmentConfigEditorDialog（option.version === "" 不显示裸 "v"）
 *   与 ParticipationTable（schemeId === "" 显示 "未选择"）及 EvaluatorCandidatePicker 空串防添加。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { Bottom, Delete, Plus, Refresh, Search, Top, Warning } from '@element-plus/icons-vue'
import type { Component } from 'vue'
import type {
  DepartmentSchemeRow,
  DirectoryRow
} from '@/modules/performance-v2-settings/models/department-config-tree'

const { apiMocks, routerPushSpy } = vi.hoisted(() => ({
  apiMocks: {
    batchEmployeeConfigs: vi.fn(),
    discoverPeriods: vi.fn(),
    getDepartmentConfig: vi.fn(),
    getMutualRelations: vi.fn(),
    getOrganizationDetail: vi.fn(),
    getOrganizationTree: vi.fn(),
    listDepartmentSchemes: vi.fn(),
    listEmployeeConfigs: vi.fn(),
    listStaffCandidates: vi.fn(),
    saveDepartmentEvaluators: vi.fn(),
    saveDepartmentParticipation: vi.fn(),
    saveMutualRelations: vi.fn(),
    generateIdempotencyKey: vi.fn(() => 'idem-fixed')
  },
  routerPushSpy: vi.fn()
}))

vi.mock('@/api/performance-v2-settings', () => apiMocks)
vi.mock('vue-router', () => ({
  useRoute: () => ({ path: '/performance/settings/departments', query: {} }),
  useRouter: () => ({ back: vi.fn(), push: routerPushSpy })
}))
vi.mock('@/core/permission', () => ({
  usePermission: () => ({ hasPermission: () => true })
}))

import DepartmentConfigEditorDialog from '@/modules/performance-v2-settings/components/departments/DepartmentConfigEditorDialog.vue'
import EvaluatorCandidatePicker from '@/modules/performance-v2-settings/components/departments/EvaluatorCandidatePicker.vue'
import MutualRelationMatrixPanel from '@/modules/performance-v2-settings/components/departments/MutualRelationMatrixPanel.vue'
import ParticipationTable from '@/modules/performance-v2-settings/components/departments/ParticipationTable.vue'
import DepartmentsView from '@/modules/performance-v2-settings/views/DepartmentsView.vue'
import EmployeeConfigsView from '@/modules/performance-v2-settings/views/EmployeeConfigsView.vue'
import EditorActionBar from '@/modules/performance-v2-settings/components/employees/editor/EditorActionBar.vue'
import EvaluatorTableSection from '@/modules/performance-v2-settings/components/employees/editor/EvaluatorTableSection.vue'

function makeRow(overrides: Partial<DirectoryRow> = {}): DirectoryRow {
  return {
    orgId: 1,
    orgCode: 'HQ',
    orgName: '总部',
    fullName: '总部',
    orgType: 1,
    upOrgId: null,
    depth: 0,
    treeState: 1,
    directoryDetail: { orgId: 1, state: 1, deleteMark: 0, type: 0, isVirtual: 0 },
    directoryKnown: true,
    active: true,
    temporary: false,
    selectable: true,
    directoryReason: '',
    persisted: true,
    configRoot: { id: 'c1', version: 2 },
    expectedVersion: 2,
    enabled: true,
    schemeId: 1001,
    evaluators: [
      { staffId: 9, name: '甲', orgName: '总部', stationName: '经理', sortNo: 1 },
      { staffId: 10, name: '乙', orgName: '总部', stationName: '主管', sortNo: 2 }
    ],
    hierarchyComplete: true,
    relationComplete: true,
    conflictOrgIds: [],
    conflictOrgNames: [],
    ...overrides
  }
}

function createWarnCollector() {
  const warnings: string[] = []
  return {
    warnings,
    warnHandler(msg: string): void {
      warnings.push(msg)
    }
  }
}

function assertCleanIcons(
  wrapper: VueWrapper,
  warnings: string[],
  expectedIcons: Component[]
): void {
  const resolveWarnings = warnings.filter((w) => w.includes('Failed to resolve component'))
  expect(resolveWarnings).toEqual([])
  expect(wrapper.html()).not.toContain('el-icon-')
  for (const icon of expectedIcons) {
    const iconWrapper = wrapper.findComponent(icon)
    expect(iconWrapper.exists()).toBe(true)
    expect(iconWrapper.find('svg').exists()).toBe(true)
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  apiMocks.listStaffCandidates.mockResolvedValue({
    list: [{ staffId: 88, staffName: '候选张三', orgName: '技术部', stationName: '工程师' }],
    total: 1
  })
  apiMocks.discoverPeriods.mockResolvedValue({
    code: 0,
    message: 'ok',
    data: {
      items: [{ periodType: 'MONTHLY', periodKey: '2026-08', configWritable: true }],
      serverDefault: { periodType: 'MONTHLY', periodKey: '2026-08', configWritable: true }
    }
  })
  apiMocks.getDepartmentConfig.mockResolvedValue([
    {
      orgId: 1,
      configRoot: { id: 'c1', version: 2 },
      enabled: true,
      schemeId: 1001,
      evaluators: [{ staffId: 9, name: '甲', sortNo: 1 }],
      hierarchyComplete: true,
      relationComplete: true
    }
  ])
  apiMocks.getOrganizationTree.mockResolvedValue([
    { orgId: 1, orgCode: 'HQ', fullName: '总部', shortName: '总部', upOrgId: null, state: 1 }
  ])
  apiMocks.getOrganizationDetail.mockResolvedValue({
    orgId: 1,
    state: 1,
    deleteMark: 0,
    type: 0,
    isVirtual: 0
  })
  apiMocks.listDepartmentSchemes.mockResolvedValue({
    items: [{ schemeId: 10, name: '方案A', version: 2, enabledVersionId: 1001 }],
    total: 1,
    hasNext: false
  })
})

describe('S4-3 部门/员工图标迁移与 Jackson "" 防御', () => {
  it('DepartmentConfigEditorDialog：渲染 Top/Bottom/Delete 图标且 version === "" 不渲染裸 v', async () => {
    const collector = createWarnCollector()
    const schemes: DepartmentSchemeRow[] = JSON.parse(
      JSON.stringify([
        { schemeId: 10, name: '有版本方案', version: 2, enabledVersionId: 1001 },
        { schemeId: 11, name: '空版本方案', version: '', enabledVersionId: 1002 }
      ])
    )
    const wrapper = mount(DepartmentConfigEditorDialog, {
      props: {
        visible: false,
        mode: 'participation',
        row: makeRow(),
        period: { periodType: 'MONTHLY', periodKey: '2026-08' },
        schemes,
        canWrite: true,
        saving: false,
        errors: [],
        fieldErrors: { organization: false, scheme: false, evaluators: false, evaluatorIds: [] },
        initialDraft: null,
        unknownResult: false
      },
      global: {
        plugins: [ElementPlus],
        config: { warnHandler: collector.warnHandler },
        stubs: {
          teleport: true,
          'el-select': {
            props: ['modelValue'],
            template: '<div class="select-stub"><slot /></div>'
          },
          'el-option': {
            props: ['label', 'value', 'disabled'],
            template: '<div class="option-stub"><slot>{{ label }}</slot></div>'
          }
        }
      }
    })
    await wrapper.setProps({ visible: true })
    await flushPromises()
    const picker = wrapper.findComponent(EvaluatorCandidatePicker)
    if (picker.exists()) {
      picker.vm.resetAndLoad()
      await flushPromises()
    }

    assertCleanIcons(wrapper, collector.warnings, [Top, Bottom, Delete, Search, Plus])
    const versionSpans = wrapper.findAll('.scheme-version')
    expect(versionSpans).toHaveLength(1)
    expect(versionSpans[0].text()).toBe('v2')
  })

  it('EvaluatorCandidatePicker：渲染 Search/Plus 图标并拦截空串 staffId 候选', async () => {
    const collector = createWarnCollector()
    const wrapper = mount(EvaluatorCandidatePicker, {
      props: {
        formDisabled: false,
        evaluators: []
      },
      global: {
        plugins: [ElementPlus],
        config: { warnHandler: collector.warnHandler }
      }
    })
    wrapper.vm.resetAndLoad()
    await flushPromises()

    assertCleanIcons(wrapper, collector.warnings, [Search, Plus])

    apiMocks.listStaffCandidates.mockResolvedValueOnce({
      list: JSON.parse(
        '[{"staffId":"","staffName":"空主键员工","orgName":"总部","stationName":"职员"}]'
      ),
      total: 1
    })
    wrapper.vm.resetAndLoad()
    await flushPromises()
    const rowButtons = wrapper.findAll('tbody button')
    expect(rowButtons.length).toBeGreaterThan(0)
    await rowButtons[0].trigger('click')
    expect(wrapper.emitted('add')).toBeUndefined()
  })

  it('MutualRelationMatrixPanel：渲染 Refresh 图标且无未解析告警', async () => {
    const collector = createWarnCollector()
    const wrapper = mount(MutualRelationMatrixPanel, {
      props: {
        loading: false,
        loadError: null,
        permissionDenied: false,
        participants: [{ orgId: 1, orgName: '总部' }],
        relations: [],
        completeness: null,
        relationVersion: 0,
        isFirstCreate: true,
        canWrite: true,
        readOnlyMessage: '',
        saving: false,
        unknownCommand: null
      },
      global: {
        plugins: [ElementPlus],
        config: { warnHandler: collector.warnHandler }
      }
    })
    await flushPromises()

    assertCleanIcons(wrapper, collector.warnings, [Refresh])
  })

  it('DepartmentsView：渲染 Refresh 与 Search 图标且无未解析告警', async () => {
    const collector = createWarnCollector()
    const wrapper = mount(DepartmentsView, {
      global: {
        plugins: [ElementPlus],
        config: { warnHandler: collector.warnHandler },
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
          DepartmentConfigEditorDialog: true,
          StaleReviewDialog: true
        }
      }
    })
    await flushPromises()
    await flushPromises()

    assertCleanIcons(wrapper, collector.warnings, [Refresh, Search])
  })

  it('EditorActionBar：渲染 Warning 图标且无未解析告警', () => {
    const collector = createWarnCollector()
    const wrapper = mount(EditorActionBar, {
      props: {
        readOnly: false,
        blockers: [{ code: 'PERF_EVALUATOR_REQUIRED', message: '至少需要一名考核人' }],
        saving: false,
        canSave: false
      },
      global: {
        plugins: [ElementPlus],
        config: { warnHandler: collector.warnHandler }
      }
    })

    assertCleanIcons(wrapper, collector.warnings, [Warning])
    expect(wrapper.text()).toContain('暂不能保存，请先处理')
  })

  it('EvaluatorTableSection：渲染 Warning 图标且无未解析告警', () => {
    const collector = createWarnCollector()
    const wrapper = mount(EvaluatorTableSection, {
      props: {
        evaluators: [],
        weightSum: 0,
        staffOptionsView: [],
        staffSearchLoading: false,
        readOnly: false,
        errors: [{ code: 'PERF_WEIGHT_SUM_INVALID', message: '考核人权重合计必须为100' }]
      },
      global: {
        plugins: [ElementPlus],
        config: { warnHandler: collector.warnHandler }
      }
    })

    assertCleanIcons(wrapper, collector.warnings, [Warning])
    expect(wrapper.text()).toContain('考核人权重合计必须为100')
  })

  it('ParticipationTable：schemeId 为空串 "" 时显示"未选择"且不调用 schemeNameOf', async () => {
    const schemeNameOf = vi.fn((id: unknown) => '方案 ' + String(id))
    const wrapper = mount(ParticipationTable, {
      props: {
        rows: [makeRow({ schemeId: '' })],
        canConfigure: () => true,
        schemeNameOf,
        evaluatorSummaryOf: () => '甲'
      },
      global: {
        plugins: [ElementPlus]
      }
    })
    await flushPromises()

    expect(wrapper.text()).toContain('未选择')
    expect(schemeNameOf).not.toHaveBeenCalled()
  })

  it('EmployeeConfigsView：行 staffId 为空串 "" 时点击操作按钮 fail-closed 不触发路由跳转', async () => {
    apiMocks.listEmployeeConfigs.mockResolvedValue({
      items: [
        {
          staffId: '',
          staffName: '空主键员工',
          orgName: '总部',
          readiness: 'READY',
          enabled: true,
          version: 1
        }
      ],
      page: 1,
      pageSize: 20,
      total: 1
    })
    const wrapper = mount(EmployeeConfigsView, {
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
          BatchConfigDialog: true
        }
      }
    })
    await flushPromises()
    await flushPromises()

    const rowBtn = wrapper
      .findAll('tbody button')
      .find((b) => ['编辑', '配置考核'].includes(b.text().trim()))
    expect(rowBtn).toBeTruthy()
    await rowBtn!.trigger('click')
    await wrapper.find('tbody tr').trigger('click')
    expect(routerPushSpy).not.toHaveBeenCalled()
  })
})
