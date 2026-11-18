/**
 * T-0040 只读考核表模型差分单测
 * 对照旧 summary/summaryModel.js:332-527 与 evaluatorScoreModel.js 五函数子集
 * （parseSnapshotDocument:625 / prepareRuntimeDocument:736 / buildFormData:769 /
 * mergeSelfReference:805 / formStateLabel:1023，76d3468 基准）。
 */
import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import ElementPlus from 'element-plus'
import type { VFormDocument } from '@/flow/dynamic-form'
import SummaryFormViewDialog from '@/modules/performance-v2-hr/components/SummaryFormViewDialog.vue'
import {
  buildFormData,
  formStateLabel,
  KPI_ADJUSTMENT_SCHEMA,
  mergeSelfReference,
  parseSnapshotDocument,
  prepareRuntimeDocument,
  remarkKeyOf
} from '@/modules/performance-v2-hr/composables/evaluatorScoreSubset'
import {
  formViewEvaluatorFormData,
  formViewRuntimeDocument,
  formViewScoreText,
  formViewTemplateLabel,
  formViewStateLabel,
  parseSummaryFormViewEnvelope,
  type FormViewTemplateSnapshotWire
} from '@/modules/performance-v2-hr/composables/summaryFormViewModel'

/** 最小可渲染 KPI_ADJUSTMENT_V1 文档：一个自评绑定输入 + 一个未绑定输入 + 静态文本 */
const kpiDocument = {
  formConfig: { modelName: 'formData', performanceTemplateSchema: KPI_ADJUSTMENT_SCHEMA },
  widgetList: [
    { type: 'input', options: { name: 'self_kpi_1_score' } },
    { type: 'input', options: { name: 'unbound_field' } },
    { type: 'static-text', options: { name: '', textContent: '说明文字' } }
  ]
}

describe('T-0040 模板快照解析与只读运行时文档（旧 :625-646,736-746）', () => {
  it('parseSnapshotDocument：字符串/已解析对象皆可，非 KPI_ADJUSTMENT_V1 或畸形返回 null', () => {
    expect(parseSnapshotDocument(JSON.stringify(kpiDocument))).toEqual(kpiDocument)
    expect(parseSnapshotDocument(kpiDocument)).toEqual(kpiDocument)
    expect(parseSnapshotDocument('{bad json')).toBeNull()
    expect(
      parseSnapshotDocument({ ...kpiDocument, formConfig: { performanceTemplateSchema: 'OTHER' } })
    ).toBeNull()
    expect(parseSnapshotDocument({ widgetList: [] })).toBeNull()
    expect(parseSnapshotDocument(null)).toBeNull()
  })

  it('prepareRuntimeDocument：只读禁用全部业务输入并剥离未绑定输入（widget 不回写源）', () => {
    const source = JSON.parse(JSON.stringify(kpiDocument)) as VFormDocument
    const runtime = prepareRuntimeDocument(source, true)
    const names = runtime.widgetList?.map((w) => w.options?.name)
    // 未绑定输入被剥离；已绑定输入与静态文本保留（旧 omitUnboundRuntimeInputs）
    expect(names).toEqual(['self_kpi_1_score', ''])
    runtime.widgetList?.forEach((widget) => {
      expect(widget.options?.disabled).toBe(true)
    })
    // 权威源文档绝不被修改
    expect(source.widgetList).toHaveLength(3)
    expect(source.widgetList?.[0].options?.disabled).toBeUndefined()
  })

  it('remarkKeyOf：仅 evaluator_kpi_<k>_score 有配对备注键', () => {
    expect(remarkKeyOf('evaluator_kpi_3_score')).toBe('evaluator_kpi_3_remark')
    expect(remarkKeyOf('self_kpi_3_score')).toBeNull()
    expect(remarkKeyOf(null)).toBeNull()
  })
})

describe('T-0040 运行时表单数据（旧 buildFormData:769-795 / mergeSelfReference:805-828）', () => {
  it('buildFormData：考核人绑定 + 三行总分常驻，缺失服务端总分显示 —', () => {
    const data = buildFormData({
      kpiItems: [
        { key: 'evaluator_kpi_1_score', score: 80, remark: '达标' },
        { key: 'evaluator_kpi_2_score', score: null }
      ],
      bonus: 3,
      bonusReason: '加分事由',
      deduction: 1,
      deductionReason: '减分事由',
      computedScore: { kpiScore: 80, bonus: 3, deduction: 1, totalScore: 82 }
    })
    expect(data.evaluator_kpi_1_score).toBe(80)
    expect(data.evaluator_kpi_1_remark).toBe('达标')
    expect(data.evaluator_kpi_2_score).toBe('')
    expect(data.evaluator_kpi_score_total).toBe(80)
    expect(data.evaluator_adjustment_score_total).toBe(2)
    expect(data.evaluator_total_score).toBe(82)
  })

  it('buildFormData：无 computedScore 时总分为 —，加/减分缺一不算调整分', () => {
    const data = buildFormData({ kpiItems: [], bonus: null, deduction: 2 })
    expect(data.evaluator_kpi_score_total).toBe('—')
    expect(data.evaluator_adjustment_score_total).toBe('—')
    expect(data.evaluator_total_score).toBe('—')
    expect(data.evaluator_deduction_score).toBe(2)
  })

  it('mergeSelfReference：自评绑定 + 服务端参照总分，缺分不写键', () => {
    const data = mergeSelfReference(
      {},
      {
        kpiItems: [{ key: 'self_kpi_1_score', score: 90, completion: '已完成' }],
        bonus: 2,
        bonusReason: 'b',
        deduction: 0,
        deductionReason: 'd',
        remark: '整体备注'
      },
      { kpiScore: 90, bonus: 2, deduction: 0, totalScore: 92 }
    )
    expect(data.self_kpi_1_score).toBe(90)
    expect(data.self_kpi_1_completion).toBe('已完成')
    expect(data.self_bonus_score).toBe(2)
    expect(data.self_kpi_score_total).toBe(90)
    expect(data.self_adjustment_score_total).toBe(2)
    expect(data.self_total_score).toBe(92)
    // 缺失参照评分：对应总分行不写键
    const partial = mergeSelfReference({}, null, { kpiScore: 70 })
    expect(partial.self_kpi_score_total).toBe(70)
    expect('self_total_score' in partial).toBe(false)
    expect('self_adjustment_score_total' in partial).toBe(false)
  })

  it('formStateLabel：六态 + 未知 fail closed（旧 :1023-1033）', () => {
    expect(formStateLabel('NOT_STARTED')).toBe('未开始')
    expect(formStateLabel('DRAFT')).toBe('草稿')
    expect(formStateLabel('SUBMITTED')).toBe('已提交')
    expect(formStateLabel('WAITING_EVALUATORS')).toBe('等待考核人评分')
    expect(formStateLabel('REJECTED')).toBe('已驳回')
    expect(formStateLabel('COMPLETED')).toBe('已完成')
    expect(formStateLabel('WEIRD')).toBe('状态暂无法确认')
  })

  it('Jackson2Object 空串防御：bonus/deduction/computedScore/selfScore 为空串绝不算出 0', () => {
    const data = buildFormData({
      kpiItems: [{ key: 'evaluator_kpi_1_score', score: '' }],
      bonus: '',
      deduction: '',
      computedScore: {
        kpiScore: '',
        bonus: '',
        deduction: '',
        totalScore: ''
      }
    })
    expect(data.evaluator_kpi_1_score).toBe('')
    expect(data.evaluator_bonus_score).toBe('')
    expect(data.evaluator_deduction_score).toBe('')
    expect(data.evaluator_kpi_score_total).toBe('—')
    expect(data.evaluator_adjustment_score_total).toBe('—')
    expect(data.evaluator_total_score).toBe('—')

    const merged = mergeSelfReference(
      {},
      {
        kpiItems: [{ key: 'self_kpi_1_score', score: '' }],
        bonus: '',
        deduction: ''
      },
      {
        kpiScore: '',
        bonus: '',
        deduction: '',
        totalScore: ''
      }
    )
    expect(merged.self_kpi_1_score).toBe('')
    expect('self_kpi_score_total' in merged).toBe(false)
    expect('self_adjustment_score_total' in merged).toBe(false)
    expect('self_total_score' in merged).toBe(false)
  })
})

describe('T-0040 form-view 信封解析（旧 summaryModel.js:456-482）', () => {
  const okEnvelope = {
    code: 0,
    data: {
      period: { periodType: 'MONTHLY', periodKey: '2026-09' },
      staffId: 3001,
      staffName: '张三',
      formState: 'SUBMITTED',
      templateSnapshot: {
        templateName: 'KPI 模板',
        templateVersion: 4,
        document: JSON.stringify(kpiDocument)
      },
      selfContent: {
        kpiItems: [{ key: 'self_kpi_1_score', score: 90, completion: '已完成' }],
        bonus: 2,
        bonusReason: null,
        deduction: 0,
        deductionReason: null,
        remark: '自评备注'
      },
      selfScore: { kpiScore: 90, bonus: 2, deduction: 0, totalScore: 92 },
      evaluators: [
        {
          evaluatorId: 9,
          evaluatorName: '李四',
          submitted: true,
          score: { kpiScore: 80, bonus: 3, deduction: 1, totalScore: 82 },
          content: {
            kpiItems: [{ key: 'evaluator_kpi_1_score', score: 80, remark: '达标' }],
            bonus: 3,
            bonusReason: 'b',
            deduction: 1,
            deductionReason: 'd',
            remark: '考核人备注'
          }
        }
      ]
    }
  }

  it('合法信封解析为冻结投影', () => {
    const view = parseSummaryFormViewEnvelope(okEnvelope)
    expect(view.staffId).toBe(3001)
    expect(view.staffName).toBe('张三')
    expect(view.formState).toBe('SUBMITTED')
    expect(view.templateSnapshot.templateName).toBe('KPI 模板')
    expect(view.templateSnapshot.templateVersion).toBe(4)
    expect(view.selfScore?.totalScore).toBe(92)
    expect(view.evaluators).toHaveLength(1)
    expect(view.evaluators[0].content?.kpiItems[0].remark).toBe('达标')
    expect(formViewTemplateLabel(view)).toBe('KPI 模板（版本 4）')
    expect(formViewStateLabel(view)).toBe('已提交')
    // 考核人运行时数据含评分四项总分与备注绑定
    const evaluatorData = formViewEvaluatorFormData(view.evaluators[0])
    expect(evaluatorData.evaluator_kpi_1_score).toBe(80)
    expect(evaluatorData.evaluator_kpi_1_remark).toBe('达标')
    expect(evaluatorData.evaluator_total_score).toBe(82)
    // 只读运行时文档可渲染
    expect(formViewRuntimeDocument(view)?.widgetList?.length).toBeGreaterThan(0)
  })

  it('信封级严格：无 data / 非法 staffId 抛中文错误（旧 :459-464）', () => {
    expect(() => parseSummaryFormViewEnvelope(null)).toThrowError('考核表查看响应无效，请稍后重试')
    expect(() => parseSummaryFormViewEnvelope({ data: { staffId: 0 } })).toThrowError(
      '考核表查看响应的员工编号无效'
    )
  })

  it('additive 字段诚实降级：模板缺失渲染警示条，评分缺失显示 —（旧 :465-481）', () => {
    const view = parseSummaryFormViewEnvelope({
      code: 0,
      data: { staffId: 3001, staffName: '', formState: 'WEIRD', evaluators: 'bad' }
    })
    expect(view.staffName).toBeNull()
    expect(view.templateSnapshot.document).toBeNull()
    expect(formViewRuntimeDocument(view)).toBeNull()
    expect(formViewTemplateLabel(view)).toBe('暂无')
    expect(formViewStateLabel(view)).toBe('状态暂无法确认')
    expect(view.evaluators).toEqual([])
    expect(view.selfScore).toBeNull()
    expect(formViewScoreText(null)).toBe('—')
    expect(formViewScoreText(88)).toBe('88')
  })

  it('Jackson2Object 空串与已解包信封兼容：templateVersion/document 空串归一为 null', () => {
    const view = parseSummaryFormViewEnvelope({
      staffId: 3001,
      staffName: '张三',
      formState: 'SUBMITTED',
      templateSnapshot: {
        templateName: '',
        templateVersion: '',
        document: ''
      }
    })
    expect(view.staffId).toBe(3001)
    expect(view.templateSnapshot.templateName).toBeNull()
    expect(view.templateSnapshot.templateVersion).toBeNull()
    expect(view.templateSnapshot.document).toBeNull()
  })

  it('templateSnapshot 携带后端 id 与 templateCode 时兼容解析为三键投影', () => {
    const snapshot: FormViewTemplateSnapshotWire = {
      id: 99,
      templateCode: 'PERF_KPI_V1',
      templateName: 'KPI 模板',
      templateVersion: 4,
      document: JSON.stringify(kpiDocument)
    }
    const view = parseSummaryFormViewEnvelope({
      code: 0,
      data: {
        staffId: 3001,
        staffName: '张三',
        formState: 'SUBMITTED',
        templateSnapshot: snapshot
      }
    })
    expect(view.templateSnapshot).toEqual({
      templateName: 'KPI 模板',
      templateVersion: 4,
      document: JSON.stringify(kpiDocument)
    })
    expect(formViewTemplateLabel(view)).toBe('KPI 模板（版本 4）')
    expect(formViewRuntimeDocument(view)?.widgetList?.length).toBeGreaterThan(0)

    const emptyWire: FormViewTemplateSnapshotWire = {
      id: '',
      templateCode: '',
      templateName: 'KPI 模板',
      templateVersion: 1,
      document: JSON.stringify(kpiDocument)
    }
    const emptyView = parseSummaryFormViewEnvelope({
      staffId: 3001,
      templateSnapshot: emptyWire
    })
    expect(emptyView.templateSnapshot.templateName).toBe('KPI 模板')
    expect(emptyView.templateSnapshot.templateVersion).toBe(1)
  })
})

describe('T-0040 SummaryFormViewDialog append-to-body 挂载与关闭事件', () => {
  afterEach(() => {
    document.querySelectorAll('.el-overlay, .el-popper').forEach((node) => node.remove())
  })

  it('开启 append-to-body 挂载到 document.body 并在关闭时触发 close 事件', async () => {
    const wrapper = mount(SummaryFormViewDialog, {
      props: {
        visible: true,
        loading: false,
        error: null,
        periodLabel: '2026-09 (月度)',
        data: parseSummaryFormViewEnvelope({
          code: 0,
          data: {
            staffId: 3001,
            staffName: '张三',
            formState: 'SUBMITTED',
            templateSnapshot: {
              templateName: 'KPI 模板',
              templateVersion: 4,
              document: JSON.stringify(kpiDocument)
            }
          }
        })
      },
      global: { plugins: [ElementPlus] }
    })
    await nextTick()
    expect(document.body.textContent || '').toContain('查看考核表')
    expect(document.body.textContent || '').toContain('张三')
    const dialog = wrapper.findComponent({ name: 'ElDialog' })
    dialog.vm.$emit('close')
    expect(wrapper.emitted('close')).toBeTruthy()
    wrapper.unmount()
  })
})
