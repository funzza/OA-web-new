/**
 * T-0038 G3 部门考核设置页面主数据流差分单测。
 *
 * 旧文件对照：src/views/performance/v2/departments/Departments.vue 的
 * loadPageData/loadAvailableSchemes（:569-662）、display/filter/summary
 * 派生（:465-496）、formatPeriodLabel/schemeName/evaluatorSummary
 * （:519-525,785-801）、互评加载与保存（:663-773）、周期切换守卫
 * （:537-568）；伴生 mutualRelationModel.js 的 body/命令构造（:255-284）。
 *
 * 新实现：src/modules/performance-v2-settings/composables/useDepartments.ts。
 * 全部 mock/fixture，无网络依赖（D19）。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { ref } from 'vue'

vi.mock('@/api/performance-v2-settings', () => ({
  discoverPeriods: vi.fn(),
  getDepartmentConfig: vi.fn(),
  getMutualRelations: vi.fn(),
  getOrganizationDetail: vi.fn(),
  getOrganizationTree: vi.fn(),
  listDepartmentSchemes: vi.fn(),
  saveMutualRelations: vi.fn(),
  saveDepartmentParticipation: vi.fn(),
  saveDepartmentEvaluators: vi.fn(),
  generateIdempotencyKey: vi.fn()
}))
vi.mock('vue-router', () => ({
  useRoute: () => ({ path: '/performance/settings/departments', query: {} })
}))
vi.mock('@/core/permission', () => ({
  usePermission: () => ({ hasPermission: () => true })
}))
vi.mock('element-plus', () => ({
  ElMessage: { success: vi.fn(), warning: vi.fn(), error: vi.fn() }
}))

import { ElMessage } from 'element-plus'
import {
  discoverPeriods,
  generateIdempotencyKey,
  getDepartmentConfig,
  getMutualRelations,
  getOrganizationDetail,
  getOrganizationTree,
  listDepartmentSchemes,
  saveMutualRelations
} from '@/api/performance-v2-settings'
import {
  formatPeriodLabel,
  useDepartments,
  type RelationMatrixExpose
} from '@/modules/performance-v2-settings/composables/useDepartments'

const PERIODS = [
  { periodType: 'MONTHLY', periodKey: '2026-08', configWritable: true },
  { periodType: 'QUARTERLY', periodKey: '2026-Q3', configWritable: true }
]
const TREE = [
  {
    orgId: 1,
    orgCode: 'HQ',
    fullName: '总部',
    shortName: '总部',
    upOrgId: null,
    state: 1,
    subOrgs: [
      {
        orgId: 2,
        orgCode: 'TMP',
        fullName: '临时部',
        shortName: '临时部',
        upOrgId: 1,
        state: 1,
        subOrgs: []
      }
    ]
  }
]
const CONFIG_ROWS = [
  {
    orgId: 1,
    configRoot: { id: 'c1', version: 3 },
    enabled: true,
    schemeId: 11,
    evaluators: [{ staffId: 9, name: '甲', sortNo: 1 }],
    hierarchyComplete: true,
    relationComplete: true
  }
]
const SCHEME_ROWS = [
  { schemeId: 's1', name: '方案A', version: 2, enabledVersionId: 11 },
  { schemeId: 's2', name: '方案B', version: 1, enabledVersionId: null }
]

async function createPage() {
  const relationMatrixRef = ref<RelationMatrixExpose | null>(null)
  const showStaleDialog = vi.fn()
  relationMatrixRef.value = { showStaleDialog }
  const page = useDepartments({ relationMatrixRef })
  await flushPromises()
  return { page, showStaleDialog }
}

beforeEach(function () {
  vi.clearAllMocks()
  vi.mocked(generateIdempotencyKey).mockReturnValue('key-fixed')
  vi.mocked(discoverPeriods).mockResolvedValue({
    items: PERIODS,
    serverDefault: PERIODS[0]
  } as unknown as Awaited<ReturnType<typeof discoverPeriods>>)
  vi.mocked(getDepartmentConfig).mockResolvedValue(CONFIG_ROWS)
  vi.mocked(getOrganizationTree).mockResolvedValue(TREE)
  vi.mocked(getOrganizationDetail).mockImplementation(function (orgId) {
    const details: Record<string, unknown> = {
      '1': { orgId: 1, state: 1, deleteMark: 0, type: 0, isVirtual: 0 },
      '2': { orgId: 2, state: 1, deleteMark: 0, type: 1, isVirtual: 0 }
    }
    return Promise.resolve((details[String(orgId)] as never) ?? null)
  })
  vi.mocked(listDepartmentSchemes).mockResolvedValue({
    items: SCHEME_ROWS,
    hasNext: false
  } as unknown as Awaited<ReturnType<typeof listDepartmentSchemes>>)
  vi.mocked(getMutualRelations).mockResolvedValue({
    version: 0,
    participantOrgIds: [1, 2],
    completeness: { complete: false, missingIncomingOrgIds: [2], missingOutgoingOrgIds: [] },
    items: [{ evaluatingOrgId: 1, evaluatedOrgId: 2 }]
  })
  vi.mocked(saveMutualRelations).mockResolvedValue({
    version: 2,
    participantOrgIds: [1, 2],
    completeness: { complete: true, missingIncomingOrgIds: [], missingOutgoingOrgIds: [] },
    items: [{ evaluatingOrgId: 1, evaluatedOrgId: 2 }]
  })
})

describe('T-0038 G3 页面数据流（对照旧 Departments.vue:569-662,465-509）', function () {
  it('loadPageData 三路并发：目录合并 + 详情资格投影 + 方案名册（旧 :594-662,125-166）', async function () {
    const { page } = await createPage()
    expect(page.departments.value).toHaveLength(2)
    const hq = page.departments.value.find(function (row) {
      return String(row.orgId) === '1'
    })
    expect(hq).toMatchObject({
      persisted: true,
      enabled: true,
      expectedVersion: 3,
      directoryKnown: true,
      selectable: true
    })
    expect(hq && hq.configRoot).toEqual({ id: 'c1', version: 3 })
    expect(page.schemes.value).toHaveLength(2)
    expect(getDepartmentConfig).toHaveBeenCalledWith({
      periodType: 'MONTHLY',
      periodKey: '2026-08'
    })
    expect(listDepartmentSchemes).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'ENABLED', page: 1, pageSize: 100 })
    )
  })

  it('周期发现双形态：api 完整信封直注入不再二次包装（T-0043 横切修复回归）', async function () {
    // 真实契约：src/api/performance-v2-settings/scheme.ts:54-72 的
    // discoverPeriods 解析出**完整 Result 信封**（httpClient.request →
    // response.data）。T-0043 前 useDepartments 对其再 asEnvelope 包一层
    // （双信封），parsePeriodDiscovery 取不到 items，页面周期发现运行期必
    // 抛「周期发现响应无效」；现共享层解析器双形态兼容，直注入即可解析。
    vi.mocked(discoverPeriods).mockResolvedValueOnce({
      code: 0,
      message: 'success',
      data: { items: PERIODS, serverDefault: PERIODS[0] }
    } as unknown as Awaited<ReturnType<typeof discoverPeriods>>)
    const { page } = await createPage()
    expect(page.periodDiscovery.error).toBeNull()
    expect(page.periodDiscovery.discovered).toBe(true)
    expect(page.periodDiscovery.items).toHaveLength(2)
    expect(page.selectedPeriodValue.value).toBe('MONTHLY|2026-08')
    // 三路装载照常完成（周期有效才会发请求）
    expect(getDepartmentConfig).toHaveBeenCalled()
  })

  it('树失败 fail-closed：treeError 通用文案 + departments 清空（旧 :610-636）', async function () {
    vi.mocked(getOrganizationTree).mockRejectedValueOnce(new Error('boom'))
    const { page } = await createPage()
    expect(page.treeError.value).toBe('组织架构加载失败，请重试')
    expect(page.departments.value).toEqual([])
    expect(page.pageLoading.value).toBe(false)
  })

  it('方案失败降级：schemeLoadError + schemes=[]，目录仍可查看（旧 :603-608,116-123）', async function () {
    vi.mocked(listDepartmentSchemes).mockRejectedValueOnce(new Error('boom'))
    const { page } = await createPage()
    expect(page.schemeLoadError.value).toBe('部门方案加载失败')
    expect(page.schemes.value).toEqual([])
    expect(page.departments.value).toHaveLength(2)
  })

  it('方案契约破坏（enabledVersionId 非法）→ 整页失败降级，绝不静默过滤（旧 :584-586）', async function () {
    vi.mocked(listDepartmentSchemes).mockResolvedValueOnce({
      items: [{ schemeId: 's1', name: 'X' }],
      hasNext: false
    } as unknown as Awaited<ReturnType<typeof listDepartmentSchemes>>)
    const { page } = await createPage()
    expect(page.schemeLoadError.value).toBe('部门方案加载失败')
    expect(page.schemes.value).toEqual([])
  })

  it('读权限拒绝 → readPermissionDenied 面板（旧 :657-661）', async function () {
    vi.mocked(getDepartmentConfig).mockRejectedValueOnce({
      code: -1,
      message: '拒绝',
      raw: { code: -1, message: '拒绝', data: { reasonCode: 'PERF_DATA_SCOPE_DENIED' } }
    })
    const { page } = await createPage()
    expect(page.readPermissionDenied.value).toBe(true)
    expect(page.loadError.value).toBeNull()
  })

  it('display/filter/summary：草稿 override 冲突标记 + keyword/state 过滤（旧 :465-493）', async function () {
    const { page } = await createPage()
    expect(page.summary.value).toEqual({ total: 2, enabled: 1, unconfigured: 1, conflicts: 0 })
    page.filters.value.keyword = '总部'
    expect(page.filteredDepartments.value).toHaveLength(1)
    page.filters.value.keyword = ''
    page.filters.value.state = 'unconfigured'
    expect(
      page.filteredDepartments.value.map(function (row) {
        return String(row.orgId)
      })
    ).toEqual(['2'])
    page.filters.value.state = ''
    expect(page.unknownDirectoryCount.value).toBe(0)
  })

  it('方案展示名按 enabledVersionId 匹配 + 兜底文案（旧 :785-790,302-309）', async function () {
    const { page } = await createPage()
    expect(page.schemeName(11)).toBe('方案A')
    expect(page.schemeName(999)).toBe('方案 999')
  })

  it('考评人摘要：≤2 全列，>2 "等 N 人"（旧 :791-795）', async function () {
    const { page } = await createPage()
    expect(
      page.evaluatorSummary([{ staffId: 1, name: '甲', orgName: '', stationName: '', sortNo: 1 }])
    ).toBe('甲')
    const three = [
      { staffId: 1, name: '甲', orgName: '', stationName: '', sortNo: 1 },
      { staffId: 2, name: '乙', orgName: '', stationName: '', sortNo: 2 },
      { staffId: 3, name: '丙', orgName: '', stationName: '', sortNo: 3 }
    ]
    expect(page.evaluatorSummary(three)).toBe('甲、乙 等 3 人')
  })

  it('formatPeriodLabel：label 优先 + 月/季后缀（旧 :519-525）', function () {
    expect(formatPeriodLabel({ periodType: 'MONTHLY', periodKey: '2026-08' })).toBe(
      '2026-08（月度）'
    )
    expect(formatPeriodLabel({ periodType: 'QUARTERLY', periodKey: '2026-Q3' })).toBe(
      '2026-Q3（季度）'
    )
    expect(
      formatPeriodLabel({ label: '自定义', periodType: 'MONTHLY', periodKey: '2026-08' })
    ).toBe('自定义')
    expect(formatPeriodLabel(null)).toBe('')
  })
})

describe('T-0038 G3 互评关系数据流（对照旧 Departments.vue:663-773）', function () {
  it('加载：参与者按名册富化 + 回退"部门 id"+ 首建态（旧 :663-697,54-60）', async function () {
    const { page } = await createPage()
    vi.mocked(getMutualRelations).mockResolvedValueOnce({
      version: 0,
      participantOrgIds: [1, 2, 99],
      completeness: { complete: false, missingIncomingOrgIds: [2], missingOutgoingOrgIds: [] },
      items: [{ evaluatingOrgId: 1, evaluatedOrgId: 2 }]
    })
    await page.loadMutualRelations()
    expect(page.relationParticipants.value).toEqual([
      { orgId: 1, orgName: '总部' },
      { orgId: 2, orgName: '临时部' },
      { orgId: 99, orgName: '部门 99' }
    ])
    expect(page.relationVersion.value).toBe(0)
    expect(page.relationIsFirstCreate.value).toBe(true)
    expect(page.relationLoaded.value).toBe(true)
  })

  it('保存：buildMutualRelationBody 全量有序对（evaluating/evaluated）+ expectedVersion + 幂等键（旧 :698-707）', async function () {
    const { page } = await createPage()
    await page.loadMutualRelations()
    page.handleRelationSave({
      participants: page.relationParticipants.value,
      matrix: [
        [false, true],
        [false, false]
      ]
    })
    await flushPromises()
    expect(saveMutualRelations).toHaveBeenCalledTimes(1)
    const args = vi.mocked(saveMutualRelations).mock.calls[0]
    expect(args[0]).toEqual({
      period: { periodType: 'MONTHLY', periodKey: '2026-08' },
      relations: [{ evaluatingOrgId: 1, evaluatedOrgId: 2 }],
      expectedVersion: 0
    })
    expect(args[1]).toBe('key-fixed')
  })

  it('保存成功版本回填：有 relationRoot 用之（旧 :716-718 正分支）', async function () {
    const { page } = await createPage()
    await page.loadMutualRelations()
    page.handleRelationSave({ participants: [], matrix: [] })
    await flushPromises()
    expect(page.relationVersion.value).toBe(2)
    expect(page.relationIsFirstCreate.value).toBe(false)
    expect(ElMessage.success).toHaveBeenCalledWith('互评关系已保存')
  })

  it('保存成功版本回填：无 relationRoot 用当前版本 + 1（旧 :716-718 反分支）', async function () {
    vi.mocked(saveMutualRelations).mockResolvedValueOnce({
      version: 0,
      participantOrgIds: [1, 2],
      completeness: { complete: false, missingIncomingOrgIds: [], missingOutgoingOrgIds: [] },
      items: []
    })
    const { page } = await createPage()
    await page.loadMutualRelations()
    page.handleRelationSave({ participants: [], matrix: [] })
    await flushPromises()
    expect(page.relationVersion.value).toBe(1)
  })

  it('保存 stale：先重载权威再经矩阵 ref showStaleDialog(提交时版本, 当前版本)（旧 :735-741）', async function () {
    const { page, showStaleDialog } = await createPage()
    await page.loadMutualRelations()
    vi.mocked(saveMutualRelations).mockRejectedValueOnce({
      code: -1,
      message: '版本变化',
      raw: { code: -1, message: '版本变化', data: { reasonCode: 'PERF_STALE_VERSION' } }
    })
    page.handleRelationSave({ participants: [], matrix: [] })
    await flushPromises()
    expect(getMutualRelations).toHaveBeenCalledTimes(2)
    expect(showStaleDialog).toHaveBeenCalledWith(0, 0)
  })

  it('保存 unknown：命令悬挂可同键重放；权威刷新后清除（旧 :730-733,757-773）', async function () {
    const { page } = await createPage()
    await page.loadMutualRelations()
    vi.mocked(saveMutualRelations)
      .mockRejectedValueOnce(new Error('network down'))
      .mockResolvedValueOnce({
        version: 3,
        participantOrgIds: [1, 2],
        completeness: { complete: true, missingIncomingOrgIds: [], missingOutgoingOrgIds: [] },
        items: []
      })
    page.handleRelationSave({ participants: [], matrix: [] })
    await flushPromises()
    expect(page.relationUnknownCommand.value).not.toBeNull()
    page.retryRelationUnknown()
    await flushPromises()
    expect(saveMutualRelations).toHaveBeenCalledTimes(2)
    expect(vi.mocked(saveMutualRelations).mock.calls[0][1]).toBe(
      vi.mocked(saveMutualRelations).mock.calls[1][1]
    )
    expect(page.relationUnknownCommand.value).toBeNull()
    expect(page.relationVersion.value).toBe(3)
  })

  it('保存 frozen/permission：writeBlocked 分流 + 各自提示文案（旧 :743-754）', async function () {
    const { page } = await createPage()
    await page.loadMutualRelations()
    vi.mocked(saveMutualRelations).mockRejectedValueOnce({
      code: -1,
      message: '已冻结',
      raw: { code: -1, message: '已冻结', data: { reasonCode: 'PERF_PERIOD_FROZEN' } }
    })
    page.handleRelationSave({ participants: [], matrix: [] })
    await flushPromises()
    expect(page.writeBlockedCode.value).toBe('PERF_PERIOD_FROZEN')
    expect(ElMessage.warning).toHaveBeenCalledWith('已冻结')
    vi.mocked(saveMutualRelations).mockRejectedValueOnce({
      code: -1,
      message: '无权限',
      raw: { code: -1, message: '无权限', data: { reasonCode: 'PERF_FORBIDDEN' } }
    })
    page.handleRelationSave({ participants: [], matrix: [] })
    await flushPromises()
    expect(page.writeBlockedCode.value).toBe('PERF_FORBIDDEN')
    expect(ElMessage.error).toHaveBeenCalledWith('当前账号没有互评关系的保存权限')
  })

  it('周期切换守卫：unknownCommand 悬挂时 beforePeriodChange 拒绝且周期不变（旧 :537-543）', async function () {
    const { page } = await createPage()
    await page.loadMutualRelations()
    vi.mocked(saveMutualRelations).mockRejectedValueOnce(new Error('network down'))
    page.handleRelationSave({ participants: [], matrix: [] })
    await flushPromises()
    page.handlePeriodChange('QUARTERLY|2026-Q3')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith('保存结果仍未知，请先重试原请求或完成权威刷新')
    expect(page.selectedPeriod.periodType).toBe('MONTHLY')
    expect(page.selectedPeriod.periodKey).toBe('2026-08')
  })

  it('周期切换成功：整体重置（筛选/写封锁/互评态）并按新周期重载（旧 :544-568）', async function () {
    const { page } = await createPage()
    page.filters.value.keyword = '总部'
    page.writeBlockedCode.value = 'PERF_PERIOD_FROZEN'
    await page.loadMutualRelations()
    expect(page.relationLoaded.value).toBe(true)
    page.handlePeriodChange('QUARTERLY|2026-Q3')
    await flushPromises()
    expect(page.selectedPeriod.periodType).toBe('QUARTERLY')
    expect(page.filters.value).toEqual({ keyword: '', state: '' })
    expect(page.writeBlockedCode.value).toBeNull()
    expect(page.relationLoaded.value).toBe(false)
    expect(page.relationParticipants.value).toEqual([])
    expect(getDepartmentConfig).toHaveBeenLastCalledWith({
      periodType: 'QUARTERLY',
      periodKey: '2026-Q3'
    })
  })
})
