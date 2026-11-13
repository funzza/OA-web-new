/**
 * KPI_ADJUSTMENT_V1 新建脚手架（T-0041）
 *
 * 内容逐字承接旧 `src/views/performance/v2/templates/kpi-adjustment-v1-scaffold.json`
 * （只读参照 76d3468 基准；该文件 SHA-256 =
 * 9804697FC53B2B39BDFC4E626B735C2D2F442CF4B3D87AC11AEEF81F053D590E）。
 *
 * 为何用 TS 常量而非 .json 副本：旧 scaffold 是多行紧凑 JSON（单对象写成一行），
 * Prettier 会重排它；本卡承诺「逐字承接旧文件结构」且严禁通过扩大排除清单绕过
 * D18 格式门禁，故以 TS 字面量承载同一结构（键序、值、层级与旧文件一致），
 * 由单测钉住结构等价性。
 *
 * 冻结事实（旧 templateModel.js:23-25）：前端 fixture 是唯一新建外壳，不含正式
 * KPI 业务内容（UI-U18/OD-02）；后端才是 KPI_ADJUSTMENT_V1 标记、4n+14 形状、
 * 组件 id 与绑定名的权威。
 */
import type { VFormDocument, VFormWidget } from '@/flow/dynamic-form'

/** 行内单元格（单列，与旧 scaffold 每行 1 col 一致） */
function cell(widgets: VFormWidget[]): {
  cols: Array<{ type: string; widgetList: VFormWidget[] }>
} {
  return { cols: [{ type: 'table-cell', widgetList: widgets }] }
}

/** static-text widget（id 即 options.name，与旧 scaffold 一致） */
function text(id: string, content: string): VFormWidget {
  return { id, type: 'static-text', options: { name: id, textContent: content } }
}

/** 业务字段 widget（textarea，textContent 恒空） */
function field(id: string, name: string): VFormWidget {
  return { id, type: 'textarea', options: { name, textContent: '' } }
}

/** 一级表头行（A/B 两区同形，仅第二列文案不同） */
function headerRow(prefix: string, secondLabel: string): ReturnType<typeof cell> {
  return cell([
    text(prefix + '_1', '序号'),
    text(prefix + '_2', secondLabel),
    text(prefix + '_3', '权重'),
    text(prefix + '_4', '考核标准'),
    text(prefix + '_5', '自评'),
    text(prefix + '_6', '部门负责人')
  ])
}

/** 二级表头行（A/B 两区同形） */
function subHeaderRow(prefix: string): ReturnType<typeof cell> {
  return cell([
    text(prefix + '_1', '自评分'),
    text(prefix + '_2', '完成情况'),
    text(prefix + '_3', '评分'),
    text(prefix + '_4', '评分说明')
  ])
}

/**
 * scaffold 文档（旧 kpi-adjustment-v1-scaffold.json 的结构等价字面量）。
 * 行序：标题、员工信息、节标题 A、一级/二级表头、KPI 描述行、KPI 绑定行、
 * 小计标签、KPI 小计字段行、节标题 B、一级/二级表头、加分项标签、加分字段行、
 * 减分项标签、减分字段行、小计标签、加减分小计字段行、总计标签、总计字段行。
 */
export const KPI_ADJUSTMENT_V1_SCAFFOLD: VFormDocument = {
  formConfig: {
    modelName: 'formData',
    rulesName: 'rules',
    performanceTemplateSchema: 'KPI_ADJUSTMENT_V1'
  },
  widgetList: [
    {
      type: 'table',
      rows: [
        cell([text('statictext_title', '绩效考核表')]),
        cell([text('staffInfo', '')]),
        cell([text('statictext_kpi_section', 'A. 关键指标')]),
        headerRow('statictext_hdr', '指标名称'),
        subHeaderRow('statictext_hdr2'),
        // KPI 1 描述行（占位文本）与绑定行（4 个动态绑定）
        cell([
          text('statictext_kpi_row_1', '1'),
          text('statictext_kpi_row_2', '指标占位'),
          text('statictext_kpi_row_3', '权重占位'),
          text('statictext_kpi_row_4', '标准占位')
        ]),
        cell([
          field('biz_kpi1_score', 'self_kpi_1_score'),
          field('biz_kpi1_completion', 'self_kpi_1_completion'),
          field('biz_kpi1_eval_score', 'evaluator_kpi_1_score'),
          field('biz_kpi1_eval_remark', 'evaluator_kpi_1_remark')
        ]),
        cell([text('statictext_subtotal_1', '小计')]),
        cell([
          field('biz_fixed_1', 'self_kpi_score_total'),
          field('biz_fixed_2', 'evaluator_kpi_score_total')
        ]),
        cell([text('statictext_adj_section', 'B. 加减分项')]),
        headerRow('statictext_adj_hdr', '加减分项'),
        subHeaderRow('statictext_adj_hdr2'),
        cell([text('statictext_bonus', '加分项')]),
        cell([
          field('biz_fixed_3', 'self_bonus_score'),
          field('biz_fixed_4', 'self_bonus_reason'),
          field('biz_fixed_5', 'evaluator_bonus_score'),
          field('biz_fixed_6', 'evaluator_bonus_reason')
        ]),
        cell([text('statictext_deduction', '减分项')]),
        cell([
          field('biz_fixed_7', 'self_deduction_score'),
          field('biz_fixed_8', 'self_deduction_reason'),
          field('biz_fixed_9', 'evaluator_deduction_score'),
          field('biz_fixed_10', 'evaluator_deduction_reason')
        ]),
        cell([text('statictext_subtotal_2', '小计')]),
        cell([
          field('biz_fixed_11', 'self_adjustment_score_total'),
          field('biz_fixed_12', 'evaluator_adjustment_score_total')
        ]),
        cell([text('statictext_total', '总计')]),
        cell([
          field('biz_fixed_13', 'self_total_score'),
          field('biz_fixed_14', 'evaluator_total_score')
        ])
      ]
    }
  ]
}
