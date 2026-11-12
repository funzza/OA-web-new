/**
 * T-0040 结果待发布错误文案与刷新判定差分单测
 * 对照旧 Publication.vue:400-418 错误文案表与 publicationModel.js:799-811
 * isPublicationRefreshError；另覆盖新 http 层 BusinessError → 旧保留失败
 * Result 形状的还原适配（asPreservedResult）。
 */
import { describe, expect, it } from 'vitest'
import { BusinessError } from '@/core/http'
import {
  PUBLICATION_ERROR_TEXTS,
  asPreservedResult,
  isPublicationPermissionError,
  isPublicationRefreshError,
  isUnknownPublicationResultError,
  publicationErrorText
} from '@/modules/performance-v2-hr/composables/publicationRefresh'

/** 旧保留失败 Result（HTTP 200 + code -1 + data.reasonCode） */
function preservedResult(reasonCode: string) {
  return { code: -1, message: '后端文案', data: { reasonCode, details: [] } }
}

const REFRESH_REASONS = [
  'PERF_ALREADY_PUBLISHED',
  'PERF_PUBLICATION_SET_MISMATCH',
  'PERF_RESULT_NOT_READY',
  'PERF_ABNORMAL_REASON_REQUIRED',
  'PERF_PREVIEW_STALE',
  'PERF_PREVIEW_EXPIRED',
  'PERF_STALE_VERSION',
  'PERF_HARD_LOCKED',
  'PERF_CROSS_GROUP_PUBLISH'
]

describe('T-0040 asPreservedResult：BusinessError 信封还原', () => {
  it('业务失败（BusinessError code -1 携 raw Result）还原为可读 reasonCode 的 Result', () => {
    const result = preservedResult('PERF_STALE_VERSION')
    const restored = asPreservedResult(new BusinessError(-1, '后端文案', result))
    expect(restored).toBe(result)
    expect(isPublicationRefreshError(new BusinessError(-1, '后端文案', result))).toBe(true)
  })

  it('传输级失败（HTTP 500）保持业务结果未知：必须保留命令与幂等键', () => {
    const transport = new BusinessError(500, '服务器内部错误', { code: 500, message: 'x' })
    expect(isUnknownPublicationResultError(transport)).toBe(true)
    expect(isPublicationRefreshError(transport)).toBe(false)
  })

  it('网络层失败（raw=axiosError 形状，code 为字符串）同样未知', () => {
    const axiosLike = Object.assign(new Error('timeout of 60000ms exceeded'), {
      code: 'ECONNABORTED'
    })
    expect(isUnknownPublicationResultError(axiosLike)).toBe(true)
  })

  it('非 BusinessError 的原始 Result 透传（旧语义直读）', () => {
    expect(asPreservedResult(preservedResult('PERF_PREVIEW_EXPIRED'))).toEqual(
      preservedResult('PERF_PREVIEW_EXPIRED')
    )
    expect(isPublicationRefreshError(preservedResult('PERF_PREVIEW_EXPIRED'))).toBe(true)
  })
})

describe('T-0040 isPublicationRefreshError：零发布刷新错误家族', () => {
  it('九个冻结 reason 逐一命中', () => {
    REFRESH_REASONS.forEach(function (reason) {
      expect(isPublicationRefreshError(preservedResult(reason)), reason).toBe(true)
    })
  })

  it('非刷新 reason（暂停/无权限/未知结构）不触发冻结重核对', () => {
    expect(isPublicationRefreshError(preservedResult('PERF_PUBLICATION_PAUSED'))).toBe(false)
    expect(isPublicationRefreshError(preservedResult('PERF_FORBIDDEN'))).toBe(false)
    expect(isPublicationRefreshError(new Error('网络抖动'))).toBe(false)
    expect(isPublicationRefreshError(null)).toBe(false)
  })

  it('权限家族经适配后命中（PERF_DATA_SCOPE_DENIED）', () => {
    expect(isPublicationPermissionError(preservedResult('PERF_DATA_SCOPE_DENIED'))).toBe(true)
    expect(isPublicationPermissionError(preservedResult('PERF_STALE_VERSION'))).toBe(false)
  })
})

describe('T-0040 PUBLICATION_ERROR_TEXTS：错误文案表逐条承接', () => {
  it('关键文案与旧 Publication.vue:400-418 逐字一致', () => {
    expect(PUBLICATION_ERROR_TEXTS.PERF_STALE_VERSION).toBe('发布组数据已被更新，请刷新后重新预览')
    expect(PUBLICATION_ERROR_TEXTS.PERF_PREVIEW_CONTRACT_MISMATCH).toBe(
      '预览的发布后影响与本期发布要求不一致，未发布任何结果，请重新预览后再确认'
    )
    expect(PUBLICATION_ERROR_TEXTS.PERF_OPERATION_IN_PROGRESS).toBe('操作进行中，请稍候再试')
    expect(PUBLICATION_ERROR_TEXTS.PERF_ALREADY_PUBLISHED).toBe('所选结果已发布过，请刷新后核对')
    expect(PUBLICATION_ERROR_TEXTS.PERF_HARD_LOCKED).toBe('本期考核已锁定，不能发布')
    expect(PUBLICATION_ERROR_TEXTS.PERF_PUBLICATION_PAUSED).toBe('发布功能暂不可用，请稍后再试')
    expect(Object.keys(PUBLICATION_ERROR_TEXTS)).toHaveLength(17)
  })

  it('publicationErrorText 映射命中；未映射 reason 落页面兜底', () => {
    expect(publicationErrorText(preservedResult('PERF_PREVIEW_STALE'), '兜底')).toBe(
      '预览已过期，请重新预览后再发布'
    )
    expect(publicationErrorText(preservedResult('PERF_NOT_MAPPED'), '操作未完成，请稍后重试')).toBe(
      '操作未完成，请稍后重试'
    )
    expect(
      publicationErrorText(
        new BusinessError(-1, '后端文案', preservedResult('PERF_NOT_MAPPED')),
        '兜底'
      )
    ).toBe('兜底')
  })
})
