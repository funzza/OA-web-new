/**
 * T-0041 模板设计器编排单测。
 *
 * 对照旧 `src/views/performance/v2/templates/TemplateEditor.vue`（基准
 * 76d3468）：四态初始化与 loadSeq 乱序防护（:564-719）、提交命令装配与 kind
 * 路由（:803-872）、结果分类与根 id 解析（:946-1010）、未知结果冻结重放
 * （:1015-1020）、stale 恢复链（:1047-1145）、来源注入消毒。
 */
import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { BusinessError } from '@/core/http'
import type { TemplateDetail, TemplatePresetDetail } from '@/api/performance-v2-settings'
import {
  injectDocumentIntoDesigner,
  useTemplateDesigner
} from '@/modules/performance-v2-settings/composables/useTemplateDesigner'
import {
  activeOperation,
  assemblePresetCommand,
  assembleTemplateCommand,
  resolveSavedResourceId
} from '@/modules/performance-v2-settings/composables/templateDesignerCommands'
import type { TemplateDesignerInput } from '@/modules/performance-v2-settings/composables/useTemplateDesigner'
import { sanitizeSourceDocument } from '@/modules/performance-v2-settings/models/template-preset-model'

const PERIOD = { periodType: 'MONTHLY', periodKey: '2026-08' }
const WRITABLE_PERIODS = [
  { periodType: 'MONTHLY', periodKey: '2026-08', configWritable: true },
  { periodType: 'MONTHLY', periodKey: '2026-09', configWritable: true }
]

/** 模板详情 */
function templateDetail(overrides: Partial<TemplateDetail> = {}): TemplateDetail {
  return {
    templateId: 42,
    name: '模板A',
    status: 'DRAFT',
    rootVersion: 7,
    version: 3,
    templateDocument: {
      formConfig: { performanceTemplateSchema: 'KPI_ADJUSTMENT_V1' },
      widgetList: [
        {
          type: 'table',
          rows: [
            {
              cols: [
                {
                  type: 'table-cell',
                  widgetList: [
                    {
                      id: 'statictext_title',
                      type: 'static-text',
                      options: { name: 'statictext_title', textContent: '绩效考核表' }
                    }
                  ]
                }
              ]
            },
            {
              cols: [
                {
                  type: 'table-cell',
                  widgetList: [
                    {
                      id: 'staffInfo',
                      type: 'static-text',
                      options: { name: 'staffInfo', textContent: '' }
                    }
                  ]
                }
              ]
            },
            {
              cols: [
                {
                  type: 'table-cell',
                  widgetList: [
                    {
                      id: 'statictext_kpi_section',
                      type: 'static-text',
                      options: { name: 'statictext_kpi_section', textContent: 'A. 关键指标' }
                    }
                  ]
                }
              ]
            },
            { cols: [{ type: 'table-cell', widgetList: [] }] },
            { cols: [{ type: 'table-cell', widgetList: [] }] },
            {
              cols: [
                {
                  type: 'table-cell',
                  widgetList: [
                    {
                      id: 'statictext_kpi_row_1',
                      type: 'static-text',
                      options: { name: 'statictext_kpi_row_1', textContent: '1' }
                    },
                    {
                      id: 'statictext_kpi_row_2',
                      type: 'static-text',
                      options: { name: 'statictext_kpi_row_2', textContent: '指标甲' }
                    },
                    {
                      id: 'statictext_kpi_row_3',
                      type: 'static-text',
                      options: { name: 'statictext_kpi_row_3', textContent: '40' }
                    },
                    {
                      id: 'statictext_kpi_row_4',
                      type: 'static-text',
                      options: { name: 'statictext_kpi_row_4', textContent: '达标' }
                    }
                  ]
                }
              ]
            },
            {
              cols: [
                {
                  type: 'table-cell',
                  widgetList: [
                    {
                      id: 'biz_kpi1_score',
                      type: 'textarea',
                      options: { name: 'self_kpi_1_score', textContent: '' }
                    },
                    {
                      id: 'biz_kpi1_completion',
                      type: 'textarea',
                      options: { name: 'self_kpi_1_completion', textContent: '' }
                    },
                    {
                      id: 'biz_kpi1_eval_score',
                      type: 'textarea',
                      options: { name: 'evaluator_kpi_1_score', textContent: '' }
                    },
                    {
                      id: 'biz_kpi1_eval_remark',
                      type: 'textarea',
                      options: { name: 'evaluator_kpi_1_remark', textContent: '' }
                    }
                  ]
                }
              ]
            },
            {
              cols: [
                {
                  type: 'table-cell',
                  widgetList: [
                    {
                      id: 'statictext_subtotal_1',
                      type: 'static-text',
                      options: { name: 'statictext_subtotal_1', textContent: '小计' }
                    }
                  ]
                }
              ]
            },
            {
              cols: [
                {
                  type: 'table-cell',
                  widgetList: [
                    {
                      id: 'biz_fixed_1',
                      type: 'textarea',
                      options: { name: 'self_kpi_score_total', textContent: '' }
                    },
                    {
                      id: 'biz_fixed_2',
                      type: 'textarea',
                      options: { name: 'evaluator_kpi_score_total', textContent: '' }
                    }
                  ]
                }
              ]
            },
            {
              cols: [
                {
                  type: 'table-cell',
                  widgetList: [
                    {
                      id: 'statictext_adj_section',
                      type: 'static-text',
                      options: { name: 'statictext_adj_section', textContent: 'B. 加减分项' }
                    }
                  ]
                }
              ]
            },
            { cols: [{ type: 'table-cell', widgetList: [] }] },
            { cols: [{ type: 'table-cell', widgetList: [] }] },
            {
              cols: [
                {
                  type: 'table-cell',
                  widgetList: [
                    {
                      id: 'statictext_bonus',
                      type: 'static-text',
                      options: { name: 'statictext_bonus', textContent: '加分项' }
                    }
                  ]
                }
              ]
            },
            {
              cols: [
                {
                  type: 'table-cell',
                  widgetList: [
                    {
                      id: 'biz_fixed_3',
                      type: 'textarea',
                      options: { name: 'self_bonus_score', textContent: '' }
                    },
                    {
                      id: 'biz_fixed_4',
                      type: 'textarea',
                      options: { name: 'self_bonus_reason', textContent: '' }
                    },
                    {
                      id: 'biz_fixed_5',
                      type: 'textarea',
                      options: { name: 'evaluator_bonus_score', textContent: '' }
                    },
                    {
                      id: 'biz_fixed_6',
                      type: 'textarea',
                      options: { name: 'evaluator_bonus_reason', textContent: '' }
                    }
                  ]
                }
              ]
            },
            {
              cols: [
                {
                  type: 'table-cell',
                  widgetList: [
                    {
                      id: 'statictext_deduction',
                      type: 'static-text',
                      options: { name: 'statictext_deduction', textContent: '减分项' }
                    }
                  ]
                }
              ]
            },
            {
              cols: [
                {
                  type: 'table-cell',
                  widgetList: [
                    {
                      id: 'biz_fixed_7',
                      type: 'textarea',
                      options: { name: 'self_deduction_score', textContent: '' }
                    },
                    {
                      id: 'biz_fixed_8',
                      type: 'textarea',
                      options: { name: 'self_deduction_reason', textContent: '' }
                    },
                    {
                      id: 'biz_fixed_9',
                      type: 'textarea',
                      options: { name: 'evaluator_deduction_score', textContent: '' }
                    },
                    {
                      id: 'biz_fixed_10',
                      type: 'textarea',
                      options: { name: 'evaluator_deduction_reason', textContent: '' }
                    }
                  ]
                }
              ]
            },
            {
              cols: [
                {
                  type: 'table-cell',
                  widgetList: [
                    {
                      id: 'statictext_subtotal_2',
                      type: 'static-text',
                      options: { name: 'statictext_subtotal_2', textContent: '小计' }
                    }
                  ]
                }
              ]
            },
            {
              cols: [
                {
                  type: 'table-cell',
                  widgetList: [
                    {
                      id: 'biz_fixed_11',
                      type: 'textarea',
                      options: { name: 'self_adjustment_score_total', textContent: '' }
                    },
                    {
                      id: 'biz_fixed_12',
                      type: 'textarea',
                      options: { name: 'evaluator_adjustment_score_total', textContent: '' }
                    }
                  ]
                }
              ]
            },
            {
              cols: [
                {
                  type: 'table-cell',
                  widgetList: [
                    {
                      id: 'statictext_total',
                      type: 'static-text',
                      options: { name: 'statictext_total', textContent: '总计' }
                    }
                  ]
                }
              ]
            },
            {
              cols: [
                {
                  type: 'table-cell',
                  widgetList: [
                    {
                      id: 'biz_fixed_13',
                      type: 'textarea',
                      options: { name: 'self_total_score', textContent: '' }
                    },
                    {
                      id: 'biz_fixed_14',
                      type: 'textarea',
                      options: { name: 'evaluator_total_score', textContent: '' }
                    }
                  ]
                }
              ]
            }
          ]
        }
      ]
    },
    ...overrides
  }
}

/** 预设详情 */
function presetDetail(overrides: Partial<TemplatePresetDetail> = {}): TemplatePresetDetail {
  return {
    presetId: 8,
    name: '母版A',
    status: 'ENABLED',
    rootVersion: 4,
    templateDocument: templateDetail().templateDocument,
    ...overrides
  }
}

/** 输入工厂 */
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

/** 组装被测 composable */
function harness(
  options: {
    getTemplate?: TemplateDetail
    failGetTemplate?: boolean
    getPreset?: TemplatePresetDetail
    failWrite?: unknown
    writeResult?: unknown
    getTemplateForStale?: TemplateDetail
  } = {}
) {
  const message = { success: vi.fn(), warning: vi.fn(), error: vi.fn() }
  const writes: Array<{ kind: string; method: string; id: unknown; body: unknown; key: string }> =
    []
  const saved: Array<{ id: unknown; period: unknown }> = []
  let keyIndex = 0
  const keys = ['k1', 'k2', 'k3', 'k4']
  let templateGetCount = 0

  const api = {
    getTemplate: vi.fn(async () => {
      templateGetCount += 1
      if (options.failGetTemplate) throw new Error('load failed')
      // stale 刷新读取最新权威（更高 rootVersion）
      if (templateGetCount > 1 && options.getTemplateForStale !== undefined) {
        return options.getTemplateForStale
      }
      return options.getTemplate ?? templateDetail()
    }),
    getTemplatePreset: vi.fn(async () => options.getPreset ?? presetDetail()),
    createTemplate: vi.fn(async (body: unknown, key: string) => {
      writes.push({ kind: 'template', method: 'POST', id: null, body, key })
      if (options.failWrite) throw options.failWrite
      return options.writeResult ?? { data: { templateId: 99 } }
    }),
    updateTemplate: vi.fn(async (id: string | number, body: unknown, key: string) => {
      writes.push({ kind: 'template', method: 'PUT', id, body, key })
      if (options.failWrite) throw options.failWrite
      return options.writeResult ?? { data: { templateId: id } }
    }),
    createTemplatePreset: vi.fn(async (body: unknown, key: string) => {
      writes.push({ kind: 'preset', method: 'POST', id: null, body, key })
      if (options.failWrite) throw options.failWrite
      return { data: { presetId: 77 } }
    }),
    updateTemplatePreset: vi.fn(async (id: string | number, body: unknown, key: string) => {
      writes.push({ kind: 'preset', method: 'PUT', id, body, key })
      if (options.failWrite) throw options.failWrite
      return { data: { presetId: id } }
    })
  }

  const designer = useTemplateDesigner({
    api,
    message,
    generateIdempotencyKey: () => keys[keyIndex++] || 'k-extra',
    onSaved: (id, period) => saved.push({ id, period })
  })
  return { designer, message, writes, saved, keys, api }
}

/** 已知业务失败 Result */
function failedResult(reasonCode: string): unknown {
  return { code: -1, message: '后端说不行', data: { reasonCode } }
}

/**
 * 新统一 http 通道对 HTTP 200 业务失败的 rejection 形态：
 * BusinessError 把原始 Result 信封挂在 `.raw`（src/core/http/types.ts:35-45）。
 */
function businessRejection(reasonCode: string): BusinessError {
  return new BusinessError(-1, '后端说不行', failedResult(reasonCode))
}

/** 新统一 http 通道对传输失败的 rejection 形态：.raw 不是 Result 形状 */
function businessTransportRejection(): BusinessError {
  return new BusinessError(-1, '网络错误', new Error('Network Error'))
}

describe('初始化四态', () => {
  it('新建：从 scaffold 反解析（n=1 占位文本），名称空', async () => {
    const h = harness()
    h.designer.init(input())
    await flushPromises()
    expect(h.designer.name.value).toBe('')
    expect(h.designer.structure.value.kpiRows).toEqual([
      { name: '指标占位', weight: '权重占位', standard: '标准占位' }
    ])
    expect(h.designer.modalTitle.value).toBe('新建考核表模板')
    expect(h.designer.submitLabel.value).toBe('创建')
  })

  it('编辑：读权威详情并反解析，捕获 rootVersion，标题「编辑考核表模板」', async () => {
    const h = harness()
    h.designer.init(input({ templateId: 42 }))
    await flushPromises()
    await flushPromises()
    expect(h.designer.name.value).toBe('模板A')
    expect(h.designer.structure.value.kpiRows).toEqual([
      { name: '指标甲', weight: '40', standard: '达标' }
    ])
    expect(h.designer.modalTitle.value).toBe('编辑考核表模板')
    expect(h.designer.submitLabel.value).toBe('保存')
  })

  it('复制：名称加「 (副本)」后缀，目标周期默认可写项', async () => {
    const h = harness()
    h.designer.init(input({ copyFromId: 42 }))
    await flushPromises()
    await flushPromises()
    expect(h.designer.name.value).toBe('模板A (副本)')
    expect(h.designer.isCopy.value).toBe(true)
    expect(h.designer.targetPeriodValue.value).toBe('MONTHLY|2026-08')
    expect(h.designer.modalTitle.value).toBe('复制考核表模板')
  })

  it('预设编辑：读预设详情，标题「编辑标准母版」', async () => {
    const h = harness()
    h.designer.init(input({ presetMode: true, presetId: 8 }))
    await flushPromises()
    await flushPromises()
    expect(h.designer.name.value).toBe('母版A')
    expect(h.designer.modalTitle.value).toBe('编辑标准母版')
    expect(h.designer.submitLabel.value).toBe('保存')
  })

  it('预设复制：名称加后缀，标题「复制标准母版」', async () => {
    const h = harness()
    h.designer.init(input({ presetMode: true, presetCopyFromId: 8 }))
    await flushPromises()
    await flushPromises()
    expect(h.designer.name.value).toBe('母版A (副本)')
    expect(h.designer.modalTitle.value).toBe('复制标准母版')
  })

  it('详情读取失败 → 加载错误文案', async () => {
    const h = harness({ failGetTemplate: true })
    h.designer.init(input({ templateId: 42 }))
    await flushPromises()
    await flushPromises()
    expect(h.designer.loadError.value).toBe('模板加载失败，请重试')
    expect(h.designer.loading.value).toBe(false)
  })

  it('loadSeq 乱序防护：迟到的旧初始化响应不落地', async () => {
    // 可调用的挂起解析器：初值给 no-op，避免 `| null` 声明把调用面收窄成 never
    let resolveFirst: (value: TemplateDetail) => void = () => {}
    const message = { success: vi.fn(), warning: vi.fn(), error: vi.fn() }
    let call = 0
    const designer = useTemplateDesigner({
      api: {
        getTemplate: vi.fn(() => {
          call += 1
          if (call === 1) {
            return new Promise<TemplateDetail>((resolve) => (resolveFirst = resolve))
          }
          return Promise.resolve(templateDetail({ name: '第二个' }))
        }),
        getTemplatePreset: vi.fn(async () => presetDetail()),
        createTemplate: vi.fn(async () => ({ data: { templateId: 1 } })),
        updateTemplate: vi.fn(async () => ({})),
        createTemplatePreset: vi.fn(async () => ({})),
        updateTemplatePreset: vi.fn(async () => ({}))
      },
      message
    })
    designer.init(input({ templateId: 42 }))
    await flushPromises()
    // 第一次在途时重开第二个编辑器
    designer.init(input({ templateId: 43 }))
    await flushPromises()
    await flushPromises()
    // 迟到的第一次响应不得覆盖
    resolveFirst(templateDetail({ name: '第一个' }))
    await flushPromises()
    await flushPromises()
    expect(designer.name.value).toBe('第二个')
  })
})

describe('提交命令装配', () => {
  it('新建：POST /templates，create 体无 expectedVersion，targetPeriod 为页面周期', async () => {
    const h = harness()
    h.designer.init(input())
    await flushPromises()
    h.designer.name.value = '新模板'
    await h.designer.submit()
    await flushPromises()
    expect(h.writes).toHaveLength(1)
    expect(h.writes[0].kind).toBe('template')
    expect(h.writes[0].method).toBe('POST')
    const body = h.writes[0].body as {
      name?: string
      contentType?: string
      evaluationType?: string
      declaredKpiTotal?: number
      effectiveFromPeriod?: unknown
      expectedVersion?: number
    }
    expect(body.name).toBe('新模板')
    expect(body.contentType).toBe('SCORE_TABLE')
    expect(body.evaluationType).toBe('SCORE')
    expect(body.declaredKpiTotal).toBe(100)
    expect(body.effectiveFromPeriod).toEqual(PERIOD)
    expect('expectedVersion' in body).toBe(false)
    expect(h.message.success).toHaveBeenCalledWith('创建成功')
    expect(h.saved[0].id).toBe(99)
    expect(h.saved[0].period).toEqual(PERIOD)
  })

  it('编辑：PUT /templates/{id}，expectedVersion 为详情 rootVersion', async () => {
    const h = harness()
    h.designer.init(input({ templateId: 42 }))
    await flushPromises()
    await flushPromises()
    await h.designer.submit()
    await flushPromises()
    expect(h.writes[0].method).toBe('PUT')
    expect(h.writes[0].id).toBe(42)
    const body = h.writes[0].body as { expectedVersion?: number; patch?: object }
    expect(body.expectedVersion).toBe(7)
    expect(Object.keys(body.patch ?? {}).sort()).toEqual([
      'contentType',
      'declaredKpiTotal',
      'evaluationType',
      'name',
      'templateDocument'
    ])
    expect(h.message.success).toHaveBeenCalledWith('保存成功')
  })

  it('预设新建：POST /template-presets，体恰两字段且无周期', async () => {
    const h = harness()
    h.designer.init(input({ presetMode: true }))
    await flushPromises()
    h.designer.name.value = '新母版'
    await h.designer.submit()
    await flushPromises()
    expect(h.writes[0].kind).toBe('preset')
    expect(h.writes[0].method).toBe('POST')
    const body = h.writes[0].body as object
    expect(Object.keys(body).sort()).toEqual(['name', 'templateDocument'])
    expect('expectedVersion' in body).toBe(false)
    expect('effectiveFromPeriod' in body).toBe(false)
    expect(h.saved[0].id).toBe(77)
  })

  it('预设编辑：PUT /template-presets/{id}，expectedVersion 来自详情 rootVersion', async () => {
    const h = harness()
    h.designer.init(input({ presetMode: true, presetId: 8 }))
    await flushPromises()
    await flushPromises()
    await h.designer.submit()
    await flushPromises()
    expect(h.writes[0].method).toBe('PUT')
    expect(h.writes[0].id).toBe(8)
    expect((h.writes[0].body as { expectedVersion?: number }).expectedVersion).toBe(4)
  })

  it('名称校验失败不发写', async () => {
    const h = harness()
    h.designer.init(input())
    await flushPromises()
    h.designer.name.value = ''
    await h.designer.submit()
    await flushPromises()
    expect(h.writes).toHaveLength(0)
    // G7：文案取旧提交路径 shared/validation.js:257-259（「模板名称不能为空」），
    // 不再是旧死函数 templateModel.js:56 的「请填写模板名称」
    expect(h.message.warning).toHaveBeenCalledWith('模板名称不能为空')
  })

  it('结构自检失败不发写', async () => {
    const h = harness()
    h.designer.init(input())
    await flushPromises()
    h.designer.name.value = 'x'
    // 删除所有 KPI 行 → n=0，后端形状门不允许
    h.designer.setStructure({ kpiRows: [] })
    await h.designer.submit()
    await flushPromises()
    expect(h.writes).toHaveLength(0)
    expect(h.message.warning).toHaveBeenCalled()
  })

  it('复制目标周期无效时拒绝', async () => {
    const h = harness()
    h.designer.init(input({ copyFromId: 42 }))
    await flushPromises()
    await flushPromises()
    h.designer.name.value = '副本'
    h.designer.targetPeriodValue.value = 'MONTHLY|2099-01'
    await h.designer.submit()
    await flushPromises()
    expect(h.writes).toHaveLength(0)
    expect(h.message.warning).toHaveBeenCalledWith('请选择有效的目标生效周期')
  })
})

describe('结果分类与恢复态', () => {
  it('未知结果 → 冻结整条命令，只允许同键重放', async () => {
    const h = harness({ failWrite: new Error('network down') })
    h.designer.init(input())
    await flushPromises()
    h.designer.name.value = '新模板'
    await h.designer.submit()
    await flushPromises()
    expect(h.designer.replayPending.value).not.toBeNull()
    expect(h.message.error).toHaveBeenCalledWith(
      expect.stringContaining('结果未知，本次提交已冻结')
    )
    // 恢复态下名称被还原为命令所有者
    expect(h.designer.name.value).toBe('新模板')
    // 再提交 → 只重放同键
    await h.designer.submit()
    await flushPromises()
    expect(h.writes).toHaveLength(2)
    expect(h.writes[1].key).toBe(h.writes[0].key)
  })

  it('未知结果恢复态跨关闭/重开存活', async () => {
    const h = harness({ failWrite: new Error('network down') })
    h.designer.init(input())
    await flushPromises()
    h.designer.name.value = '新模板'
    await h.designer.submit()
    await flushPromises()
    // 关闭后重开（同一 composable 实例）
    h.designer.init(input({ visible: false }))
    h.designer.init(input({ templateId: 42 }))
    await flushPromises()
    await flushPromises()
    expect(h.designer.replayPending.value).not.toBeNull()
    expect(h.designer.modalTitle.value).toBe('新建考核表模板')
  })

  it('stale → 入口自动重读权威详情，须勾选后才用新键重建', async () => {
    const h = harness({
      failWrite: failedResult('PERF_STALE_VERSION'),
      getTemplateForStale: templateDetail({ rootVersion: 9, status: 'DRAFT' })
    })
    h.designer.init(input({ templateId: 42 }))
    await flushPromises()
    await flushPromises()
    await h.designer.submit()
    await flushPromises()
    await flushPromises()
    expect(h.designer.stalePending.value).toBe(true)
    // G1：stale 入口自动重读（旧 handleStaleVersion :1100 尾部 refreshStaleDetail），
    // 不再要求用户先点「重新读取最新状态」
    expect(h.designer.staleReady.value).toBe(true)
    expect(h.designer.staleNewRootVersion.value).toBe(9)
    // 未勾选 → 拒绝
    await h.designer.submit()
    await flushPromises()
    expect(h.writes).toHaveLength(1)
    expect(h.message.warning).toHaveBeenCalledWith('请先勾选已查看最新状态')
    // 勾选后用刷新 rootVersion + 新键重建
    h.designer.staleConfirmed.value = true
    await h.designer.submit()
    await flushPromises()
    expect(h.writes).toHaveLength(2)
    expect(h.writes[1].key).not.toBe(h.writes[0].key)
    expect((h.writes[1].body as { expectedVersion?: number }).expectedVersion).toBe(9)
  })

  it('放弃恢复 → 恢复态清空', async () => {
    const h = harness({ failWrite: failedResult('PERF_STALE_VERSION') })
    h.designer.init(input({ templateId: 42 }))
    await flushPromises()
    await flushPromises()
    await h.designer.submit()
    await flushPromises()
    h.designer.abandonStaleRecovery()
    await flushPromises()
    expect(h.designer.stalePending.value).toBe(false)
    expect(h.designer.staleCommand.value).toBeNull()
  })

  it('B7：BusinessError 包 PERF_STALE_VERSION 的 create（POST）→ 仅提示重新提交，不进恢复态', async () => {
    // 回归 T-0041 task-4：未归一化时 reasonOf 恒 null，stale 分支运行期不可达
    // （旧 :1066-1072：create/copy 无 expectedVersion，不可能 stale）
    const h = harness({ failWrite: businessRejection('PERF_STALE_VERSION') })
    h.designer.init(input())
    await flushPromises()
    h.designer.name.value = '新模板'
    await h.designer.submit()
    await flushPromises()
    expect(h.designer.stalePending.value).toBe(false)
    expect(h.designer.replayPending.value).toBeNull()
    expect(h.message.error).not.toHaveBeenCalled()
    expect(h.message.warning).toHaveBeenCalledWith('数据状态已变化，请重新提交')
  })

  it('BusinessError 传输失败形态 → 冻结重放、loading 复位、消息含「结果未知」', async () => {
    const h = harness({ failWrite: businessTransportRejection() })
    h.designer.init(input())
    await flushPromises()
    h.designer.name.value = '新模板'
    await h.designer.submit()
    await flushPromises()
    expect(h.designer.replayPending.value).not.toBeNull()
    expect(h.designer.stalePending.value).toBe(false)
    expect(h.designer.loading.value).toBe(false)
    expect(h.designer.name.value).toBe('新模板')
    expect(h.message.error).toHaveBeenCalledWith(
      expect.stringContaining('结果未知，本次提交已冻结')
    )
    // 再提交 → 只重放同键
    await h.designer.submit()
    await flushPromises()
    expect(h.writes).toHaveLength(2)
    expect(h.writes[1].key).toBe(h.writes[0].key)
  })

  it('其余已知失败 → error，不冻结', async () => {
    const h = harness({ failWrite: failedResult('PERF_SOMETHING_ELSE') })
    h.designer.init(input())
    await flushPromises()
    h.designer.name.value = 'x'
    await h.designer.submit()
    await flushPromises()
    expect(h.designer.replayPending.value).toBeNull()
    expect(h.designer.stalePending.value).toBe(false)
    expect(h.message.error).toHaveBeenCalledWith('后端说不行')
  })
})

describe('结构化编辑与来源注入', () => {
  it('setStructure 同步生成文档并做结构自检', async () => {
    const h = harness()
    h.designer.init(input())
    await flushPromises()
    h.designer.setStructure({
      kpiRows: [
        { name: 'A', weight: '10', standard: 's' },
        { name: 'B', weight: '20', standard: 's' }
      ]
    })
    expect(h.designer.structureError.value).toBeNull()
    const doc = h.designer.document.value as { formConfig: { performanceTemplateSchema?: string } }
    expect(doc.formConfig.performanceTemplateSchema).toBe('KPI_ADJUSTMENT_V1')
  })

  it('恢复态遮罩下结构编辑被忽略', async () => {
    const h = harness({ failWrite: new Error('network down') })
    h.designer.init(input())
    await flushPromises()
    h.designer.name.value = 'x'
    await h.designer.submit()
    await flushPromises()
    expect(h.designer.editorMasked.value).toBe(true)
    expect(h.designer.nameDisabled.value).toBe(true)
    const before = JSON.stringify(h.designer.structure.value)
    h.designer.setStructure({ kpiRows: [{ name: 'Z', weight: '1', standard: 's' }] })
    expect(JSON.stringify(h.designer.structure.value)).toBe(before)
  })

  it('来源注入：消毒后的文档反解析进结构化编辑态', async () => {
    const h = harness()
    h.designer.init(input())
    await flushPromises()
    const source = (templateDetail() as { templateDocument: unknown }).templateDocument
    const sanitized = sanitizeSourceDocument(source) as unknown
    injectDocumentIntoDesigner(h.designer, sanitized)
    expect(h.designer.structure.value.kpiRows).toEqual([
      { name: '指标甲', weight: '40', standard: '达标' }
    ])
    expect(h.designer.loadError.value).toBeNull()
  })

  it('来源注入失败 → 保留错误态', async () => {
    const h = harness()
    h.designer.init(input())
    await flushPromises()
    injectDocumentIntoDesigner(h.designer, { formConfig: {}, widgetList: [] })
    expect(h.designer.loadError.value).toBeTruthy()
  })
})

describe('Jackson null->"" 主键空串穿透防御', () => {
  it("templateId: '' 初始化 fail closed，不发详情请求", async () => {
    const h = harness()
    h.designer.init(input({ templateId: '' }))
    await flushPromises()
    expect(h.api.getTemplate).not.toHaveBeenCalled()
    expect(h.designer.loading.value).toBe(false)
    expect(h.designer.loadError.value).toBe('模板加载失败，请重试')
  })

  it("presetId: '' 初始化 fail closed，不发母版详情请求", async () => {
    const h = harness()
    h.designer.init(input({ presetMode: true, presetId: '' }))
    await flushPromises()
    expect(h.api.getTemplatePreset).not.toHaveBeenCalled()
    expect(h.designer.loading.value).toBe(false)
    expect(h.designer.loadError.value).toBe('标准母版加载失败，请重试')
  })

  it('resolveSavedResourceId 在 templateId 为空串时回退到 presetId 或 PUT 命令主键', () => {
    const doc = templateDetail().templateDocument!
    const createCmd = assembleTemplateCommand({
      operation: 'create',
      name: '新模板',
      document: doc,
      targetPeriod: PERIOD,
      key: 'k1'
    })
    expect(resolveSavedResourceId({ data: { templateId: '' } }, createCmd)).toBeNull()

    const editCmd = assembleTemplateCommand({
      operation: 'edit',
      name: '模板A',
      document: doc,
      targetPeriod: PERIOD,
      templateId: 42,
      rootVersion: 7,
      key: 'k2'
    })
    expect(resolveSavedResourceId({ data: { templateId: '' } }, editCmd)).toBe(42)

    const presetCmd = assemblePresetCommand({
      operation: 'preset-create',
      name: '母版A',
      document: doc,
      key: 'k3'
    })
    expect(resolveSavedResourceId({ data: { templateId: '', presetId: 77 } }, presetCmd)).toBe(77)
  })

  it('activeOperation 优先识别有效非空主键，并保留全空串意图 fail-closed 不退化新建', async () => {
    expect(activeOperation({ copyFromId: '', templateId: 42 })).toBe('edit')
    expect(activeOperation({ templateId: '', copyFromId: 42 })).toBe('copy')
    expect(activeOperation({ presetMode: true, presetId: 8, presetCopyFromId: '' })).toBe(
      'preset-edit'
    )
    expect(activeOperation({ presetMode: true, presetId: '', presetCopyFromId: 8 })).toBe(
      'preset-copy'
    )
    expect(activeOperation({ presetMode: true, presetId: 8, presetCopyFromId: 0 })).toBe(
      'preset-copy'
    )

    const h = harness()
    h.designer.init(input({ presetMode: true, presetId: '', presetCopyFromId: '' }))
    await flushPromises()
    expect(h.api.getTemplatePreset).not.toHaveBeenCalled()
    expect(h.designer.loading.value).toBe(false)
    expect(h.designer.loadError.value).toBe('标准母版加载失败，请重试')
  })
})
