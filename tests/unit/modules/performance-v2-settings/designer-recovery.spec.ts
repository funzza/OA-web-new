/**
 * T-0041 返工专项单测（B5 / B6 / B7 / G1 / G2 / G9 / G10）。
 *
 * 对照旧 `src/views/performance/v2/templates/TemplateEditor.vue`（只读参照
 * 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - B5：结构化编辑区跟随权威文档同步（旧 setDesignerDocument :723-755 经
 *   setFormJson 同步画布；resetForFreshInit :659-686 的整场清场）
 * - B6：命令文档读取（旧 getCommandDocument :1240-1247）
 * - B7 / G1 / G2：stale 入口门禁、还原与自动刷新（旧 handleStaleVersion
 *   :1047-1101、refreshStaleDetail :1107-1145）
 * - G9：复制目标周期选择器的恢复态守卫（旧 showCopyTargetSelector :495-497）
 * - G10：恢复身份文案（旧 formatRecoveryIdentity :1223-1239）
 *
 * 全部经 mock 注入，不连后端（D19）。
 */
import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { DocumentCopy, Plus } from '@element-plus/icons-vue'
import type { TemplateDetail, TemplatePresetDetail } from '@/api/performance-v2-settings'
import KpiStructureEditor from '@/modules/performance-v2-settings/components/template-designer/KpiStructureEditor.vue'
import TemplateDesignerDialog from '@/modules/performance-v2-settings/components/template-designer/TemplateDesignerDialog.vue'
import {
  useTemplateDesigner,
  type TemplateDesignerInput,
  type UseTemplateDesignerReturn
} from '@/modules/performance-v2-settings/composables/useTemplateDesigner'
import { buildKpiAdjustmentDocument } from '@/modules/performance-v2-settings/models/kpi-adjustment-structure'

const PERIOD = { periodType: 'MONTHLY', periodKey: '2026-08' }
const PERIOD_DRIFT = { periodType: 'MONTHLY', periodKey: '2026-09' }
const WRITABLE_PERIODS = [
  { periodType: 'MONTHLY', periodKey: '2026-08', configWritable: true },
  { periodType: 'MONTHLY', periodKey: '2026-09', configWritable: true }
]

/** 权威详情行（与 scaffold 占位行刻意不同，便于识别陈旧行污染） */
const AUTHORITATIVE_ROWS = { kpiRows: [{ name: '指标甲', weight: '40', standard: '达标' }] }

/** 权威详情（模板） */
function templateDetail(overrides: Partial<TemplateDetail> = {}): TemplateDetail {
  return {
    templateId: 42,
    name: '模板A',
    status: 'DRAFT',
    rootVersion: 7,
    templateDocument: buildKpiAdjustmentDocument(AUTHORITATIVE_ROWS),
    ...overrides
  }
}

/** 权威详情（母版） */
function presetDetail(overrides: Partial<TemplatePresetDetail> = {}): TemplatePresetDetail {
  return {
    presetId: 8,
    name: '母版A',
    status: 'ENABLED',
    rootVersion: 4,
    templateDocument: buildKpiAdjustmentDocument(AUTHORITATIVE_ROWS),
    ...overrides
  }
}

/** 设计器入参工厂 */
function input(overrides: Partial<TemplateDesignerInput> = {}): TemplateDesignerInput {
  return {
    visible: true,
    templateId: null,
    copyFromId: null,
    period: PERIOD,
    copySourcePeriod: null,
    discoverablePeriods: WRITABLE_PERIODS,
    presetMode: false,
    presetId: null,
    presetCopyFromId: null,
    ...overrides
  }
}

/** 已知业务失败 Result（旧链路口径） */
function failedResult(reasonCode: string): unknown {
  return { code: -1, message: '后端说不行', data: { reasonCode } }
}

/** 组装被测 composable；getTemplate 第 2 次起返回 stale 刷新详情 */
function harness(
  options: {
    failWrite?: unknown
    staleDetail?: Partial<TemplateDetail> & Partial<TemplatePresetDetail>
  } = {}
) {
  const message = { success: vi.fn(), warning: vi.fn(), error: vi.fn() }
  const getCalls: Array<{ id: unknown; params: unknown }> = []
  const writes: Array<{ method: string; id: unknown; body: unknown; key: string }> = []
  let templateGetCount = 0
  let presetGetCount = 0
  let keyIndex = 0
  const designer = useTemplateDesigner({
    api: {
      getTemplate: vi.fn(async (id: string | number, params: unknown) => {
        getCalls.push({ id, params })
        templateGetCount += 1
        if (templateGetCount > 1 && options.staleDetail !== undefined) {
          return options.staleDetail
        }
        return templateDetail()
      }),
      getTemplatePreset: vi.fn(async (id: string | number) => {
        getCalls.push({ id, params: null })
        presetGetCount += 1
        if (presetGetCount > 1 && options.staleDetail !== undefined) {
          return options.staleDetail
        }
        return presetDetail()
      }),
      createTemplate: vi.fn(async (body: unknown, key: string) => {
        writes.push({ method: 'POST', id: null, body, key })
        if (options.failWrite) throw options.failWrite
        return { data: { templateId: 99 } }
      }),
      updateTemplate: vi.fn(async (id: string | number, body: unknown, key: string) => {
        writes.push({ method: 'PUT', id, body, key })
        if (options.failWrite) throw options.failWrite
        return { data: { templateId: id } }
      }),
      createTemplatePreset: vi.fn(async (body: unknown, key: string) => {
        writes.push({ method: 'POST', id: null, body, key })
        if (options.failWrite) throw options.failWrite
        return { data: { presetId: 77 } }
      }),
      updateTemplatePreset: vi.fn(async (id: string | number, body: unknown, key: string) => {
        writes.push({ method: 'PUT', id, body, key })
        if (options.failWrite) throw options.failWrite
        return { data: { presetId: id } }
      })
    },
    message,
    generateIdempotencyKey: () => 'key-' + ++keyIndex
  })
  return { designer, message, writes, getCalls }
}

/** 读取 KPI 结构编辑区表格当前行（name/weight/standard） */
function readEditorRows(
  wrapper: VueWrapper
): Array<{ name: string; weight: string; standard: string }> {
  return wrapper.findAll('.el-table__row').map((row) => {
    const inputs = row.findAll('input')
    return {
      name: (inputs[0].element as HTMLInputElement).value,
      weight: (inputs[1].element as HTMLInputElement).value,
      standard: (row.find('textarea').element as HTMLTextAreaElement).value
    }
  })
}

/** 文档内全部组件 id */
function documentIds(documentJson: unknown): string[] {
  const ids: string[] = []
  const walk = (node: unknown): void => {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) {
      node.forEach(walk)
      return
    }
    const candidate = node as { id?: unknown }
    if (typeof candidate.id === 'string') ids.push(candidate.id)
    Object.values(node).forEach(walk)
  }
  walk(documentJson)
  return ids
}

/** 文档内全部业务绑定名 */
function documentBindingNames(documentJson: unknown): string[] {
  const names: string[] = []
  const walk = (node: unknown): void => {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) {
      node.forEach(walk)
      return
    }
    const candidate = node as { options?: { name?: unknown } }
    if (candidate.options && typeof candidate.options.name === 'string') {
      names.push(candidate.options.name)
    }
    Object.values(node).forEach(walk)
  }
  walk(documentJson)
  return names
}

function mountKpiEditorHost(designer: UseTemplateDesignerReturn): VueWrapper {
  return mount(
    () =>
      h(KpiStructureEditor, {
        structure: designer.structure.value,
        structureError: designer.structureError.value,
        onChange: (next: {
          kpiRows: Array<{ name: string; weight: string; standard: string }>
        }) => {
          designer.setStructure(next)
        }
      }),
    { global: { plugins: [ElementPlus] } }
  )
}

describe('B5：KPI 结构表跟随权威文档同步', () => {
  it('编辑打开：权威 GET resolve 后表格=权威行；onEdit 不用陈旧行覆盖文档', async () => {
    let resolveDetail: (value: TemplateDetail) => void = () => {}
    const message = { success: vi.fn(), warning: vi.fn(), error: vi.fn() }
    const designer = useTemplateDesigner({
      api: {
        getTemplate: vi.fn(
          () =>
            new Promise<TemplateDetail>((resolve) => {
              resolveDetail = resolve
            })
        ),
        getTemplatePreset: vi.fn(async () => presetDetail()),
        createTemplate: vi.fn(async () => ({ data: { templateId: 99 } })),
        updateTemplate: vi.fn(async () => ({ data: { templateId: 42 } })),
        createTemplatePreset: vi.fn(async () => ({ data: { presetId: 77 } })),
        updateTemplatePreset: vi.fn(async () => ({ data: { presetId: 8 } }))
      },
      message
    })
    const wrapper = mountKpiEditorHost(designer)
    await flushPromises()

    // 上一次会话（新建）留下的陈旧行
    designer.init(input())
    await flushPromises()
    expect(readEditorRows(wrapper)).toEqual([
      { name: '指标占位', weight: '权重占位', standard: '标准占位' }
    ])

    // 关闭后重开为编辑：结构立即清空，表格不停留陈旧行
    designer.init(input({ visible: false }))
    designer.init(input({ templateId: 42 }))
    await flushPromises()
    expect(readEditorRows(wrapper)).toEqual([])

    // 在途 GET 期间提交被「模板文档为空」拦截，绝不用陈旧行发 PUT
    designer.name.value = '临时名'
    await designer.submit()
    await flushPromises()
    expect(message.warning).toHaveBeenCalledWith('模板文档为空，请先编制模板内容')

    // 权威 GET resolve → 表格同步权威行
    resolveDetail(templateDetail())
    await flushPromises()
    await flushPromises()
    expect(readEditorRows(wrapper)).toEqual([{ name: '指标甲', weight: '40', standard: '达标' }])

    // 用户编辑首行名称（回灌父级再回流）：文档必须由权威行生成
    await wrapper.findAll('.el-table__row')[0].find('input').setValue('指标甲-改')
    await flushPromises()
    expect(designer.document.value).toEqual(
      buildKpiAdjustmentDocument({
        kpiRows: [{ name: '指标甲-改', weight: '40', standard: '达标' }]
      })
    )
    expect(documentIds(designer.document.value)).toContain('biz_kpi1_score')
    expect(documentBindingNames(designer.document.value)).toContain('self_kpi_1_score')
    expect(documentBindingNames(designer.document.value)).toContain('self_kpi_score_total')
    wrapper.unmount()
  })

  it('用户编辑的回流不会自我覆盖本地副本（光标不丢、内容不闪）', async () => {
    const message = { success: vi.fn(), warning: vi.fn(), error: vi.fn() }
    const designer = useTemplateDesigner({
      api: {
        getTemplate: vi.fn(async () => templateDetail()),
        getTemplatePreset: vi.fn(async () => presetDetail()),
        createTemplate: vi.fn(async () => ({ data: { templateId: 99 } })),
        updateTemplate: vi.fn(async () => ({ data: { templateId: 42 } })),
        createTemplatePreset: vi.fn(async () => ({ data: { presetId: 77 } })),
        updateTemplatePreset: vi.fn(async () => ({ data: { presetId: 8 } }))
      },
      message
    })
    const wrapper = mountKpiEditorHost(designer)
    await flushPromises()
    designer.init(input({ templateId: 42 }))
    await flushPromises()
    await flushPromises()
    const firstRow = wrapper.findAll('.el-table__row')[0]
    await firstRow.find('input').setValue('指标甲-改')
    await flushPromises()
    // 连续第二次编辑：本地副本必须保留第一次的输入（自我回流不得清空）
    await firstRow.find('input').setValue('指标甲-再改')
    await flushPromises()
    expect(readEditorRows(wrapper)).toEqual([
      { name: '指标甲-再改', weight: '40', standard: '达标' }
    ])
    expect(designer.structure.value.kpiRows).toEqual([
      { name: '指标甲-再改', weight: '40', standard: '达标' }
    ])
    wrapper.unmount()
  })
})

describe('B6：命令文档读取（旧 getCommandDocument :1240-1247）', () => {
  it('PUT 命令 stale 恢复从 body.patch.templateDocument 还原文档', async () => {
    const h = harness({
      failWrite: failedResult('PERF_STALE_VERSION'),
      staleDetail: { rootVersion: 9, status: 'DRAFT' }
    })
    h.designer.init(input({ templateId: 42 }))
    await flushPromises()
    await flushPromises()
    h.designer.name.value = '模板A-改'
    await h.designer.submit()
    await flushPromises()
    await flushPromises()
    expect(h.designer.stalePending.value).toBe(true)
    expect(h.designer.loadError.value).toBeNull()
    expect(h.designer.structure.value.kpiRows).toEqual(AUTHORITATIVE_ROWS.kpiRows)
    expect(h.designer.document.value).toEqual(buildKpiAdjustmentDocument(AUTHORITATIVE_ROWS))
    expect(h.designer.name.value).toBe('模板A-改')
  })

  it('未知结果冻结重放同样从 body.patch.templateDocument 还原文档', async () => {
    const h = harness({ failWrite: new Error('network down') })
    h.designer.init(input({ templateId: 42 }))
    await flushPromises()
    await flushPromises()
    await h.designer.submit()
    await flushPromises()
    await flushPromises()
    expect(h.designer.replayPending.value).not.toBeNull()
    expect(h.designer.loadError.value).toBeNull()
    expect(h.designer.structure.value.kpiRows).toEqual(AUTHORITATIVE_ROWS.kpiRows)
    expect(h.designer.document.value).toEqual(buildKpiAdjustmentDocument(AUTHORITATIVE_ROWS))
  })

  it('stale 恢复跨关闭/重开仍从 patch 还原文档与名称', async () => {
    const h = harness({
      failWrite: failedResult('PERF_STALE_VERSION'),
      staleDetail: { rootVersion: 9, status: 'DRAFT' }
    })
    h.designer.init(input({ templateId: 42 }))
    await flushPromises()
    await flushPromises()
    h.designer.name.value = '模板A-改'
    await h.designer.submit()
    await flushPromises()
    await flushPromises()
    // 关闭后重开（恢复态跨会话存活）
    h.designer.init(input({ visible: false }))
    h.designer.init(input({ templateId: 43 }))
    await flushPromises()
    await flushPromises()
    expect(h.designer.stalePending.value).toBe(true)
    expect(h.designer.loadError.value).toBeNull()
    expect(h.designer.structure.value.kpiRows).toEqual(AUTHORITATIVE_ROWS.kpiRows)
    expect(h.designer.name.value).toBe('模板A-改')
  })
})

describe('B7：非 PUT 命令的 stale 早退（旧 :1066-1072）', () => {
  it('copy（POST）收到 stale：不发详情 GET、不进恢复态、提示重新提交', async () => {
    const h = harness({ failWrite: failedResult('PERF_STALE_VERSION') })
    h.designer.init(input({ copyFromId: 42 }))
    await flushPromises()
    await flushPromises()
    expect(h.getCalls).toHaveLength(1)
    h.designer.name.value = '副本'
    await h.designer.submit()
    await flushPromises()
    // 绝不发 stale 详情 GET（旧缺陷会铸 staleCommand 并 GET /templates/{id}）
    expect(h.getCalls).toHaveLength(1)
    expect(h.designer.stalePending.value).toBe(false)
    expect(h.designer.staleCommand.value).toBeNull()
    expect(h.designer.replayPending.value).toBeNull()
    expect(h.message.warning).toHaveBeenCalledWith('数据状态已变化，请重新提交')
    expect(h.message.error).not.toHaveBeenCalled()
    // 编辑器保持可用：立即重新提交走的是一条全新命令（新键）
    h.writes.length = 0
    await h.designer.submit()
    await flushPromises()
    expect(h.writes).toHaveLength(1)
    expect(h.writes[0].key).not.toBe('')
  })

  it('create（POST）收到 stale：同样只提示重新提交', async () => {
    const h = harness({ failWrite: failedResult('PERF_STALE_VERSION') })
    h.designer.init(input())
    await flushPromises()
    h.designer.name.value = '新模板'
    await h.designer.submit()
    await flushPromises()
    expect(h.getCalls).toHaveLength(0)
    expect(h.designer.stalePending.value).toBe(false)
    expect(h.message.warning).toHaveBeenCalledWith('数据状态已变化，请重新提交')
  })
})

describe('G1/G2：stale 入口自动刷新与刷新口径（旧 :1097-1100 / :1107-1145）', () => {
  it('stale 入口自动重读权威详情，并用所有者周期（活动周期漂移不参与）', async () => {
    const h = harness({
      failWrite: failedResult('PERF_STALE_VERSION'),
      staleDetail: { rootVersion: 9, status: 'DRAFT' }
    })
    h.designer.init(input({ templateId: 42 }))
    await flushPromises()
    await flushPromises()
    await h.designer.submit()
    await flushPromises()
    await flushPromises()
    // 自动刷新：无需用户点击「重新读取最新状态」
    expect(h.designer.staleReady.value).toBe(true)
    expect(h.designer.staleNewRootVersion.value).toBe(9)
    expect(h.designer.staleNewStatus.value).toBe('DRAFT')
    expect(h.getCalls).toHaveLength(2)
    expect(h.getCalls[1].params).toEqual({ periodType: 'MONTHLY', periodKey: '2026-08' })
    // 周期漂移：重开编辑器到另一周期（恢复态只进原所有者，input 被整体替换）
    h.designer.init(input({ templateId: 42, period: PERIOD_DRIFT }))
    await flushPromises()
    await h.designer.refreshStaleDetail()
    await flushPromises()
    await flushPromises()
    expect(h.getCalls).toHaveLength(3)
    // 刷新范围仍是所有者周期，绝不用活动 props 的 2026-09
    expect(h.getCalls[2].params).toEqual({ periodType: 'MONTHLY', periodKey: '2026-08' })
  })

  it('刷新得到 rootVersion=0：不置 ready，报「系统内部错误，请稍后重试」', async () => {
    const h = harness({
      failWrite: failedResult('PERF_STALE_VERSION'),
      staleDetail: { rootVersion: 0, status: 'DRAFT' }
    })
    h.designer.init(input({ templateId: 42 }))
    await flushPromises()
    await flushPromises()
    await h.designer.submit()
    await flushPromises()
    await flushPromises()
    expect(h.designer.stalePending.value).toBe(true)
    expect(h.designer.staleReady.value).toBe(false)
    expect(h.designer.staleLoadError.value).toBe('系统内部错误，请稍后重试')
    // 未 ready → 提交继续被拦截（提示取 staleLoadError，旧 :775 同口径）
    await h.designer.submit()
    await flushPromises()
    expect(h.writes).toHaveLength(1)
    expect(h.message.warning).toHaveBeenCalledWith('系统内部错误，请稍后重试')
  })
})

describe('G10：恢复身份与周期文案（旧 formatRecoveryIdentity :1223-1239）', () => {
  it('编辑模板 stale：含操作前缀、资源 id 与 formatPeriodLabel 周期', async () => {
    const h = harness({
      failWrite: failedResult('PERF_STALE_VERSION'),
      staleDetail: { rootVersion: 9, status: 'DRAFT' }
    })
    h.designer.init(input({ templateId: 42 }))
    await flushPromises()
    await flushPromises()
    await h.designer.submit()
    await flushPromises()
    await flushPromises()
    expect(h.designer.recoveryIdentityText.value).toBe('编辑模板 #42「模板A」· 2026-08 (月度)')
    expect(h.designer.recoveryPeriodLabel.value).toBe('2026-08 (月度)')
    expect(h.designer.staleAlertTitle.value).toContain(
      '数据已被他人更新 — 编辑模板 #42「模板A」· 2026-08 (月度)'
    )
  })

  it('新建模板冻结重放：新建前缀 + 周期，无资源 id', async () => {
    const h = harness({ failWrite: new Error('network down') })
    h.designer.init(input())
    await flushPromises()
    h.designer.name.value = '新模板'
    await h.designer.submit()
    await flushPromises()
    expect(h.designer.recoveryIdentityText.value).toBe('新建模板「新模板」· 2026-08 (月度)')
    expect(h.designer.replayAlertTitle.value).toContain('新建模板「新模板」· 2026-08 (月度)')
  })

  it('母版编辑 stale：母版前缀，且无周期文案（预设跨周期）', async () => {
    const h = harness({
      failWrite: failedResult('PERF_STALE_VERSION'),
      staleDetail: { rootVersion: 6, status: 'ENABLED' }
    })
    h.designer.init(input({ presetMode: true, presetId: 8 }))
    await flushPromises()
    await flushPromises()
    await h.designer.submit()
    await flushPromises()
    await flushPromises()
    expect(h.designer.recoveryIdentityText.value).toBe('编辑标准母版「母版A」')
    expect(h.designer.recoveryPeriodLabel.value).toBe('')
  })
})

describe('G9：复制目标周期选择器的恢复态守卫（旧 showCopyTargetSelector :495-497）', () => {
  /**
   * 挂载设计器弹窗。
   * stub teleport 使弹窗内容留在组件树内；预览面板与本用例无关。
   * jsdom 下 EP 交互组件内部 DOM 事件/测量受限（同仓库 templates-view.spec.ts
   * 与 department-scheme-editor-dialog.spec.ts 的 stub 口径）：el-tabs 的
   * ElTabBar watcher 与真实 el-select 的弹出层测量都会抛未处理错误，故以可识别
   * stub 代之——周期字段的渲染分支（选择器 vs 只读输入）仍由 v-if 真实把关。
   */
  function mountDialog(
    props: Partial<InstanceType<typeof TemplateDesignerDialog>['$props']>
  ): VueWrapper {
    return mount(TemplateDesignerDialog, {
      props: { visible: true, ...props },
      global: {
        plugins: [ElementPlus],
        stubs: {
          teleport: true,
          'designer-preview-panel': true,
          'el-tabs': true,
          'el-tab-pane': true,
          'el-select': {
            props: ['modelValue'],
            template: '<div class="copy-period-select"><slot /></div>'
          },
          'el-option': {
            props: ['value', 'label'],
            template: '<span class="copy-period-option">{{ label }}</span>'
          }
        }
      }
    })
  }
  it('恢复态（stale）不渲染可改周期的 el-select，改显所有者只读周期', async () => {
    const wrapper = mountDialog({
      isCopy: true,
      stalePending: true,
      staleReady: true,
      recoveryPeriodLabel: '2026-09 (月度)',
      periodLabel: '2026-08 (月度)',
      writableTargetPeriods: WRITABLE_PERIODS
    })
    await flushPromises()
    expect(wrapper.find('.copy-period-select').exists()).toBe(false)
    const periodInput = wrapper
      .findAll('input')
      .find((item) => (item.element as HTMLInputElement).value === '2026-09 (月度)')
    expect(periodInput, '恢复态应渲染只读周期输入').toBeTruthy()
    expect(periodInput!.attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('恢复态（冻结重放）同样不渲染可改周期的 el-select', async () => {
    const wrapper = mountDialog({
      isCopy: true,
      replayPending: true,
      recoveryPeriodLabel: '2026-09 (月度)',
      writableTargetPeriods: WRITABLE_PERIODS
    })
    await flushPromises()
    expect(wrapper.find('.copy-period-select').exists()).toBe(false)
    wrapper.unmount()
  })

  it('非恢复态 copy 仍渲染可改目标周期的选择器（正向对照）', async () => {
    const wrapper = mountDialog({
      isCopy: true,
      stalePending: false,
      replayPending: false,
      targetPeriodValue: 'MONTHLY|2026-09',
      periodLabel: '2026-08 (月度)',
      writableTargetPeriods: WRITABLE_PERIODS
    })
    await flushPromises()
    expect(wrapper.find('.copy-period-select').exists()).toBe(true)
    // 可写发现周期仍逐项渲染为选项
    const optionTexts = wrapper.findAll('.copy-period-option').map((item) => item.text())
    expect(optionTexts).toEqual(['2026-08 (月度)', '2026-09 (月度)'])
    wrapper.unmount()
  })
})

describe('设计器图标组件迁移（@element-plus/icons-vue）', () => {
  it('KpiStructureEditor 不 stub el-icon/el-button：真实渲染 Plus 图标且无未解析组件告警与 el-icon- 残留', async () => {
    const warnings: string[] = []
    const wrapper = mount(KpiStructureEditor, {
      props: {
        structure: AUTHORITATIVE_ROWS,
        structureError: null
      },
      global: {
        plugins: [ElementPlus],
        config: {
          warnHandler: (msg: string) => {
            warnings.push(msg)
          }
        }
      }
    })
    await flushPromises()
    expect(warnings.some((w) => w.includes('Failed to resolve component'))).toBe(false)
    expect(wrapper.findComponent(Plus).exists()).toBe(true)
    expect(wrapper.find('.kpi-toolbar button svg').exists()).toBe(true)
    expect(wrapper.html()).not.toContain('el-icon-')
    wrapper.unmount()
  })

  it('TemplateDesignerDialog 不 stub el-icon/el-button：真实渲染 DocumentCopy 图标且无未解析组件告警与 el-icon- 残留', async () => {
    const warnings: string[] = []
    const wrapper = mount(TemplateDesignerDialog, {
      props: { visible: true },
      global: {
        plugins: [ElementPlus],
        config: {
          warnHandler: (msg: string) => {
            warnings.push(msg)
          }
        },
        stubs: {
          teleport: true,
          'designer-preview-panel': true,
          'el-tabs': true,
          'el-tab-pane': true,
          'el-select': true,
          'el-option': true
        }
      }
    })
    await flushPromises()
    expect(warnings.some((w) => w.includes('Failed to resolve component'))).toBe(false)
    expect(wrapper.findComponent(DocumentCopy).exists()).toBe(true)
    expect(wrapper.find('.source-entry-bar button svg').exists()).toBe(true)
    expect(wrapper.html()).not.toContain('el-icon-')
    wrapper.unmount()
  })
})
