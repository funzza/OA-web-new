/**
 * 项目合同台账模块 UI 类型、列定义与下拉选项（任务卡 T-0034，T-0068 类型收敛）
 * 旧前端对照（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - ContractIndex.vue:229-244（项目列）、:214-228（查询默认值）
 * - Contract.vue:643-663（V1 台账列）、:548-628（表单）
 * - ContractTest.vue:1356-1396（V2 台账列）、:1146-1342（表单）
 * - TicketDetail.vue:459-471（付款列）、:396-444（表单）
 * - InvoiceDetail.vue:481-494（开票列）、:417-466（表单）
 * - ContractRegister.vue:350-355,428-434（项目列与合同类型）
 * - ContractArchive.vue:97-108（归档列）、:4-10（状态页签）
 */

import type {
  ConbookRowItem,
  ContractArchiveItem,
  ContractRowItem,
  ConbookInvoiceItem,
  ConbookTakeItem
} from '@/api/project/contract'
import type { BuildProjectItem } from '@/api/project/build'
import type { SensitiveFieldType } from '@/components/sensitive/OaSensitiveText.vue'

/**
 * Element Plus 表格列配置（本模块通用）
 * TProp 用于把列 prop 收敛为行对象的真实键，使无索引签名的行类型可被安全取值；
 * sensitiveType 用于声明只读隐私脱敏类型（SEC-035）。
 */
export interface ContractTableColumn<TProp extends string = string> {
  prop: TProp
  label: string
  width?: number
  minWidth?: number
  fixed?: 'left' | 'right' | boolean
  sensitiveType?: SensitiveFieldType
}

/** 项目索引查询表单 */
export interface ProjectIndexForm {
  projectName: string
  projectCates: string
  manager: string
  engineer: string
  bidDate: string
  projectState: string
  startTime: string
  endTime: string
  areaName: string
  contractor: string
  isProvince: string
}

/** V1 合同台账查询表单 */
export interface ConbookQueryForm {
  conbookId: string
  contractName: string
  contractor: string
}

/** V2 合同台账查询表单 */
export interface ContractQueryForm {
  projectName: string
  contractNo: string
  contractName: string
  signatory: string
  contractState: string
  contractBigCategory: string
  contractCategory: string
}

/** 付款信息查询表单 */
export interface TakeQueryForm {
  payAccount: string
  payPeople: string
  payee: string
  payDateFrom: string
  payDateTo: string
}

/** 开票信息查询表单 */
export interface InvoiceQueryForm {
  goodsDesc: string
  invoiceUnit: string
  invoiceCate: string
  invoiceDateFrom: string
  invoiceDateTo: string
}

/** V1 合同台账编辑表单（旧 Contract.vue:548-628） */
export interface ConbookEditForm {
  conbookId: string
  projectId: string
  projectName: string
  contractName: string
  contractNo: string
  contractPrice: string
  contractDate: string
  contractDuration: string
  contractPlace: string
  contractor: string
  payment: string
  settlePrice: string
  remark: string
}

/** V2 合同台账编辑表单（旧 ContractTest.vue:1146-1342） */
export interface ContractEditForm {
  contractId: string
  projectId: string
  projectName: string
  registerName: string
  contractDate: string
  modifyByName: string
  modifyTime: string
  contractBigCategory: string
  contractCategory: string
  contractName: string
  contractNo: string
  signatory: string
  signatoryPrincipal: string
  signatoryPhone: string
  taxTax: string
  contractPrice: string
  contractAppoint: string
  numTentative: string
  contractSingnDate: string
  contractOperantDate: string
  contractPeriod: string
  receiveInvoice: string
  receiveAccount: string
  receiveCount: string
  contractEnd: string
  contractRelieve: string
  confirmationLetter: string
  listingCount: string
  contractState: string
  remark: string
}

/** 付款信息编辑表单（旧 TicketDetail.vue:396-444） */
export interface TakeEditForm {
  takeId: string
  payAccount: string
  payAmount: string
  payDate: string
  payPeople: string
  payee: string
  remark: string
}

/** 开票信息编辑表单（旧 InvoiceDetail.vue:417-466） */
export interface InvoiceEditForm {
  invoiceId: string
  goodsDesc: string
  invoiceCode: string
  invoiceCate: string
  invoiceAmount: string
  invoiceDate: string
  invoiceUnit: string
  remark: string
}

/** 项目状态下拉（旧 ContractIndex.vue:70-75） */
export const PROJECT_STATE_OPTIONS = [
  { label: '请选择', value: '' },
  { label: '在建', value: '1' },
  { label: '完工', value: '2' },
  { label: '竣工', value: '3' }
] as const

/** 合同大类下拉（旧 ContractTest.vue:69-74） */
export const CONTRACT_BIG_CATEGORY_OPTIONS = [
  { label: '请选择', value: '' },
  { label: '工费', value: '1' },
  { label: '材料费', value: '2' },
  { label: '机械费', value: '3' },
  { label: '其他费', value: '4' }
] as const

/** 合同执行状态下拉（旧 ContractTest.vue:419-424） */
export const CONTRACT_STATE_OPTIONS = [
  { label: '请选择', value: '' },
  { label: '履行中', value: '1' },
  { label: '已解除', value: '2' },
  { label: '已终止', value: '3' },
  { label: '履行完毕', value: '4' }
] as const

/** 数量是否以实际结算为准下拉（旧 ContractTest.vue:279-282） */
export const NUM_TENTATIVE_OPTIONS = [
  { label: '请选择', value: '' },
  { label: '是', value: '1' },
  { label: '否', value: '2' }
] as const

/** 合同登记类型分组（旧 ContractRegister.vue:428-434，顺序与 key 原样保留） */
export const CONTRACT_REGISTER_TYPE_OPTIONS = [
  { key: '0', label: '分包类合同' },
  { key: '1', label: '材料类合同' },
  { key: '2', label: '机械类合同' },
  { key: '4', label: '劳务类合同' },
  { key: '3', label: '其它类别合同' }
] as const

/** 合同归档状态页签（旧 ContractArchive.vue:4-10） */
export const ARCHIVE_STATE_TABS = [
  { label: '已备案', value: 0 },
  { label: '未备案', value: 1 },
  { label: '已取消', value: 2 },
  { label: '未提交', value: 3 }
] as const

/**
 * 项目总表渲染行（旧 ContractIndex.vue:130-205 的 14 列）
 * build.ts 的 BuildProjectItem 未声明档号/合同编号/签约日期等展示列（build.ts 属
 * 并行卡 T-0067 禁改区），故在本模块内以渲染行契约扩展，仅用于表格列取值；
 * 列表入参仍为 BuildProjectItem[]，运行期语义不变。
 */
export interface ProjectIndexRow extends BuildProjectItem {
  orderNum?: number
  projectFileNo?: string
  contractNo?: string
  contractSignDate?: string
  contractPeriod?: string
  address?: string
  developer?: string
  projectRemark?: string
}

/** 项目索引表格列（旧 ContractIndex.vue:229-244） */
export const PROJECT_INDEX_COLUMNS: ContractTableColumn<keyof ProjectIndexRow>[] = [
  { prop: 'orderNum', label: '序号', width: 60 },
  { prop: 'projectFileNo', label: '档号', minWidth: 110 },
  { prop: 'bidDate', label: '中标时间', minWidth: 110 },
  { prop: 'contractNo', label: '合同编号', minWidth: 130 },
  { prop: 'projectCateName', label: '工程类别', minWidth: 110 },
  { prop: 'projectName', label: '项目名称', minWidth: 180 },
  { prop: 'contractPrice', label: '合同价(万元)', minWidth: 110 },
  { prop: 'contractSignDate', label: '合同签订日期', minWidth: 120 },
  { prop: 'contractPeriod', label: '工期', minWidth: 90 },
  { prop: 'address', label: '合同签约地点', minWidth: 140 },
  { prop: 'manager', label: '项目经理', minWidth: 100 },
  { prop: 'developer', label: '业主', minWidth: 120 },
  { prop: 'projectState', label: '项目状态', width: 90 },
  { prop: 'projectRemark', label: '备注', minWidth: 140 }
]

/** V1 合同台账表格列（旧 Contract.vue:643-663） */
export const CONBOOK_COLUMNS: ContractTableColumn<keyof ConbookRowItem>[] = [
  { prop: 'conbookId', label: '合同台账ID', width: 112, minWidth: 112 },
  { prop: 'projectName', label: '项目名称', minWidth: 180 },
  { prop: 'contractNo', label: '合同编号', minWidth: 140 },
  { prop: 'contractName', label: '合同名称', minWidth: 180 },
  { prop: 'speciesText', label: '品种', minWidth: 110 },
  { prop: 'unitPriceText', label: '单价', minWidth: 96 },
  { prop: 'numText', label: '数量', minWidth: 96 },
  { prop: 'contractPrice', label: '合同价(元)', minWidth: 120 },
  { prop: 'contractDate', label: '合同签订日期', minWidth: 130 },
  { prop: 'contractDuration', label: '合同有效期间', minWidth: 136 },
  { prop: 'payment', label: '结算方式', minWidth: 124 },
  { prop: 'contractor', label: '签约人及联系方式', minWidth: 160 },
  { prop: 'contractPlace', label: '合同履行地点', minWidth: 140 },
  { prop: 'invoiceAmount', label: '开票金额(元)', minWidth: 124 },
  { prop: 'payAmount', label: '付款金额(元)', minWidth: 124 },
  { prop: 'settlePrice', label: '结算价(元)', minWidth: 120 },
  { prop: 'remark', label: '备注', minWidth: 160 }
]

/** V2 合同台账表格列（旧 ContractTest.vue:1356-1396） */
export const CONTRACT_STANDING_COLUMNS: ContractTableColumn<keyof ContractRowItem>[] = [
  { prop: 'orderNum', label: '序号', width: 64, minWidth: 64 },
  { prop: 'projectName', label: '项目名称', minWidth: 188 },
  { prop: 'contractBigCategoryName', label: '成本费用归集', width: 128, minWidth: 128 },
  { prop: 'contractCategoryName', label: '合同类别', minWidth: 128 },
  { prop: 'contractName', label: '合同名称', minWidth: 188 },
  { prop: 'contractNo', label: '合同编号', minWidth: 140 },
  { prop: 'signatory', label: '签约方', minWidth: 150 },
  { prop: 'signatoryPrincipal', label: '签约方负责人', minWidth: 136 },
  { prop: 'signatoryPhone', label: '签约方负责人电话', minWidth: 160 },
  { prop: 'contractPrice', label: '合同暂估含税总价款（元）', minWidth: 205 },
  { prop: 'contractAppoint', label: '合同价款结算支付开票约定', minWidth: 205 },
  { prop: 'numTentativeName', label: '数量是否以实际结算为准', width: 188, minWidth: 188 },
  { prop: 'contractSingnDate', label: '合同签约日期', minWidth: 130 },
  { prop: 'contractOperantDate', label: '合同生效日期', minWidth: 130 },
  { prop: 'contractPeriod', label: '合同期限', minWidth: 112 },
  { prop: 'contractEndName', label: '合同已终止', width: 112, minWidth: 112 },
  { prop: 'contractRelieveName', label: '合同已解除', width: 112, minWidth: 112 },
  { prop: 'confirmationLetterName', label: '合同终止结算款项', width: 152, minWidth: 152 },
  { prop: 'listingCountName', label: '清欠确认书', width: 112, minWidth: 112 },
  { prop: 'contractStateName', label: '合同执行状态', width: 128, minWidth: 128 },
  { prop: 'remark', label: '备注', minWidth: 160 }
]

/** 付款信息表格列（旧 TicketDetail.vue:459-471） */
export const TAKE_COLUMNS: ContractTableColumn<keyof ConbookTakeItem>[] = [
  { prop: 'conbookId', label: '合同台账ID', width: 100 },
  { prop: 'projectName', label: '项目名称', minWidth: 160 },
  { prop: 'contractPrice', label: '合同价(元)', minWidth: 110 },
  { prop: 'payAccount', label: '付款账号', minWidth: 140, sensitiveType: 'bankCard' },
  { prop: 'payAmount', label: '付款金额(元)', minWidth: 110 },
  { prop: 'payPeople', label: '转款人', minWidth: 100 },
  { prop: 'payDate', label: '付款时间', minWidth: 120 },
  { prop: 'payee', label: '收款单位', minWidth: 140 },
  { prop: 'remark', label: '备注', minWidth: 140 }
]

/** 开票信息表格列（旧 InvoiceDetail.vue:481-494） */
export const INVOICE_COLUMNS: ContractTableColumn<keyof ConbookInvoiceItem>[] = [
  { prop: 'conbookId', label: '合同台账ID', width: 100 },
  { prop: 'projectName', label: '项目名称', minWidth: 160 },
  { prop: 'contractPrice', label: '合同价(元)', minWidth: 110 },
  { prop: 'goodsDesc', label: '货物名称', minWidth: 140 },
  { prop: 'invoiceAmount', label: '开票金额（元）', minWidth: 110 },
  { prop: 'invoiceCateName', label: '发票种类', minWidth: 110 },
  { prop: 'invoiceCode', label: '发票代码', minWidth: 130 },
  { prop: 'invoiceDate', label: '开票时间', minWidth: 120 },
  { prop: 'invoiceUnit', label: '开票单位', minWidth: 140 },
  { prop: 'remark', label: '备注', minWidth: 140 }
]

/**
 * 合同登记项目渲染行（旧 ContractRegister.vue:350-355）
 * 直接复用 BuildProjectItem（其 regDate?: string 对应后端 reg_date，Date 经
 * application.yml date-format 序列化为字符串）；此处以别名收敛列 prop 键集，
 * 使无索引签名的行类型可被安全取值。
 */
export type RegisterProjectItem = BuildProjectItem

/** 合同登记项目表格列（旧 ContractRegister.vue:350-355） */
export const REGISTER_PROJECT_COLUMNS: ContractTableColumn<keyof RegisterProjectItem>[] = [
  { prop: 'projectName', label: '项目名称', minWidth: 200 },
  { prop: 'registrantName', label: '登记人', minWidth: 100 },
  { prop: 'regDate', label: '登记日期', minWidth: 120 }
]

/** 合同归档表格列（旧 ContractArchive.vue:97-108） */
export const ARCHIVE_COLUMNS: ContractTableColumn<keyof ContractArchiveItem>[] = [
  { prop: 'index', label: '序号', width: 60 },
  { prop: 'wfTitle', label: '相关流程', minWidth: 220 },
  { prop: 'contractNum', label: '合同编号', minWidth: 130 },
  { prop: 'signatory', label: '签约人', minWidth: 100 },
  { prop: 'contractName', label: '合同名称', minWidth: 160 },
  { prop: 'contractPrice', label: '合同价', minWidth: 110 },
  { prop: 'contractSignDate', label: '合同签订日期', minWidth: 120 },
  { prop: 'createTime', label: '发起时间', minWidth: 120 },
  { prop: 'createMan', label: '发起人', minWidth: 100 },
  { prop: 'remark', label: '备注', minWidth: 140 }
]
