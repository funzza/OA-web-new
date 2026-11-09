/**
 * 证照办理与证照管理模块视图/表单模型（任务卡 T-0028）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 各页面 data/paramData；
 * 默认值工厂统一放在 composables/licencePure.ts，本文件只声明契约与选项常量。
 */

/* ------------------------------------------------------------------ */
/* 证照查询/维护（/licencemanage/search、/licencemanage/maintain）      */
/* ------------------------------------------------------------------ */

/** 证照分页查询参数（旧 Search.vue:410-418 paramData；Maintain.vue:577-584 无 professionalName） */
export interface LicencePageQueryModel {
  ownerName: string
  idCard: string
  keyword: string
  cateId: number | string
  pageNo: number
  pageSize: number
  professionalName: string
  /** 旧 Search.vue:664 树点击时动态挂载的类别名（paramData 无此键，原样保留） */
  cateName?: string
}

/** 持有人视图查询参数（旧 Search.vue:531-534 personLicenceParams） */
export interface LicenceHolderQueryModel {
  idCard: string
  ownerName: string
}

/** 持有人摘要信息（旧 Maintain.vue:1209-1215 processHolderData 组装） */
export interface LicenceHolderSummaryModel {
  idCard: string
  ownerName: string
  sex: string
  companyName: string
  licenceNum: number
}

/** 持有人视图编辑弹窗表单（旧 Maintain.vue:585-593 curEditLicence） */
export interface LicenceEditLicenceModel {
  licenceId?: number | string
  licenceNo: string
  cateId: number | string
  cateName: string
  professionalName: string
  issuing: string
  yearlyInspection: string
  remark: string
}

/* ------------------------------------------------------------------ */
/* 证照录入（/licencemanage/edit 弹窗，旧 LicenceManEdit.vue:342-446）   */
/* ------------------------------------------------------------------ */

/** 证照录入/编辑表单（字段与旧 form 逐项对齐） */
export interface LicenceInputFormModel {
  licenceId: number | string
  ownerName: string
  sex: number | string
  gender: string
  idCard: string
  cateName: string
  cateId: number | string
  ssId: string
  professionalName: string
  grade: string
  licenceNo: string
  issuing: string
  yearlyInspection: string
  dayFee: number | string
  remark: string
  cateByCompany: number | string
}

/* ------------------------------------------------------------------ */
/* 类别设置（/licencemanage/typesetting）                               */
/* ------------------------------------------------------------------ */

/** 类别设置弹窗表单（旧 TypeSetting.vue 编辑态直接改 selectedMenu 字段） */
export interface LicenceCateEditModel {
  cateId: number | string
  cateName: string
  price: number | string
  licenceType: number | string
  isLeaf?: number | string
  isFree?: number | string
}

/* ------------------------------------------------------------------ */
/* 归还提醒（/licencemanage/backwarnset，旧 BackWarnSet.vue:107-133）    */
/* ------------------------------------------------------------------ */

/** 归还提醒表单（seqId 来自后端配置，三个天数为必填非负整数） */
export interface LicenceWarnFormModel {
  seqId: number | string
  inDays: number | string
  outDays: number | string
  days: number | string
}

/* ------------------------------------------------------------------ */
/* 证件费用登记（/licencemanage/expense，旧 Expense.vue:77-82）          */
/* ------------------------------------------------------------------ */

/** 费用登记查询参数（entId 旧版硬编码 '1'，原样保留） */
export interface LicenceExpenseQueryModel {
  pageNo: number
  pageSize: number
  entId: number | string
  cateName: string
}

/* ------------------------------------------------------------------ */
/* 证件费用台账（/licencemanage/account，旧 Account.vue:260-270）        */
/* ------------------------------------------------------------------ */

/** 费用台账查询参数（旧 Account.vue:260-270 paramData + 五个下拉筛选） */
export interface LicenceAccountQueryModel {
  pageNo: number
  pageSize: number
  ownerName: string
  cateName: string
  payMode: number | string
  isStaff: number | string
  isFree: number | string
  isCompany: number | string
  addItems: number | string
}

/** 费用台账编辑弹窗表单（旧 Account.vue:340-356 currentXxx 系列） */
export interface LicenceAccountEditModel {
  isStaff: number | string
  isFree: number | string
  payMode: number | string
  isCompany: number | string
  companyStandard: string
  addItems: number | string
  addItemsStandard: string
  realAmount: number | string
  payRemark: string
}

/* ------------------------------------------------------------------ */
/* 证件费用账单（/licencemanage/bill，旧 Bill.vue:84-91）                */
/* ------------------------------------------------------------------ */

/** 费用账单查询参数（旧 Bill.vue:84-91 paramData） */
export interface LicenceBillQueryModel {
  pageNo: number
  pageSize: number
  orgName: string
  ownerName: string
  idCard: string
  payMode: number | string
}

/* ------------------------------------------------------------------ */
/* 静态壳页表格列（旧 licence/*.vue 与 licenceManage/ExpireSearch.vue）  */
/* ------------------------------------------------------------------ */

/** 表格列定义（label 与旧 fields 逐字对齐） */
export interface LicenceStaticFieldModel {
  key: string
  label: string
}

/** 证件办理录入静态壳列（旧 licence/Edit.vue:97-106） */
export const LICENCE_STATIC_EDIT_FIELDS: LicenceStaticFieldModel[] = [
  { key: 'keyId', label: '勾选' },
  { key: 'username', label: '公司名称' },
  { key: 'registered', label: '姓名' },
  { key: 'Member', label: '身份证号' },
  { key: 'role', label: '证照类型' },
  { key: 'key4', label: '专业' },
  { key: 'sort', label: '备注' },
  { key: 'keyCode', label: '办理状态' }
]

/** 证件办理维护/查询静态壳列（旧 licence/Maintain.vue:103-112、Search.vue:101-110） */
export const LICENCE_STATIC_MAINTAIN_FIELDS: LicenceStaticFieldModel[] = [
  { key: 'keyId', label: '勾选' },
  { key: 'keyName', label: '公司名称' },
  { key: 'key1', label: '姓名' },
  { key: 'key2', label: '身份证号' },
  { key: 'key3', label: '证照类型' },
  { key: 'key4', label: '专业' },
  { key: 'sort', label: '备注' },
  { key: 'keyCode', label: '办理状态' }
]

/** 到期查询静态壳列（旧 licenceManage/ExpireSearch.vue:114-126） */
export const LICENCE_EXPIRE_SEARCH_FIELDS: LicenceStaticFieldModel[] = [
  { key: 'name', label: '姓名' },
  { key: 'sex', label: '性别' },
  { key: 'idcard', label: '身份证号' },
  { key: 'cardType', label: '证照类型' },
  { key: 'majorName', label: '专业名词' },
  { key: 'level', label: '职称等级' },
  { key: 'No', label: '证书编号' },
  { key: 'send', label: '发证时间' },
  { key: 'time', label: '年检时间' },
  { key: 'day', label: '提前预警天数' },
  { key: 'note', label: '备注' }
]

/** 办理状态下拉（旧 licence/Maintain.vue:19、ExpireSearch.vue:9 均为占位选项，原样保留） */
export const LICENCE_HANDLE_STATE_OPTIONS = ['Option 1', 'Option 2', 'Option 3']

/* ------------------------------------------------------------------ */
/* 证照录入表格列（旧 licenceManage/Edit.vue:111-135）                  */
/* ------------------------------------------------------------------ */

/** 个人证照录入列（旧 Edit.vue:111-126 fields） */
export const LICENCE_INPUT_PERSONAL_FIELDS: LicenceStaticFieldModel[] = [
  { key: 'checked', label: '勾选' },
  { key: 'ownerName', label: '姓名' },
  { key: 'gender', label: '性别' },
  { key: 'idCard', label: '身份证号' },
  { key: 'ssId', label: '社保编号' },
  { key: 'cateName', label: '证照类型' },
  { key: 'dayFee', label: '日费用(元)' },
  { key: 'professionalName', label: '专业名词' },
  { key: 'grade', label: '职称等级' },
  { key: 'licenceNo', label: '证书编号' },
  { key: 'issuing', label: '发证时间' },
  { key: 'yearlyInspection', label: '年检日期' },
  { key: 'remark', label: '备注' }
]

/** 公司证照录入列（旧 Edit.vue:127-135 fieldsCompany） */
export const LICENCE_INPUT_COMPANY_FIELDS: LicenceStaticFieldModel[] = [
  { key: 'checked', label: '勾选' },
  { key: 'professionalName', label: '证照名称' },
  { key: 'cateName', label: '证照类型' },
  { key: 'dayFee', label: '日费用(元)' },
  { key: 'licenceNo', label: '证书编号' },
  { key: 'issuing', label: '发证时间' },
  { key: 'remark', label: '备注' }
]

/* ------------------------------------------------------------------ */
/* 证照查询/维护表格列（旧 Search.vue:462-508、Maintain.vue:640-669）    */
/* ------------------------------------------------------------------ */

/** 证照维护表格列（isDetail 控制「显示详细信息」开关，旧 Maintain.vue:640-658 allFields） */
export const LICENCE_MAINTAIN_ALL_FIELDS: (LicenceStaticFieldModel & { isDetail: boolean })[] = [
  { key: 'licenceId', label: '勾选', isDetail: false },
  { key: 'ownerName', label: '姓名', isDetail: false },
  { key: 'cateByCompanyName', label: '归属公司', isDetail: false },
  { key: 'gender', label: '性别', isDetail: true },
  { key: 'idCard', label: '身份证号', isDetail: true },
  { key: 'ssId', label: '社保编号', isDetail: true },
  { key: 'cateName', label: '证照类型', isDetail: false },
  { key: 'isLend', label: '是否借出', isDetail: true },
  { key: 'dayFee', label: '日费用(元)', isDetail: true },
  { key: 'professionalName', label: '专业名词', isDetail: false },
  { key: 'grade', label: '职称等级', isDetail: true },
  { key: 'licenceNo', label: '证书编号', isDetail: true },
  { key: 'issuing', label: '发证时间', isDetail: true },
  { key: 'yearlyInspection', label: '年检时间', isDetail: true },
  { key: 'warningDays', label: '提前预警天数', isDetail: true },
  { key: 'remark', label: '备注', isDetail: true },
  { key: 'oprate', label: '操作', isDetail: false }
]

/** 公司证照维护列（旧 Maintain.vue:659-669 fieldsCompany） */
export const LICENCE_MAINTAIN_COMPANY_FIELDS: LicenceStaticFieldModel[] = [
  { key: 'licenceId', label: '勾选' },
  { key: 'professionalName', label: '证照名称' },
  { key: 'cateName', label: '证照类型' },
  { key: 'isLend', label: '是否借出' },
  { key: 'dayFee', label: '日费用(元)' },
  { key: 'licenceNo', label: '证书编号' },
  { key: 'issuing', label: '发证时间' },
  { key: 'remark', label: '备注' },
  { key: 'oprate', label: '操作' }
]

/**
 * 证照查询个人全量列（旧 Search.vue:480-498 allFields）
 * 注：旧 Search.vue:462-479 的 fields（个人证照简表）在旧模板中从未被引用（死数据），
 * 按 D17 死代码剔除原则不迁移。
 */
export const LICENCE_SEARCH_ALL_FIELDS: (LicenceStaticFieldModel & { isDetail: boolean })[] = [
  { key: 'ownerName', label: '姓名', isDetail: false },
  { key: 'cateByCompanyName', label: '归属公司', isDetail: false },
  { key: 'gender', label: '性别', isDetail: true },
  { key: 'idCard', label: '身份证号', isDetail: true },
  { key: 'ssId', label: '社保编号', isDetail: true },
  { key: 'cateName', label: '证照类型', isDetail: false },
  { key: 'isLend', label: '是否借出', isDetail: true },
  { key: 'dayFee', label: '日费用(元)', isDetail: true },
  { key: 'professionalName', label: '专业名词', isDetail: false },
  { key: 'grade', label: '职称等级', isDetail: true },
  { key: 'licenceNo', label: '证书编号', isDetail: true },
  { key: 'issuing', label: '发证时间', isDetail: true },
  { key: 'yearlyInspection', label: '年检时间', isDetail: true },
  { key: 'warningDays', label: '提前预警天数', isDetail: true },
  { key: 'remark', label: '备注', isDetail: true },
  { key: 'attach', label: '附件', isDetail: false }
]

/** 证照查询公司列（旧 Search.vue:499-508 fieldsCompany） */
export const LICENCE_SEARCH_COMPANY_FIELDS: LicenceStaticFieldModel[] = [
  { key: 'professionalName', label: '证照名称' },
  { key: 'cateName', label: '证照类型' },
  { key: 'isLend', label: '是否借出' },
  { key: 'licenceNo', label: '证书编号' },
  { key: 'remark', label: '备注' },
  { key: 'attach', label: '附件' }
]

/* ------------------------------------------------------------------ */
/* 选项常量（旧页面硬编码选项，原样保留）                                */
/* ------------------------------------------------------------------ */

/** 性别（旧 LicenceManEdit.vue:331） */
export const SEX_OPTIONS = [
  { value: '1', text: '男' },
  { value: '0', text: '女' }
]

/** 是否计费（旧 TypeSetting.vue:53-56） */
export const IS_FREE_OPTIONS = [
  { text: '需计费', value: 0 },
  { text: '不计费', value: 1 }
]

/** 人员类别筛选（旧 Account.vue:12-17） */
export const IS_STAFF_FILTER_OPTIONS = [
  { text: '是否为本公司人员', value: '' },
  { text: '公司员工', value: 0 },
  { text: '外聘人员', value: 1 }
]

/** 计费周期筛选（旧 Account.vue:25-32，值为字符串） */
export const PAY_MODE_FILTER_OPTIONS = [
  { text: '计费周期', value: '' },
  { text: '按月计费', value: '0' },
  { text: '按年计费', value: '1' },
  { text: '按三年计费', value: '2' },
  { text: '按五年计费', value: '3' }
]

/** 是否为公司标准筛选（旧 Account.vue:34-38） */
export const IS_COMPANY_FILTER_OPTIONS = [
  { text: '是否为公司标准', value: '' },
  { text: '是', value: 0 },
  { text: '否', value: 1 }
]

/** 是否增项筛选（旧 Account.vue:40-44） */
export const ADD_ITEMS_FILTER_OPTIONS = [
  { text: '是否增项', value: '' },
  { text: '是', value: '0' },
  { text: '否', value: '1' }
]

/** 人员类别（旧 Account.vue:145-149） */
export const IS_STAFF_OPTIONS = [
  { text: '公司员工', value: 0 },
  { text: '外聘人员', value: 1 }
]

/** 是否计费（旧 Account.vue:158-162） */
export const ACCOUNT_IS_FREE_OPTIONS = [
  { text: '正常计费', value: 0 },
  { text: '不计费', value: 1 }
]

/** 计费周期（旧 Account.vue:171-176） */
export const PAY_MODE_OPTIONS = [
  { text: '按月计费', value: 0 },
  { text: '按年计费', value: 1 },
  { text: '按三年计费', value: 2 },
  { text: '按五年计费', value: 3 }
]

/** 是否为公司标准/是否增项（旧 Account.vue:186-191,211-216） */
export const YES_NO_OPTIONS = [
  { text: '是', value: 0 },
  { text: '否', value: 1 }
]

/** 费用账单页签（旧 Bill.vue:10-13） */
export const BILL_TYPE_OPTIONS = [
  { value: 0, label: '月付账单' },
  { value: 1, label: '年付账单' },
  { value: 2, label: '三年付账单' },
  { value: 3, label: '五年付账单' }
]
