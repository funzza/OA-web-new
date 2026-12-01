/**
 * 劳务分包合同结构化条款字段 Schema（章节 01～03）与右侧大纲目录定义
 * 严格对照旧前端 LaborSubcontract.vue:36-380，单份 Schema 驱动编辑/只读/打印多态。
 */
import type { FlowFieldSchema, FlowSectionItem } from '@/flow/types'
import type {
  LaborSubcontractFormState,
  LaborSubcontractOption,
  LaborSubcontractPayMethod,
  LaborSubcontractPriceMode,
  LaborSubcontractQualityLevel
} from '@/api/flow/contract-manage/labor-subcontract-types'

export type LaborSubcontractFieldErrors = Partial<Record<keyof LaborSubcontractFormState, string>>

export const LABOR_SUBCONTRACT_SECTIONS: FlowSectionItem[] = [
  { id: 'section-base', number: '01', title: '合同概况与工程内容', subtitle: '项目概况与合同基础' },
  {
    id: 'section-price-period',
    number: '02',
    title: '价款、税率与工期',
    subtitle: '税率、计价方式与起止期'
  },
  {
    id: 'section-management',
    number: '03',
    title: '质量、进度与安全物资',
    subtitle: '质量评定、违约与安全管理'
  },
  {
    id: 'section-deposit-settlement',
    number: '04',
    title: '保证金、结算与其他',
    subtitle: '各类保证金、支付方式与约定'
  },
  {
    id: 'section-parties',
    number: '05',
    title: '甲乙方法人信息',
    subtitle: '法定代表人、开户行与联系地址'
  },
  {
    id: 'section-schedules',
    number: '06',
    title: '合同附表与动态清单',
    subtitle: '附表抬头与五项业务清单'
  },
  { id: 'section-attachments', number: '07', title: '合同附件', subtitle: '资质与补充材料上传预览' }
]

export const LABOR_HTJK_OPTIONS: ReadonlyArray<
  LaborSubcontractOption<Exclude<LaborSubcontractPriceMode, ''>>
> = [
  { value: '0', label: '固定总价合同' },
  { value: '1', label: '固定综合单价合同' },
  { value: '2', label: '其他' }
]

export const LABOR_ZFFS_OPTIONS: ReadonlyArray<
  LaborSubcontractOption<Exclude<LaborSubcontractPayMethod, ''>>
> = [
  { value: '0', label: '银行转账' },
  { value: '1', label: '银行承兑汇票' },
  { value: '2', label: '建行E信通' },
  { value: '3', label: '国内信用证' },
  { value: '4', label: '其他' }
]

export const LABOR_QUALITY_OPTIONS: ReadonlyArray<
  LaborSubcontractOption<Exclude<LaborSubcontractQualityLevel, ''>>
> = [
  { value: '0', label: '合格' },
  { value: '1', label: '优良' }
]

export function mapQualityLevelLabel(val: LaborSubcontractQualityLevel | null | undefined): string {
  if (val === '0') return '合格'
  if (val === '1') return '优良'
  return ''
}

export function resolvePriceModeDisplay(
  code: LaborSubcontractPriceMode | null | undefined,
  customName: string | null | undefined
): string {
  const safeCustomName = String(customName ?? '').trim()
  if (code === '0') return '固定总价合同'
  if (code === '1') return '固定综合单价合同'
  if (code === '2') return safeCustomName || '其他'
  return safeCustomName || '—'
}

export function resolvePayMethodDisplay(
  code: LaborSubcontractPayMethod | null | undefined,
  customName: string | null | undefined
): string {
  const safeCustomName = String(customName ?? '').trim()
  const matched = LABOR_ZFFS_OPTIONS.find((item) => item.value === code && item.value !== '4')
  if (matched) return matched.label
  if (code === '4') return safeCustomName || '其他'
  return safeCustomName || '—'
}

export function applyLaborFieldErrors(
  fields: ReadonlyArray<FlowFieldSchema>,
  errors?: LaborSubcontractFieldErrors
): FlowFieldSchema[] {
  if (!errors) return [...fields]
  return fields.map((field) => {
    const key = field.key as keyof LaborSubcontractFormState
    const err = errors[key]
    return err ? { ...field, error: err } : field
  })
}

/** 区块 01-A：流程只读基础头（LaborSubcontract.vue:36-69） */
export function buildLaborFlowMetaFields(defaultWfTitle: string): FlowFieldSchema[] {
  return [
    {
      key: 'wfTitle',
      label: '流程标题',
      type: 'textarea',
      span: 2,
      readonly: true,
      rows: 1,
      placeholder: defaultWfTitle
    },
    { key: 'applyManName', label: '编辑人', readonly: true },
    { key: 'orgName', label: '编辑部门', readonly: true },
    { key: 'applyDate', label: '编辑日期', readonly: true }
  ]
}

/** 区块 01-B：合同内容与工程概况（LaborSubcontract.vue:75-170） */
export const LABOR_CONTRACT_BASE_FIELDS: ReadonlyArray<FlowFieldSchema> = [
  {
    key: 'xmqc',
    label: '项目全称',
    span: 2,
    required: true,
    slotName: 'field-xmqc',
    placeholder: '请输入项目全称，或点击右侧选择在建项目'
  },
  { key: 'htjf', label: '合同甲方', required: true, placeholder: '请输入合同甲方' },
  { key: 'htyf', label: '合同乙方', required: true, placeholder: '请输入合同乙方' },
  { key: 'gcmc', label: '工程名称', required: true, placeholder: '请输入工程名称' },
  { key: 'gcdd', label: '工程地点', required: true, placeholder: '请输入工程地点' },
  {
    key: 'lwfbzymc',
    label: '劳务分包作业名称',
    required: true,
    placeholder: '请输入劳务分包作业名称'
  },
  {
    key: 'lwfbzhfw',
    label: '劳务分包桩号范围',
    required: true,
    placeholder: '请输入劳务分包桩号范围'
  },
  {
    key: 'lwfbsgbw',
    label: '劳务分包施工部位',
    required: true,
    placeholder: '请输入劳务分包施工部位'
  },
  { key: 'lwfbnr', label: '劳务分包内容', required: true, placeholder: '请输入劳务分包内容' },
  {
    key: 'htqdrq',
    label: '合同签订日期',
    type: 'date',
    required: true,
    placeholder: '请选择合同签订日期'
  }
]

/** 区块 02：工程数量、单价、合同总价、合同工期（LaborSubcontract.vue:172-229） */
export const LABOR_PRICE_PERIOD_FIELDS: ReadonlyArray<FlowFieldSchema> = [
  {
    key: 'zzssl',
    label: '增值税税率(%)',
    type: 'number',
    unit: '%',
    required: true,
    placeholder: '请输入1-100之间的数字'
  },
  {
    key: 'htjk',
    label: '合同价款方式',
    required: true,
    slotName: 'field-htjk'
  },
  {
    key: 'htqsrq',
    label: '合同起始日期',
    type: 'date',
    required: true,
    placeholder: '请选择合同起始日期'
  },
  {
    key: 'zdhtzj',
    label: '暂定合同总价',
    type: 'number',
    unit: '元',
    required: true,
    slotName: 'field-zdhtzj',
    placeholder: '请输入暂定合同总价'
  },
  {
    key: 'htzzrq',
    label: '合同终止日期',
    required: true,
    placeholder: '默认：项目完工止'
  }
]

/** 区块 03-1：工程质量标准、质量管理（LaborSubcontract.vue:231-276） */
export const LABOR_QUALITY_FIELDS: ReadonlyArray<FlowFieldSchema> = [
  {
    key: 'jgyszlpd',
    label: '交工验收质量评定',
    type: 'select',
    required: true,
    displayKey: 'jgyszlpdName',
    options: LABOR_QUALITY_OPTIONS.map((item) => ({ label: item.label, value: item.value }))
  },
  {
    key: 'jgyspdzl',
    label: '竣工验收质量评定',
    type: 'select',
    required: true,
    displayKey: 'jgyspdzlName',
    options: LABOR_QUALITY_OPTIONS.map((item) => ({ label: item.label, value: item.value }))
  },
  {
    key: 'qxzrq',
    label: '缺陷责任期(年)',
    type: 'number',
    unit: '年',
    required: true,
    placeholder: '自工程通过竣工验收之日起计算'
  }
]

/** 区块 03-2：进度管理（LaborSubcontract.vue:278-291） */
export const LABOR_PROGRESS_FIELDS: ReadonlyArray<FlowFieldSchema> = [
  {
    key: 'yqjgwyj',
    label: '逾期交工违约金(元/天)',
    type: 'number',
    unit: '元/天',
    span: 2,
    required: true,
    placeholder: '由于乙方原因造成工期延误，乙方应支付逾期交工违约金'
  }
]

/** 区块 03-3：安全管理（LaborSubcontract.vue:293-332） */
export const LABOR_SAFETY_FIELDS: ReadonlyArray<FlowFieldSchema> = [
  { key: 'zzaqyrs', label: '专职安全员人数', type: 'number', unit: '人', required: true },
  { key: 'jzaqyrs', label: '兼职安全员人数', type: 'number', unit: '人', required: true },
  { key: 'zypbaqyrs', label: '总应配备安全员人数', type: 'number', unit: '人', required: true },
  {
    key: 'aqscsgcfxq',
    label: '安全生产事故偿付限期(工作日)',
    type: 'number',
    unit: '工作日',
    required: true,
    placeholder: '发生安全生产事故,安全保证金外的支出费用由乙方偿付'
  }
]

/** 区块 03-4：人员管理（LaborSubcontract.vue:334-347） */
export const LABOR_PERSONNEL_FIELDS: ReadonlyArray<FlowFieldSchema> = [
  {
    key: 'lsjrgdj',
    label: '临时计日工单价',
    type: 'number',
    span: 2,
    required: true,
    placeholder: '甲方根据需要临时借用乙方人员从事非合同内工作,报酬执行计日工单价'
  }
]

/** 区块 03-5：材料物资和机械设备管理（LaborSubcontract.vue:349-380） */
export const LABOR_MATERIAL_MACHINE_FIELDS: ReadonlyArray<FlowFieldSchema> = [
  {
    key: 'htydfwwshclj',
    label: '合同约定范围外损耗材料价(相对于市场价倍数)',
    type: 'number',
    unit: '倍',
    required: true,
    placeholder: '超出本合同约定的材料允许损耗外的材料用量计费'
  },
  {
    key: 'cldsshpcj',
    label: '材料丢失损坏赔偿价(相对于市场价倍数)',
    type: 'number',
    unit: '倍',
    required: true,
    placeholder: '因保管不善和使用不当发生材料丢失、损坏等计费'
  },
  {
    key: 'yfgjsbbzwyj',
    label: '乙方工具设备不足违约金(合同总价百分比)',
    type: 'number',
    unit: '%',
    span: 2,
    required: true,
    placeholder: '乙方机械配备不能满足进度要求且又不增加的情况下,在结算款中扣除违约金'
  }
]
