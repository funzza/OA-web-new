/**
 * 租客信息管理与园区经营台账模块接口类型（任务卡 T-0031）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * - src/views/management/Index.vue:1126-1555（租户/电费/水费/车位/租金/停车费统计/停车卡表单与列定义）
 * - src/views/managementinfo/index.vue:287-321（项目查询参数与租户表单）
 * 字段名与旧页面保持严格一致（接口契约零改动，AGENTS.md §6）。
 * 6 类台账（电费/水费/车位/租金/停车费统计/停车卡）保存载荷为旧页面
 * { value, state } 包装的嵌套表单对象（ManagementLegacyFormPayload），
 * 线格式原样保留（旧表单定义 Index.vue:1149-1443 各字段均为
 * { value, state: true }；模板 v-model 绑 .value，如 :735-747；
 * 保存函数直接 POST 整个 this.form*，如 :1665-1709 等六个 on*Ok）。
 * 租户 management_update.php 为旧整行扁平回传（Index.vue:1635-1636）。
 * insert/update 判定（serialNumber 非空走 update）与保存前 code = projectId 语义不变。
 * 列表响应统一按 ManagementLegacyListResponse<T>（{ data/total/pages } 或行数组直返）声明，
 * 无任何索引签名兜底：字段名与可空性均以旧页面表单/列定义逐键核对为准。
 */

import type { OaEmptyResult } from '@/types/api'

/**
 * 遗留 PHP 写/删与导入接口最小回执信封（management_up/delete/update/import 与各台账 insert/update/delete.php）
 * 旧前端 Index.vue 与 managementinfo/index.vue 对写删回调均不读取具体业务属性，
 * 仅对齐通用 Result 最小信封键（code/msg/message/data），严禁臆造无源码依据字段。
 */
export interface ManagementLegacyAckPayload {
  code?: number | string
  msg?: string
  message?: string
  data?: OaEmptyResult
}

/** 遗留 PHP 写/删接口强类型返回联合（涵盖空响应、标量与最小回执信封） */
export type ManagementLegacyMutationResult = OaEmptyResult | ManagementLegacyAckPayload

/** 遗留 PHP 租户批量导入强类型返回联合（涵盖空响应、标量与最小回执信封） */
export type ManagementImportResult = OaEmptyResult | ManagementLegacyAckPayload

/** 遗留 PHP 服务分页响应（旧页面读取 res.data / res.total / res.pages，Index.vue:2157-2159 等） */
export interface ManagementLegacyListResult<T> {
  data?: T[] | T
  /**
   * 总行数（可空：后端 Jackson2Object 全局把 null 序列化为 ""（AGENTS.md §4 铁律④），
   * 旧 PHP 端点亦可能不返回该字段，故放宽为 ManagementNumericValue | null；
   * 缺省判定统一交 normalizeLegacyList 的 isAbsentPageValue 显式判空后回退 list.length）
   */
  total?: ManagementNumericValue | null
  /**
   * 总页数（可空：同 total，Jackson2Object 全局 null -> ""，
   * 缺省时按 pageSize 计算，严禁把 '' 折算为 0 页）
   */
  pages?: ManagementNumericValue | null
}

/**
 * 遗留 PHP 数值字段取值
 * 旧库数值列（表底数、单价、金额、月数、主键 serialNumber、项目编码 code 等）可能原样
 * 返回数字，也可能返回数字字符串；新增/编辑态为旧文本输入（b-form-input /
 * el-input）写入的字符串。表单模型与行数据统一按 字符串|数字 表达，
 * 回填时保留原值，不改写序列化类型（AGENTS.md §6 接口契约零擅改）。
 */
export type ManagementNumericValue = string | number

/**
 * 遗留 PHP 列表响应（旧代码统一读 res.data/res.total/res.pages；部分端点实测直接
 * 返回行数组（任务卡 §6.1「兼容 data 数组或数组直返」），故联合表达两种形态，
 * 归一化统一交 normalizeLegacyList 处理）
 */
export type ManagementLegacyListResponse<T> = ManagementLegacyListResult<T> | T[]

/**
 * 旧系统表单字段包装（Index.vue:1149-1443 formData/formData1~form5 逐字段定义）
 * value 为字段值（旧全为文本输入，载荷即字符串；保存前 code 赋 projectId，
 * 路由 query 可能为字符串或数字），state 旧恒为 true。
 */
export interface ManagementLegacyFormField {
  value: string | number
  state: boolean
}

/**
 * 旧系统台账保存载荷线格式：{ 字段: { value, state: true }, ..., code: { value, state: true } }
 * 旧 6 个保存函数（oncarOk/onParkingok/onRentalContractok/onwaterOk/onParkingFeesOk/onhydropowerOk，
 * Index.vue:1665-1709,1710-1755,1756-1796,1797-1834,1847-1892,1917-1959）直接 POST
 * 整个 this.form*；httpCall.post 经 axios transformRequest 仅 JSON.stringify(data)
 * （http/config.js:7-12），无任何摊平处理，故实际线格式为嵌套对象。
 * 保存前旧代码执行 this.form*.code.value = projectId（如 :1681,1695,1725,1769,1810,1862,1876,1932,1946）。
 */
export type ManagementLegacyFormPayload = Record<string, ManagementLegacyFormField>

/* ------------------------------------------------------------------ */
/* 一、租客项目（/managementinfo/index，management_select/up/delete）    */
/* ------------------------------------------------------------------ */

/** 租客项目行（任务卡 §6.1 定义；旧代码无此契约） */
export interface ManagementProjectItem {
  projectId?: string | number
  projectNo?: string
  projectName?: string
  /**
   * 项目状态：0→在建中，1→已完结
   * 可空：旧 PHP 管理服务该列允许 NULL，且后端 Jackson2Object 全局把 null 序列化为 ""
   * （AGENTS.md §4 铁律④）。消费点必须显式 `val !== '' && val != null` 判空——
   * fillProjectDialogForm 已按此口径回落默认态 '0'，展示侧 formatProjectTypeText 收 unknown
   */
  types?: string | number | null
  remarks?: string
}

/** 租客项目查询参数（任务卡 §6.1：请求体含 projectName、pageNo、pageSize） */
export interface ManagementProjectQuery {
  projectName: string
  pageNo: number
  pageSize: number
}

/** 租客项目新增/修改载荷（任务卡 §6.1） */
export interface ManagementProjectPayload {
  projectId?: string | number
  projectNo: string
  projectName: string
  types: string | number
  remarks: string
}

/* ------------------------------------------------------------------ */
/* 二、租户信息（management_select1/update/import，旧 Index.vue:1126-1147）*/
/* ------------------------------------------------------------------ */

/**
 * 退租信息字段（任务卡 §6.2.7 定义，旧代码无此字段，随租户整行回传）
 */
export interface ManagementSurrenderFields {
  SurrenderDate?: string
  SurrenderReason?: string
  DepositRefundable?: string | number
  UtilitySettlementDeduction?: string | number
  BreachDeduction?: string | number
  ActualRefundAmount?: string | number
  RefundAccount?: string
  SurrenderStatus?: string
}

/**
 * 租户信息行（旧 Index.vue:1126-1147 formData0 + management_select1.php 响应整行）
 * 含合同历史记录列字段（旧 type=10 fields，Index.vue:1495-1512：同一响应行复用为
 * 只读历史表，字段名与旧列定义逐键一致）
 */
export interface ManagementTenantInfo extends ManagementSurrenderFields {
  serialNumber?: string | number
  /**
   * 唯一编码（项目编码）：旧 Index.vue:1510 合同历史记录列定义 {key: 'code', label: '唯一编码'}
   * 与各台账行同源携带；旧 managementinfo 保存前 code = projectId（Index.vue:1681 等 10 处），
   * 故租户行同样可能带回该键（AGENTS.md §6 接口契约零擅改）
   */
  code?: string | number
  UnitName?: string
  contacts?: string
  Contacts?: string
  ContactsPhone?: string
  ContractSigningDate?: string
  PowerConsumption?: string
  TenantArea?: string | number
  TenantDeposit?: string | number
  LegalRepresentative?: string
  BusinessScope?: string
  DateOfEstablishment?: string
  RegistrationAuthority?: string
  UnifiedSocialCreditCode?: string
  CompanyRegisteredAddress?: string
  RentDeposit?: string | number
  ContractSigningTime?: string
  ContractExpirationDate?: string
  CurrentLeasedArea?: string | number
  ChangesInRentalArea?: string
  ContractUnitPrice?: string | number
  ContractRent?: string | number
  CurrentRentPayable?: string | number
  IfWaterAndElectricityFees?: string
  RentPaymentMethod?: string
  RentIncreaseAgreement?: string
  ChangesInRent?: string
  invoice?: string
  receipt?: string
  RentingTermination?: string
  VehicleFeeAgreement?: string
  Notes?: string
}

/* ------------------------------------------------------------------ */
/* 三、电费登记（type=1，旧 Index.vue:1177-1235 formData1）              */
/* ------------------------------------------------------------------ */

export interface ManagementElectricityFeeItem {
  serialNumber?: string | number
  UnitName?: string
  contacts?: string
  ContactsPhone?: string
  PowerStart?: string | number
  PowerEnd?: string | number
  PowerStarttime?: string
  PowerEndtime?: string
  electricityConsumption?: string | number
  PowerConsumptionCost?: string | number
  electricityNotes?: string
  Balance?: string | number
  MonthBalance?: string | number
  code?: string | number
}

/* ------------------------------------------------------------------ */
/* 四、水费登记（type=7，旧 Index.vue:1238-1279 formData5）              */
/* ------------------------------------------------------------------ */

export interface ManagementWaterFeeItem {
  serialNumber?: string | number
  UnitName?: string
  contacts?: string
  waterStart?: string
  waterEnd?: string
  waterConsumption?: string | number
  Balance?: string | number
  MonthBalance?: string | number
  /** 备注列旧键名为 PowerConsumption（旧 :1482 列定义） */
  PowerConsumption?: string
  code?: string | number
}

/* ------------------------------------------------------------------ */
/* 五、车位登记（type=2，旧 Index.vue:1149-1174 formData）               */
/* ------------------------------------------------------------------ */

export interface ManagementCarportItem {
  serialNumber?: string | number
  UnitName?: string
  CarNumber?: string
  ContactsPhone?: string
  notes?: string
  code?: string | number
}

/* ------------------------------------------------------------------ */
/* 六、租金登记（type=3，旧 Index.vue:1381-1422 formData4）              */
/* ------------------------------------------------------------------ */

export interface ManagementRentRegisterItem {
  serialNumber?: string | number
  year?: string
  year1?: string
  ContractRent?: string | number
  RentDeposit?: string | number
  NoRentDeposit?: string | number
  invoice?: string
  receipt?: string
  state?: string
  code?: string | number
}

/* ------------------------------------------------------------------ */
/* 七、停车费统计（type=4，旧 Index.vue:1281-1342 formData2）            */
/* ------------------------------------------------------------------ */

export interface ManagementParkingFeeStatItem {
  serialNumber?: string | number
  UnitName?: string
  VehicleEntryTime?: string
  ContactsPhone?: string
  MonthlyRentalFeeForMotorVehicles?: string | number
  ParkingTimeNow?: string
  MonthlyRentalFeeForNonMotorVehicles?: string | number
  ParkingTime?: string
  TotalMonths?: string | number
  AmountPayable?: string | number
  TotalPayable?: string | number
  PaymentDate?: string
  PaidAmount?: string | number
  notes?: string
  code?: string | number
}

/* ------------------------------------------------------------------ */
/* 八、停车卡费用（type=5，旧 Index.vue:1344-1377 formData3）            */
/* ------------------------------------------------------------------ */

export interface ManagementParkingCardItem {
  serialNumber?: string | number
  Date?: string
  Payer?: string
  NumberOfParkingCards?: string | number
  UnitPrice?: string | number
  AmountOfMoney?: string | number
  WhetherToTransferToFinance?: string
  code?: string | number
}
