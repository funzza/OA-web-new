/**
 * 考勤与假期管理模块类型定义（任务卡 T-0023）
 * 线级契约类型统一定义于 src/api/crm/attendance.ts，此处仅做视图模型别名与表单/页面模型收敛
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
  MyVacationRecordParams
} from '@/api/crm/attendance'

/** 假期查询页 5 个 Tab 的元信息（旧 Vacation.vue:30-34 按钮组） */
export interface VacationBalanceTabMeta {
  key: import('@/api/crm/attendance').VacationBalanceTabKey
  /** Tab 标题（旧 Vacation.vue:30-34） */
  label: string
  /** 是否显示启用/停用年假操作列（旧仅 flag===1 工龄年假表有操作列，:43-46） */
  showAnnualOperation: boolean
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
  /** 有效截止日期（yyyy-MM-dd 字符串；仅加班评优假录入页有该字段） */
  cutOffDate: string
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

/** 个人假期统计卡初始键（旧 MyVacation.vue:302-318；仅这些键参与 /busi/holiday/count 拷贝） */
export const HOLIDAY_COUNT_KEYS = [
  'count',
  'days',
  ...Array.from({ length: 13 }, (_, i) => `usedHolidayType${i + 1}`)
] as const

/** 假期类型字典值项别名（销假记录 typeName 映射用） */
export type VacationDictItem = DictValueItem

/** 表单校验结果（统一校验规则：时长 >0 且 0.5 的整数倍） */
export interface DurationCheckResult {
  isOk: boolean
  error: string
}
