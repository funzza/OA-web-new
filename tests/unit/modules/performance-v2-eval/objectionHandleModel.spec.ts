/**
 * T-0039 考核人异议处理模型纯函数单测
 * 对照旧 objectionHandleModel.js（76d3468 基准，行为零改动）：
 * 状态机显隐公式、GET 行冻结字段 fail-closed 解析、命令坐标（expectedVersion
 * 唯一来源 itemVersion）、normalizeCorrectionInput 校验分支、重放同一性、
 * 服务端结论文案与页面局部周期标签。
 */
import { describe, expect, it } from 'vitest'
import {
  canOfferItemHandle,
  canOfferLateNote,
  employeeIdentityLabel,
  finalConclusionLabel,
  formatPeriodLabel,
  isItemReadOnly,
  itemHandleCommand,
  itemStatusLabel,
  itemStatusTagType,
  lateNoteCommand,
  masterStatusLabel,
  normalizeCorrectionInput,
  parseHandleResponseEnvelope,
  parseHandlingItemsEnvelope,
  parseLateNoteResponseEnvelope,
  preservedResultOf,
  sameCorrection,
  waitingForOtherItemsLabel,
  UNRESOLVED_EMPLOYEE_NAME_LABEL,
  type ParsedHandlingItemRow
} from '@/modules/performance-v2-eval/composables/objectionHandleModel'

function row(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    itemId: 11,
    objectionId: 3,
    objectionStatus: 'OBJECTION_PROCESSING',
    employeeStaffId: 5,
    employeeStaffName: '张三',
    status: 'PENDING',
    itemVersion: 4,
    resolutionNoteWritten: false,
    ...overrides
  }
}

describe('状态机显隐公式（旧 MODEL:208-230）', () => {
  it('PENDING + OBJECTION_PROCESSING 可处理、不可补录、非只读', () => {
    const item = row()
    expect(canOfferItemHandle(item)).toBe(true)
    expect(canOfferLateNote(item)).toBe(false)
    expect(isItemReadOnly(item)).toBe(false)
  })

  it('PENDING 但异议已锁定：处理与补录皆不可用（只读）', () => {
    const item = row({ objectionStatus: 'OBJECTION_OVERDUE_UNRESOLVED_LOCKED' })
    expect(canOfferItemHandle(item)).toBe(false)
    expect(canOfferLateNote(item)).toBe(false)
    expect(isItemReadOnly(item)).toBe(true)
  })

  it('OVERDUE_UNRESOLVED + 锁定 + 未写过说明：可补录（一次性）', () => {
    const item = row({
      status: 'OVERDUE_UNRESOLVED',
      objectionStatus: 'OBJECTION_OVERDUE_UNRESOLVED_LOCKED',
      resolutionNoteWritten: false
    })
    expect(canOfferItemHandle(item)).toBe(false)
    expect(canOfferLateNote(item)).toBe(true)
    expect(isItemReadOnly(item)).toBe(false)
  })

  it('OVERDUE_UNRESOLVED + 锁定 + 已写过说明：补录入口关闭（只读）', () => {
    const item = row({
      status: 'OVERDUE_UNRESOLVED',
      objectionStatus: 'OBJECTION_OVERDUE_UNRESOLVED_LOCKED',
      resolutionNoteWritten: true
    })
    expect(canOfferLateNote(item)).toBe(false)
    expect(isItemReadOnly(item)).toBe(true)
  })

  it('非对象入参一律 false（fail-closed）', () => {
    expect(canOfferItemHandle(null)).toBe(false)
    expect(canOfferLateNote(undefined)).toBe(false)
    expect(isItemReadOnly('x')).toBe(true)
  })
})

describe('员工展示身份（旧 MODEL:40,183-201）', () => {
  it('正常目录名直接展示并去首尾空白', () => {
    expect(employeeIdentityLabel(row({ employeeStaffName: ' 张三 ' }))).toBe('张三')
  })

  it('缺失/非字符串/空白一律中性占位，绝不回退 employeeStaffId', () => {
    expect(employeeIdentityLabel(row({ employeeStaffName: null }))).toBe(
      UNRESOLVED_EMPLOYEE_NAME_LABEL
    )
    expect(employeeIdentityLabel(row({ employeeStaffName: undefined }))).toBe(
      UNRESOLVED_EMPLOYEE_NAME_LABEL
    )
    expect(employeeIdentityLabel(row({ employeeStaffName: '   ' }))).toBe(
      UNRESOLVED_EMPLOYEE_NAME_LABEL
    )
    expect(employeeIdentityLabel(row({ employeeStaffName: 123 }))).toBe(
      UNRESOLVED_EMPLOYEE_NAME_LABEL
    )
    expect(employeeIdentityLabel(null)).toBe(UNRESOLVED_EMPLOYEE_NAME_LABEL)
  })

  it('纯数字目录名按泄漏工号拒绝，渲染占位', () => {
    expect(employeeIdentityLabel(row({ employeeStaffName: '10086' }))).toBe(
      UNRESOLVED_EMPLOYEE_NAME_LABEL
    )
  })
})

describe('GET /objections 投影解析（旧 MODEL:129-167）', () => {
  it('裁剪为冻结 8 字段、多余字段丢弃、归一化说明布尔、透传分页', () => {
    const parsed = parseHandlingItemsEnvelope({
      data: {
        items: {
          items: [row({ extraField: '应被丢弃', resolutionNoteWritten: undefined })],
          page: 2,
          pageSize: 200,
          total: 41,
          hasNext: true
        }
      }
    })
    expect(parsed.rows).toHaveLength(1)
    expect(Object.keys(parsed.rows[0]).sort()).toEqual(
      [
        'employeeStaffId',
        'employeeStaffName',
        'itemId',
        'itemVersion',
        'objectionId',
        'objectionStatus',
        'resolutionNoteWritten',
        'status'
      ].sort()
    )
    expect((parsed.rows[0] as ParsedHandlingItemRow).resolutionNoteWritten).toBe(false)
    expect(parsed.page).toBe(2)
    expect(parsed.pageSize).toBe(200)
    expect(parsed.total).toBe(41)
    expect(parsed.hasNext).toBe(true)
  })

  it('缺失字段按 null 复制；分页字段缺省 page=1/pageSize=20/total=行数/hasNext=false', () => {
    const parsed = parseHandlingItemsEnvelope({
      data: {
        items: {
          items: [
            {
              itemId: 1,
              objectionId: 2,
              objectionStatus: 'OBJECTION_PROCESSING',
              status: 'PENDING',
              itemVersion: 9
            }
          ]
        }
      }
    })
    const first = parsed.rows[0] as ParsedHandlingItemRow
    expect(first.employeeStaffId).toBeNull()
    expect(first.employeeStaffName).toBeNull()
    expect(first.resolutionNoteWritten).toBe(false)
    expect(parsed.page).toBe(1)
    expect(parsed.pageSize).toBe(20)
    expect(parsed.total).toBe(1)
    expect(parsed.hasNext).toBe(false)
  })

  it('fail-closed：载荷缺 data/items、行非对象、坐标非正整数、状态缺失', () => {
    expect(() => parseHandlingItemsEnvelope(null)).toThrow('异议处理项响应无效，请稍后重试')
    expect(() => parseHandlingItemsEnvelope({ data: {} })).toThrow('异议处理项响应无效，请稍后重试')
    expect(() => parseHandlingItemsEnvelope({ data: { items: {} } })).toThrow(
      '异议处理项响应缺少 items'
    )
    // data.items 真值但非对象与缺失同归「响应无效」（旧 MODEL:132 判定含
    // typeof data.items !== 'object'）
    expect(() => parseHandlingItemsEnvelope({ data: { items: 'x' } })).toThrow(
      '异议处理项响应无效，请稍后重试'
    )
    // data.items 为数组（对象）时进入分页检查，其 items 非数组才报「缺少 items」
    expect(() => parseHandlingItemsEnvelope({ data: { items: [] } })).toThrow(
      '异议处理项响应缺少 items'
    )
    expect(() => parseHandlingItemsEnvelope({ data: { items: { items: ['x'] } } })).toThrow(
      '异议处理项信息格式无效'
    )
    expect(() =>
      parseHandlingItemsEnvelope({ data: { items: { items: [row({ itemVersion: 0 })] } } })
    ).toThrow('异议处理项缺少有效的 itemId/objectionId/itemVersion')
    expect(() =>
      parseHandlingItemsEnvelope({ data: { items: { items: [row({ itemVersion: 1.5 })] } } })
    ).toThrow('异议处理项缺少有效的 itemId/objectionId/itemVersion')
    expect(() =>
      parseHandlingItemsEnvelope({ data: { items: { items: [row({ status: '' })] } } })
    ).toThrow('异议处理项缺少处理状态')
    expect(() =>
      parseHandlingItemsEnvelope({ data: { items: { items: [row({ objectionStatus: null })] } } })
    ).toThrow('异议处理项缺少异议主状态')
  })

  it('preservedResultOf：BusinessError 解 raw 为原始 Result，无 raw 的 rejection 原样透传', () => {
    const raw = {
      code: -1,
      message: '业务失败',
      data: { reasonCode: 'PERF_FORBIDDEN', details: [] }
    }
    const businessError = Object.assign(new Error('业务失败'), { code: -1, raw })
    expect(preservedResultOf(businessError)).toBe(raw)
    const guarded = Object.assign(new Error('本地守卫'), {
      code: -1,
      data: { reasonCode: 'PERF_PERIOD_REQUIRED', details: [] }
    })
    expect(preservedResultOf(guarded)).toBe(guarded)
    // 无 raw 的普通 rejection（传输失败/解析 fail-closed）原样透传
    const plain = new Error('纯传输错误')
    expect(preservedResultOf(plain)).toBe(plain)
    expect(preservedResultOf(null)).toBeNull()
  })
})

describe('命令坐标（旧 MODEL:239-279）：expectedVersion 唯一来源 itemVersion', () => {
  it('itemHandleCommand 取行 objectionId/itemVersion + 登录考核人编号', () => {
    expect(itemHandleCommand(row(), 77)).toEqual({
      objectionId: 3,
      evaluatorId: 77,
      expectedVersion: 4
    })
  })

  it('itemHandleCommand fail-closed：缺 objectionId/itemVersion/evaluatorStaffId', () => {
    expect(() => itemHandleCommand(row({ objectionId: null }), 77)).toThrow(
      '缺少该处理项的 objectionId，无法处理'
    )
    expect(() => itemHandleCommand(row({ itemVersion: undefined }), 77)).toThrow(
      '缺少该处理项的 itemVersion，无法处理'
    )
    expect(() => itemHandleCommand(row(), null)).toThrow(
      '缺少本人（登录考核人）的考核人编号，无法处理'
    )
    expect(() => itemHandleCommand(row(), 0)).toThrow(
      '缺少本人（登录考核人）的考核人编号，无法处理'
    )
  })

  it('lateNoteCommand 取行 objectionId/itemId/itemVersion；缺失即 fail-closed', () => {
    expect(lateNoteCommand(row())).toEqual({ objectionId: 3, itemId: 11, expectedVersion: 4 })
    expect(() => lateNoteCommand(row({ itemId: -1 }))).toThrow(
      '缺少该处理项的 itemId，无法补录说明'
    )
    expect(() => lateNoteCommand(row({ objectionId: 'x' }))).toThrow(
      '缺少该处理项的 objectionId，无法补录说明'
    )
    expect(() => lateNoteCommand(row({ itemVersion: null }))).toThrow(
      '缺少该处理项的 itemVersion，无法补录说明'
    )
  })
})

describe('normalizeCorrectionInput 校验分支（旧 MODEL:335-379）', () => {
  const valid = {
    kpiItems: [
      { key: ' kpi.a ', score: 10 },
      { key: 'kpi.b', score: 0 }
    ],
    bonus: 20,
    deduction: 0,
    remark: ' 备注 '
  }

  it('合法输入归一化：key trim 去重、remark trim、非空 remark 保留', () => {
    expect(normalizeCorrectionInput(valid)).toEqual({
      kpiItems: [
        { key: 'kpi.a', score: 10 },
        { key: 'kpi.b', score: 0 }
      ],
      bonus: 20,
      deduction: 0,
      remark: '备注'
    })
  })

  it('空白 remark 归一为 null；客户端绝不派生总分/等级/系数字段', () => {
    const normalized = normalizeCorrectionInput({ ...valid, remark: '   ' })
    expect(normalized.remark).toBeNull()
    expect(Object.keys(normalized).sort()).toEqual(['bonus', 'deduction', 'kpiItems', 'remark'])
  })

  it('非对象/空 KPI 列表直接阻断', () => {
    expect(() => normalizeCorrectionInput(null)).toThrow('更正内容格式无效')
    expect(() => normalizeCorrectionInput([])).toThrow('更正内容格式无效')
    expect(() => normalizeCorrectionInput({ ...valid, kpiItems: [] })).toThrow(
      '更正内容必须包含本人 KPI 评分列表，且需完整覆盖考核表冻结的 KPI 键'
    )
    expect(() => normalizeCorrectionInput({ ...valid, kpiItems: 'x' })).toThrow(
      '更正内容必须包含本人 KPI 评分列表，且需完整覆盖考核表冻结的 KPI 键'
    )
  })

  it('KPI 行：非对象、空键、重复键、非法分数各自阻断', () => {
    expect(() => normalizeCorrectionInput({ ...valid, kpiItems: [null] })).toThrow(
      '更正的 KPI 评分格式无效'
    )
    expect(() =>
      normalizeCorrectionInput({ ...valid, kpiItems: [{ key: '  ', score: 1 }] })
    ).toThrow('更正的 KPI 评分必须填写 KPI 键')
    expect(() =>
      normalizeCorrectionInput({
        ...valid,
        kpiItems: [
          { key: 'a', score: 1 },
          { key: ' a ', score: 2 }
        ]
      })
    ).toThrow('更正的 KPI 键不得重复：a')
    expect(() =>
      normalizeCorrectionInput({ ...valid, kpiItems: [{ key: 'a', score: -1 }] })
    ).toThrow('更正的 KPI 得分必须为非负整数')
    expect(() =>
      normalizeCorrectionInput({ ...valid, kpiItems: [{ key: 'a', score: 1.5 }] })
    ).toThrow('更正的 KPI 得分必须为非负整数')
    expect(() =>
      normalizeCorrectionInput({ ...valid, kpiItems: [{ key: 'a', score: null }] })
    ).toThrow('更正的 KPI 得分必须为非负整数')
  })

  it('加分限定 0~20 整数；减分为非负整数', () => {
    expect(() => normalizeCorrectionInput({ ...valid, bonus: -1 })).toThrow(
      '更正的加分必须为 0~20 的整数'
    )
    expect(() => normalizeCorrectionInput({ ...valid, bonus: 21 })).toThrow(
      '更正的加分必须为 0~20 的整数'
    )
    expect(() => normalizeCorrectionInput({ ...valid, bonus: 1.5 })).toThrow(
      '更正的加分必须为 0~20 的整数'
    )
    expect(() => normalizeCorrectionInput({ ...valid, bonus: '5' })).toThrow(
      '更正的加分必须为 0~20 的整数'
    )
    expect(() => normalizeCorrectionInput({ ...valid, deduction: -2 })).toThrow(
      '更正的减分必须为非负整数'
    )
    expect(() => normalizeCorrectionInput({ ...valid, deduction: 0.2 })).toThrow(
      '更正的减分必须为非负整数'
    )
  })
})

describe('重放同一性与应答解析（旧 MODEL:282-302）', () => {
  it('sameCorrection 用 JSON.stringify 严格比较（键序敏感的逐字同一性）', () => {
    expect(sameCorrection({ a: 1, b: [2] }, { a: 1, b: [2] })).toBe(true)
    // 键序不同即视为不同内容：重放必须逐字一致（旧 MODEL:282-284）
    expect(sameCorrection({ a: 1, b: [2] }, { b: [2], a: 1 })).toBe(false)
    expect(sameCorrection({ a: 1 }, { a: 2 })).toBe(false)
    expect(sameCorrection({ a: 1 }, { a: 1, b: null })).toBe(false)
    expect(sameCorrection(null, null)).toBe(true)
  })

  it('处理应答裁剪为冻结 8 字段、缺失补 null；畸形 fail-closed', () => {
    const response = parseHandleResponseEnvelope({
      data: {
        itemId: 11,
        objectionId: 3,
        state: 'CORRECTED',
        correction: { previous: { totalScore: 90 }, corrected: { totalScore: 95 } },
        waitingForOtherItems: false,
        finalConclusion: { objectionState: 'OBJECTION_CORRECTED' },
        unexpected: 'x'
      }
    })
    expect(response.state).toBe('CORRECTED')
    expect(response.processedByStaffId).toBeNull()
    expect(response.processedAt).toBeNull()
    expect('unexpected' in response).toBe(false)
    expect(() => parseHandleResponseEnvelope({ data: null })).toThrow(
      '异议处理响应无效，请稍后重试'
    )
    expect(() => parseHandleResponseEnvelope({ data: [] })).toThrow('异议处理响应无效，请稍后重试')
  })

  it('补录应答裁剪为冻结 5 字段；畸形 fail-closed', () => {
    const response = parseLateNoteResponseEnvelope({
      data: {
        itemId: 11,
        objectionId: 3,
        itemVersion: 5,
        lateNoteByStaffId: 77,
        lateNotedAt: '2026-01-01'
      }
    })
    expect(response).toEqual({
      itemId: 11,
      objectionId: 3,
      itemVersion: 5,
      lateNoteByStaffId: 77,
      lateNotedAt: '2026-01-01'
    })
    expect(() => parseLateNoteResponseEnvelope({ data: 'x' })).toThrow(
      '补录说明响应无效，请稍后重试'
    )
  })
})

describe('结论文案与状态标签（旧 MODEL:80-99,311-327）', () => {
  it('waitingForOtherItems 优先，其次 finalConclusion 文案', () => {
    expect(waitingForOtherItemsLabel({ waitingForOtherItems: true, finalConclusion: null })).toBe(
      '等待其他处理项'
    )
    expect(
      waitingForOtherItemsLabel({
        waitingForOtherItems: false,
        finalConclusion: { objectionState: 'OBJECTION_MAINTAINED' }
      })
    ).toBe('全部维持：不生成新结果版本，重新开启员工确认窗口')
    expect(
      waitingForOtherItemsLabel({
        waitingForOtherItems: false,
        finalConclusion: { objectionState: 'OBJECTION_CORRECTED' }
      })
    ).toBe('包含更正：统一重算，新结果版本已回原发布组待发布')
    expect(waitingForOtherItemsLabel({ waitingForOtherItems: false, finalConclusion: null })).toBe(
      ''
    )
    expect(finalConclusionLabel('x')).toBe('')
  })

  it('状态标签与 tag 色按冻结表', () => {
    expect(itemStatusLabel('PENDING')).toBe('待处理')
    expect(itemStatusLabel('MAINTAINED')).toBe('已维持')
    expect(itemStatusLabel('CORRECTED')).toBe('已更正')
    expect(itemStatusLabel('OVERDUE_UNRESOLVED')).toBe('逾期未处理')
    expect(itemStatusLabel('')).toBe('未知状态')
    expect(itemStatusLabel('OTHER')).toBe('OTHER')
    expect(itemStatusTagType('PENDING')).toBe('warning')
    expect(itemStatusTagType('MAINTAINED')).toBe('success')
    expect(itemStatusTagType('CORRECTED')).toBe('success')
    expect(itemStatusTagType('OVERDUE_UNRESOLVED')).toBe('info')
    expect(itemStatusTagType('OTHER')).toBe('info')
    expect(masterStatusLabel('OBJECTION_PROCESSING')).toBe('异议处理中')
    expect(masterStatusLabel('OBJECTION_OVERDUE_UNRESOLVED_LOCKED')).toBe('异议逾期未处理并锁定')
    expect(masterStatusLabel('OBJECTION_MAINTAINED')).toBe('全部维持')
    expect(masterStatusLabel('OBJECTION_CORRECTED')).toBe('包含更正')
    expect(masterStatusLabel(null)).toBe('未知状态')
  })

  it('页面局部周期标签：label 优先，MONTHLY/QUARTERLY 后缀，其余原样（旧 VUE:436-442）', () => {
    expect(
      formatPeriodLabel({ label: '2026年9月考核', periodType: 'MONTHLY', periodKey: '2026-09' })
    ).toBe('2026年9月考核')
    expect(formatPeriodLabel({ periodType: 'MONTHLY', periodKey: '2026-09' })).toBe(
      '2026-09 (月度)'
    )
    expect(formatPeriodLabel({ periodType: 'QUARTERLY', periodKey: '2026-Q3' })).toBe(
      '2026-Q3 (季度)'
    )
    expect(formatPeriodLabel({ periodType: 'HALF_YEAR', periodKey: '2026-H1' })).toBe('2026-H1')
    expect(formatPeriodLabel({ periodType: 'MONTHLY' })).toBe('')
    expect(formatPeriodLabel({ periodType: 'QUARTERLY', periodKey: '' })).toBe('')
    expect(formatPeriodLabel({})).toBe('')
    expect(formatPeriodLabel(null)).toBe('')
  })
})
