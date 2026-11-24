/**
 * T-0039 部门最终评定 —— 纯函数单测
 *
 * 对照旧 finalRatingModel.js（524 行）与 FinalRating.vue 的门禁/装配/标签
 * 行为面（76d3468 基准）：
 * - 目标列表/详情 envelope 解析的 fail-closed 校验与回退值
 * - 版本来源铁律：expectedVersion 唯一来源 deptPeriod.version、draftVersion
 *   唯一来源 currentDraft.draftVersion、提交 body 固定 confirm:true
 * - 只读判定 / 保存门 / 提交门 / 目标行状态标签
 * - 等级选项文案（coefficient 按字符串展示，不参与计算）
 */

import { describe, it, expect } from 'vitest'
import type { FinalDraftData, FinalTargetsData } from '@/api/performance-v2-eval'
import { asDirtyBackendPayload } from '../../../helpers'
import {
  parseFinalTargetsEnvelope,
  invalidFinalResponse,
  isPositiveInteger,
  normalizeOfficialResult
} from '@/modules/performance-v2-eval/composables/finalRatingModel'
import { parseFinalDraftEnvelope } from '@/modules/performance-v2-eval/composables/finalRatingDraftModel'
import {
  buildSaveDraftBody,
  buildSubmitFinalBody,
  isDraftComplete,
  isDraftInputComplete,
  isTargetOfficial,
  isTargetReadOnly,
  canSaveDraftNow,
  canSubmitFinalNow,
  targetStatusLabel,
  targetStatusTagType,
  formatGradeOptionLabel,
  STAGE_STATES
} from '@/modules/performance-v2-eval/composables/finalRatingGates'
import {
  isUnknownFinalResult,
  preservedResultOf
} from '@/modules/performance-v2-eval/composables/finalRatingErrors'
import {
  isConcurrentUpdateError,
  isPermissionError,
  isStaleVersionError,
  reasonOf
} from '@/modules/performance-shared'
import { BusinessError } from '@/core/http'

const PERIOD = { periodType: 'MONTHLY', periodKey: '2026-09' }

/** 组装目标列表 data 载荷（api 层解包 Result.data 后的形状） */
function makeTargetsData(
  items: Array<Record<string, unknown>>,
  extra?: Record<string, unknown>
): FinalTargetsData {
  return {
    items: items as FinalTargetsData['items'],
    total: extra?.total !== undefined ? (extra.total as number) : items.length,
    page: extra?.page !== undefined ? (extra.page as number) : 1,
    pageSize: extra?.pageSize !== undefined ? (extra.pageSize as number) : 50,
    hasNext: extra?.hasNext !== undefined ? (extra.hasNext as boolean) : false
  }
}

/** 组装合法目标行 */
function makeTargetRow(overrides?: Record<string, unknown>) {
  return {
    orgId: 7,
    orgName: '工程一部',
    deptPeriod: { id: 3, version: 11 },
    stageState: 'MUTUAL_CLOSED',
    draftRoot: { exists: true, status: 'DRAFT', id: 21 },
    currentDraft: {
      draftVersion: 4,
      completeness: { levelComplete: true, commentComplete: false },
      levelCode: 'A',
      comment: null,
      updatedAt: null
    },
    officialResult: {
      exists: false,
      status: '',
      deptResultVersion: null,
      levelCode: null,
      comment: null,
      effectiveAt: null
    },
    writeWindow: { saveLegal: true, submitLegal: true, blockedReason: null },
    ...overrides
  }
}

/** 组装详情 data 载荷 */
function makeDraftData(overrides?: Record<string, unknown>) {
  return {
    deptPeriod: { id: 3, version: 11 },
    draftRoot: { exists: true, status: 'DRAFT', id: 21 },
    currentDraft: {
      draftVersion: 4,
      levelCode: 'A',
      comment: '良好',
      payloadSha256: null,
      createdAt: null
    },
    completeness: { levelComplete: true, commentComplete: true },
    gradeOptions: [
      { code: 'A', name: '优秀', category: 'RANK', coefficient: '1.2', description: '' },
      { code: 'B', name: '良好', category: 'RANK', coefficient: '1.0', description: '' }
    ],
    mutualEvidenceSummary: { submittedCards: [], missingSources: [] },
    stageStatus: 'MUTUAL_CLOSED',
    ...overrides
  }
}

describe('finalRatingModel parseFinalTargetsEnvelope（目标列表解析）', () => {
  it('正常行归一化：orgName 缺省「部门 N」、writeWindow 缺省全关、draftRoot 缺省 exists:false', () => {
    const parsed = parseFinalTargetsEnvelope(
      makeTargetsData([{ orgId: 9, deptPeriod: { id: 5, version: 2 } }])
    )
    expect(parsed.items).toHaveLength(1)
    const row = parsed.items[0]
    expect(row.orgId).toBe(9)
    expect(row.orgName).toBe('部门 9')
    expect(row.deptPeriod).toEqual({ id: 5, version: 2 })
    expect(row.stageState).toBe('')
    expect(row.draftRoot).toEqual({ exists: false, status: '', id: null })
    expect(row.currentDraft).toBeNull()
    expect(row.officialResult.exists).toBe(false)
    expect(row.writeWindow).toEqual({ saveLegal: false, submitLegal: false, blockedReason: null })
  })

  it('currentDraft：completeness 投影优先；缺投影回退 levelCode/comment 布尔；levelCode/comment String 化', () => {
    const withProjection = parseFinalTargetsEnvelope(makeTargetsData([makeTargetRow()])).items[0]
    expect(withProjection.currentDraft).not.toBeNull()
    expect(withProjection.currentDraft!.completeness).toEqual({
      levelComplete: true,
      commentComplete: false
    })

    const fallback = parseFinalTargetsEnvelope(
      makeTargetsData([
        makeTargetRow({
          currentDraft: { draftVersion: 8, levelCode: 5, comment: 'ok' }
        })
      ])
    ).items[0]
    expect(fallback.currentDraft!.completeness).toEqual({
      levelComplete: true,
      commentComplete: true
    })
    expect(fallback.currentDraft!.levelCode).toBe('5')
    expect(fallback.currentDraft!.comment).toBe('ok')
  })

  it('分页回退值：total=items.length、page=1、pageSize=20、hasNext=false', () => {
    const parsed = parseFinalTargetsEnvelope({ items: [makeTargetRow()] })
    expect(parsed.total).toBe(1)
    expect(parsed.page).toBe(1)
    expect(parsed.pageSize).toBe(20)
    expect(parsed.hasNext).toBe(false)
  })

  it.each([
    [null, '最终评定目标列表响应无效，请稍后重试'],
    [{}, '目标部门列表无效，请稍后重试'],
    [makeTargetsData([{ deptPeriod: { version: 1 } }]), '目标部门数据无效，缺少组织标识'],
    [
      makeTargetsData([makeTargetRow({ deptPeriod: { id: 1, version: 0 } })]),
      '目标部门缺少有效的版本标识'
    ],
    [
      makeTargetsData([makeTargetRow({ deptPeriod: { id: 1, version: 'x' } })]),
      '目标部门缺少有效的版本标识'
    ],
    [
      makeTargetsData([makeTargetRow({ currentDraft: { draftVersion: 0 } })]),
      '目标部门草稿版本标识无效'
    ]
  ])('fail-closed 校验：%# 抛「%s」', (data, message) => {
    expect(() => parseFinalTargetsEnvelope(asDirtyBackendPayload<FinalTargetsData>(data))).toThrow(
      message
    )
  })

  it('解析错误形状：name=FinalRatingResponseError、code=PERF_INTERNAL_ERROR', () => {
    const error = invalidFinalResponse('x')
    expect(error.name).toBe('FinalRatingResponseError')
    expect(error.code).toBe('PERF_INTERNAL_ERROR')
    expect(isPositiveInteger(3)).toBe(true)
    expect(isPositiveInteger(0)).toBe(false)
    expect(isPositiveInteger(1.5)).toBe(false)
  })
})

describe('finalRatingDraftModel parseFinalDraftEnvelope（详情解析）', () => {
  const targetRow = makeTargetRow()

  it('正常解析：currentDraft/completeness/gradeOptions 归一化', () => {
    const detail = parseFinalDraftEnvelope(makeDraftData(), targetRow)
    expect(detail.orgId).toBe(7)
    expect(detail.orgName).toBe('工程一部')
    expect(detail.deptPeriod.version).toBe(11)
    expect(detail.stageState).toBe('MUTUAL_CLOSED')
    expect(detail.currentDraft!.draftVersion).toBe(4)
    expect(detail.completeness).toEqual({ levelComplete: true, commentComplete: true })
    expect(detail.gradeOptions[0]).toEqual({
      code: 'A',
      name: '优秀',
      category: 'RANK',
      coefficient: '1.2',
      description: ''
    })
    expect(detail.mutualEvidenceSummary).toEqual({ submittedCards: [], missingSources: [] })
  })

  it('completeness 缺省回退 currentDraft 字段布尔；等级选项 coefficient 数字 String 化', () => {
    const detail = parseFinalDraftEnvelope(
      makeDraftData({
        completeness: undefined,
        gradeOptions: [{ code: 'C', coefficient: 0.9 }]
      })
    )
    expect(detail.completeness).toEqual({ levelComplete: true, commentComplete: true })
    expect(detail.gradeOptions[0]).toEqual({
      code: 'C',
      name: 'C',
      category: '',
      coefficient: '0.9',
      description: ''
    })
  })

  it('targetContext 合并：orgName/stageState/officialResult/writeWindow 优先取目标行，缺失回退详情自身', () => {
    const fromTarget = parseFinalDraftEnvelope(
      makeDraftData({
        officialResult: { exists: true, levelCode: 'Z' },
        writeWindow: { saveLegal: true }
      }),
      makeTargetRow({
        orgName: '目标行部门',
        stageState: 'MUTUAL_CLOSED',
        officialResult: { exists: false },
        writeWindow: { saveLegal: false, submitLegal: false, blockedReason: null }
      })
    )
    expect(fromTarget.orgName).toBe('目标行部门')
    expect(fromTarget.officialResult.exists).toBe(false)
    expect(fromTarget.writeWindow.saveLegal).toBe(false)

    const fromDetail = parseFinalDraftEnvelope(
      makeDraftData({
        orgId: 7,
        orgName: '详情部门',
        stageStatus: undefined,
        stageState: 'MUTUAL_CLOSED',
        officialResult: { exists: true, levelCode: 'B' },
        writeWindow: { saveLegal: true, submitLegal: true, blockedReason: null }
      }),
      null
    )
    expect(fromDetail.orgName).toBe('详情部门')
    expect(fromDetail.stageState).toBe('MUTUAL_CLOSED')
    expect(fromDetail.officialResult.exists).toBe(true)
    expect(fromDetail.writeWindow.saveLegal).toBe(true)
  })

  it('互评依据：submittedCards 具名映射；旧字段 items + evaluatorStaffName 回退；missingSources 缺省双空', () => {
    const detail = parseFinalDraftEnvelope(
      makeDraftData({
        mutualEvidenceSummary: {
          submittedCards: [
            {
              evaluatingOrgId: 2,
              evaluatorName: '李四',
              levelCode: 'A',
              comment: '支持',
              submittedAt: '2026-09-01'
            }
          ],
          missingSources: [{ evaluatingOrgId: 3, reason: '未报送' }]
        }
      })
    )
    expect(detail.mutualEvidenceSummary.submittedCards[0]).toEqual({
      evaluatingOrgId: 2,
      evaluatingOrgName: '',
      evaluatorStaffId: null,
      evaluatorName: '李四',
      batchState: '',
      levelCode: 'A',
      comment: '支持',
      submittedAt: '2026-09-01'
    })
    expect(detail.mutualEvidenceSummary.missingSources[0].reason).toBe('未报送')

    const legacy = parseFinalDraftEnvelope(
      makeDraftData({
        mutualEvidenceSummary: { items: [{ evaluatingOrgId: 4, evaluatorStaffName: '王五' }] }
      })
    )
    expect(legacy.mutualEvidenceSummary.submittedCards).toHaveLength(1)
    expect(legacy.mutualEvidenceSummary.submittedCards[0].evaluatorName).toBe('王五')

    const empty = parseFinalDraftEnvelope(makeDraftData({ mutualEvidenceSummary: null }))
    expect(empty.mutualEvidenceSummary).toEqual({ submittedCards: [], missingSources: [] })
  })

  it.each([
    [null, '部门评定详情响应无效，请稍后重试'],
    [makeDraftData({ deptPeriod: { version: 'x' } }), '评定详情缺少有效的部门版本标识'],
    [makeDraftData({ currentDraft: { draftVersion: -1 } }), '评定草稿版本标识无效'],
    [makeDraftData({ gradeOptions: [{ code: '' }] }), '评定等级选项无效'],
    [makeDraftData({ gradeOptions: [{ name: '无 code' }] }), '评定等级选项无效']
  ])('fail-closed 校验：%# 抛「%s」', (data, message) => {
    expect(() =>
      parseFinalDraftEnvelope(asDirtyBackendPayload<FinalDraftData>(data), targetRow)
    ).toThrow(message)
  })
})

describe('finalRatingGates 版本来源铁律（保存/提交负载装配）', () => {
  it('buildSaveDraftBody：expectedVersion=deptPeriod.version；levelCode/comment trim 后非空才携带；可同时缺省', () => {
    expect(buildSaveDraftBody(PERIOD, 11, ' A ', ' 意见 ')).toEqual({
      period: PERIOD,
      expectedVersion: 11,
      levelCode: 'A',
      comment: '意见'
    })
    expect(buildSaveDraftBody(PERIOD, 11, '  ', null)).toEqual({
      period: PERIOD,
      expectedVersion: 11
    })
    expect(buildSaveDraftBody(PERIOD, 11, null, undefined)).toEqual({
      period: PERIOD,
      expectedVersion: 11
    })
    // 绝不携带 levelCode/comment 之外的客户端派生字段
    const body = buildSaveDraftBody(PERIOD, 11, 'A', 'c')
    expect(Object.keys(body).sort()).toEqual(['comment', 'expectedVersion', 'levelCode', 'period'])
  })

  it('buildSubmitFinalBody：draftVersion/expectedVersion/confirm:true 原样装配', () => {
    expect(buildSubmitFinalBody(PERIOD, 4, 11)).toEqual({
      period: PERIOD,
      draftVersion: 4,
      expectedVersion: 11,
      confirm: true
    })
  })

  it.each([
    [
      () => buildSaveDraftBody(null, 11, null, null),
      '保存草稿需要显式考核周期 (periodType, periodKey)'
    ],
    [
      () => buildSaveDraftBody({ periodType: '', periodKey: '2026-09' }, 11, null, null),
      '保存草稿需要显式考核周期 (periodType, periodKey)'
    ],
    [
      () => buildSaveDraftBody(PERIOD, 0, null, null),
      '保存草稿需要有效的正整数部门周期版本 (deptPeriod.version)'
    ],
    [
      () => buildSaveDraftBody(PERIOD, 2.5, null, null),
      '保存草稿需要有效的正整数部门周期版本 (deptPeriod.version)'
    ],
    [
      () => buildSubmitFinalBody(null, 4, 11),
      '提交正式结果需要显式考核周期 (periodType, periodKey)'
    ],
    [
      () => buildSubmitFinalBody(PERIOD, null, 11),
      '提交正式结果需要有效的正整数草稿版本 (draftVersion)'
    ],
    [
      () => buildSubmitFinalBody(PERIOD, 4, 0),
      '提交正式结果需要有效的正整数部门周期版本 (deptPeriod.version)'
    ]
  ])('前置校验拦截：%# 抛「%s」', (fn, message) => {
    expect(fn).toThrow(message)
  })
})

describe('finalRatingGates 草稿完整性与只读判定', () => {
  it('isDraftComplete：completeness 投影优先，回退本地 trim 校验', () => {
    expect(
      isDraftComplete({
        completeness: { levelComplete: true, commentComplete: false },
        levelCode: 'A',
        comment: 'x'
      })
    ).toBe(false)
    expect(
      isDraftComplete({
        completeness: { levelComplete: true, commentComplete: true },
        levelCode: null,
        comment: null
      })
    ).toBe(true)
    expect(isDraftComplete({ levelCode: ' A ', comment: '  x ' })).toBe(true)
    expect(isDraftComplete({ levelCode: 'A', comment: '   ' })).toBe(false)
    expect(isDraftComplete(null)).toBe(false)
    expect(isDraftInputComplete('A', 'b')).toBe(true)
    expect(isDraftInputComplete('', 'b')).toBe(false)
  })

  it('isTargetReadOnly：canSave=false / 正式结果 / 非 MUTUAL_CLOSED / PERF_ALREADY_COMPLETED / 双 legal=false 任一命中即只读', () => {
    const writable = makeTargetRow()
    expect(isTargetReadOnly(writable, true)).toBe(false)
    expect(isTargetReadOnly(writable, false)).toBe(true)
    expect(isTargetReadOnly(null, true)).toBe(true)
    expect(isTargetReadOnly(makeTargetRow({ officialResult: { exists: true } }), true)).toBe(true)
    expect(isTargetReadOnly(makeTargetRow({ stageState: 'MUTUAL_OPEN' }), true)).toBe(true)
    expect(
      isTargetReadOnly(
        makeTargetRow({
          writeWindow: {
            saveLegal: true,
            submitLegal: true,
            blockedReason: 'PERF_ALREADY_COMPLETED'
          }
        }),
        true
      )
    ).toBe(true)
    expect(
      isTargetReadOnly(
        makeTargetRow({
          writeWindow: { saveLegal: false, submitLegal: false, blockedReason: null }
        }),
        true
      )
    ).toBe(true)
    // 空串 stageState 视为「未标注」，不触发只读；writeWindow 缺省全关触发只读
    expect(isTargetReadOnly(makeTargetRow({ stageState: '' }), true)).toBe(false)
  })

  it('canSaveDraftNow：canSave/busy/official/阶段/PERF_ALREADY_COMPLETED/period/saveLegal 门', () => {
    const target = makeTargetRow()
    expect(canSaveDraftNow(target, true, PERIOD, false)).toBe(true)
    expect(canSaveDraftNow(target, false, PERIOD, false)).toBe(false)
    expect(canSaveDraftNow(target, true, PERIOD, true)).toBe(false)
    expect(
      canSaveDraftNow(makeTargetRow({ officialResult: { exists: true } }), true, PERIOD, false)
    ).toBe(false)
    expect(canSaveDraftNow(makeTargetRow({ stageState: 'MUTUAL_OPEN' }), true, PERIOD, false)).toBe(
      false
    )
    expect(canSaveDraftNow(target, true, null, false)).toBe(false)
    expect(canSaveDraftNow(target, true, { periodType: 'MONTHLY', periodKey: '' }, false)).toBe(
      false
    )
    expect(
      canSaveDraftNow(
        makeTargetRow({
          writeWindow: { saveLegal: false, submitLegal: true, blockedReason: null }
        }),
        true,
        PERIOD,
        false
      )
    ).toBe(false)
  })

  it('canSubmitFinalNow：非 dirty + draftVersion 正整数 + 草稿完整（投影优先、trim 回退）', () => {
    const target = makeTargetRow()
    const completeDraft = { draftVersion: 4, levelCode: 'A', comment: 'ok' }
    expect(canSubmitFinalNow(target, true, PERIOD, false, false, completeDraft)).toBe(true)
    expect(canSubmitFinalNow(target, true, PERIOD, true, false, completeDraft)).toBe(false)
    expect(canSubmitFinalNow(target, true, PERIOD, false, true, completeDraft)).toBe(false)
    expect(canSubmitFinalNow(target, false, PERIOD, false, false, completeDraft)).toBe(false)
    expect(
      canSubmitFinalNow(target, true, PERIOD, false, false, {
        draftVersion: 0,
        levelCode: 'A',
        comment: 'ok'
      })
    ).toBe(false)
    expect(canSubmitFinalNow(target, true, PERIOD, false, false, null)).toBe(false)
    expect(
      canSubmitFinalNow(
        makeTargetRow({
          writeWindow: { saveLegal: true, submitLegal: false, blockedReason: null }
        }),
        true,
        PERIOD,
        false,
        false,
        completeDraft
      )
    ).toBe(false)
    // 空白草稿不可提交；旧 :477 为 OR 语义：投影不完整但本地输入完整仍放行
    expect(
      canSubmitFinalNow(target, true, PERIOD, false, false, {
        draftVersion: 4,
        levelCode: '',
        comment: ''
      })
    ).toBe(false)
    expect(
      canSubmitFinalNow(target, true, PERIOD, false, false, {
        draftVersion: 4,
        completeness: { levelComplete: false, commentComplete: false },
        levelCode: 'A',
        comment: 'ok'
      })
    ).toBe(true)
  })
})

describe('finalRatingGates 目标行状态标签', () => {
  it('targetStatusLabel/tagType：已评定(success)/草稿(完整|未完整)(warning)/未评定(info)/未知(info)', () => {
    expect(targetStatusLabel(makeTargetRow({ officialResult: { exists: true } }))).toBe('已评定')
    expect(targetStatusTagType(makeTargetRow({ officialResult: { exists: true } }))).toBe('success')

    expect(targetStatusLabel(makeTargetRow())).toBe('草稿(未完整)')
    expect(
      targetStatusLabel(
        makeTargetRow({
          currentDraft: {
            draftVersion: 4,
            completeness: { levelComplete: true, commentComplete: true }
          }
        })
      )
    ).toBe('草稿(完整)')
    expect(targetStatusTagType(makeTargetRow())).toBe('warning')

    expect(
      targetStatusLabel(makeTargetRow({ draftRoot: { exists: false, status: '', id: null } }))
    ).toBe('未评定')
    expect(
      targetStatusTagType(makeTargetRow({ draftRoot: { exists: false, status: '', id: null } }))
    ).toBe('info')
    expect(targetStatusLabel(null)).toBe('未知')
    expect(targetStatusTagType(null)).toBe('info')
  })

  it('isTargetOfficial + STAGE_STATES 常量', () => {
    expect(isTargetOfficial(makeTargetRow({ officialResult: { exists: true } }))).toBe(true)
    expect(isTargetOfficial(makeTargetRow())).toBe(false)
    expect(isTargetOfficial(null)).toBe(false)
    expect(STAGE_STATES.MUTUAL_CLOSED).toBe('MUTUAL_CLOSED')
  })
})

describe('finalRatingGates 等级选项文案（仅展示不计算）', () => {
  it('formatGradeOptionLabel：name||code + 系数按字符串展示', () => {
    expect(
      formatGradeOptionLabel({
        code: 'A',
        name: '优秀',
        category: '',
        coefficient: '1.2',
        description: ''
      })
    ).toBe('优秀 (系数: 1.2)')
    expect(
      formatGradeOptionLabel({
        code: 'B',
        name: '',
        category: '',
        coefficient: '',
        description: ''
      })
    ).toBe('B')
    expect(
      formatGradeOptionLabel({
        code: 'C',
        name: '合格',
        category: '',
        coefficient: '',
        description: ''
      })
    ).toBe('合格')
    expect(formatGradeOptionLabel(null)).toBe('')
  })
})

describe('finalRatingErrors 失败归一化（BusinessError 解 raw 适配）', () => {
  /** 新 core 业务失败形状：BusinessError{code:数值, message, raw=保留 Result} */
  function businessReject(reasonCode: string): BusinessError {
    return new BusinessError(-1, '业务失败', {
      code: -1,
      message: '业务失败',
      data: { reasonCode: reasonCode, details: [] }
    })
  }

  it('业务失败：解 raw 后为数值 code Result，谓词按 reasonCode 分类且不判未知', () => {
    const stale = businessReject('PERF_STALE_VERSION')
    const preserved = preservedResultOf(stale)
    expect(preserved).toBe(stale.raw)
    expect(isUnknownFinalResult(stale)).toBe(false)
    expect(reasonOf(preserved)).toBe('PERF_STALE_VERSION')
    expect(isStaleVersionError(preserved)).toBe(true)
    expect(isConcurrentUpdateError(businessReject('PERF_CONCURRENT_UPDATE').raw)).toBe(true)
    expect(isPermissionError(businessReject('PERF_FORBIDDEN').raw)).toBe(true)
  })

  it('传输/HTTP 失败：raw 为 axios 错误等非数值 code 对象 → 判未知（冻结入口）', () => {
    const transport = new BusinessError(-1, '网络中断', {
      code: 'ERR_BAD_RESPONSE',
      message: 'Request failed'
    })
    expect(isUnknownFinalResult(transport)).toBe(true)
    expect(isUnknownFinalResult(new BusinessError(502, '网关错误', 'Bad Gateway'))).toBe(true)
    expect(isUnknownFinalResult(new Error('无 code 裸错误'))).toBe(true)
    expect(isUnknownFinalResult('字符串 rejection')).toBe(true)
    expect(reasonOf(transport)).toBeNull()
  })

  it('api 层本地守卫错误：无 raw 键原样透传，自带数值 code 与 .data 判已知', () => {
    const guard = Object.assign(new Error('最终评定目标分页响应无效'), {
      code: -1,
      data: { reasonCode: 'PERF_INTERNAL_ERROR', details: [] }
    }) as Error & { code: number; data: { reasonCode: string } }
    expect(preservedResultOf(guard)).toBe(guard)
    expect(isUnknownFinalResult(guard)).toBe(false)
    expect(reasonOf(guard)).toBe('PERF_INTERNAL_ERROR')
  })

  it('P1-5 防回归：normalizeOfficialResult 对 Jackson2Object 空串 "" 的 deptResultVersion 归一为 null', () => {
    const normalized = normalizeOfficialResult({
      exists: false,
      status: '',
      deptResultVersion: '',
      levelCode: '',
      comment: ''
    })
    expect(normalized.deptResultVersion).toBeNull()
    expect(normalized.levelCode).toBeNull()
    expect(normalized.comment).toBeNull()
  })
})
