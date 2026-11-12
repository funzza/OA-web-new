/**
 * T-0039 部门互评模型纯函数单测
 * 对照旧 mutualEvaluationModel.js（76d3468 基准，只读参照）行为面：
 * 权威投影解析校验、保存/报送命令体版本唯一来源、完成度校验、只读判定、
 * 状态文案映射与底部文案六分支优先级。
 */
import { describe, expect, it } from 'vitest'
import { isStaleVersionError } from '@/modules/performance-shared'
import {
  BATCH_STATES,
  MutualEvaluationResponseError,
  buildSaveCardBody,
  buildSubmitBatchBody,
  canSaveCardNow,
  canSubmitBatchNow,
  cardStatusLabel,
  cardStatusTagType,
  completionStatusLabel,
  completionStatusTagType,
  batchStatusLabel,
  batchStatusTagType,
  isBatchComplete,
  isBatchReadOnly,
  isBatchSubmitted,
  isCardDraftComplete,
  isCardInputComplete,
  isUnknownMutualResult,
  parseMutualEvaluationsData,
  preservedResultOf,
  resolveBatchFooterKind,
  saveBodyHasDerivedField,
  submitBodyHasDerivedField
} from '@/modules/performance-v2-eval/composables/mutualEvaluationModel'
import type {
  MutualBatchView,
  MutualCardView
} from '@/modules/performance-v2-eval/types/mutualEvaluation'

const PERIOD = { periodType: 'MONTHLY', periodKey: '2026-09' }

/** 组装最小合法卡片（可覆盖任意字段） */
function cardFixture(overrides: Record<string, unknown> = {}): MutualCardView {
  return {
    evaluatedOrgId: 101,
    evaluatedOrgName: '工程一部',
    itemId: 1,
    cardVersion: 7,
    itemVersion: 2,
    state: 'DRAFT',
    currentDraft: { levelCode: 'A', comment: '评语' },
    gradeOptions: [
      { code: 'A', name: '优秀', coefficient: '1.2', description: '' },
      { code: 'B', name: '良好', coefficient: '1.0', description: '' }
    ],
    ...overrides
  } as MutualCardView
}

/** 组装最小合法批次（可覆盖任意字段） */
function batchFixture(
  cards: MutualCardView[],
  overrides: Record<string, unknown> = {}
): MutualBatchView {
  return {
    evaluatingOrgId: 5,
    evaluatingOrgName: '评价部门甲',
    batchId: 11,
    batchVersion: 3,
    batchState: BATCH_STATES.NOT_STARTED,
    stageState: 'MUTUAL_OPEN',
    departmentCompletionState: 'NONE_SUBMITTED',
    cards,
    ...overrides
  } as MutualBatchView
}

describe('parseMutualEvaluationsData：权威投影解析', () => {
  it('正常解析：名称回退、coefficient String 化、description 缺省空串、itemVersion null 化', () => {
    const parsed = parseMutualEvaluationsData({
      period: PERIOD,
      batches: [
        {
          evaluatingOrgId: 5,
          batchId: 11,
          batchVersion: 3,
          batchState: 'NOT_STARTED',
          cards: [
            {
              evaluatedOrgId: 101,
              itemId: 1,
              cardVersion: 7,
              state: 'DRAFT',
              currentDraft: { levelCode: 'A', comment: '好' },
              gradeOptions: [
                { code: 'A', name: '优秀', coefficient: 1.2 },
                { code: 'B', name: '良好', coefficient: '0.8', description: '备选' }
              ]
            }
          ]
        }
      ]
    })
    expect(parsed.period).toEqual(PERIOD)
    const batch = parsed.batches[0]
    expect(batch.evaluatingOrgName).toBe('部门 5')
    expect(batch.stageState).toBe('')
    expect(batch.departmentCompletionState).toBe('NONE_SUBMITTED')
    const card = batch.cards[0]
    expect(card.evaluatedOrgName).toBe('部门 101')
    expect(card.itemVersion).toBeNull()
    expect(card.currentDraft).toEqual({ levelCode: 'A', comment: '好' })
    expect(card.gradeOptions[0]).toEqual({
      code: 'A',
      name: '优秀',
      coefficient: '1.2',
      description: ''
    })
    expect(card.gradeOptions[1].coefficient).toBe('0.8')
    expect(card.gradeOptions[1].description).toBe('备选')
  })

  it('currentDraft 为 null 时解析为 null；period 缺省为 null', () => {
    const parsed = parseMutualEvaluationsData({
      batches: [
        {
          evaluatingOrgId: 5,
          evaluatingOrgName: '评价部门甲',
          batchId: 11,
          batchVersion: 3,
          batchState: 'SUBMITTED',
          cards: [
            {
              evaluatedOrgId: 101,
              evaluatedOrgName: '工程一部',
              itemId: 1,
              cardVersion: 7,
              state: 'SUBMITTED',
              currentDraft: null,
              gradeOptions: []
            }
          ]
        }
      ]
    })
    expect(parsed.period).toBeNull()
    expect(parsed.batches[0].cards[0].currentDraft).toBeNull()
  })

  it.each([
    ['data 非对象', null],
    ['batches 缺失', { period: PERIOD }],
    ['period 非身份', { period: { periodType: 'MONTHLY' }, batches: [] }],
    ['batchId 缺失', { batches: [{ batchVersion: 3, batchState: 'S', cards: [] }] }],
    [
      'cardVersion 非数字',
      {
        batches: [
          {
            batchId: 1,
            batchVersion: 3,
            batchState: 'S',
            cards: [
              { evaluatedOrgId: 1, itemId: 1, cardVersion: '7', state: 'DRAFT', gradeOptions: [] }
            ]
          }
        ]
      }
    ],
    [
      'gradeOption coefficient 缺失',
      {
        batches: [
          {
            batchId: 1,
            batchVersion: 3,
            batchState: 'S',
            cards: [
              {
                evaluatedOrgId: 1,
                itemId: 1,
                cardVersion: 7,
                state: 'DRAFT',
                gradeOptions: [{ code: 'A', name: '优' }]
              }
            ]
          }
        ]
      }
    ]
  ])('结构不符抛 MutualEvaluationResponseError：%s', (_name, envelope) => {
    expect(() => parseMutualEvaluationsData(envelope)).toThrow(MutualEvaluationResponseError)
  })

  it('MutualEvaluationResponseError 名称与 code 与旧工场一致', () => {
    const error = new MutualEvaluationResponseError('互评任务响应无效，请稍后重试')
    expect(error.name).toBe('MutualEvaluationResponseError')
    expect(error.code).toBe('PERF_INTERNAL_ERROR')
    expect(error.message).toBe('互评任务响应无效，请稍后重试')
  })
})

describe('命令体构建：版本唯一来源与冻结面', () => {
  it('buildSaveCardBody：expectedVersion 原样取 cardVersion，levelCode/comment trim', () => {
    const body = buildSaveCardBody(PERIOD, 7, '  A  ', ' 评语 ')
    expect(body).toEqual({
      period: { periodType: 'MONTHLY', periodKey: '2026-09' },
      levelCode: 'A',
      comment: '评语',
      expectedVersion: 7
    })
  })

  it('buildSubmitBatchBody：expectedVersion 原样取 batchVersion，confirm 恒 true', () => {
    const body = buildSubmitBatchBody(PERIOD, 11, 3)
    expect(body).toEqual({
      period: { periodType: 'MONTHLY', periodKey: '2026-09' },
      batchId: 11,
      expectedVersion: 3,
      confirm: true
    })
  })

  it('提交体不含前端推导字段；含 coefficient/cardVersion 键即命中 DERIVED_FIELDS', () => {
    expect(saveBodyHasDerivedField(buildSaveCardBody(PERIOD, 7, 'A', '评语'))).toBe(false)
    expect(submitBodyHasDerivedField(buildSubmitBatchBody(PERIOD, 11, 3))).toBe(false)
    expect(saveBodyHasDerivedField({ coefficient: 1, expectedVersion: 1 })).toBe(true)
    expect(submitBodyHasDerivedField({ cardVersion: 1 })).toBe(true)
    expect(saveBodyHasDerivedField(null)).toBe(false)
  })
})

describe('完整性与只读/门判定', () => {
  it('isCardInputComplete：levelCode 与 comment trim 后均非空', () => {
    expect(isCardInputComplete('A', '评语')).toBe(true)
    expect(isCardInputComplete('  A ', '  ')).toBe(false)
    expect(isCardInputComplete('', '评语')).toBe(false)
    expect(isCardInputComplete(null, null)).toBe(false)
  })

  it('isCardDraftComplete：活跃编辑优先于 currentDraft', () => {
    const card = cardFixture({ currentDraft: { levelCode: 'A', comment: '完整草稿' } })
    expect(isCardDraftComplete(card, { levelCode: '', comment: 'x' })).toBe(false)
    expect(isCardDraftComplete(card, { levelCode: 'B', comment: 'y' })).toBe(true)
    expect(isCardDraftComplete(card)).toBe(true)
    expect(isCardDraftComplete(cardFixture({ currentDraft: null }))).toBe(false)
    expect(isCardDraftComplete(null)).toBe(false)
  })

  it('isBatchComplete：以活跃编辑优先判定全部卡片；无卡或空数组 false', () => {
    const complete = cardFixture({ evaluatedOrgId: 101 })
    const incomplete = cardFixture({
      evaluatedOrgId: 102,
      currentDraft: { levelCode: '', comment: '' }
    })
    expect(isBatchComplete(batchFixture([complete]))).toBe(true)
    expect(isBatchComplete(batchFixture([complete, incomplete]))).toBe(false)
    expect(
      isBatchComplete(batchFixture([complete, incomplete]), {
        102: { levelCode: 'B', comment: '补齐' }
      })
    ).toBe(true)
    expect(isBatchComplete(batchFixture([]))).toBe(false)
    expect(isBatchComplete(null)).toBe(false)
  })

  it('isBatchSubmitted：仅 SUBMITTED 为已报送', () => {
    expect(isBatchSubmitted(batchFixture([], { batchState: 'SUBMITTED' }))).toBe(true)
    expect(isBatchSubmitted(batchFixture([], { batchState: 'NOT_STARTED' }))).toBe(false)
    expect(isBatchSubmitted(null)).toBe(false)
  })

  it('isBatchReadOnly：无权限/已报送/逾期/阶段非 MUTUAL_OPEN 即只读', () => {
    const open = batchFixture([])
    expect(isBatchReadOnly(open, false)).toBe(true)
    expect(isBatchReadOnly(open, true)).toBe(false)
    expect(isBatchReadOnly(batchFixture([], { batchState: 'SUBMITTED' }), true)).toBe(true)
    expect(isBatchReadOnly(batchFixture([], { batchState: 'OVERDUE_NOT_SUBMITTED' }), true)).toBe(
      true
    )
    expect(isBatchReadOnly(batchFixture([], { stageState: 'MUTUAL_CLOSED' }), true)).toBe(true)
    expect(isBatchReadOnly(batchFixture([], { stageState: '' }), true)).toBe(false)
    expect(isBatchReadOnly(null, true)).toBe(true)
  })

  it('canSaveCardNow：busy/无周期/只读任一即 false', () => {
    const batch = batchFixture([cardFixture()])
    const card = cardFixture()
    expect(canSaveCardNow(batch, card, true, PERIOD, false)).toBe(true)
    expect(canSaveCardNow(batch, card, true, PERIOD, true)).toBe(false)
    expect(canSaveCardNow(batch, card, false, PERIOD, false)).toBe(false)
    expect(canSaveCardNow(batch, card, true, { periodType: 'MONTHLY', periodKey: '' }, false)).toBe(
      false
    )
    expect(canSaveCardNow(batch, card, true, null, false)).toBe(false)
    expect(
      canSaveCardNow(batchFixture([], { batchState: 'SUBMITTED' }), card, true, PERIOD, false)
    ).toBe(false)
    expect(canSaveCardNow(batch, null, true, PERIOD, false)).toBe(false)
  })

  it('canSubmitBatchNow：脏/忙/无周期/只读/不完整任一即 false', () => {
    const batch = batchFixture([cardFixture()])
    expect(canSubmitBatchNow(batch, true, PERIOD, false, false)).toBe(true)
    expect(canSubmitBatchNow(batch, true, PERIOD, true, false)).toBe(false)
    expect(canSubmitBatchNow(batch, false, PERIOD, false, false)).toBe(false)
    expect(canSubmitBatchNow(batch, true, PERIOD, false, true)).toBe(false)
    expect(canSubmitBatchNow(batch, true, { periodType: null, periodKey: 'x' }, false, false)).toBe(
      false
    )
    expect(
      canSubmitBatchNow(
        batchFixture([], { stageState: 'MUTUAL_CLOSED' }),
        true,
        PERIOD,
        false,
        false
      )
    ).toBe(false)
    expect(canSubmitBatchNow(batchFixture([]), true, PERIOD, false, false)).toBe(false)
  })
})

describe('状态文案与标签映射', () => {
  it('批次/卡片/完成度文案与标签类型，未知值回退', () => {
    expect(batchStatusLabel('NOT_STARTED')).toBe('未开始')
    expect(batchStatusLabel('SUBMITTED')).toBe('已报送')
    expect(batchStatusLabel('OVERDUE_NOT_SUBMITTED')).toBe('逾期未报送')
    expect(batchStatusLabel('WEIRD')).toBe('WEIRD')
    expect(batchStatusLabel('')).toBe('未知状态')
    expect(batchStatusTagType('SUBMITTED')).toBe('success')
    expect(batchStatusTagType('OVERDUE_NOT_SUBMITTED')).toBe('danger')
    expect(batchStatusTagType('WEIRD')).toBe('info')

    expect(cardStatusLabel('NOT_STARTED')).toBe('未填写')
    expect(cardStatusLabel('DRAFT')).toBe('草稿')
    expect(cardStatusLabel('SUBMITTED')).toBe('已报送')
    expect(cardStatusLabel('WEIRD')).toBe('WEIRD')
    expect(cardStatusLabel('')).toBe('未填写')
    expect(cardStatusTagType('DRAFT')).toBe('warning')
    expect(cardStatusTagType('SUBMITTED')).toBe('success')

    expect(completionStatusLabel('NONE_SUBMITTED')).toBe('待报送')
    expect(completionStatusLabel('AT_LEAST_ONE_SUBMITTED')).toBe('部分报送')
    expect(completionStatusLabel('ALL_SUBMITTED')).toBe('全部报送')
    expect(completionStatusTagType('AT_LEAST_ONE_SUBMITTED')).toBe('warning')
    expect(completionStatusTagType('ALL_SUBMITTED')).toBe('success')
  })
})

describe('底部文案六分支优先级', () => {
  const base = {
    submitted: false,
    canSubmit: true,
    periodAllowsSubmit: true,
    complete: true,
    dirty: false
  }

  it('按序判定：已报送→无权限→周期不可报送→未完整→脏→可报送', () => {
    expect(resolveBatchFooterKind(base)).toBe('ready')
    expect(resolveBatchFooterKind({ ...base, dirty: true })).toBe('dirty')
    expect(resolveBatchFooterKind({ ...base, dirty: true, complete: false })).toBe('incomplete')
    expect(resolveBatchFooterKind({ ...base, complete: false, periodAllowsSubmit: false })).toBe(
      'period-denied'
    )
    expect(
      resolveBatchFooterKind({ ...base, canSubmit: false, periodAllowsSubmit: false, dirty: true })
    ).toBe('no-permission')
    expect(
      resolveBatchFooterKind({
        ...base,
        submitted: true,
        canSubmit: false,
        complete: false,
        dirty: true
      })
    ).toBe('submitted')
  })
})

describe('preservedResultOf：BusinessError.raw 归一化（无条件解 raw）', () => {
  it('携 raw 属性即解出 raw（无论其形状）；无 raw 原样返回', () => {
    const raw = { code: -1, message: '后端 message', data: { reasonCode: 'PERF_STALE_VERSION' } }
    expect(preservedResultOf({ code: -1, message: 'x', raw })).toBe(raw)
    expect(preservedResultOf(raw)).toBe(raw)
    // 新 core 传输/HTTP 失败：raw 为 axios 错误（code 为字符串）或响应体
    const axiosLike = { code: 'ERR_NETWORK', message: 'Network Error' }
    expect(preservedResultOf({ code: -1, message: '网络请求失败', raw: axiosLike })).toBe(axiosLike)
    expect(preservedResultOf({ code: 500, message: 'x', raw: null })).toBeNull()
    const plain = new Error('网络中断')
    expect(preservedResultOf(plain)).toBe(plain)
    expect(preservedResultOf('timeout')).toBe('timeout')
    expect(preservedResultOf(null)).toBe(null)
  })
})

describe('isUnknownMutualResult：未知业务结果判定（解 raw 后按数值 code）', () => {
  const RAW_RESULT = {
    code: -1,
    message: '后端 message',
    data: { reasonCode: 'PERF_STALE_VERSION' }
  }

  it('业务失败（BusinessError{code 数值, raw=数值 code Result}）→ false（已知）', () => {
    expect(isUnknownMutualResult({ code: -1, message: 'x', raw: RAW_RESULT })).toBe(false)
  })

  it('api 层本地守卫错误（自带数值 code、无 raw）→ false（已知）', () => {
    expect(isUnknownMutualResult(RAW_RESULT)).toBe(false)
    expect(isUnknownMutualResult({ code: -1, message: 'x', data: {} })).toBe(false)
  })

  it('传输失败（BusinessError{code 数值, raw=axios 错误}）→ true（未知，须同键重放）', () => {
    expect(
      isUnknownMutualResult({ code: -1, message: '网络请求失败', raw: { code: 'ERR_NETWORK' } })
    ).toBe(true)
    expect(isUnknownMutualResult({ code: -1, message: 'x', raw: new Error('timeout') })).toBe(true)
  })

  it('普通 Error / 字符串 rejection → true（未知）', () => {
    expect(isUnknownMutualResult(new Error('网络中断'))).toBe(true)
    expect(isUnknownMutualResult('timeout')).toBe(true)
    expect(isUnknownMutualResult(null)).toBe(true)
  })

  it('与 stale 谓词组合：业务 stale 判真、传输失败判未知不误入 stale', () => {
    const business = { code: -1, message: 'x', raw: RAW_RESULT }
    expect(isUnknownMutualResult(business)).toBe(false)
    expect(isStaleVersionError(preservedResultOf(business))).toBe(true)
    const transport = { code: -1, message: 'x', raw: { code: 'ERR_NETWORK' } }
    expect(isUnknownMutualResult(transport)).toBe(true)
    expect(isStaleVersionError(preservedResultOf(transport))).toBe(false)
  })
})
