/**
 * T-0039 员工自评表模型纯函数单测
 * 对照旧 `selfFormModel.js`（368 行）与旧页语义逐项断言；接口经注入式纯函数
 * mock，不依赖后端（D19）。
 */
import { describe, it, expect } from 'vitest'
import scaffold from '../../flow/dynamic-form/fixtures/kpi-adjustment-v1-scaffold.json'
import {
  SELF_FORM_STATES,
  SELF_FORM_READ_UNAVAILABLE_MESSAGE,
  parseSnapshotDocument,
  isSelfEditableBinding,
  completionKeyOf,
  collectSelfScoreKeys,
  prepareRuntimeDocument,
  buildFormData,
  buildSaveBody,
  buildSubmitBody,
  isSelfFormComplete,
  isSelfFormReadOnly,
  canInvokeSelfSubmit,
  canSubmitSelfForm,
  formStateLabel,
  formStateTagType,
  classifySelfFormReadFailure,
  preservedResultOf,
  isUnknownSelfFormResult,
  isSelfFormClosedByServer
} from '@/modules/performance-v2-eval/composables/selfFormModel'
import type { VFormDocument } from '@/flow/dynamic-form'

const doc = () => JSON.parse(JSON.stringify(scaffold)) as VFormDocument

const draftForm = { version: 7, templateVersion: 3, state: 'DRAFT' }
const period = { periodType: 'MONTHLY', periodKey: '2026-10' }

describe('parseSnapshotDocument（旧 :66-81）', () => {
  it('接受 JSON 字符串并返回已解析文档', () => {
    const parsed = parseSnapshotDocument(JSON.stringify(scaffold))
    expect(parsed).not.toBeNull()
    expect(parsed!.formConfig!.performanceTemplateSchema).toBe('KPI_ADJUSTMENT_V1')
  })

  it('接受已解析对象原样返回', () => {
    expect(parseSnapshotDocument(scaffold)).toBe(scaffold)
  })

  it('坏 JSON 字符串返回 null', () => {
    expect(parseSnapshotDocument('{oops')).toBeNull()
  })

  it('缺 KPI_ADJUSTMENT_V1 标记返回 null', () => {
    const noMarker = doc()
    ;(noMarker.formConfig as Record<string, unknown>).performanceTemplateSchema = 'OTHER'
    expect(parseSnapshotDocument(noMarker)).toBeNull()
  })

  it('缺 widgetList/formConfig 结构返回 null', () => {
    expect(parseSnapshotDocument({ formConfig: {} })).toBeNull()
    expect(parseSnapshotDocument(null)).toBeNull()
  })
})

describe('可编辑绑定白名单（旧 :84-94）', () => {
  it('self_kpi_<n>_score/_completion 与四个固定键可编辑', () => {
    expect(isSelfEditableBinding('self_kpi_1_score')).toBe(true)
    expect(isSelfEditableBinding('self_kpi_12_completion')).toBe(true)
    expect(isSelfEditableBinding('self_bonus_score')).toBe(true)
    expect(isSelfEditableBinding('self_bonus_reason')).toBe(true)
    expect(isSelfEditableBinding('self_deduction_score')).toBe(true)
    expect(isSelfEditableBinding('self_deduction_reason')).toBe(true)
  })

  it('考核人绑定/总分行/杂值不可编辑', () => {
    expect(isSelfEditableBinding('evaluator_kpi_1_score')).toBe(false)
    expect(isSelfEditableBinding('self_kpi_score_total')).toBe(false)
    expect(isSelfEditableBinding('self_kpi_1_remark')).toBe(false)
    expect(isSelfEditableBinding('')).toBe(false)
    expect(isSelfEditableBinding(null)).toBe(false)
  })

  it('completionKeyOf 成对映射，非 score 键返回 null', () => {
    expect(completionKeyOf('self_kpi_2_score')).toBe('self_kpi_2_completion')
    expect(completionKeyOf('self_bonus_score')).toBeNull()
    expect(completionKeyOf('')).toBeNull()
  })
})

describe('collectSelfScoreKeys（旧 :97-106）', () => {
  it('按文档顺序收集自评分绑定并去重', () => {
    expect(collectSelfScoreKeys(doc())).toEqual(['self_kpi_1_score'])
  })

  it('空文档返回空数组', () => {
    expect(collectSelfScoreKeys(null)).toEqual([])
  })
})

describe('prepareRuntimeDocument（旧 :129-139）', () => {
  it('readOnly=false：仅自助绑定保持可编辑，其余一律 disabled', () => {
    const runtime = prepareRuntimeDocument(doc(), false)
    const disabled: string[] = []
    const enabled: string[] = []
    const walk = (node: unknown): void => {
      if (!node || typeof node !== 'object') return
      if (Array.isArray(node)) {
        node.forEach(walk)
        return
      }
      const record = node as {
        type?: unknown
        options?: { name?: unknown; disabled?: unknown }
        [k: string]: unknown
      }
      if (record.type && record.options && typeof record.options.name === 'string') {
        if (record.options.disabled === true) disabled.push(record.options.name)
        else enabled.push(record.options.name)
      }
      Object.keys(record).forEach((key) => {
        if (key !== 'options') walk(record[key])
      })
    }
    walk(runtime)
    // 自助可编辑的 6 键保持启用
    for (const key of [
      'self_kpi_1_score',
      'self_kpi_1_completion',
      'self_bonus_score',
      'self_bonus_reason',
      'self_deduction_score',
      'self_deduction_reason'
    ]) {
      expect(disabled).not.toContain(key)
      expect(enabled).toContain(key)
    }
    // 考核人绑定与三个总分行全部禁用
    for (const key of [
      'evaluator_kpi_1_score',
      'evaluator_kpi_1_remark',
      'self_kpi_score_total',
      'self_adjustment_score_total',
      'self_total_score'
    ]) {
      expect(disabled).toContain(key)
    }
  })

  it('readOnly=true：全部业务输入禁用', () => {
    const runtime = prepareRuntimeDocument(doc(), true)
    let allDisabled = true
    const walk = (node: unknown): void => {
      if (!node || typeof node !== 'object') return
      if (Array.isArray(node)) {
        node.forEach(walk)
        return
      }
      const record = node as {
        type?: unknown
        options?: { name?: unknown; disabled?: unknown }
        [k: string]: unknown
      }
      if (
        record.type &&
        record.options &&
        typeof record.options.name === 'string' &&
        record.options.disabled !== true
      ) {
        allDisabled = false
      }
      Object.keys(record).forEach((key) => {
        if (key !== 'options') walk(record[key])
      })
    }
    walk(runtime)
    expect(allDisabled).toBe(true)
  })

  it('不改快照原对象；未绑定输入被剔除、静态文本保留', () => {
    const original = doc()
    const originalDisabled = JSON.stringify((original.widgetList as unknown[])[0])
    const runtime = prepareRuntimeDocument(original, true)
    // 原快照未动
    expect(JSON.stringify((original.widgetList as unknown[])[0])).toBe(originalDisabled)
    const text = JSON.stringify(runtime)
    expect(text).not.toContain('"brand_new_key"')
    expect(JSON.stringify(runtime)).toContain('绩效考核表')
    // 剔除未绑定输入后再无未知绑定
    expect(text).not.toContain('unbound_field')
  })

  it('含未绑定输入的文档被剔除该输入', () => {
    const withUnbound = doc()
    const cell = (
      ((withUnbound.widgetList as unknown[])[0] as { rows: unknown[] }).rows[1] as {
        cols: unknown[]
      }
    ).cols[0] as { widgetList: unknown[] }
    cell.widgetList.push({
      type: 'input',
      options: { name: 'unbound_field' }
    })
    const runtime = prepareRuntimeDocument(withUnbound, false)
    expect(JSON.stringify(runtime)).not.toContain('unbound_field')
  })
})

describe('buildFormData（旧 :163-187）', () => {
  it('填充自助键与服务端合计；服务端缺失显示中性 —', () => {
    const data = buildFormData(
      {
        kpiItems: [{ key: 'self_kpi_1_score', score: 70, completion: '已完成' }],
        bonus: 5,
        bonusReason: '提前交付',
        deduction: 2,
        deductionReason: '延期'
      },
      { kpiScore: 70, bonus: 5, deduction: 2, totalScore: 73 }
    )
    expect(data.self_kpi_1_score).toBe(70)
    expect(data.self_kpi_1_completion).toBe('已完成')
    expect(data.self_bonus_score).toBe(5)
    expect(data.self_bonus_reason).toBe('提前交付')
    expect(data.self_deduction_score).toBe(2)
    expect(data.self_deduction_reason).toBe('延期')
    expect(data.self_kpi_score_total).toBe(70)
    expect(data.self_adjustment_score_total).toBe(3)
    expect(data.self_total_score).toBe(73)
  })

  it('kpiItems 缺 completion 键也写入空串；缺 key 项跳过', () => {
    const data = buildFormData(
      {
        kpiItems: [{ key: 'self_kpi_1_score', score: null, completion: null }, { score: 5 }],
        bonus: null,
        bonusReason: null,
        deduction: null,
        deductionReason: null
      },
      null
    )
    expect(data.self_kpi_1_score).toBe('')
    expect(data.self_kpi_1_completion).toBe('')
    expect(Object.keys(data)).not.toContain('undefined')
    expect(data.self_bonus_score).toBe('')
    expect(data.self_kpi_score_total).toBe('—')
    expect(data.self_adjustment_score_total).toBe('—')
    expect(data.self_total_score).toBe('—')
  })

  it('单侧 bonus/deduction 缺失时调整分显示 —，绝不显示半推导数字', () => {
    const data = buildFormData(null, { kpiScore: 70, bonus: 5, deduction: null, totalScore: null })
    expect(data.self_adjustment_score_total).toBe('—')
  })
})

describe('buildSaveBody / buildSubmitBody（旧 :211-246）', () => {
  it('保存体只含契约字段，expectedVersion=form.version', () => {
    const body = buildSaveBody(
      period,
      draftForm,
      doc(),
      {
        self_kpi_1_score: '88',
        self_kpi_1_completion: '优',
        self_bonus_score: '10',
        self_bonus_reason: 'r',
        self_deduction_score: '2',
        self_deduction_reason: 'd'
      },
      ''
    )
    expect(Object.keys(body).sort()).toEqual(
      [
        'bonus',
        'bonusReason',
        'deduction',
        'deductionReason',
        'expectedVersion',
        'kpiItems',
        'period',
        'remark',
        'templateVersion'
      ].sort()
    )
    expect(body.expectedVersion).toBe(7)
    expect(body.templateVersion).toBe(3)
    expect(body.period).toEqual({ periodType: 'MONTHLY', periodKey: '2026-10' })
    expect(body.kpiItems).toEqual([{ key: 'self_kpi_1_score', score: 88, completion: '优' }])
    expect(body.bonus).toBe(10)
    expect(body.remark).toBeNull()
  })

  it('总分投影键绝不进保存体；非整数字符串解析为 null', () => {
    const body = buildSaveBody(
      period,
      draftForm,
      doc(),
      {
        self_kpi_1_score: 'abc',
        self_kpi_score_total: 999,
        self_total_score: '70',
        self_bonus_score: '',
        self_deduction_score: '-5'
      },
      '备注'
    )
    expect(JSON.stringify(body)).not.toContain('self_kpi_score_total')
    expect(JSON.stringify(body)).not.toContain('self_total_score')
    expect(body.kpiItems[0].score).toBeNull()
    expect(body.bonus).toBeNull()
    expect(body.deduction).toBe(-5)
    expect(body.remark).toBe('备注')
  })

  it('提交体只含 period/expectedVersion/confirm，无任何表单内容', () => {
    const body = buildSubmitBody(period, { version: 9 })
    expect(body).toEqual({
      period: { periodType: 'MONTHLY', periodKey: '2026-10' },
      expectedVersion: 9,
      confirm: true
    })
  })
})

describe('本地完整性与流程门（旧 :277-332）', () => {
  const filled = {
    self_kpi_1_score: 70,
    self_bonus_score: 5,
    self_deduction_score: 2,
    self_kpi_1_completion: 'x'
  }

  it('分数齐备即完整（文本字段选填）', () => {
    expect(isSelfFormComplete(filled, doc())).toBe(true)
  })

  it('加分/减分/KPI 分缺一即不完整', () => {
    expect(isSelfFormComplete({ self_bonus_score: 5, self_deduction_score: 2 }, doc())).toBe(false)
    expect(isSelfFormComplete({ ...filled, self_bonus_score: '' }, doc())).toBe(false)
    expect(isSelfFormComplete({ ...filled, self_deduction_score: 'abc' }, doc())).toBe(false)
    expect(isSelfFormComplete(null, doc())).toBe(false)
  })

  it('无文档不完整；scoreKeys 为空时加分减分齐备即完整', () => {
    expect(isSelfFormComplete(filled, null)).toBe(false)
    expect(
      isSelfFormComplete({ self_bonus_score: 1, self_deduction_score: 1 }, {
        widgetList: []
      } as unknown as VFormDocument)
    ).toBe(true)
  })

  it('isSelfFormReadOnly：无权限/空表单/SUBMITTED 只读（旧 :298-303）', () => {
    expect(isSelfFormReadOnly(draftForm, period, false)).toBe(true)
    expect(isSelfFormReadOnly(null, period, true)).toBe(true)
    expect(isSelfFormReadOnly({ ...draftForm, state: 'SUBMITTED' }, period, true)).toBe(true)
    expect(isSelfFormReadOnly(draftForm, period, true)).toBe(false)
  })

  it('canInvokeSelfSubmit：仅 NOT_STARTED/DRAFT/REJECTED 且非只读（旧 :313-319）', () => {
    expect(canInvokeSelfSubmit(draftForm, false)).toBe(true)
    expect(canInvokeSelfSubmit({ ...draftForm, state: 'NOT_STARTED' }, false)).toBe(true)
    expect(canInvokeSelfSubmit({ ...draftForm, state: 'REJECTED' }, false)).toBe(true)
    expect(canInvokeSelfSubmit({ ...draftForm, state: 'SUBMITTED' }, false)).toBe(false)
    expect(canInvokeSelfSubmit(draftForm, true)).toBe(false)
    expect(canInvokeSelfSubmit(null, false)).toBe(false)
  })

  it('canSubmitSelfForm：流程门 × 完整性（旧 :329-332）', () => {
    expect(canSubmitSelfForm(draftForm, filled, doc(), false)).toBe(true)
    expect(canSubmitSelfForm(draftForm, { self_bonus_score: 5 }, doc(), false)).toBe(false)
    expect(canSubmitSelfForm({ ...draftForm, state: 'SUBMITTED' }, filled, doc(), false)).toBe(
      false
    )
  })
})

describe('状态映射与读失败分类（旧 :334-368）', () => {
  it('formStateLabel / formStateTagType 四态映射', () => {
    expect(formStateLabel('NOT_STARTED')).toBe('未开始')
    expect(formStateLabel('DRAFT')).toBe('草稿')
    expect(formStateLabel('REJECTED')).toBe('已驳回，可重新填报')
    expect(formStateLabel('SUBMITTED')).toBe('已提交')
    expect(formStateLabel('OTHER')).toBe('OTHER')
    expect(formStateLabel('')).toBe('未知状态')
    expect(formStateTagType('NOT_STARTED')).toBe('info')
    expect(formStateTagType('DRAFT')).toBe('warning')
    expect(formStateTagType('REJECTED')).toBe('danger')
    expect(formStateTagType('SUBMITTED')).toBe('success')
    expect(formStateTagType('OTHER')).toBe('info')
  })

  it('classifySelfFormReadFailure 仅识别 PERF_FORM_NOT_FOUND 并保留草稿', () => {
    const notFound = {
      code: -1,
      message: 'x',
      data: { reasonCode: 'PERF_FORM_NOT_FOUND', details: [] }
    }
    const failure = classifySelfFormReadFailure(notFound)
    expect(failure).toEqual({
      outcome: 'read_failure',
      retry: 'manual',
      diagnosticCode: 'PERF_FORM_NOT_FOUND',
      message: SELF_FORM_READ_UNAVAILABLE_MESSAGE,
      preserveDraft: true
    })
    expect(
      classifySelfFormReadFailure({
        code: -1,
        message: 'x',
        data: { reasonCode: 'PERF_FORBIDDEN' }
      })
    ).toBeNull()
    expect(classifySelfFormReadFailure(new Error('network'))).toBeNull()
  })
})

describe('失败分类适配（preservedResultOf / isUnknownSelfFormResult / isSelfFormClosedByServer）', () => {
  it('BusinessError(raw=数值 Result) 解出 raw 供 reasonOf 消费', () => {
    const raw = { code: -1, message: 'm', data: { reasonCode: 'PERF_STALE_VERSION', details: [] } }
    const businessError = Object.assign(new Error('m'), { code: -1, raw })
    expect(preservedResultOf(businessError)).toBe(raw)
    expect(isUnknownSelfFormResult(businessError)).toBe(false)
  })

  it('传输层失败（raw 非数值 Result / 普通错误）判未知', () => {
    const transport = Object.assign(new Error('network down'), {
      code: 0,
      raw: new Error('ECONNABORTED')
    })
    expect(isUnknownSelfFormResult(transport)).toBe(true)
    expect(isUnknownSelfFormResult(new Error('plain'))).toBe(true)
    expect(isUnknownSelfFormResult('字符串 rejection')).toBe(true)
  })

  it('HTTP 层错误（code=HTTP 状态，raw 为数值 code JSON 响应体）判未知（复核修复口径）', () => {
    // 新传输层非 200 分支 reject BusinessError(code=状态码, raw=响应体)；
    // 即使网关在 5xx 返回带数值 code 的 JSON，也不得误判为「业务已知」——
    // 判已知须 raw.code 与错误对象 code 相等（preserveResultError 分支才复制）。
    const httpLayer = Object.assign(new Error('Request failed with status code 502'), {
      code: 502,
      raw: { code: -1, message: 'Bad Gateway', data: { reasonCode: 'PERF_STAGE_CLOSED' } }
    })
    expect(isUnknownSelfFormResult(httpLayer)).toBe(true)
    // 同形对照：业务失败 BusinessError.code === raw.code → 已知
    const business = Object.assign(new Error('业务失败'), {
      code: -1,
      raw: { code: -1, message: '业务失败', data: { reasonCode: 'PERF_STAGE_CLOSED' } }
    })
    expect(isUnknownSelfFormResult(business)).toBe(false)
  })

  it('本地守卫错误（自带数值 code 与 .data）判已知', () => {
    const guard = Object.assign(new Error('本地校验失败'), {
      code: -1,
      data: { reasonCode: 'PERF_PERIOD_REQUIRED', details: [] }
    })
    expect(isUnknownSelfFormResult(guard)).toBe(false)
  })

  it('关闭家族：FROZEN 集合 + 四个显式关闭 reason 置 closedByServer', () => {
    const mk = (reasonCode: string) => ({
      code: -1,
      message: 'm',
      data: { reasonCode, details: [] }
    })
    for (const reason of [
      'PERF_PERIOD_FROZEN',
      'PERF_HARD_LOCKED',
      'PERF_STAGE_CLOSED',
      'PERF_STAGE_NOT_OPEN',
      'PERF_STAGE_NOT_CLOSED',
      'PERF_PERIOD_CLOSED',
      'PERF_ALREADY_COMPLETED'
    ]) {
      expect(isSelfFormClosedByServer(mk(reason))).toBe(true)
    }
    expect(isSelfFormClosedByServer(mk('PERF_STALE_VERSION'))).toBe(false)
    expect(isSelfFormClosedByServer(new Error('x'))).toBe(false)
  })
})

describe('SELF_FORM_STATES 常量（旧 :19-24）', () => {
  it('四态值原样承接', () => {
    expect(SELF_FORM_STATES).toEqual({
      NOT_STARTED: 'NOT_STARTED',
      DRAFT: 'DRAFT',
      REJECTED: 'REJECTED',
      SUBMITTED: 'SUBMITTED'
    })
  })

  it('P0-5 防回归：Jackson2Object 空串 "" 的 bonus/deduction/kpiScore/totalScore 不误算为 0', () => {
    const data = buildFormData(
      {
        kpiItems: [{ key: 'self_kpi_1_score', score: '', completion: '' }],
        bonus: '',
        deduction: ''
      },
      {
        bonus: '',
        deduction: '',
        kpiScore: '',
        totalScore: ''
      }
    )
    expect(data.self_bonus_score).toBe('')
    expect(data.self_deduction_score).toBe('')
    expect(data.self_adjustment_score_total).toBe('—')
    expect(data.self_kpi_score_total).toBe('—')
    expect(data.self_total_score).toBe('—')
  })
})
