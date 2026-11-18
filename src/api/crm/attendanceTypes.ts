/**
 * 考勤与假期管理模块线级契约类型（任务卡 T-0023；T-0065 伪类型加固）
 * 从 src/api/crm/attendance.ts 拆出，规避 D18 单文件 400 行门禁；函数仍定义于 attendance.ts
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95 与后端 Controller/DTO
 *
 * T-0065 加固说明：以下全部 interface 按后端真实 Controller/DTO/Mapper XML 逐字段声明，
 * 原 19 处「字符串键索引签名 + unknown 值」的宽松兜底全部移除。后端全局 Jackson2Object 将 JSON
 * 响应中的 null 序列化为空字符串 ""，故可空数值/主键/状态字段统一以 `number | string`
 * 联合类型表达，读取侧必须走显式非空守卫（见 crmAttendancePure.ts 的 toSafeNumber），
 * 严禁裸写 Number(val)（Number("")===0）。
 *
 * 后端只读对照（按类名/文件名逐字段核对）：
 * - modules/staff/controller/HolController.java（annualVacation:317-338、annualVacationDown:340-354、
 *   expatriateVacation:357-383、workVacation:402-423、awardVacation:442-476、monthlyVacation:495-518、
 *   listRecordWorkAward:257-261、listRecordExpatriate:299-303、saveRecord:174-202、removeRecord:305-313、
 *   listRecord:665-683、getAnnualVacationResidue:688-709、getAwardVacationResidue:713-746、
 *   getExpatriateVacationResidue:757-800、getWorkVacationResidue:805-813、getMonthlyVacationResidue:817-852、
 *   enableAnnualVacation:871-885、disableAnnualVaction:855-869）
 * - modules/staff/dto/HolidayCollectDto.java:23-53、modules/staff/dto/HolidayRecordExtend.java:13-20、
 *   modules/staff/domain/StmHolidayRecord.java:8-73、modules/staff/service/impl/DefStaffDetailServiceImpl.java:42-45
 * - resources/mapper/staff/DefStaffDetailMapper.xml:39-66（selectAnnualVacation）、
 *   resources/mapper/staff/StmHolidayRecordMapper.xml:21-106/154-216（selectRecordWorkAward/Expatriate）
 * - modules/sys/controller/ManuallyUsedVacationController.java:34-102、modules/sys/domain/ManuallyUsedVacation.java:7-44、
 *   modules/sys/dto/ManuallyUsedVacationExtend.java:15-19、resources/mapper/sys/ManuallyUsedVacationMapper.xml:20-47
 * - modules/rpt/controller/AttenRecordController.java:26-64、modules/rpt/domain/StmAttenRecord.java:9-84、
 *   modules/rpt/service/impl/StmAttenRecordServiceImpl.java:31-39、resources/mapper/rpt/StmAttenRecordMapper.xml:21-41
 * - modules/attendance/controller/AttendanceHandle.java:58-67/76-87/89-96/484-496/623-636、
 *   modules/attendance/dto/AttendanceOverviewVo.java:12-241、AttendanceDetailInfoVo.java:12-20、
 *   CheckinDayDataVo.java:12-16、UnjustifiedAbsenceRecord.java:10-20、JustifiedAbsenceRecords.java:12-50
 * - modules/busi/controller/HolidayController.java:99-107、modules/busi/dto/HolidayCountDto.java:15-91、
 *   modules/busi/dto/VacationFlowRecord.java:10-18、modules/busi/dto/AttendanceHoliday.java:12-22、
 *   resources/mapper/busi/StmHolidayMapper.xml:108-156（selectRecord）
 * - modules/busi/controller/ResumptionFromLeaveController.java:98-101、
 *   modules/busi/dto/ResumptionFromLeaveRecordDto.java:10-20、
 *   resources/mapper/busi/ResumptionFromLeaveMapper.xml:40-60（selectRecord）
 */

/* ------------------------------------------------------------------ 假期查询（/crm/vacation） */

/**
 * 假期余额统计行契约（GET /staff/hol/{annual,expatriate,work,award,monthly}Vacation）
 * 对齐后端 HolidayCollectDto.java:23-53（serialNumber/staffId/userId/staffName/orgName/
 * total/used/residue/haveAnnualVacation 九个字段，无其它扩展字段）；
 * serialNumber 由 HolController.java:625 setSerialNumber(i+1) 按页内行号填充
 */
export interface VacationCollectItem {
  /** 后端按页内行号填充的序号（HolController.java:625） */
  serialNumber?: number
  staffId?: number | string
  userId?: number | string
  staffName?: string
  orgName?: string
  /** 可休天数（DefStaffDetailMapper.xml:45 work_year_holiday / StmHolidayRecordMapper.xml:113 sum(hol_day)） */
  total?: number | string
  /** 已休天数（HolController.java:619 setUsed） */
  used?: number | string
  /** 剩余天数（HolController.java:623 setResidue） */
  residue?: number | string
  /** 是否享有年假：0 否 / 1 是（DefStaffDetailMapper.xml:46 have_annual_vacation；仅工龄年假 Tab 用于启停按钮显隐） */
  haveAnnualVacation?: number | string
}

/** 假期余额分页查询参数（旧 Vacation.vue:184-187、:380-381；后端仅消费这四个键 + 服务端注入 entId） */
export interface VacationCollectPageParams {
  pageNo?: number
  pageSize?: number
  staffName?: string
  orgName?: string
}

/**
 * 假期余额 Tab 标识：annual 工龄年假 / expatriate 外派调休 / work 加班调休 /
 * award 评优奖励假 / monthly 月休假
 */
export type VacationBalanceTabKey = 'annual' | 'expatriate' | 'work' | 'award' | 'monthly'

/* ------------------------------------------------------------------ 假期录入（加班评优假 / 外派调休假） */

/**
 * 假期录入记录行契约（GET /staff/hol/listRecordWorkAward|listRecordExpatriate|listRecord）
 * 对齐后端 HolidayRecordExtend.java:13-20（extends StmHolidayRecord.java:8-73 + staffName/
 * orgName/holidayType/editUser/editDate）；index 为前端页内序号（旧各页 JS i+1 回填）
 */
export interface HolidayRecordItem {
  /** 主键 seq_id（StmHolidayRecord.java:14） */
  seqId?: number | string
  /** 员工 staff_id（StmHolidayRecord.java:20） */
  staffId?: number | string
  /** 假期类型：0 评优奖励假 / 1 加班调休假 / 2 外派调休假（StmHolidayRecord.java:26；Mapper CASE 见 StmHolidayRecordMapper.xml:63-69/26） */
  holType?: number | string
  /** 休假天数 hol_day（StmHolidayRecord.java:32，BigDecimal） */
  holDay?: number | string
  remark?: string
  /** 有效截止日期 cut_off_date（StmHolidayRecord.java:73，java.util.Date，序列化为时间戳/日期串） */
  cutOffDate?: number | string
  /** join 出的员工姓名（HolidayRecordExtend.java:15） */
  staffName?: string
  /** join 出的部门全称（HolidayRecordExtend.java:16） */
  orgName?: string
  /** 后端 join/常量出的假期类型中文名（HolidayRecordExtend.java:17；StmHolidayRecordMapper.xml:26/63-69/159/188） */
  holidayType?: string
  /** 编辑人（modify_man_id 非空取 modify 人，否则 create 人；StmHolidayRecordMapper.xml:27-31） */
  editUser?: string
  /** 编辑时间（modify_man_id 非空取 modify_time，否则 create_time；StmHolidayRecordMapper.xml:32-36） */
  editDate?: number | string
  /** 前端页内序号（旧 VacationEdit.vue:496-497 等 JS 回填） */
  index?: number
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
  /** 外派调休假页特有：休假天数精确匹配（旧 ExpatriateVacationEdit.vue:124；Mapper StmHolidayRecordMapper.xml:54-56） */
  holDay?: number | string
  /** 加班评优假页特有：查询起始日期（旧 VacationEdit.vue:158-159 死参数；Mapper :102-104） */
  beginDate?: string
  /** 加班评优假页特有：查询结束日期（旧 VacationEdit.vue:158-159 死参数） */
  endDate?: string
  startTime?: string
  endTime?: string
}

/**
 * 保存/修改假期录入记录（POST /staff/hol/saveRecord，旧 VacationEdit.vue:438、ExpatriateVacationEdit.vue:386）
 * 对齐后端入参 StmHolidayRecord.java:8-73（seqId/staffId/holType/holDay/remark/cutOffDate）；
 * seqId 非空走后端 update 分支；holType=2 时后端做唯一性校验（HolController.java:184-192）
 * holDay 必填由前端统一校验把关（validateHolidayDuration），此处按表单模型允许空值透传
 */
export interface SaveHolidayRecordPayload {
  seqId?: number | string
  staffId: number | string
  /** 旧页面多带的冗余字段（后端 StmHolidayRecord 无该属性），按契约零改动保留 */
  staffName?: string
  holDay?: number | string
  holType: number | string
  remark?: string
  /** 有效截止日期毫秒时间戳（旧 VacationEdit.vue:431 先转换再提交） */
  cutOffDate?: number | string
}

/* ------------------------------------------------------------------ 已休假期录入（/crm/usedVacationEdit） */

/**
 * 已休假期记录行契约（POST /mUsedVacation/getInfo）
 * 对齐后端 ManuallyUsedVacationExtend.java:15-19（extends ManuallyUsedVacation.java:7-44 +
 * staffName/orgName/holidayTypeName）；holidayTypeName 由 ManuallyUsedVacationMapper.xml:22-27 CASE 映射
 */
export interface ManuallyUsedVacationItem {
  /** 主键 seq_id（ManuallyUsedVacation.java:13） */
  seqId?: number | string
  /** 员工 staff_id（ManuallyUsedVacation.java:20） */
  staffId?: number | string
  /** join 出的员工姓名（ManuallyUsedVacationExtend.java:16） */
  staffName?: string
  /** join 出的部门全称（ManuallyUsedVacationExtend.java:17） */
  orgName?: string
  /** 假期类型：0 评优奖励假 / 1 加班调休假 / 2 年假 / 3 外派调休假（ManuallyUsedVacation.java:26；Mapper CASE :22-27） */
  holidayType?: number | string
  /** 后端映射出的假期类型中文名（ManuallyUsedVacationExtend.java:18） */
  holidayTypeName?: string
  /** 已休天数 holiday_days（ManuallyUsedVacation.java:32） */
  holidayDays?: number | string
  note?: string
  /** 前端页内序号（旧 usedVacationEdit.vue:378-380 JS 回填） */
  index?: number
}

/** 已休假期分页查询参数（旧 usedVacationEdit.vue:114-120；后端 getInfo 消费 pageNo/pageSize/staffName/orgName/holidayType） */
export interface ManuallyUsedVacationPageParams {
  pageNo?: number
  pageSize?: number
  staffName?: string
  orgName?: string
  holidayType?: number | string
}

/**
 * 保存/修改已休假期（POST /mUsedVacation/save，旧 usedVacationEdit.vue:355）
 * 对齐后端入参 ManuallyUsedVacation.java:7-44；staffName 为旧页面多带的冗余字段
 * （后端 ManuallyUsedVacation 无该属性），按契约零改动保留
 * holidayDays 必填由前端统一校验把关（validateHolidayDuration），此处按表单模型允许空值透传
 */
export interface SaveManuallyUsedVacationPayload {
  seqId?: number | string
  staffId: number | string
  staffName?: string
  holidayDays?: number | string
  holidayType: number | string
  note?: string
}

/* ------------------------------------------------------------------ 未打卡记录（/crm/attenRecord） */

/**
 * 未打卡记录行契约（POST /staff/atten/info）
 * 对齐后端 StmAttenRecord.java:9-84：getDetail 为 select * 全实体查询
 * （StmAttenRecordMapper.xml:21-22），recordType（1 外出/2 考勤异常/3 出差/4 休假，:61-62）
 * 与 wfInstId（:73-74）均真实返回，行点击跳流程详情依赖这两个字段（旧 AttenRecord.vue:237-265 rowClicked）
 */
export interface AttenRecordItem {
  /** 主键 seq_id（StmAttenRecord.java:15） */
  seqId?: number | string
  staffName?: string
  orgName?: string
  attenType?: string
  /** java.util.Date，序列化为日期时间串（旧页 dateFormat('yyyy-MM-dd') 展示） */
  startTime?: number | string
  endTime?: number | string
  attenTime?: string
  remark?: string
  /** 状态 state（StmAttenRecord.java:56） */
  state?: number | string
  /** 来源流程类型：1 外出 / 2 考勤异常 / 3 出差 / 4 休假（行点击跳转依据） */
  recordType?: number | string
  /** 创建人 create_id（StmAttenRecord.java:68） */
  createId?: number | string
  /** 关联流程实例 ID wf_inst_id（行点击跳转参数） */
  wfInstId?: number | string
  /** 企业 ent_id（StmAttenRecord.java:77） */
  entId?: number | string
  /** 创建时间 create_time（StmAttenRecord.java:80） */
  createTime?: number | string
  /** 前端页内序号（旧 AttenRecord.vue:229-231 JS 回填） */
  ordNum?: number
}

/** 未打卡记录分页查询参数（旧 AttenRecord.vue:78-85；attenType 为自由文本；后端 getDetail 消费同名单键） */
export interface AttenRecordPageParams {
  pageNo?: number
  pageSize?: number
  staffName?: string
  attenType?: string
  startTime?: string
  endTime?: string
}

/* ------------------------------------------------------------------ 月度考勤（/crm/AttendanceMange、/vacation/MyAttendance） */

/**
 * 月度考勤汇总行契约（POST /attendance/handle/getSummaryInfo）
 * 对齐后端 AttendanceOverviewVo.java:12-241 全字段声明；int/Double 原始类型不可能为 null，
 * Long/BigDecimal 包装类型在 Jackson2Object 下可序列化为空串，故以 number | string 联合表达。
 * 旧页 summaryFields（attendanceManage/index.vue:174-208）注释未启用的 5 列
 * （workDays/regularDays/exceptionDays/standardWorkHours/regularWorkHours）与后端构造器
 * 未赋值的 missingCount（AttendanceOverviewVo.java:58 注释行）一并按契约声明，便于核对
 */
export interface AttendanceSummaryItem {
  staffId?: number | string
  staffName?: string
  orgName?: string
  stationName?: string
  /** 应打卡天数（旧页注释列 :178 未启用） */
  workDays?: number
  /** 正常打卡天数（旧页注释列 :179 未启用） */
  regularDays?: number
  /** 异常打卡天数（旧页注释列 :180 未启用） */
  exceptionDays?: number
  /** 标准工作时长（旧页注释列 :181 未启用） */
  standardWorkHours?: number
  /** 实际工作时长（旧页注释列 :182 未启用；Double 包装类型） */
  regularWorkHours?: number | string
  /** 异常合计（次）（UnjustifiedAbsenceRecord.java:19） */
  allUnjustifiedAbsenceCount?: number
  /** 迟到次数（次）（UnjustifiedAbsenceRecord.java:11） */
  lateCount?: number
  /** 迟到时长（分钟）（UnjustifiedAbsenceRecord.java:13） */
  lateMinuteCount?: number
  /** 早退次数（次）（UnjustifiedAbsenceRecord.java:12） */
  earlyCount?: number
  /** 早退时长（分钟）（UnjustifiedAbsenceRecord.java:14） */
  earlyMinuteCount?: number
  /** 缺卡次数（次）（AttendanceOverviewVo.java:142 声明，构造器 :58 注释未赋值，恒空串） */
  missingCount?: number
  /** 旷工次数（次）（UnjustifiedAbsenceRecord.java:15） */
  absenteeismCount?: number
  /** 缺上班卡次数（UnjustifiedAbsenceRecord.java:16） */
  missingInCount?: number
  /** 缺下班次数（UnjustifiedAbsenceRecord.java:17） */
  missingOutCount?: number
  /** 补卡次数（AttendanceOverviewVo.java:240；旧前端误写 allegeCount 恒空，按后端真名 replenishCardCount 修复，LI-099） */
  replenishCardCount?: number
  /** 13 类假期天数（JustifiedAbsenceRecords.java:13-25，BigDecimal）：标签与权威字典 StmHolidayMapper.xml:110-139 对齐 */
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
  /** 出差天数（JustifiedAbsenceRecords.java:27，BigDecimal） */
  tripDayCount?: number | string
  /** 外出次数（JustifiedAbsenceRecords.java:28，int） */
  outCount?: number
  /** 外出时长（小时）（JustifiedAbsenceRecords.java:29，BigDecimal） */
  outHourCount?: number | string
}

/** 考勤日历单日数据（后端 CheckinDayDataVo.java:12-16：仅 date/description 两个字段） */
export interface CheckinDayDataVo {
  /** 完整日期串 yyyy-MM-dd（AttendanceHandle.java:450 new CheckinDayDataVo(date, description)） */
  date: string
  /** 当日考勤描述文本（后端 AttendanceHandle.java:413-451 生成） */
  description?: string
}

/** 月度考勤明细行契约（POST /attendance/handle/getDetailInfo，对齐 AttendanceDetailInfoVo.java:12-20） */
export interface AttendanceDetailItem {
  staffId?: number | string
  staffName?: string
  stationName?: string
  orgName?: string
  /** 当月每日考勤数据（动态日历列数据源；AttendanceHandle.java:411-452 填充） */
  checkinDayDataVoList?: CheckinDayDataVo[]
}

/**
 * 月度考勤查询参数（旧 attendanceManage/index.vue:406-409、MyAttendance.vue:170/185）
 * month 为 yyyy-MM；MyAttendance 另传 type（"0" 汇总 / "1" 明细）与 staffId；
 * 后端 AttendanceHandle.java:484-496 handleCommonParams 消费 month/pageNo/pageSize，
 * :623-636 getStaffIds 另消费 staffName/orgName（userName 键前端从不发送）
 */
export interface MonthAttendanceParams {
  pageNo?: number
  pageSize?: number
  month?: string
  staffName?: string
  orgName?: string
  type?: string
  staffId?: number | string
}

/* ------------------------------------------------------------------ 个人假期与休假记录（/vacation/*） */

/**
 * 5 类假期余额查询参数（旧 MyVacation.vue:437-438 传 { wfInstId: '' }）
 * 后端 HolController.java:689/758/806/818 声明 @RequestParam(value = "wfInstId", required = false) Long
 */
export interface VacationResidueParams {
  wfInstId?: number | string
}

/**
 * 个人假期统计契约（GET /busi/holiday/count，对齐后端 HolidayCountDto.java:15-91）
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
}

/**
 * 个人休假记录行契约（GET /busi/holiday/record；对齐后端 VacationFlowRecord.java:10-18
 * + 继承 AttendanceHoliday.java:12-22 与 StmHolidayMapper.xml:108-156 selectRecord 选出列）
 * type 由后端 SQL CASE 直出中文（StmHolidayMapper.xml:110-139），days 为 total_days（BigDecimal）
 * 注：selectRecord 虽选出 create_time AS applyTime，但 VacationFlowRecord 无该属性，
 * MyBatis 自动映射丢弃该列，响应恒不含 applyTime（旧前端同列恒空，按 D17 登记不擅改）
 */
export interface VacationFlowRecordItem {
  /** 假期类型中文名（后端 SQL CASE 直出） */
  type?: string
  /** 假期类型数字码 holiday_type（StmHolidayMapper.xml:140） */
  hType?: number | string
  /** 休假天数 total_days（AttendanceHoliday.java:21，BigDecimal） */
  days?: number | string
  dateStart?: string
  dateEnd?: string
  remark?: string
  wfInstId?: number | string
  /** 前端页内序号（旧 MyVacation.vue:481-483 / LeaveRecord.vue:314-316 JS 回填） */
  index?: number
}

/** 销假记录行契约（GET /busi/resumptionFromLeave/record，对齐 ResumptionFromLeaveRecordDto.java:10-20 全字段 */
export interface ResumptionFromLeaveItem {
  /** 关联休假流程 wf_inst_id（ResumptionFromLeaveRecordDto.java:12） */
  relevanceFlow?: number | string
  /** 销假天数 total_days（DTO 声明为 String） */
  totalDays?: number | string
  dateStart?: string
  dateEnd?: string
  /** 申请时间 create_time（DTO 声明为 String） */
  applyDate?: number | string
  reason?: string
  wfInstId?: number | string
  /** 假期类型数字码（DTO 声明为 String；typeName 由前端 holidayType 字典映射，旧 MyVacation.vue:499） */
  type?: number | string
  /** 前端字典映射出的假期类别中文名（旧 MyVacation.vue:499） */
  typeName?: string
  /** 前端页内序号（旧 MyVacation.vue:496-498 JS 回填） */
  index?: number
}

/**
 * 我的假期（假期录入记录）分页参数（GET /staff/hol/listRecord，旧 MyVacation.vue:184-194）
 * 后端 HolController.java:668-676 仅消费 pageNo/pageSize，其余键原样发送不作处理
 */
export interface MyVacationRecordParams {
  pageNo?: number
  pageSize?: number
}

/**
 * 我的休假记录分页参数（GET /busi/holiday/record，旧 LeaveRecord.vue:150-160 paramData 全量）
 * 后端 StmHolidayServiceImpl.java:242-257 pageRecord 仅消费 pageNo/pageSize，
 * 其余键（含 entId:'1' 旧硬编码）按接口契约零改动原样发送
 */
export interface LeaveRecordPageParams extends MyVacationRecordParams {
  entId?: string
  keyWord?: string
  holType?: string
  /** 时间段（字典 dateMod 值或 365 按年份查询） */
  dateMod?: string | number
  startTime?: string
  endTime?: string
  /** 年份（dateMod==365 时显示并参与请求） */
  someYear?: number | string
}
