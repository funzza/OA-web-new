/**
 * T-0039 员工绩效评分模型单测（目录解析与列表只读投影）
 * 对照旧 evaluatorScoreModel.js（基准 76d3468）与 shared/resultReasons 的
 * 结构化拒收解析；纯函数直测，零请求（D19）。
 */
import { describe, it, expect } from 'vitest'
import type { ScoreAssignmentItem, ScoreAssignmentsData } from '@/api/performance-v2-eval'
import {
  assignmentStageKey,
  employeeSelfReportLabel,
  employeeSelfScoreView,
  isAssignmentSetVersionToken,
  myScoreStageLabel,
  parseAssignmentsEnvelope,
  personalCoefficientView,
  personalGradeView,
  reportStatusLabel
} from '@/modules/performance-v2-eval/composables/evaluatorScoreModel'
import {
  assignmentOverview,
  assignmentProgressLine,
  predictablyIncompleteItems,
  requiredSubmissionItems,
  scoreIssueDetails,
  selectedSubmissionItems
} from '@/modules/performance-v2-eval/composables/evaluatorScoreOverview'

/** 合法目录载荷（assignmentSetVersion 为无符号 64 位十进制文本） */
function assignmentsData(items: ScoreAssignmentItem[]): ScoreAssignmentsData {
  return {
    assignmentSetVersion: '18446744073709551615',
    assignmentSetHash: 'set-hash-1',
    items: items
  }
}

/** 基础行：已提交自评 + DRAFT 待报 */
function baseItem(overrides: Record<string, unknown>): ScoreAssignmentItem {
  return {
    staffId: 42,
    staffName: '张三',
    employeeFormState: 'SUBMITTED',
    employeeSubmittedAt: '2026-10-12T09:30:00',
    scoreCopyId: 7,
    status: 'DRAFT',
    expectedVersion: 3,
    requiredForCurrentSubmission: true,
    ...overrides
  }
}

describe('parseAssignmentsEnvelope：fail-closed 解析（旧 model:230-273）', () => {
  it('合法载荷原样保留版本十进制文本与附加展示列', () => {
    const parsed = parseAssignmentsEnvelope({
      data: assignmentsData([
        baseItem({
          employeeSelfScoreTotal: 66,
          myScoreTotal: null,
          personalResultState: 'FINAL',
          personalCoefficient: '1.235',
          personalGrade: 'A'
        })
      ])
    })
    expect(parsed.assignmentSetVersion).toBe('18446744073709551615')
    expect(typeof parsed.assignmentSetVersion).toBe('string')
    expect(parsed.assignmentSetHash).toBe('set-hash-1')
    expect(parsed.items[0].staffId).toBe(42)
    expect(parsed.items[0].requiredForCurrentSubmission).toBe(true)
    expect(parsed.items[0].personalResultState).toBe('FINAL')
    // 缺键的附加事实折叠 null（与服务端「无值」可区分）
    expect(parsed.items[0].myScoreTotal).toBeNull()
  })

  it('版本非十进制文本 / 哈希缺失 / 列表缺失 / 行字段形状不符 均抛错', () => {
    const bad = (data: unknown) => () => parseAssignmentsEnvelope({ data: data as never })
    expect(bad(assignmentsData([baseItem({})]))).not.toThrow()
    expect(bad({ ...assignmentsData([]), assignmentSetVersion: 123 })).toThrow(
      '评分任务集合版本无效，请刷新后重试'
    )
    expect(bad({ ...assignmentsData([]), assignmentSetVersion: '12a3' })).toThrow()
    expect(bad({ ...assignmentsData([]), assignmentSetHash: '' })).toThrow(
      '评分任务集合摘要无效，请刷新后重试'
    )
    expect(bad({ assignmentSetVersion: '1', assignmentSetHash: 'h' })).toThrow(
      '评分任务列表无效，请刷新后重试'
    )
    expect(bad(assignmentsData([baseItem({ expectedVersion: '3' })]))).toThrow(
      '评分任务列表项无效，请刷新后重试'
    )
    expect(bad(assignmentsData([baseItem({ requiredForCurrentSubmission: 1 })]))).toThrow()
  })

  it('isAssignmentSetVersionToken 冻结口径：仅非空纯十进制字符串', () => {
    expect(isAssignmentSetVersionToken('18446744073709551615')).toBe(true)
    expect(isAssignmentSetVersionToken('0')).toBe(true)
    expect(isAssignmentSetVersionToken('')).toBe(false)
    expect(isAssignmentSetVersionToken('1e3')).toBe(false)
    expect(isAssignmentSetVersionToken(123)).toBe(false)
    expect(isAssignmentSetVersionToken(null)).toBe(false)
  })
})

describe('assignmentStageKey 互斥优先级（旧 model:398-409）', () => {
  it('等待自评优先于一切副本状态', () => {
    expect(assignmentStageKey(baseItem({ employeeFormState: 'NOT_STARTED' }) as never)).toBe(
      'waitingSelf'
    )
  })
  it('自评可见 + required + 非 SUBMITTED → pendingSubmit', () => {
    expect(assignmentStageKey(baseItem({ status: 'DRAFT' }) as never)).toBe('pendingSubmit')
    expect(assignmentStageKey(baseItem({ status: 'WITHDRAWN' }) as never)).toBe('pendingSubmit')
  })
  it('已报送 / 尚未评分 / 草稿撤回 / 未知 各归其位', () => {
    expect(
      assignmentStageKey(
        baseItem({ status: 'SUBMITTED', requiredForCurrentSubmission: false }) as never
      )
    ).toBe('submitted')
    expect(
      assignmentStageKey(
        baseItem({ status: 'NOT_STARTED', requiredForCurrentSubmission: false }) as never
      )
    ).toBe('notScored')
    expect(
      assignmentStageKey(
        baseItem({ status: 'DRAFT', requiredForCurrentSubmission: false }) as never
      )
    ).toBe('draftOrWithdrawn')
    expect(
      assignmentStageKey(
        baseItem({ status: 'INVALIDATED', requiredForCurrentSubmission: false }) as never
      )
    ).toBe('unknown')
  })
})

describe('assignmentOverview 去重与两段完成语义（旧 model:425-494）', () => {
  it('同人多行保留最阻塞阶段，互斥计数恒等于总人数', () => {
    const parsed = parseAssignmentsEnvelope({
      data: assignmentsData([
        baseItem({ staffId: 1, status: 'SUBMITTED', requiredForCurrentSubmission: false }),
        baseItem({ staffId: 1, status: 'DRAFT', requiredForCurrentSubmission: true })
      ])
    })
    const overview = assignmentOverview(parsed)
    expect(overview.total).toBe(1)
    expect(overview.stages.pendingSubmit).toBe(1)
    expect(overview.stages.submitted).toBe(0)
    expect(overview.incomplete).toBe(true)
    expect(overview.doneLabel).toBe('有待统一报送的评分')
  })

  it('全员完成时进度句追加「本期评分任务已完成」', () => {
    const parsed = parseAssignmentsEnvelope({
      data: assignmentsData([
        baseItem({ status: 'SUBMITTED', requiredForCurrentSubmission: false })
      ])
    })
    expect(assignmentProgressLine(assignmentOverview(parsed))).toBe(
      '共 1 人，已报送 1。本期评分任务已完成'
    )
  })

  it('零计数阶段省略且 unknown 单列', () => {
    const parsed = parseAssignmentsEnvelope({
      data: assignmentsData([
        baseItem({ status: 'INVALIDATED', requiredForCurrentSubmission: false })
      ])
    })
    expect(assignmentProgressLine(assignmentOverview(parsed))).toBe('共 1 人，状态暂无法确认 1')
  })
})

describe('列表只读投影（旧 model:283-394）：缺值 —、形状不可用「状态暂无法确认」', () => {
  it('员工自评状态列三分支', () => {
    expect(employeeSelfReportLabel(baseItem({}) as never)).toEqual({
      label: '已提交自评',
      tagType: 'success',
      submittedAt: '2026-10-12T09:30:00'
    })
    expect(employeeSelfReportLabel(baseItem({ employeeFormState: 'DRAFT' }) as never).label).toBe(
      '待员工提交自评'
    )
    expect(employeeSelfReportLabel(baseItem({ employeeFormState: 'WEIRD' }) as never).label).toBe(
      '状态暂无法确认'
    )
  })

  it('员工自评分/我的评分：null→—，合法数字原样，坏形状 fail-closed', () => {
    expect(employeeSelfScoreView({ employeeSelfScoreTotal: null } as never)).toEqual({
      text: '—',
      kind: 'unavailable'
    })
    expect(employeeSelfScoreView({ employeeSelfScoreTotal: 66 } as never)).toEqual({
      text: '66',
      kind: 'value'
    })
    expect(employeeSelfScoreView({ employeeSelfScoreTotal: '66' } as never)).toEqual({
      text: '状态暂无法确认',
      kind: 'unknown'
    })
    expect(employeeSelfScoreView({ employeeSelfScoreTotal: -1 } as never)).toEqual({
      text: '状态暂无法确认',
      kind: 'unknown'
    })
    expect(
      myScoreStageLabel({ status: 'NOT_STARTED', employeeFormState: 'SUBMITTED' } as never).label
    ).toBe('可开始评分')
    expect(
      myScoreStageLabel({ status: 'WITHDRAWN', employeeFormState: 'SUBMITTED' } as never).label
    ).toBe('已撤回，待重新评分')
  })

  it('个人系数仅 FINAL 按存储文本两位四舍五入，绝不本地推导', () => {
    expect(
      personalCoefficientView({
        personalResultState: 'FINAL',
        personalCoefficient: '1.235'
      } as never)
    ).toEqual({
      text: '1.24',
      kind: 'final'
    })
    expect(
      personalCoefficientView({ personalResultState: 'FINAL', personalCoefficient: '1.2' } as never)
    ).toEqual({
      text: '1.20',
      kind: 'final'
    })
    expect(
      personalCoefficientView({ personalResultState: 'FINAL', personalCoefficient: 1.2 } as never)
    ).toEqual({
      text: '状态暂无法确认',
      kind: 'unknown'
    })
    expect(personalCoefficientView({ personalResultState: 'PENDING' } as never)).toEqual({
      text: '—',
      kind: 'pending'
    })
    expect(personalCoefficientView({ personalResultState: 'OTHER' } as never)).toEqual({
      text: '状态暂无法确认',
      kind: 'unknown'
    })
  })

  it('等级列：PENDING 待测算、FINAL 附「最终结果」角标、坏形状 fail-closed', () => {
    expect(personalGradeView({ personalResultState: 'PENDING' } as never)).toEqual({
      text: '待测算',
      kind: 'pending',
      tagType: 'info',
      finalMarker: ''
    })
    expect(
      personalGradeView({ personalResultState: 'FINAL', personalGrade: 'A' } as never)
    ).toEqual({
      text: 'A',
      kind: 'final',
      tagType: 'success',
      finalMarker: '最终结果'
    })
    expect(
      personalGradeView({ personalResultState: 'FINAL', personalGrade: '' } as never).text
    ).toBe('状态暂无法确认')
  })

  it('报送状态列与我的评分状态列的混合语义（旧 model:385-394）', () => {
    expect(
      reportStatusLabel(
        baseItem({ status: 'SUBMITTED', requiredForCurrentSubmission: false }) as never
      ).label
    ).toBe('已报送')
    expect(reportStatusLabel(baseItem({}) as never).label).toBe('待统一报送')
    expect(
      reportStatusLabel(
        baseItem({ status: 'NOT_STARTED', requiredForCurrentSubmission: false }) as never
      ).label
    ).toBe('尚未评分')
    expect(
      reportStatusLabel(
        baseItem({ status: 'INVALIDATED', requiredForCurrentSubmission: false }) as never
      ).label
    ).toBe('已失效')
    expect(reportStatusLabel(baseItem({ employeeFormState: 'NOT_STARTED' }) as never).label).toBe(
      '等待员工自评'
    )
  })
})

describe('必报集合与漂移决算（旧 model:571-616）', () => {
  const parsed = parseAssignmentsEnvelope({
    data: assignmentsData([
      baseItem({ staffId: 1, scoreCopyId: 11, expectedVersion: 1 }),
      baseItem({
        staffId: 2,
        scoreCopyId: 22,
        expectedVersion: 2,
        requiredForCurrentSubmission: false
      }),
      baseItem({ staffId: 3, scoreCopyId: 33, expectedVersion: 3 })
    ])
  })

  it('requiredSubmissionItems 保持稳定服务端顺序', () => {
    expect(requiredSubmissionItems(parsed).map((item) => item.staffId)).toEqual([1, 3])
  })

  it('selectedSubmissionItems 决算：目录身份原样、顺序不变、非法 id 不扩集', () => {
    const items = selectedSubmissionItems(parsed, [3, 1, 999, 'x' as never])
    expect(items.map((item) => item.staffId)).toEqual([1, 3])
    expect(items[1]).toMatchObject({ staffId: 3, scoreCopyId: 33, expectedVersion: 3 })
    expect(selectedSubmissionItems(parsed, [])).toEqual([])
  })

  it('predictablyIncompleteItems：仅自评可见且 NOT_STARTED 阻断', () => {
    const mixed = parseAssignmentsEnvelope({
      data: assignmentsData([
        baseItem({ staffId: 1, status: 'NOT_STARTED' }),
        baseItem({ staffId: 2, status: 'NOT_STARTED', employeeFormState: 'NOT_STARTED' }),
        baseItem({ staffId: 3, status: 'DRAFT' })
      ])
    })
    expect(predictablyIncompleteItems(mixed).map((item) => item.staffId)).toEqual([1])
  })
})

describe('scoreIssueDetails：结构化拒收解析（旧 model:544-568）', () => {
  const resolveName = (staffId: number) => (staffId === 42 ? '张三' : '')

  it('PERF_SCORE_INCOMPLETE details 十进制字符串 staffId 兼容，scoreCopyIds 永不外泄', () => {
    const entries = scoreIssueDetails(
      {
        code: -1,
        message: 'x',
        data: {
          reasonCode: 'PERF_SCORE_INCOMPLETE',
          details: [
            { staffId: '42', scoreCopyIds: [7, 8], code: 'PERF_SCORE_INCOMPLETE' },
            { staffId: 43, code: '' }
          ]
        }
      },
      resolveName
    )
    expect(entries).toEqual([
      { staffId: 42, name: '张三', reasonCode: 'PERF_SCORE_INCOMPLETE' },
      { staffId: 43, name: '未命名员工', reasonCode: '' }
    ])
    expect(JSON.stringify(entries)).not.toContain('scoreCopyIds')
  })

  it('非本页两类拒收 reason 返回空数组', () => {
    expect(
      scoreIssueDetails(
        { code: -1, data: { reasonCode: 'PERF_STALE_VERSION', details: [{ staffId: 1 }] } },
        resolveName
      )
    ).toEqual([])
  })

  it('P0-5 防回归：Jackson2Object 空串 "" 的附加分数字段按缺失处理，显示 — 而非不可确认', () => {
    const parsed = parseAssignmentsEnvelope({
      data: assignmentsData([
        baseItem({
          employeeSelfScoreTotal: '',
          myScoreTotal: ''
        })
      ])
    })
    expect(parsed.items[0].employeeSelfScoreTotal).toBeNull()
    expect(parsed.items[0].myScoreTotal).toBeNull()
    expect(employeeSelfScoreView({ employeeSelfScoreTotal: '' } as never)).toEqual({
      text: '—',
      kind: 'unavailable'
    })
  })
})
