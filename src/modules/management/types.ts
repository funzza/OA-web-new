/**
 * 租客信息管理与园区经营台账模块类型与常量（任务卡 T-0031）
 * 线级契约类型统一定义于 src/api/management/types.ts，此处仅做 re-export 与
 * 表单模型/查询参数/选项/台账导航配置收敛（与 src/modules/administrator/types.ts 同构）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95
 * T-0069 伪类型清零：全部表单模型按旧 Index.vue:1149-1443 各 formData* 逐字段精确声明，
 * 数值字段（表底数/单价/金额/月数/主键/项目编码）取 ManagementNumericValue，
 * 无任何索引签名兜底。
 */

import type { ManagementNumericValue } from '@/api/management'

/** 契约层数值字段类型再导出（表单模型与行数据共用同一取值口径） */
export type { ManagementNumericValue }

export type {
  ManagementCarportItem,
  ManagementElectricityFeeItem,
  ManagementLegacyListResponse,
  ManagementLegacyListResult,
  ManagementParkingCardItem,
  ManagementParkingFeeStatItem,
  ManagementProjectItem,
  ManagementProjectPayload,
  ManagementProjectQuery,
  ManagementRentRegisterItem,
  ManagementSurrenderFields,
  ManagementTenantInfo,
  ManagementWaterFeeItem
} from '@/api/management'

/* ------------------------------------------------------------------ */
/* 一、信息类型页签导航（旧 Index.vue:5-16，八个页签顺序原样保留）        */
/* ------------------------------------------------------------------ */

/** 台账类型取值（旧 handleType 实参） */
export const MANAGEMENT_TYPE = {
  TENANT: 0,
  ELECTRICITY: 1,
  WATER: 7,
  CARPORT: 2,
  RENT: 3,
  PARKING_FEE_STAT: 4,
  PARKING_CARD: 5,
  SURRENDER_VIEW: 6,
  SURRENDER_EDIT: 10
} as const

/** 页签导航项（顺序对齐旧 Index.vue:6-13） */
export interface ManagementTypeTab {
  type: number
  label: string
}

export const MANAGEMENT_TYPE_TABS: ManagementTypeTab[] = [
  { type: MANAGEMENT_TYPE.TENANT, label: '租户信息登记' },
  { type: MANAGEMENT_TYPE.ELECTRICITY, label: '电费登记' },
  { type: MANAGEMENT_TYPE.WATER, label: '水费登记' },
  { type: MANAGEMENT_TYPE.CARPORT, label: '车位登记' },
  { type: MANAGEMENT_TYPE.RENT, label: '租金登记' },
  { type: MANAGEMENT_TYPE.PARKING_FEE_STAT, label: '停车费统计' },
  { type: MANAGEMENT_TYPE.PARKING_CARD, label: '停车卡费用' },
  { type: MANAGEMENT_TYPE.SURRENDER_VIEW, label: '退租信息登记' }
]

/* ------------------------------------------------------------------ */
/* 二、租客项目列表页（/managementinfo/index，任务卡 §6.1）              */
/* ------------------------------------------------------------------ */

/** 项目状态选项（0→在建中，1→已完结；LI-110③ 状态列映射） */
export const PROJECT_TYPE_OPTIONS = [
  { value: '0', label: '在建中' },
  { value: '1', label: '已完结' }
] as const

/** 项目查询初始参数（任务卡 §6.1：projectName + pageNo + pageSize） */
export const DEFAULT_PROJECT_PAGE_QUERY = {
  projectName: '',
  pageNo: 1,
  pageSize: 10
}

/** 项目弹窗表单模型 */
export interface ProjectDialogForm {
  projectId: string | number
  projectNo: string
  projectName: string
  types: string
  remarks: string
}

/** 项目弹窗初始值（新增态 projectId 为空，任务卡 §6.1） */
export function createProjectDialogForm(): ProjectDialogForm {
  return { projectId: '', projectNo: '', projectName: '', types: '0', remarks: '' }
}

/* ------------------------------------------------------------------ */
/* 三、租户信息表单（旧 Index.vue:1126-1147 formData0）                  */
/* ------------------------------------------------------------------ */

/** 租户信息表单模型（字段名与旧 param 绑定键一致，Index.vue:1126-1147 formData0） */
export interface TenantInfoForm {
  UnitName: string
  Contacts: string
  ContactsPhone: string
  RentDeposit: ManagementNumericValue
  ContractSigningTime: string
  ContractExpirationDate: string
  CurrentLeasedArea: ManagementNumericValue
  ChangesInRentalArea: string
  ContractUnitPrice: ManagementNumericValue
  ContractRent: ManagementNumericValue
  CurrentRentPayable: ManagementNumericValue
  IfWaterAndElectricityFees: string
  RentPaymentMethod: string
  RentIncreaseAgreement: string
  ChangesInRent: string
  invoice: string
  receipt: string
  RentingTermination: string
  VehicleFeeAgreement: string
  Notes: string
}

/** 租户表单初始值（旧 formData0 全空串；UnitName 由查询回填且旧为只读） */
export function createTenantInfoForm(): TenantInfoForm {
  return {
    UnitName: '',
    Contacts: '',
    ContactsPhone: '',
    RentDeposit: '',
    ContractSigningTime: '',
    ContractExpirationDate: '',
    CurrentLeasedArea: '',
    ChangesInRentalArea: '',
    ContractUnitPrice: '',
    ContractRent: '',
    CurrentRentPayable: '',
    IfWaterAndElectricityFees: '',
    RentPaymentMethod: '',
    RentIncreaseAgreement: '',
    ChangesInRent: '',
    invoice: '',
    receipt: '',
    RentingTermination: '',
    VehicleFeeAgreement: '',
    Notes: ''
  }
}

/** 退租信息表单模型（任务卡 §6.2.7 定义字段） */
export interface SurrenderInfoForm {
  SurrenderDate: string
  SurrenderReason: string
  DepositRefundable: ManagementNumericValue
  UtilitySettlementDeduction: ManagementNumericValue
  BreachDeduction: ManagementNumericValue
  ActualRefundAmount: ManagementNumericValue
  RefundAccount: string
  SurrenderStatus: string
}

/** 退租表单初始值 */
export function createSurrenderInfoForm(): SurrenderInfoForm {
  return {
    SurrenderDate: '',
    SurrenderReason: '',
    DepositRefundable: '',
    UtilitySettlementDeduction: '',
    BreachDeduction: '',
    ActualRefundAmount: '',
    RefundAccount: '',
    SurrenderStatus: ''
  }
}

/* ------------------------------------------------------------------ */
/* 四、电费登记表单（旧 Index.vue:1177-1235 formData1）                  */
/* ------------------------------------------------------------------ */

/** 电费登记表单（旧 Index.vue:1177-1235 formData1） */
export interface ElectricityFeeForm {
  serialNumber: ManagementNumericValue
  UnitName: string
  contacts: string
  ContactsPhone: string
  PowerStart: ManagementNumericValue
  PowerEnd: ManagementNumericValue
  PowerStarttime: string
  PowerEndtime: string
  electricityConsumption: ManagementNumericValue
  PowerConsumptionCost: ManagementNumericValue
  electricityNotes: string
  Balance: ManagementNumericValue
  MonthBalance: ManagementNumericValue
  code: ManagementNumericValue
}

export function createElectricityFeeForm(): ElectricityFeeForm {
  return {
    serialNumber: '',
    UnitName: '',
    contacts: '',
    ContactsPhone: '',
    PowerStart: '',
    PowerEnd: '',
    PowerStarttime: '',
    PowerEndtime: '',
    electricityConsumption: '',
    PowerConsumptionCost: '',
    electricityNotes: '',
    Balance: '',
    MonthBalance: '',
    code: ''
  }
}

/* ------------------------------------------------------------------ */
/* 五、水费登记表单（旧 Index.vue:1238-1279 formData5）                  */
/* ------------------------------------------------------------------ */

/** 水费登记表单（旧 Index.vue:1238-1279 formData5） */
export interface WaterFeeForm {
  serialNumber: ManagementNumericValue
  UnitName: string
  contacts: string
  waterStart: string
  waterEnd: string
  waterConsumption: ManagementNumericValue
  Balance: ManagementNumericValue
  MonthBalance: ManagementNumericValue
  PowerConsumption: string
  code: ManagementNumericValue
}

export function createWaterFeeForm(): WaterFeeForm {
  return {
    serialNumber: '',
    UnitName: '',
    contacts: '',
    waterStart: '',
    waterEnd: '',
    waterConsumption: '',
    Balance: '',
    MonthBalance: '',
    PowerConsumption: '',
    code: ''
  }
}

/* ------------------------------------------------------------------ */
/* 六、车位登记表单（旧 Index.vue:1149-1174 formData）                   */
/* ------------------------------------------------------------------ */

/** 车位登记表单（旧 Index.vue:1149-1174 formData） */
export interface CarportForm {
  serialNumber: ManagementNumericValue
  UnitName: string
  CarNumber: string
  ContactsPhone: string
  notes: string
  code: ManagementNumericValue
}

export function createCarportForm(): CarportForm {
  return {
    serialNumber: '',
    UnitName: '',
    CarNumber: '',
    ContactsPhone: '',
    notes: '',
    code: ''
  }
}

/* ------------------------------------------------------------------ */
/* 七、租金登记表单（旧 Index.vue:1381-1422 formData4）                  */
/* ------------------------------------------------------------------ */

/** 租金登记表单（旧 Index.vue:1381-1422 formData4） */
export interface RentRegisterForm {
  serialNumber: ManagementNumericValue
  year: string
  year1: string
  ContractRent: ManagementNumericValue
  RentDeposit: ManagementNumericValue
  NoRentDeposit: ManagementNumericValue
  invoice: string
  receipt: string
  state: string
  code: ManagementNumericValue
}

export function createRentRegisterForm(): RentRegisterForm {
  return {
    serialNumber: '',
    year: '',
    year1: '',
    ContractRent: '',
    RentDeposit: '',
    NoRentDeposit: '',
    invoice: '',
    receipt: '',
    state: '',
    code: ''
  }
}

/* ------------------------------------------------------------------ */
/* 八、停车费统计表单（旧 Index.vue:1281-1342 formData2）                */
/* ------------------------------------------------------------------ */

/** 停车费统计表单（旧 Index.vue:1281-1342 formData2） */
export interface ParkingFeeStatForm {
  serialNumber: ManagementNumericValue
  UnitName: string
  VehicleEntryTime: string
  ContactsPhone: string
  MonthlyRentalFeeForMotorVehicles: ManagementNumericValue
  ParkingTimeNow: string
  MonthlyRentalFeeForNonMotorVehicles: ManagementNumericValue
  ParkingTime: string
  TotalMonths: ManagementNumericValue
  AmountPayable: ManagementNumericValue
  TotalPayable: ManagementNumericValue
  PaymentDate: string
  PaidAmount: ManagementNumericValue
  notes: string
  code: ManagementNumericValue
}

export function createParkingFeeStatForm(): ParkingFeeStatForm {
  return {
    serialNumber: '',
    UnitName: '',
    VehicleEntryTime: '',
    ContactsPhone: '',
    MonthlyRentalFeeForMotorVehicles: '',
    ParkingTimeNow: '',
    MonthlyRentalFeeForNonMotorVehicles: '',
    ParkingTime: '',
    TotalMonths: '',
    AmountPayable: '',
    TotalPayable: '',
    PaymentDate: '',
    PaidAmount: '',
    notes: '',
    code: ''
  }
}

/* ------------------------------------------------------------------ */
/* 九、停车卡费用表单（旧 Index.vue:1344-1377 formData3）                */
/* ------------------------------------------------------------------ */

/** 停车卡费用表单（旧 Index.vue:1344-1377 formData3） */
export interface ParkingCardForm {
  serialNumber: ManagementNumericValue
  Date: string
  Payer: string
  NumberOfParkingCards: ManagementNumericValue
  UnitPrice: ManagementNumericValue
  AmountOfMoney: ManagementNumericValue
  WhetherToTransferToFinance: string
  code: ManagementNumericValue
}

export function createParkingCardForm(): ParkingCardForm {
  return {
    serialNumber: '',
    Date: '',
    Payer: '',
    NumberOfParkingCards: '',
    UnitPrice: '',
    AmountOfMoney: '',
    WhetherToTransferToFinance: '',
    code: ''
  }
}

/* ------------------------------------------------------------------ */
/* 十、台账列配置与日期键（拆分至 ./columns，保持桶导出兼容）              */
/* ------------------------------------------------------------------ */

export {
  CARPORT_COLUMNS,
  ELECTRICITY_DATE_KEYS,
  ELECTRICITY_FEE_COLUMNS,
  PARKING_CARD_COLUMNS,
  PARKING_CARD_DATE_KEYS,
  PARKING_FEE_STAT_COLUMNS,
  PARKING_FEE_STAT_DATE_KEYS,
  RENT_DATE_KEYS,
  RENT_REGISTER_COLUMNS,
  TENANT_HISTORY_COLUMNS,
  TENANT_SUMMARY_LABELS,
  WATER_DATE_KEYS,
  WATER_FEE_COLUMNS,
  type LedgerColumn
} from './columns'
