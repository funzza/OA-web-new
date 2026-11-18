/**
 * T-0040 单元测试：考核进度纯函数与严格解析器
 * 对照旧源码（基准 76d3468）标注于各用例：
 * - progressModel.js:36-199 标签表 / :449-484 催办文案 / :955-1257 视觉角色与展示助手
 * - progressModel.js:606-952 employee-progress.v1 行/信封严格解析
 * - progressModel.js:501-604 催办五计数与异常对象解析
 */
import { describe, expect, it } from 'vitest'
import {
  PROGRESS_TAG_DRAFT_CLASS,
  employeeProgressStatusOptions,
  employeeProgressStatusLabel,
  employeeProgressStatusTagClass,
  employeeProgressStatusTagEffect,
  employeeProgressStatusTagType,
  evaluatorCompletionCountsNote,
  evaluatorCompletionLabel,
  evaluatorCompletionTagType,
  evaluatorOptionFullLabel,
  evaluatorScoreValueDisplay,
  evaluatorStateLabel,
  evaluatorStateTagClass,
  evaluatorStateTagType,
  evaluatorSubmittedLabel,
  formatMissingReasons,
  progressStaffNameDisplay,
  progressStageLabel,
  reminderEventLabel,
  reminderEventTypeOptions,
  scoreTotalText,
  selfAssessmentStateLabel,
  selfAssessmentStateTagClass,
  selfAssessmentStateTagType
} from '@/modules/performance-v2-hr/composables/progressLabels'
import {
  EMPLOYEE_PROGRESS_SCHEMA_VERSION,
  employeeProgressRowDisplay,
  parseEmployeeProgressListEnvelope,
  parseEmployeeProgressOptionsEnvelope
} from '@/modules/performance-v2-hr/composables/progressParse'
import {
  parseReminderDispatchEnvelope,
  reminderFailedSubjectReason,
  reminderSubjectTypeLabel
} from '@/modules/performance-v2-hr/composables/progressReminderParse'
import type { ApiResult } from '@/types/api'
import type { ProgressOptionEvaluator } from '@/modules/performance-v2-hr/composables/progressParse'

/** 构造完整 Result 信封 */
function envelope(data: unknown): ApiResult<unknown> {
  return { code: 0, message: 'success', data }
}

const PERIOD = { periodType: 'MONTHLY', periodKey: '2026-09' }

interface ProgressRowFixture {
  staffId?: unknown
  staffName?: unknown
  currentOrgId?: unknown
  currentOrgName?: unknown
  progressStatus?: unknown
  configurationComplete?: unknown
  selfAssessmentState?: unknown
  selfScore?: unknown
  evaluatorProgress?: unknown
  pendingReasons?: unknown
  departmentMutual?: unknown
  finalResult?: unknown
}

/** 构造一行合法 employee-progress.v1 原始行（可覆盖字段） */
function makeRow(overrides: ProgressRowFixture = {}): ProgressRowFixture {
  return {
    staffId: 9001,
    staffName: '张三',
    currentOrgId: 10,
    currentOrgName: '工程部',
    progressStatus: 'SCORE_PENDING',
    configurationComplete: true,
    selfAssessmentState: 'SUBMITTED',
    selfScore: { kpiScore: 80, bonus: 5, deduction: null, totalScore: 85 },
    evaluatorProgress: [
      {
        assignmentNo: 1,
        evaluatorId: 301,
        evaluatorName: '考核人甲',
        state: 'SUBMITTED',
        score: { kpiScore: 40, bonus: null, deduction: 2, totalScore: 38, submitted: true }
      },
      {
        assignmentNo: 2,
        evaluatorId: 302,
        evaluatorName: null,
        state: 'DRAFT',
        score: { kpiScore: 10, bonus: 1, deduction: null, totalScore: 11, submitted: false }
      }
    ],
    pendingReasons: ['待考核人评分', '待互评提交'],
    departmentMutual: { stageState: 'OPEN', submittedCount: 3, pendingCount: 2, expectedCount: 5 },
    finalResult: { status: 'UNRATED' },
    ...overrides
  }
}

interface ProgressListDataFixture {
  schemaVersion?: unknown
  period?: unknown
  items?: unknown
  page?: unknown
  pageSize?: unknown
  total?: unknown
  hasNext?: unknown
}

/** 构造完整列表信封 data（可覆盖字段） */
function makeListData(overrides: ProgressListDataFixture = {}): ProgressListDataFixture {
  return {
    schemaVersion: EMPLOYEE_PROGRESS_SCHEMA_VERSION,
    period: PERIOD,
    items: [makeRow()],
    page: 1,
    pageSize: 10,
    total: 1,
    hasNext: false,
    ...overrides
  }
}

describe('T-0040 进度状态五枚举映射（旧 progressModel.js:128-173,1011-1053,959-963）', () => {
  it('五枚举中文文案逐项冻结（CONFIG_INCOMPLETE→考核配置待完善 等）', () => {
    expect(employeeProgressStatusLabel('CONFIG_INCOMPLETE')).toBe('考核配置待完善')
    expect(employeeProgressStatusLabel('SELF_PENDING')).toBe('待员工提交自评')
    expect(employeeProgressStatusLabel('SCORE_PENDING')).toBe('待考核人完成评分')
    expect(employeeProgressStatusLabel('COMPLETED')).toBe('自评与评分已完成')
    expect(employeeProgressStatusLabel('UNKNOWN')).toBe('进度暂无法确认')
  })

  it('五枚举视觉角色：danger/warning/默认蓝(primary)/success/plain info（旧 :982-1019）', () => {
    expect(employeeProgressStatusTagType('CONFIG_INCOMPLETE')).toBe('danger')
    expect(employeeProgressStatusTagType('SELF_PENDING')).toBe('warning')
    expect(employeeProgressStatusTagType('SCORE_PENDING')).toBe('primary')
    expect(employeeProgressStatusTagType('COMPLETED')).toBe('success')
    expect(employeeProgressStatusTagType('UNKNOWN')).toBe('info')
    expect(employeeProgressStatusTagEffect('UNKNOWN')).toBe('plain')
    expect(employeeProgressStatusTagEffect('COMPLETED')).toBe('light')
    expect(employeeProgressStatusTagClass('COMPLETED')).toBe('')
  })

  it('未知/缺省值 fail-closed 回落 UNKNOWN（绝不落 success，旧 :998-1000,1150-1153）', () => {
    expect(employeeProgressStatusLabel('NOT_A_STATUS')).toBe('进度暂无法确认')
    expect(employeeProgressStatusLabel(null)).toBe('进度暂无法确认')
    expect(employeeProgressStatusTagType('NOT_A_STATUS')).toBe('info')
    expect(employeeProgressStatusTagType(null)).toBe('info')
    expect(employeeProgressStatusTagEffect('NOT_A_STATUS')).toBe('plain')
  })

  it('筛选下拉恰为五枚举（业务文案承载线值，旧 :959-963）', () => {
    const options = employeeProgressStatusOptions()
    expect(options.map((o) => o.value)).toEqual([
      'CONFIG_INCOMPLETE',
      'SELF_PENDING',
      'SCORE_PENDING',
      'COMPLETED',
      'UNKNOWN'
    ])
    expect(options[0].label).toBe('考核配置待完善')
  })

  it('自评五态文案与视觉（DRAFT 带 draft 类 + warning 底型，旧 :1049-1072,176-182）', () => {
    expect(selfAssessmentStateLabel('PENDING')).toBe('待填写自评')
    expect(selfAssessmentStateLabel('RETURNED')).toBe('自评已退回，待重新提交')
    expect(selfAssessmentStateLabel('SUBMITTED')).toBe('自评已提交')
    expect(selfAssessmentStateLabel('UNKNOWN')).toBe('自评进度暂无法确认')
    expect(selfAssessmentStateTagType('RETURNED')).toBe('danger')
    expect(selfAssessmentStateTagType('SUBMITTED')).toBe('success')
    expect(selfAssessmentStateTagType('DRAFT')).toBe('warning')
    expect(selfAssessmentStateTagClass('DRAFT')).toBe(PROGRESS_TAG_DRAFT_CLASS)
    expect(selfAssessmentStateTagClass('SUBMITTED')).toBe('')
  })

  it('考核人六态文案与视觉（WAITING_SELF=warning、NOT_STARTED=默认蓝、WITHDRAWN=danger，旧 :1082-1112,185-192）', () => {
    expect(evaluatorStateLabel('WAITING_SELF')).toBe('待员工提交自评')
    expect(evaluatorStateLabel('NOT_STARTED')).toBe('待考核人评分')
    expect(evaluatorStateLabel('DRAFT')).toBe('评分已保存，未提交')
    expect(evaluatorStateLabel('WITHDRAWN')).toBe('评分已撤回，待重新处理')
    expect(evaluatorStateLabel('UNKNOWN')).toBe('评分进度暂无法确认')
    expect(evaluatorStateTagType('WAITING_SELF')).toBe('warning')
    expect(evaluatorStateTagType('NOT_STARTED')).toBe('primary')
    expect(evaluatorStateTagType('WITHDRAWN')).toBe('danger')
    expect(evaluatorStateTagType('SUBMITTED')).toBe('success')
    expect(evaluatorStateTagClass('DRAFT')).toBe(PROGRESS_TAG_DRAFT_CLASS)
  })

  it('完成摘要三态：INCOMPLETE 是 warning 摘要角色、空值不点亮已完成（旧 :1121-1141,195-210）', () => {
    expect(evaluatorCompletionLabel('COMPLETED')).toBe('已完成')
    expect(evaluatorCompletionLabel('INCOMPLETE')).toBe('未完成')
    expect(evaluatorCompletionLabel('UNKNOWN')).toBe('暂无法判断')
    expect(evaluatorCompletionLabel(null)).toBe('暂无法判断')
    expect(evaluatorCompletionTagType('COMPLETED')).toBe('success')
    expect(evaluatorCompletionTagType('INCOMPLETE')).toBe('warning')
    expect(evaluatorCompletionTagType('UNKNOWN')).toBe('info')
  })
})

describe('T-0040 催办六枚举文案与异常对象标签（旧 :36-43,62-81,449-484）', () => {
  it('六枚举 PENDING_* 选项与中文文案', () => {
    const options = reminderEventTypeOptions()
    expect(options.map((o) => o.value)).toEqual([
      'PENDING_PUBLICATION',
      'PENDING_CONFIRMATION',
      'PENDING_OBJECTION',
      'PENDING_SELF_SUBMISSION',
      'PENDING_SCORE_SUBMISSION',
      'PENDING_MUTUAL_SUBMISSION'
    ])
    expect(reminderEventLabel('PENDING_PUBLICATION')).toBe('待发布')
    expect(reminderEventLabel('PENDING_MUTUAL_SUBMISSION')).toBe('待互评提交')
    expect(reminderEventLabel(null)).toBe('未知事件类型')
  })

  it('异常对象六类类型中文标签（原始 token 绝不外泄）', () => {
    expect(reminderSubjectTypeLabel('EMPLOYEE_FORM_SUBMISSION')).toBe('员工自评表')
    expect(reminderSubjectTypeLabel('MUTUAL_BATCH')).toBe('部门互评批次')
    expect(reminderSubjectTypeLabel('NOT_A_TYPE')).toBe('未知对象类型')
    expect(reminderSubjectTypeLabel(null)).toBe('未知对象类型')
  })

  it('两码原因中文文案与未知回落', () => {
    expect(reminderFailedSubjectReason('PERF_REMINDER_SUBJECT_UNREADABLE')).toBe(
      '待办对象数据无法读取'
    )
    expect(reminderFailedSubjectReason('PERF_REMINDER_RECIPIENT_UNAVAILABLE')).toBe(
      '待办对象缺少可用收件人'
    )
    expect(reminderFailedSubjectReason('PERF_OTHER')).toBe('未知原因')
  })
})

describe('T-0040 展示助手（旧 :388-397,429-431,1177-1257）', () => {
  it('员工名不带工号：缺名/空白回落「暂无」', () => {
    expect(progressStaffNameDisplay({ staffName: '李四' })).toBe('李四')
    expect(progressStaffNameDisplay({ staffName: '   ' })).toBe('暂无')
    expect(progressStaffNameDisplay({ staffName: null })).toBe('暂无')
    expect(progressStaffNameDisplay(null)).toBe('暂无')
  })

  it('尚欠事项顿号拼接与空态', () => {
    expect(formatMissingReasons(['待考核人评分', '待互评提交'])).toBe('待考核人评分、待互评提交')
    expect(formatMissingReasons([])).toBe('暂无')
    expect(formatMissingReasons(null)).toBe('暂无')
  })

  it('关联区段阶段走共享线值表（UNRATED→待最终评定、OPEN→已开放、未知→未知状态）', () => {
    expect(progressStageLabel('UNRATED')).toBe('待最终评定')
    expect(progressStageLabel('OPEN')).toBe('已开放')
    expect(progressStageLabel('NOT_STARTED')).toBe('未开始')
    expect(progressStageLabel('WEIRD')).toBe('未知状态')
  })

  it('分数注记：总分 X、缺分 —、已报送/未报送（旧 :1177-1198）', () => {
    expect(scoreTotalText({ kpiScore: 1, bonus: 2, deduction: 3, totalScore: 85 })).toBe('总分 85')
    expect(scoreTotalText({ kpiScore: null, bonus: null, deduction: null, totalScore: null })).toBe(
      '总分 —'
    )
    expect(scoreTotalText(null)).toBe('')
    expect(
      evaluatorSubmittedLabel({
        kpiScore: 1,
        bonus: 0,
        deduction: 0,
        totalScore: 1,
        submitted: true
      })
    ).toBe('已报送')
    expect(
      evaluatorSubmittedLabel({
        kpiScore: 1,
        bonus: 0,
        deduction: 0,
        totalScore: 1,
        submitted: false
      })
    ).toBe('未报送')
    expect(evaluatorSubmittedLabel(null)).toBe('')
    expect(evaluatorScoreValueDisplay(null, 'kpiScore')).toBe('—')
    expect(
      evaluatorScoreValueDisplay(
        { kpiScore: 40, bonus: null, deduction: 2, totalScore: 38, submitted: true },
        'bonus'
      )
    ).toBe('—')
  })

  it('考核人下拉完整文案：姓名（完成度），已正式提交 X / Y 项（旧 :1219-1257）', () => {
    const done = {
      evaluatorId: 301,
      evaluatorName: '考核人甲',
      completion: 'COMPLETED' as const,
      expectedTaskCount: 5,
      submittedTaskCount: 5,
      reason: null
    }
    expect(evaluatorOptionFullLabel(done)).toBe('考核人甲（已完成），已正式提交 5 / 5 项')
    const partial: ProgressOptionEvaluator = {
      evaluatorId: 302,
      evaluatorName: null,
      completion: 'INCOMPLETE',
      expectedTaskCount: 4,
      submittedTaskCount: 1,
      reason: '尚有 3 项未提交'
    }
    expect(evaluatorOptionFullLabel(partial)).toBe('姓名未维护（未完成），已正式提交 1 / 4 项')
    const unknown: ProgressOptionEvaluator = {
      evaluatorId: 303,
      evaluatorName: '考核人丙',
      completion: 'UNKNOWN',
      expectedTaskCount: null,
      submittedTaskCount: null,
      reason: '服务端投影缺失'
    }
    expect(evaluatorOptionFullLabel(unknown)).toBe('考核人丙（暂无法判断）')
    expect(evaluatorCompletionCountsNote(unknown)).toBe('')
  })
})

describe('T-0040 行与列表信封严格解析（旧 :711-843）', () => {
  it('合法行归一：分值/评分明细/尚欠事项/关联区段透传（旧 :711-778）', () => {
    const row = employeeProgressRowDisplay(makeRow())
    expect(row?.staffId).toBe(9001)
    expect(row?.progressStatus).toBe('SCORE_PENDING')
    expect(row?.selfScore?.totalScore).toBe(85)
    expect(row?.evaluatorProgress).toHaveLength(2)
    expect(row?.evaluatorProgress[1].evaluatorName).toBeNull()
    expect(row?.evaluatorProgress[1].state).toBe('DRAFT')
    expect(row?.evaluatorProgress[0].score?.submitted).toBe(true)
    expect(row?.departmentMutual?.stageState).toBe('OPEN')
    expect(row?.finalResult?.status).toBe('UNRATED')
  })

  it('Jackson2Object 空串防御：selfScore/score/currentOrg/关联区段为空串或含空串分值时归一为 null', () => {
    const row = employeeProgressRowDisplay(
      makeRow({
        staffName: '',
        currentOrgId: '',
        currentOrgName: '',
        selfScore: { kpiScore: '', bonus: '', deduction: '', totalScore: '' },
        evaluatorProgress: [
          {
            assignmentNo: 1,
            evaluatorId: 301,
            evaluatorName: '',
            state: 'DRAFT',
            score: { kpiScore: '', bonus: '', deduction: '', totalScore: '', submitted: false }
          }
        ],
        departmentMutual: '',
        finalResult: ''
      })
    )
    expect(row?.staffName).toBeNull()
    expect(row?.currentOrgId).toBeNull()
    expect(row?.currentOrgName).toBeNull()
    expect(row?.selfScore).toEqual({
      kpiScore: null,
      bonus: null,
      deduction: null,
      totalScore: null
    })
    expect(row?.evaluatorProgress[0].evaluatorName).toBeNull()
    expect(row?.evaluatorProgress[0].score).toEqual({
      kpiScore: null,
      bonus: null,
      deduction: null,
      totalScore: null,
      submitted: false
    })
    expect(row?.departmentMutual).toBeNull()
    expect(row?.finalResult).toBeNull()
  })

  it('非对象行返回 null（列表侧据此整包拒绝）', () => {
    expect(employeeProgressRowDisplay(null)).toBeNull()
    expect(employeeProgressRowDisplay('x')).toBeNull()
  })

  it('行级校验 fail-closed：缺员工编号/坏枚举/缺评分明细各自拒绝（旧 :714-757）', () => {
    expect(() => employeeProgressRowDisplay(makeRow({ staffId: null }))).toThrow(
      '员工考核进度行缺少有效员工编号'
    )
    expect(() => employeeProgressRowDisplay(makeRow({ progressStatus: 'DRAFT' }))).toThrow(
      '员工考核进度 员工考核进度 值无效'
    )
    expect(() => employeeProgressRowDisplay(makeRow({ selfAssessmentState: 'OPEN' }))).toThrow(
      '员工考核进度 自评状态 值无效'
    )
    expect(() => employeeProgressRowDisplay(makeRow({ evaluatorProgress: null }))).toThrow(
      '员工考核进度行缺少考核人评分明细'
    )
    expect(() => employeeProgressRowDisplay(makeRow({ configurationComplete: 'yes' }))).toThrow(
      '员工考核进度行的配置完成标记无效'
    )
  })

  it('列表信封 happy path：schemaVersion/周期/分页一致才通过', () => {
    const parsed = parseEmployeeProgressListEnvelope(envelope(makeListData()), PERIOD, 1)
    expect(parsed.items).toHaveLength(1)
    expect(parsed.total).toBe(1)
    expect(parsed.hasNext).toBe(false)
    expect(parsed.period).toEqual(PERIOD)
  })

  it('schemaVersion 不符 / 周期不符 / 分页不符 / hasNext 空转全部整包拒绝（旧 :791-843）', () => {
    expect(() =>
      parseEmployeeProgressListEnvelope(
        envelope(makeListData({ schemaVersion: 'other.v9' })),
        PERIOD,
        1
      )
    ).toThrow('员工考核进度接口版本与当前页面不一致')
    expect(() =>
      parseEmployeeProgressListEnvelope(
        envelope(makeListData({ period: { periodType: 'MONTHLY', periodKey: '2026-08' } })),
        PERIOD,
        1
      )
    ).toThrow('员工考核进度响应周期与请求不一致')
    expect(() =>
      parseEmployeeProgressListEnvelope(envelope(makeListData({ page: 2 })), PERIOD, 1)
    ).toThrow('员工考核进度分页与请求不一致')
    expect(() =>
      parseEmployeeProgressListEnvelope(
        envelope(makeListData({ hasNext: true, items: [] })),
        PERIOD,
        1
      )
    ).toThrow('员工考核进度分页不再推进')
  })
})

describe('T-0040 options 信封严格解析（旧 :882-952,845-869）', () => {
  interface ProgressOptionsDataFixture {
    schemaVersion?: unknown
    period?: unknown
    departments?: unknown
    evaluators?: unknown
  }

  function makeOptionsData(overrides: ProgressOptionsDataFixture = {}): ProgressOptionsDataFixture {
    return {
      schemaVersion: EMPLOYEE_PROGRESS_SCHEMA_VERSION,
      period: PERIOD,
      departments: [
        { orgId: 10, orgName: '工程部' },
        { orgId: 20, orgName: null }
      ],
      evaluators: [
        {
          evaluatorId: 301,
          evaluatorName: '考核人甲',
          completion: 'COMPLETED',
          expectedTaskCount: 5,
          submittedTaskCount: 5,
          reason: null
        },
        {
          evaluatorId: 302,
          evaluatorName: '考核人乙',
          completion: 'INCOMPLETE',
          expectedTaskCount: 4,
          submittedTaskCount: 1,
          reason: '尚有 3 项未提交'
        }
      ],
      ...overrides
    }
  }

  it('合法 options：部门含 null/空串名透传为 null、考核人 UNKNOWN 空串计数归一为 null（旧 :905-951）', () => {
    const parsed = parseEmployeeProgressOptionsEnvelope(
      envelope(
        makeOptionsData({
          departments: [
            { orgId: 10, orgName: '工程部' },
            { orgId: 20, orgName: '' }
          ],
          evaluators: [
            {
              evaluatorId: 301,
              evaluatorName: '考核人甲',
              completion: 'COMPLETED',
              expectedTaskCount: 5,
              submittedTaskCount: 5,
              reason: ''
            },
            {
              evaluatorId: 302,
              evaluatorName: '',
              completion: 'UNKNOWN',
              expectedTaskCount: '',
              submittedTaskCount: '',
              reason: '服务端投影缺失'
            }
          ]
        })
      ),
      PERIOD
    )
    expect(parsed.departments).toEqual([
      { orgId: 10, orgName: '工程部' },
      { orgId: 20, orgName: null }
    ])
    expect(parsed.evaluators[0].completion).toBe('COMPLETED')
    expect(parsed.evaluators[0].reason).toBeNull()
    expect(parsed.evaluators[1].evaluatorName).toBeNull()
    expect(parsed.evaluators[1].expectedTaskCount).toBeNull()
    expect(parsed.evaluators[1].submittedTaskCount).toBeNull()
  })

  it('完成摘要计数不变式：COMPLETED 需相等、INCOMPLETE 需 submitted<expected、UNKNOWN 不带计数（旧 :845-869）', () => {
    expect(() =>
      parseEmployeeProgressOptionsEnvelope(
        envelope(
          makeOptionsData({
            evaluators: [
              {
                evaluatorId: 1,
                evaluatorName: 'A',
                completion: 'COMPLETED',
                expectedTaskCount: 5,
                submittedTaskCount: 4,
                reason: null
              }
            ]
          })
        ),
        PERIOD
      )
    ).toThrow('考核人完成摘要计数与完成状态不一致')
    expect(() =>
      parseEmployeeProgressOptionsEnvelope(
        envelope(
          makeOptionsData({
            evaluators: [
              {
                evaluatorId: 1,
                evaluatorName: 'A',
                completion: 'INCOMPLETE',
                expectedTaskCount: 4,
                submittedTaskCount: 4,
                reason: 'r'
              }
            ]
          })
        ),
        PERIOD
      )
    ).toThrow('考核人完成摘要计数与未完成状态不一致')
    expect(() =>
      parseEmployeeProgressOptionsEnvelope(
        envelope(
          makeOptionsData({
            evaluators: [
              {
                evaluatorId: 1,
                evaluatorName: 'A',
                completion: 'UNKNOWN',
                expectedTaskCount: 1,
                submittedTaskCount: null,
                reason: 'r'
              }
            ]
          })
        ),
        PERIOD
      )
    ).toThrow('考核人完成摘要无法判断状态不应携带计数')
  })

  it('非 COMPLETED 必须携带 reason 文案（旧 :933-935）', () => {
    expect(() =>
      parseEmployeeProgressOptionsEnvelope(
        envelope(
          makeOptionsData({
            evaluators: [
              {
                evaluatorId: 1,
                evaluatorName: 'A',
                completion: 'INCOMPLETE',
                expectedTaskCount: 4,
                submittedTaskCount: 1,
                reason: null
              }
            ]
          })
        ),
        PERIOD
      )
    ).toThrow('员工考核进度筛选选项缺少完成说明')
  })
})

describe('T-0040 催办响应严格解析（旧 :501-604）', () => {
  it('五计数原样 + 异常对象全有形态（rootId/subjectId 十进制字符串保精度 + Jackson2Object 空串归一为 null）', () => {
    const result = parseReminderDispatchEnvelope(
      envelope({
        businessDate: '2026-11-11',
        actualPendingCount: 6,
        createdOutboxCount: 4,
        existingSameDayCount: 2,
        skippedCompletedCount: 0,
        failedSubjectCount: 2,
        failedSubjects: [
          {
            rootId: '9003123456789012345',
            subjectId: '100020',
            subjectType: 'EMPLOYEE_FORM_SUBMISSION',
            code: 'PERF_REMINDER_RECIPIENT_UNAVAILABLE',
            message: '收件人缺失'
          },
          {
            rootId: '',
            subjectId: '',
            subjectType: 'MUTUAL_BATCH',
            code: 'PERF_REMINDER_SUBJECT_UNREADABLE',
            message: '待办对象无法读取'
          }
        ]
      })
    )
    expect(result.businessDate).toBe('2026-11-11')
    expect(result.createdOutboxCount).toBe(4)
    expect(result.failedSubjectCount).toBe(2)
    expect(result.failedSubjects[0].rootId).toBe('9003123456789012345')
    expect(result.failedSubjects[1].rootId).toBeNull()
    expect(result.failedSubjects[1].subjectId).toBeNull()
    expect(result.failedSubjects[1].message).toBe('待办对象无法读取')
  })

  it('旧后端两诊断字段皆缺 → 0/[]（全有或全无，旧 :506-512）', () => {
    const result = parseReminderDispatchEnvelope(
      envelope({
        businessDate: '2026-11-11',
        actualPendingCount: 1,
        createdOutboxCount: 1,
        existingSameDayCount: 0,
        skippedCompletedCount: 0
      })
    )
    expect(result.failedSubjectCount).toBe(0)
    expect(result.failedSubjects).toEqual([])
  })

  it('只带计数不带明细 / 计数与明细不符 / 坏 subjectType / 坏 code 全部拒绝', () => {
    const base = {
      businessDate: '2026-11-11',
      actualPendingCount: 1,
      createdOutboxCount: 1,
      existingSameDayCount: 0,
      skippedCompletedCount: 0
    }
    expect(() =>
      parseReminderDispatchEnvelope(envelope({ ...base, failedSubjectCount: 1 }))
    ).toThrow('催办响应的异常对象诊断字段不完整')
    expect(() =>
      parseReminderDispatchEnvelope(
        envelope({
          ...base,
          failedSubjectCount: 2,
          failedSubjects: [
            {
              rootId: '1',
              subjectId: '2',
              subjectType: 'MUTUAL_BATCH',
              code: 'PERF_REMINDER_SUBJECT_UNREADABLE',
              message: 'm'
            }
          ]
        })
      )
    ).toThrow('催办响应的异常对象计数与明细不一致')
    expect(() =>
      parseReminderDispatchEnvelope(
        envelope({
          ...base,
          failedSubjectCount: 1,
          failedSubjects: [
            {
              rootId: '1',
              subjectId: '2',
              subjectType: 'NOT_A_TYPE',
              code: 'PERF_REMINDER_SUBJECT_UNREADABLE',
              message: 'm'
            }
          ]
        })
      )
    ).toThrow('催办响应的异常对象类型无效')
    expect(() =>
      parseReminderDispatchEnvelope(
        envelope({
          ...base,
          failedSubjectCount: 1,
          failedSubjects: [
            {
              rootId: '1',
              subjectId: '2',
              subjectType: 'MUTUAL_BATCH',
              code: 'PERF_UNKNOWN_CODE',
              message: 'm'
            }
          ]
        })
      )
    ).toThrow('催办响应的异常对象原因无效')
  })

  it('缺业务日期 / 非整数计数拒绝', () => {
    expect(() =>
      parseReminderDispatchEnvelope(
        envelope({
          actualPendingCount: 1,
          createdOutboxCount: 1,
          existingSameDayCount: 0,
          skippedCompletedCount: 0
        })
      )
    ).toThrow('催办结果缺少业务日期')
    expect(() =>
      parseReminderDispatchEnvelope(
        envelope({
          ...{
            businessDate: '2026-11-11',
            createdOutboxCount: 1,
            existingSameDayCount: 0,
            skippedCompletedCount: 0
          },
          actualPendingCount: 1.5
        })
      )
    ).toThrow('催办响应的实际待办计数无效')
  })
})
