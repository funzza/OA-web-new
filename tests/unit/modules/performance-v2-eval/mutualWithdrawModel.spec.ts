/**
 * T-0039 部门互评撤回 —— 模型/守卫纯函数差分单测
 * 对照旧 mutualWithdrawModel.js 行为面（76d3468 基准）：候选装配逐字段校验、
 * 预览/执行命令体（expectedVersion 唯一来源 = preview.sourceVersions.batchVersion，
 * previewAuthority 只传 {ref}）、scope 一致性、撤回过期六码分类、失败归一化与
 * 预览请求绑定比对。纯函数注入式，无视图依赖（D19 mock/fixture）。
 */

import { describe, expect, it } from 'vitest'
import {
  buildExecuteBody,
  buildPreviewBody,
  canExecuteNow,
  canPreviewNow,
  extractPreviewAuthorityRef,
  isWithdrawReasonPresent,
  parsePreviewData,
  parseWithdrawalTargetsData
} from '@/modules/performance-v2-eval/composables/mutualWithdrawModel'
import {
  buildPreviewRequestContext,
  findWithdrawalTarget,
  formatDeptCompletionState,
  isUnknownWithdrawResult,
  isWithdrawStaleError,
  preservedResultOf,
  previewRequestMatchesPage
} from '@/modules/performance-v2-eval/composables/mutualWithdrawGuards'
import type { WithdrawPreviewNormalized } from '@/modules/performance-v2-eval/composables/mutualWithdrawModel'
import type { WithdrawalTargetRow } from '@/api/performance-v2-eval'

const PERIOD = { periodType: 'MONTHLY', periodKey: '2026-09' }

/** 合法候选行 fixture（旧模型 :112-126 组装面字段） */
function targetRow(overrides: Partial<WithdrawalTargetRow> = {}): WithdrawalTargetRow {
  return {
    evaluatingOrgId: 11,
    evaluatingOrgName: '技术一部',
    evaluatorId: 22,
    evaluatorName: '考评人甲',
    batchId: 33,
    batchState: 'SUBMITTED',
    batchVersion: 7,
    deptPeriod: { id: 5, version: 9 },
    stageState: 'MUTUAL_OPEN',
    memberCount: 6,
    ...overrides
  }
}

/** 预览 data fixture（deptPeriodVersion≠batchVersion，专验版本来源红线） */
function previewData(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    executable: true,
    reasonCode: null,
    scope: { evaluatingOrgId: 11, evaluatorId: 22 },
    sourceVersions: { deptPeriodVersion: 9, batchVersion: 7, currentItemVersions: [101, 102] },
    affectedCount: 2,
    deptCompletionStateBefore: 'IN_PROGRESS',
    previewAuthority: { ref: 'pv-1', action: 'MUTUAL_WITHDRAW', expiresAt: '2026-11-30' },
    safePostStateSummary: {
      batchStateAfter: 'DRAFT',
      deptCompletionStateAfter: null,
      withdrawnItemCount: 3,
      obligationGenerationAction: 'NONE'
    },
    ...overrides
  }
}

/** 规范化预览对象（经 parsePreviewData，供 buildExecuteBody/canExecuteNow 消费） */
function normalizedPreview(overrides: Record<string, unknown> = {}): WithdrawPreviewNormalized {
  return parsePreviewData(previewData(overrides) as never)
}

/** 新 core 业务失败形态：BusinessError{code,message,raw=保留失败 Result} */
function resultError(reasonCode: string, message: string): Error & { code: number; raw: unknown } {
  const error = new Error(message) as Error & { code: number; name: string; raw: unknown }
  error.name = 'BusinessError'
  error.code = -1
  error.raw = { code: -1, message, data: { reasonCode, details: [] } }
  return error
}

/* ------------------------------------------------------------ 候选装配 */

describe('parseWithdrawalTargetsData 候选装配（旧 :64-136）', () => {
  it('合法行逐字段原样保留（不做客户端兜底命名）', () => {
    const parsed = parseWithdrawalTargetsData({
      items: [targetRow()],
      total: 1,
      page: 1,
      pageSize: 50,
      hasNext: false
    })
    expect(parsed.items).toHaveLength(1)
    expect(parsed.items[0]).toEqual({
      evaluatingOrgId: 11,
      evaluatingOrgName: '技术一部',
      evaluatorId: 22,
      evaluatorName: '考评人甲',
      batchId: 33,
      batchState: 'SUBMITTED',
      batchVersion: 7,
      deptPeriod: { id: 5, version: 9 },
      stageState: 'MUTUAL_OPEN',
      memberCount: 6
    })
    expect(parsed.total).toBe(1)
    expect(parsed.page).toBe(1)
    expect(parsed.pageSize).toBe(50)
    expect(parsed.hasNext).toBe(false)
  })

  it('空 items 是诚实空态，total/pageSize 缺省回填', () => {
    const parsed = parseWithdrawalTargetsData({ items: [] })
    expect(parsed.items).toEqual([])
    expect(parsed.total).toBe(0)
    expect(parsed.page).toBe(1)
    expect(parsed.pageSize).toBe(20)
    expect(parsed.hasNext).toBe(false)
  })

  it.each([
    [null, '互评撤回候选响应无效，请稍后重试'],
    [{ total: 1 }, '互评撤回候选列表无效，请稍后重试'],
    [{ items: [null] }, '互评撤回候选缺少批次信息'],
    [{ items: [targetRow({ evaluatingOrgId: 0 })] }, '互评撤回候选缺少有效的评价部门标识'],
    [{ items: [targetRow({ evaluatingOrgName: '   ' })] }, '互评撤回候选缺少有效的评价部门名称'],
    [{ items: [targetRow({ evaluatorId: 1.5 })] }, '互评撤回候选缺少有效的考评人标识'],
    [{ items: [targetRow({ batchId: -1 })] }, '互评撤回候选缺少有效的批次标识'],
    [{ items: [targetRow({ batchState: '' })] }, '互评撤回候选缺少有效的批次状态'],
    [{ items: [targetRow({ batchVersion: 0 })] }, '互评撤回候选缺少有效的批次版本'],
    [
      { items: [targetRow({ deptPeriod: { id: 0, version: 9 } })] },
      '互评撤回候选缺少有效的部门周期标识'
    ],
    [
      // 载荷故意携带畸形 version=null（Partial<WithdrawalTargetRow> 不含 null），
      // 断言 fail-closed 报「缺少有效的部门周期版本」，故经 never 断言注入
      { items: [targetRow({ deptPeriod: { id: 5, version: null } } as never)] },
      '互评撤回候选缺少有效的部门周期版本'
    ],
    [{ items: [targetRow({ stageState: undefined })] }, '互评撤回候选缺少有效的阶段状态'],
    [{ items: [targetRow({ memberCount: -1 })] }, '互评撤回候选缺少有效的成员数量']
  ])('畸形入参 fail-closed：%s → %s', (data, message) => {
    expect(() => parseWithdrawalTargetsData(data as never)).toThrow(message as string)
  })

  it('memberCount=0 合法（非负整数）', () => {
    const parsed = parseWithdrawalTargetsData({ items: [targetRow({ memberCount: 0 })] })
    expect(parsed.items[0].memberCount).toBe(0)
  })
})

/* ------------------------------------------------------------ 预览解析 */

describe('parsePreviewData 预览解析（旧 :155-220）', () => {
  it('完整投影规范化：executable 严格 === true、缺省值兜底', () => {
    const parsed = parsePreviewData(previewData() as never)
    expect(parsed.executable).toBe(true)
    expect(parsed.reasonCode).toBeNull()
    expect(parsed.scope).toEqual({ evaluatingOrgId: 11, evaluatorId: 22 })
    expect(parsed.sourceVersions).toEqual({
      deptPeriodVersion: 9,
      batchVersion: 7,
      currentItemVersions: [101, 102]
    })
    expect(parsed.affectedCount).toBe(2)
    expect(parsed.deptCompletionStateBefore).toBe('IN_PROGRESS')
    expect(parsed.previewAuthority).toEqual({
      ref: 'pv-1',
      action: 'MUTUAL_WITHDRAW',
      expiresAt: '2026-11-30'
    })
    expect(parsed.safePostStateSummary).toEqual({
      batchStateAfter: 'DRAFT',
      deptCompletionStateAfter: null,
      withdrawnItemCount: 3,
      obligationGenerationAction: 'NONE'
    })
  })

  it('全缺省 data 兜底为安全空投影', () => {
    const parsed = parsePreviewData({} as never)
    expect(parsed.executable).toBe(false)
    expect(parsed.scope).toEqual({ evaluatingOrgId: null, evaluatorId: null })
    expect(parsed.sourceVersions).toEqual({
      deptPeriodVersion: null,
      batchVersion: null,
      currentItemVersions: []
    })
    expect(parsed.affectedCount).toBe(0)
    expect(parsed.deptCompletionStateBefore).toBeNull()
    expect(parsed.safePostStateSummary).toEqual({
      batchStateAfter: '',
      deptCompletionStateAfter: null,
      withdrawnItemCount: 0,
      obligationGenerationAction: ''
    })
  })

  it('previewAuthority 字符串形态等价承接', () => {
    const parsed = parsePreviewData(previewData({ previewAuthority: 'pv-str' }) as never)
    expect(parsed.previewAuthority).toEqual({ ref: 'pv-str', action: '', expiresAt: null })
  })

  it('非对象 data 抛响应无效', () => {
    expect(() => parsePreviewData(null)).toThrow('互评撤回预览响应无效，请稍后重试')
  })

  it('extractPreviewAuthorityRef：对象/字符串/缺失三形态', () => {
    expect(extractPreviewAuthorityRef(normalizedPreview())).toBe('pv-1')
    expect(extractPreviewAuthorityRef(normalizedPreview({ previewAuthority: ' pv-str ' }))).toBe(
      'pv-str'
    )
    expect(extractPreviewAuthorityRef(normalizedPreview({ previewAuthority: null }))).toBeNull()
    expect(extractPreviewAuthorityRef(null)).toBeNull()
  })
})

/* ------------------------------------------------------------ 预览命令体 */

describe('buildPreviewBody 预览命令体（旧 :231-253）', () => {
  it('恰为 {commandDraft:{period,evaluatingOrgId,evaluatorId,reason}}，reason trim', () => {
    expect(buildPreviewBody(PERIOD, 11, 22, '  复核有误  ')).toEqual({
      commandDraft: { period: PERIOD, evaluatingOrgId: 11, evaluatorId: 22, reason: '复核有误' }
    })
  })

  it('原因必填（trim 后非空）', () => {
    expect(() => buildPreviewBody(PERIOD, 11, 22, '   ')).toThrow('请填写互评撤回原因')
    try {
      buildPreviewBody(PERIOD, 11, 22, '')
    } catch (error) {
      expect((error as { code?: string }).code).toBe('PERF_WITHDRAW_REASON_REQUIRED')
    }
  })

  it('周期缺失抛 PERF_PERIOD_REQUIRED', () => {
    expect(() => buildPreviewBody(null, 11, 22, '原因')).toThrow(
      '互评撤回预览需要显式考核周期 (periodType, periodKey)'
    )
    try {
      buildPreviewBody({ periodType: 'MONTHLY', periodKey: '' }, 11, 22, '原因')
    } catch (error) {
      expect((error as { code?: string }).code).toBe('PERF_PERIOD_REQUIRED')
    }
  })

  it('目标标识非正整数抛 PERF_WITHDRAW_SELECTOR_INVALID', () => {
    expect(() => buildPreviewBody(PERIOD, 0, 22, '原因')).toThrow(
      '互评撤回目标无效：需要正整数的评价部门与考评人标识，且必须来自撤回候选列表'
    )
    try {
      buildPreviewBody(PERIOD, 11, null, '原因')
    } catch (error) {
      expect((error as { code?: string }).code).toBe('PERF_WITHDRAW_SELECTOR_INVALID')
    }
  })

  it('isWithdrawReasonPresent 与命令体口径一致', () => {
    expect(isWithdrawReasonPresent(' x ')).toBe(true)
    expect(isWithdrawReasonPresent('  ')).toBe(false)
    expect(isWithdrawReasonPresent(null)).toBe(false)
  })
})

/* ------------------------------------------------------------ 执行命令体 */

describe('buildExecuteBody 执行命令体（旧 :260-287，版本来源红线）', () => {
  it('expectedVersion 唯一来源 = preview.sourceVersions.batchVersion（绝不用 deptPeriodVersion）', () => {
    const preview = normalizedPreview()
    const body = buildExecuteBody(PERIOD, 11, 22, '复核有误', preview)
    expect(body.expectedVersion).toBe(7)
    expect(body.expectedVersion).not.toBe(preview.sourceVersions.deptPeriodVersion)
    expect(body).toEqual({
      period: PERIOD,
      evaluatingOrgId: 11,
      evaluatorId: 22,
      reason: '复核有误',
      expectedVersion: 7,
      previewAuthority: { ref: 'pv-1' }
    })
  })

  it('previewAuthority 只传 {ref}，不携带 action/expiresAt', () => {
    const body = buildExecuteBody(PERIOD, 11, 22, '复核有误', normalizedPreview())
    expect(Object.keys(body.previewAuthority)).toEqual(['ref'])
  })

  it('previewAuthority 字符串形态经 extract 提取 ref', () => {
    const preview = normalizedPreview({ previewAuthority: 'pv-str' })
    const body = buildExecuteBody(PERIOD, 11, 22, '复核有误', preview)
    expect(body.previewAuthority).toEqual({ ref: 'pv-str' })
  })

  it('预览不可执行抛 PERF_CONFIG_STATE_INVALID', () => {
    const preview = normalizedPreview({ executable: false })
    expect(() => buildExecuteBody(PERIOD, 11, 22, '复核有误', preview)).toThrow(
      '预览不可执行，不能提交互评撤回'
    )
    try {
      buildExecuteBody(PERIOD, 11, 22, '复核有误', null)
    } catch (error) {
      expect((error as { code?: string }).code).toBe('PERF_CONFIG_STATE_INVALID')
    }
  })

  it('batchVersion 缺失/非法抛 PERF_EXPECTED_VERSION_REQUIRED（不回退 deptPeriodVersion）', () => {
    const preview = normalizedPreview({
      sourceVersions: { deptPeriodVersion: 9, batchVersion: null, currentItemVersions: [] }
    })
    try {
      buildExecuteBody(PERIOD, 11, 22, '复核有误', preview)
      throw new Error('should not reach')
    } catch (error) {
      expect((error as { code?: string }).code).toBe('PERF_EXPECTED_VERSION_REQUIRED')
      expect((error as Error).message).toBe('缺少预览返回的批次版本 (batchVersion)')
    }
  })

  it('预览授权缺失抛 PERF_PREVIEW_STALE', () => {
    const preview = normalizedPreview({ previewAuthority: null })
    try {
      buildExecuteBody(PERIOD, 11, 22, '复核有误', preview)
      throw new Error('should not reach')
    } catch (error) {
      expect((error as { code?: string }).code).toBe('PERF_PREVIEW_STALE')
    }
  })
})

/* ------------------------------------------------------------ 按钮门 */

describe('canPreviewNow / canExecuteNow 按钮门（旧 :289-306）', () => {
  const item = parseWithdrawalTargetsData({ items: [targetRow()] }).items[0]

  it('canPreviewNow：权限/busy/目标/周期/原因各分支', () => {
    expect(canPreviewNow(item, true, PERIOD, false, '原因')).toBe(true)
    expect(canPreviewNow(item, false, PERIOD, false, '原因')).toBe(false)
    expect(canPreviewNow(item, true, PERIOD, true, '原因')).toBe(false)
    expect(canPreviewNow(null, true, PERIOD, false, '原因')).toBe(false)
    expect(canPreviewNow(item, true, null, false, '原因')).toBe(false)
    expect(
      canPreviewNow(item, true, { periodType: 'MONTHLY', periodKey: null }, false, '原因')
    ).toBe(false)
    expect(canPreviewNow(item, true, PERIOD, false, '  ')).toBe(false)
  })

  it('canExecuteNow：预览门之上的执行门', () => {
    expect(canExecuteNow(item, true, PERIOD, false, '原因', normalizedPreview())).toBe(true)
    expect(canExecuteNow(item, true, PERIOD, false, '原因', null)).toBe(false)
    expect(
      canExecuteNow(item, true, PERIOD, false, '原因', normalizedPreview({ executable: false }))
    ).toBe(false)
    expect(
      canExecuteNow(
        item,
        true,
        PERIOD,
        false,
        '原因',
        normalizedPreview({ previewAuthority: null })
      )
    ).toBe(false)
    expect(
      canExecuteNow(item, true, PERIOD, false, '原因', {
        ...normalizedPreview({
          sourceVersions: { deptPeriodVersion: 9, batchVersion: null, currentItemVersions: [] }
        })
      })
    ).toBe(false)
  })

  it('canExecuteNow：scope 与当前目标一致性校验（执行门要求 preview.scope 一致）', () => {
    expect(
      canExecuteNow(
        item,
        true,
        PERIOD,
        false,
        '原因',
        normalizedPreview({ scope: { evaluatingOrgId: 999, evaluatorId: 22 } })
      )
    ).toBe(false)
    expect(
      canExecuteNow(
        item,
        true,
        PERIOD,
        false,
        '原因',
        normalizedPreview({ scope: { evaluatingOrgId: 11, evaluatorId: 888 } })
      )
    ).toBe(false)
    // scope 字段为 null 时不逐项比对（旧 :302-303 语义）
    expect(
      canExecuteNow(item, true, PERIOD, false, '原因', normalizedPreview({ scope: null }))
    ).toBe(true)
    expect(
      canExecuteNow(
        item,
        true,
        PERIOD,
        false,
        '原因',
        normalizedPreview({ scope: { evaluatingOrgId: null, evaluatorId: null } })
      )
    ).toBe(true)
  })
})

/* ------------------------------------------------------------ 失败分类 */

describe('isWithdrawStaleError 六码集合（旧 :308-317）', () => {
  const sixCodes = [
    'PERF_STALE_VERSION',
    'PERF_CONCURRENT_UPDATE',
    'PERF_PREVIEW_STALE',
    'PERF_PREVIEW_EXPIRED',
    'PERF_STAGE_CLOSED',
    'PERF_HARD_LOCKED'
  ]

  it.each(sixCodes)('%s 命中撤回过期分类', (code) => {
    // 页面口径：先 preservedResultOf 归一化再喂谓词
    expect(isWithdrawStaleError(preservedResultOf(resultError(code, '过期')))).toBe(true)
  })

  it('本页窄集合：PERF_WITHDRAW_SET_MISMATCH 不触发（与 shared isStaleVersionError 差异点）', () => {
    expect(isWithdrawStaleError(resultError('PERF_WITHDRAW_SET_MISMATCH', '集合漂移'))).toBe(false)
    expect(isWithdrawStaleError(resultError('PERF_SUBMISSION_SET_MISMATCH', '集合漂移'))).toBe(
      false
    )
  })

  it('权限码与无 reason 不命中', () => {
    expect(isWithdrawStaleError(resultError('PERF_FORBIDDEN', '拒绝'))).toBe(false)
    expect(isWithdrawStaleError(new Error('纯传输失败'))).toBe(false)
    expect(isWithdrawStaleError(null)).toBe(false)
  })
})

describe('preservedResultOf 失败归一化（新 core BusinessError → 保留 Result）', () => {
  it('BusinessError 形（raw=数值 code Result）返回 raw', () => {
    const error = resultError('PERF_STALE_VERSION', '过期')
    const result = preservedResultOf(error) as { data: { reasonCode: string } }
    expect(result).toBe((error as unknown as { raw: unknown }).raw)
    expect(result.data.reasonCode).toBe('PERF_STALE_VERSION')
  })

  it('本地守卫 Error（裸 code+data，无 raw）原样返回', () => {
    const guard = new Error('本地校验') as Error & { code: number; data: unknown }
    guard.code = -1
    guard.data = { reasonCode: 'PERF_PERIOD_REQUIRED', details: [] }
    expect(preservedResultOf(guard)).toBe(guard)
  })

  it('无条件解 raw：raw 非数值 code（axios error 等）也解包返回；字符串/空值原样返回', () => {
    const axiosLike = Object.assign(new Error('network'), { raw: { message: 'timeout' } })
    expect(preservedResultOf(axiosLike)).toBe(axiosLike.raw)
    expect(preservedResultOf('timeout')).toBe('timeout')
    expect(preservedResultOf(undefined)).toBeUndefined()
  })

  it('真实 core 传输/HTTP 失败形态：BusinessError{code:数值,raw:axios错误} 解 raw 后判未知', () => {
    // src/core/http/instance.ts:205-212：传输失败 reject
    // BusinessError{code:status??-1(数值), raw:error.response?.data ?? error}
    const axiosError = new TypeError('timeout of 30000ms exceeded') as Error & { code: string }
    axiosError.code = 'ECONNABORTED'
    const businessError = Object.assign(new Error('网络请求异常'), {
      name: 'BusinessError',
      code: 504,
      raw: axiosError
    })
    // 解 raw 后是 axios 错误（code 非数值）→ 未知业务结果 → 冻结 {body,key}
    expect(isUnknownWithdrawResult(businessError)).toBe(true)
    // 解 raw 后不命中六码（axios 错误无 reasonCode）
    expect(isWithdrawStaleError(preservedResultOf(businessError))).toBe(false)
  })

  it('真实 core 业务失败形态：BusinessError{code:-1,raw:Result} 判已知（不冻结）', () => {
    expect(isUnknownWithdrawResult(resultError('PERF_STALE_VERSION', '过期'))).toBe(false)
    // 本地守卫错误自带数值 code（无 raw）→ 已知业务结果
    const guard = new Error('本地校验') as Error & { code: number }
    guard.code = -1
    expect(isUnknownWithdrawResult(guard)).toBe(false)
  })
})

/* ------------------------------------------------------------ 预览绑定校验 */

describe('预览请求绑定与页面比对（旧 :327-369）', () => {
  const item = parseWithdrawalTargetsData({ items: [targetRow()] }).items[0]

  it('context 捕获周期、目标与 trim 后命令草稿', () => {
    const draft = buildPreviewBody(PERIOD, 11, 22, '复核有误').commandDraft
    const ctx = buildPreviewRequestContext(PERIOD, item, draft)
    expect(ctx).toEqual({
      periodType: 'MONTHLY',
      periodKey: '2026-09',
      evaluatingOrgId: 11,
      evaluatorId: 22,
      commandDraft: { period: PERIOD, evaluatingOrgId: 11, evaluatorId: 22, reason: '复核有误' }
    })
  })

  it('周期/目标/原因任一漂移即不匹配（执行门失效）', () => {
    const draft = buildPreviewBody(PERIOD, 11, 22, '复核有误').commandDraft
    const ctx = buildPreviewRequestContext(PERIOD, item, draft)
    expect(previewRequestMatchesPage(ctx, PERIOD, item, '复核有误')).toBe(true)
    // 原因重建比对：trim 等价仍匹配（draft 存 trim 后原因）
    expect(previewRequestMatchesPage(ctx, PERIOD, item, ' 复核有误 ')).toBe(true)
    expect(previewRequestMatchesPage(ctx, PERIOD, item, '原因改了')).toBe(false)
    expect(
      previewRequestMatchesPage(
        ctx,
        { periodType: 'MONTHLY', periodKey: '2026-10' },
        item,
        '复核有误'
      )
    ).toBe(false)
    const otherItem = parseWithdrawalTargetsData({
      items: [targetRow({ evaluatingOrgId: 99 })]
    }).items[0]
    expect(previewRequestMatchesPage(ctx, PERIOD, otherItem, '复核有误')).toBe(false)
    expect(previewRequestMatchesPage(null, PERIOD, item, '复核有误')).toBe(false)
  })

  it('页面原因置空后（buildPreviewBody 抛错）不匹配', () => {
    const draft = buildPreviewBody(PERIOD, 11, 22, '复核有误').commandDraft
    const ctx = buildPreviewRequestContext(PERIOD, item, draft)
    expect(previewRequestMatchesPage(ctx, PERIOD, item, '')).toBe(false)
  })
})

/* ------------------------------------------------------------ 目标查找与格式 */

describe('findWithdrawalTarget 与 formatDeptCompletionState', () => {
  const rows = parseWithdrawalTargetsData({
    items: [targetRow(), targetRow({ evaluatingOrgId: 99, evaluatorId: 88, batchId: 77 })]
  }).items

  it('按 evaluatingOrgId+evaluatorId 精确匹配；找不到返回 null', () => {
    expect(findWithdrawalTarget(rows, 99, 88)?.batchId).toBe(77)
    expect(findWithdrawalTarget(rows, 99, 22)).toBeNull()
    expect(findWithdrawalTarget(null, 99, 88)).toBeNull()
    expect(findWithdrawalTarget(rows, undefined as unknown as number, 88)).toBeNull()
  })

  it("formatDeptCompletionState：null→'-'、标量 String、对象 JSON", () => {
    expect(formatDeptCompletionState(null)).toBe('-')
    expect(formatDeptCompletionState(undefined)).toBe('-')
    expect(formatDeptCompletionState('IN_PROGRESS')).toBe('IN_PROGRESS')
    expect(formatDeptCompletionState(3)).toBe('3')
    expect(formatDeptCompletionState(true)).toBe('true')
    expect(formatDeptCompletionState({ state: 'DONE', count: 2 })).toBe(
      '{"state":"DONE","count":2}'
    )
  })
})
