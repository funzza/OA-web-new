/**
 * T-0041 推送 composable 单测。
 *
 * 对照旧 `src/views/performance/v2/templates/Templates.vue`（基准 76d3468）：
 * HANDLING 权威目标解析与 fail closed（:1523-1566）、预览投影（:1568-1581）、
 * pushZeroImpact/Notice（:811-832）、pushItemLines（:778-804）、
 * pushDraftNotTarget（:839-850）、确认三道守卫与成功双文案（:1590-1637）。
 */
import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import type { TemplatePushPreview } from '@/api/performance-v2-settings'
import { useTemplatePush } from '@/modules/performance-v2-settings/composables/useTemplatePush'

const TARGET = { periodType: 'MONTHLY', periodKey: '2026-09' }

/** HANDLING 发现信封（serverDefault 指向办理周期） */
function handlingEnvelope(target: unknown): unknown {
  return {
    code: 0,
    message: 'ok',
    data: {
      items: target ? [{ periodType: 'MONTHLY', periodKey: '2026-09', windowStarted: true }] : [],
      serverDefault: target
    }
  }
}

/** 预览响应 */
function preview(overrides: Partial<TemplatePushPreview> = {}): TemplatePushPreview {
  return {
    counts: {
      noForm: 2,
      notStarted: 3,
      draft: 1,
      rejected: 1,
      draftsLost: 2,
      pushableForms: 7,
      protectedForms: 0,
      alreadyOnTargetForms: 0,
      impactedStaff: 4,
      ...overrides.counts
    },
    items: {
      noForm: [{ staffId: 1, staffName: '张三' }, { staffId: 2 }],
      notStarted: [{ staffId: 3, staffName: '李四' }],
      draft: [{ staffId: 4, staffName: '王五' }],
      rejected: [],
      protected: [{ staffId: 5, staffName: '赵六' }]
    },
    itemsTruncated: false,
    targetTemplateVersion: 6,
    periodType: 'MONTHLY',
    periodKey: '2026-09',
    ...overrides
  }
}

/** 组装被测 composable */
function harness(
  options: {
    discover?: () => Promise<unknown>
    previewData?: TemplatePushPreview
    failPreview?: boolean
    failPush?: boolean
  } = {}
) {
  const message = { success: vi.fn(), info: vi.fn(), warning: vi.fn(), error: vi.fn() }
  const pushes: unknown[] = []
  const api = {
    discover: vi.fn(options.discover || (async () => handlingEnvelope(TARGET))),
    preview: vi.fn(async () => {
      if (options.failPreview) throw new Error('preview failed')
      return options.previewData ?? preview()
    }),
    push: vi.fn(async (_id: unknown, body: unknown) => {
      pushes.push(body)
      if (options.failPush) throw new Error('push failed')
      return {}
    })
  }
  const push = useTemplatePush({
    api,
    message,
    onPushSuccess: vi.fn()
  })
  return { push, message, pushes, api }
}

describe('HANDLING 权威目标与 fail closed', () => {
  it('解析后端权威办理周期后再读预览', async () => {
    const h = harness()
    h.push.open(42, 3)
    await flushPromises()
    await flushPromises()
    expect(h.push.period.value).toEqual(TARGET)
    expect(h.push.targetVersion.value).toBe(6)
    expect(h.push.loading.value).toBe(false)
    expect(h.push.previewError.value).toBeNull()
  })

  it('拿不到权威周期 → fail closed，禁确认', async () => {
    const h = harness({ discover: async () => handlingEnvelope(null) })
    h.push.open(42, null)
    await flushPromises()
    await flushPromises()
    expect(h.push.previewError.value).toBe('当前考核办理周期不可用，请稍后重试')
    expect(h.push.counts.value).toEqual({})
    await h.push.confirm()
    expect(h.pushes).toHaveLength(0)
  })

  it('预览失败 → 可重试错误态', async () => {
    const h = harness({ failPreview: true })
    h.push.open(42, null)
    await flushPromises()
    await flushPromises()
    // messageOf 优先取 rejection.message（共享层口径）；无 Result.message 的
    // 传输失败兜底为「影响预览加载失败，请重试」（旧 :1587）
    expect(h.push.previewError.value).toBeTruthy()
    expect(h.push.counts.value).toEqual({})
    expect(h.push.loading.value).toBe(false)
  })

  it('预览失败（无 message 的传输失败）→ 兜底文案', async () => {
    const push2 = useTemplatePush({
      api: {
        discover: async () => handlingEnvelope(TARGET),
        preview: vi.fn(async () => {
          throw {}
        }),
        push: vi.fn(async () => ({}))
      },
      message: { success: vi.fn(), info: vi.fn(), warning: vi.fn(), error: vi.fn() }
    })
    push2.open(42, null)
    await flushPromises()
    await flushPromises()
    expect(push2.previewError.value).toBe('影响预览加载失败，请重试')
  })

  it("open('', ...) 时 fail closed，不调用 api.preview 也不调用 api.push", async () => {
    const h = harness()
    h.push.open('', null)
    await flushPromises()
    await flushPromises()
    expect(h.push.visible.value).toBe(false)
    expect(h.push.loading.value).toBe(false)
    expect(h.api.discover).not.toHaveBeenCalled()
    expect(h.api.preview).not.toHaveBeenCalled()
    h.push.reason.value = '组织调整'
    h.push.confirmed.value = true
    await h.push.confirm()
    await flushPromises()
    expect(h.api.push).not.toHaveBeenCalled()
    expect(h.pushes).toHaveLength(0)
  })
})

describe('派生投影', () => {
  it('计数与目标行', async () => {
    const h = harness()
    h.push.open(42, null)
    await flushPromises()
    await flushPromises()
    expect(h.push.counts.value.noForm).toBe(2)
    expect(h.push.counts.value.protectedForms).toBe(0)
    expect(h.push.itemsTruncated.value).toBe(false)
  })

  it('人名行按类别取服务端截断明细，protected 用 protectedForms 计数', async () => {
    const h = harness()
    h.push.open(42, null)
    await flushPromises()
    await flushPromises()
    const labels = h.push.itemLines.value.map((l) => l.label)
    expect(labels).toEqual(['尚未生成', '未开始', '草稿将丢失'])
    const noForm = h.push.itemLines.value.find((l) => l.label === '尚未生成')
    expect(noForm?.names).toBe('张三、2')
  })

  it('零影响（impactedStaff=0）→ 禁确认 + 诚实三态提示', async () => {
    const protectedFirst = harness({
      previewData: preview({
        counts: { impactedStaff: 0, protectedForms: 3, alreadyOnTargetForms: 0 }
      })
    })
    protectedFirst.push.open(42, null)
    await flushPromises()
    await flushPromises()
    expect(protectedFirst.push.zeroImpact.value).toBe(true)
    expect(protectedFirst.push.zeroImpactNotice.value).toEqual({
      type: 'warning',
      title: '当期考核表已提交或已开始评分，不能推送'
    })

    const alreadyOn = harness({
      previewData: preview({
        counts: { impactedStaff: 0, protectedForms: 0, alreadyOnTargetForms: 5 }
      })
    })
    alreadyOn.push.open(42, null)
    await flushPromises()
    await flushPromises()
    expect(alreadyOn.push.zeroImpactNotice.value).toEqual({
      type: 'info',
      title: '当期考核表已使用该模板版本，无需推送'
    })

    const nothing = harness({
      previewData: preview({
        counts: { impactedStaff: 0, protectedForms: 0, alreadyOnTargetForms: 0 }
      })
    })
    nothing.push.open(42, null)
    await flushPromises()
    await flushPromises()
    expect(nothing.push.zeroImpactNotice.value).toEqual({
      type: 'info',
      title: '当期没有可推送的关联员工或考核表'
    })
  })

  it('草稿非推送目标 → 警示与文案', async () => {
    const h = harness()
    h.push.open(42, 3)
    await flushPromises()
    await flushPromises()
    expect(h.push.draftNotTarget.value).toBe(true)
    expect(h.push.draftWarningText.value).toContain('当前草稿 v3 尚未启用')
    expect(h.push.draftWarningText.value).toContain('本次推送应用的是 v6')
  })

  it('草稿即目标 → 无警示', async () => {
    const h = harness()
    h.push.open(42, 6)
    await flushPromises()
    await flushPromises()
    expect(h.push.draftNotTarget.value).toBe(false)
    expect(h.push.draftWarningText.value).toBe('')
  })
})

describe('确认推送', () => {
  it('正常路径：原因 + 勾选 → 恰四字段体 + 成功文案', async () => {
    const h = harness()
    h.push.open(42, null)
    await flushPromises()
    await flushPromises()
    h.push.reason.value = '  组织调整 '
    h.push.confirmed.value = true
    await h.push.confirm()
    await flushPromises()
    expect(h.pushes).toHaveLength(1)
    expect(h.pushes[0]).toEqual({
      periodType: 'MONTHLY',
      periodKey: '2026-09',
      confirm: true,
      reason: '组织调整'
    })
    expect(h.message.success).toHaveBeenCalledWith('推送成功，受影响的考核表已使用新模板')
    expect(h.push.visible.value).toBe(false)
  })

  it('零影响确认被拒并给出诚实原因，不发写', async () => {
    const h = harness({
      previewData: preview({
        counts: { impactedStaff: 0, protectedForms: 0, alreadyOnTargetForms: 2 }
      })
    })
    h.push.open(42, null)
    await flushPromises()
    await flushPromises()
    h.push.reason.value = 'r'
    h.push.confirmed.value = true
    await h.push.confirm()
    expect(h.pushes).toHaveLength(0)
    expect(h.message.warning).toHaveBeenCalledWith('当期考核表已使用该模板版本，无需推送')
  })

  it('原因空 → warning「请输入推送原因」', async () => {
    const h = harness()
    h.push.open(42, null)
    await flushPromises()
    await flushPromises()
    h.push.confirmed.value = true
    await h.push.confirm()
    expect(h.message.warning).toHaveBeenCalledWith('请输入推送原因')
    expect(h.pushes).toHaveLength(0)
  })

  it('未勾选 → warning「请勾选确认」', async () => {
    const h = harness()
    h.push.open(42, null)
    await flushPromises()
    await flushPromises()
    h.push.reason.value = 'r'
    await h.push.confirm()
    expect(h.message.warning).toHaveBeenCalledWith('请勾选确认')
    expect(h.pushes).toHaveLength(0)
  })

  it('失败 → error 且弹窗保持打开（可带新键重试）', async () => {
    const h = harness({ failPush: true })
    h.push.open(42, null)
    await flushPromises()
    await flushPromises()
    h.push.reason.value = 'r'
    h.push.confirmed.value = true
    await h.push.confirm()
    await flushPromises()
    // messageOf 优先取 rejection.message（共享层口径），传输失败时兜底为推送失败文案
    expect(h.message.error).toHaveBeenCalledWith(expect.stringContaining('push failed'))
    expect(h.push.visible.value).toBe(true)
    expect(h.push.submitting.value).toBe(false)
  })

  it('预览失败文案带兜底（传输失败无 Result.message）', async () => {
    const push2 = useTemplatePush({
      api: {
        discover: async () => handlingEnvelope(TARGET),
        preview: vi.fn(async () => {
          throw {}
        }),
        push: vi.fn(async () => ({}))
      },
      message: { success: vi.fn(), info: vi.fn(), warning: vi.fn(), error: vi.fn() }
    })
    push2.open(42, null)
    await flushPromises()
    await flushPromises()
    expect(push2.previewError.value).toBe('影响预览加载失败，请重试')
  })
})
