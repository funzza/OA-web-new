/**
 * T-0040 结果待发布模型层差分单测
 * 对照旧 publicationModel.js（76d3468 基准）：
 * ready-set 版本三件套与逐条 resultRowVersion/publicationMode 映射、
 * 能力字段三态、组候选同名选项、预览契约守卫与执行回执两档终态。
 */
import { describe, expect, it } from 'vitest'
import {
  PUBLICATION_CAPABILITY,
  buildCandidateOptions,
  isAbnormalSelected,
  parseGroupCandidatesEnvelope,
  parseReadySetEnvelope,
  publicationCapabilityOf
} from '@/modules/performance-v2-hr/composables/publicationModel'
import {
  parseExecuteEnvelope,
  parsePreviewEnvelope,
  previewMatchesSimplePublication
} from '@/modules/performance-v2-hr/composables/publicationReceipts'

interface ReadySetFixtureOverrides {
  publisherGroupId?: unknown
  publisherGroupVersion?: unknown
  publishGroupRootVersion?: unknown
  readySetVersion?: unknown
  readySetHash?: unknown
  publicationContractVersion?: unknown
  publicationEnabled?: unknown
  items?: unknown
}

/** ready-set 信封 fixture（三件套 + 能力字段 + 逐条版本） */
function readySetEnvelope(dataOverrides: ReadySetFixtureOverrides = {}) {
  return {
    code: 0,
    message: 'ok',
    data: {
      publisherGroupId: 7,
      publisherGroupVersion: 3,
      publishGroupRootVersion: 11,
      readySetVersion: 21,
      readySetHash: 'hash-21',
      publicationContractVersion: 'simple-publication.v1',
      publicationEnabled: true,
      items: [
        { resultId: 101, staffId: 1001, resultRowVersion: 5, publicationMode: 'NORMAL' },
        { resultId: 102, staffId: 1002, resultRowVersion: 6, publicationMode: 'ABNORMAL' },
        { resultId: 103, staffId: 1003, resultRowVersion: 7, publicationMode: 'NORMAL' }
      ],
      ...dataOverrides
    }
  }
}

describe('T-0040 parseReadySetEnvelope：版本三件套与逐条映射', () => {
  it('映射 publishGroupRootVersion/readySetVersion/readySetHash 与逐条 resultRowVersion/publicationMode', () => {
    const ready = parseReadySetEnvelope(readySetEnvelope())
    expect(ready.publisherGroupId).toBe(7)
    expect(ready.publishGroupRootVersion).toBe(11)
    expect(ready.readySetVersion).toBe(21)
    expect(ready.readySetHash).toBe('hash-21')
    expect(ready.items).toEqual([
      { resultId: 101, staffId: 1001, resultRowVersion: 5, publicationMode: 'NORMAL' },
      { resultId: 102, staffId: 1002, resultRowVersion: 6, publicationMode: 'ABNORMAL' },
      { resultId: 103, staffId: 1003, resultRowVersion: 7, publicationMode: 'NORMAL' }
    ])
    expect(ready.publicationAvailable).toBe(true)
  })

  it('能力字段缺失=诚实不可用（CAPABILITY_MISSING），不硬失败', () => {
    const ready = parseReadySetEnvelope(
      readySetEnvelope({ publicationContractVersion: undefined, publicationEnabled: undefined })
    )
    expect(ready.publicationContractVersion).toBeNull()
    expect(ready.publicationEnabled).toBeNull()
    expect(ready.publicationAvailable).toBe(false)
    expect(publicationCapabilityOf(ready).reason).toBe(PUBLICATION_CAPABILITY.CAPABILITY_MISSING)
  })

  it('精确版本但 enabled=false=DISABLED；未知版本=UNKNOWN_CONTRACT_VERSION', () => {
    const disabled = parseReadySetEnvelope(readySetEnvelope({ publicationEnabled: false }))
    expect(publicationCapabilityOf(disabled).reason).toBe(PUBLICATION_CAPABILITY.DISABLED)
    const unknown = parseReadySetEnvelope(
      readySetEnvelope({ publicationContractVersion: 'simple-publication.v9' })
    )
    expect(publicationCapabilityOf(unknown).reason).toBe(
      PUBLICATION_CAPABILITY.UNKNOWN_CONTRACT_VERSION
    )
  })

  it('缺少有效组 root version 即解析失败（PERF_INTERNAL_ERROR）', () => {
    expect(() => parseReadySetEnvelope(readySetEnvelope({ publishGroupRootVersion: 'x' }))).toThrow(
      /组 root version/
    )
    expect(() => parseReadySetEnvelope(readySetEnvelope({ readySetHash: '' }))).toThrow(/hash/)
  })
})

describe('T-0040 组候选解析与同名选项', () => {
  function candidatesEnvelope(
    items: unknown[],
    schemaVersion = 'publisher-publication-group-candidates.v1'
  ) {
    return {
      code: 0,
      data: {
        schemaVersion,
        period: { periodType: 'MONTHLY', periodKey: '2026-10' },
        items
      }
    }
  }

  it('schemaVersion 不符按未知契约 fail closed', () => {
    expect(() =>
      parseGroupCandidatesEnvelope(
        candidatesEnvelope([{ publisherGroupId: 1, publisherGroupName: 'a' }])
      )
    ).not.toThrow()
    const bad = candidatesEnvelope([{ publisherGroupId: 1, publisherGroupName: 'a' }], 'other.v1')
    expect(() => parseGroupCandidatesEnvelope(bad)).toThrow(/版本无法识别/)
  })

  it('同名组保持独立候选，label 加（同名 i/N），绝不出示内部 id', () => {
    const options = buildCandidateOptions([
      { publisherGroupId: 2, publisherGroupName: '一组' },
      { publisherGroupId: 5, publisherGroupName: '一组' },
      { publisherGroupId: 9, publisherGroupName: '二组' }
    ])
    expect(options.map((o) => o.label)).toEqual(['一组（同名 1/2）', '一组（同名 2/2）', '二组'])
  })

  it('isAbnormalSelected 判定所选是否含异常发布', () => {
    expect(isAbnormalSelected([{ publicationMode: 'NORMAL' }])).toBe(false)
    expect(isAbnormalSelected([{ publicationMode: 'ABNORMAL' }])).toBe(true)
    expect(isAbnormalSelected([])).toBe(false)
  })
})

describe('T-0040 预览解析与契约守卫', () => {
  interface PreviewFixtureOverrides {
    executable?: unknown
    reasonCode?: unknown
    scope?: unknown
    sourceVersions?: unknown
    items?: unknown
    affectedCount?: unknown
    previewAuthority?: unknown
    safePostStateSummary?: unknown
    publicationContractVersion?: unknown
  }

  function previewEnvelope(dataOverrides: PreviewFixtureOverrides = {}) {
    return {
      code: 0,
      data: {
        executable: true,
        reasonCode: null,
        scope: { groupId: 7 },
        sourceVersions: {
          publishGroupRootVersion: 11,
          readySetVersion: 21,
          readySetHash: 'hash-21'
        },
        items: [
          { resultId: 101, staffId: 1001, resultRowVersion: 5, publicationMode: 'NORMAL' },
          { resultId: 102, staffId: 1002, resultRowVersion: 6, publicationMode: 'ABNORMAL' }
        ],
        affectedCount: 2,
        previewAuthority: {
          ref: 'auth-1',
          action: 'PUBLICATION_PUBLISH',
          enterpriseId: 10,
          actorUserId: 2001,
          period: { periodType: 'MONTHLY', periodKey: '2026-10' }
        },
        safePostStateSummary: {
          selectedCount: 2,
          normalCount: 1,
          abnormalCount: 1,
          confirmationTaskCount: 2,
          inSiteOutboxCount: 2,
          statusAfter: 'PUBLISHED_PENDING_CONFIRMATION'
        },
        publicationContractVersion: 'simple-publication.v1',
        ...dataOverrides
      }
    }
  }

  it('解析 executable/sourceVersions/逐项/授权 ref', () => {
    const preview = parsePreviewEnvelope(previewEnvelope())
    expect(preview.executable).toBe(true)
    expect(preview.sourceVersions).toEqual({
      publishGroupRootVersion: 11,
      readySetVersion: 21,
      readySetHash: 'hash-21'
    })
    expect(preview.items).toHaveLength(2)
    expect(preview.previewAuthority).toMatchObject({
      ref: 'auth-1',
      action: 'PUBLICATION_PUBLISH',
      actorUserId: 2001
    })
    expect(previewMatchesSimplePublication(preview)).toBe(true)
  })

  it('previewAuthority.actorUserId：支持数字与非空字符串，空串/缺失/兜底归一为 null', () => {
    const numPreview = parsePreviewEnvelope(
      previewEnvelope({ previewAuthority: { ref: 'auth-1', actorUserId: 2001 } })
    )
    expect(numPreview.previewAuthority.actorUserId).toBe(2001)

    const strPreview = parsePreviewEnvelope(
      previewEnvelope({ previewAuthority: { ref: 'auth-1', actorUserId: '2002' } })
    )
    expect(strPreview.previewAuthority.actorUserId).toBe('2002')

    const emptyPreview = parsePreviewEnvelope(
      previewEnvelope({ previewAuthority: { ref: 'auth-1', actorUserId: '' } })
    )
    expect(emptyPreview.previewAuthority.actorUserId).toBeNull()

    const missingFieldPreview = parsePreviewEnvelope(
      previewEnvelope({ previewAuthority: { ref: 'auth-1' } })
    )
    expect(missingFieldPreview.previewAuthority.actorUserId).toBeNull()

    const fallbackPreview = parsePreviewEnvelope(previewEnvelope({ previewAuthority: null }))
    expect(fallbackPreview.previewAuthority).toEqual({
      ref: null,
      action: '',
      actorUserId: null,
      expiresAt: null
    })
  })

  it('契约不符（statusAfter=PUBLISHED 退役形状 / 计数不自洽）即 mismatch，绝不执行', () => {
    const retired = parsePreviewEnvelope(
      previewEnvelope({
        safePostStateSummary: {
          selectedCount: 2,
          normalCount: 2,
          abnormalCount: 0,
          confirmationTaskCount: 0,
          inSiteOutboxCount: 0,
          statusAfter: 'PUBLISHED'
        }
      })
    )
    expect(previewMatchesSimplePublication(retired)).toBe(false)
    const inconsistent = parsePreviewEnvelope(
      previewEnvelope({
        safePostStateSummary: {
          selectedCount: 2,
          normalCount: 2,
          abnormalCount: 1,
          confirmationTaskCount: 2,
          inSiteOutboxCount: 2,
          statusAfter: 'PUBLISHED_PENDING_CONFIRMATION'
        }
      })
    )
    expect(previewMatchesSimplePublication(inconsistent)).toBe(false)
  })
})

describe('T-0040 执行回执：激活提交与历史幂等重放', () => {
  function executeEnvelope(items: unknown[], contractVersion?: string) {
    return {
      code: 0,
      data: {
        committed: true,
        publicationBatchId: 'batch-1',
        ...(contractVersion ? { publicationContractVersion: contractVersion } : {}),
        items
      }
    }
  }

  it('激活提交：全 PUBLISHED_PENDING_CONFIRMATION + 简单发布契约', () => {
    const receipt = parseExecuteEnvelope(
      executeEnvelope(
        [
          {
            resultId: 101,
            status: 'PUBLISHED_PENDING_CONFIRMATION',
            confirmDeadline: '2026-11-30'
          },
          { resultId: 102, status: 'PUBLISHED_PENDING_CONFIRMATION' }
        ],
        'simple-publication.v1'
      )
    )
    expect(receipt.committed).toBe(true)
    expect(receipt.isSimplePublication).toBe(true)
    expect(receipt.allPublished).toBe(true)
    expect(receipt.allPendingConfirmation).toBe(true)
    expect(receipt.hasConfirmDeadline).toBe(true)
    expect(receipt.itemCount).toBe(2)
    expect(receipt.publishedCount).toBe(2)
  })

  it('历史幂等重放与 Jackson2Object 空串防御：confirmDeadline 空串不误判 hasConfirmDeadline', () => {
    const receipt = parseExecuteEnvelope(
      executeEnvelope([
        { resultId: 101, status: 'PUBLISHED', confirmDeadline: '' },
        { resultId: 102, status: 'PUBLISHED', confirmDeadline: null }
      ])
    )
    expect(receipt.isSimplePublication).toBe(false)
    expect(receipt.allPublished).toBe(true)
    expect(receipt.allPendingConfirmation).toBe(false)
    expect(receipt.hasConfirmDeadline).toBe(false)

    const readyWithEmptyVersion = parseReadySetEnvelope(
      readySetEnvelope({ publisherGroupVersion: '' })
    )
    expect(readyWithEmptyVersion.publisherGroupVersion).toBeNull()
  })

  it('committed !== true 拒绝解析（fail closed）', () => {
    expect(() => parseExecuteEnvelope({ data: { committed: false, items: [] } })).toThrow(
      /未确认提交/
    )
  })
})
