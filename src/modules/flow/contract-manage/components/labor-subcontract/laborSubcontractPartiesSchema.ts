/**
 * 劳务分包合同保证金/结算/其他事项、甲乙方法人信息与附表抬头字段 Schema（章节 04～06）
 * 严格对照旧前端 LaborSubcontract.vue:382-827，单份 Schema 驱动编辑/只读/打印多态。
 */
import type { FlowFieldSchema } from '@/flow/types'

/** 区块 04-1：保证金（LaborSubcontract.vue:382-457） */
export const LABOR_DEPOSIT_FIELDS: ReadonlyArray<FlowFieldSchema> = [
  {
    key: 'lybzjjnqx',
    label: '履约保证金交纳限期(签订合同日期之日起)',
    type: 'number',
    unit: '日',
    required: true
  },
  {
    key: 'lybzjzhtzjbl',
    label: '履约保证金占合同总价比例(%)',
    type: 'number',
    unit: '%',
    required: true,
    slotName: 'field-lybzjzhtzjbl',
    placeholder: '请输入1-100之间的数字'
  },
  {
    key: 'zlbzjzwgjszjbl',
    label: '质量保证金占完工结算总价比例(%)',
    type: 'number',
    unit: '%',
    required: true,
    placeholder: '请输入1-100之间的数字'
  },
  {
    key: 'zlbzjzzqjljskbl',
    label: '质量保证金占中期计量结算款比例(%)',
    type: 'number',
    unit: '%',
    required: true,
    placeholder: '请输入1-100之间的数字'
  },
  {
    key: 'aqsctrbzjzzqjljskbl',
    label: '安全生产投入保证金占中期计量结算款比例(%)',
    type: 'number',
    unit: '%',
    required: true,
    placeholder: '请输入1-100之间的数字'
  },
  {
    key: 'aqsgbzjwfybzxq',
    label: '安全事故保证金外费用补足限期',
    type: 'number',
    unit: '工作日',
    required: true,
    placeholder: '如乙方发生安全事故,部分或全部扣除的保证金，乙方应于约定工作日内补足'
  },
  {
    key: 'nmggzbzjzzqjljskbl',
    label: '农民工工资保证金占中期计量结算款比例(%)',
    type: 'number',
    unit: '%',
    required: true,
    placeholder: '请输入1-100之间的数字'
  },
  {
    key: 'nmggzbzjbzxq',
    label: '农民工工资保证金补足限期',
    type: 'number',
    unit: '工作日',
    required: true,
    placeholder: '工程期间因乙方原因而开支了保证金，乙方应于约定的时间限期内补足'
  }
]

/** 区块 04-2：结算与支付（LaborSubcontract.vue:459-496） */
export const LABOR_SETTLEMENT_FIELDS: ReadonlyArray<FlowFieldSchema> = [
  {
    key: 'myzqjsrq',
    label: '每月中期结算日期',
    type: 'number',
    unit: '日',
    required: true,
    placeholder: '请输入1-31之间的数字'
  },
  {
    key: 'zffs',
    label: '支付方式',
    required: true,
    slotName: 'field-zffs'
  },
  {
    key: 'zgzfbl',
    label: '最高支付比例(%)(相对中期累计结算额度)',
    type: 'number',
    unit: '%',
    required: true,
    placeholder: '请输入1-100之间的数字'
  }
]

/** 区块 04-3：其他事项（LaborSubcontract.vue:498-529） */
export const LABOR_OTHER_TERMS_FIELDS: ReadonlyArray<FlowFieldSchema> = [
  {
    key: 'yfycqcwyj',
    label: '乙方延迟清场违约金(元/天)',
    type: 'number',
    unit: '元/天',
    required: true,
    placeholder: '甲方依约解除合同或终止合同的，乙方应当在15日内清场，延迟应支付违约金'
  },
  {
    key: 'qrwglwsljjjxq',
    label: '确认完工劳务数量及计价限期(合同解除或终止之日起)',
    type: 'number',
    unit: '日',
    required: true,
    placeholder: '甲乙双方于合同解除或终止之日起应于约定时间内共同确认完工劳务的数量与计价'
  },
  {
    key: 'bhtqddd',
    label: '本合同签订地点',
    span: 2,
    required: true,
    placeholder: '请输入本合同签订地点'
  }
]

/** 区块 05-1：甲方法人信息（LaborSubcontract.vue:531-656） */
export const LABOR_PARTY_A_FIELDS: ReadonlyArray<FlowFieldSchema> = [
  { key: 'htjf', label: '甲方全称', span: 2, required: true, placeholder: '请输入甲方全称' },
  { key: 'jffddbr', label: '法定代表人', required: true, placeholder: '请输入甲方法定代表人' },
  { key: 'jfnsrsbh', label: '纳税人识别号', required: true, placeholder: '请输入甲方纳税人识别号' },
  { key: 'jfyhlb', label: '银行类别', required: true, placeholder: '请输入甲方银行类别' },
  { key: 'jfkhyh', label: '开户银行', required: true, placeholder: '请输入甲方开户银行' },
  { key: 'jfkhhhh', label: '开户行行号', required: true, placeholder: '请输入甲方开户行行号' },
  {
    key: 'jfkhhzh',
    label: '开户行账号',
    required: true,
    sensitiveType: 'bankCard',
    placeholder: '请输入甲方开户行账号'
  },
  {
    key: 'jffrzsd',
    label: '法人住所地',
    span: 2,
    required: true,
    placeholder: '请输入甲方法人住所地'
  },
  { key: 'jftxdz', label: '通讯地址', span: 2, required: true, placeholder: '请输入甲方通讯地址' },
  { key: 'jfyzbm', label: '邮政编码', required: true, placeholder: '请输入甲方邮政编码' },
  {
    key: 'jflxdh',
    label: '联系电话',
    required: true,
    sensitiveType: 'phone',
    placeholder: '请输入甲方联系电话'
  },
  {
    key: 'jfsfdzyjdz',
    label: '收发电子邮件地址',
    span: 2,
    required: true,
    placeholder: '请输入甲方收发电子邮件地址'
  },
  {
    key: 'jfxmbzsd',
    label: '项目部住所地',
    span: 2,
    required: true,
    placeholder: '请输入甲方项目部住所地'
  }
]

/** 区块 05-2：乙方法人信息（LaborSubcontract.vue:660-785） */
export const LABOR_PARTY_B_FIELDS: ReadonlyArray<FlowFieldSchema> = [
  { key: 'htyf', label: '乙方全称', span: 2, required: true, placeholder: '请输入乙方全称' },
  { key: 'yffddbr', label: '法定代表人', required: true, placeholder: '请输入乙方法定代表人' },
  { key: 'yfnsrsbh', label: '纳税人识别号', required: true, placeholder: '请输入乙方纳税人识别号' },
  { key: 'yfyhlb', label: '银行类别', required: true, placeholder: '请输入乙方银行类别' },
  { key: 'yfkhyh', label: '开户银行', required: true, placeholder: '请输入乙方开户银行' },
  { key: 'yfkhhhh', label: '开户行行号', required: true, placeholder: '请输入乙方开户行行号' },
  {
    key: 'yfkhhzh',
    label: '开户行账号',
    required: true,
    sensitiveType: 'bankCard',
    placeholder: '请输入乙方开户行账号'
  },
  {
    key: 'yffrzsd',
    label: '法人住所地',
    span: 2,
    required: true,
    placeholder: '请输入乙方法人住所地'
  },
  { key: 'yftxdz', label: '通讯地址', span: 2, required: true, placeholder: '请输入乙方通讯地址' },
  { key: 'yfyzbm', label: '邮政编码', required: true, placeholder: '请输入乙方邮政编码' },
  {
    key: 'yflxdh',
    label: '联系电话',
    required: true,
    sensitiveType: 'phone',
    placeholder: '请输入乙方联系电话'
  },
  {
    key: 'yfnsrzg',
    label: '纳税人资格',
    span: 2,
    required: true,
    placeholder: '请输入乙方纳税人资格'
  },
  {
    key: 'yfsfdzyjdz',
    label: '收发电子邮件地址',
    span: 2,
    required: true,
    placeholder: '请输入乙方收发电子邮件地址'
  }
]

/** 区块 06-0：附表基础抬头信息（LaborSubcontract.vue:789-827） */
export const LABOR_SCHEDULE_HEADER_FIELDS: ReadonlyArray<FlowFieldSchema> = [
  { key: 'xmmc', label: '项目名称', span: 2, required: true, placeholder: '请输入项目名称' },
  { key: 'xmdd', label: '项目地点', span: 2, required: true, placeholder: '请输入项目地点' },
  {
    key: 'gcmcjhtd',
    label: '工程名称及合同段',
    span: 2,
    required: true,
    placeholder: '请输入工程名称及合同段'
  },
  { key: 'lwdw', label: '劳务单位', span: 2, required: true, placeholder: '请输入劳务单位' }
]
