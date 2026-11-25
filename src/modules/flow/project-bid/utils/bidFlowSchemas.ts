/**
 * 投标立项与中标结果反馈流程视图字段/分节配置及初始模型工厂
 * 纯无副作用声明，供 BidProjectFlowView / BidResultFlowView 与对应 composable 复用。
 */

import type { UploadedFileItem } from '@/api/file'
import type { FlowFieldSchema, FlowSectionItem } from '@/flow/types'
import type { AttachGroupItem } from '../components/bid-detection/CategorizedAttachGroups.vue'

/** 投标立项表单模型 */
export type BidProjectFormModel = {
  attachs: UploadedFileItem[]
  bidId: string
  wfInstId: string
  isProvince: string
  projectName: string
  tenderMethod: string
  province: string
  provinceName: string
  cityName: string
  tenderMethodName: string
  city: string
  projectCate: string
  projectCateName: string
  projectCode: string
  projectCost: string
  tenderee: string
  bidOpenDate: string | Date
  otherRequest: string
  projectOverview: string
  biddingUrl: string
  applyMan: string | number
  applyManName: string
  regFee: string
  notarialFee: string
  travelFee: string
  legalFee: string
  builderFee: string
  ohterFee: string
  costIncome: string
  partnerUnit: string
  partnerRela: string
  partnerType: string
  partnerDesc: string
}

export function createBidProjectForm(): BidProjectFormModel {
  return {
    attachs: [],
    bidId: '',
    wfInstId: '',
    isProvince: '',
    projectName: '',
    tenderMethod: '',
    province: '',
    provinceName: '',
    cityName: '',
    tenderMethodName: '',
    city: '',
    projectCate: '',
    projectCateName: '',
    projectCode: '',
    projectCost: '',
    tenderee: '',
    bidOpenDate: '',
    otherRequest: '',
    projectOverview: '',
    biddingUrl: '',
    applyMan: '',
    applyManName: '',
    regFee: '0',
    notarialFee: '0',
    travelFee: '0',
    legalFee: '0',
    builderFee: '0',
    ohterFee: '0',
    costIncome: '0',
    partnerUnit: '',
    partnerRela: '',
    partnerType: '',
    partnerDesc: ''
  }
}

export const BID_PROJECT_ATTACH_GROUPS: AttachGroupItem[] = [
  { attachType: 1, title: '招标公告截图' },
  { attachType: 2, title: '招标文件' },
  { attachType: 3, title: '清单文件' }
]

/** 右侧填写导航分节（费用与合作方仅总公司 branch==2 展示） */
export function buildBidProjectSections(branch: string | number): FlowSectionItem[] {
  const list: FlowSectionItem[] = [
    {
      id: 'section-base',
      number: '01',
      title: '流程基础信息',
      subtitle: '流程标题、项目编号与登记人'
    },
    {
      id: 'section-project',
      number: '02',
      title: '项目基本信息',
      subtitle: '项目概况、招标信息与开标时间'
    },
    {
      id: 'section-aptitude',
      number: '03',
      title: '资质信息',
      subtitle: '投标资质条件（最多 4 条）'
    },
    {
      id: 'section-attach',
      number: '04',
      title: '附件区域',
      subtitle: '招标公告截图、招标文件与清单文件'
    }
  ]
  if (Number(branch) === 2) {
    list.push({
      id: 'section-outfee',
      number: '05',
      title: '费用与合作方信息',
      subtitle: '费用支出明细与合作方信息'
    })
  }
  return list
}

export const BID_PROJECT_BASE_FIELDS: FlowFieldSchema[] = [
  { key: 'wfTitle', label: '流程标题', readonly: true, span: 2, slotName: 'field-wfTitle' },
  { key: 'projectCode', label: '项目编号', readonly: true },
  { key: 'applyManName', label: '登记人', readonly: true },
  { key: 'province', label: '项目所在省份', required: true, slotName: 'field-province' },
  { key: 'city', label: '项目所在城市', required: true, slotName: 'field-city' }
]

export const BID_PROJECT_INFO_FIELDS: FlowFieldSchema[] = [
  { key: 'projectName', label: '项目名称', required: true, span: 2 },
  { key: 'projectCate', label: '项目类别', required: true, slotName: 'field-projectCate' },
  { key: 'projectCost', label: '项目造价（万元）', type: 'number', required: true, unit: '万元' },
  { key: 'tenderMethod', label: '招标方式', required: true, slotName: 'field-tenderMethod' },
  { key: 'tenderee', label: '招标人', required: true },
  { key: 'bidOpenDate', label: '开标时间', required: true, slotName: 'field-bidOpenDate' },
  { key: 'otherRequest', label: '其他要求', type: 'textarea', span: 2, rows: 3 },
  { key: 'projectOverview', label: '项目概况', type: 'textarea', span: 2, required: true, rows: 5 },
  {
    key: 'biddingUrl',
    label: '招标公告链接',
    required: true,
    span: 2,
    slotName: 'field-biddingUrl'
  }
]

export const BID_PROJECT_OUTFEE_FIELDS: FlowFieldSchema[] = [
  { key: 'ohterFee', label: '其他费用', required: true, maxlength: 30 },
  { key: 'costIncome', label: '费用收入（万元）', type: 'number', required: true, unit: '万元' },
  {
    key: 'partnerType',
    label: '合作方类型',
    type: 'select',
    required: true,
    options: [
      { label: '个人', value: '1' },
      { label: '单位', value: '2' }
    ]
  },
  { key: 'partnerUnit', label: '合作方名称', required: true },
  { key: 'partnerRela', label: '合作方联系人', required: true, maxlength: 128 },
  { key: 'partnerDesc', label: '合作方说明', type: 'textarea', span: 2, required: true, rows: 3 }
]

/** 中标结果反馈附件分类配置（含 accept 文案口径，不引入 xlsx 客户端解析库，LI-018） */
export const BID_RESULT_ATTACH_GROUPS: AttachGroupItem[] = [
  { attachType: 1, title: '中标公告', uploadTip: '支持图片、pdf、doc、xls 等格式' },
  { attachType: 6, title: '投标参与单位' },
  { attachType: 2, title: '招标文件' },
  { attachType: 3, title: '投标文件' },
  { attachType: 4, title: '清单文件' },
  { attachType: 5, title: '资格预审文件' }
]

export const BID_RESULT_SECTIONS: FlowSectionItem[] = [
  {
    id: 'section-base',
    number: '01',
    title: '流程基础信息',
    subtitle: '流程标题、申请人与申请日期'
  },
  { id: 'section-bid', number: '02', title: '中标项目信息', subtitle: '中标项目、价格与下浮率' },
  {
    id: 'section-deposit',
    number: '03',
    title: '开标与保证金信息',
    subtitle: '开标人员、保证金返还信息'
  },
  {
    id: 'section-attach',
    number: '04',
    title: '公告链接与附件',
    subtitle: '中标公告链接与各类附件上传'
  }
]

export const BID_RESULT_BASE_FIELDS: FlowFieldSchema[] = [
  { key: 'wfTitle', label: '流程标题', readonly: true, span: 2, slotName: 'field-wfTitle' },
  { key: 'applyManName', label: '申请人', readonly: true },
  { key: 'applyDate', label: '申请日期', readonly: true }
]

export const BID_RESULT_BID_FIELDS: FlowFieldSchema[] = [
  { key: 'projectName', label: '项目名称', required: true, span: 2, slotName: 'field-projectName' },
  { key: 'projectCode', label: '项目编号', readonly: true },
  {
    key: 'isBided',
    label: '是否为本公司中标',
    required: true,
    slotName: 'field-isBided',
    displayKey: 'isBidedName'
  },
  { key: 'bidedOrg', label: '中标单位', required: true },
  { key: 'bidPrice', label: '中标价格（万元）', type: 'number', required: true, unit: '万元' },
  { key: 'controlPrice', label: '控制价（万元）', type: 'number', readonly: true, unit: '万元' },
  { key: 'LowerRate', label: '中标下浮率', type: 'number', readonly: true },
  {
    key: 'companyBidPrice',
    label: '本公司投标报价（万元）',
    type: 'number',
    required: true,
    unit: '万元'
  },
  { key: 'companyLowerRate', label: '本公司下浮率', type: 'number', readonly: true }
]

export const BID_RESULT_DEPOSIT_FIELDS: FlowFieldSchema[] = [
  { key: 'bidOpenManName', label: '开标人员', slotName: 'field-bidOpenManName' },
  { key: 'finalOpenDate', label: '最终开标时间', required: true, slotName: 'field-finalOpenDate' },
  {
    key: 'depositType',
    label: '保证金类型',
    required: true,
    slotName: 'field-depositType',
    displayKey: 'depositTypeName'
  },
  { key: 'backAmount', label: '返还金额（万元）', type: 'number', required: true, unit: '万元' },
  { key: 'backDate', label: '返还日期', required: true, slotName: 'field-backDate' },
  { key: 'remark', label: '备注', type: 'textarea', rows: 2, maxlength: 256 }
]

export const BID_RESULT_NOTICE_FIELDS: FlowFieldSchema[] = [
  { key: 'noticeUrl', label: '中标公告链接', required: true, span: 2, slotName: 'field-noticeUrl' }
]
