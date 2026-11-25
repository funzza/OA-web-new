/**
 * 园区经营台账列配置与日期键常量（自 management/types.ts 按职责拆分，严守 D18 400 行门禁）
 * 旧表格均含 code（唯一编码）列且以 v-show='false' 隐藏，新仓不渲染该隐藏列，
 * 字段仍随载荷回传（D17 清理，已在核对表第八节登记）。
 */

import type { SensitiveFieldType } from '@/components/sensitive/OaSensitiveText.vue'
import type {
  ElectricityFeeForm,
  ParkingCardForm,
  ParkingFeeStatForm,
  RentRegisterForm,
  WaterFeeForm
} from './types'

/** 表格列配置 */
export interface LedgerColumn {
  key: string
  label: string
  minWidth?: number
  /** 只读 PII 脱敏类型（SEC-036） */
  sensitiveType?: SensitiveFieldType
}

/** 电费登记列 */
export const ELECTRICITY_FEE_COLUMNS: LedgerColumn[] = [
  { key: 'serialNumber', label: '序号', minWidth: 90 },
  { key: 'UnitName', label: '单位名称', minWidth: 130 },
  { key: 'contacts', label: '联系人', minWidth: 95 },
  { key: 'ContactsPhone', label: '户号（前缀+360）', minWidth: 130 },
  { key: 'PowerStart', label: '1月电表度数（千瓦）', minWidth: 130 },
  { key: 'PowerEnd', label: '6月电表度数（千瓦）', minWidth: 130 },
  { key: 'PowerStarttime', label: '电表第一次抄表时间', minWidth: 150 },
  { key: 'PowerEndtime', label: '电表第二次抄表时间', minWidth: 150 },
  { key: 'electricityConsumption', label: '电实用量（度）', minWidth: 115 },
  { key: 'PowerConsumptionCost', label: '电费价格', minWidth: 100 },
  { key: 'electricityNotes', label: '备注', minWidth: 130 },
  { key: 'Balance', label: '总余额', minWidth: 100 },
  { key: 'MonthBalance', label: '总结余', minWidth: 100 }
]

/** 水费登记列 */
export const WATER_FEE_COLUMNS: LedgerColumn[] = [
  { key: 'serialNumber', label: '序号', minWidth: 90 },
  { key: 'UnitName', label: '单位名称', minWidth: 130 },
  { key: 'contacts', label: '联系人', minWidth: 95 },
  { key: 'waterStart', label: '水表第一次抄表时间', minWidth: 155 },
  { key: 'waterEnd', label: '水表第二次抄表时间', minWidth: 155 },
  { key: 'waterConsumption', label: '水实用量（吨）', minWidth: 115 },
  { key: 'Balance', label: '总余额', minWidth: 100 },
  { key: 'MonthBalance', label: '总结余', minWidth: 100 },
  { key: 'PowerConsumption', label: '备注', minWidth: 140 }
]

/** 车位登记列 */
export const CARPORT_COLUMNS: LedgerColumn[] = [
  { key: 'serialNumber', label: '序号', minWidth: 90 },
  { key: 'UnitName', label: '单位名称', minWidth: 160 },
  { key: 'CarNumber', label: '车牌号', minWidth: 130 },
  { key: 'ContactsPhone', label: '电话', minWidth: 130 },
  { key: 'notes', label: '备注', minWidth: 180 }
]

/** 租金登记列 */
export const RENT_REGISTER_COLUMNS: LedgerColumn[] = [
  { key: 'serialNumber', label: '序号', minWidth: 90 },
  { key: 'year', label: '开始时间', minWidth: 130 },
  { key: 'year1', label: '结束时间', minWidth: 130 },
  { key: 'ContractRent', label: '租金', minWidth: 110 },
  { key: 'RentDeposit', label: '已收金额', minWidth: 110 },
  { key: 'NoRentDeposit', label: '未收金额', minWidth: 110 },
  { key: 'invoice', label: '发票', minWidth: 90 },
  { key: 'receipt', label: '收据', minWidth: 90 },
  { key: 'state', label: '收据/发票签收状态', minWidth: 150 }
]

/** 停车费统计列 */
export const PARKING_FEE_STAT_COLUMNS: LedgerColumn[] = [
  { key: 'serialNumber', label: '序号', minWidth: 90 },
  { key: 'UnitName', label: '单位名称', minWidth: 130 },
  { key: 'VehicleEntryTime', label: '车辆录入时间', minWidth: 150 },
  { key: 'ContactsPhone', label: '车主/联系电话', minWidth: 160, sensitiveType: 'phone' },
  { key: 'MonthlyRentalFeeForMotorVehicles', label: '机动车月租费（元）', minWidth: 150 },
  { key: 'ParkingTimeNow', label: '停放时间（暂定）', minWidth: 150 },
  { key: 'MonthlyRentalFeeForNonMotorVehicles', label: '非机动车月租费（元）', minWidth: 160 },
  { key: 'ParkingTime', label: '停放时间', minWidth: 130 },
  { key: 'TotalMonths', label: '总月数', minWidth: 95 },
  { key: 'AmountPayable', label: '应缴金额（元）', minWidth: 125 },
  { key: 'TotalPayable', label: '应缴合计（元）', minWidth: 125 },
  { key: 'PaymentDate', label: '缴费日期', minWidth: 125 },
  { key: 'PaidAmount', label: '已缴金额（元）', minWidth: 125 },
  { key: 'notes', label: '备注', minWidth: 130 }
]

/** 停车卡费用列 */
export const PARKING_CARD_COLUMNS: LedgerColumn[] = [
  { key: 'serialNumber', label: '序号', minWidth: 90 },
  { key: 'Date', label: '日期', minWidth: 130 },
  { key: 'Payer', label: '付款单位', minWidth: 150 },
  { key: 'NumberOfParkingCards', label: '停车卡数量（张）', minWidth: 140 },
  { key: 'UnitPrice', label: '单价', minWidth: 100 },
  { key: 'AmountOfMoney', label: '金额', minWidth: 110 },
  { key: 'WhetherToTransferToFinance', label: '是否移交财务', minWidth: 125 }
]

/** 合同历史记录列（旧 type=10 永不填充的死表格列定义复用为只读表） */
export const TENANT_HISTORY_COLUMNS: LedgerColumn[] = [
  { key: 'serialNumber', label: '序号', minWidth: 90 },
  { key: 'UnitName', label: '单位名称', minWidth: 130 },
  { key: 'contacts', label: '电表户名', minWidth: 120 },
  { key: 'ContactsPhone', label: '联系人电话', minWidth: 125 },
  { key: 'ContractSigningDate', label: '合同签订日期', minWidth: 140 },
  { key: 'PowerConsumption', label: '合同到期时间', minWidth: 140 },
  { key: 'TenantArea', label: '租户面积', minWidth: 105 },
  { key: 'TenantDeposit', label: '租户押金', minWidth: 105 },
  { key: 'LegalRepresentative', label: '法定代表人', minWidth: 125 },
  { key: 'BusinessScope', label: '经营范围', minWidth: 140 },
  { key: 'DateOfEstablishment', label: '成立日期', minWidth: 130 },
  { key: 'RegistrationAuthority', label: '登记机关', minWidth: 120 },
  { key: 'UnifiedSocialCreditCode', label: '统一社会信用代码', minWidth: 180 },
  { key: 'CompanyRegisteredAddress', label: '注册地址', minWidth: 160 }
]

/** 租户信息合计区标签（四个静态标签，旧无取值逻辑） */
export const TENANT_SUMMARY_LABELS: string[] = ['租金合计', '水电合计', '停车费合计', '停车劵合计']

/* ------------------------------------------------------------------ */
/* 各台账日期键（回填时截取为 yyyy-MM-dd）                               */
/* ------------------------------------------------------------------ */

export const ELECTRICITY_DATE_KEYS: (keyof ElectricityFeeForm)[] = [
  'PowerStarttime',
  'PowerEndtime'
]

export const WATER_DATE_KEYS: (keyof WaterFeeForm)[] = ['waterStart', 'waterEnd']

export const RENT_DATE_KEYS: (keyof RentRegisterForm)[] = ['year', 'year1']

export const PARKING_FEE_STAT_DATE_KEYS: (keyof ParkingFeeStatForm)[] = [
  'VehicleEntryTime',
  'ParkingTimeNow',
  'ParkingTime',
  'PaymentDate'
]

export const PARKING_CARD_DATE_KEYS: (keyof ParkingCardForm)[] = ['Date']
