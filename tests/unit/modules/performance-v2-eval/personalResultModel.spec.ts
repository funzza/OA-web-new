/**
 * T-0039 个人考核结果模型纯函数单测
 *
 * 对照旧 personalResultModel.js（只读参照 76d3468 基准）：三视图分类、
 * 状态词表、envelope fail-closed 解析、确认/异议命令坐标（expectedVersion
 * 唯一来源 resultRowVersion）、操作显隐与封锁说明、异议候选与进度解析。
 */
import { describe, expect, it } from 'vitest'
import { asDirtyBackendPayload } from '../../../helpers'
import {
  classifyResultView,
  parseOwnObjectionsData,
  parsePersonalResultData,
  parseConfirmationProjection,
  parseObjectionsProjection,
  parseResultActions,
  personalResultActionNote,
  personalResultConfirmCommand,
  personalResultObjectionCandidates,
  personalResultObjectionCommand,
  publishedDisplay,
  unpublishedDisplay,
  canOfferPersonalResultConfirm,
  canOfferPersonalResultObjection,
  type PublishedDisplay
} from '@/modules/performance-v2-eval/composables/personalResultModel'
import {
  RESULT_VIEWS,
  displayOrDash,
  formatBusinessDateTime,
  formatResultScore,
  objectionMasterStatusLabel,
  resultStatusLabel,
  resultStatusTagType
} from '@/modules/performance-v2-eval/composables/personalResultDisplay'

describe('classifyResultView：三视图分类（旧 model:242-248）', () => {
  it('缺行或 INVALIDATED → EMPTY', () => {
    expect(classifyResultView(null)).toBe(RESULT_VIEWS.EMPTY)
    expect(classifyResultView(undefined)).toBe(RESULT_VIEWS.EMPTY)
    expect(classifyResultView({ status: 'INVALIDATED', published: false })).toBe(RESULT_VIEWS.EMPTY)
  })

  it('published 严格 true → PUBLISHED；否则 UNPUBLISHED', () => {
    expect(classifyResultView({ status: 'PUBLISHED', published: true })).toBe(
      RESULT_VIEWS.PUBLISHED
    )
    expect(classifyResultView({ status: 'PENDING_DEPARTMENT_RESULT', published: false })).toBe(
      RESULT_VIEWS.UNPUBLISHED
    )
    // published 缺失不视为 true
    expect(classifyResultView({ status: 'CALCULATED_PENDING_PUBLICATION' })).toBe(
      RESULT_VIEWS.UNPUBLISHED
    )
  })
})

describe('状态词表（旧 model:42-90、305-339）', () => {
  it('结果根 11 种词表与 el-tag 类型一一对应', () => {
    const cases: Array<[string, string, string]> = [
      ['PENDING_DEPARTMENT_RESULT', '待部门结果', 'warning'],
      ['CALCULATED_PENDING_PUBLICATION', '已计算待发布', 'warning'],
      ['INVALIDATED', '当前周期暂无个人考核结果', 'info'],
      ['PUBLISHED', '已发布', 'success'],
      ['PUBLISHED_PENDING_CONFIRMATION', '已发布待确认', 'success'],
      ['CONFIRMED', '已确认', 'success'],
      ['CONFIRMED_LOCKED', '已确认并锁定', 'info'],
      ['OVERDUE_CONFIRMATION_LOCKED', '逾期未确认已锁定', 'info'],
      ['OBJECTION_PROCESSING', '异议处理中', 'warning'],
      ['OBJECTION_OVERDUE_UNRESOLVED_LOCKED', '异议逾期未决已锁定', 'info'],
      ['OVERDUE_AFTER_OBJECTION_LOCKED', '异议后逾期已锁定', 'info']
    ]
    cases.forEach(([status, label, tag]) => {
      expect(resultStatusLabel(status)).toBe(label)
      expect(resultStatusTagType(status)).toBe(tag)
    })
  })

  it('未知结果状态原样显示 enum、tag 兜底 info；空值 → 未知状态', () => {
    expect(resultStatusLabel('SOME_FUTURE_STATUS')).toBe('SOME_FUTURE_STATUS')
    expect(resultStatusTagType('SOME_FUTURE_STATUS')).toBe('info')
    expect(resultStatusLabel(null)).toBe('未知状态')
  })

  it('异议主状态独立词表：仅 4 个有中文，未知一律「未知状态」', () => {
    expect(objectionMasterStatusLabel('OBJECTION_PROCESSING')).toBe('异议处理中')
    expect(objectionMasterStatusLabel('OBJECTION_MAINTAINED')).toBe('全部维持')
    expect(objectionMasterStatusLabel('OBJECTION_CORRECTED')).toBe('包含更正')
    expect(objectionMasterStatusLabel('OBJECTION_OVERDUE_UNRESOLVED_LOCKED')).toBe(
      '异议逾期未处理并锁定'
    )
    expect(objectionMasterStatusLabel('PUBLISHED')).toBe('未知状态')
    expect(objectionMasterStatusLabel('FUTURE_STATE')).toBe('未知状态')
    expect(objectionMasterStatusLabel(null)).toBe('未知状态')
  })
})

describe('格式化（旧 model:437-461）', () => {
  it('formatResultScore：数值/数字串两位小数，缺失/非数字 → 暂无', () => {
    expect(formatResultScore(88.5)).toBe('88.50')
    expect(formatResultScore(0)).toBe('0.00')
    expect(formatResultScore('91')).toBe('91.00')
    expect(formatResultScore(' 87.25 ')).toBe('87.25')
    expect(formatResultScore(null)).toBe('暂无')
    expect(formatResultScore('')).toBe('暂无')
    expect(formatResultScore('abc')).toBe('暂无')
    expect(formatResultScore(Number.NaN)).toBe('暂无')
  })

  it('formatBusinessDateTime：正则截取不换时区，不可解析 → 暂无', () => {
    expect(formatBusinessDateTime('2026-01-02T03:04:56')).toBe('2026-01-02 03:04')
    expect(formatBusinessDateTime('2026-01-02 03:04:00')).toBe('2026-01-02 03:04')
    expect(formatBusinessDateTime('2026-01-02')).toBe('暂无')
    expect(formatBusinessDateTime(null)).toBe('暂无')
    expect(formatBusinessDateTime(123)).toBe('暂无')
  })

  it('displayOrDash：null/空串 → 暂无', () => {
    expect(displayOrDash('A')).toBe('A')
    expect(displayOrDash(null)).toBe('暂无')
    expect(displayOrDash('')).toBe('暂无')
  })
})

describe('parsePersonalResultData fail-closed（旧 model:218-239）', () => {
  it('缺 currentResult 键抛中文错', () => {
    expect(() => parsePersonalResultData({ staffId: 1 })).toThrow(
      '个人考核结果响应缺少 currentResult'
    )
  })

  it('period 在场但非法抛「周期标识无效」', () => {
    expect(() =>
      parsePersonalResultData({ currentResult: null, period: { periodType: 'MONTHLY' } })
    ).toThrow('个人考核结果响应周期标识无效')
  })

  it('currentResult null 是稳定空应答；合法载荷原样解析', () => {
    const parsed = parsePersonalResultData({
      staffId: 7,
      period: { periodType: 'MONTHLY', periodKey: '2026-10' },
      currentResult: { resultId: 1, status: 'PUBLISHED', published: true }
    })
    expect(parsed.staffId).toBe(7)
    expect(parsed.period).toEqual({ periodType: 'MONTHLY', periodKey: '2026-10' })
    expect(parsed.currentResult).toEqual({ resultId: 1, status: 'PUBLISHED', published: true })
  })

  it('非对象 data 或数组 currentResult 抛错', () => {
    expect(() => parsePersonalResultData(null)).toThrow('个人考核结果响应无效，请稍后重试')
    expect(() => parsePersonalResultData({ currentResult: [1] })).toThrow(
      '个人考核结果响应格式无效'
    )
  })
})

describe('unpublished/published 投影（旧 model:254-292）', () => {
  it('未发布行只保留状态/版本五字段', () => {
    const row = {
      resultId: 3,
      status: 'PENDING_DEPARTMENT_RESULT',
      published: false,
      resultVersion: 9,
      resultRowVersion: 4,
      weightedRawScore: 99 // 载荷意外带入也被剥离
    }
    expect(unpublishedDisplay(row)).toEqual({
      resultId: 3,
      status: 'PENDING_DEPARTMENT_RESULT',
      published: false,
      resultVersion: 9,
      resultRowVersion: 4
    })
  })

  it('已发布行投影保留员工可见字段并剔除互评系字段', () => {
    const row = {
      resultId: 3,
      status: 'PUBLISHED',
      published: true,
      resultVersion: 9,
      resultRowVersion: 4,
      evaluators: [{ evaluatorId: 11, displayName: '张三' }],
      weightedRawScore: 88.5,
      personalGrade: 'A',
      department: {
        linked: true,
        coefficient: { displayValue: '1.02' },
        mutualComments: ['绝不能带出去']
      },
      publishedAt: '2026-11-01T10:00:00',
      actions: { canConfirm: true, canObject: false, deadline: '2026-11-05T18:00:00' }
    }
    const display = publishedDisplay(row) as PublishedDisplay
    expect(display.published).toBe(true)
    expect(display.evaluators).toHaveLength(1)
    expect(display.weightedRawScore).toBe(88.5)
    expect(display.personalGrade).toBe('A')
    expect(display.department).toEqual({
      linked: true,
      coefficient: { displayValue: '1.02' }
    })
    expect(display.publishedAt).toBe('2026-11-01T10:00:00')
    expect(display.actions).toEqual({
      canConfirm: true,
      canObject: false,
      deadline: '2026-11-05T18:00:00',
      closedReason: null
    })
  })

  it('confirmation 投影 10 字段：缺键诚实缺席、非对象 fail-closed、缺字段补 null', () => {
    const base = { resultId: 1, status: 'PUBLISHED', published: true }
    expect(parseConfirmationProjection(base)).toBeNull()
    expect(parseConfirmationProjection({ ...base, confirmation: null })).toBeNull()
    expect(() => parseConfirmationProjection({ ...base, confirmation: 'x' })).toThrow(
      '个人考核结果确认信息格式无效'
    )
    const parsed = parseConfirmationProjection({
      ...base,
      confirmation: { confirmationId: 5, roundNo: 2 }
    })
    expect(parsed).toEqual({
      confirmationId: 5,
      roundNo: 2,
      status: null,
      confirmationDeadlineAt: null,
      interactionDeadlineAt: null,
      applicableDeadline: null,
      resultDataLocked: null,
      hardLockAt: null,
      confirmedAt: null,
      confirmedByStaffId: null
    })
  })

  it('objections 投影：缺键 null、null 值 []、非数组抛错、行只留 3 字段', () => {
    const base = { resultId: 1, status: 'PUBLISHED', published: true }
    expect(parseObjectionsProjection(base)).toBeNull()
    expect(parseObjectionsProjection({ ...base, objections: null })).toEqual([])
    expect(() => parseObjectionsProjection({ ...base, objections: 'x' })).toThrow(
      '个人考核结果异议信息格式无效'
    )
    expect(
      parseObjectionsProjection({
        ...base,
        objections: [
          {
            objectionId: 1,
            status: 'OBJECTION_PROCESSING',
            submittedAt: '2026-11-02T09:00:00',
            itemVersion: 7
          }
        ]
      })
    ).toEqual([
      { objectionId: 1, status: 'OBJECTION_PROCESSING', submittedAt: '2026-11-02T09:00:00' }
    ])
  })

  it('actions 投影：缺失 → null；严格布尔；deadline/closedReason 须为字符串', () => {
    const base = { resultId: 1, status: 'PUBLISHED', published: true }
    expect(parseResultActions(base)).toBeNull()
    expect(parseResultActions({ ...base, actions: null })).toBeNull()
    expect(parseResultActions({ ...base, actions: { canConfirm: 'yes' } })).toEqual({
      canConfirm: false,
      canObject: false,
      deadline: null,
      closedReason: null
    })
  })
})

describe('命令坐标：expectedVersion 唯一来源 resultRowVersion（旧 model:470-484、568-580）', () => {
  it('确认命令返回 resultId + resultRowVersion，绝不用 resultVersion', () => {
    const command = personalResultConfirmCommand({
      resultId: 12,
      resultVersion: 99,
      resultRowVersion: 7
    })
    expect(command).toEqual({ resultId: 12, expectedVersion: 7 })
  })

  it('确认命令坐标缺失 fail-closed 抛中文错', () => {
    expect(() => personalResultConfirmCommand(null)).toThrow('无法确认本期考核结果，请刷新后重试')
    expect(() => personalResultConfirmCommand({ resultId: 12 })).toThrow(
      '考核结果已变化，请刷新后再确认'
    )
    expect(() => personalResultConfirmCommand({ resultId: 1, resultRowVersion: 1.5 })).toThrow(
      '考核结果已变化，请刷新后再确认'
    )
  })

  it('异议命令同款：resultId 非法与 resultRowVersion 缺失分别抛错', () => {
    expect(personalResultObjectionCommand({ resultId: 8, resultRowVersion: 3 })).toEqual({
      resultId: 8,
      expectedVersion: 3
    })
    expect(() => personalResultObjectionCommand({ resultId: 0, resultRowVersion: 3 })).toThrow(
      '无法提交异议，请刷新后重试'
    )
    expect(() => personalResultObjectionCommand({ resultId: 8 })).toThrow(
      '考核结果已变化，请刷新后再提交异议'
    )
  })
})

describe('操作显隐与封锁说明（旧 model:409-434、556-559）', () => {
  const actionsRow = (actions: Record<string, unknown>): PublishedDisplay =>
    publishedDisplay({
      resultId: 1,
      status: 'PUBLISHED',
      published: true,
      actions
    }) as PublishedDisplay

  it('canOffer*：权限码与后端动作均严格 true', () => {
    const row = actionsRow({ canConfirm: true, canObject: false })
    expect(canOfferPersonalResultConfirm(row, true)).toBe(true)
    expect(canOfferPersonalResultConfirm(row, false)).toBe(false)
    expect(canOfferPersonalResultObjection(row, true)).toBe(false)
    // 非严格 true 的权限一律拒绝
    expect(canOfferPersonalResultConfirm(row, asDirtyBackendPayload<boolean>(undefined))).toBe(
      false
    )
  })

  it('双后端动作均不可用 → 按 closedReason 映射；未知 → 兜底', () => {
    expect(
      personalResultActionNote(
        actionsRow({ canConfirm: false, canObject: false, closedReason: 'CONFIRMED' }),
        false,
        false
      )
    ).toBe('本期结果已确认')
    expect(
      personalResultActionNote(
        actionsRow({ canConfirm: false, canObject: false, closedReason: 'DEADLINE_PASSED' }),
        false,
        false
      )
    ).toBe('已过确认时间，不能再确认或提出异议')
    expect(
      personalResultActionNote(
        actionsRow({ canConfirm: false, canObject: false, closedReason: 'OBJECTION_PROCESSING' }),
        false,
        false
      )
    ).toBe('异议处理中，暂不能确认或再次提出异议')
    expect(
      personalResultActionNote(
        actionsRow({ canConfirm: false, canObject: false, closedReason: 'NOT_PENDING' }),
        false,
        false
      )
    ).toBe('当前不能确认或提出异议')
    expect(
      personalResultActionNote(
        actionsRow({ canConfirm: false, canObject: false, closedReason: 'FUTURE' }),
        false,
        false
      )
    ).toBe('当前不能确认或提出异议')
    expect(
      personalResultActionNote(actionsRow({ canConfirm: false, canObject: false }), false, false)
    ).toBe('当前不能确认或提出异议')
  })

  it('后端任一动作 true 但权限不足 → 权限文案；可提供 → null', () => {
    expect(
      personalResultActionNote(actionsRow({ canConfirm: true, canObject: false }), false, false)
    ).toBe('您没有确认或提出异议的权限')
    expect(
      personalResultActionNote(actionsRow({ canConfirm: true, canObject: true }), true, false)
    ).toBeNull()
    expect(personalResultActionNote(null, false, false)).toBe('当前不能确认或提出异议')
  })
})

describe('异议候选与进度解析（旧 model:537-550、588-610）', () => {
  it('候选只取 evaluatorId 为正整数的服务器快照行，displayName null 转空串', () => {
    const row = publishedDisplay({
      resultId: 1,
      status: 'PUBLISHED',
      published: true,
      evaluators: [
        { evaluatorId: 3, displayName: '李四' },
        { evaluatorId: 4, displayName: null },
        { evaluatorId: -1, displayName: '非法' },
        { evaluatorId: 1.5, displayName: '非法' },
        { displayName: '无 ID' }
      ]
    }) as PublishedDisplay
    expect(personalResultObjectionCandidates(row)).toEqual([
      { evaluatorId: 3, displayName: '李四' },
      { evaluatorId: 4, displayName: '' }
    ])
  })

  it('parseOwnObjectionsData：缺 objections / 缺 items 抛错；行只留 5 字段', () => {
    expect(() => parseOwnObjectionsData({})).toThrow('异议进度响应无效，请稍后重试')
    expect(() => parseOwnObjectionsData({ objections: {} })).toThrow('异议进度响应缺少 items')
    expect(() => parseOwnObjectionsData({ objections: { items: [null] } })).toThrow(
      '异议进度信息格式无效'
    )
    const rows = parseOwnObjectionsData({
      objections: {
        items: [
          {
            objectionId: 2,
            resultId: 8,
            status: 'OBJECTION_MAINTAINED',
            submittedAt: '2026-11-02T09:00:00',
            finalizedAt: '2026-11-03T09:00:00',
            itemVersion: 5,
            reason: '绝不消费'
          }
        ]
      }
    })
    expect(rows).toEqual([
      {
        objectionId: 2,
        resultId: 8,
        status: 'OBJECTION_MAINTAINED',
        submittedAt: '2026-11-02T09:00:00',
        finalizedAt: '2026-11-03T09:00:00'
      }
    ])
  })

  it('P0-5 防回归：Jackson2Object 将 null 序列化为 "" 空串时，currentResult/period/confirmation/objections 安全归一', () => {
    expect(
      parsePersonalResultData({
        staffId: 7,
        period: '',
        currentResult: ''
      })
    ).toEqual({
      staffId: 7,
      period: null,
      currentResult: null
    })
    const display = publishedDisplay({
      resultId: 12,
      status: 'PUBLISHED',
      published: true,
      resultVersion: 1,
      resultRowVersion: 2,
      personalScheme: '',
      personalCoefficient: '',
      comprehensiveReference: '',
      publishedAt: '',
      confirmation: '',
      objections: ''
    })
    expect(display?.personalScheme).toBeNull()
    expect(display?.personalCoefficient).toBeNull()
    expect(display?.comprehensiveReference).toBeNull()
    expect(display?.publishedAt).toBeNull()
    expect(display?.confirmation).toBeNull()
    expect(display?.objections).toEqual([])
  })
})
