/**
 * 考勤与假期管理模块线级契约类型（任务卡 T-0023）
 * 从 src/api/crm/attendance.ts 拆出，规避 D18 单文件 400 行门禁；函数仍定义于 attendance.ts
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 与后端 Controller/DTO
 */

/* ------------------------------------------------------------------ 假期查询（/crm/vacation） */

/**
 * 假期余额统计行契约（GET /staff/hol/{annual,expatriate,work,award,monthly}Vacation）
 * 对齐后端 HolidayCollectDto（HolController.java:589-628 填充 total/used/residue/serialNumber）
 */
export interface VacationCollectItem {
  /** 后端按页内行号填充的序号（HolController.java:625 setSerialNumber(i+1)） */
  serialNumber?: number
  staffId?: number | string
  userId?: number | string
  staffName?: string
  orgName?: string
  /** 可休天数 */
  total?: number | string
  /** 已休天数 */
  used?: number | string
  /** 剩余天数 */
  residue?: number | string
  /** 是否享有年假：0 否 / 1 是（仅工龄年假 Tab 用于启停按钮显隐） */
  haveAnnualVacation?: number | string
  workYear?: number | string
  [key: string]: unknown
}

/** 假期余额分页查询参数（旧 Vacation.vue:184-187、:380-381；仅姓名/部门两个文本筛选） */
export interface VacationCollectPageParams {
  pageNo?: number
  pageSize?: number
  staffName?: string
  orgName?: string
  [key: string]: unknown
}

/**
 * 假期余额 Tab 标识：annual 工龄年假 / expatriate 外派调休 / work 加班调休 /
 * award 评优奖励 / monthly 月休假
 */
export type VacationBalanceTabKey = 'annual' | 'expatriate' | 'work' | 'award' | 'monthly'

/* ------------------------------------------------------------------ 假期录入（加班评优假 / 外派调休假） */

/**
 * 假期录入记录行契约（GET /staff/hol/listRecordWorkAward|listRecordExpatriate）
 * 对齐后端 HolidayRecordExtend（extends StmHolidayRecord + staffName/orgName/holidayType/editUser/editDate）
 */
export interface HolidayRecordItem {
  seqId?: number | string
  staffId?: number | string
  /** 假期类型：0 评优奖励假 / 1 加班调休假 / 2 外派调休假（stm_holiday_record.hol_type） */
  holType?: number | string
  /** 休假天数 */
  holDay?: number | string
  remark?: string
  /** 有效截止日期（时间戳或日期串） */
  cutOffDate?: number | string
  staffName?: string
  orgName?: string
  /** 后端 join 出的假期类型中文名 */
  holidayType?: string
  editUser?: string
  editDate?: number | string
  /** 前端页内序号（旧 VacationEdit.vue:496-497 等 JS 回填） */
  index?: number
  [key: string]: unknown
}

/**
 * 假期录入分页查询参数（旧 VacationEdit.vue:152-162、ExpatriateVacationEdit.vue:116-125）
 * startTime/endTime 为旧页面 UI 无绑定的死参数（恒空串），按接口契约零改动原样发送
 */
export interface HolidayRecordPageParams {
  pageNo?: number
  pageSize?: number
  staffName?: string
  orgName?: string
  holType?: number | string
  /** 外派调休假页特有：休假天数精确匹配（旧 ExpatriateVacationEdit.vue:124） */
  holDay?: number | string
  /** 加班评优假页特有：查询起始日期（旧 VacationEdit.vue:158-159 死参数） */
  beginDate?: string
  /** 加班评优假页特有：查询结束日期（旧 VacationEdit.vue:158-159 死参数） */
  endDate?: string
  startTime?: string
  endTime?: string
  [key: string]: unknown
}

/**
 * 保存/修改假期录入记录（旧 VacationEdit.vue:438、ExpatriateVacationEdit.vue:386）
 * seqId 非空走后端 update 分支；holType=2 时后端做唯一性校验（HolController.java:184-192）
 * holDay 必填由前端统一校验把关（validateHolidayDuration），此处按表单模型允许空值透传
 */
export interface SaveHolidayRecordPayload {
  seqId?: number | string
  staffId: number | string
  staffName?: string
  holDay?: number | string
  holType: number | string
  remark?: string
  /** 有效截止日期毫秒时间戳（旧 VacationEdit.vue:431 先转换再提交） */
  cutOffDate?: number | string
  [key: string]: unknown
}

/* ------------------------------------------------------------------ 已休假期录入（/crm/usedVacationEdit） */

/**
 * 已休假期记录行契约（POST /mUsedVacation/getInfo）
 * 对齐后端 ManuallyUsedVacationExtend（holidayTypeName 由 ManuallyUsedVacationMapper.xml:22-27 CASE 映射）
 */
export interface ManuallyUsedVacationItem {
  seqId?: number | string
  staffId?: number | string
  staffName?: string
  orgName?: string
  /** 假期类型：0 评优奖励假 / 1 加班调休假 / 2 年假 / 3 外派调休假 */
  holidayType?: number | string
  /** 后端映射出的假期类型中文名 */
  holidayTypeName?: string
  /** 已休天数 */
  holidayDays?: number | string
  note?: string
  /** 前端页内序号（旧 usedVacationEdit.vue:378-380 JS 回填） */
  index?: number
  [key: string]: unknown
}

/** 已休假期分页查询参数（旧 usedVacationEdit.vue:114-120） */
export interface ManuallyUsedVacationPageParams {
  pageNo?: number
  pageSize?: number
  staffName?: string
  orgName?: string
  holidayType?: number | string
  [key: string]: unknown
}

/**
 * 保存/修改已休假期（旧 usedVacationEdit.vue:355）
 * staffName 为旧页面多带的冗余字段（后端 ManuallyUsedVacation 无该字段），按契约零改动保留
 * holidayDays 必填由前端统一校验把关（validateHolidayDuration），此处按表单模型允许空值透传
 */
export interface SaveManuallyUsedVacationPayload {
  seqId?: number | string
  staffId: number | string
  staffName?: string
  holidayDays?: number | string
  holidayType: number | string
  note?: string
  [key: string]: unknown
}

/* ------------------------------------------------------------------ 未打卡记录（/crm/attenRecord） */

/**
 * 未打卡记录行契约（POST /staff/atten/info）
 * 对齐后端 StmAttenRecord（seqId/staffName/orgName/attenType/startTime/endTime/attenTime/remark）；
 * getDetail 为 select * 全实体查询（StmAttenRecordMapper.xml:21-22），recordType 与 wfInstId
 * 均真实返回，行点击跳流程详情依赖这两个字段（旧 AttenRecord.vue:237-265 rowClicked）
 */
export interface AttenRecordItem {
  seqId?: number | string
  staffName?: string
  orgName?: string
  attenType?: string
  startTime?: number | string
  endTime?: number | string
  attenTime?: string
  remark?: string
  /** 来源流程类型：1 外出 / 2 考勤异常 / 3 出差 / 4 休假（行点击跳转依据） */
  recordType?: number
  /** 关联流程实例 ID（行点击跳转参数） */
  wfInstId?: number | string
  /** 前端页内序号（旧 AttenRecord.vue:229-231 JS 回填） */
  ordNum?: number
  [key: string]: unknown
}

/** 未打卡记录分页查询参数（旧 AttenRecord.vue:78-85；attenType 为自由文本） */
export interface AttenRecordPageParams {
  pageNo?: number
  pageSize?: number
  staffName?: string
  attenType?: string
  startTime?: string
  endTime?: string
  [key: string]: unknown
}

/* ------------------------------------------------------------------ 月度考勤（/crm/AttendanceMange、/vacation/MyAttendance） */

/**
 * 月度考勤汇总行契约（POST /attendance/handle/getSummaryInfo）
 * 对齐后端 AttendanceOverviewVo（staffId/staffName/orgName/stationName + 统计字段）
 */
export interface AttendanceSummaryItem {
  staffId?: number | string
  staffName?: string
  orgName?: string
  stationName?: string
  /** 异常合计（次） */
  allUnjustifiedAbsenceCount?: number
  /** 迟到次数（次） */
  lateCount?: number
  /** 迟到时长（分钟） */
  lateMinuteCount?: number
  /** 早退次数（次） */
  earlyCount?: number
  /** 早退时长（分钟） */
  earlyMinuteCount?: number
  /** 缺卡次数（次） */
  missingCount?: number
  /** 旷工次数（次） */
  absenteeismCount?: number
  /** 缺上班卡次数 */
  missingInCount?: number
  /** 缺下班次数 */
  missingOutCount?: number
  /** 补卡次数（旧前端误写 allegeCount 恒空，按后端真名 replenishCardCount 修复） */
  replenishCardCount?: number
  /** 13 类假期天数：评优奖励假/事假/病假/产假/年假/婚假/冬休假/外派调休假/丧假/加班调休假/居家办公假/月休假/路程假 */
  vacationCountDayType1?: number | string
  vacationCountDayType2?: number | string
  vacationCountDayType3?: number | string
  vacationCountDayType4?: number | string
  vacationCountDayType5?: number | string
  vacationCountDayType6?: number | string
  vacationCountDayType7?: number | string
  vacationCountDayType8?: number | string
  vacationCountDayType9?: number | string
  vacationCountDayType10?: number | string
  vacationCountDayType11?: number | string
  vacationCountDayType12?: number | string
  vacationCountDayType13?: number | string
  /** 出差天数 */
  tripDayCount?: number | string
  /** 外出次数 */
  outCount?: number
  /** 外出时长（小时） */
  outHourCount?: number | string
  [key: string]: unknown
}

/** 考勤日历单日数据（后端 CheckinDayDataVo：仅 date/description 两个字段） */
export interface CheckinDayDataVo {
  /** 完整日期串 yyyy-MM-dd */
  date: string
  /** 当日考勤描述文本（后端 AttendanceHandle.java:413-451 生成） */
  description?: string
  [key: string]: unknown
}

/** 月度考勤明细行契约（POST /attendance/handle/getDetailInfo，对齐 AttendanceDetailInfoVo） */
export interface AttendanceDetailItem {
  staffId?: number | string
  staffName?: string
  orgName?: string
  stationName?: string
  /** 当月每日考勤数据（动态日历列数据源） */
  checkinDayDataVoList?: CheckinDayDataVo[]
  [key: string]: unknown
}

/**
 * 月度考勤查询参数（旧 attendanceManage/index.vue:406-409、MyAttendance.vue:170/185）
 * month 为 yyyy-MM；MyAttendance 另传 type（"0" 汇总 / "1" 明细）与 staffId
 */
export interface MonthAttendanceParams {
  pageNo?: number
  pageSize?: number
  month?: string
  staffName?: string
  orgName?: string
  type?: string
  staffId?: number | string
  [key: string]: unknown
}

/* ------------------------------------------------------------------ 个人假期与休假记录（/vacation/*） */

/**
 * 5 类假期余额查询参数（旧 MyVacation.vue:437-438 传 { wfInstId: '' }）
 */
export interface VacationResidueParams {
  wfInstId?: number | string | null
  [key: string]: unknown
}

/**
 * 个人假期统计契约（GET /busi/holiday/count）
 * 旧前端按 countInfo 初始键过滤拷贝（MyVacation.vue:302-318、:427-431）
 */
export interface HolidayCountInfo {
  count?: number | string
  days?: number | string
  usedHolidayType1?: number | string
  usedHolidayType2?: number | string
  usedHolidayType3?: number | string
  usedHolidayType4?: number | string
  usedHolidayType5?: number | string
  usedHolidayType6?: number | string
  usedHolidayType7?: number | string
  usedHolidayType8?: number | string
  usedHolidayType9?: number | string
  usedHolidayType10?: number | string
  usedHolidayType11?: number | string
  usedHolidayType12?: number | string
  usedHolidayType13?: number | string
  [key: string]: unknown
}

/** 个人休假记录行契约（GET /busi/holiday/record；type 由后端 SQL CASE 直出中文，StmHolidayMapper.xml:108-156） */
export interface VacationFlowRecordItem {
  index?: number
  type?: string
  days?: number | string
  dateStart?: string
  dateEnd?: string
  applyTime?: number | string
  remark?: string
  wfInstId?: number | string
  [key: string]: unknown
}

/** 销假记录行契约（GET /busi/resumptionFromLeave/record；typeName 由 holidayType 字典映射） */
export interface ResumptionFromLeaveItem {
  index?: number
  type?: number | string
  typeName?: string
  totalDays?: number | string
  dateStart?: string
  dateEnd?: string
  applyDate?: number | string
  reason?: string
  wfInstId?: number | string
  [key: string]: unknown
}

/** 个人假期/休假记录分页参数（旧 MyVacation.vue:184-194 paramData； LeaveRecord.vue:150-160 另含筛选键） */
export interface MyVacationRecordParams {
  pageNo?: number
  pageSize?: number
  [key: string]: unknown
}
