/**
 * T-0040 结果待发布页面状态机差分单测
 * 对照旧 Publication.vue（76d3468 基准）：
 * - HANDLING 周期发现（entryClass=HANDLING）→ 组候选加载 → 单组自动选中；
 * - ready-set 加载与选择 → 预览 → 执行 happy path；
 * - stale（PERF_STALE_VERSION）零发布冻结重核对：reviewRequired + 重取
 *   ready-set，绝不自动重试发布；
 * - 传输结果未知（网络失败）：unknownCommand 冻结保留 {body, key}，
 *   重试原命令同 body 同幂等键；
 * - 换组/换模式/换选择即弃预览；abnormalReason 条件必填阻断预览。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  usePublicationPage,
  type UsePublicationPageOptions
} from '@/modules/performance-v2-hr/composables/usePublicationPage'
import type {
  PublicationExecuteData,
  PublicationGroupCandidatesData,
  PublicationPreviewData,
  PublicationReadySetData
} from '@/api/performance-v2-hr/publication'
import type { PeriodDiscoveryData } from '@/modules/performance-shared/periodDiscoveryTypes'
import type { PublicationReadyItem } from '@/modules/performance-v2-hr/composables/publicationModel'
import type { ApiResult } from '@/types/api'

/** 周期发现信封：单月度权威 + serverDefault */
const DISCOVER: ApiResult<PeriodDiscoveryData> = {
  code: 0,
  data: {
    items: [{ periodType: 'MONTHLY', periodKey: '2026-10', periodStatus: 'OPEN' }],
    serverDefault: { periodType: 'MONTHLY', periodKey: '2026-10' }
  }
}

const CANDIDATES: ApiResult<PublicationGroupCandidatesData> = {
  code: 0,
  data: {
    schemaVersion: 'publisher-publication-group-candidates.v1',
    period: { periodType: 'MONTHLY', periodKey: '2026-10' },
    items: [{ publisherGroupId: 7, publisherGroupName: '本人发布组' }]
  }
}

/** 就绪条目按 PublicationReadyItem 冻结形状声明（publicationMode 联合不放宽） */
const READY_ITEMS: PublicationReadyItem[] = [
  { resultId: 101, staffId: 1001, resultRowVersion: 5, publicationMode: 'NORMAL' },
  { resultId: 102, staffId: 1002, resultRowVersion: 6, publicationMode: 'ABNORMAL' }
]

const READY_SET: ApiResult<PublicationReadySetData> = {
  code: 0,
  data: {
    publisherGroupId: 7,
    publisherGroupVersion: 3,
    publishGroupRootVersion: 11,
    readySetVersion: 21,
    readySetHash: 'hash-21',
    publicationContractVersion: 'simple-publication.v1',
    publicationEnabled: true,
    items: READY_ITEMS
  }
}

const PREVIEW: ApiResult<PublicationPreviewData> = {
  code: 0,
  data: {
    executable: true,
    scope: { groupId: 7 },
    sourceVersions: { publishGroupRootVersion: 11, readySetVersion: 21, readySetHash: 'hash-21' },
    items: [
      { resultId: 101, staffId: 1001, resultRowVersion: 5, publicationMode: 'NORMAL' },
      { resultId: 102, staffId: 1002, resultRowVersion: 6, publicationMode: 'ABNORMAL' }
    ],
    affectedCount: 2,
    previewAuthority: { ref: 'auth-1', period: { periodType: 'MONTHLY', periodKey: '2026-10' } },
    safePostStateSummary: {
      selectedCount: 2,
      normalCount: 1,
      abnormalCount: 1,
      confirmationTaskCount: 2,
      inSiteOutboxCount: 2,
      statusAfter: 'PUBLISHED_PENDING_CONFIRMATION'
    },
    publicationContractVersion: 'simple-publication.v1'
  }
}

const EXECUTE: ApiResult<PublicationExecuteData> = {
  code: 0,
  data: {
    committed: true,
    publicationBatchId: 'batch-1',
    publicationContractVersion: 'simple-publication.v1',
    items: [
      { resultId: 101, status: 'PUBLISHED_PENDING_CONFIRMATION', confirmDeadline: '2026-11-30' },
      { resultId: 102, status: 'PUBLISHED_PENDING_CONFIRMATION' }
    ]
  }
}

function preservedResult(reasonCode: string, message = '后端文案') {
  return { code: -1, message, data: { reasonCode, details: [] } }
}

type PageApiOverrides = NonNullable<UsePublicationPageOptions['api']>

interface PageHarness {
  api: {
    discover: ReturnType<typeof vi.fn<NonNullable<PageApiOverrides['discover']>>>
    getGroupCandidates: ReturnType<
      typeof vi.fn<NonNullable<PageApiOverrides['getGroupCandidates']>>
    >
    getReadySet: ReturnType<typeof vi.fn<NonNullable<PageApiOverrides['getReadySet']>>>
    preview: ReturnType<typeof vi.fn<NonNullable<PageApiOverrides['preview']>>>
    execute: ReturnType<typeof vi.fn<NonNullable<PageApiOverrides['execute']>>>
  }
  notify: {
    success: ReturnType<typeof vi.fn>
    warning: ReturnType<typeof vi.fn>
    error: ReturnType<typeof vi.fn>
    info: ReturnType<typeof vi.fn>
  }
  page: ReturnType<typeof usePublicationPage>
}

function setupPage(impl: PageApiOverrides = {}): PageHarness {
  const api = {
    discover: vi.fn<NonNullable<PageApiOverrides['discover']>>(
      impl.discover ?? (() => Promise.resolve(DISCOVER))
    ),
    getGroupCandidates: vi.fn<NonNullable<PageApiOverrides['getGroupCandidates']>>(
      impl.getGroupCandidates ?? (() => Promise.resolve(CANDIDATES))
    ),
    getReadySet: vi.fn<NonNullable<PageApiOverrides['getReadySet']>>(
      impl.getReadySet ?? (() => Promise.resolve(READY_SET))
    ),
    preview: vi.fn<NonNullable<PageApiOverrides['preview']>>(
      impl.preview ?? (() => Promise.resolve(PREVIEW))
    ),
    execute: vi.fn<NonNullable<PageApiOverrides['execute']>>(
      impl.execute ?? (() => Promise.resolve(EXECUTE))
    )
  }
  const notify = {
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
    info: vi.fn()
  }
  const page = usePublicationPage({
    route: { path: '/performance/results/publication' },
    canPublish: () => true,
    notify,
    api
  })
  return { api, notify, page }
}

/** 走到“已加载就绪结果”态 */
async function setupLoaded(impl?: Parameters<typeof setupPage>[0]) {
  const harness = setupPage(impl)
  await harness.page.period.loadDiscoveredPeriods()
  await harness.page.loadGroupCandidates()
  await harness.page.loadReadySet()
  return harness
}

describe('T-0040 页面状态机：周期 → 组候选 → ready-set', () => {
  it('entryClass=HANDLING 发现并钉死权威；单候选组自动选中', async () => {
    const harness = setupPage()
    await harness.page.period.loadDiscoveredPeriods()
    expect(harness.api.discover).toHaveBeenCalledWith({ entryClass: 'HANDLING' })
    // onPeriodChanged 已自动拉取组候选
    await vi.waitFor(() => expect(harness.page.state.groupCandidatesLoaded).toBe(true))
    expect(harness.page.state.groupCandidates).toHaveLength(1)
    expect(harness.page.state.selectedGroupId).toBe(7)
  })

  it('ready-set 加载映射三件套；SELECTED 选择过滤 selectedItems', async () => {
    const harness = await setupLoaded()
    expect(harness.page.state.readySet).toMatchObject({
      publishGroupRootVersion: 11,
      readySetVersion: 21,
      readySetHash: 'hash-21'
    })
    harness.page.onSelectionChange([READY_ITEMS[0]])
    expect(harness.page.selectedItems.value.map((i) => i.resultId)).toEqual([101])
    expect(harness.page.hasAbnormalSelected.value).toBe(false)
    harness.page.onSelectionChange(READY_ITEMS)
    expect(harness.page.hasAbnormalSelected.value).toBe(true)
    expect(harness.page.abnormalSelectionCount.value).toBe(1)
  })
})

describe('T-0040 预览与执行 happy path', () => {
  it('预览：resultIds 去重升序、selection 带版本对；执行：逐条 expectedVersion + 权威 ref', async () => {
    const harness = await setupLoaded()
    harness.page.onSelectionChange(READY_ITEMS)
    harness.page.state.abnormalReason = '员工未确认'
    harness.page.openConfirmDialog()
    expect(harness.page.state.dialog.visible).toBe(true)
    await harness.page.previewAction()
    expect(harness.api.preview).toHaveBeenCalledTimes(1)
    expect(harness.api.preview.mock.calls[0][0]).toEqual({
      commandDraft: {
        period: { periodType: 'MONTHLY', periodKey: '2026-10' },
        publisherGroupId: 7,
        mode: 'SELECTED',
        resultIds: [101, 102],
        abnormalReason: '员工未确认'
      },
      selection: { readySetVersion: 21, readySetHash: 'hash-21' }
    })
    expect(harness.page.state.preview?.executable).toBe(true)

    harness.page.state.dialog.confirmed = true
    await harness.page.confirmExecuteAction()
    expect(harness.api.execute).toHaveBeenCalledTimes(1)
    const [body, key] = harness.api.execute.mock.calls[0]
    expect(body.items).toEqual([
      { resultId: 101, expectedVersion: 5 },
      { resultId: 102, expectedVersion: 6 }
    ])
    expect(body.expectedPublisherGroupVersion).toBe(11)
    expect(body.previewAuthority).toEqual({ ref: 'auth-1' })
    expect(key).toMatch(/[0-9a-f-]{36}/)
    // 成功两档文案：全 PENDING_CONFIRMATION → 需确认（含站内提醒）
    expect(harness.notify.success).toHaveBeenCalledWith(expect.stringContaining('站内待确认提醒'))
    // 成功后刷新 ready-set（已发布项离开就绪集）
    expect(harness.api.getReadySet).toHaveBeenCalledTimes(2)
    expect(harness.page.state.dialog.visible).toBe(false)
  })
})

describe('T-0040 stale 零发布冻结重核对状态机', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('预览遇 PERF_STALE_VERSION：弃预览 + reviewRequired 冻结 + 重取 ready-set，不自动重试', async () => {
    const harness = await setupLoaded()
    harness.page.onSelectionChange(READY_ITEMS)
    harness.page.state.abnormalReason = '员工未确认'
    harness.api.preview.mockRejectedValueOnce(preservedResult('PERF_STALE_VERSION'))
    await harness.page.previewAction()
    expect(harness.page.state.preview).toBeNull()
    expect(harness.page.state.reviewRequired).toBe(true)
    expect(harness.page.state.dialog.visible).toBe(false)
    expect(harness.notify.warning).toHaveBeenCalledWith(
      '发布集合或预览已更新，未执行任何发布；请刷新后重新预览并确认'
    )
    // 重核对：重新拉取 ready-set（总次数 = 首次 + 重核对）
    await vi.waitFor(() => expect(harness.api.getReadySet).toHaveBeenCalledTimes(2))
    // 冻结期不自动重试发布
    expect(harness.api.execute).not.toHaveBeenCalled()
    // 重核对冻结不否决周期切换（旧 :644-647 仅 unknownCommand/executing 否决；
    // 切换周期触发 onPeriodChanged 全清，解除冻结）
    expect(harness.page.period.beforePeriodChange()).toBe(true)
    expect(harness.page.reviewConfirmEnabled.value).toBe(true)
    harness.page.acknowledgeReview()
    expect(harness.page.state.reviewRequired).toBe(false)
    expect(harness.notify.info).toHaveBeenCalledWith('核对完成，请重新预览后再发布')
  })

  it('执行遇 PERF_PUBLICATION_SET_MISMATCH 同样零发布冻结', async () => {
    const harness = await setupLoaded()
    harness.page.onSelectionChange(READY_ITEMS)
    harness.page.state.abnormalReason = '员工未确认'
    await harness.page.previewAction()
    harness.api.execute.mockRejectedValueOnce(preservedResult('PERF_PUBLICATION_SET_MISMATCH'))
    await harness.page.confirmExecuteAction()
    expect(harness.page.state.unknownCommand).toBeNull()
    expect(harness.page.state.reviewRequired).toBe(true)
    expect(harness.notify.warning).toHaveBeenCalled()
  })
})

describe('T-0040 unknownCommand：幂等键保留原样重试', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('执行传输结果未知：冻结保留 body+key；重试原命令同 body 同 key', async () => {
    const harness = await setupLoaded()
    harness.page.onSelectionChange(READY_ITEMS)
    harness.page.state.abnormalReason = '员工未确认'
    await harness.page.previewAction()
    harness.api.execute.mockRejectedValueOnce(new Error('网络中断，结果未知'))
    await harness.page.confirmExecuteAction()
    const frozen = harness.page.state.unknownCommand
    expect(frozen).not.toBeNull()
    expect(frozen?.action).toBe('execute')
    expect(frozen?.path).toBe('/publications')
    const [firstBody, firstKey] = harness.api.execute.mock.calls[0]
    // reactive 深代理使 frozen.body 读出为 Proxy（引用不等、内容全等），
    // 故按内容断言「保留确切 body」；幂等键为原始字符串可按引用断言
    expect(frozen?.body).toStrictEqual(firstBody)
    expect(frozen?.key).toBe(firstKey)
    // 冻结期选择框不可勾、周期切换被否决
    expect(harness.page.tableItemSelectable()).toBe(false)
    expect(harness.page.period.beforePeriodChange()).toBe(false)

    // 重试原命令：同 body 同 key 再次执行并成功
    await harness.page.retryUnknownCommand()
    expect(harness.api.execute).toHaveBeenCalledTimes(2)
    const [retryBody, retryKey] = harness.api.execute.mock.calls[1]
    expect(retryBody).toStrictEqual(firstBody)
    expect(retryKey).toBe(firstKey)
    expect(harness.page.state.unknownCommand).toBeNull()
    expect(harness.notify.success).toHaveBeenCalled()
  })
})

describe('T-0040 选择/模式/原因变化弃预览与条件必填', () => {
  it('预览后换组/换模式/改原因即弃预览与核对确认', async () => {
    const harness = await setupLoaded()
    harness.page.onSelectionChange(READY_ITEMS)
    harness.page.state.abnormalReason = '员工未确认'
    await harness.page.previewAction()
    expect(harness.page.state.preview).not.toBeNull()
    harness.page.onModeChanged()
    expect(harness.page.state.preview).toBeNull()
    expect(harness.page.state.reviewRequired).toBe(false)
    // 换组清 ready-set
    await harness.page.previewAction()
    harness.page.onSelectedGroupChanged()
    expect(harness.page.state.readySet).toBeNull()
  })

  it('所选含 ABNORMAL 未填原因：canPreviewButton=false（PERF_ABNORMAL_REASON_REQUIRED）', async () => {
    const harness = await setupLoaded()
    harness.page.onSelectionChange(READY_ITEMS)
    expect(harness.page.hasAbnormalSelected.value).toBe(true)
    expect(harness.page.canPreviewButton.value).toBe(false)
    harness.page.state.abnormalReason = '异常原因'
    expect(harness.page.canPreviewButton.value).toBe(true)
    // 预览在预检失败时不发请求
    harness.page.state.abnormalReason = ''
    await harness.page.previewAction()
    expect(harness.api.preview).not.toHaveBeenCalled()
  })
})
