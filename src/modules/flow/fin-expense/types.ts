/**
 * 财务费用与专项审批流程表单 · 模块公共类型（T-0052）
 * 依据：docs/tasks/T-0052.md §2.2 / §3
 *
 * 字段名与旧前端 `src/views/flow/form/fin_reimbursement/*.vue` 中
 * `form.<key>.value` 的键名逐一对应（接口契约零改动）。
 * 基类字段为 8 个表单共有的流程与申请人信息。
 */

/** 财务费用类流程表单公共基类字段 */
export interface FinExpenseFormBase {
  /** 业务流程实例 ID */
  wfInstId: number | string
  /** 流程模板 ID */
  wfId: number | string
  /** 流程标题 */
  wfTitle: string
  /** 重要程度（默认 '1'） */
  importance: number | string
  /** 是否隐藏（默认 '0'） */
  isHide: number | string
  /** 下一步处理人 */
  nextStaffId: string | number | null
  /** 申请人 */
  applyMan: number | string
  /** 申请人姓名（提交时剥离） */
  applyManName: string
  /** 申请日期（YYYY-MM-DD，提交时剥离） */
  applyDate: string
  /** 申请部门 */
  orgName: string
  /** 所属企业 / 顶级机构 ID */
  entId: number | string
  /** 所属机构 ID */
  orgId: number | string
}

/** 项目选择弹窗回传的项目项（复用 @/api/project/build 的 BuildProjectItem） */
export interface FinExpenseProjectItem {
  projectId: number | string
  projectName: string
  projectCode?: string
  projectCateName?: string
  registrantName?: string
}

/* ------------------------------------------------------------------ */
/* 分片 A：内转资金申请 + 费用审批单                                    */
/* ------------------------------------------------------------------ */

/** 内转资金申请表单模型（旧 InterTransferApply.vue:210-319） */
export interface InterTransferFormModel extends FinExpenseFormBase {
  /** 汇出开户单位名称 */
  openAccountName: string
  /** 转出银行名称 */
  outBankName: string
  /** 汇出账号 */
  outAccount: string
  /** 汇出金额 */
  outMoney: number | string
  /** 汇入开户单位名称 */
  inOpenAccountName: string
  /** 转入银行名称 */
  inBankName: string
  /** 汇入账号 */
  inAccount: string
  /** 汇入金额 */
  inMoney: number | string
  /** 用途 */
  purpose: string
  /** 备注 */
  remark: string
}

/** 费用审批单表单模型（旧 ExpenseApproval.vue:288-413） */
export interface ExpenseApprovalFormModel extends FinExpenseFormBase {
  /** 付款类型多选 */
  payTypes: Array<string | number>
  /** 付款单位多选 */
  payCompanys: Array<string | number>
  /** 付款金额 */
  payMoney: number | string
  /** 付款所属月份（YYYY-MM） */
  payMonth: string
  /** 收款单位 */
  outName: string
  /** 收款单位账号 */
  outAccount: string
  /** 收款单位开户行 */
  outBank: string
  /** 备注 */
  remark: string
  /** 是否与项目关联：1 是 / 0 否（默认 '1'） */
  isProject: number | string
  /** 是否与项目关联的展示名（仅本地使用） */
  isProjectName: string
  /** 项目（标段）ID */
  bidId: number | string
  /** 项目名称 */
  projectName: string
  /** 项目编号 */
  projectCode: string
  /** 执业印章 */
  practiceSeal: string
}

/* ------------------------------------------------------------------ */
/* 分片 B：住宿费月结审批 + 酒店签单审批                                */
/* ------------------------------------------------------------------ */

/** 住宿费月结审批表单模型（旧 HotelExpense.vue:271-377） */
export interface HotelExpenseFormModel extends FinExpenseFormBase {
  /** 关联项目 ID */
  projectId: number | string
  /** 关联项目名称 */
  projectName: string
  /** 住宿地点 */
  location: string
  /** 招待事由 */
  reason: string
  /** 招待人员 */
  guest: string
  /** 需用房间数 */
  roomsNum: number | string
  /** 入住时间（YYYY-MM-DD） */
  checkInDate: string
  /** 离开时间（YYYY-MM-DD） */
  leftDate: string
  /** 入住天数（由入住/离开时间计算） */
  days: number | string
  /** 费用归属 */
  costOrg: string
  /** 预估费用 */
  expense: number | string
}

/** 酒店签单审批表单模型（旧 BoardExpense.vue:252-346） */
export interface BoardExpenseFormModel extends FinExpenseFormBase {
  /** 关联项目 ID */
  projectId: number | string
  /** 关联项目名称 */
  projectName: string
  /** 用餐地点 */
  location: string
  /** 招待事由 */
  reason: string
  /** 招待人员 */
  guest: string
  /** 招待人数 */
  guestNum: number | string
  /** 用餐时间（YYYY-MM-DD） */
  mealDate: string
  /** 费用归属 */
  costOrg: string
  /** 预估费用 */
  expense: number | string
}

/* ------------------------------------------------------------------ */
/* 分片 C：私车公用费用审批 + 履约出场审批                              */
/* ------------------------------------------------------------------ */

/** 私车公用费用审批表单模型（旧 PrivateCarUse.vue:345-480） */
export interface PrivateCarUseFormModel extends FinExpenseFormBase {
  /** 车辆类型：0 油车 / 1 纯电车 / 2 油电混动车 */
  carType: number | string
  /** 车辆类型名称（只读态展示） */
  carTypeName: string
  /** 关联项目 ID */
  projectId: number | string
  /** 关联项目名称 */
  projectName: string
  /** 用车事由 */
  reason: string
  /** 用车时间（YYYY-MM-DD） */
  useDate: string
  /** 出发地 */
  beginLocation: string
  /** 目的地 */
  endLocation: string
  /** 用车公里数 */
  miles: number | string
  /** 同行人员 */
  colleague: string
  /** 是否有公共交通：0 无 / 1 有 */
  havePublicTransport: number | string
  /** 是否有公共交通名称（只读态展示） */
  havePublicTransportName: string
  /** 费用归属 */
  costOrg: string
  /** 预估费用 */
  expense: number | string
  /** 是否与项目关联（由 projectId 是否为空推导） */
  isProject: number | string
}

/** 私车公用车辆类型选项（旧 PrivateCarUse.vue:484-489） */
export const PRIVATE_CAR_TYPE_OPTIONS = [
  { text: '油车', value: '0' },
  { text: '纯电车', value: '1' },
  { text: '油电混动车', value: '2' }
] as const

/** 履约出场人员费用明细行（旧 PerformanceOfContract.vue:372-385, 677-689） */
export interface PerformanceOfContractDetailItem {
  /** 出场人姓名 */
  name?: string
  /** 费用标准 */
  standard?: number | string
  /** 机票费用 */
  airFee?: number | string
  /** 火车票费用 */
  trainFee?: number | string
  /** 打车费用 */
  taxiFee?: number | string
  /** 住宿费用 */
  hotelFee?: number | string
  /** 餐费 */
  mealFee?: number | string
  /** 油费 */
  oilFee?: number | string
  /** 其他费用 */
  otherFee?: number | string
  /** 小计（七项费用累加） */
  subtotal?: number | string
  /** 备注 */
  remark?: string
  /** 行序号（详情回填时后端返回） */
  seqId?: number | string
  /** 流程实例 ID */
  wfInstId?: number | string
  /** 删除标记 */
  deleteMark?: number | string
  /** 创建时间 */
  createTime?: number | string
}

/** 履约出场审批表单模型（旧 PerformanceOfContract.vue:292-363） */
export interface PerformanceOfContractFormModel extends FinExpenseFormBase {
  /** 关联项目 ID */
  projectId: number | string
  /** 关联项目名称 */
  projectName: string
  /** 履约事由 */
  cause: number | string
  /** 履约时间 */
  flowDate: string
  /** 总计费用（各行小计汇总） */
  totalCost: number | string
}

/* ------------------------------------------------------------------ */
/* 分片 D：建造师费用审批 + 建造师证照费用审批                          */
/* ------------------------------------------------------------------ */

/** 建造师费用审批表单模型（旧 ConstructorExpense.vue:221-300） */
export interface ConstructorExpenseFormModel extends FinExpenseFormBase {
  /** 建造师姓名 */
  contractor: string
  /** 专业类别 */
  subject: string
  /** 聘用时间（YYYY-MM-DD） */
  hiringDate: string
  /** 开户银行 */
  bank: string
  /** 银行账号 */
  account: string
  /** 备注 */
  remark: string
  /** 关联项目 ID */
  projectId: number | string
  /** 关联项目名称 */
  projectName: string
}

/** 证照计费明细行（旧 ConstructorLicenceExpense.vue:278-292 + 后端 DefConstructorLicenceCostRecord / LicenceRecordDto） */
export interface ConstructorLicenceRecordItem {
  /** 明细主键 ID */
  seqId?: number | string
  /** 流程实例 ID */
  wfInstId?: number | string
  /** 证照 ID（后端报表统计 numLicence 依赖，严禁剥离） */
  licenceId?: number | string
  /** 证书类别 ID（后端报表统计 numCate 依赖，严禁剥离） */
  cateId?: number | string
  /** 证书编号 */
  licenceNo?: string
  /** 证书类别 */
  upCateName: string
  /** 证书名称 */
  cateName: string
  /** 标准金额（年） */
  catePrice: number | string
  /** 计费周期：0 月 / 1 年 / 2 三年 / 3 五年 */
  payMode: number | string
  /** 是否为公司标准 */
  isCompany: number | string
  /** 公司标准（小数） */
  companyStandard: number | string
  /** 公司标准百分比（仅本地展示） */
  companyStandardPercent: string
  /** 是否增项 */
  addItems: number | string
  /** 增项标准（小数） */
  addItemsStandard: number | string
  /** 增项标准百分比（仅本地展示） */
  addItemsStandardPercent: string
  /** 参考金额 */
  amount: number | string
  /** 实际金额 */
  realAmount: number | string
  /** 计费说明 */
  payRemark: string
  /** 计费起始时间（YYYY-MM-DD） */
  dateStart: string
  /** 计费结束时间（YYYY-MM-DD，由 payMode + dateStart 推导） */
  dateEnd: string
}

/** 建造师证照费用审批表单模型（旧 ConstructorLicenceExpense.vue:297-431） */
export interface ConstructorLicenceExpenseFormModel extends FinExpenseFormBase {
  /** 持有人姓名 */
  ownerName: string
  /** 建造师机构 */
  constructorOrg: string
  /** 身份证号 */
  idCard: string
  /** 合计金额（由各行 realAmount 累加） */
  totalAmount: number | string
  /** 开户银行 */
  bank: string
  /** 银行账号 */
  bankAccount: string
  /** 备注 */
  remark: string
  /** 关联项目 ID */
  projectId: number | string
  /** 关联项目名称 */
  projectName: string
}

/** 证照计费明细表列定义（旧 ConstructorLicenceExpense.vue:278-292） */
export const CONSTRUCTOR_LICENCE_FIELDS = [
  { key: 'upCateName', label: '证书类别' },
  { key: 'cateName', label: '证书名称' },
  { key: 'catePrice', label: '标准金额（年）' },
  { key: 'payMode', label: '计费周期' },
  { key: 'isCompany', label: '是否为公司标准' },
  { key: 'companyStandardPercent', label: '公司标准' },
  { key: 'addItems', label: '是否增项' },
  { key: 'addItemsStandardPercent', label: '增项标准' },
  { key: 'amount', label: '参考金额' },
  { key: 'realAmount', label: '实际金额' },
  { key: 'payRemark', label: '计费说明' },
  { key: 'dateStart', label: '计费起始时间' },
  { key: 'dateEnd', label: '计费结束时间' }
] as const

/** 履约出场人员费用明细表列定义（旧 PerformanceOfContract.vue:372-385） */
export const PERFORMANCE_OF_CONTRACT_FIELDS = [
  { key: 'name', label: '出场人姓名' },
  { key: 'standard', label: '费用标准' },
  { key: 'airFee', label: '机票费用' },
  { key: 'trainFee', label: '火车票费用' },
  { key: 'taxiFee', label: '打车费用' },
  { key: 'hotelFee', label: '住宿费用' },
  { key: 'mealFee', label: '餐费' },
  { key: 'oilFee', label: '油费' },
  { key: 'otherFee', label: '其他费用' },
  { key: 'subtotal', label: '小计' },
  { key: 'remark', label: '备注' },
  { key: 'operation', label: '操作' }
] as const

/** 履约事由选项（旧 PerformanceOfContract.vue:366-370） */
export const PERFORMANCE_CAUSE_OPTIONS = [
  { text: '约谈法定代表人', value: 0 },
  { text: '配合项目部履约检查', value: 1 },
  { text: '项目开销户及办理分公司', value: 2 }
] as const
