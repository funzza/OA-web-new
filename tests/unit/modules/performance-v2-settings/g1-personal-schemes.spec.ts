/**
 * T-0038 G1 个人考核系数方案（列表/详情/编辑/成员转移）单测
 *
 * 对照旧文件（只读参照 76d3468 基准）：
 * - src/views/performance/v2/schemes/PersonalSchemes.vue（周期接线/列表守卫/
 *   生命周期分流/状态映射，:211-561）
 * - src/views/performance/v2/schemes/PersonalSchemeEditor.vue（编辑器预填/
 *   载荷/会话幂等键/错误映射，:133-319）
 * - src/views/performance/v2/schemes/PersonalSchemeDetail.vue（版本集合/
 *   生命周期映射，:365-383/:602-611）
 * - src/api/performanceV2/schemeApi.js + schemeMembershipApi.js（契约形状）
 *
 * 后端未启动（D19）：api 一律 vi.mock，不依赖真实网络。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { BusinessError } from '@/core/http/types'
import { configurePermissionAccessor } from '@/core/permission'
import type { SchemeRecord } from '@/api/performance-v2-settings'

/** api 层 mock（vi.hoisted：工厂提升后仍可用） */
const apiMocks = vi.hoisted(() => ({
  discoverPeriods: vi.fn(),
  listPersonalSchemes: vi.fn(),
  getPersonalScheme: vi.fn(),
  createPersonalScheme: vi.fn(),
  updatePersonalScheme: vi.fn(),
  enablePersonalScheme: vi.fn(),
  disablePersonalScheme: vi.fn(),
  deletePersonalScheme: vi.fn(),
  listPersonalSchemeMembers: vi.fn()
}))

vi.mock('@/api/performance-v2-settings', () => {
  return {
    ...apiMocks,
    generateIdempotencyKey: () => 'api-layer-key-' + Math.random()
  }
})

import {
  associatedCountHintText,
  collectAvailableVersions,
  formatPeriodLabel,
  lifecycleCommandLabel,
  lifecycleTagType,
  samePeriod,
  schemeRowId,
  schemeStatusLabel,
  schemeStatusType,
  usePersonalSchemes
} from '@/modules/performance-v2-settings/composables/usePersonalSchemes'
import PersonalSchemeDetailDrawer from '@/modules/performance-v2-settings/components/schemes/PersonalSchemeDetailDrawer.vue'
import { usePersonalSchemeEditor } from '@/modules/performance-v2-settings/composables/usePersonalSchemeEditor'
import { isUnknownResultError, normalizeWriteError, reasonOf } from '@/modules/performance-shared'

const {
  discoverPeriods,
  listPersonalSchemes,
  getPersonalScheme,
  createPersonalScheme,
  updatePersonalScheme,
  enablePersonalScheme,
  disablePersonalScheme
} = apiMocks

interface FailedResultEnvelope {
  code: number
  message: string
  data: { reasonCode: string; details: Array<{ message?: string; code?: string }> }
}

/** 构造保留失败 Result（performance-shared resultReasons 契约形状） */
function failedResult(reasonCode: string, message = '操作失败'): FailedResultEnvelope {
  return { code: -1, message, data: { reasonCode, details: [] } }
}

/** 业务失败经统一通道的 rejection 形状（BusinessError.raw = 原始 Result） */
function businessRejection(result: FailedResultEnvelope): BusinessError {
  return new BusinessError(result.code, result.message, result)
}

/** 让微任务队列排空（覆盖 withBoundedTimeout/then 链的若干轮次） */
async function settle(rounds = 8): Promise<void> {
  for (let i = 0; i < rounds; i++) {
    await Promise.resolve()
  }
}

const CONFIG_ROUTE = { path: '/performance/settings/personal-schemes', query: {} }

/** 可写月度周期 + 不可写季度周期的发现结果封套 */
function discoverEnvelope() {
  return {
    code: 0,
    message: 'ok',
    data: {
      items: [
        { periodType: 'MONTHLY', periodKey: '2026-08', configWritable: true },
        { periodType: 'QUARTERLY', periodKey: '2026-Q3', configWritable: false }
      ],
      serverDefault: { periodType: 'MONTHLY', periodKey: '2026-08' }
    }
  }
}

/** 供编辑器测试的提示 spy 与幂等键序列 */
function editorSpies() {
  const message = { success: vi.fn(), warning: vi.fn(), error: vi.fn() }
  const keys = ['key-1', 'key-2', 'key-3']
  let index = 0
  return { message, generateIdempotencyKey: () => keys[index++] ?? 'key-extra' }
}

beforeEach(() => {
  vi.clearAllMocks()
  configurePermissionAccessor({ getPermissions: () => [], getMenuList: () => [] })
})

describe('T-0038 G1 展示纯函数（对照旧 PersonalSchemes.vue/PersonalSchemeDetail.vue）', () => {
  it('formatPeriodLabel：月度/季度后缀与原样 periodKey（旧 :310-315）', () => {
    expect(formatPeriodLabel({ periodType: 'MONTHLY', periodKey: '2026-08' })).toBe(
      '2026-08 (月度)'
    )
    expect(formatPeriodLabel({ periodType: 'QUARTERLY', periodKey: '2026-Q3' })).toBe(
      '2026-Q3 (季度)'
    )
    expect(formatPeriodLabel({ periodType: 'WEEKLY', periodKey: '2026-W3' })).toBe('2026-W3')
    expect(formatPeriodLabel(null)).toBe('')
  })

  it('状态与生命周期映射（旧 :316-323 与 Detail.vue :602-607）', () => {
    expect(schemeStatusType('DRAFT')).toBe('warning')
    expect(schemeStatusType('ENABLED')).toBe('success')
    expect(schemeStatusType('DISABLED')).toBe('danger')
    expect(schemeStatusType('OTHER')).toBe('info')
    expect(schemeStatusLabel('DRAFT')).toBe('草稿')
    expect(schemeStatusLabel('OTHER')).toBe('OTHER')
    expect(lifecycleTagType('ENABLE')).toBe('success')
    expect(lifecycleTagType('DELETE')).toBe('danger')
    expect(lifecycleCommandLabel('UPDATE')).toBe('更新')
    expect(lifecycleCommandLabel('OTHER')).toBe('OTHER')
  })

  it('collectAvailableVersions：active+draft+lifecycleHistory 去重倒序（旧 Detail.vue :372-383）', () => {
    const scheme = {
      activeVersion: 2,
      currentDraftVersion: 4,
      lifecycleHistory: [
        { targetVersion: 4 },
        { targetVersion: 3 },
        { targetVersion: 1 },
        { targetVersion: null }
      ]
    }
    expect(collectAvailableVersions(scheme)).toEqual([4, 3, 2, 1])
    expect(collectAvailableVersions(null)).toEqual([])
  })

  it('associatedCountHintText：仅当已接受响应仍属当前周期才点名周期（旧 :278-289）', () => {
    const selected = { periodType: 'MONTHLY', periodKey: '2026-08' }
    expect(associatedCountHintText({ periodType: 'MONTHLY', periodKey: '2026-08' }, selected)).toBe(
      '按所选周期 2026-08 (月度) 当期生效的员工配置统计；未来才生效的配置不计入'
    )
    expect(associatedCountHintText({ periodType: 'MONTHLY', periodKey: '2026-07' }, selected)).toBe(
      '按所选考核周期当期生效的员工配置统计；未来才生效的配置不计入'
    )
    expect(associatedCountHintText(null, selected)).toBe(
      '按所选考核周期当期生效的员工配置统计；未来才生效的配置不计入'
    )
    expect(samePeriod(selected, { periodType: 'MONTHLY', periodKey: '2026-08' })).toBe(true)
    expect(samePeriod(selected, null)).toBe(false)
  })

  it('normalizeWriteError：业务失败还原原始 Result、传输失败还原为未知形态', () => {
    const result = failedResult('PERF_STALE_VERSION', '已被他人更新')
    // 业务失败（HTTP 200 + code -1 保留）→ 谓词可直接消费原始 Result
    const unwrapped = normalizeWriteError(businessRejection(result)) as typeof result
    expect(unwrapped).toBe(result)
    expect((unwrapped.data as { reasonCode?: string }).reasonCode).toBe('PERF_STALE_VERSION')
    // 传输失败（HTTP 500，raw 为非 Result 体）→ 还原为普通 Error（无数值 code）
    const transport = normalizeWriteError(new BusinessError(500, '服务器内部错误', { status: 500 }))
    expect((transport as Error).message).toBe('服务器内部错误')
    expect((transport as { code?: unknown }).code).toBeUndefined()
    // 非 BusinessError（共享层测试注入的保留 Result / 普通 Error）原样透传
    expect(normalizeWriteError(result)).toBe(result)
    const plain = new Error('网络请求超时！')
    expect(normalizeWriteError(plain)).toBe(plain)
  })

  it('normalizeWriteError：LI-155 #19——HTTP 200 + 顶层 code 500 的业务失败不再误判未知', () => {
    // 后端以 HTTP 200 + 顶层 code 500 发业务失败（参数校验失败族，LI-155 #19：
    // 旧 unwrapResultError 按 code>=400 判别会把它误判为传输失败 → 误冻结）
    const result = {
      code: 500,
      message: '参数校验失败',
      data: {
        reasonCode: 'PERF_IDEMPOTENCY_PAYLOAD_MISMATCH',
        details: []
      }
    }
    const normalized = normalizeWriteError(businessRejection(result))
    // 判别只看 .raw 形状：携带 Result 本体即业务失败，返回的是 .raw 本体
    expect(normalized).toBe(result)
    expect(reasonOf(normalized)).toBe('PERF_IDEMPOTENCY_PAYLOAD_MISMATCH')
    // 不再因 code 量级被 isUnknownResultError 误判为「业务结果未知」
    expect(isUnknownResultError(normalized)).toBe(false)
  })
})

describe('T-0038 G1 usePersonalSchemes（对照旧 PersonalSchemes.vue :211-561）', () => {
  it('权限码与周期发现接线：canRead=perf:scheme:read / canWrite=perf:scheme:save，有读权限才发现周期（旧 created :291-297）', async () => {
    configurePermissionAccessor({
      getPermissions: () => ['perf:scheme:save'],
      getMenuList: () => []
    })
    const page = usePersonalSchemes({ route: CONFIG_ROUTE })
    await settle()
    expect(page.canRead.value).toBe(false)
    expect(page.canWrite.value).toBe(true)
    expect(discoverPeriods).not.toHaveBeenCalled()

    configurePermissionAccessor({
      getPermissions: () => ['perf:scheme:read', 'perf:scheme:save'],
      getMenuList: () => []
    })
    discoverPeriods.mockResolvedValue(discoverEnvelope())
    listPersonalSchemes.mockResolvedValue({ items: [], total: 0 })
    const page2 = usePersonalSchemes({ route: CONFIG_ROUTE })
    await settle()
    expect(page2.canRead.value).toBe(true)
    expect(discoverPeriods).toHaveBeenCalledWith({ entryClass: 'CONFIG' })
    // CONFIG 初始周期 = 首个可写周期（periodDiscoveryEntryClass/chooseConfigInitialPeriod）
    expect(page2.periodDiscovery.hasValidPeriod.value).toBe(true)
  })

  it('canWriteSelectedPeriod = canWrite && hasValidPeriod && selectedPeriodWritable（旧 :272-277）', async () => {
    configurePermissionAccessor({
      getPermissions: () => ['perf:scheme:read'],
      getMenuList: () => []
    })
    discoverPeriods.mockResolvedValue(discoverEnvelope())
    listPersonalSchemes.mockResolvedValue({ items: [], total: 0 })
    const page = usePersonalSchemes({ route: CONFIG_ROUTE })
    await settle()
    // 有周期但无 perf:scheme:save → 不可写
    expect(page.canWriteSelectedPeriod.value).toBe(false)

    configurePermissionAccessor({
      getPermissions: () => ['perf:scheme:read', 'perf:scheme:save'],
      getMenuList: () => []
    })
    const page2 = usePersonalSchemes({ route: CONFIG_ROUTE })
    await settle()
    // 初始选中可写周期 → 可写；切到不可写周期 → 不可写
    expect(page2.canWriteSelectedPeriod.value).toBe(true)
    page2.periodDiscovery.applyPeriodFromDiscovery({
      periodType: 'QUARTERLY',
      periodKey: '2026-Q3'
    })
    await settle()
    expect(page2.canWriteSelectedPeriod.value).toBe(false)
  })

  it('周期切换清空行/total/周期句并关闭抽屉后重载（旧 onPeriodChanged :330-340）', async () => {
    configurePermissionAccessor({
      getPermissions: () => ['perf:scheme:read', 'perf:scheme:save'],
      getMenuList: () => []
    })
    discoverPeriods.mockResolvedValue(discoverEnvelope())
    const rows = [{ schemeId: 1, name: '方案A', status: 'DRAFT', version: 1 }]
    listPersonalSchemes.mockResolvedValue({ items: rows, total: 1 })
    const page = usePersonalSchemes({ route: CONFIG_ROUTE })
    await settle()
    expect(page.schemes.value).toHaveLength(1)
    page.detailVisible.value = true
    listPersonalSchemes.mockClear()
    listPersonalSchemes.mockResolvedValue({ items: [], total: 0 })

    page.periodDiscovery.applyPeriodFromDiscovery({ periodType: 'QUARTERLY', periodKey: '2026-Q3' })
    await settle()
    expect(page.schemes.value).toEqual([])
    expect(page.pagination.total).toBe(0)
    expect(page.detailVisible.value).toBe(false)
    expect(listPersonalSchemes).toHaveBeenCalledTimes(1)
    const params = listPersonalSchemes.mock.calls[0][0] as {
      periodType?: string
      periodKey?: string
      page?: number
      pageSize?: number
    }
    expect(params.periodType).toBe('QUARTERLY')
    expect(params.periodKey).toBe('2026-Q3')
    expect(params.page).toBe(1)
    expect(params.pageSize).toBe(20)
  })

  it('列表迟到响应守卫：序号 + 周期双校验，旧响应不得回填（旧 :235-239/:345-347）', async () => {
    configurePermissionAccessor({
      getPermissions: () => ['perf:scheme:read'],
      getMenuList: () => []
    })
    discoverPeriods.mockResolvedValue(discoverEnvelope())
    const deferred: { release?: () => void } = {}
    listPersonalSchemes.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          deferred.release = () => resolve({ items: [{ schemeId: 1, name: '旧周期行' }], total: 1 })
        })
    )
    const page = usePersonalSchemes({ route: CONFIG_ROUTE })
    await settle(4)
    expect(listLoadingOf(page)).toBe(true)

    // 切换周期触发第二次请求（B 立即成功），随后再放行 A 的迟到响应
    listPersonalSchemes.mockImplementationOnce(() =>
      Promise.resolve({ items: [{ schemeId: 2, name: '新周期行' }], total: 1 })
    )
    page.periodDiscovery.applyPeriodFromDiscovery({ periodType: 'QUARTERLY', periodKey: '2026-Q3' })
    await settle()
    expect(page.schemes.value[0] && page.schemes.value[0].name).toBe('新周期行')
    deferred.release?.()
    await settle()
    // 迟到的 A 响应被序号守卫拒绝，行仍是 B 周期的
    expect(page.schemes.value[0] && page.schemes.value[0].name).toBe('新周期行')
    expect(listLoadingOf(page)).toBe(false)
  })

  it('失败响应仅当属于当前周期才保留旧行；切换后的失败保持空（旧 :391-403）', async () => {
    configurePermissionAccessor({
      getPermissions: () => ['perf:scheme:read'],
      getMenuList: () => []
    })
    discoverPeriods.mockResolvedValue(discoverEnvelope())
    const rows = [{ schemeId: 1, name: '方案A' }]
    listPersonalSchemes
      .mockImplementationOnce(() => Promise.resolve({ items: rows, total: 1 }))
      .mockImplementationOnce(() =>
        Promise.reject(businessRejection(failedResult('PERF_STALE_VERSION')))
      )
      .mockImplementationOnce(() =>
        Promise.reject(businessRejection(failedResult('PERF_FORBIDDEN')))
      )
    const page = usePersonalSchemes({ route: CONFIG_ROUTE })
    await settle()
    expect(page.schemes.value).toHaveLength(1)
    // 同周期失败：普通读不重复 toast，已属本周期的行保留
    page.refresh()
    await settle()
    expect(page.schemes.value).toHaveLength(1)
    expect(listLoadingOf(page)).toBe(false)
    // 切换周期后的失败：行保持空、total 0、周期句复位
    page.periodDiscovery.applyPeriodFromDiscovery({ periodType: 'QUARTERLY', periodKey: '2026-Q3' })
    await settle()
    expect(page.schemes.value).toEqual([])
    expect(page.pagination.total).toBe(0)
  })

  it('状态筛选/页容量/页码变更均回第 1 页或按新页加载（旧 :348-360）', async () => {
    configurePermissionAccessor({
      getPermissions: () => ['perf:scheme:read'],
      getMenuList: () => []
    })
    discoverPeriods.mockResolvedValue(discoverEnvelope())
    listPersonalSchemes.mockResolvedValue({ items: [], total: 0 })
    const page = usePersonalSchemes({ route: CONFIG_ROUTE })
    await settle()
    listPersonalSchemes.mockClear()

    page.filters.value.status = 'DRAFT'
    page.handleFilterChange()
    await settle()
    expect((listPersonalSchemes.mock.calls[0][0] as { status?: string }).status).toBe('DRAFT')
    expect((listPersonalSchemes.mock.calls[0][0] as { page?: number }).page).toBe(1)

    page.handleCurrentChange(3)
    await settle()
    expect((listPersonalSchemes.mock.calls[1][0] as { page?: number }).page).toBe(3)

    page.handleSizeChange(50)
    await settle()
    expect((listPersonalSchemes.mock.calls[2][0] as { pageSize?: number }).pageSize).toBe(50)
    expect((listPersonalSchemes.mock.calls[2][0] as { page?: number }).page).toBe(1)
  })

  it('生命周期：启用需勾选确认、停用/删除需原因；幂等键弹窗打开生成、失败重试沿用（旧 :444/:460/:476/:479-514）', async () => {
    configurePermissionAccessor({
      getPermissions: () => ['perf:scheme:read', 'perf:scheme:save'],
      getMenuList: () => []
    })
    discoverPeriods.mockResolvedValue(discoverEnvelope())
    listPersonalSchemes.mockResolvedValue({ items: [], total: 0 })
    const message = { success: vi.fn(), warning: vi.fn(), error: vi.fn() }
    const keys = ['life-key-1', 'life-key-2']
    let keyIndex = 0
    const page = usePersonalSchemes({
      route: CONFIG_ROUTE,
      generateIdempotencyKey: () => keys[keyIndex++],
      message
    })
    await settle()

    const record = { schemeId: 9, name: '方案九', rootVersion: 4, status: 'DRAFT' }
    page.lifecycle.open('enable', {
      schemeId: record.schemeId,
      name: record.name,
      rootVersion: record.rootVersion
    })
    expect(page.lifecycle.visible.value).toBe(true)

    // 未勾选确认不提交，仅提示勾选（旧 :488-491）
    page.lifecycle.handleConfirm({ reason: '', confirmed: false })
    await settle()
    expect(enablePersonalScheme).not.toHaveBeenCalled()
    expect(message.warning).toHaveBeenCalledWith('请勾选确认')

    // 勾选后提交：body.confirm=true、expectedVersion=rootVersion、幂等键第 1 个
    enablePersonalScheme.mockImplementation(() =>
      Promise.reject(businessRejection(failedResult('PERF_UNCLASSIFIED', '业务失败')))
    )
    await page.lifecycle.handleConfirm({ reason: '', confirmed: true })
    await settle()
    expect(enablePersonalScheme).toHaveBeenCalledTimes(1)
    const firstCall = enablePersonalScheme.mock.calls[0]
    expect(firstCall[0]).toBe(9)
    expect(firstCall[1]).toEqual({
      effectiveFromPeriod: { periodType: 'MONTHLY', periodKey: '2026-08' },
      expectedVersion: 4,
      confirm: true
    })
    expect(firstCall[2]).toBe('life-key-1')
    // 未分类业务失败：弹窗保持打开以便同键重试（旧 :531-537 else 分支）
    expect(page.lifecycle.visible.value).toBe(true)
    expect(message.error).toHaveBeenCalled()

    // 同键重试（旧幂等键语义：一个逻辑命令一个键）
    await page.lifecycle.handleConfirm({ reason: '', confirmed: true })
    await settle()
    expect(enablePersonalScheme).toHaveBeenCalledTimes(2)
    expect(enablePersonalScheme.mock.calls[1][2]).toBe('life-key-1')

    // 版本冲突：警告 + 关弹窗 + 重载列表（旧 :516-520 → 地基分流 + 适配器）
    enablePersonalScheme.mockImplementation(() =>
      Promise.reject(businessRejection(failedResult('PERF_STALE_VERSION', '已被他人更新')))
    )
    listPersonalSchemes.mockClear()
    await page.lifecycle.handleConfirm({ reason: '', confirmed: true })
    await settle()
    expect(page.lifecycle.visible.value).toBe(false)
    expect(listPersonalSchemes).toHaveBeenCalled()
  })

  it('生命周期停用：reason 必填 + body.reason 原样；冻结错误关弹窗不重载（旧 :453-458/:496-498/:520-524）', async () => {
    configurePermissionAccessor({
      getPermissions: () => ['perf:scheme:read', 'perf:scheme:save'],
      getMenuList: () => []
    })
    discoverPeriods.mockResolvedValue(discoverEnvelope())
    listPersonalSchemes.mockResolvedValue({ items: [], total: 0 })
    const message = { success: vi.fn(), warning: vi.fn(), error: vi.fn() }
    const page = usePersonalSchemes({
      route: CONFIG_ROUTE,
      generateIdempotencyKey: () => 'k',
      message
    })
    await settle()

    page.lifecycle.open('disable', { schemeId: 3, name: '方案三', rootVersion: 2 })
    // 原因为空不提交（旧 :484-487）
    await page.lifecycle.handleConfirm({ reason: '  ', confirmed: false })
    await settle()
    expect(disablePersonalScheme).not.toHaveBeenCalled()
    expect(message.warning).toHaveBeenCalledWith('请输入操作原因')

    disablePersonalScheme.mockImplementation(() =>
      Promise.reject(businessRejection(failedResult('PERF_PERIOD_FROZEN', '周期已冻结')))
    )
    await page.lifecycle.handleConfirm({ reason: '不再使用', confirmed: false })
    await settle()
    const call = disablePersonalScheme.mock.calls[0]
    expect(call[1]).toEqual({
      effectiveFromPeriod: { periodType: 'MONTHLY', periodKey: '2026-08' },
      expectedVersion: 2,
      reason: '不再使用'
    })
    expect(call[2]).toBe('k')
    // 冻结：错误提示 + 关弹窗，且不重载列表（旧 :520-523）
    expect(page.lifecycle.visible.value).toBe(false)
    const loadsAfter = listPersonalSchemes.mock.calls.length
    await settle()
    expect(listPersonalSchemes.mock.calls.length).toBe(loadsAfter)
  })
})

function listLoadingOf(page: { listLoading: { value: boolean } }): boolean {
  return page.listLoading.value
}

describe('T-0038 G1 usePersonalSchemeEditor（对照旧 PersonalSchemeEditor.vue :133-319）', () => {
  const PERIOD = { periodType: 'MONTHLY', periodKey: '2026-08' }

  it('新建默认单行 0~120/sort 1（旧 :163-166/:240-247）', () => {
    const spies = editorSpies()
    const editor = usePersonalSchemeEditor({
      period: () => PERIOD,
      schemeId: () => null,
      copyFromId: () => null,
      onSaved: () => {},
      onClose: () => {},
      message: spies.message,
      generateIdempotencyKey: spies.generateIdempotencyKey
    })
    editor.initForm()
    expect(editor.isEdit.value).toBe(false)
    expect(editor.isCopy.value).toBe(false)
    expect(editor.modalTitle.value).toBe('新建个人考核系数方案')
    expect(editor.form.items).toEqual([
      { minInclusive: 0, maxInclusive: 120, grade: '', coefficient: '', description: '', sort: 1 }
    ])
  })

  it('复制预填「 (副本)」且不携带 expectedVersion（旧 :213-233）', async () => {
    getPersonalScheme.mockResolvedValue({
      schemeId: 7,
      name: '客服方案',
      status: 'ENABLED',
      rootVersion: 3,
      items: [
        {
          minInclusive: 0,
          maxInclusive: 60,
          grade: '差',
          coefficient: '0.5',
          description: null,
          sort: 1
        },
        {
          minInclusive: 61,
          maxInclusive: 120,
          grade: '优',
          coefficient: '1.2',
          description: '',
          sort: 2
        }
      ]
    })
    const spies = editorSpies()
    const saved = vi.fn()
    const editor = usePersonalSchemeEditor({
      period: () => PERIOD,
      schemeId: () => null,
      copyFromId: () => 7,
      onSaved: saved,
      onClose: () => {},
      message: spies.message,
      generateIdempotencyKey: spies.generateIdempotencyKey
    })
    editor.initForm()
    await settle()
    expect(getPersonalScheme).toHaveBeenCalledWith(7, {
      periodType: 'MONTHLY',
      periodKey: '2026-08'
    })
    expect(editor.isCopy.value).toBe(true)
    expect(editor.modalTitle.value).toBe('复制个人考核系数方案')
    expect(editor.form.name).toBe('客服方案 (副本)')
    expect(editor.form.items[0]).toEqual({
      minInclusive: 0,
      maxInclusive: 60,
      grade: '差',
      coefficient: '0.5',
      description: '',
      sort: 1
    })

    // 提交：走 create（无 expectedVersion）
    editor.form.name = '客服方案副本'
    editor.form.items[0].coefficient = '1.5000'
    createPersonalScheme.mockResolvedValue({ schemeId: 100 })
    editor.handleSubmit()
    await settle()
    const body = createPersonalScheme.mock.calls[0][0] as {
      effectiveFromPeriod?: unknown
      name?: string
      items?: unknown[]
    }
    expect(body.effectiveFromPeriod).toEqual(PERIOD)
    expect(body.name).toBe('客服方案副本')
    expect(body.items?.[0]).toEqual({
      minInclusive: 0,
      maxInclusive: 60,
      grade: '差',
      coefficient: '1.5000',
      description: null,
      sort: 1
    })
    expect(createPersonalScheme.mock.calls[0][1]).toBe('key-1')
    expect(spies.message.success).toHaveBeenCalledWith('创建成功')
    expect(saved).toHaveBeenCalled()
  })

  it('编辑提交带 expectedVersion=rootVersion；停用方案成功文案为新草稿提示（旧 :283-295）', async () => {
    getPersonalScheme.mockResolvedValue({
      schemeId: 5,
      name: '  生产方案  ',
      status: 'DISABLED',
      rootVersion: 6,
      items: []
    })
    const spies = editorSpies()
    const editor = usePersonalSchemeEditor({
      period: () => PERIOD,
      schemeId: () => 5,
      copyFromId: () => null,
      onSaved: () => {},
      onClose: () => {},
      message: spies.message,
      generateIdempotencyKey: spies.generateIdempotencyKey
    })
    editor.initForm()
    await settle()
    expect(editor.isEdit.value).toBe(true)
    expect(editor.editingDisabledScheme.value).toBe(true)
    expect(editor.modalTitle.value).toBe('编辑新版本（个人考核系数方案）')

    editor.form.name = '生产方案'
    editor.form.items = [
      {
        minInclusive: 0,
        maxInclusive: 120,
        grade: '优',
        coefficient: '1',
        description: '',
        sort: 1
      }
    ]
    updatePersonalScheme.mockResolvedValue({ schemeId: 5 })
    editor.handleSubmit()
    await settle()
    expect(updatePersonalScheme).toHaveBeenCalledWith(
      5,
      expect.objectContaining({ expectedVersion: 6 }),
      'key-1'
    )
    expect(spies.message.success).toHaveBeenCalledWith('已保存新的草稿版本，可在列表中执行启用')
  })

  it('名称/区间校验失败不发起请求（旧 :279-280）', () => {
    const spies = editorSpies()
    const editor = usePersonalSchemeEditor({
      period: () => PERIOD,
      schemeId: () => null,
      copyFromId: () => null,
      onSaved: () => {},
      onClose: () => {},
      message: spies.message,
      generateIdempotencyKey: spies.generateIdempotencyKey
    })
    editor.initForm()
    editor.form.name = ''
    editor.handleSubmit()
    expect(spies.message.warning).toHaveBeenCalledWith('方案名称不能为空')
    expect(createPersonalScheme).not.toHaveBeenCalled()

    editor.form.name = 'X'
    editor.form.items = [
      {
        minInclusive: 10,
        maxInclusive: 120,
        grade: 'A',
        coefficient: '1',
        description: '',
        sort: 1
      }
    ]
    editor.handleSubmit()
    expect(spies.message.warning).toHaveBeenCalledWith('请修正区间配置错误')
    expect(createPersonalScheme).not.toHaveBeenCalled()
  })

  it('会话幂等键：打开生成一次，失败重试沿用同一键（旧 :173-176/:211/:277）', async () => {
    getPersonalScheme.mockResolvedValue({
      schemeId: 5,
      name: 'X',
      status: 'DRAFT',
      rootVersion: 2,
      items: [
        {
          minInclusive: 0,
          maxInclusive: 120,
          grade: 'A',
          coefficient: '1',
          description: '',
          sort: 1
        }
      ]
    })
    const spies = editorSpies()
    const editor = usePersonalSchemeEditor({
      period: () => PERIOD,
      schemeId: () => 5,
      copyFromId: () => null,
      onSaved: () => {},
      onClose: () => {},
      message: spies.message,
      generateIdempotencyKey: spies.generateIdempotencyKey
    })
    editor.initForm()
    await settle()
    editor.form.name = 'X2'
    updatePersonalScheme
      .mockImplementationOnce(() =>
        Promise.reject(businessRejection(failedResult('PERF_UNCLASSIFIED', '业务失败')))
      )
      .mockImplementationOnce(() =>
        Promise.reject(businessRejection(failedResult('PERF_UNCLASSIFIED', '业务失败')))
      )
    editor.handleSubmit()
    await settle()
    editor.handleSubmit()
    await settle()
    expect(updatePersonalScheme).toHaveBeenCalledTimes(2)
    expect(updatePersonalScheme.mock.calls[0][2]).toBe('key-1')
    expect(updatePersonalScheme.mock.calls[1][2]).toBe('key-1')
    // 未分类业务失败保持弹窗打开（不触发 onClose）
    expect(spies.message.error).toHaveBeenCalled()
    expect(spies.message.warning).not.toHaveBeenCalledWith('数据已被他人更新，请关闭后重新打开编辑')
  })

  it('版本冲突警告；批量校验 details 经 validationDetailsOf 渲染（旧 :299-308）', async () => {
    getPersonalScheme.mockResolvedValue({
      schemeId: 5,
      name: 'X',
      status: 'DRAFT',
      rootVersion: 2,
      items: [
        {
          minInclusive: 0,
          maxInclusive: 120,
          grade: 'A',
          coefficient: '1',
          description: '',
          sort: 1
        }
      ]
    })
    const spies = editorSpies()
    const editor = usePersonalSchemeEditor({
      period: () => PERIOD,
      schemeId: () => 5,
      copyFromId: () => null,
      onSaved: () => {},
      onClose: () => {},
      message: spies.message,
      generateIdempotencyKey: spies.generateIdempotencyKey
    })
    editor.initForm()
    await settle()
    editor.form.name = 'X2'

    updatePersonalScheme.mockImplementationOnce(() =>
      Promise.reject(businessRejection(failedResult('PERF_STALE_VERSION', '已被他人更新')))
    )
    editor.handleSubmit()
    await settle()
    expect(spies.message.warning).toHaveBeenCalledWith('数据已被他人更新，请关闭后重新打开编辑')

    updatePersonalScheme.mockImplementationOnce(() =>
      Promise.reject(
        businessRejection({
          code: -1,
          message: '批量校验失败',
          data: {
            reasonCode: 'PERF_VALIDATION_FAILED',
            details: [{ message: '第1行系数超限' }, { code: 'E_SORT' }]
          }
        })
      )
    )
    editor.handleSubmit()
    await settle()
    expect(spies.message.error).toHaveBeenCalledWith('批量校验失败')
    expect(editor.validationErrors.value.map((item) => item.message)).toEqual([
      '第1行系数超限',
      'E_SORT'
    ])
  })
})

describe('T-0038 G1 Jackson null -> "" 防御（schemeRowId 与 PersonalSchemeDetailDrawer）', () => {
  it('schemeRowId 在 schemeId 为空串时回退 id，保留 0', () => {
    expect(schemeRowId({ schemeId: '', id: 42 })).toBe(42)
    expect(schemeRowId({ schemeId: 0, id: 42 })).toBe(0)
    expect(schemeRowId({ schemeId: '', id: '' })).toBe('')
  })

  it('PersonalSchemeDetailDrawer：sequenceNo 为空串时安全渲染时间线，schemeId 为空串回退 id 触发 edit', async () => {
    const wireDetail: SchemeRecord = JSON.parse(
      JSON.stringify({
        schemeId: '',
        id: 42,
        name: '个人方案A',
        status: 'DRAFT',
        version: 2,
        rootVersion: 1,
        items: [],
        lifecycleHistory: [
          {
            sequenceNo: '',
            command: 'UPDATE',
            targetVersion: 2,
            createdAtUtc: '2026-09-02T08:00:00Z'
          },
          {
            sequenceNo: '',
            command: 'CREATE',
            targetVersion: 1,
            createdAtUtc: '2026-09-01T00:00:00Z'
          }
        ]
      })
    )
    getPersonalScheme.mockResolvedValueOnce(wireDetail)
    const wrapper = mount(PersonalSchemeDetailDrawer, {
      props: {
        visible: false,
        schemeId: 42,
        period: { periodType: 'MONTHLY', periodKey: '2026-08' },
        canWrite: true
      },
      global: {
        plugins: [ElementPlus],
        stubs: {
          teleport: true,
          'el-drawer': {
            props: ['modelValue', 'title', 'size', 'destroyOnClose'],
            template: '<div class="drawer-stub"><slot /></div>'
          },
          'el-select': {
            props: ['modelValue'],
            template: '<div class="select-stub"><slot /></div>'
          },
          'el-option': {
            props: ['value', 'label'],
            template: '<li class="el-select-dropdown__item"><slot>{{ label }}</slot></li>'
          },
          PersonalSchemeMemberPanel: { template: '<div class="member-panel-stub" />' }
        }
      }
    })
    await wrapper.setProps({ visible: true })
    await flushPromises()
    expect(wrapper.findAll('.el-timeline-item').length).toBe(2)
    expect(wrapper.text()).toContain('创建')
    expect(wrapper.text()).toContain('更新')
    const editBtn = wrapper.findAll('button').find((b) => b.text().trim() === '编辑')
    expect(editBtn).toBeTruthy()
    await editBtn!.trigger('click')
    expect(wrapper.emitted('edit')).toEqual([[42]])
  })

  it('usePersonalSchemes：schemeId/id 皆为空串时全部入口 fail-closed 不打开抽屉/编辑器/生命周期', async () => {
    configurePermissionAccessor({
      getPermissions: () => ['perf:scheme:read', 'perf:scheme:save'],
      getMenuList: () => []
    })
    discoverPeriods.mockResolvedValue(discoverEnvelope())
    listPersonalSchemes.mockResolvedValue({ items: [], total: 0 })
    const page = usePersonalSchemes({ route: CONFIG_ROUTE })
    await settle()

    const emptyRow = { schemeId: '', id: '', name: '空主键方案', rootVersion: 1 } as SchemeRecord
    page.handleViewDetail(emptyRow)
    expect(page.detailVisible.value).toBe(false)
    expect(page.currentSchemeId.value).toBeNull()

    page.handleEdit(emptyRow)
    expect(page.editorVisible.value).toBe(false)
    expect(page.editorSchemeId.value).toBeNull()

    page.handleCopy(emptyRow)
    expect(page.editorVisible.value).toBe(false)
    expect(page.copyFromId.value).toBeNull()

    page.openLifecycle('enable', emptyRow)
    expect(page.lifecycle.visible.value).toBe(false)

    page.handleEditFromDetail('')
    expect(page.editorVisible.value).toBe(false)
    expect(page.editorSchemeId.value).toBeNull()

    page.handleCopyFromDetail('')
    expect(page.editorVisible.value).toBe(false)
    expect(page.copyFromId.value).toBeNull()
  })

  it('usePersonalSchemeEditor：schemeId/copyFromId 为空串时保持对应编辑/复制态并 fail-closed，绝不退化新建或发起读写请求', async () => {
    const validItems = [
      { minInclusive: 0, maxInclusive: 120, grade: 'A', coefficient: '1', description: '', sort: 1 }
    ]
    const cases: Array<{
      schemeId: string | number | null
      copyFromId: string | number | null
      expectedEdit: boolean
      expectedCopy: boolean
      expectedTitle: string
    }> = [
      {
        schemeId: '',
        copyFromId: null,
        expectedEdit: true,
        expectedCopy: false,
        expectedTitle: '编辑个人考核系数方案'
      },
      {
        schemeId: null,
        copyFromId: '',
        expectedEdit: false,
        expectedCopy: true,
        expectedTitle: '复制个人考核系数方案'
      },
      {
        schemeId: 42,
        copyFromId: '',
        expectedEdit: false,
        expectedCopy: true,
        expectedTitle: '复制个人考核系数方案'
      }
    ]
    for (const c of cases) {
      vi.clearAllMocks()
      const spies = editorSpies()
      const editor = usePersonalSchemeEditor({
        period: () => ({ periodType: 'MONTHLY', periodKey: '2026-08' }),
        schemeId: () => c.schemeId,
        copyFromId: () => c.copyFromId,
        onSaved: () => {},
        onClose: () => {},
        message: spies.message,
        generateIdempotencyKey: spies.generateIdempotencyKey
      })
      editor.initForm()
      await settle()
      expect(editor.isEdit.value).toBe(c.expectedEdit)
      expect(editor.isCopy.value).toBe(c.expectedCopy)
      expect(editor.invalidSource.value).toBe(true)
      expect(editor.modalTitle.value).toBe(c.expectedTitle)
      expect(editor.modalTitle.value).not.toBe('新建个人考核系数方案')
      expect(editor.validationErrors.value).toEqual([{ message: '方案标识无效，请关闭后重试' }])
      expect(getPersonalScheme).not.toHaveBeenCalled()

      editor.form.name = '合法方案名'
      editor.form.items = validItems
      editor.handleSubmit()
      await settle()
      expect(spies.message.error).toHaveBeenCalledWith('方案标识无效，请关闭后重试')
      expect(createPersonalScheme).not.toHaveBeenCalled()
      expect(updatePersonalScheme).not.toHaveBeenCalled()
    }
  })
})
