/**
 * T-0039 部门正式结果 —— model / command 纯函数单测
 * 对照旧 officialResultModel.js（只读参照 76d3468 基准）行为面：
 * 信封防御解析、等级选项抽取、预览信封解析（previewAuthority 两形态）、
 * 预览/执行命令体构建（expectedVersion 唯一来源、previewAuthority={ref}）、
 * pathResultVersion 一致性、canPreview/canExecute 开关、版本陈旧族分类、
 * 预览请求上下文绑定与页面一致性校验。
 */
import { describe, expect, it } from 'vitest'
import type { CorrectionPreviewData, OfficialResultsData } from '@/api/performance-v2-eval'
import { asDirtyBackendPayload } from '../../../helpers'
import {
  findOfficialItem,
  formatGradeOptionLabel,
  formatPeriodLabel,
  parseGradeOptionsFromDraftEnvelope,
  parseOfficialResultsEnvelope,
  parsePreviewEnvelope,
  type OfficialItemRow,
  type ParsedPreview
} from '@/modules/performance-v2-eval/composables/officialResultModel'
import {
  buildExecuteBody,
  buildPreviewBody,
  buildPreviewRequestContext,
  canExecuteNow,
  canPreviewNow,
  executeBodyHasDerivedField,
  isCorrectionStaleError,
  isCorrectionInputComplete,
  isUnknownOfficialResult,
  pathResultVersionMatchesPreview,
  preservedResultOf,
  previewBodyHasDerivedField,
  previewRequestMatchesPage
} from '@/modules/performance-v2-eval/composables/officialResultCommand'

const PERIOD = { periodType: 'MONTHLY', periodKey: '2026-09' }

/** 通用执行可用的预览载荷（executable + 授权 + 版本一致） */
function fullPreview(sourceResultVersion = 7, deptPeriodVersion: number | null = 42) {
  return parsePreviewEnvelope({
    executable: true,
    reasonCode: null,
    sourceVersions: {
      deptPeriodVersion: deptPeriodVersion,
      sourceResultVersion: sourceResultVersion,
      streakVersion: 3,
      affectedEmployeeResultVersions: [{ staffId: 1, version: 2 }]
    },
    affectedSet: { affectedCount: 5 },
    publicationGroups: [{ id: 1 }],
    confirmations: [{ id: 2 }, { id: 3 }],
    hardLockConflictSummary: { lockedCount: 1, anyLocked: true },
    previewAuthority: { ref: 'auth-ref-1', action: 'execute', expiresAt: '2026-09-30' },
    safePostStateSummary: {
      nextDeptResultVersion: 8,
      streakAfter: { category: 'A', streakCount: 4 },
      affectedEmployeeCount: 5
    }
  })
}

function officialRow(overrides: Partial<OfficialItemRow> = {}): OfficialItemRow {
  return {
    orgId: 101,
    orgName: '工程一部',
    levelCode: 'A',
    levelName: '优秀',
    rawCoefficient: '1.2',
    category: '施工',
    streakCount: 3,
    comment: '表现优异',
    status: 'EFFECTIVE',
    deptResultVersion: 7,
    versionNo: 2,
    mutualEvidence: { submittedCards: [], missingSources: [] },
    ...overrides
  }
}

describe('parseOfficialResultsEnvelope：列表信封防御解析', () => {
  it('正常解析：字段字符串化、orgName 兜底、mutualEvidence 规范化', () => {
    const parsed = parseOfficialResultsEnvelope({
      items: [
        {
          orgId: 101,
          levelCode: 5,
          rawCoefficient: 1.2,
          streakCount: null,
          deptResultVersion: 7,
          mutualEvidence: {
            submittedCards: [
              {
                evaluatingOrgId: 202,
                evaluatingOrgName: '工程二部',
                evaluatorName: '李四',
                levelCode: 9,
                comment: '同意'
              }
            ],
            missingSources: [{ evaluatingOrgId: 303 }]
          }
        }
      ],
      total: 1,
      page: 1,
      pageSize: 50,
      hasNext: false
    })
    const row = parsed.items[0]
    expect(row.orgName).toBe('部门 101')
    expect(row.levelCode).toBe('5')
    expect(row.rawCoefficient).toBe('1.2')
    expect(row.streakCount).toBeNull()
    expect(row.status).toBe('')
    expect(row.mutualEvidence.submittedCards[0].levelCode).toBe('9')
    expect(row.mutualEvidence.missingSources[0].evaluatingOrgName).toBe('')
    expect(parsed.hasNext).toBe(false)
  })

  it('orgId 非数字 / deptResultVersion 非正整数时整响应报错', () => {
    expect(() =>
      parseOfficialResultsEnvelope(
        asDirtyBackendPayload<OfficialResultsData>({
          items: [{ orgId: '101', deptResultVersion: 7 }]
        })
      )
    ).toThrow('正式结果缺少组织标识')
    expect(() =>
      parseOfficialResultsEnvelope({ items: [{ orgId: 101, deptResultVersion: 0 }] })
    ).toThrow('正式结果缺少有效的 deptResultVersion')
    expect(() =>
      parseOfficialResultsEnvelope({ items: [{ orgId: 101, deptResultVersion: 1.5 }] })
    ).toThrow('正式结果缺少有效的 deptResultVersion')
  })

  it('items 非数组 / 响应非对象报错；total/page/pageSize 缺省回退', () => {
    expect(() =>
      parseOfficialResultsEnvelope(asDirtyBackendPayload<OfficialResultsData>({}))
    ).toThrow('正式部门结果列表无效')
    expect(() =>
      parseOfficialResultsEnvelope(asDirtyBackendPayload<OfficialResultsData>(null))
    ).toThrow('正式部门结果列表响应无效')
    const parsed = parseOfficialResultsEnvelope({ items: [] })
    expect(parsed).toEqual({ items: [], total: 0, page: 1, pageSize: 20, hasNext: false })
  })
})

describe('parseGradeOptionsFromDraftEnvelope：等级选项抽取', () => {
  it('gradeOptions 缺失或非数组返回 []', () => {
    expect(parseGradeOptionsFromDraftEnvelope({})).toEqual([])
    expect(parseGradeOptionsFromDraftEnvelope({ gradeOptions: 'x' })).toEqual([])
  })

  it('映射字段并字符串化系数；code 非空字符串校验', () => {
    const options = parseGradeOptionsFromDraftEnvelope({
      gradeOptions: [
        { code: 'A', name: '优秀', category: '施工', coefficient: 1.2, description: '好' },
        { code: 'B', coefficient: 0 }
      ]
    })
    expect(options).toEqual([
      { code: 'A', name: '优秀', category: '施工', coefficient: '1.2', description: '好' },
      { code: 'B', name: 'B', category: '', coefficient: '0', description: '' }
    ])
    expect(() => parseGradeOptionsFromDraftEnvelope({ gradeOptions: [{ code: '' }] })).toThrow(
      '评定等级选项无效'
    )
    expect(() => parseGradeOptionsFromDraftEnvelope({ gradeOptions: [null] })).toThrow(
      '评定等级选项无效'
    )
  })
})

describe('parsePreviewEnvelope：预览信封解析', () => {
  it('executable 严格 === true；缺省子对象退化为零值', () => {
    const parsed = parsePreviewEnvelope({})
    expect(parsed.executable).toBe(false)
    expect(parsed.reasonCode).toBeNull()
    expect(parsed.sourceVersions).toEqual({
      deptPeriodVersion: null,
      sourceResultVersion: null,
      streakVersion: null,
      affectedEmployeeResultVersions: []
    })
    expect(parsed.affectedSet).toEqual({
      affectedCount: 0,
      affectedSetHash: '',
      staffIds: [],
      resultIds: []
    })
    expect(parsed.hardLockConflictSummary).toEqual({
      lockedCount: 0,
      lockedStaffIds: [],
      anyLocked: false
    })
    expect(parsed.previewAuthority).toEqual({ ref: null, action: '', expiresAt: null })
    expect(parsed.safePostStateSummary).toEqual({
      nextDeptResultVersion: null,
      streakAfter: null,
      affectedEmployeeCount: 0,
      invalidatedConfirmationCount: 0,
      publicationGroupsReopenedCount: 0
    })
    expect(parsed.publicationGroups).toEqual([])
    expect(parsed.confirmations).toEqual([])
  })

  it('previewAuthority 兼容字符串与对象两种形态；streakAfter 原样保留', () => {
    const asString = parsePreviewEnvelope({ previewAuthority: ' raw-ref ' })
    expect(asString.previewAuthority).toEqual({ ref: ' raw-ref ', action: '', expiresAt: null })
    const parsed = fullPreview()
    expect(parsed.previewAuthority).toEqual({
      ref: 'auth-ref-1',
      action: 'execute',
      expiresAt: '2026-09-30'
    })
    expect(parsed.safePostStateSummary.streakAfter).toEqual({ category: 'A', streakCount: 4 })
  })

  it('响应非对象报错', () => {
    expect(() => parsePreviewEnvelope(asDirtyBackendPayload<CorrectionPreviewData>(null))).toThrow(
      '更正预览响应无效'
    )
  })
})

describe('buildPreviewBody：预览命令体恰为 {commandDraft}', () => {
  it('三输入 trim 后组装，结构恰为 commandDraft 四字段', () => {
    const body = buildPreviewBody(PERIOD, ' A ', ' 评语 ', ' 原因 ')
    expect(body).toEqual({
      commandDraft: {
        period: { periodType: 'MONTHLY', periodKey: '2026-09' },
        newLevelCode: 'A',
        newComment: '评语',
        reason: '原因'
      }
    })
    expect(Object.keys(body)).toEqual(['commandDraft'])
    expect(Object.keys(body.commandDraft)).toEqual([
      'period',
      'newLevelCode',
      'newComment',
      'reason'
    ])
  })

  it('校验顺序：周期缺失 → 等级空 → 评语空 → 原因空（trim 后非空判定）', () => {
    expect(() => buildPreviewBody(null, 'A', 'c', 'r')).toThrow('更正预览需要显式考核周期')
    expect(() => buildPreviewBody(PERIOD, '  ', 'c', 'r')).toThrow('请选择新的评定等级')
    expect(() => buildPreviewBody(PERIOD, 'A', '', 'r')).toThrow('请填写新的评定评语')
    expect(() => buildPreviewBody(PERIOD, 'A', 'c', '  ')).toThrow('请填写更正原因')
    try {
      buildPreviewBody(PERIOD, '', '', '')
    } catch (error) {
      expect((error as Error & { code: string }).code).toBe('PERF_LEVEL_INVALID')
    }
  })

  it('isCorrectionInputComplete 与 trimNonblank 口径一致', () => {
    expect(isCorrectionInputComplete('A', 'c', 'r')).toBe(true)
    expect(isCorrectionInputComplete(' ', 'c', 'r')).toBe(false)
    expect(isCorrectionInputComplete('A', 'c', null)).toBe(false)
  })
})

describe('buildExecuteBody：执行命令体与授权引用', () => {
  it('expectedVersion 唯一来源 = preview.sourceVersions.deptPeriodVersion，previewAuthority = {ref}', () => {
    const preview = fullPreview(7, 42)
    const body = buildExecuteBody(PERIOD, 'A', '评语', '原因', preview)
    expect(body).toEqual({
      period: { periodType: 'MONTHLY', periodKey: '2026-09' },
      newLevelCode: 'A',
      newComment: '评语',
      reason: '原因',
      expectedVersion: 42,
      previewAuthority: { ref: 'auth-ref-1' }
    })
    // streakVersion 与受影响员工版本绝不外发
    expect(Object.keys(body)).toEqual([
      'period',
      'newLevelCode',
      'newComment',
      'reason',
      'expectedVersion',
      'previewAuthority'
    ])
    expect(JSON.stringify(body)).not.toContain('streakVersion')
    expect(JSON.stringify(body)).not.toContain('affectedEmployeeResultVersions')
  })

  it('previewAuthority 为字符串形态时取 trim 后 ref', () => {
    const preview = asDirtyBackendPayload<ParsedPreview>({
      ...fullPreview(),
      previewAuthority: ' str-ref '
    })
    const body = buildExecuteBody(PERIOD, 'A', '评语', '原因', preview)
    expect(body.previewAuthority).toEqual({ ref: 'str-ref' })
  })

  it('preview 非可执行抛 PERF_CONFIG_STATE_INVALID', () => {
    const preview = fullPreview()
    preview.executable = false
    try {
      buildExecuteBody(PERIOD, 'A', '评语', '原因', preview)
      expect.unreachable()
    } catch (error) {
      expect((error as Error & { code: string }).code).toBe('PERF_CONFIG_STATE_INVALID')
    }
    expect(() => buildExecuteBody(PERIOD, 'A', '评语', '原因', null)).toThrow('预览不可执行')
  })

  it('deptPeriodVersion 非正整数抛 PERF_EXPECTED_VERSION_REQUIRED', () => {
    const preview = fullPreview(7, 0)
    try {
      buildExecuteBody(PERIOD, 'A', '评语', '原因', preview)
      expect.unreachable()
    } catch (error) {
      expect((error as Error & { code: string }).code).toBe('PERF_EXPECTED_VERSION_REQUIRED')
    }
  })

  it('缺预览授权 ref 抛 PERF_PREVIEW_STALE', () => {
    const preview = fullPreview()
    preview.previewAuthority.ref = null
    try {
      buildExecuteBody(PERIOD, 'A', '评语', '原因', preview)
      expect.unreachable()
    } catch (error) {
      expect((error as Error & { code: string }).code).toBe('PERF_PREVIEW_STALE')
    }
  })
})

describe('pathResultVersionMatchesPreview：路径版本一致性', () => {
  it('item.deptResultVersion === preview.sourceVersions.sourceResultVersion 才为真', () => {
    const item = officialRow({ deptResultVersion: 7 })
    expect(pathResultVersionMatchesPreview(item, fullPreview(7))).toBe(true)
    expect(pathResultVersionMatchesPreview(item, fullPreview(8))).toBe(false)
    expect(pathResultVersionMatchesPreview(null, fullPreview())).toBe(false)
  })
})

describe('canPreviewNow / canExecuteNow：按钮开关', () => {
  const period = { periodType: 'MONTHLY' as string | null, periodKey: '2026-09' as string | null }

  it('canPreviewNow：权限/忙碌/条目/周期/三输入逐项把关', () => {
    const item = officialRow()
    expect(canPreviewNow(item, true, period, false, 'A', 'c', 'r')).toBe(true)
    expect(canPreviewNow(item, false, period, false, 'A', 'c', 'r')).toBe(false)
    expect(canPreviewNow(item, true, period, true, 'A', 'c', 'r')).toBe(false)
    expect(canPreviewNow(null, true, period, false, 'A', 'c', 'r')).toBe(false)
    expect(canPreviewNow(officialRow({ orgId: 0 }), true, period, false, 'A', 'c', 'r')).toBe(false)
    expect(
      canPreviewNow(item, true, { periodType: null, periodKey: null }, false, 'A', 'c', 'r')
    ).toBe(false)
    expect(canPreviewNow(item, true, period, false, ' ', 'c', 'r')).toBe(false)
  })

  it('canExecuteNow：预览可点之外要求 executable/ref/deptPeriodVersion/路径一致性', () => {
    const item = officialRow({ deptResultVersion: 7 })
    const busy = false
    expect(canExecuteNow(item, true, period, busy, 'A', 'c', 'r', fullPreview(7))).toBe(true)
    expect(canExecuteNow(item, true, period, busy, 'A', 'c', 'r', fullPreview(8))).toBe(false)
    const notExecutable = fullPreview(7)
    notExecutable.executable = false
    expect(canExecuteNow(item, true, period, busy, 'A', 'c', 'r', notExecutable)).toBe(false)
    const noRef = fullPreview(7)
    noRef.previewAuthority.ref = ''
    expect(canExecuteNow(item, true, period, busy, 'A', 'c', 'r', noRef)).toBe(false)
    const noVersion = fullPreview(7, null)
    expect(canExecuteNow(item, true, period, busy, 'A', 'c', 'r', noVersion)).toBe(false)
    expect(canExecuteNow(item, true, period, busy, 'A', 'c', 'r', null)).toBe(false)
  })
})

describe('isCorrectionStaleError：版本陈旧族分类', () => {
  function failedResult(reasonCode: string) {
    return { code: -1, message: '后端文案', data: { reasonCode: reasonCode, details: [] } }
  }
  /** 真实 @/core/http 业务失败形状：BusinessError{code,message,raw=Result} */
  function businessError(reasonCode: string) {
    const raw = failedResult(reasonCode)
    return { code: -1, message: raw.message, name: 'BusinessError', raw: raw }
  }
  it('四个家族码命中', () => {
    expect(isCorrectionStaleError(failedResult('PERF_STALE_VERSION'))).toBe(true)
    expect(isCorrectionStaleError(failedResult('PERF_CONCURRENT_UPDATE'))).toBe(true)
    expect(isCorrectionStaleError(failedResult('PERF_PREVIEW_STALE'))).toBe(true)
    expect(isCorrectionStaleError(failedResult('PERF_PREVIEW_EXPIRED'))).toBe(true)
  })
  it('非家族码 / 无 reason / 传输字符串不命中', () => {
    expect(isCorrectionStaleError(failedResult('PERF_FORBIDDEN'))).toBe(false)
    expect(isCorrectionStaleError(failedResult('PERF_PREVIEW_EXPIRE'))).toBe(false)
    expect(isCorrectionStaleError({ code: -1, message: 'x', data: {} })).toBe(false)
    expect(isCorrectionStaleError('network error')).toBe(false)
    expect(isCorrectionStaleError(null)).toBe(false)
  })
  it('新 core BusinessError 形状经 preservedResultOf 解 raw 后命中（复核修正项）', () => {
    expect(isCorrectionStaleError(businessError('PERF_PREVIEW_EXPIRED'))).toBe(true)
    expect(isCorrectionStaleError(businessError('PERF_FORBIDDEN'))).toBe(false)
    expect(preservedResultOf(businessError('PERF_STALE_VERSION'))).toEqual(
      failedResult('PERF_STALE_VERSION')
    )
    expect(preservedResultOf({ code: -1, data: { reasonCode: 'X' } })).toEqual({
      code: -1,
      data: { reasonCode: 'X' }
    })
  })
})

describe('isUnknownOfficialResult：未知传输结果判别（经解 raw 适配）', () => {
  /** 真实 @/core/http 传输/HTTP 失败形状：raw 为 axios 错误等非 Result 对象 */
  function transportError(rawMessage: string) {
    return {
      code: -1,
      message: 'Network Error',
      name: 'BusinessError',
      raw: new Error(rawMessage)
    }
  }
  it('传输失败（raw 非数值 code Result）判未知 → 冻结', () => {
    expect(isUnknownOfficialResult(transportError('network down'))).toBe(true)
    expect(isUnknownOfficialResult('raw network error')).toBe(true)
    expect(isUnknownOfficialResult(null)).toBe(true)
  })
  it('业务失败（raw 为数值 code Result）与本地守卫错误不判未知', () => {
    expect(
      isUnknownOfficialResult({
        code: -1,
        message: 'x',
        name: 'BusinessError',
        raw: { code: -1, message: 'x', data: { reasonCode: 'PERF_FORBIDDEN' } }
      })
    ).toBe(false)
    // 本地守卫错误无 raw、自带数值 code（api 层 localGuardError），原样透传
    expect(
      isUnknownOfficialResult({ code: -1, data: { reasonCode: 'PERF_PERIOD_SELECTOR_INVALID' } })
    ).toBe(false)
  })
})

describe('buildPreviewRequestContext / previewRequestMatchesPage', () => {
  const item = officialRow()

  it('上下文绑定周期 + orgId + deptResultVersion + commandDraft', () => {
    const body = buildPreviewBody(PERIOD, 'A', 'c', 'r')
    const ctx = buildPreviewRequestContext(PERIOD, item, body.commandDraft)
    expect(ctx).toEqual({
      periodType: 'MONTHLY',
      periodKey: '2026-09',
      orgId: 101,
      deptResultVersion: 7,
      commandDraft: {
        period: PERIOD,
        newLevelCode: 'A',
        newComment: 'c',
        reason: 'r'
      }
    })
    expect(buildPreviewRequestContext(null, item, body.commandDraft)).toBeNull()
  })

  it('页面一致：周期/orgId/版本/草稿全等才为真；输入变化后不再匹配', () => {
    const ctx = buildPreviewRequestContext(
      PERIOD,
      item,
      buildPreviewBody(PERIOD, 'A', 'c', 'r').commandDraft
    )
    expect(previewRequestMatchesPage(ctx, PERIOD, item, 'A', 'c', 'r')).toBe(true)
    expect(previewRequestMatchesPage(ctx, PERIOD, item, 'B', 'c', 'r')).toBe(false)
    expect(previewRequestMatchesPage(ctx, PERIOD, item, ' ', 'c', 'r')).toBe(false)
    expect(
      previewRequestMatchesPage(
        ctx,
        { periodType: 'MONTHLY', periodKey: '2026-10' },
        item,
        'A',
        'c',
        'r'
      )
    ).toBe(false)
    const otherItem = officialRow({ deptResultVersion: 8 })
    expect(previewRequestMatchesPage(ctx, PERIOD, otherItem, 'A', 'c', 'r')).toBe(false)
    expect(previewRequestMatchesPage(null, PERIOD, item, 'A', 'c', 'r')).toBe(false)
  })
})

describe('findOfficialItem / formatPeriodLabel / formatGradeOptionLabel / derived 黑名单', () => {
  it('按 orgId 查找条目', () => {
    const items = [officialRow({ orgId: 1 }), officialRow({ orgId: 2 })]
    expect(findOfficialItem(items, 2)?.orgId).toBe(2)
    expect(findOfficialItem(items, 3)).toBeNull()
    expect(findOfficialItem(null, 1)).toBeNull()
    expect(findOfficialItem(items, null)).toBeNull()
  })

  it('formatPeriodLabel：label 优先，MONTHLY/QUARTERLY 后缀，否则裸 periodKey', () => {
    expect(
      formatPeriodLabel({ label: '2026年9月', periodType: 'MONTHLY', periodKey: '2026-09' })
    ).toBe('2026年9月')
    expect(formatPeriodLabel({ periodType: 'MONTHLY', periodKey: '2026-09' })).toBe(
      '2026-09 (月度)'
    )
    expect(formatPeriodLabel({ periodType: 'QUARTERLY', periodKey: '2026-Q3' })).toBe(
      '2026-Q3 (季度)'
    )
    expect(formatPeriodLabel({ periodType: 'WEEKLY', periodKey: 'W3' })).toBe('W3')
    expect(formatPeriodLabel(null)).toBe('')
  })

  it('formatGradeOptionLabel：name||code，coefficient 真值才追加（旧样保真：parse 后 "0" 为真值字符串，仍显示）', () => {
    expect(
      formatGradeOptionLabel({
        code: 'A',
        name: '优秀',
        category: '',
        coefficient: '',
        description: ''
      })
    ).toBe('优秀')
    expect(
      formatGradeOptionLabel({
        code: 'B',
        name: '',
        category: '',
        coefficient: '1.2',
        description: ''
      })
    ).toBe('B (系数: 1.2)')
    // 旧 OR.vue:533 为真值判断：parse 层已字符串化，"0" 为非空字符串即显示
    // （核对表「疑似旧问题」已登记该边缘不一致，迁移保真不擅改）
    expect(
      formatGradeOptionLabel({
        code: 'C',
        name: '',
        category: '',
        coefficient: '0',
        description: ''
      })
    ).toBe('C (系数: 0)')
    expect(
      formatGradeOptionLabel({
        code: 'D',
        name: '',
        category: '',
        coefficient: '',
        description: ''
      })
    ).toBe('D')
    expect(formatGradeOptionLabel(null)).toBe('')
  })

  it('formatPeriodLabel：委托共享 formatPeriodSuffixLabel，空周期绝不输出 "undefined"', () => {
    expect(formatPeriodLabel({ periodType: 'MONTHLY', periodKey: '2026-09' })).toBe(
      '2026-09 (月度)'
    )
    expect(formatPeriodLabel({ periodType: 'QUARTERLY', periodKey: '2026-Q3' })).toBe(
      '2026-Q3 (季度)'
    )
    expect(formatPeriodLabel({ periodType: 'MONTHLY' })).toBe('')
    expect(formatPeriodLabel({ periodType: 'MONTHLY', periodKey: '' })).toBe('')
    expect(formatPeriodLabel({})).toBe('')
    expect(formatPeriodLabel(null)).toBe('')
  })

  it('derived 黑名单防御：命令体不含推导字段', () => {
    expect(previewBodyHasDerivedField({ commandDraft: { staffId: 1 } })).toBe(true)
    expect(previewBodyHasDerivedField(buildPreviewBody(PERIOD, 'A', 'c', 'r'))).toBe(false)
    expect(executeBodyHasDerivedField({ expectedVersion: 1, coefficient: 2 })).toBe(true)
    expect(previewBodyHasDerivedField(null)).toBe(false)
    expect(executeBodyHasDerivedField('x')).toBe(false)
  })
})
