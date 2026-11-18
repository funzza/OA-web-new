/**
 * T-0038 G4 员工考核设置列表 composable 单测
 *
 * 对照旧文件（只读参照 76d3468 基准）：
 * - src/views/performance/v2/employees/EmployeeConfigs.vue :486-494（权限与
 *   首次周期发现）、:518-591（周期切换联动与列表加载）、:676-679（行操作
 *   文案）、:823-921（批量前置校验/确认/提交/全成全败分流）
 *
 * 后端未启动（D19）：api 一律 vi.fn 注入；@/api/performance-v2-settings 与
 * @/core/permission 经 vi.mock 替换（discoverPeriods 为共享层周期发现的
 * 直接绑定，必须 mock），确认框与提示经 options 注入 spy。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { usePermission } from '@/core/permission'
import type { EmployeeConfigListQuery, EmployeeConfigSummary } from '@/api/performance-v2-settings'
import {
  buildBatchPatch,
  formatPeriodLabel,
  useEmployeeConfigs
} from '@/modules/performance-v2-settings/composables/useEmployeeConfigs'
import type {
  EmployeeConfigsApi,
  UseEmployeeConfigsReturn
} from '@/modules/performance-v2-settings/composables/useEmployeeConfigs'

const { permissionSpy, discoverPeriodsSpy } = vi.hoisted(function () {
  return {
    permissionSpy: vi.fn(),
    discoverPeriodsSpy: vi.fn()
  }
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
    listEmployeeConfigs: vi.fn(),
    batchEmployeeConfigs: vi.fn(),
    generateIdempotencyKey: vi.fn()
  }
})

/** 保留失败 Result（performance-shared resultReasons 契约形状） */
function failedResult(reasonCode: string, details: unknown[] = []): unknown {
  return {
    code: -1,
    message: '批量保存失败',
    data: { reasonCode: reasonCode, details: details }
  }
}

/** 可被 CONFIG 发现自动选中的可写周期（configWritable: true） */
function discoveryEnvelope(withPeriod: boolean): unknown {
  return {
    code: 0,
    message: 'ok',
    data: {
      items: withPeriod
        ? [{ periodType: 'MONTHLY', periodKey: '2026-08', configWritable: true }]
        : [],
      serverDefault: null
    }
  }
}

/** 双可写月度周期的发现结果（LI-135 防串扰：初始选中 A=2026-08，可切换 B=2026-09） */
function twoPeriodDiscoveryEnvelope(): unknown {
  return {
    code: 0,
    message: 'ok',
    data: {
      items: [
        { periodType: 'MONTHLY', periodKey: '2026-08', configWritable: true },
        { periodType: 'MONTHLY', periodKey: '2026-09', configWritable: true }
      ],
      serverDefault: null
    }
  }
}

/** 列表行工厂（version 为批量 expectedVersion 唯一来源） */
function rowOf(staffId: number, readiness: string, version: number): EmployeeConfigSummary {
  return {
    staffId: staffId,
    staffName: '员工' + staffId,
    readiness: readiness,
    version: version,
    enabled: true
  }
}

type GrantedSpec = boolean | ((code: string) => boolean)

interface Harness {
  configs: UseEmployeeConfigsReturn
  list: ReturnType<typeof vi.fn>
  batch: ReturnType<typeof vi.fn>
  confirm: ReturnType<typeof vi.fn>
  message: {
    success: ReturnType<typeof vi.fn>
    warning: ReturnType<typeof vi.fn>
    error: ReturnType<typeof vi.fn>
  }
  genKey: ReturnType<typeof vi.fn>
}

/**
 * 组装被测 composable：注入 api/确认/提示/幂等键 spy。发现结果在创建**前**
 * 固定（composable 创建即触发首次发现），discovered=true 时发现列表含一个
 * configWritable 周期，初始链路自动选中并触发一次 loadList；discovery 可
 * 整体覆盖发现封套（LI-135 防串扰需双周期发现列表）。
 */
function createHarness(
  options: { granted?: GrantedSpec; discovered?: boolean; discovery?: unknown } = {}
): Harness {
  if (typeof options.granted === 'function') {
    permissionSpy.mockImplementation(options.granted)
  } else {
    permissionSpy.mockReturnValue(options.granted !== false)
  }
  discoverPeriodsSpy.mockResolvedValue(
    options.discovery ?? discoveryEnvelope(options.discovered === true)
  )

  const list = vi.fn(function () {
    return Promise.resolve({ items: [], total: 0 })
  })
  const batch = vi.fn(function () {
    return Promise.resolve({ committed: true })
  })
  const confirm = vi.fn(function () {
    return Promise.resolve()
  })
  const message = { success: vi.fn(), warning: vi.fn(), error: vi.fn() }
  const genKey = vi.fn(function () {
    return 'idem-key-fixed'
  })
  const api: EmployeeConfigsApi = {
    list: list,
    batch: batch
  }
  const configs = useEmployeeConfigs({
    route: { path: '/performance/settings/employees' },
    api: api,
    confirm: confirm,
    message: message,
    generateIdempotencyKey: genKey
  })
  return {
    configs: configs,
    list: list,
    batch: batch,
    confirm: confirm,
    message: message,
    genKey: genKey
  }
}

/** 等待两轮微任务（发现→选中→loadList / 提交管道终态） */
async function settle(): Promise<void> {
  await flushPromises()
  await flushPromises()
}

/** 让下一次列表加载返回给定行（进入用例的列表态） */
async function nextListReturns(h: Harness, rows: EmployeeConfigSummary[]): Promise<void> {
  h.list.mockResolvedValue({ items: rows, total: rows.length })
  await settle()
}

/** 列表行 staffId 序列（行经 rowOf 工厂注入，字段面足够） */
function staffIdsOf(h: Harness): unknown[] {
  return h.configs.items.value.map(function (row) {
    return (row as { staffId?: unknown }).staffId
  })
}

beforeEach(function () {
  permissionSpy.mockReset()
  discoverPeriodsSpy.mockReset()
})

describe('T-0038 useEmployeeConfigs 列表加载（旧 EmployeeConfigs.vue :486-494/:546-591）', () => {
  it('canRead 时才发起周期发现（旧 :486-494）', async function () {
    createHarness({ granted: true })
    await settle()
    expect(discoverPeriodsSpy).toHaveBeenCalledTimes(1)

    createHarness({ granted: false })
    await settle()
    expect(discoverPeriodsSpy).toHaveBeenCalledTimes(1)
  })

  it('发现列表为空时不自动加载，手动 loadList 也不发请求（旧 :549 hasValidPeriod 守卫）', async function () {
    const h = createHarness({ granted: true })
    await settle()
    expect(h.list).not.toHaveBeenCalled()

    h.configs.loadList()
    await settle()
    expect(h.list).not.toHaveBeenCalled()
  })

  it('选中可写周期后自动加载：pageSize 默认 20，参数仅周期与分页（旧 :411-413/:555-559）', async function () {
    const h = createHarness({ granted: true, discovered: true })
    await settle()

    expect(h.list).toHaveBeenCalledTimes(1)
    const params = h.list.mock.calls[0][0] as EmployeeConfigListQuery & { staffName?: string }
    expect(params.periodType).toBe('MONTHLY')
    expect(params.periodKey).toBe('2026-08')
    expect(params.page).toBe(1)
    expect(params.pageSize).toBe(20)
    expect('status' in params).toBe(false)
    expect('staffName' in params).toBe(false)
  })

  it('非空筛选按旧参数名发送：status 原样、关键词走 staffName（旧 :562-567）', async function () {
    const h = createHarness({ granted: true, discovered: true })
    await settle()
    h.list.mockClear()

    h.configs.filters.status = 'INCOMPLETE'
    h.configs.filters.staffKeyword = '张三'
    h.configs.handleFilterChange()
    await settle()

    expect(h.list).toHaveBeenCalledTimes(1)
    const params = h.list.mock.calls[0][0] as EmployeeConfigListQuery & { staffName?: string }
    expect(params.status).toBe('INCOMPLETE')
    expect(params.staffName).toBe('张三')
    expect(params.page).toBe(1)
  })

  it('本页口径汇总：READY/INCOMPLETE 计数与 total（旧 :569-582）', async function () {
    const h = createHarness({ granted: true, discovered: true })
    await nextListReturns(h, [
      rowOf(1, 'READY', 3),
      rowOf(2, 'INCOMPLETE', 1),
      rowOf(3, 'INCOMPLETE', 2),
      rowOf(4, 'FROZEN', 4)
    ])

    expect(h.configs.summaryCounts.ready).toBe(1)
    expect(h.configs.summaryCounts.incomplete).toBe(2)
    expect(h.configs.pagination.total).toBe(4)
    expect(h.configs.items.value.length).toBe(4)
  })

  it('数据范围拒绝分流 readPermissionDenied，不写 loadError（旧 :584-591）', async function () {
    const h = createHarness({ granted: true, discovered: true })
    await settle()
    h.list.mockRejectedValue(failedResult('PERF_DATA_SCOPE_DENIED'))
    h.configs.loadList()
    await settle()

    expect(h.configs.readPermissionDenied.value).toBe(true)
    expect(h.configs.loadError.value).toBeNull()
    expect(h.configs.listLoading.value).toBe(false)
  })

  it('其他失败写 loadError = messageOf（旧 :588-590）', async function () {
    const h = createHarness({ granted: true, discovered: true })
    await settle()
    h.list.mockRejectedValue({
      code: -1,
      message: '读取失败',
      data: { reasonCode: 'OTHER', details: [] }
    })
    h.configs.loadList()
    await settle()

    expect(h.configs.loadError.value).toBe('读取失败')
    expect(h.configs.readPermissionDenied.value).toBe(false)
  })

  it('周期切换联动：清筛选、页码归 1 并重载（旧 onPeriodChanged :518-524）', async function () {
    const h = createHarness({ granted: true, discovered: true })
    await settle()
    h.configs.filters.status = 'READY'
    h.configs.filters.staffKeyword = '李四'
    h.configs.pagination.page = 5
    h.list.mockClear()

    h.configs.resetForPeriodChange()
    await settle()

    expect(h.configs.filters.status).toBe('')
    expect(h.configs.filters.staffKeyword).toBe('')
    expect(h.configs.pagination.page).toBe(1)
    expect(h.list).toHaveBeenCalledTimes(1)
  })

  it('迟到响应守卫：周期切换后旧周期慢响应不得回填列表（LI-135，序号+周期双校验）', async function () {
    const h = createHarness({ granted: true, discovery: twoPeriodDiscoveryEnvelope() })
    await settle()
    // 初始链路自动选中周期 A（2026-08）并加载一次
    expect(h.list).toHaveBeenCalledTimes(1)
    expect((h.list.mock.calls[0][0] as EmployeeConfigListQuery).periodKey).toBe('2026-08')

    // 手动再发一次周期 A 的加载并挂起（模拟慢响应尚未返回）
    let releaseStale: (value: unknown) => void = () => {}
    h.list.mockReset()
    h.list.mockImplementationOnce(function () {
      return new Promise(function (resolve) {
        releaseStale = resolve
      })
    })
    h.configs.loadList()
    expect(h.configs.listLoading.value).toBe(true)
    expect(h.list).toHaveBeenCalledTimes(1)
    expect((h.list.mock.calls[0][0] as EmployeeConfigListQuery).periodKey).toBe('2026-08')

    // 切换到周期 B：resetForPeriodChange → loadList，B 先返回
    h.list.mockResolvedValueOnce({ items: [rowOf(2, 'READY', 2)], total: 1 })
    h.configs.period.applyPeriodFromDiscovery({ periodType: 'MONTHLY', periodKey: '2026-09' })
    await settle()
    expect(h.list).toHaveBeenCalledTimes(2)
    expect((h.list.mock.calls[1][0] as EmployeeConfigListQuery).periodKey).toBe('2026-09')
    // 列表只反映最后一次成功加载的周期 B，不混入周期 A 数据
    expect(staffIdsOf(h)).toEqual([2])
    expect(h.configs.pagination.total).toBe(1)
    expect(h.configs.listLoading.value).toBe(false)

    // 周期 A 的慢响应此刻到达：被迟到守卫拒收，列表与分页保持不变
    releaseStale({ items: [rowOf(1, 'READY', 3)], total: 1 })
    await settle()
    expect(staffIdsOf(h)).toEqual([2])
    expect(h.configs.pagination.total).toBe(1)
    expect(h.configs.listLoading.value).toBe(false)
  })

  it('翻页与改页大小：改大小重置 page=1（旧 :535-544）', async function () {
    const h = createHarness({ granted: true, discovered: true })
    await settle()
    h.list.mockClear()

    h.configs.handlePageChange(3)
    expect(h.configs.pagination.page).toBe(3)

    h.configs.handlePageSizeChange(50)
    expect(h.configs.pagination.pageSize).toBe(50)
    expect(h.configs.pagination.page).toBe(1)
    expect(h.list).toHaveBeenCalledTimes(2)
  })
})

describe('T-0038 buildBatchPatch 批量前置校验（旧 EmployeeConfigs.vue submitBatch :823-858）', () => {
  it('模板：可选行 enabledVersionId 之外的值一律拒绝（冻结绑定 SPEC）', function () {
    const loadMore = buildBatchPatch({
      operationType: 'template',
      templateId: '__LOAD_MORE_TEMPLATES__',
      personalSchemeId: null,
      publisherGroupId: null,
      enabled: true
    })
    expect(loadMore.ok).toBe(false)
    expect(loadMore.warning).toBe('请选择本期可用的模板')

    const sentinel = buildBatchPatch({
      operationType: 'template',
      templateId: '__UNAVAILABLE_row-1__',
      personalSchemeId: null,
      publisherGroupId: null,
      enabled: true
    })
    expect(sentinel.ok).toBe(false)

    const empty = buildBatchPatch({
      operationType: 'template',
      templateId: null,
      personalSchemeId: null,
      publisherGroupId: null,
      enabled: true
    })
    expect(empty.ok).toBe(false)

    const ok = buildBatchPatch({
      operationType: 'template',
      templateId: 123,
      personalSchemeId: null,
      publisherGroupId: null,
      enabled: true
    })
    expect(ok.ok).toBe(true)
    expect(ok.patch).toEqual({ templateId: 123 })
  })

  it('个人方案同构校验与 patch（旧 :839-845）', function () {
    const bad = buildBatchPatch({
      operationType: 'personalScheme',
      templateId: null,
      personalSchemeId: null,
      publisherGroupId: null,
      enabled: true
    })
    expect(bad.ok).toBe(false)
    expect(bad.warning).toBe('请选择本期可用的个人方案')

    const ok = buildBatchPatch({
      operationType: 'personalScheme',
      templateId: null,
      personalSchemeId: 456,
      publisherGroupId: null,
      enabled: true
    })
    expect(ok.ok).toBe(true)
    expect(ok.patch).toEqual({ personalSchemeId: 456 })
  })

  it('发布组必选（旧 :846-852）；启用操作直接通过（旧 :853-855）', function () {
    const missing = buildBatchPatch({
      operationType: 'publisherGroup',
      templateId: null,
      personalSchemeId: null,
      publisherGroupId: null,
      enabled: true
    })
    expect(missing.ok).toBe(false)
    expect(missing.warning).toBe('请选择发布组')

    const group = buildBatchPatch({
      operationType: 'publisherGroup',
      templateId: null,
      personalSchemeId: null,
      publisherGroupId: 7,
      enabled: true
    })
    expect(group.patch).toEqual({ publisherGroupId: 7 })

    const off = buildBatchPatch({
      operationType: 'enabled',
      templateId: null,
      personalSchemeId: null,
      publisherGroupId: null,
      enabled: false
    })
    expect(off.patch).toEqual({ enabled: false })
  })

  it('周期文案（旧 formatPeriodLabel :497-502：月度/季度前缀，非 MONTHLY 一律季度）', function () {
    expect(formatPeriodLabel({ periodType: 'MONTHLY', periodKey: '2026-08' })).toBe('月度 2026-08')
    expect(formatPeriodLabel({ periodType: 'QUARTERLY', periodKey: '2026-Q3' })).toBe(
      '季度 2026-Q3'
    )
    expect(formatPeriodLabel(null)).toBe('')
  })
})

describe('T-0038 useEmployeeConfigs 批量提交（旧 EmployeeConfigs.vue :861-921）', () => {
  it('确认通过后 operations 逐行携带 row.version 且归入映射；幂等键一次生成（旧 :880-895）', async function () {
    const h = createHarness({ granted: true, discovered: true })
    await nextListReturns(h, [rowOf(1, 'READY', 3), rowOf(2, 'INCOMPLETE', 7)])
    h.configs.selectedRows.value = h.configs.items.value
    h.batch.mockResolvedValue({ committed: true })

    h.configs.submitBatch({ enabled: false })
    await settle()

    expect(h.confirm).toHaveBeenCalledTimes(1)
    expect(String(h.confirm.mock.calls[0][0])).toContain('已选 2 名员工')
    expect(h.genKey).toHaveBeenCalledTimes(1)

    const payload = h.batch.mock.calls[0][0] as {
      period: { periodType: string; periodKey: string }
      operations: Array<{ staffId: number; patch: { enabled?: boolean } }>
      expectedVersionByStaffId: Record<string, number>
    }
    const key = h.batch.mock.calls[0][1] as string
    expect(key).toBe('idem-key-fixed')
    expect(payload.period).toEqual({ periodType: 'MONTHLY', periodKey: '2026-08' })
    expect(payload.operations).toEqual([
      { staffId: 1, patch: { enabled: false } },
      { staffId: 2, patch: { enabled: false } }
    ])
    expect(payload.expectedVersionByStaffId).toEqual({ '1': 3, '2': 7 })
  })

  it('确认取消（reject）不提交（旧 :867 catch 静默）', async function () {
    const h = createHarness({ granted: true, discovered: true })
    await nextListReturns(h, [rowOf(1, 'READY', 3)])
    h.configs.selectedRows.value = h.configs.items.value
    h.configs.openBatchDialog()
    h.confirm.mockRejectedValue(new Error('cancel'))

    h.configs.submitBatch({ enabled: true })
    await settle()

    expect(h.batch).not.toHaveBeenCalled()
    expect(h.configs.batchDialogVisible.value).toBe(true)
  })

  it('committed===false：逐行映射 batchErrors，弹窗不关、不重载（旧 :899-903）', async function () {
    const h = createHarness({ granted: true, discovered: true })
    await nextListReturns(h, [rowOf(1, 'READY', 3)])
    h.configs.selectedRows.value = h.configs.items.value
    h.configs.openBatchDialog()
    h.batch.mockResolvedValue({
      committed: false,
      errors: [
        { staffId: 1, staffName: '员工1', code: 'PERF_X', reason: '模板不可用' },
        { staffId: 2, staffName: '员工2', code: 'PERF_Y', message: '版本陈旧' }
      ]
    })

    h.configs.submitBatch({ enabled: false })
    await settle()

    expect(h.configs.batchDialogVisible.value).toBe(true)
    expect(h.configs.batchSaving.value).toBe(false)
    expect(h.configs.batchErrors.value).toEqual([
      { staffId: 1, staffName: '员工1', code: 'PERF_X', reason: '模板不可用' },
      { staffId: 2, staffName: '员工2', code: 'PERF_Y', reason: '版本陈旧' }
    ])
    expect(h.message.success).not.toHaveBeenCalled()
  })

  it('成功：关弹窗 + 成功提示 + 重载列表并清错误（旧 :904-908）', async function () {
    const h = createHarness({ granted: true, discovered: true })
    await nextListReturns(h, [rowOf(1, 'READY', 3)])
    h.configs.selectedRows.value = h.configs.items.value
    h.configs.openBatchDialog()
    h.configs.batchErrors.value = [{ staffId: 9, code: 'OLD', reason: '旧错误' }]
    h.batch.mockResolvedValue({ committed: true })

    h.configs.submitBatch({ enabled: false })
    await settle()

    expect(h.configs.batchDialogVisible.value).toBe(false)
    expect(h.message.success).toHaveBeenCalledWith('批量配置成功')
    expect(h.configs.batchErrors.value).toEqual([])
    expect(h.list).toHaveBeenCalledTimes(2)
  })

  it('PERF_BATCH_VALIDATION_FAILED 且 details 非空：映射为全批错误（旧 :909-916）', async function () {
    const h = createHarness({ granted: true, discovered: true })
    await nextListReturns(h, [rowOf(1, 'READY', 3)])
    h.configs.selectedRows.value = h.configs.items.value
    h.batch.mockRejectedValue(
      failedResult('PERF_BATCH_VALIDATION_FAILED', [
        { staffId: 1, staffName: '员工1', code: 'PERF_Z', message: '缺少考核人' }
      ])
    )

    h.configs.submitBatch({ enabled: false })
    await settle()

    expect(h.configs.batchErrors.value).toEqual([
      { staffId: 1, staffName: '员工1', code: 'PERF_Z', reason: '缺少考核人' }
    ])
    expect(h.message.error).not.toHaveBeenCalled()
  })

  it('其余拒绝走 error(messageOf)，batchErrors 保持为空（旧 :917-919）', async function () {
    const h = createHarness({ granted: true, discovered: true })
    await nextListReturns(h, [rowOf(1, 'READY', 3)])
    h.configs.selectedRows.value = h.configs.items.value
    h.batch.mockRejectedValue(failedResult('PERF_PERIOD_FROZEN'))

    h.configs.submitBatch({ enabled: false })
    await settle()

    expect(h.configs.batchErrors.value).toEqual([])
    expect(h.message.error).toHaveBeenCalledWith('批量保存失败')
    expect(h.configs.batchSaving.value).toBe(false)
  })

  it('打开弹窗：清错误并递增重建 key（旧 openBatchDialog :687-709 的等价承载）', async function () {
    const h = createHarness({ granted: true, discovered: true })
    await settle()
    h.configs.batchErrors.value = [{ staffId: 1, code: 'OLD', reason: '旧' }]
    const before = h.configs.batchDialogKey.value

    h.configs.openBatchDialog()
    expect(h.configs.batchErrors.value).toEqual([])
    expect(h.configs.batchDialogKey.value).toBe(before + 1)
    expect(h.configs.batchDialogVisible.value).toBe(true)
  })
})

describe('T-0038 rowActionLabel 行操作文案（旧 EmployeeConfigs.vue :676-679）', () => {
  it('不可写周期一律"查看"；INCOMPLETE"配置考核"；其余"编辑"', async function () {
    const h = createHarness({ granted: true, discovered: false })
    await settle()
    // 发现列表为空：未选中周期 → selectedPeriodWritable=false → 只读
    expect(h.configs.canWriteSelectedPeriod.value).toBe(false)
    expect(h.configs.rowActionLabel({ staffId: 1, readiness: 'INCOMPLETE' })).toBe('查看')
    expect(h.configs.rowActionLabel({ staffId: 1, readiness: 'READY' })).toBe('查看')

    // 重新发现含可写周期的列表并选中
    discoverPeriodsSpy.mockResolvedValue(discoveryEnvelope(true))
    void h.configs.period.loadDiscoveredPeriods().catch(function () {
      // 错误态由模板渲染
    })
    await settle()

    expect(h.configs.canWriteSelectedPeriod.value).toBe(true)
    expect(h.configs.rowActionLabel({ staffId: 1, readiness: 'INCOMPLETE' })).toBe('配置考核')
    expect(h.configs.rowActionLabel({ staffId: 1, readiness: 'READY' })).toBe('编辑')
    expect(h.configs.rowActionLabel(null)).toBe('编辑')
  })
})

describe('T-0038 权限码（旧 EmployeeConfigs.vue :487-488）', () => {
  it('按 perf:empcfg:read / perf:empcfg:save 逐字判定', async function () {
    discoverPeriodsSpy.mockResolvedValue(discoveryEnvelope(true))
    const h = createHarness({
      granted: function (code: string) {
        return code === 'perf:empcfg:read'
      }
    })
    await settle()

    expect(permissionSpy).toHaveBeenCalledWith('perf:empcfg:read')
    expect(permissionSpy).toHaveBeenCalledWith('perf:empcfg:save')
    expect(h.configs.canRead.value).toBe(true)
    expect(h.configs.canWrite.value).toBe(false)
    expect(h.configs.canWriteSelectedPeriod.value).toBe(false)
    expect(usePermission().hasPermission('perf:empcfg:read')).toBe(true)
  })
})
