/**
 * T-0039 员工绩效评分文档模型单测（快照制备/dirty 基线/冻结写体）
 * 对照旧 evaluatorScoreModel.js（基准 76d3468）:editableSignature/
 * buildSaveBody/buildRejectBody/buildSubmitBody/isScoreFormComplete/
 * prepareRuntimeDocument/mergeSelfReference；纯函数直测，零请求（D19）。
 */
import { describe, it, expect } from 'vitest'
import scaffold from '../../flow/dynamic-form/fixtures/kpi-adjustment-v1-scaffold.json'
import { createScoreAssignmentItem } from './evalTestFixtures'
import type { VFormDocument } from '@/flow/dynamic-form'
import {
  buildFormData,
  buildRejectBody,
  buildSaveBody,
  buildSubmitBody,
  collectEvaluatorScoreKeys,
  editableSignature,
  isCopyEditableByStatus,
  isEvaluatorEditableBinding,
  isScoreFormComplete,
  isScoreReadOnly,
  canRejectNow,
  mergeSelfReference,
  parseSnapshotDocument,
  prepareRuntimeDocument,
  remarkKeyOf
} from '@/modules/performance-v2-eval/composables/evaluatorScoreDocument'

const doc = scaffold as VFormDocument
const period = { periodType: 'MONTHLY', periodKey: '2026-10' }

describe('parseSnapshotDocument（旧 model:625-640）', () => {
  it('对象与 JSON 字符串均接受，schema 双校验通过', () => {
    expect(parseSnapshotDocument(doc)).not.toBeNull()
    expect(parseSnapshotDocument(JSON.stringify(doc))).not.toBeNull()
  })
  it('schema 不符 / 非法 JSON / 空输入返回 null', () => {
    expect(
      parseSnapshotDocument({
        ...doc,
        formConfig: {
          ...(doc as { formConfig: object }).formConfig,
          performanceTemplateSchema: 'OTHER'
        }
      })
    ).toBeNull()
    expect(parseSnapshotDocument('{broken json')).toBeNull()
    expect(parseSnapshotDocument(null)).toBeNull()
  })
})

describe('可编辑绑定白名单与 dirty 基线（旧 model:643-700）', () => {
  it('白名单：evaluator_kpi_<n>_score/_remark 与 bonus/deduction 四键', () => {
    expect(isEvaluatorEditableBinding('evaluator_kpi_1_score')).toBe(true)
    expect(isEvaluatorEditableBinding('evaluator_kpi_2_remark')).toBe(true)
    expect(isEvaluatorEditableBinding('evaluator_bonus_score')).toBe(true)
    expect(isEvaluatorEditableBinding('evaluator_deduction_reason')).toBe(true)
    expect(isEvaluatorEditableBinding('self_kpi_1_score')).toBe(false)
    expect(isEvaluatorEditableBinding('evaluator_kpi_1_completion')).toBe(false)
    expect(isEvaluatorEditableBinding('evaluator_total_score')).toBe(false)
    expect(isEvaluatorEditableBinding(null)).toBe(false)
  })

  it('collectEvaluatorScoreKeys 取快照考核人分数键（文档序、去重）', () => {
    expect(collectEvaluatorScoreKeys(doc)).toEqual(['evaluator_kpi_1_score'])
    expect(remarkKeyOf('evaluator_kpi_1_score')).toBe('evaluator_kpi_1_remark')
    expect(remarkKeyOf('self_kpi_1_score')).toBeNull()
  })

  it('空值等价 + 分数键整数拼写折叠：80 与 "80" 等价、"" 与 null 等价', () => {
    const base = editableSignature({}, doc, '')
    expect(editableSignature({ evaluator_kpi_1_score: 80 }, doc, '')).not.toBe(base)
    expect(editableSignature({ evaluator_kpi_1_score: 80 }, doc, '')).toBe(
      editableSignature({ evaluator_kpi_1_score: '80' }, doc, '')
    )
    expect(editableSignature({ evaluator_kpi_1_score: '' }, doc, '')).toBe(base)
    expect(editableSignature({}, doc, null)).toBe(base)
  })

  it('说明/备注不做整型归一："08" 保留原文本，与 8 不等价', () => {
    const withText08 = editableSignature({ evaluator_kpi_1_remark: '08' }, doc, '')
    expect(withText08).toContain('evaluator_kpi_1_remark=08')
    expect(editableSignature({ evaluator_kpi_1_remark: '8' }, doc, '')).not.toBe(withText08)
    // 分数键 "08" 归一为 8（parseInt 折叠）
    expect(editableSignature({ evaluator_kpi_1_score: '08' }, doc, '')).toBe(
      editableSignature({ evaluator_kpi_1_score: 8 }, doc, '')
    )
  })

  it('自评回显与总分行投影不计入基线', () => {
    const base = editableSignature({}, doc, '')
    expect(
      editableSignature(
        { self_kpi_1_score: 99, self_bonus_score: 9, evaluator_total_score: 999 },
        doc,
        ''
      )
    ).toBe(base)
    // 页面备注参与基线
    expect(editableSignature({}, doc, '备注')).not.toBe(base)
  })
})

describe('prepareRuntimeDocument（旧 model:736-746）', () => {
  it('非 readOnly 时仅考核人绑定可编辑，员工自评与合计行全部禁用，原快照不 mutate', () => {
    const original = JSON.parse(JSON.stringify(scaffold))
    const runtime = prepareRuntimeDocument(doc, false)
    const findDisabled = (json: unknown, name: string): boolean | undefined => {
      let found: boolean | undefined
      const walk = (node: unknown) => {
        if (!node || typeof node !== 'object') return
        if (Array.isArray(node)) {
          node.forEach(walk)
          return
        }
        const record = node as Record<string, unknown>
        if (record.options && (record.options as Record<string, unknown>).name === name) {
          found = (record.options as Record<string, unknown>).disabled as boolean | undefined
        }
        Object.keys(record).forEach((key) => {
          if (key !== 'options') walk(record[key])
        })
      }
      walk(json)
      return found
    }
    expect(findDisabled(runtime, 'evaluator_kpi_1_score')).toBe(undefined)
    expect(findDisabled(runtime, 'evaluator_bonus_score')).toBe(undefined)
    expect(findDisabled(runtime, 'self_kpi_1_score')).toBe(true)
    expect(findDisabled(runtime, 'evaluator_total_score')).toBe(true)
    expect(scaffold).toEqual(original)
  })

  it('readOnly 时全部业务输入禁用', () => {
    const runtime = prepareRuntimeDocument(doc, true)
    const texts = JSON.stringify(runtime)
    expect(texts).toContain('"disabled":true')
  })
})

describe('buildFormData 与 mergeSelfReference（旧 model:769-828）', () => {
  it('草稿填充 + 服务端缺值合计显示中性 —', () => {
    const data = buildFormData({
      kpiItems: [{ key: 'evaluator_kpi_1_score', score: 80, remark: '说明' }],
      bonus: 5,
      bonusReason: '',
      deduction: null,
      deductionReason: null,
      computedScore: { kpiScore: null, totalScore: null, bonus: 5, deduction: null }
    })
    expect(data.evaluator_kpi_1_score).toBe(80)
    expect(data.evaluator_kpi_1_remark).toBe('说明')
    expect(data.evaluator_bonus_score).toBe(5)
    expect(data.evaluator_deduction_score).toBe('')
    expect(data.evaluator_kpi_score_total).toBe('—')
    expect(data.evaluator_total_score).toBe('—')
    expect(data.evaluator_adjustment_score_total).toBe('—')
  })

  it('服务端有值时合计投影：adjustment = bonus - deduction', () => {
    const data = buildFormData({
      kpiItems: [],
      bonus: 5,
      deduction: 2,
      computedScore: { kpiScore: 80, totalScore: 83, bonus: 5, deduction: 2 }
    })
    expect(data.evaluator_kpi_score_total).toBe(80)
    expect(data.evaluator_adjustment_score_total).toBe(3)
    expect(data.evaluator_total_score).toBe(83)
  })

  it('mergeSelfReference：self 键回显 + 参考合计行有值才写，绝不覆写 evaluator 键', () => {
    const merged = mergeSelfReference(
      { evaluator_kpi_1_score: 80 },
      {
        kpiItems: [{ key: 'self_kpi_1_score', score: 61, completion: '已完成' }],
        bonus: 5,
        bonusReason: '提前',
        deduction: 2,
        deductionReason: null
      },
      { kpiScore: 61, totalScore: 64, bonus: 5, deduction: 2 }
    )
    expect(merged.self_kpi_1_score).toBe(61)
    expect(merged.self_kpi_1_completion).toBe('已完成')
    expect(merged.self_bonus_score).toBe(5)
    expect(merged.self_deduction_reason).toBe('')
    expect(merged.self_kpi_score_total).toBe(61)
    expect(merged.self_total_score).toBe(64)
    expect(merged.self_adjustment_score_total).toBe(3)
    expect(merged.evaluator_kpi_1_score).toBe(80)
    const noRef = mergeSelfReference({}, {}, null)
    expect('self_total_score' in noRef).toBe(false)
  })
})

describe('冻结写体与 expectedVersion 三来源（旧 model:848-914）', () => {
  it('保存体：expectedVersion=scoreVersion（副本根），无客户端推导字段', () => {
    const body = buildSaveBody(
      period,
      5,
      doc,
      {
        evaluator_kpi_1_score: 80,
        evaluator_kpi_1_remark: '',
        evaluator_bonus_score: '5',
        evaluator_deduction_score: '',
        evaluator_total_score: 999
      },
      ''
    )
    expect(body).toEqual({
      period: { periodType: 'MONTHLY', periodKey: '2026-10' },
      kpiItems: [{ key: 'evaluator_kpi_1_score', score: 80, remark: null }],
      bonus: 5,
      bonusReason: null,
      deduction: null,
      deductionReason: null,
      remark: null,
      expectedVersion: 5
    })
    expect(JSON.stringify(body)).not.toContain('evaluator_total_score')
    expect(JSON.stringify(body)).not.toContain('totalScore')
  })

  it('驳回体：expectedVersion=form.version（表单根），reason 原样', () => {
    expect(buildRejectBody(period, 42, 11, ' 材料不实 ')).toEqual({
      period: { periodType: 'MONTHLY', periodKey: '2026-10' },
      staffId: 42,
      reason: '材料不实',
      expectedVersion: 11
    })
  })

  it('报送体：assignmentSetVersion 十进制文本原样（绝不转 Number），items 逐项目录身份', () => {
    const body = buildSubmitBody(period, '18446744073709551615', [
      createScoreAssignmentItem({ staffId: 1, scoreCopyId: 11, expectedVersion: 1 }),
      createScoreAssignmentItem({ staffId: 3, scoreCopyId: 33, expectedVersion: 3 })
    ])
    expect(body.assignmentSetVersion).toBe('18446744073709551615')
    expect(body.confirm).toBe(true)
    expect(body.items).toEqual([
      { staffId: 1, scoreCopyId: 11, expectedVersion: 1 },
      { staffId: 3, scoreCopyId: 33, expectedVersion: 3 }
    ])
    expect(body.period).toEqual(period)
  })
})

describe('本地完整性门与只读判定（旧 model:938-991）', () => {
  it('isScoreFormComplete：每个冻结数值输入均可解析为整数才放行，文本不设必填', () => {
    expect(
      isScoreFormComplete(
        { evaluator_kpi_1_score: 80, evaluator_bonus_score: 5, evaluator_deduction_score: 2 },
        doc
      )
    ).toBe(true)
    expect(
      isScoreFormComplete(
        { evaluator_kpi_1_score: '80', evaluator_bonus_score: 5, evaluator_deduction_score: 0 },
        doc
      )
    ).toBe(true)
    expect(
      isScoreFormComplete(
        { evaluator_kpi_1_score: '', evaluator_bonus_score: 5, evaluator_deduction_score: 2 },
        doc
      )
    ).toBe(false)
    expect(
      isScoreFormComplete(
        { evaluator_kpi_1_score: 80, evaluator_bonus_score: '', evaluator_deduction_score: 2 },
        doc
      )
    ).toBe(false)
    expect(
      isScoreFormComplete({ evaluator_bonus_score: 5, evaluator_deduction_score: 2 }, doc)
    ).toBe(false)
  })

  it('isCopyEditableByStatus / isScoreReadOnly / canRejectNow', () => {
    expect(isCopyEditableByStatus('DRAFT')).toBe(true)
    expect(isCopyEditableByStatus('WITHDRAWN')).toBe(true)
    expect(isCopyEditableByStatus('SUBMITTED')).toBe(false)
    expect(isScoreReadOnly({ scoreCopy: { status: 'DRAFT' } }, period, true)).toBe(false)
    expect(isScoreReadOnly({ scoreCopy: { status: 'SUBMITTED' } }, period, true)).toBe(true)
    expect(isScoreReadOnly(null, period, true)).toBe(true)
    expect(isScoreReadOnly({ scoreCopy: { status: 'DRAFT' } }, period, false)).toBe(true)
    expect(canRejectNow({ assignment: { canRejectEmployeeForm: true } }, true)).toBe(true)
    expect(canRejectNow({ assignment: { canRejectEmployeeForm: false } }, true)).toBe(false)
    expect(canRejectNow({ assignment: { canRejectEmployeeForm: true } }, false)).toBe(false)
    expect(canRejectNow(null, true)).toBe(false)
  })
})
