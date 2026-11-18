/**
 * useRecoveryFlow 单元测试（T-0038 G7）
 *
 * 对照旧 `src/views/performance/v2/publicationGroups/PublicationGroups.vue`
 * （基准 commit 76d3468）恢复段 :1775-2415：HISTORY 专用发现 + seq 防串扰
 * （:1801-1826）、种子草案 50/页全量翻页（:1899-1934）、预览无幂等键并绑定
 * 请求快照（:2248-2291）、草案变更即失配（:1120-1134）、执行带幂等键 +
 * previewAuthority.ref（:2306-2345）、unknown 同键重放（:2346-2373）与
 * 关闭守卫/复位（:2374-2411）。rejection 以新 http 层 BusinessError 形状
 * 注入。不依赖真实后端（D19）。
 */
import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import type { ApiResult } from '@/types/api'
import type {
  DiscoverPeriodsQuery,
  MemberCandidatesData,
  MemberCandidatesQuery,
  PeriodDiscoveryData,
  PublicationGroupItem,
  PublicationGroupPageData,
  PublicationGroupQuery,
  PublisherCandidatesData,
  PublisherCandidatesQuery,
  RecoveryExecuteBody,
  RecoveryExecuteData,
  RecoveryGroupRow,
  RecoveryPreviewBody,
  RecoveryPreviewData
} from '@/api/performance-v2-settings'
import { parseRecoveryPreviewData } from '@/modules/performance-v2-settings/models/publication-group-recovery'
import {
  recoveryGroupFromListRow,
  toggleDraftIdentity,
  type RecoveryDraftRow
} from '@/modules/performance-v2-settings/models/recovery-draft'
import RecoveryPreviewPanel from '@/modules/performance-v2-settings/components/publication-groups/RecoveryPreviewPanel.vue'
import {
  RECOVERY_DISCOVERY_ENTRY_CLASS,
  RECOVERY_SEED_PAGE_SIZE,
  useRecoveryFlow
} from '@/modules/performance-v2-settings/composables/useRecoveryFlow'

const PERIOD = { periodType: 'MONTHLY', periodKey: '2026-07' }

function businessError(reasonCode: string, message = '后端拒绝') {
  const raw = { code: -1, message, data: { reasonCode } }
  return { code: -1, message, raw, name: 'BusinessError' }
}

/** 权威列表行（种子草案来源） */
function listRow(name: string, publisherIds: number[], staffIds: number[]): PublicationGroupItem {
  return {
    groupId: name === '甲组' ? 1 : 2,
    groupCode: name === '甲组' ? 'GRP-1' : 'GRP-2',
    name,
    version: 1,
    enabled: true,
    memberCount: staffIds.length,
    configuredBy: { userId: 100, name: '管理员' },
    publishers: publisherIds.map((id) => ({
      staffId: id,
      name: '发布人' + id,
      publicationPermissionValid: true
    })),
    members: staffIds.map((id) => ({ staffId: id, name: '员工' + id }))
  }
}

function previewData(executable = true): RecoveryPreviewData {
  return {
    executable,
    targetCycle: { cycleId: 5, ...PERIOD, state: 'DRAFT' },
    currentGroups: [
      {
        groupVersionId: 10,
        groupCode: 'GRP-1',
        groupName: '甲组',
        status: 'ENABLED',
        effectivePeriodType: 'MONTHLY',
        effectivePeriodKey: '2026-07',
        referencedAs: 'config'
      }
    ],
    proposedGroups: [{ groupName: '甲组', publisherIds: [9], staffIds: [1, 2] }],
    affectedEmployeeCount: 2,
    affectedConfigCount: 3,
    affectedResultCount: 4,
    affectedMemberCount: 2,
    blockers: [],
    previewAuthority: {
      ref: 'PA-REF-1',
      action: 'PUBLICATION_GROUP_RECOVERY',
      enterpriseId: 1000,
      actorUserId: 100,
      period: PERIOD,
      requestHash: 'req-hash-1',
      affectedSetHash: 'set-hash-1',
      expiresAt: '2026-07-02T00:00:00Z'
    }
  }
}

function executeData(): RecoveryExecuteData {
  return {
    committed: true,
    targetCycle: { cycleId: 5, ...PERIOD },
    recoveredGroups: [
      {
        groupVersionId: 21,
        groupCode: 'GRP-1',
        groupName: '甲组',
        status: 'ENABLED',
        effectivePeriodType: 'MONTHLY',
        effectivePeriodKey: '2026-07'
      }
    ],
    createdGroupCount: 2,
    affectedConfigCount: 3,
    affectedResultCount: 4,
    affectedMemberCount: 5,
    auditId: 9001
  }
}

type DiscoverFn = (params?: DiscoverPeriodsQuery) => Promise<ApiResult<PeriodDiscoveryData>>
type ListGroupsFn = (params: PublicationGroupQuery) => Promise<PublicationGroupPageData>
type ListMembersFn = (params: MemberCandidatesQuery) => Promise<MemberCandidatesData>
type ListPublishersFn = (params?: PublisherCandidatesQuery) => Promise<PublisherCandidatesData>
type PreviewRecoveryFn = (body: RecoveryPreviewBody) => Promise<RecoveryPreviewData>
type ExecuteRecoveryFn = (body: RecoveryExecuteBody, key?: string) => Promise<RecoveryExecuteData>

function setup() {
  let keySeq = 0
  const api = {
    discoverPeriods: vi.fn<DiscoverFn>(async () => ({
      code: 0,
      data: {
        items: [
          PERIOD,
          { periodType: 'MONTHLY', periodKey: '' }, // 非法项被过滤（旧 :1813-1815）
          { periodType: 'QUARTERLY', periodKey: '2026-Q2' }
        ],
        serverDefault: null
      }
    })),
    listPublicationGroups: vi.fn<ListGroupsFn>(async () => ({
      items: [listRow('甲组', [9], [1, 2])],
      total: 1,
      hasNext: false,
      checks: {}
    })),
    listMemberCandidates: vi.fn<ListMembersFn>(async () => ({
      items: [
        { staffId: 1, name: '员工1', groups: [{ groupId: 1, name: '甲组' }] },
        { staffId: 3, name: '员工3', groups: [] }
      ],
      page: 1,
      pageSize: 20,
      total: 2,
      hasNext: false
    })),
    listPublisherCandidates: vi.fn<ListPublishersFn>(async () => ({
      items: [{ staffId: 9, name: '发布人9' }],
      page: 1,
      pageSize: 20,
      total: 1,
      hasNext: false
    })),
    previewPublicationGroupRecovery: vi.fn<PreviewRecoveryFn>(async () => previewData(true)),
    executePublicationGroupRecovery: vi.fn<ExecuteRecoveryFn>(async () => executeData())
  }
  const onLoadList = vi.fn()
  const flow = useRecoveryFlow({
    api,
    onLoadList,
    generateIdempotencyKey: () => 'RKEY-' + ++keySeq,
    message: { success: vi.fn(), warning: vi.fn(), error: vi.fn() },
    confirm: () => Promise.resolve()
  })
  return { flow, api, onLoadList }
}

/** 打开弹窗并选定目标期（等待三路并行加载完成） */
async function openWithPeriod(deps: ReturnType<typeof setup>) {
  deps.flow.openDialog()
  await Promise.resolve()
  await Promise.resolve()
  deps.flow.periodValue = 'MONTHLY|2026-07'
  await deps.flow.handleRecoveryPeriodChange()
  await new Promise((resolve) => setTimeout(resolve, 0))
}

async function openSetup() {
  const ctx = setup()
  await openWithPeriod(ctx)
  return ctx
}

describe('T-0038 G7 useRecoveryFlow（对照旧 PublicationGroups.vue 恢复段 :1775-2415）', () => {
  it('openDialog：专用 HISTORY 发现并过滤非法项（旧 :858/:1801-1826）', async () => {
    const { flow, api } = setup()
    flow.openDialog()
    await Promise.resolve()
    await Promise.resolve()
    expect(api.discoverPeriods).toHaveBeenCalledWith({ entryClass: RECOVERY_DISCOVERY_ENTRY_CLASS })
    expect(flow.periods.map((p) => p.periodType + '|' + p.periodKey)).toEqual([
      'MONTHLY|2026-07',
      'QUARTERLY|2026-Q2'
    ])
  })

  it('迟到发现响应被 seq 丢弃（旧 :1811）', async () => {
    const { flow, api } = setup()
    let resolveLate: (v: ApiResult<PeriodDiscoveryData>) => void
    api.discoverPeriods.mockImplementationOnce(
      () => new Promise<ApiResult<PeriodDiscoveryData>>((resolve) => (resolveLate = resolve))
    )
    flow.openDialog()
    const seqAfterOpen = flow.seq
    // 新一轮 retry 推进 seq 后，上一轮响应才落地
    flow.retryRecoveryPeriods()
    await Promise.resolve()
    resolveLate!({ code: 0, data: { items: [], serverDefault: null } })
    await Promise.resolve()
    expect(flow.seq).toBe(seqAfterOpen + 1)
    expect(flow.periods).toHaveLength(2) // 只有新轮次结果落地
    expect(flow.periodLoading).toBe(false)
  })

  it('换期：种子草案 50/页全量翻页并保留发布人失效事实（旧 :1882-1934）', async () => {
    const { flow, api } = setup()
    const bigRows = Array.from({ length: 75 }, (_, i) => listRow('组' + (i + 1), [9], [i + 1]))
    api.listPublicationGroups.mockReset()
    api.listPublicationGroups.mockImplementation((params) => {
      const page = params.page ?? 1
      const slice = bigRows.slice(
        (page - 1) * RECOVERY_SEED_PAGE_SIZE,
        page * RECOVERY_SEED_PAGE_SIZE
      )
      return Promise.resolve({
        items: slice,
        total: bigRows.length,
        hasNext: page * RECOVERY_SEED_PAGE_SIZE < bigRows.length,
        checks: {}
      })
    })
    await openWithPeriod({ flow, api, onLoadList: vi.fn() })
    expect(api.listPublicationGroups).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1, pageSize: 50 })
    )
    expect(api.listPublicationGroups).toHaveBeenCalledWith(
      expect.objectContaining({ page: 2, pageSize: 50 })
    )
    expect(flow.draft).toHaveLength(75)
    expect(flow.activeGroupIdx).toBe(0)
    // 种子行携带展示事实行
    expect(flow.activeGroup?.publisherIds).toEqual([9])
    expect(flow.activeGroup?.memberRows['1']).toBeTruthy()
    // 并行加载目标期候选（成员带周期双键、发布人无周期键）
    expect(api.listMemberCandidates).toHaveBeenCalledWith(
      expect.objectContaining({ ...PERIOD, page: 1, pageSize: 20 })
    )
  })

  it('toggle 成员改 ids + 触发草案变更（使已签发预览失效）（旧 :1855-1859/:2199-2214）', async () => {
    const { flow } = await openSetup()
    await flow.requestRecoveryPreview()
    expect(flow.recoveryCanExecute).toBe(true)
    flow.toggleRecoveryMember({ staffId: 3, name: '员工3' })
    expect(flow.activeGroup?.staffIds).toEqual([1, 2, 3])
    expect(flow.recoveryCanExecute).toBe(false) // 草案变更即失配
    flow.toggleRecoveryMember({ staffId: 3, name: '员工3' }) // 再切回
    // 旧语义：草案任何变更即弃预览，切回原样也不会自动恢复执行资格，须重新预览
    expect(flow.preview).toBeNull()
    expect(flow.recoveryCanExecute).toBe(false)
  })

  it('requestRecoveryPreview：草案校验失败不请求（旧 :2254-2260）', async () => {
    const { flow, api } = await openSetup()
    flow.activeGroup?.staffIds.splice(0) // 清空成员 → 校验失败
    await flow.requestRecoveryPreview()
    expect(api.previewPublicationGroupRecovery).not.toHaveBeenCalled()
    expect(flow.errors.some((m) => m.indexOf('发布组 1：') === 0)).toBe(true)
  })

  it('requestRecoveryPreview：A 类预览卡 body 无幂等键 + 绑定快照（旧 :2261-2291）', async () => {
    const { flow, api } = await openSetup()
    await flow.requestRecoveryPreview()
    expect(api.previewPublicationGroupRecovery).toHaveBeenCalledTimes(1)
    expect(api.previewPublicationGroupRecovery.mock.calls[0][0]).toEqual({
      commandDraft: {
        period: PERIOD,
        groups: [{ name: '甲组', publisherIds: [9], staffIds: [1, 2] }]
      }
    })
    expect(flow.preview).toMatchObject({
      executable: true,
      targetCycle: { cycleId: 5, ...PERIOD, state: 'DRAFT' },
      previewAuthority: { ref: 'PA-REF-1', expiresAt: '2026-07-02T00:00:00Z', period: PERIOD }
    })
    expect(flow.preview?.currentGroups[0]).toMatchObject({
      groupVersionId: 10,
      groupCode: 'GRP-1',
      groupName: '甲组',
      effectivePeriodType: 'MONTHLY'
    })
    expect(flow.preview?.previewAuthority).not.toHaveProperty('requestHash')
    expect(flow.recoveryCanExecute).toBe(true)
  })

  it('doRecoveryExecute：执行体 previewAuthority 为服务端 ref 字符串 + 新幂等键（旧 :2306-2345）', async () => {
    const { flow, api, onLoadList } = await openSetup()
    await flow.requestRecoveryPreview()
    await flow.doRecoveryExecute()
    expect(api.executePublicationGroupRecovery.mock.calls[0][0]).toEqual({
      period: PERIOD,
      groups: [{ name: '甲组', publisherIds: [9], staffIds: [1, 2] }],
      previewAuthority: 'PA-REF-1' // 字符串引用，非对象
    })
    expect(api.executePublicationGroupRecovery.mock.calls[0][1]).toBe('RKEY-1')
    expect(flow.result).toMatchObject({
      createdGroupCount: 2,
      affectedConfigCount: 3,
      affectedResultCount: 4,
      affectedMemberCount: 5,
      auditId: 9001,
      targetCycle: { cycleId: 5 }
    })
    expect(flow.result?.recoveredGroups?.[0]?.groupVersionId).toBe(21)
    expect(flow.preview).toBeNull()
    expect(onLoadList).toHaveBeenCalled()
    expect(flow.recoveryLocked).toBe(true) // 已成功执行保持锁定
  })

  it('执行未知结果：冻结命令同键同载荷重放（旧 :2330-2334/:2346-2373）', async () => {
    const { flow, api } = await openSetup()
    await flow.requestRecoveryPreview()
    api.executePublicationGroupRecovery.mockImplementationOnce(() =>
      Promise.reject({ message: '网络请求异常！' })
    )
    await flow.doRecoveryExecute()
    expect(flow.unknownPending).toBe(true)
    expect(flow.unknownCommand?.idempotencyKey).toBe('RKEY-1')
    expect(flow.handleRecoveryClose()).toBe(false) // unknown 未决禁止关闭
    await flow.replayRecoveryUnknown()
    // 同键重放：第二次调用仍带 RKEY-1，载荷为冻结深拷贝（与首发 body 深等价）
    expect(api.executePublicationGroupRecovery).toHaveBeenCalledTimes(2)
    expect(api.executePublicationGroupRecovery.mock.calls[1][1]).toBe('RKEY-1')
    expect(api.executePublicationGroupRecovery.mock.calls[1][0]).toStrictEqual(
      api.executePublicationGroupRecovery.mock.calls[0][0]
    )
    expect(flow.result?.committed).toBe(true)
    expect(flow.unknownPending).toBe(false)
  })

  it('执行 stale（预览授权失效）：弃旧预览 + 固定文案 + 草案保留（旧 :2336-2342）', async () => {
    const { flow, api } = await openSetup()
    await flow.requestRecoveryPreview()
    api.executePublicationGroupRecovery.mockImplementationOnce(() =>
      Promise.reject(businessError('PERF_PREVIEW_STALE'))
    )
    await flow.doRecoveryExecute()
    expect(flow.preview).toBeNull()
    expect(flow.previewRequest).toBeNull()
    expect(flow.errorText).toBe('预览授权已失效，请重新生成预览后再执行')
    expect(flow.draft).toHaveLength(1) // 草案保留
  })

  it('requestRecoveryPreview 失败文案分流（旧 :2242-2247/:2285-2290）', async () => {
    const { flow, api } = await openSetup()
    api.previewPublicationGroupRecovery.mockImplementationOnce(() =>
      Promise.reject(businessError('PERF_FORBIDDEN'))
    )
    await flow.requestRecoveryPreview()
    expect(flow.errorText).toBe('无权限执行该操作')
    api.previewPublicationGroupRecovery.mockImplementationOnce(() =>
      Promise.reject(businessError('PERF_OTHER', '预览拒绝'))
    )
    await flow.requestRecoveryPreview()
    expect(flow.errorText).toBe('预览拒绝')
  })

  it('add/remove 组与激活下标收敛（旧 :2151-2168）', async () => {
    const { flow } = await openSetup()
    flow.addRecoveryGroup()
    expect(flow.draft).toHaveLength(2)
    expect(flow.activeGroupIdx).toBe(1)
    flow.removeRecoveryGroup()
    expect(flow.draft).toHaveLength(1)
    expect(flow.activeGroupIdx).toBe(0)
    expect(flow.recoveryCanPreview).toBe(true) // 非空草案可预览
    flow.removeRecoveryGroup()
    expect(flow.draft).toHaveLength(0)
    expect(flow.recoveryCanPreview).toBe(false) // 空草案不可预览（旧 :1116-1119）
    expect(flow.result).toBeNull()
  })

  it('chips 移除发布人/成员同步 ids（旧 :2215-2240）', async () => {
    const { flow } = await openSetup()
    flow.removeRecoveryPublisher(9)
    expect(flow.activeGroup?.publisherIds).toEqual([])
    flow.removeRecoveryMember(1)
    expect(flow.activeGroup?.staffIds).toEqual([2])
  })

  it('resetRecoveryState 全量复位并推进 seq（旧 :2389-2411）', async () => {
    const { flow } = await openSetup()
    const seqBefore = flow.seq
    // 旧序：关闭守卫放行后 visible 置假，关闭动画结束才触发全量复位
    flow.closeRecoveryDialog()
    expect(flow.visible).toBe(false)
    flow.resetRecoveryState()
    expect(flow).toMatchObject({
      seq: seqBefore + 1,
      periodValue: '',
      periods: [],
      draft: [],
      errors: [],
      errorText: null,
      preview: null,
      result: null,
      unknownCommand: null,
      unknownPending: false
    })
    expect(flow.memberStream.items).toHaveLength(0)
    expect(flow.publisherStream.items).toHaveLength(0)
  })

  it('关闭守卫：在途执行/预览禁止关闭（旧 :2378-2388）', async () => {
    const { flow, api } = await openSetup()
    let resolveExecute: (v: RecoveryExecuteData) => void
    api.executePublicationGroupRecovery.mockImplementationOnce(
      () => new Promise<RecoveryExecuteData>((resolve) => (resolveExecute = resolve))
    )
    await flow.requestRecoveryPreview()
    const executing = flow.doRecoveryExecute()
    expect(flow.handleRecoveryClose()).toBe(false)
    resolveExecute!(executeData())
    await executing
    expect(flow.handleRecoveryClose()).toBe(true)
  })

  it('RecoveryGroupRow / RecoveryDraftRow 契约对齐且空串 staffId 被拦截', () => {
    const rowWithEmptyIds: PublicationGroupItem = {
      ...listRow('甲组', [9], [1, 2]),
      publishers: [
        { staffId: '', name: '空发布人', publicationPermissionValid: true },
        { staffId: 9, name: '发布人9', publicationPermissionValid: true }
      ],
      members: [
        { staffId: '', name: '空成员' },
        { staffId: 1, name: '员工1' },
        { staffId: 2, name: '员工2' }
      ]
    }
    const draftRow: RecoveryDraftRow = recoveryGroupFromListRow(rowWithEmptyIds)
    const wireRow: RecoveryGroupRow = draftRow
    expect(wireRow.publisherIds).toEqual([9])
    expect(wireRow.staffIds).toEqual([1, 2])
    expect(Object.keys(draftRow.publisherRows)).toEqual(['9'])
    expect(Object.keys(draftRow.memberRows)).toEqual(['1', '2'])

    toggleDraftIdentity(draftRow, 'publisher', { staffId: '', name: '空发布人' })
    toggleDraftIdentity(draftRow, 'member', { staffId: '', name: '空成员' })
    expect(draftRow.publisherIds).toEqual([9])
    expect(draftRow.staffIds).toEqual([1, 2])

    toggleDraftIdentity(draftRow, 'member', { staffId: 0, name: '零号员工' })
    expect(draftRow.staffIds).toEqual([1, 2, 0])
  })

  it('RecoveryPreviewPanel：去 as unknown[] 后正确渲染拟恢复发布人数量 1 与成员数量 2 且无模板告警', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const parsedPreview = parseRecoveryPreviewData(previewData(true))
      expect(parsedPreview).not.toBeNull()

      const wrapper = mount(RecoveryPreviewPanel, {
        props: {
          preview: parsedPreview,
          previewing: false,
          canPreview: true
        },
        global: {
          plugins: [ElementPlus]
        }
      })
      await flushPromises()

      expect(wrapper.text()).toContain('月度 2026-07')
      const tables = wrapper.findAll('.el-table')
      expect(tables).toHaveLength(2)
      const proposedRows = tables[1].findAll('.el-table__row')
      expect(proposedRows).toHaveLength(1)
      const proposedCells = proposedRows[0].findAll('td').map((cell) => cell.text().trim())
      expect(proposedCells).toEqual(['甲组', '1', '2'])
      expect(warnSpy).not.toHaveBeenCalled()
      expect(errorSpy).not.toHaveBeenCalled()

      wrapper.unmount()
    } finally {
      warnSpy.mockRestore()
      errorSpy.mockRestore()
    }
  })
})
