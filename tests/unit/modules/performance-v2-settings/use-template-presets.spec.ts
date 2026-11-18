/**
 * T-0041 标准母版（预设）管理 composable 单测。
 *
 * 对照旧 `src/views/performance/v2/templates/Templates.vue`（基准 76d3468）：
 * 列表加载与乱序防护（:1682-1711）、筛选/分页重置、停用预读与域门
 * （:1747-1795）、确认校验（:1796-1826）、错误分流与页面级冻结重放
 * （:1827-1889）。
 */
import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { isReactive, watch } from 'vue'
import { BusinessError } from '@/core/http'
import type { TemplatePresetDetail, TemplatePresetListData } from '@/api/performance-v2-settings'
import { useTemplatePresets } from '@/modules/performance-v2-settings/composables/useTemplatePresets'

/** 母版详情 */
function presetDetail(overrides: Partial<TemplatePresetDetail> = {}): TemplatePresetDetail {
  return {
    presetId: 8,
    name: '母版A',
    status: 'ENABLED',
    rootVersion: 4,
    templateDocument: { formConfig: {}, widgetList: [] },
    ...overrides
  }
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

/** 组装被测 composable */
function harness(
  options: {
    detail?: TemplatePresetDetail
    failGet?: boolean
    failDisable?: unknown
    listData?: TemplatePresetListData
  } = {}
) {
  const message = { success: vi.fn(), warning: vi.fn(), error: vi.fn() }
  const disables: Array<{ id: unknown; body: unknown; key: string }> = []
  const onRefreshNeeded = vi.fn()
  const list = vi.fn(
    async (): Promise<TemplatePresetListData> =>
      options.listData ?? {
        items: [{ presetId: 8, name: '母版A', status: 'ENABLED' }],
        total: 1
      }
  )
  const get = vi.fn(async (): Promise<TemplatePresetDetail> => {
    if (options.failGet) throw new Error('read failed')
    return options.detail ?? presetDetail()
  })
  const presets = useTemplatePresets({
    listApi: { list },
    disableApi: {
      get,
      disable: vi.fn(async (id: string | number, body: unknown, key: string) => {
        disables.push({ id, body, key })
        if (options.failDisable) throw options.failDisable
        return {}
      })
    },
    message,
    generateIdempotencyKey: () => 'idem-fixed',
    onRefreshNeeded
  })
  return { presets, message, disables, onRefreshNeeded, list, get }
}

describe('母版列表', () => {
  it('加载一页并落地 items/total', async () => {
    const h = harness()
    h.presets.loadPresets()
    await flushPromises()
    expect(h.presets.items.value).toHaveLength(1)
    expect(h.presets.pagination.total).toBe(1)
    expect(h.presets.listLoading.value).toBe(false)
  })

  it('失败 fail-closed：错误文案 + 清空', async () => {
    const h = harness()
    const failing = useTemplatePresets({
      listApi: { list: vi.fn(async () => Promise.reject(new Error('boom'))) },
      disableApi: { get: vi.fn(), disable: vi.fn() },
      message: h.message
    })
    failing.loadPresets()
    await flushPromises()
    expect(failing.listError.value).toBe('标准母版列表加载失败，请点击重试')
    expect(failing.items.value).toEqual([])
  })

  it('筛选/页大小变化重置到第 1 页；翻页不重置', async () => {
    const h = harness()
    h.presets.loadPresets()
    await flushPromises()
    h.presets.pagination.current = 3
    h.presets.handleFilterChange()
    expect(h.presets.pagination.current).toBe(1)
    h.presets.handleCurrentChange(5)
    expect(h.presets.pagination.current).toBe(5)
    h.presets.handleSizeChange(50)
    expect(h.presets.pagination.current).toBe(1)
    expect(h.presets.pagination.pageSize).toBe(50)
  })

  it('B1：filters/pagination 为 reactive，翻页后可回显（普通对象不会驱动子组件 prop）', async () => {
    const h = harness()
    expect(isReactive(h.presets.filters)).toBe(true)
    expect(isReactive(h.presets.pagination)).toBe(true)
    h.presets.loadPresets()
    await flushPromises()
    const seen: number[] = []
    watch(
      () => h.presets.pagination.current,
      (value) => seen.push(value)
    )
    h.presets.handleCurrentChange(4)
    await flushPromises()
    expect(seen).toEqual([4])
    expect(h.presets.pagination.current).toBe(4)
    expect(h.list).toHaveBeenLastCalledWith(expect.objectContaining({ page: 4 }))
  })

  it('B1：状态筛选写入 filters.status（空串=全部）→ 重置到第 1 页 → 值进列表 GET', async () => {
    const h = harness()
    h.presets.pagination.current = 3
    h.presets.handleFilterChange('DISABLED')
    await flushPromises()
    expect(h.presets.filters.status).toBe('DISABLED')
    expect(h.presets.pagination.current).toBe(1)
    expect(h.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: 'DISABLED', page: 1 })
    )
    // 清空（空串=全部状态）回到全量：请求不再携带 status
    h.list.mockClear()
    h.presets.handleFilterChange('')
    await flushPromises()
    expect(h.presets.filters.status).toBe('')
    expect(h.list).toHaveBeenLastCalledWith({ page: 1, pageSize: 20 })
  })

  it('B1：名称键入只写过滤器值不重载；搜索 trim 后进参数并重置分页', async () => {
    const h = harness()
    h.presets.loadPresets()
    await flushPromises()
    h.presets.pagination.current = 2
    h.list.mockClear()
    // 输入框实时回显（旧 v-model 语义）：只写过滤器值，绝不触发重载
    h.presets.updateNameFilter('  母版 ')
    expect(h.list).not.toHaveBeenCalled()
    expect(h.presets.filters.name).toBe('  母版 ')
    // Enter / 清空 / 搜索按钮：trim 后随同一列表 GET 下发并重置分页
    h.presets.handleNameSearch('  母版 ')
    await flushPromises()
    expect(h.presets.filters.name).toBe('母版')
    expect(h.presets.pagination.current).toBe(1)
    expect(h.list).toHaveBeenLastCalledWith(expect.objectContaining({ name: '母版', page: 1 }))
  })

  it('状态标签映射', () => {
    const h = harness()
    expect(h.presets.statusType('ENABLED')).toBe('success')
    expect(h.presets.statusType('DISABLED')).toBe('danger')
    expect(h.presets.statusType(undefined)).toBe('info')
    expect(h.presets.statusLabel('ENABLED')).toBe('已启用')
    expect(h.presets.statusLabel('DISABLED')).toBe('已停用')
  })
})

describe('停用预读与域门', () => {
  it('ENABLED 母版可停用；确认体恰三字段', async () => {
    const h = harness()
    await h.presets.openDisable(8, '母版A')
    await flushPromises()
    expect(h.presets.modal.value.loading).toBe(false)
    expect(h.presets.modal.value.message).toContain('停用标准母版「母版A」后')
    h.presets.modal.value.reason = '组织调整'
    h.presets.modal.value.confirmed = true
    await h.presets.confirmDisable()
    await flushPromises()
    expect(h.disables).toHaveLength(1)
    expect(h.disables[0].body).toEqual({
      expectedVersion: 4,
      confirm: true,
      reason: '组织调整'
    })
    expect(h.message.success).toHaveBeenCalledWith('操作成功')
  })

  it('reason trim 后进入体', async () => {
    const h = harness()
    await h.presets.openDisable(8, '母版A')
    await flushPromises()
    h.presets.modal.value.reason = '  不再使用 '
    h.presets.modal.value.confirmed = true
    await h.presets.confirmDisable()
    await flushPromises()
    expect(h.disables[0].body).toEqual({ expectedVersion: 4, confirm: true, reason: '不再使用' })
  })

  it('DISABLED 母版被域门拒绝，不发写', async () => {
    const h = harness({ detail: presetDetail({ status: 'DISABLED' }) })
    await h.presets.openDisable(8, '母版A')
    await flushPromises()
    expect(h.message.error).toHaveBeenCalledWith('标准母版当前状态为「已停用」，无法停用')
    expect(h.presets.modal.value.visible).toBe(false)
    expect(h.disables).toHaveLength(0)
  })

  it('详情无效 → error + 关弹窗', async () => {
    const h = harness({ detail: { name: 'x' } })
    await h.presets.openDisable(8, '母版A')
    await flushPromises()
    expect(h.message.error).toHaveBeenCalledWith('标准母版详情无效，请刷新后重试')
    expect(h.disables).toHaveLength(0)
  })

  it('详情读取失败 → 关弹窗且不重复提示', async () => {
    const h = harness({ failGet: true })
    await h.presets.openDisable(8, '母版A')
    await flushPromises()
    expect(h.presets.modal.value.visible).toBe(false)
    expect(h.message.error).not.toHaveBeenCalled()
  })
})

describe('确认校验', () => {
  it('原因空 → warning「请输入停用原因」', async () => {
    const h = harness()
    await h.presets.openDisable(8, '母版A')
    await flushPromises()
    h.presets.modal.value.confirmed = true
    await h.presets.confirmDisable()
    expect(h.message.warning).toHaveBeenCalledWith('请输入停用原因')
    expect(h.disables).toHaveLength(0)
  })

  it('未勾选 → warning「请勾选确认」', async () => {
    const h = harness()
    await h.presets.openDisable(8, '母版A')
    await flushPromises()
    h.presets.modal.value.reason = 'r'
    await h.presets.confirmDisable()
    expect(h.message.warning).toHaveBeenCalledWith('请勾选确认')
    expect(h.disables).toHaveLength(0)
  })
})

describe('错误分流与冻结重放', () => {
  it('stale → warning + 关弹窗 + 刷列表', async () => {
    const h = harness({ failDisable: failedResult('PERF_STALE_VERSION') })
    await h.presets.openDisable(8, '母版A')
    await flushPromises()
    h.presets.modal.value.reason = 'r'
    h.presets.modal.value.confirmed = true
    await h.presets.confirmDisable()
    await flushPromises()
    expect(h.message.warning).toHaveBeenCalled()
    expect(h.presets.modal.value.visible).toBe(false)
    expect(h.presets.pageFrozen.value).toBeNull()
  })

  it('未知结果 → 页面级冻结 + 同键重放', async () => {
    const h = harness({ failDisable: new Error('network down') })
    await h.presets.openDisable(8, '母版A')
    await flushPromises()
    h.presets.modal.value.reason = 'r'
    h.presets.modal.value.confirmed = true
    await h.presets.confirmDisable()
    await flushPromises()
    expect(h.presets.pageFrozen.value).not.toBeNull()
    expect(h.presets.pageFrozen.value?.key).toBe('idem-fixed')
    expect(h.message.error).toHaveBeenCalledWith(
      expect.stringContaining('结果未知，本次操作已冻结')
    )
    // 冻结期打开 → 只进入重放弹窗，不发新命令
    await h.presets.openDisable(8, '母版A')
    await flushPromises()
    expect(h.disables).toHaveLength(1)
    expect(h.presets.modal.value.message).toContain('上一次「停用标准母版」操作结果未知')
    // 重放同键同体
    await h.presets.confirmDisable()
    await flushPromises()
    expect(h.disables).toHaveLength(2)
    expect(h.disables[1].key).toBe('idem-fixed')
    expect(h.disables[1].body).toEqual(h.disables[0].body)
  })

  it('其余已知失败 → error 且弹窗保持打开', async () => {
    const h = harness({ failDisable: failedResult('PERF_SOMETHING_ELSE') })
    await h.presets.openDisable(8, '母版A')
    await flushPromises()
    h.presets.modal.value.reason = 'r'
    h.presets.modal.value.confirmed = true
    await h.presets.confirmDisable()
    await flushPromises()
    expect(h.message.error).toHaveBeenCalled()
    expect(h.presets.modal.value.visible).toBe(true)
    expect(h.presets.pageFrozen.value).toBeNull()
  })

  it('BusinessError 包 PERF_STALE_VERSION → warning + 关弹窗 + 刷列表', async () => {
    // 回归 T-0041 task-4：未归一化时 reasonOf 恒 null，stale 分支运行期不可达
    const h = harness({ failDisable: businessRejection('PERF_STALE_VERSION') })
    await h.presets.openDisable(8, '母版A')
    await flushPromises()
    h.presets.modal.value.reason = 'r'
    h.presets.modal.value.confirmed = true
    await h.presets.confirmDisable()
    await flushPromises()
    expect(h.message.warning).toHaveBeenCalledWith('后端说不行')
    expect(h.presets.modal.value.visible).toBe(false)
    expect(h.presets.pageFrozen.value).toBeNull()
    expect(h.onRefreshNeeded).toHaveBeenCalled()
  })

  it('BusinessError 传输失败形态 → 页面级冻结', async () => {
    const h = harness({ failDisable: businessTransportRejection() })
    await h.presets.openDisable(8, '母版A')
    await flushPromises()
    h.presets.modal.value.reason = 'r'
    h.presets.modal.value.confirmed = true
    await h.presets.confirmDisable()
    await flushPromises()
    expect(h.presets.pageFrozen.value).not.toBeNull()
    expect(h.presets.pageFrozen.value?.key).toBe('idem-fixed')
    expect(h.message.error).toHaveBeenCalledWith(
      expect.stringContaining('结果未知，本次操作已冻结')
    )
  })
})

describe('Jackson null->"" 主键空串穿透防御', () => {
  it("openDisable('', '母版A') fail-closed：不开弹窗、不发 disableApi.get 并报错", async () => {
    const h = harness()
    await h.presets.openDisable('', '母版A')
    await flushPromises()
    expect(h.get).not.toHaveBeenCalled()
    expect(h.presets.modal.value.visible).toBe(false)
    expect(h.message.error).toHaveBeenCalledWith('标准母版详情无效，请刷新后重试')
  })

  it("disableApi.get 返回 { presetId: '' } 时关闭弹窗且后续确认不发 disableApi.disable", async () => {
    const h = harness({ detail: presetDetail({ presetId: '' }) })
    await h.presets.openDisable(8, '母版A')
    await flushPromises()
    expect(h.get).toHaveBeenCalledTimes(1)
    expect(h.presets.modal.value.visible).toBe(false)
    expect(h.message.error).toHaveBeenCalledWith('标准母版详情无效，请刷新后重试')

    h.presets.modal.value.reason = '组织调整'
    h.presets.modal.value.confirmed = true
    await h.presets.confirmDisable()
    await flushPromises()
    expect(h.disables).toHaveLength(0)
  })
})
