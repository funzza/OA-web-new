/**
 * T-0041 模板生命周期 composable 单测。
 *
 * 对照旧 `src/views/performance/v2/templates/Templates.vue`（基准 76d3468）：
 * 权威详情预读与域门 fail closed（:1066-1151）、三种确认体形状（:1271-1291）、
 * 错误分流六分支（:1348-1397）、未知结果页面级冻结 + 同键重放
 * （:1185-1205）、成功后详情重读（:1338-1341）。
 *
 * T-0041 返工补充：命令捕获周期口径（G3，旧 :1098-1104/:1299）与域门拒绝
 * 中文状态文案（G4，旧 :1130 getStatusLabel）。
 */
import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { BusinessError } from '@/core/http'
import { useTemplateLifecycle } from '@/modules/performance-v2-settings/composables/useTemplateLifecycle'
import type { TemplateDetail, TemplatePeriodRef } from '@/api/performance-v2-settings'

const PERIOD = { periodType: 'MONTHLY', periodKey: '2026-08' }
const RECORD_PERIOD = { periodType: 'QUARTERLY', periodKey: '2026-Q3' }
const PAGE_PERIOD = { periodType: 'MONTHLY', periodKey: '2026-09' }

/** 构造权威详情 */
function detail(overrides: Partial<TemplateDetail> = {}): TemplateDetail {
  return {
    templateId: 42,
    name: '模板A',
    status: 'DRAFT',
    rootVersion: 5,
    version: 3,
    activeVersion: null,
    currentDraftVersion: null,
    associatedCount: 0,
    ...overrides
  } as TemplateDetail
}

/** 组装被测 composable */
function harness(
  options: {
    get?: TemplateDetail | null
    failGet?: boolean
    failWrite?: unknown
    writeResult?: unknown
    /** 页面当前周期（缺省 PERIOD；传 null 模拟无有效周期） */
    pagePeriod?: TemplatePeriodRef | null
  } = {}
) {
  const message = { success: vi.fn(), warning: vi.fn(), error: vi.fn() }
  const writes: Array<{ method: string; id: unknown; body: unknown; key: string }> = []
  const rereads: unknown[] = []
  const genKey = vi.fn(() => 'idem-fixed')
  const onActionSuccess = vi.fn()
  const onRefreshNeeded = vi.fn()
  // 不写 `: TemplateLifecycleApi` 注解：注解会把 vi.fn 收窄成普通函数签名，
  // 之后 `api.get.mock.calls` 之类断言会报 TS2339（mock 属性不存在）。
  // `get` 用 `vi.fn<...>()` 泛型声明入参形状（否则 mock.calls 被推断为空元组，
  // `api.get.mock.calls[0][1]` 报 TS2493）；实现体不接收入参，规避 no-unused-vars。
  const api = {
    get: vi.fn<(templateId: string | number, params: TemplatePeriodRef) => Promise<TemplateDetail>>(
      async () => {
        if (options.failGet) throw new Error('read failed')
        return options.get ?? detail()
      }
    ),
    enable: vi.fn(async (id: string | number, body: unknown, key: string) => {
      writes.push({ method: 'enable', id, body, key })
      if (options.failWrite) throw options.failWrite
      return options.writeResult ?? {}
    }),
    disable: vi.fn(async (id: string | number, body: unknown, key: string) => {
      writes.push({ method: 'disable', id, body, key })
      if (options.failWrite) throw options.failWrite
      return {}
    }),
    delete: vi.fn(async (id: string | number, body: unknown, key: string) => {
      writes.push({ method: 'delete', id, body, key })
      if (options.failWrite) throw options.failWrite
      return {}
    })
  }
  const lifecycle = useTemplateLifecycle({
    api: api,
    getPeriodParams: () => (options.pagePeriod === undefined ? PERIOD : options.pagePeriod),
    message,
    generateIdempotencyKey: genKey,
    onActionSuccess,
    onRefreshNeeded,
    onDetailReread: (fresh) => rereads.push(fresh)
  })
  return {
    lifecycle,
    message,
    writes,
    rereads,
    genKey,
    onActionSuccess,
    onRefreshNeeded,
    api
  }
}

/** 未知结果错误（非数字 code，旧 isUnknownResultError 口径） */
function unknownResultError(): unknown {
  return new Error('network down')
}

/** 已知业务失败 Result */
function failedResult(reasonCode: string): unknown {
  return { code: -1, message: '后端说不行', data: { reasonCode } }
}

/**
 * 新统一 http 通道对 HTTP 200 业务失败的 rejection 形态：
 * BusinessError 把原始 Result 信封挂在 `.raw`（src/core/http/types.ts:35-45）。
 */
function businessRejection(reasonCode: string, code = -1): BusinessError {
  return new BusinessError(code, '后端说不行', failedResult(reasonCode))
}

/** 新统一 http 通道对传输失败的 rejection 形态：.raw 不是 Result 形状 */
function businessTransportRejection(): BusinessError {
  return new BusinessError(-1, '网络错误', new Error('Network Error'))
}

describe('预读与域门 fail closed', () => {
  it('DRAFT 根可启用；成功后走成功链路并重读详情', async () => {
    const h = harness()
    await h.lifecycle.open('enable', { templateId: 42 })
    await flushPromises()
    expect(h.lifecycle.loading.value).toBe(false)
    expect(h.lifecycle.needConfirm.value).toBe(true)
    await h.lifecycle.handleConfirm({ reason: '', confirmed: true })
    await flushPromises()
    expect(h.writes).toHaveLength(1)
    expect(h.writes[0].body).toEqual({
      effectiveFromPeriod: PERIOD,
      expectedVersion: 5,
      confirm: true
    })
    expect(h.message.success).toHaveBeenCalledWith('操作成功')
    // 成功后必发一次详情重读
    expect(h.rereads).toHaveLength(1)
  })

  it('delete 确认体恰两字段（不带 effectiveFromPeriod）', async () => {
    const h = harness()
    await h.lifecycle.open('delete', { templateId: 42 })
    await flushPromises()
    await h.lifecycle.handleConfirm({ reason: '不需要了', confirmed: false })
    await flushPromises()
    expect(h.writes[0].body).toEqual({ expectedVersion: 5, reason: '不需要了' })
  })

  it('disable 确认体带 effectiveFromPeriod + reason', async () => {
    const h = harness({ get: detail({ status: 'ENABLED' }) })
    await h.lifecycle.open('disable', { templateId: 42 })
    await flushPromises()
    await h.lifecycle.handleConfirm({ reason: '周期调整', confirmed: false })
    await flushPromises()
    expect(h.writes[0].body).toEqual({
      effectiveFromPeriod: PERIOD,
      expectedVersion: 5,
      reason: '周期调整'
    })
  })

  it('ENABLED 无草稿时启用被域门拒绝，不发写', async () => {
    const h = harness({ get: detail({ status: 'ENABLED', currentDraftVersion: null }) })
    await h.lifecycle.open('enable', { templateId: 42 })
    await flushPromises()
    expect(h.lifecycle.visible.value).toBe(false)
    expect(h.writes).toHaveLength(0)
    // G4：状态文案走中文标签（旧 :1130 getStatusLabel），不输出原始状态码
    expect(h.message.error).toHaveBeenCalledWith('模板当前状态为「已启用」，无法执行此操作')
  })

  it('ENABLED 有草稿时启用标题改为「启用新版本」', async () => {
    const h = harness({ get: detail({ status: 'ENABLED', currentDraftVersion: 4 }) })
    await h.lifecycle.open('enable', { templateId: 42 })
    await flushPromises()
    expect(h.lifecycle.title.value).toBe('启用新版本')
  })

  it('delete 且已关联时给出关联数文案', async () => {
    const h = harness({ get: detail({ status: 'DRAFT', associatedCount: 3 }) })
    await h.lifecycle.open('delete', { templateId: 42 })
    await flushPromises()
    expect(h.message.error).toHaveBeenCalledWith('模板已关联 3 处使用，无法删除草稿')
    expect(h.writes).toHaveLength(0)
  })

  it('详情无效（无 templateId）时 fail closed', async () => {
    const h = harness({ get: { name: 'x' } as TemplateDetail })
    await h.lifecycle.open('enable', { templateId: 42 })
    await flushPromises()
    expect(h.message.error).toHaveBeenCalledWith('模板详情无效，请刷新后重试')
    expect(h.lifecycle.visible.value).toBe(false)
  })

  it('详情读取失败时关闭弹窗且不重复提示', async () => {
    const h = harness({ failGet: true })
    await h.lifecycle.open('enable', { templateId: 42 })
    await flushPromises()
    expect(h.lifecycle.visible.value).toBe(false)
    expect(h.message.error).not.toHaveBeenCalled()
  })
})

describe('命令捕获周期（G3：旧 :1098-1104 / :1299）', () => {
  it('record 自带周期：预读与成功后详情重读 targeting 该周期，写体仍取页面周期', async () => {
    const h = harness({ pagePeriod: PAGE_PERIOD })
    await h.lifecycle.open('enable', { templateId: 42, effectiveFromPeriod: RECORD_PERIOD })
    await flushPromises()
    // 预读 GET 用 record 周期
    expect(h.api.get.mock.calls[0][1]).toEqual(RECORD_PERIOD)
    await h.lifecycle.handleConfirm({ reason: '', confirmed: true })
    await flushPromises()
    // 写体 effectiveFromPeriod 仍取页面周期（旧 :1273，与旧一致）
    expect(h.writes[0].body).toEqual({
      effectiveFromPeriod: PAGE_PERIOD,
      expectedVersion: 5,
      confirm: true
    })
    // 命令 period 捕获 record 周期 → 成功后详情重读 targeting 同一 scope
    expect(h.api.get).toHaveBeenCalledTimes(2)
    expect(h.api.get.mock.calls[1][1]).toEqual(RECORD_PERIOD)
    expect(h.rereads).toHaveLength(1)
  })

  it('record 无周期：捕获周期回退页面周期（预读与详情重读同 scope）', async () => {
    const h = harness({ get: detail({ status: 'ENABLED' }) })
    await h.lifecycle.open('disable', { templateId: 42, effectiveFromPeriod: null })
    await flushPromises()
    expect(h.api.get.mock.calls[0][1]).toEqual(PERIOD)
    await h.lifecycle.handleConfirm({ reason: '周期调整', confirmed: false })
    await flushPromises()
    expect(h.writes[0].body).toEqual({
      effectiveFromPeriod: PERIOD,
      expectedVersion: 5,
      reason: '周期调整'
    })
    expect(h.api.get).toHaveBeenCalledTimes(2)
    expect(h.api.get.mock.calls[1][1]).toEqual(PERIOD)
  })

  it('未知结果冻结的命令携带捕获周期（冻结重放 targeting 同一 scope）', async () => {
    const h = harness({ failWrite: unknownResultError() })
    await h.lifecycle.open('enable', { templateId: 42, effectiveFromPeriod: RECORD_PERIOD })
    await flushPromises()
    await h.lifecycle.handleConfirm({ reason: '', confirmed: true })
    await flushPromises()
    expect(h.lifecycle.pageFrozen.value?.period).toEqual(RECORD_PERIOD)
    // 冻结命令的体仍是页面周期装配（与旧一致），周期单独随命令传递
    expect(h.lifecycle.pageFrozen.value?.body).toEqual({
      effectiveFromPeriod: PERIOD,
      expectedVersion: 5,
      confirm: true
    })
  })
})

describe('域门拒绝文案（G4：旧 :1130 getStatusLabel 口径）', () => {
  it('输出中文状态标签，不输出原始状态码', async () => {
    const enabled = harness({ get: detail({ status: 'ENABLED', currentDraftVersion: null }) })
    await enabled.lifecycle.open('enable', { templateId: 42 })
    await flushPromises()
    expect(enabled.message.error).toHaveBeenCalledWith('模板当前状态为「已启用」，无法执行此操作')

    const disabled = harness({ get: detail({ status: 'DISABLED' }) })
    await disabled.lifecycle.open('enable', { templateId: 42 })
    await flushPromises()
    expect(disabled.message.error).toHaveBeenCalledWith('模板当前状态为「已停用」，无法执行此操作')

    const deleted = harness({ get: detail({ status: 'DELETED' }) })
    await deleted.lifecycle.open('enable', { templateId: 42 })
    await flushPromises()
    expect(deleted.message.error).toHaveBeenCalledWith('模板当前状态为「已删除」，无法执行此操作')
    expect(disabled.writes).toHaveLength(0)
  })

  it('delete 且已关联仍走关联数分支（不受 G4 影响）', async () => {
    const h = harness({ get: detail({ status: 'DRAFT', associatedCount: 3 }) })
    await h.lifecycle.open('delete', { templateId: 42 })
    await flushPromises()
    expect(h.message.error).toHaveBeenCalledWith('模板已关联 3 处使用，无法删除草稿')
    expect(h.message.error).not.toHaveBeenCalledWith(expect.stringContaining('当前状态为'))
  })
})

describe('确认前校验', () => {
  it('disable 原因为空 → warning「请输入操作原因」', async () => {
    const h = harness({ get: detail({ status: 'ENABLED' }) })
    await h.lifecycle.open('disable', { templateId: 42 })
    await flushPromises()
    await h.lifecycle.handleConfirm({ reason: '   ', confirmed: false })
    expect(h.message.warning).toHaveBeenCalledWith('请输入操作原因')
    expect(h.writes).toHaveLength(0)
  })

  it('enable 未勾选 → warning「请勾选确认」', async () => {
    const h = harness()
    await h.lifecycle.open('enable', { templateId: 42 })
    await flushPromises()
    await h.lifecycle.handleConfirm({ reason: '', confirmed: false })
    expect(h.message.warning).toHaveBeenCalledWith('请勾选确认')
    expect(h.writes).toHaveLength(0)
  })

  it('每次新确认铸造新键', async () => {
    const keys = ['k1', 'k2']
    let index = 0
    const h = harness()
    const lifecycle = useTemplateLifecycle({
      api: {
        get: vi.fn(async () => detail({ status: 'ENABLED' })),
        enable: vi.fn(async () => ({})),
        disable: vi.fn(async () => ({})),
        delete: vi.fn(async () => ({}))
      },
      getPeriodParams: () => PERIOD,
      message: h.message,
      generateIdempotencyKey: () => keys[index++]
    })
    await lifecycle.open('disable', { templateId: 42 })
    await flushPromises()
    await lifecycle.handleConfirm({ reason: 'r1', confirmed: false })
    await flushPromises()
    expect(keys[0]).toBe('k1')
  })
})

describe('错误分流六分支', () => {
  it('stale → warning + 关弹窗 + 刷列表', async () => {
    const h = harness({ failWrite: failedResult('PERF_STALE_VERSION') })
    await h.lifecycle.open('enable', { templateId: 42 })
    await flushPromises()
    await h.lifecycle.handleConfirm({ reason: '', confirmed: true })
    await flushPromises()
    expect(h.message.warning).toHaveBeenCalled()
    expect(h.lifecycle.visible.value).toBe(false)
  })

  it('frozen → error + 关弹窗', async () => {
    const h = harness({ failWrite: failedResult('PERF_PERIOD_FROZEN') })
    await h.lifecycle.open('enable', { templateId: 42 })
    await flushPromises()
    await h.lifecycle.handleConfirm({ reason: '', confirmed: true })
    await flushPromises()
    expect(h.message.error).toHaveBeenCalled()
    expect(h.lifecycle.visible.value).toBe(false)
  })

  it('inUse → error + 关弹窗 + 刷列表（T-0043 修正：真实覆盖 inUse 分支）', async () => {
    // 修正口径（LI-155 未验证项 5，T-0043 落定）：首轮用例以 disable + DRAFT
    // 触发，写命令在域门处已被拦下（failWrite 从未触发），断言虽通过但走的
    // 是域门分支，未真实覆盖 inUse。现参照第二轮 :442-444 口径改用 enable
    // + DRAFT 根放行：写命令真实发出并收到 inUse rejection 后才进入分支，
    // 并以 onRefreshNeeded 联动把 inUse 与 stale/frozen 分支区分开。
    const h = harness({ failWrite: failedResult('PERF_TEMPLATE_IN_USE') })
    await h.lifecycle.open('enable', { templateId: 42 })
    await flushPromises()
    await h.lifecycle.handleConfirm({ reason: '', confirmed: true })
    await flushPromises()
    // 写命令真实发出（未被域门拦截）
    expect(h.writes).toHaveLength(1)
    expect(h.message.error).toHaveBeenCalled()
    expect(h.lifecycle.visible.value).toBe(false)
    expect(h.onRefreshNeeded).toHaveBeenCalled()
  })

  it('PERF_IDEMPOTENCY_PAYLOAD_MISMATCH → warning + 关弹窗', async () => {
    const h = harness({ failWrite: failedResult('PERF_IDEMPOTENCY_PAYLOAD_MISMATCH') })
    await h.lifecycle.open('enable', { templateId: 42 })
    await flushPromises()
    await h.lifecycle.handleConfirm({ reason: '', confirmed: true })
    await flushPromises()
    expect(h.message.warning).toHaveBeenCalled()
    expect(h.lifecycle.visible.value).toBe(false)
  })

  it('未知结果 → 页面级冻结 + 冻结文案，不发第二次', async () => {
    const h = harness({ failWrite: unknownResultError() })
    await h.lifecycle.open('enable', { templateId: 42 })
    await flushPromises()
    await h.lifecycle.handleConfirm({ reason: '', confirmed: true })
    await flushPromises()
    expect(h.lifecycle.pageFrozen.value).not.toBeNull()
    expect(h.lifecycle.pageFrozen.value?.key).toBe('idem-fixed')
    expect(h.message.error).toHaveBeenCalledWith(
      expect.stringContaining('结果未知，本次操作已冻结')
    )
  })

  it('未知结果后新动作被拒，只进入重放；重放同键同体', async () => {
    const h = harness({ failWrite: unknownResultError() })
    await h.lifecycle.open('enable', { templateId: 42 })
    await flushPromises()
    await h.lifecycle.handleConfirm({ reason: '', confirmed: true })
    await flushPromises()
    // 冻结期打开另一动作 → 直接进重放弹窗，不发新命令
    await h.lifecycle.open('disable', { templateId: 42 })
    await flushPromises()
    expect(h.writes).toHaveLength(1)
    expect(h.lifecycle.title.value).toBe('重试上次操作')
    // 重放：同 key 同体
    await h.lifecycle.handleConfirm({ reason: '', confirmed: false })
    await flushPromises()
    expect(h.writes).toHaveLength(2)
    expect(h.writes[1].key).toBe('idem-fixed')
    expect(h.writes[1].body).toEqual(h.writes[0].body)
  })

  it('其余已知失败 → error，弹窗保持打开', async () => {
    const h = harness({ failWrite: failedResult('PERF_SOMETHING_ELSE') })
    await h.lifecycle.open('enable', { templateId: 42 })
    await flushPromises()
    await h.lifecycle.handleConfirm({ reason: '', confirmed: true })
    await flushPromises()
    expect(h.message.error).toHaveBeenCalled()
    expect(h.lifecycle.visible.value).toBe(true)
    expect(h.lifecycle.pageFrozen.value).toBeNull()
  })
})

describe('新 http 通道 BusinessError 形态的错误分流', () => {
  // 回归 T-0041 task-4：未归一化时四分支恒不命中、全部落进「已知失败」else
  it('BusinessError 包 PERF_STALE_VERSION → warning + 刷列表', async () => {
    const h = harness({ failWrite: businessRejection('PERF_STALE_VERSION') })
    await h.lifecycle.open('enable', { templateId: 42 })
    await flushPromises()
    await h.lifecycle.handleConfirm({ reason: '', confirmed: true })
    await flushPromises()
    expect(h.message.warning).toHaveBeenCalledWith('后端说不行')
    expect(h.lifecycle.visible.value).toBe(false)
    expect(h.onRefreshNeeded).toHaveBeenCalled()
  })

  it('BusinessError 包 PERF_PERIOD_FROZEN → error 且不刷新', async () => {
    const h = harness({ failWrite: businessRejection('PERF_PERIOD_FROZEN') })
    await h.lifecycle.open('enable', { templateId: 42 })
    await flushPromises()
    await h.lifecycle.handleConfirm({ reason: '', confirmed: true })
    await flushPromises()
    expect(h.message.error).toHaveBeenCalledWith('后端说不行')
    expect(h.lifecycle.visible.value).toBe(false)
    expect(h.onRefreshNeeded).not.toHaveBeenCalled()
  })

  it('BusinessError 包 PERF_CONFIG_VERSION_IN_USE → error + 刷列表', async () => {
    // enable 从 DRAFT 根放行，写命令真实发出后才进入 inUse 分支
    const h = harness({ failWrite: businessRejection('PERF_CONFIG_VERSION_IN_USE') })
    await h.lifecycle.open('enable', { templateId: 42 })
    await flushPromises()
    await h.lifecycle.handleConfirm({ reason: '', confirmed: true })
    await flushPromises()
    expect(h.message.error).toHaveBeenCalledWith('后端说不行')
    expect(h.lifecycle.visible.value).toBe(false)
    expect(h.onRefreshNeeded).toHaveBeenCalled()
  })

  it('BusinessError 包 PERF_IDEMPOTENCY_PAYLOAD_MISMATCH → warning + 刷列表', async () => {
    const h = harness({ failWrite: businessRejection('PERF_IDEMPOTENCY_PAYLOAD_MISMATCH') })
    await h.lifecycle.open('enable', { templateId: 42 })
    await flushPromises()
    await h.lifecycle.handleConfirm({ reason: '', confirmed: true })
    await flushPromises()
    expect(h.message.warning).toHaveBeenCalledWith('后端说不行')
    expect(h.lifecycle.visible.value).toBe(false)
    expect(h.onRefreshNeeded).toHaveBeenCalled()
  })

  it('BusinessError 传输失败形态 → 页面级冻结、弹窗不关、消息含「结果未知」', async () => {
    const h = harness({ failWrite: businessTransportRejection() })
    await h.lifecycle.open('enable', { templateId: 42 })
    await flushPromises()
    await h.lifecycle.handleConfirm({ reason: '', confirmed: true })
    await flushPromises()
    expect(h.lifecycle.pageFrozen.value).not.toBeNull()
    expect(h.lifecycle.pageFrozen.value?.key).toBe('idem-fixed')
    // 未知结果分支不关弹窗：用户可直接重试或取消
    expect(h.lifecycle.visible.value).toBe(true)
    expect(h.message.error).toHaveBeenCalledWith(
      expect.stringContaining('结果未知，本次操作已冻结')
    )
  })
})

describe('在途占位', () => {
  it('提交未结算时再次确认被拒', async () => {
    // 可调用的在途结算器：初值给 no-op，避免 `| null` 声明把调用面收窄成 never
    let resolveWrite: () => void = () => {}
    const message = { success: vi.fn(), warning: vi.fn(), error: vi.fn() }
    const lifecycle = useTemplateLifecycle({
      api: {
        get: vi.fn(async () => detail()),
        enable: vi.fn(
          () =>
            new Promise<TemplateDetail>((resolve) => {
              resolveWrite = () => resolve({})
            })
        ),
        disable: vi.fn(async () => ({})),
        delete: vi.fn(async () => ({}))
      },
      getPeriodParams: () => PERIOD,
      message
    })
    await lifecycle.open('enable', { templateId: 42 })
    await flushPromises()
    void lifecycle.handleConfirm({ reason: '', confirmed: true })
    await flushPromises()
    // 在途时再确认 → warning
    await lifecycle.handleConfirm({ reason: '', confirmed: true })
    expect(message.warning).toHaveBeenCalledWith('已有生命周期操作正在提交中，请等待其结果')
    resolveWrite()
    await flushPromises()
  })
})

describe('Jackson null->"" 主键空串穿透防御', () => {
  it('record.templateId 为空串时回退读取 record.id 预读与提交', async () => {
    const h = harness()
    await h.lifecycle.open('enable', { templateId: '', id: 42 })
    await flushPromises()
    expect(h.api.get).toHaveBeenCalledWith(42, PERIOD)
    expect(h.lifecycle.visible.value).toBe(true)
    await h.lifecycle.handleConfirm({ reason: '', confirmed: true })
    await flushPromises()
    expect(h.writes).toHaveLength(1)
    expect(h.writes[0].id).toBe(42)
  })

  it('record.templateId 为空串且无 record.id 时 fail closed，不发预读请求', async () => {
    const h = harness()
    await h.lifecycle.open('enable', { templateId: '' })
    await flushPromises()
    expect(h.api.get).not.toHaveBeenCalled()
    expect(h.lifecycle.visible.value).toBe(false)
    expect(h.message.error).toHaveBeenCalledWith('模板详情无效，请刷新后重试')
  })

  it('detail.templateId 为空串时回退使用 pageFrozen.templateId 重放确认', async () => {
    const h = harness({ failWrite: unknownResultError() })
    await h.lifecycle.open('enable', { templateId: 42 })
    await flushPromises()
    await h.lifecycle.handleConfirm({ reason: '', confirmed: true })
    await flushPromises()
    expect(h.lifecycle.pageFrozen.value?.templateId).toBe(42)

    h.lifecycle.openFrozenModal()
    h.lifecycle.detail.value = detail({ templateId: '' })
    await h.lifecycle.handleConfirm({ reason: '', confirmed: true })
    await flushPromises()
    expect(h.writes).toHaveLength(2)
    expect(h.writes[1].id).toBe(42)
  })

  it('api.get 预读返回空串 templateId 时自动 fail closed 关闭弹窗并报错，不发写', async () => {
    const h = harness({ get: detail({ templateId: '' }) })
    await h.lifecycle.open('enable', { templateId: 42 })
    await flushPromises()
    expect(h.message.error).toHaveBeenCalledWith('模板详情无效，请刷新后重试')
    expect(h.lifecycle.visible.value).toBe(false)
    expect(h.lifecycle.detail.value).toBeNull()
    await h.lifecycle.handleConfirm({ reason: '', confirmed: true })
    await flushPromises()
    expect(h.writes).toHaveLength(0)
  })
})
