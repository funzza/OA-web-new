/**
 * T-0038 G3 编辑器提交管道差分单测。
 *
 * 旧文件对照：src/views/performance/v2/departments/Departments.vue 的
 * submitEditor/executeCommand/handleWriteError/retryUnknownCommand/
 * refreshAfterUnknown/beginStaleReview/reviewLatestAfterStale
 * （:830-993）与 staleDraftSummary（:497-508）。
 *
 * 新实现：src/modules/performance-v2-settings/composables/useDepartmentEditor.ts
 * （经 useDepartments 工厂注入 deps 驱动）。
 *
 * 全部 mock/fixture，无网络依赖（D19）；rejection 均按新 http 链路以
 * BusinessError 等价形状 { code, message, raw: Result } 注入，验证
 * preservedResultOf 适配后旧语义分流。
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
  generateIdempotencyKey,
  getDepartmentConfig,
  getMutualRelations,
  getOrganizationDetail,
  getOrganizationTree,
  listDepartmentSchemes,
  saveDepartmentEvaluators,
  saveDepartmentParticipation,
  saveMutualRelations,
  discoverPeriods
} from '@/api/performance-v2-settings'
import {
  useDepartments,
  type RelationMatrixExpose
} from '@/modules/performance-v2-settings/composables/useDepartments'
import type { DepartmentConfigRow } from '@/api/performance-v2-settings'
import type { DirectoryRow } from '@/modules/performance-v2-settings/models/department-config-tree'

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
const DETAILS: Record<
  string,
  { orgId: number; state: number; deleteMark: number; type: number; isVirtual?: number }
> = {
  '1': { orgId: 1, state: 1, deleteMark: 0, type: 0, isVirtual: 0 },
  '2': { orgId: 2, state: 1, deleteMark: 0, type: 1 }
}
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
const SCHEME_ROWS = [{ schemeId: 's1', name: '方案A', version: 2, enabledVersionId: 11 }]

/** 业务失败 Result（新 http 链路 BusinessError 等价形状：原始 Result 挂 raw） */
function failedResult(reasonCode: string, details: unknown[] = []) {
  return {
    code: -1,
    message: '业务失败:' + reasonCode,
    raw: { code: -1, message: '业务失败:' + reasonCode, data: { reasonCode, details } }
  }
}

let keySeq = 0

async function createPage() {
  const relationMatrixRef = ref<RelationMatrixExpose | null>(null)
  const page = useDepartments({ relationMatrixRef })
  await flushPromises()
  return { page, relationMatrixRef }
}

function rowOf(page: ReturnType<typeof useDepartments>, orgId: number): DirectoryRow {
  const row = page.departments.value.find(function (item) {
    return String(item.orgId) === String(orgId)
  })
  expect(row).toBeTruthy()
  return row as DirectoryRow
}

beforeEach(function () {
  vi.clearAllMocks()
  keySeq = 0
  vi.mocked(generateIdempotencyKey).mockImplementation(function () {
    keySeq += 1
    return 'key-' + keySeq
  })
  vi.mocked(discoverPeriods).mockResolvedValue({
    code: 0,
    msg: 'ok',
    data: { items: PERIODS, serverDefault: PERIODS[0] }
  })
  vi.mocked(getDepartmentConfig).mockResolvedValue(CONFIG_ROWS)
  vi.mocked(getOrganizationTree).mockResolvedValue(TREE)
  vi.mocked(getOrganizationDetail).mockImplementation(function (orgId) {
    return Promise.resolve(DETAILS[String(orgId)] ?? null)
  })
  vi.mocked(listDepartmentSchemes).mockResolvedValue({
    items: SCHEME_ROWS,
    total: SCHEME_ROWS.length,
    hasNext: false
  })
  vi.mocked(saveDepartmentParticipation).mockResolvedValue(CONFIG_ROWS[0])
  vi.mocked(saveDepartmentEvaluators).mockResolvedValue(CONFIG_ROWS[0])
  vi.mocked(getMutualRelations).mockResolvedValue({
    version: 0,
    participantOrgIds: [1, 2],
    completeness: { complete: false, missingIncomingOrgIds: [], missingOutgoingOrgIds: [] },
    items: [{ evaluatingOrgId: 1, evaluatedOrgId: 2 }]
  })
  vi.mocked(saveMutualRelations).mockResolvedValue({
    version: 2,
    participantOrgIds: [1, 2],
    completeness: { complete: true, missingIncomingOrgIds: [], missingOutgoingOrgIds: [] },
    items: [{ evaluatingOrgId: 1, evaluatedOrgId: 2 }]
  })
})

describe('T-0038 G3 编辑器提交管道（对照旧 Departments.vue:830-993）', function () {
  it('submitEditor：enabled 草稿方案不在白名单（enabledVersionId）→ 校验拦截不提交（旧 :834-842,321-325）', async function () {
    const { page } = await createPage()
    const row = rowOf(page, 1)
    page.openEditor(row, 'participation')
    page.submitEditor({
      mode: 'participation',
      row: row,
      draft: { enabled: true, schemeId: 999, evaluators: [{ staffId: 9, name: '甲', sortNo: 1 }] }
    })
    expect(page.editorErrors.value).toContain('所选方案当前不可用，请重新选择')
    expect(saveDepartmentParticipation).not.toHaveBeenCalled()
  })

  it('submitEditor：启用保存体=enabledVersionId 11 + expectedVersion=configRoot.version 3 + 同一幂等键（旧 :855-864,353-364）', async function () {
    const { page } = await createPage()
    const row = rowOf(page, 1)
    page.openEditor(row, 'participation')
    page.submitEditor({
      mode: 'participation',
      row: row,
      draft: { enabled: true, schemeId: 11, evaluators: [{ staffId: 9, name: '甲', sortNo: 1 }] }
    })
    expect(saveDepartmentParticipation).toHaveBeenCalledTimes(1)
    const args = vi.mocked(saveDepartmentParticipation).mock.calls[0]
    expect(args[0]).toBe(1)
    expect(args[1]).toEqual({
      period: { periodType: 'MONTHLY', periodKey: '2026-08' },
      enabled: true,
      schemeId: 11,
      evaluators: [9],
      expectedVersion: 3
    })
    expect(args[2]).toBe('key-1')
  })

  it('submitEditor：停用草稿回显行上 schemeId/考评人（旧 :353-356 disabling 分支）', async function () {
    const { page } = await createPage()
    const row = rowOf(page, 1)
    page.openEditor(row, 'participation')
    page.submitEditor({
      mode: 'participation',
      row: row,
      draft: { enabled: false, schemeId: null, evaluators: [] }
    })
    expect(vi.mocked(saveDepartmentParticipation).mock.calls[0][1]).toMatchObject({
      enabled: false,
      schemeId: 11,
      evaluators: [9],
      expectedVersion: 3
    })
  })

  it('executeCommand：成功后权威行替换 configItems 并重合并 departments + 关闭编辑器（旧 :875-887,893-912）', async function () {
    const { page } = await createPage()
    const row = rowOf(page, 1)
    page.openEditor(row, 'participation')
    const updated = {
      orgId: 1,
      configRoot: { id: 'c9', version: 4 },
      enabled: false,
      schemeId: null,
      evaluators: []
    }
    vi.mocked(saveDepartmentParticipation).mockResolvedValueOnce(updated)
    page.submitEditor({
      mode: 'participation',
      row: row,
      draft: { enabled: false, schemeId: null, evaluators: [] }
    })
    await flushPromises()
    expect(page.configItems.value[0].configRoot.version).toBe(4)
    expect(rowOf(page, 1).persisted).toBe(true)
    expect(page.editorVisible.value).toBe(false)
    expect(ElMessage.success).toHaveBeenCalledWith('部门配置已保存')
  })

  it('executeCommand：响应无法确认（权威行缺 orgId 或 orgId 为 ""）→ unknownCommand 悬挂 + 固定文案（旧 :876-882）', async function () {
    const { page } = await createPage()
    const row = rowOf(page, 1)
    page.openEditor(row, 'participation')
    vi.mocked(saveDepartmentParticipation).mockResolvedValueOnce({
      enabled: false
    } as DepartmentConfigRow)
    page.submitEditor({
      mode: 'participation',
      row: row,
      draft: { enabled: true, schemeId: 11, evaluators: [{ staffId: 9, name: '甲', sortNo: 1 }] }
    })
    await flushPromises()
    expect(page.unknownCommand.value).not.toBeNull()
    expect(page.editorErrors.value).toEqual(['保存已返回，但响应无法确认；只能重试原请求或刷新'])
    expect(page.editorVisible.value).toBe(true)

    vi.mocked(saveDepartmentParticipation).mockResolvedValueOnce({
      orgId: '',
      configRoot: { id: 'c1', version: 4 },
      enabled: true,
      schemeId: 11,
      evaluators: []
    })
    page.submitEditor({
      mode: 'participation',
      row: row,
      draft: { enabled: true, schemeId: 11, evaluators: [{ staffId: 9, name: '甲', sortNo: 1 }] }
    })
    await flushPromises()
    expect(page.unknownCommand.value).not.toBeNull()
    expect(page.editorErrors.value).toEqual(['保存已返回，但响应无法确认；只能重试原请求或刷新'])
    expect(page.editorVisible.value).toBe(true)
    expect(rowOf(page, 1).expectedVersion).toBe(3)
  })

  it('写失败分流：传输失败 → unknownCommand 保留 + ["网络中断，保存结果未知"]（旧 :914-917）', async function () {
    const { page } = await createPage()
    const row = rowOf(page, 1)
    page.openEditor(row, 'participation')
    vi.mocked(saveDepartmentParticipation).mockRejectedValueOnce(new Error('network down'))
    page.submitEditor({
      mode: 'participation',
      row: row,
      draft: { enabled: true, schemeId: 11, evaluators: [{ staffId: 9, name: '甲', sortNo: 1 }] }
    })
    await flushPromises()
    expect(page.unknownCommand.value).not.toBeNull()
    expect(page.editorErrors.value).toEqual(['网络中断，保存结果未知'])
  })

  it('写失败分流：PERF_STALE_VERSION → 关编辑器 + reloadConfigOnly + stale 弹窗（旧 :920-922,964-985）', async function () {
    const { page } = await createPage()
    const row = rowOf(page, 1)
    page.openEditor(row, 'participation')
    const attempted = {
      enabled: true,
      schemeId: 11,
      evaluators: [{ staffId: 9, name: '甲', sortNo: 1 }]
    }
    vi.mocked(saveDepartmentParticipation).mockRejectedValueOnce(failedResult('PERF_STALE_VERSION'))
    page.submitEditor({ mode: 'participation', row: row, draft: attempted })
    await flushPromises()
    expect(page.editorVisible.value).toBe(false)
    expect(getDepartmentConfig).toHaveBeenCalledTimes(2)
    expect(page.staleReview.value.visible).toBe(true)
    expect(page.staleReview.value.orgName).toBe('总部')
    expect(page.staleReview.value.previousVersion).toBe(3)
    expect(page.staleReview.value.currentVersion).toBe(3)
    expect(page.staleReview.value.draft).toStrictEqual(attempted)
  })

  it('写失败分流：PERF_PERIOD_FROZEN → writeBlockedCode/Message + closeEditor + warning（旧 :924-929）', async function () {
    const { page } = await createPage()
    const row = rowOf(page, 1)
    page.openEditor(row, 'participation')
    vi.mocked(saveDepartmentParticipation).mockRejectedValueOnce(failedResult('PERF_PERIOD_FROZEN'))
    page.submitEditor({
      mode: 'participation',
      row: row,
      draft: { enabled: true, schemeId: 11, evaluators: [{ staffId: 9, name: '甲', sortNo: 1 }] }
    })
    await flushPromises()
    expect(page.writeBlockedCode.value).toBe('PERF_PERIOD_FROZEN')
    expect(page.writeBlockedMessage.value).toBe('业务失败:PERF_PERIOD_FROZEN')
    expect(page.editorVisible.value).toBe(false)
    expect(ElMessage.warning).toHaveBeenCalledWith('业务失败:PERF_PERIOD_FROZEN')
  })

  it('写失败分流：PERF_FORBIDDEN → writeBlockedCode 缺省 PERF_FORBIDDEN + error 文案（旧 :931-936）', async function () {
    const { page } = await createPage()
    const row = rowOf(page, 1)
    page.openEditor(row, 'participation')
    const rejection = {
      code: -1,
      message: '无权限',
      raw: { code: -1, message: '无权限', data: { reasonCode: 'PERF_FORBIDDEN' } }
    }
    vi.mocked(saveDepartmentParticipation).mockRejectedValueOnce(rejection)
    page.submitEditor({
      mode: 'participation',
      row: row,
      draft: { enabled: true, schemeId: 11, evaluators: [{ staffId: 9, name: '甲', sortNo: 1 }] }
    })
    await flushPromises()
    expect(page.writeBlockedCode.value).toBe('PERF_FORBIDDEN')
    expect(ElMessage.error).toHaveBeenCalledWith('当前账号没有此部门配置的保存权限')
  })

  it('写失败分流：PERF_SCHEME_REQUIRED + details evaluators[0] → 字段错误映射（旧 :938,384-412）', async function () {
    const { page } = await createPage()
    const row = rowOf(page, 1)
    page.openEditor(row, 'participation')
    vi.mocked(saveDepartmentParticipation).mockRejectedValueOnce(
      failedResult('PERF_SCHEME_REQUIRED', [{ field: 'evaluators[0]' }])
    )
    page.submitEditor({
      mode: 'participation',
      row: row,
      draft: { enabled: true, schemeId: 11, evaluators: [{ staffId: 9, name: '甲', sortNo: 1 }] }
    })
    await flushPromises()
    expect(page.editorFieldErrors.value).toEqual({
      organization: false,
      scheme: true,
      evaluators: false,
      evaluatorIds: [9]
    })
    expect(page.editorErrors.value).toEqual(['业务失败:PERF_SCHEME_REQUIRED'])
    expect(page.editorVisible.value).toBe(true)
  })

  it('retryUnknownCommand：同命令同幂等键原样重放（旧 :941-944）', async function () {
    const { page } = await createPage()
    const row = rowOf(page, 1)
    page.openEditor(row, 'participation')
    vi.mocked(saveDepartmentParticipation)
      .mockRejectedValueOnce(new Error('network down'))
      .mockResolvedValueOnce({
        orgId: 1,
        configRoot: { id: 'c1', version: 3 },
        enabled: true,
        schemeId: 11,
        evaluators: []
      })
    page.submitEditor({
      mode: 'participation',
      row: row,
      draft: { enabled: true, schemeId: 11, evaluators: [{ staffId: 9, name: '甲', sortNo: 1 }] }
    })
    await flushPromises()
    page.retryUnknownCommand()
    await flushPromises()
    expect(saveDepartmentParticipation).toHaveBeenCalledTimes(2)
    expect(vi.mocked(saveDepartmentParticipation).mock.calls[0][2]).toBe(
      vi.mocked(saveDepartmentParticipation).mock.calls[1][2]
    )
    expect(page.unknownCommand.value).toBeNull()
  })

  it('refreshAfterUnknown：权威刷新成功丢弃悬挂命令；失败保留并提示（旧 :945-963）', async function () {
    const { page } = await createPage()
    const row = rowOf(page, 1)
    page.openEditor(row, 'participation')
    vi.mocked(saveDepartmentParticipation).mockRejectedValueOnce(new Error('network down'))
    page.submitEditor({
      mode: 'participation',
      row: row,
      draft: { enabled: true, schemeId: 11, evaluators: [{ staffId: 9, name: '甲', sortNo: 1 }] }
    })
    await flushPromises()
    const refreshed = await page.refreshAfterUnknown()
    expect(refreshed).toBe(true)
    expect(page.unknownCommand.value).toBeNull()
    expect(page.editorVisible.value).toBe(false)
  })

  it('reviewLatestAfterStale：latestRow + 原草稿回填 openEditor（旧 :986-993）', async function () {
    const { page } = await createPage()
    const row = rowOf(page, 1)
    page.openEditor(row, 'participation')
    const attempted = { enabled: false, schemeId: null, evaluators: [] }
    vi.mocked(saveDepartmentParticipation).mockRejectedValueOnce(failedResult('PERF_STALE_VERSION'))
    page.submitEditor({ mode: 'participation', row: row, draft: attempted })
    await flushPromises()
    page.reviewLatestAfterStale()
    expect(page.staleReview.value.visible).toBe(false)
    expect(page.editorVisible.value).toBe(true)
    expect(page.editorMode.value).toBe('participation')
    expect(page.editorSeedDraft.value).toStrictEqual(attempted)
  })

  it('staleDraftSummary：参与模式"参与；方案 方案A；考评人 1 人"（旧 :497-508）', async function () {
    const { page } = await createPage()
    const row = rowOf(page, 1)
    page.openEditor(row, 'participation')
    const attempted = {
      enabled: true,
      schemeId: 11,
      evaluators: [{ staffId: 9, name: '甲', sortNo: 1 }]
    }
    vi.mocked(saveDepartmentParticipation).mockRejectedValueOnce(failedResult('PERF_STALE_VERSION'))
    page.submitEditor({ mode: 'participation', row: row, draft: attempted })
    await flushPromises()
    expect(page.staleDraftSummary.value).toBe('参与；方案 方案A；考评人 1 人')
  })
})
