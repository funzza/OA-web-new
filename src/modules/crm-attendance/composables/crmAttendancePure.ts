/**
 * 考勤与假期管理模块纯函数（任务卡 T-0023）
 * 抽离可单测的业务计算：时长校验、录入载荷组装、截止日期展示、月份检索归属、
 * 考勤日历动态列生成（含空数组保护，LI-096）、统计卡键过滤、分页越界回退等
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95
 */

import type {
  AttendanceDetailItem,
  CheckinDayDataVo,
  HolidayCountInfo,
  HolidayRecordFormModel,
  ManuallyUsedVacationFormModel,
  SaveHolidayRecordPayload,
  SaveManuallyUsedVacationPayload,
  VacationDictItem
} from '@/modules/crm-attendance/types'
import { HOLIDAY_COUNT_KEYS } from '@/modules/crm-attendance/types'
import type { DurationCheckResult } from '@/modules/crm-attendance/types'

/** 考勤数据可检索的最早月份（旧 attendanceManage/index.vue:229 startMonth 硬编码业务规则） */
export const ATTENDANCE_MIN_MONTH = '2024-09'

/** 时长校验提示文案（旧 VacationEdit.vue:180-185 ruleTexts） */
const DURATION_REQUIRED_TEXT = '休假天数必须大于0'
/** 时长 0.5 倍数校验提示（任务卡 §3.2.4 统一校验规则） */
const DURATION_HALF_DAY_TEXT = '休假天数必须为0.5的整数倍'
/** 加班评优假录入页旧有上限提示（旧 VacationEdit.vue:467-470，保留既有校验） */
const DURATION_UPPER_TEXT = '休假天数必须小于30'

/**
 * 时长校验：必须为 0.5 的整数倍且 > 0（任务卡 §3.2.4 统一规则）
 * @param value 天数输入（字符串或数字）
 * @param upperLimit 可选上限（加班评优假录入页传 30，保留旧校验）
 */
export function validateHolidayDuration(
  value: number | string | null | undefined,
  upperLimit?: number
): DurationCheckResult {
  const num = typeof value === 'number' ? value : Number(String(value ?? '').trim())
  if (value === '' || value === null || value === undefined || Number.isNaN(num) || num <= 0) {
    return { isOk: false, error: DURATION_REQUIRED_TEXT }
  }
  // 0.5 倍数判定：乘以 2 后必须为整数（容忍 0.5000001 之类的浮点误差）
  if (Math.abs(num * 2 - Math.round(num * 2)) > 1e-9) {
    return { isOk: false, error: DURATION_HALF_DAY_TEXT }
  }
  if (upperLimit !== undefined && num >= upperLimit) {
    return { isOk: false, error: DURATION_UPPER_TEXT }
  }
  return { isOk: true, error: '' }
}

/** 员工必选提示（旧 VacationEdit.vue:176-177、ExpatriateVacationEdit.vue 等同构） */
export const STAFF_REQUIRED_TEXT = '员工必选'

/** 员工选择校验（旧 validateForm required 规则） */
export function validateStaffSelected(
  staffId: number | string | null | undefined
): DurationCheckResult {
  if (staffId === '' || staffId === null || staffId === undefined) {
    return { isOk: false, error: STAFF_REQUIRED_TEXT }
  }
  return { isOk: true, error: '' }
}

/**
 * 假期录入通用校验片段：员工必选 + 时长规则（供三个录入页 validate 组合使用）
 * @param durationUpperLimit 加班评优假录入页传 30（保留旧 VacationEdit.vue:467-470 上限）
 */
export function validateHolidayRecordForm(
  form: HolidayRecordFormModel,
  durationUpperLimit?: number
): string {
  const staffError = validateStaffSelected(form.staffId)
  if (!staffError.isOk) return staffError.error
  const durationError = validateHolidayDuration(form.holDay, durationUpperLimit)
  if (!durationError.isOk) return durationError.error
  return ''
}

/** 已休假期录入页校验片段（旧 usedVacationEdit.vue formData rules） */
export function validateManuallyUsedVacationForm(form: ManuallyUsedVacationFormModel): string {
  const staffError = validateStaffSelected(form.staffId)
  if (!staffError.isOk) return staffError.error
  const durationError = validateHolidayDuration(form.holidayDays)
  if (!durationError.isOk) return durationError.error
  if (form.holidayType === '' || form.holidayType === null || form.holidayType === undefined) {
    return '请选择假期类型'
  }
  return ''
}

/**
 * 加班评优假录入页校验（旧 VacationEdit.vue:447-472 checkData 逐项拦截）
 * 员工 → 假期类型 → 天数（>0、0.5 倍数、<30）→ 有效截止日期
 */
export function validateOvertimeRecordForm(
  form: HolidayRecordFormModel,
  durationUpperLimit = 30
): string {
  const base = validateHolidayRecordForm(form, durationUpperLimit)
  if (base) return base
  if (form.holType === '' || form.holType === null || form.holType === undefined) {
    return '请选择假期类型！'
  }
  const cutOffError = validateCutOffDate(form.cutOffDate)
  return cutOffError.isOk ? '' : cutOffError.error
}

/** 加班评优假录入页查询前置校验（旧 VacationEdit.vue:523-533 preCheck） */
export function validateOvertimeQueryRange(params: {
  beginDate?: string
  endDate?: string
}): string {
  const result = validateDateRangePair(params.beginDate, params.endDate)
  return result.isOk ? '' : result.error
}

/**
 * 有效截止日期必填校验（旧 VacationEdit.vue:463-466 checkData）
 */
export function validateCutOffDate(value: string | null | undefined): DurationCheckResult {
  if (!value || value === '' || Number.isNaN(new Date(value).getTime())) {
    return { isOk: false, error: '请填写有效截止日期！' }
  }
  return { isOk: true, error: '' }
}

/**
 * 起止查询日期完整性校验（旧 VacationEdit.vue:523-533 preCheck）
 * 必须同时为空或同时非空
 */
export function validateDateRangePair(
  beginDate: string | null | undefined,
  endDate: string | null | undefined
): DurationCheckResult {
  const beginEmpty = !beginDate
  const endEmpty = !endDate
  if (beginEmpty !== endEmpty) {
    return { isOk: false, error: '请完整选择查询时间范围！' }
  }
  return { isOk: true, error: '' }
}

/**
 * 组装假期录入保存载荷（旧 VacationEdit.vue:426-431、ExpatriateVacationEdit.vue 同构）
 * cutOffDate 由 yyyy-MM-dd 字符串转为毫秒时间戳（与旧页 new Date(value).getTime() 一致）
 */
export function buildHolidayRecordPayload(form: HolidayRecordFormModel): SaveHolidayRecordPayload {
  const payload: SaveHolidayRecordPayload = {
    staffId: form.staffId,
    holDay: form.holDay,
    holType: form.holType,
    remark: form.remark
  }
  if (form.seqId !== '' && form.seqId !== null && form.seqId !== undefined) {
    payload.seqId = form.seqId
  }
  if (form.cutOffDate) {
    payload.cutOffDate = new Date(form.cutOffDate).getTime()
  }
  return payload
}

/** 组装已休假期保存载荷（旧 usedVacationEdit.vue:355-361；staffName 为旧冗余保留字段） */
export function buildManuallyUsedVacationPayload(
  form: ManuallyUsedVacationFormModel
): SaveManuallyUsedVacationPayload {
  const payload: SaveManuallyUsedVacationPayload = {
    staffId: form.staffId,
    staffName: form.staffName,
    holidayDays: form.holidayDays,
    holidayType: form.holidayType,
    note: form.note
  }
  if (form.seqId !== '' && form.seqId !== null && form.seqId !== undefined) {
    payload.seqId = form.seqId
  }
  return payload
}

/** 新建假期录入表单默认模型 */
export function createHolidayRecordFormModel(
  defaults: Partial<HolidayRecordFormModel> = {}
): HolidayRecordFormModel {
  return {
    seqId: '',
    staffId: '',
    staffName: '',
    holType: '',
    holDay: undefined,
    cutOffDate: '',
    remark: '',
    ...defaults
  }
}

/** 新建已休假期表单默认模型（旧 usedVacationEdit.vue:122-152，天数默认空） */
export function createManuallyUsedVacationFormModel(): ManuallyUsedVacationFormModel {
  return {
    seqId: '',
    staffId: '',
    staffName: '',
    holidayType: '',
    holidayDays: undefined,
    note: ''
  }
}

/** 取日期值的年份（容忍时间戳与日期串；旧 VacationEdit.vue:499-503 editDate 兜底） */
export function resolveYearOf(dateValue: number | string | null | undefined): string {
  if (dateValue === null || dateValue === undefined || dateValue === '') return ''
  const date = new Date(dateValue as number | string)
  if (Number.isNaN(date.getTime())) return ''
  return String(date.getFullYear())
}

/**
 * 有效截止日期展示规则（旧 VacationEdit.vue:499-503）
 * cutOffDate 非空格式化为 yyyy-MM-dd；为空时取 editDate 当年 + '-12-31'
 */
export function formatCutOffDateDisplay(
  cutOffDate: number | string | null | undefined,
  editDate?: number | string | null
): string {
  if (cutOffDate !== null && cutOffDate !== undefined && cutOffDate !== '') {
    const date = new Date(cutOffDate as number | string)
    if (!Number.isNaN(date.getTime())) return formatDateToDay(date)
  }
  const year = resolveYearOf(editDate)
  return year ? `${year}-12-31` : ''
}

/** Date 格式化为 yyyy-MM-dd */
export function formatDateToDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

/** Date 格式化为 yyyy-MM-dd HH:mm:ss */
export function formatDateTime(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  const seconds = String(date.getSeconds()).padStart(2, '0')
  return `${formatDateToDay(date)} ${hours}:${minutes}:${seconds}`
}

/**
 * 编辑时间展示（旧各录入页 editDate 原样输出后端序列化值，可读性差）
 * 容忍毫秒时间戳数字串与日期字符串两种形态，无法识别时原样返回
 */
export function formatEditDate(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return ''
  const raw = typeof value === 'number' ? String(value) : value.trim()
  if (raw === '') return ''
  const numeric = /^\d+$/.test(raw)
  const date = new Date(numeric ? Number(raw) : raw)
  if (Number.isNaN(date.getTime())) return String(value)
  return formatDateTime(date)
}

/**
 * 日期展示为 yyyy-MM-dd（旧 AttenRecord.vue:43-48 dateFormat('yyyy-MM-dd')）
 * 容忍毫秒时间戳、日期串与日期时间串，无法识别时返回空串
 */
export function formatDateYmd(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return ''
  const raw = typeof value === 'number' ? String(value) : value.trim()
  if (raw === '') return ''
  const numeric = /^\d+$/.test(raw)
  const date = new Date(numeric ? Number(raw) : raw)
  if (Number.isNaN(date.getTime())) return ''
  return formatDateToDay(date)
}

/** Date 格式化为 yyyy-MM（月份查询参数） */
export function formatYearMonth(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  return `${date.getFullYear()}-${month}`
}

/** 当前年月 yyyy-MM（旧 util.getNowYearMonth） */
export function getCurrentYearMonth(now: Date = new Date()): string {
  return formatYearMonth(now)
}

/** 月份检索归属结果 */
export interface MonthAttributionResult {
  isOk: boolean
  /** 归一化后的 yyyy-MM */
  month: string
  error: string
}

/**
 * 月份检索归属校验（旧 attendanceManage/index.vue:386-401、MyAttendance.vue:142/259）
 * 规则：不早于 2024-09、不大于当前年月；非法返回错误文案（与旧 toast 一致）
 * 与旧实现的差异：旧页把 selectMonth 覆写为字符串后校验只首次生效，新实现每次都校验
 */
export function resolveMonthAttribution(
  monthValue: Date | string | null | undefined,
  now: Date = new Date()
): MonthAttributionResult {
  if (!monthValue) {
    return { isOk: false, month: getCurrentYearMonth(now), error: '请选择查询月份' }
  }
  const month = monthValue instanceof Date ? formatYearMonth(monthValue) : String(monthValue).trim()
  if (!/^\d{4}-\d{2}$/.test(month)) {
    return { isOk: false, month: getCurrentYearMonth(now), error: '请选择查询月份' }
  }
  if (month < ATTENDANCE_MIN_MONTH) {
    return { isOk: false, month, error: '当前只允许检索24年9月份后数据' }
  }
  if (month > getCurrentYearMonth(now)) {
    return { isOk: false, month, error: '未产生考勤数据的时间段不可检索' }
  }
  return { isOk: true, month, error: '' }
}

/** 考勤日历固定左列（旧 attendanceManage/index.vue:131-135） */
export const CALENDAR_FIXED_COLUMNS: Array<{ key: string; label: string; width: number }> = [
  { key: 'staffName', label: '姓名', width: 110 },
  { key: 'orgName', label: '部门', width: 150 },
  { key: 'stationName', label: '岗位', width: 130 }
]

/** 考勤日历动态日列（旧 attendanceManage/index.vue:295-304：label=当月日号，key=完整日期串） */
export interface CalendarDayColumn {
  key: string
  label: number
}

/**
 * 生成考勤日历动态日列（LI-096 空数组保护）
 * 旧实现直接读 detailPage.list[0].checkinDayDataVoList，空列表即 TypeError；
 * 新实现对空列表/空 checkinDayDataVoList/undefined 一律返回空数组，仅渲染固定列
 */
export function buildCalendarDayColumns(
  detailList?: AttendanceDetailItem[] | null
): CalendarDayColumn[] {
  const firstRow = detailList?.[0]
  const dayList: CheckinDayDataVo[] = firstRow?.checkinDayDataVoList ?? []
  return dayList.map((item) => {
    const date = new Date(item.date)
    const day = Number.isNaN(date.getTime()) ? item.date : date.getDate()
    return { key: item.date, label: day as number }
  })
}

/**
 * 组装考勤日历行数据（旧 attendanceManage/index.vue:309-325 assemblyDetailData）
 * 每行写入 dataItem[date] = description，与动态列 prop=完整日期串对应
 */
export function assemblyCalendarRows(
  detailList?: AttendanceDetailItem[] | null
): Array<Record<string, unknown>> {
  return (detailList ?? []).map((item) => {
    const row: Record<string, unknown> = {
      staffName: item.staffName,
      orgName: item.orgName,
      stationName: item.stationName
    }
    for (const dayData of item.checkinDayDataVoList ?? []) {
      row[dayData.date] = dayData.description ?? ''
    }
    return row
  })
}

/**
 * 按初始键过滤拷贝个人假期统计（旧 MyVacation.vue:427-431）
 * 仅拷贝 countInfo 已声明的键，忽略后端附加字段
 */
export function mergeHolidayCountInfo(
  defaults: HolidayCountInfo,
  response: HolidayCountInfo | null | undefined
): HolidayCountInfo {
  const merged: HolidayCountInfo = { ...defaults }
  const source = response ?? {}
  for (const key of HOLIDAY_COUNT_KEYS) {
    if (source[key] !== undefined) {
      merged[key] = source[key]
    }
  }
  return merged
}

/** 个人假期统计初始模型（旧 MyVacation.vue:302-318 countInfo） */
export function createHolidayCountInfo(): HolidayCountInfo {
  const info: HolidayCountInfo = { count: '', days: '' }
  for (const key of HOLIDAY_COUNT_KEYS) {
    if (key !== 'count' && key !== 'days') info[key] = ''
  }
  return info
}

/**
 * 分页页码越界回退（修复旧 isGoOk 读不存在的 params.pages 导致跳转按钮恒 disabled）
 */
export function clampPageNo(pageNo: number, pages?: number): number {
  if (!Number.isFinite(pageNo) || pageNo < 1) return 1
  if (pages && pages > 0 && pageNo > pages) return pages
  return Math.floor(pageNo)
}

/** 页码跳转可用性判定（旧 isGoOk 语义：1 <= toPage <= pages） */
export function isPageJumpOk(toPage: number | string, pages?: number): boolean {
  const target = Number(toPage)
  if (!Number.isFinite(target) || target < 1) return false
  if (!pages || pages <= 0) return false
  return target <= pages
}

/**
 * 构建假期类型名称映射表（旧 MyVacation.vue:531-537 getHolidayTypeList）
 * keyValue → valueName，用于销假记录 typeName 字典映射
 */
export function buildVacationTypeNameMap(items?: VacationDictItem[] | null): Map<string, string> {
  const map = new Map<string, string>()
  for (const item of items ?? []) {
    const key = item.keyValue
    if (key !== undefined && key !== null) {
      map.set(String(key), String(item.valueName ?? key))
    }
  }
  return map
}

/** 页内序号回填（旧各页 JS i+1 赋值语义，返回新数组不改原数组） */
export function withPageIndexes<T>(list: T[] | null | undefined): Array<T & { index: number }> {
  return (list ?? []).map((item, idx) => ({ ...item, index: idx + 1 }))
}

/**
 * 补卡次数兼容归一（审查建议项）
 * 后端真实字段为 replenishCardCount（AttendanceOverviewVo.java:240），旧前端误写
 * allegeCount 导致该列恒空；此处在后端真名缺失时兼容旧键名，保证列不空
 */
export function normalizeReplenishCardCount<T extends Record<string, unknown>>(row: T): T {
  if (row.replenishCardCount === undefined && row.allegeCount !== undefined) {
    return { ...row, replenishCardCount: row.allegeCount }
  }
  return row
}
