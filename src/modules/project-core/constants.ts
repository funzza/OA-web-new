/**
 * 在建项目核心管理静态配置（任务卡 T-0032）
 * 列定义与选项逐条对照旧源码：
 * - Index.vue:306-327、ProjectDetail.vue:258-263
 * - Detail.vue:1848-2068
 * - manageSubItem/Contract.vue:253-264
 * - show/MaterialsList.vue:151-156
 */

import type { ProjectTableColumn } from './types'

/** 项目查询/维护列表列（旧 Index.vue:306-327） */
export const PROJECT_LIST_COLUMNS: ProjectTableColumn[] = [
  { key: 'projectName', label: '项目名称' },
  { key: 'area', label: '项目归属地' },
  { key: 'contractor', label: '承包责任人' },
  { key: 'bidDate', label: '中标日期' },
  { key: 'bidPrice', label: '中标价(万元)' },
  { key: 'period', label: '合同工期' },
  { key: 'qualityRequireName', label: '质量要求' },
  { key: 'projectCateName', label: '项目性质/技术等级' },
  { key: 'manager', label: '投标项目经理' },
  { key: 'engineer', label: '投标项目总工' },
  { key: 'projectState', label: '工程状态' },
  { key: 'openDate', label: '开工日期' },
  { key: 'finishDate', label: '竣工日期' },
  { key: 'registrantName', label: '登记人' },
  { key: 'regDate', label: '登记日期' }
]

/** 项目详情首页列表列（旧 ProjectDetail.vue:258-263） */
export const PROJECT_DETAIL_INDEX_COLUMNS: ProjectTableColumn[] = [
  { key: 'projectName', label: '项目名称' },
  { key: 'registrantName', label: '登记人' },
  { key: 'regDate', label: '登记日期' },
  { key: 'operation', label: '操作', width: 200 }
]

/** 保证金台账列（旧 Detail.vue:1848-1860） */
export const PROJECT_DEPOSIT_COLUMNS: ProjectTableColumn[] = [
  { key: 'regDate', label: '日期' },
  { key: 'projectName', label: '项目名称' },
  { key: 'depositTypeName', label: '保证金类型' },
  { key: 'subOwnerDeposit', label: '提交业主保证金' },
  { key: 'returnOwnerDeposit', label: '业主归还金额' },
  { key: 'approvalAmount', label: '公司审批支付金额' },
  { key: 'guaranteeAmount', label: '提供保函金额' },
  { key: 'collectDeposit', label: '收取保证金' },
  { key: 'returnBankAmount', label: '保函归还银行退回保证金' },
  { key: 'remark', label: '备注' },
  { key: 'registrantName', label: '登记人' }
]

/** 项目资金台账列（旧 Detail.vue:1869-1884） */
export const PROJECT_ACCOUNT_COLUMNS: ProjectTableColumn[] = [
  { key: 'regDate', label: '日期' },
  { key: 'projectName', label: '项目名称' },
  { key: 'currOwnerMeasure', label: '业主本次计量' },
  { key: 'totalOwnerMeasure', label: '业主累计计量' },
  { key: 'currOwnerPay', label: '业主本次支付' },
  { key: 'totalOwnerPay', label: '业主累计支付' },
  { key: 'receivableManageFee', label: '应收管理费' },
  { key: 'finalManageFee', label: '实收管理费' },
  { key: 'parentFee', label: '收取母体资质费(万元)' },
  { key: 'externalFee', label: '收取外经证费用(万元)' },
  { key: 'otherFee', label: '其他' },
  { key: 'approvalAmount', label: '公司审批后支付' },
  { key: 'remark', label: '备注' },
  { key: 'registrantName', label: '登记人' }
]

/** 合同台账列（旧 Detail.vue:1899-1934） */
export const PROJECT_CONTRACT_COLUMNS: ProjectTableColumn[] = [
  { key: 'contractBigCategoryName', label: '合同大类' },
  { key: 'contractCategoryName', label: '合同类别' },
  { key: 'contractName', label: '合同名称' },
  { key: 'contractNo', label: '合同编号' },
  { key: 'signatory', label: '签约方' },
  { key: 'signatoryPrincipal', label: '签约方负责人' },
  { key: 'signatoryPhone', label: '签约方负责人电话' },
  { key: 'speciesName', label: '品种' },
  { key: 'specification', label: '规格' },
  { key: 'unit', label: '单位' },
  { key: 'unitPrice', label: '单价（元）' },
  { key: 'num', label: '数量' },
  { key: 'rental', label: '总额' },
  { key: 'specriceProjectName', label: '工程名称' },
  { key: 'workContent', label: '工作内容' },
  { key: 'contractingCosts', label: '承包单价包含费用' },
  { key: 'taxTax', label: '税率税种' },
  { key: 'contractPrice', label: '合同暂估价款（元）' },
  { key: 'contractAppoint', label: '合同价款结算支付开票约定' },
  { key: 'contractRemark', label: '备注' },
  { key: 'contractSingnDate', label: '合同签约日期', width: 100 },
  { key: 'contractOperantDate', label: '合同生效日期' },
  { key: 'contractPeriod', label: '合同期限' },
  { key: 'receiveInvoice', label: '收到发票金额(元)' },
  { key: 'receiveAccount', label: '收到结算金额(元)' },
  { key: 'contractEndName', label: '合同已终止' },
  { key: 'contractRelieveName', label: '合同已解除' },
  { key: 'confirmationLetterName', label: '合同终止结算款项' },
  { key: 'listingCountName', label: '清欠确认书' },
  { key: 'contractStateName', label: '合同执行状态' }
]

/** 发票台账列（旧 Detail.vue:1938-1964） */
export const PROJECT_INVOICE_COLUMNS: ProjectTableColumn[] = [
  { key: 'orderNum', label: '序号' },
  { key: 'registerTime', label: '登记日期' },
  { key: 'projectName', label: '项目名称' },
  { key: 'taxShopName', label: '应税服务（商品）名称' },
  { key: 'contractNo', label: '合同编号' },
  { key: 'contractPrice', label: '合同价' },
  { key: 'contractAppoint', label: '结算方式' },
  { key: 'contractDate', label: '签订时间' },
  { key: 'signatory', label: '签约方' },
  { key: 'invoiceTypeName', label: '发票种类' },
  { key: 'specifications', label: '规格型号' },
  { key: 'unit', label: '单位' },
  { key: 'num', label: '数量' },
  { key: 'invoiceAccount', label: '发票金额' },
  { key: 'taxRate', label: '税率（%）' },
  { key: 'taxes', label: '税金' },
  { key: 'invoiceNo', label: '发票号码' },
  { key: 'openInvoiceDate', label: '开票日期' },
  { key: 'payMoney', label: '付款金额' },
  { key: 'payDate', label: '付款日期' },
  { key: 'finalNum', label: '结算单数量' },
  { key: 'finalUnit', label: '结算单单位' },
  { key: 'finalAccount', label: '结算单金额' },
  { key: 'payBank', label: '付款银行' },
  { key: 'remark', label: '备注' },
  { key: 'registerName', label: '登记人' }
]

/** 物资结算单列（旧 Detail.vue:1975-1993） */
export const PROJECT_GOODS_PUR_COLUMNS: ProjectTableColumn[] = [
  { key: 'orderNum', label: '序号' },
  { key: 'projectName', label: '项目名称' },
  { key: 'partyA', label: '甲方' },
  { key: 'contractNo', label: '合同编号' },
  { key: 'partyB', label: '乙方' },
  { key: 'invoiceNo', label: '发票号码' },
  { key: 'deductions', label: '扣款' },
  { key: 'total', label: '合计' },
  { key: 'monthSupplyMoney', label: '本月供应合计金额' },
  { key: 'totalSupplyMoney', label: '累计供应合计金额' },
  { key: 'overMoney', label: '截止本次结算已付金额' },
  { key: 'oweMoney', label: '截止本次结算欠付金额' },
  { key: 'invoiceMoney', label: '截止本次结算发票到位金额' },
  { key: 'remark', label: '备注' },
  { key: 'registerName', label: '登记人' },
  { key: 'registerTime', label: '登记日期' }
]

/** 项目总台账列（旧 Detail.vue:2050-2068） */
export const PROJECT_LEDGER_COLUMNS: ProjectTableColumn[] = [
  { key: 'contractName', label: '合同名称' },
  { key: 'contractBigCategoryName', label: '合同大类' },
  { key: 'signatory', label: '签约方' },
  { key: 'contractPrice', label: '合同含税暂估总价款(元)' },
  { key: 'totalNum', label: '实际到货数量' },
  { key: 'totalSupplyMoney', label: '供应合计金额' },
  { key: 'taxShopName', label: '应税服务商品名称' },
  { key: 'invoiceAccount', label: '发票金额' },
  { key: 'finalNum', label: '结算单数量' },
  { key: 'finalAccount', label: '结算单金额' },
  { key: 'courtDate', label: '诉讼时间' },
  { key: 'f', label: '诉讼金额' },
  { key: 'i', label: '冻结时间' }
]

/** 子页签合同列（旧 manageSubItem/Contract.vue:253-264） */
export const SUBITEM_CONTRACT_COLUMNS: ProjectTableColumn[] = [
  { key: 'contractBigCategoryName', label: '成本费用归集', width: 110 },
  { key: 'contractCategoryName', label: '合同类别', width: 130 },
  { key: 'contractName', label: '合同名称', width: 300 },
  { key: 'contractNumber', label: '合同编号', width: 280 },
  { key: 'signer', label: '签约方及负责人', width: 260 },
  { key: 'contractEstimatePrice', label: '合同暂估含税总价款', width: 130 },
  { key: 'contractSignDate', label: '合同签约日期', width: 150 },
  { key: 'contractEffectiveDate', label: '合同生效日期', width: 150 },
  { key: 'contractPeriod', label: '合同期限', width: 150 },
  { key: 'contractExecutionStatusName', label: '合同执行状态', width: 150 }
]

/** 材料清单弹窗列（旧 show/MaterialsList.vue:151-156） */
export const MATERIAL_WINDOW_COLUMNS: ProjectTableColumn[] = [
  { key: 'metericalTypeName', label: '名称' },
  { key: 'metericalType', label: '类型' },
  { key: 'contractPlanNum', label: '图纸应耗量' },
  { key: 'elapsed', label: '实耗量' }
]

/** 工程状态选项（旧 Index.vue:114-120、Edit.vue:106-111） */
export const PROJECT_STATE_OPTIONS = [
  { label: '请选择', value: '' },
  { label: '在建', value: '1' },
  { label: '完工', value: '2' },
  { label: '竣工', value: '3' }
] as const

/** 省内外选项（旧 Index.vue:77-80） */
export const PROVINCE_SCOPE_OPTIONS = [
  { label: '请选择', value: '' },
  { label: '省内', value: '1' },
  { label: '省外', value: '0' }
] as const

/** 合同大类选项（旧 Detail.vue:911-917） */
export const CONTRACT_BIG_CATEGORY_OPTIONS = [
  { label: '请选择', value: '' },
  { label: '工费', value: '1' },
  { label: '材料费', value: '2' },
  { label: '机械费', value: '3' },
  { label: '其他费', value: '4' }
] as const

/** 合同类别选项（旧 Detail.vue:929-935） */
export const CONTRACT_CATEGORY_OPTIONS = [
  { label: '请选择', value: '' },
  { label: '物资采购合同', value: '1' },
  { label: '上述其他合同', value: '2' },
  { label: '劳务分包类', value: '3' },
  { label: '其合同', value: '4' }
] as const

/** 子页签合同执行状态选项（旧 manageSubItem/Contract.vue:243-248） */
export const CONTRACT_EXECUTION_STATUS_OPTIONS = [
  { label: '履行中', value: '1' },
  { label: '已解除', value: '2' },
  { label: '已终止', value: '3' },
  { label: '履行完毕', value: '4' }
] as const

/** 项目运营方式选项（旧 manageSubItem/BasicInfo.vue:59-62） */
export const PROJECT_OPERATION_OPTIONS = [
  { label: '自营项目', value: '0' },
  { label: '合作项目', value: '1' }
] as const

/** 成本预算四类（旧 Edit.vue:482-590） */
export const COST_BUDGET_GROUPS = [
  {
    key: 'human',
    title: '人工费(元)',
    numKey: 'humanContractNum',
    changeKey: 'humanContractChangeNum',
    remarkKey: 'humanContractRemark'
  },
  {
    key: 'machine',
    title: '机械费',
    numKey: 'machineContractNum',
    changeKey: 'machineContractChangeNum',
    remarkKey: 'machineContractRemark'
  },
  {
    key: 'materials',
    title: '材料费(元)',
    numKey: 'materialsContractNum',
    changeKey: 'materialsContractChangeNum',
    remarkKey: 'materialsContractRemark'
  },
  {
    key: 'other',
    title: '其他费',
    numKey: 'otherContractNum',
    changeKey: 'otherContractChangeNum',
    remarkKey: 'otherContractRemark'
  }
] as const
