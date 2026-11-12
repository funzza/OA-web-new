/**
 * T-0040 结果待发布命令层差分单测
 * 对照旧 publicationModel.js:449-663：
 * - collectResultIds 去重 + 数值升序；
 * - buildPreviewBody：resultIds 冻结、abnormalReason 条件必填（PERF_ABNORMAL_REASON_REQUIRED）；
 * - buildExecuteBody：逐条 expectedVersion=预览 resultRowVersion、
 *   expectedPublisherGroupVersion=预览 publishGroupRootVersion、
 *   readySetVersion/Hash=预览 sourceVersions、previewAuthority.ref、
 *   预览子集变化（PERF_PUBLICATION_SET_MISMATCH）与周期漂移（PERF_PREVIEW_STALE）拒绝。
 */
import { describe, expect, it } from 'vitest'
import type { PublicationReadySet } from '@/modules/performance-v2-hr/composables/publicationModel'
import type { PublicationPreview } from '@/modules/performance-v2-hr/composables/publicationReceipts'
import {
  assertSelectionForPreview,
  buildExecuteBody,
  buildPreviewBody,
  collectResultIds
} from '@/modules/performance-v2-hr/composables/publicationCommands'
import { canExecuteNow } from '@/modules/performance-v2-hr/composables/publicationBlockers'

const PERIOD = { periodType: 'MONTHLY', periodKey: '2026-10' }

function readySetFixture(): PublicationReadySet {
  return {
    publisherGroupId: 7,
    publisherGroupVersion: 3,
    publishGroupRootVersion: 11,
    readySetVersion: 21,
    readySetHash: 'hash-21',
    items: [
      { resultId: 101, staffId: 1001, resultRowVersion: 5, publicationMode: 'NORMAL' },
      { resultId: 102, staffId: 1002, resultRowVersion: 6, publicationMode: 'ABNORMAL' },
      { resultId: 103, staffId: 1003, resultRowVersion: 7, publicationMode: 'NORMAL' }
    ],
    publicationContractVersion: 'simple-publication.v1',
    publicationEnabled: true,
    publicationAvailable: true
  }
}

function previewFixture(overrides: {
  resultIds?: number[]
  period?: { periodType: string; periodKey: string }
}): PublicationPreview {
  const resultIds = overrides.resultIds ?? [101, 102]
  const items = readySetFixture().items.filter((item) => resultIds.includes(item.resultId))
  return {
    executable: true,
    reasonCode: null,
    scope: { groupId: 7 },
    sourceVersions: {
      publishGroupRootVersion: 11,
      readySetVersion: 21,
      readySetHash: 'hash-21'
    },
    items: items.map((item) => ({ ...item })) as Array<Record<string, unknown>>,
    affectedSetHash: 'set-hash',
    affectedCount: items.length,
    previewAuthority: {
      ref: 'auth-1',
      period: overrides.period ?? { periodType: 'MONTHLY', periodKey: '2026-10' }
    },
    safePostStateSummary: {
      selectedCount: items.length,
      normalCount: items.filter((i) => i.publicationMode === 'NORMAL').length,
      abnormalCount: items.filter((i) => i.publicationMode === 'ABNORMAL').length,
      confirmationTaskCount: items.length,
      inSiteOutboxCount: items.length,
      statusAfter: 'PUBLISHED_PENDING_CONFIRMATION'
    },
    publicationContractVersion: 'simple-publication.v1'
  }
}

describe('T-0040 collectResultIds：去重 + 数值升序', () => {
  it('乱序与重复输入得到唯一升序 resultIds', () => {
    const items = [
      { resultId: 103 },
      { resultId: 101 },
      { resultId: 102 },
      { resultId: 101 },
      { resultId: 0 },
      { resultId: -5 },
      {}
    ]
    expect(collectResultIds(items as Array<{ resultId?: number }>)).toEqual([101, 102, 103])
  })
})

describe('T-0040 buildPreviewBody：选择冻结与异常原因条件必填', () => {
  it('SELECTED：resultIds 绑定精确选择，所选全正常不带 abnormalReason', () => {
    const body = buildPreviewBody(
      readySetFixture(),
      PERIOD,
      7,
      'SELECTED',
      [readySetFixture().items[0], readySetFixture().items[2]],
      ''
    )
    expect(body.commandDraft.resultIds).toEqual([101, 103])
    expect(body.commandDraft.abnormalReason).toBeUndefined()
    expect(body.selection).toEqual({ readySetVersion: 21, readySetHash: 'hash-21' })
    expect(body.commandDraft.period).toEqual(PERIOD)
  })

  it('所选含 ABNORMAL 未填原因即 PERF_ABNORMAL_REASON_REQUIRED；填写后 trim 保留', () => {
    const selected = [readySetFixture().items[1]]
    expect(() =>
      assertSelectionForPreview(readySetFixture(), 'SELECTED', selected, ' ')
    ).toThrowError(/异常发布原因/)
    try {
      buildPreviewBody(readySetFixture(), PERIOD, 7, 'SELECTED', selected, '')
      expect.unreachable('应抛出 PERF_ABNORMAL_REASON_REQUIRED')
    } catch (error) {
      expect((error as { code: string }).code).toBe('PERF_ABNORMAL_REASON_REQUIRED')
    }
    const body = buildPreviewBody(
      readySetFixture(),
      PERIOD,
      7,
      'SELECTED',
      selected,
      ' 员工未确认 '
    )
    expect(body.commandDraft.abnormalReason).toBe('员工未确认')
  })

  it('ALL_READY：必须等于完整 ready set，缺项即集合不匹配', () => {
    const body = buildPreviewBody(
      readySetFixture(),
      PERIOD,
      7,
      'ALL_READY',
      readySetFixture().items,
      '原因'
    )
    expect(body.commandDraft.resultIds).toEqual([101, 102, 103])
    const partial = readySetFixture().items.slice(0, 2)
    expect(() =>
      assertSelectionForPreview(readySetFixture(), 'ALL_READY', partial, '原因')
    ).toThrowError(/ALL_READY/)
  })

  it('SELECTED 空选择拒绝（PERF_PUBLICATION_SET_MISMATCH）', () => {
    try {
      buildPreviewBody(readySetFixture(), PERIOD, 7, 'SELECTED', [], '')
      expect.unreachable('应抛出集合不匹配')
    } catch (error) {
      expect((error as { code: string }).code).toBe('PERF_PUBLICATION_SET_MISMATCH')
    }
  })
})

describe('T-0040 buildExecuteBody：乐观锁执行体', () => {
  it('逐条 expectedVersion=预览 resultRowVersion；组根版本/集合版本/授权 ref 全取自预览', () => {
    const ready = readySetFixture()
    const preview = previewFixture({ resultIds: [101, 102] })
    const body = buildExecuteBody(
      ready,
      PERIOD,
      7,
      'SELECTED',
      [ready.items[0], ready.items[1]],
      '原因',
      preview
    )
    expect(body.items).toEqual([
      { resultId: 101, expectedVersion: 5 },
      { resultId: 102, expectedVersion: 6 }
    ])
    expect(body.expectedPublisherGroupVersion).toBe(11)
    expect(body.readySetVersion).toBe(21)
    expect(body.readySetHash).toBe('hash-21')
    expect(body.previewAuthority).toEqual({ ref: 'auth-1' })
    expect(body.abnormalReason).toBe('原因')
    expect(body.publisherGroupId).toBe(7)
    expect(body.mode).toBe('SELECTED')
  })

  it('预览后子集变化即 PERF_PUBLICATION_SET_MISMATCH，绝不提交', () => {
    const ready = readySetFixture()
    const preview = previewFixture({ resultIds: [101, 102] })
    try {
      buildExecuteBody(ready, PERIOD, 7, 'SELECTED', [ready.items[0]], '原因', preview)
      expect.unreachable('应抛出子集不匹配')
    } catch (error) {
      expect((error as { code: string }).code).toBe('PERF_PUBLICATION_SET_MISMATCH')
    }
  })

  it('执行周期与预览周期不一致即 PERF_PREVIEW_STALE', () => {
    const ready = readySetFixture()
    const preview = previewFixture({
      resultIds: [101],
      period: { periodType: 'MONTHLY', periodKey: '2026-09' }
    })
    try {
      buildExecuteBody(ready, PERIOD, 7, 'SELECTED', [ready.items[0]], '', preview)
      expect.unreachable('应抛出预览过期')
    } catch (error) {
      expect((error as { code: string }).code).toBe('PERF_PREVIEW_STALE')
    }
  })

  it('canExecuteNow 与 buildExecuteBody 同源：契约不符预览不可执行', () => {
    const ready = readySetFixture()
    const stale = previewFixture({ resultIds: [101] })
    ;(stale as { publicationContractVersion: string }).publicationContractVersion = 'other.v1'
    expect(canExecuteNow(ready, true, PERIOD, false, 'SELECTED', [ready.items[0]], '', stale)).toBe(
      false
    )
    expect(
      canExecuteNow(
        ready,
        true,
        PERIOD,
        false,
        'SELECTED',
        [ready.items[0]],
        '',
        previewFixture({ resultIds: [101] })
      )
    ).toBe(true)
  })
})
