/**
 * 考勤与假期管理模块类型定义（任务卡 T-0023；T-0065 伪类型加固）
 * 线级契约类型统一定义于 src/api/crm/attendanceTypes.ts（按后端 DTO 精确枚举，无索引签名），
 * 此处仅做视图模型别名与表单/页面模型收敛
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95
 */

import type { DictValueItem } from '@/api/sys/dict'

export type {
  VacationCollectItem,
  VacationCollectPageParams,
  VacationBalanceTabKey,
  HolidayRecordItem,
  HolidayRecordPageParams,
  SaveHolidayRecordPayload,
  ManuallyUsedVacationItem,
  ManuallyUsedVacationPageParams,
  SaveManuallyUsedVacationPayload,
  AttenRecordItem,
  AttenRecordPageParams,
  AttendanceSummaryItem,
  AttendanceDetailItem,
  CheckinDayDataVo,
  MonthAttendanceParams,
  HolidayCountInfo,
  VacationFlowRecordItem,
  ResumptionFromLeaveItem,
  MyVacationRecordParams,
  LeaveRecordPageParams
} from '@/api/crm/attendance'

/** 假期查询页 5 个 Tab 的元信息（旧 Vacation.vue:30-34 按钮组） */
export interface VacationBalanceTabMeta {
  key: import('@/api/crm/attendance').VacationBalanceTabKey
  /** Tab 标题（旧 Vacation.vue:30-34） */
  label: string
  /** 是否显示启用/停用年假操作列（旧仅 flag===1 工龄年假表有操作列，:43-46） */
  showAnnualOperation: boolean
}

/**
 * 考勤日历行数据（旧 attendanceManage/index.vue:309-325 assemblyDetailData）
 * 固定左列三字段 + 动态日列：动态日列键由后端 CheckinDayDataVo.date（当月每日
 * yyyy-MM-dd 完整日期串）决定、无法静态枚举，故以字符串索引签名表达「日期串 → 当日
 * 考勤描述」映射；el-table 动态列 prop 直接寻址该键，读取侧统一经 cellText 守卫空值。
 * 该类型为纯前端视图模型（后端不下发扁平行，行数据由 assemblyCalendarRows 组装），
 * 与考勤日历表格组件 AttendanceCalendarTable.vue 共用同一具名类型
 */
export interface AttendanceCalendarRow {
  staffName?: string
  orgName?: string
  stationName?: string
  /** 动态日列单元格：键为 yyyy-MM-dd，值为当日考勤描述（后端 Jackson2Object 下可能为空串） */
  [dateKey: string]: string | undefined
}

/** 假期录入弹窗表单模型（VacationRecordFormDialog 使用；旧 VacationEdit.vue:164-198 等） */
export interface HolidayRecordFormModel {
  seqId: number | string | ''
  staffId: number | string | ''
  staffName: string
  /** 休假类型（加班评优假页可选 0/1；外派调休假页固定 2） */
  holType: number | string | ''
  /** 可休天数（默认值按页面：外派调休假 3，其余空；el-input-number 仅接受数字，空值用 undefined） */
  holDay: number | string | undefined
  /**
   * 有效截止日期（仅加班评优假录入页有该字段）
   * 新增态为 el-date-picker 的 yyyy-MM-dd 字符串；编辑态由行数据 cutOffDate 拷入，
   * 后端为 java.util.Date（序列化为毫秒时间戳或日期串），故联合表达两种来源
   */
  cutOffDate: number | string
  remark: string
}

/** 已休假期录入弹窗表单模型（旧 usedVacationEdit.vue:122-152） */
export interface ManuallyUsedVacationFormModel {
  seqId: number | string | ''
  staffId: number | string | ''
  staffName: string
  /** 假期类型：0 评优奖励假 / 1 加班调休假 / 2 年假 / 3 外派调休假 */
  holidayType: number | string | ''
  /** 已休天数（旧默认空；el-input-number 仅接受数字，空值用 undefined） */
  holidayDays: number | string | undefined
  note: string
}

/** 假期录入弹窗打开模式 */
export type VacationRecordDialogMode = 'add' | 'edit'

/** 录入页类型：overtime 加班评优假 / expatriate 外派调休假 / used 已休假期 */
export type VacationEntryKind = 'overtime' | 'expatriate' | 'used'

/** 我的假期页 3 个 Tab（旧 MyVacation.vue:85-89） */
export type MyVacationTabKey = 'leave' | 'vacation' | 'resumption'

/** 考勤视图模式（旧 attendanceManage/index.vue:7-12） */
export type AttendanceViewMode = 'summary' | 'detail'

/**
 * 个人假期统计卡初始键（旧 MyVacation.vue:302-318 countInfo；与后端 HolidayCountDto 同名字段）
 * 显式枚举字面量，确保 createHolidayCountInfo/mergeHolidayCountInfo 的按键访问类型安全
 */
export const HOLIDAY_COUNT_KEYS = [
  'count',
  'days',
  'usedHolidayType1',
  'usedHolidayType2',
  'usedHolidayType3',
  'usedHolidayType4',
  'usedHolidayType5',
  'usedHolidayType6',
  'usedHolidayType7',
  'usedHolidayType8',
  'usedHolidayType9',
  'usedHolidayType10',
  'usedHolidayType11',
  'usedHolidayType12',
  'usedHolidayType13'
] as const

/**
 * 我的休假记录统计卡初始键（旧 LeaveRecord.vue:220-232 countInfo）
 * holidayType1..9 为旧前端自有键：后端 HolidayCountDto.java:15-91 只下发
 * usedHolidayType1..13，故这 9 项恒为空展示（旧系统同缺陷，按 D17 登记不擅改），
 * 此处按既有口径保留键名与标签
 */
export const LEAVE_HOLIDAY_COUNT_KEYS = [
  'count',
  'days',
  'holidayType1',
  'holidayType2',
  'holidayType3',
  'holidayType4',
  'holidayType5',
  'holidayType6',
  'holidayType7',
  'holidayType8',
  'holidayType9'
] as const

/**
 * 我的休假记录统计卡视图模型（旧 LeaveRecord.vue:220-232）
 * 与 HolidayCountInfo（后端 HolidayCountDto）键名不同，按旧页自有键单独建模
 */
export interface LeaveRecordCountInfo {
  count?: number | string
  days?: number | string
  holidayType1?: number | string
  holidayType2?: number | string
  holidayType3?: number | string
  holidayType4?: number | string
  holidayType5?: number | string
  holidayType6?: number | string
  holidayType7?: number | string
  holidayType8?: number | string
  holidayType9?: number | string
}

/** 假期类型字典值项别名（销假记录 typeName 映射用） */
export type VacationDictItem = DictValueItem

/** 表单校验结果（统一校验规则：时长 >0 且 0.5 的整数倍） */
export interface DurationCheckResult {
  isOk: boolean
  error: string
}
