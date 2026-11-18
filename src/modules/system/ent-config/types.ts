/**
 * 企业开通、企业菜单分配、地域管理、系统日历与短信配置类型定义
 * 线级契约类型统一定义于 src/api/system/entConfig.ts，此处仅做视图模型别名与初始参数收敛
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95
 */

import type { AreaItem, EntMenuTreeNode, WorkScheduleTimesItem } from '@/api/system/entConfig'

export type {
  SmEntItem,
  SmEntPageQueryParams,
  SmEntPayload,
  AssignEntUserPayload,
  ResetEntPwdPayload,
  ListEntUserMenuParams,
  EntMenuTreeNode,
  SaveEntUserMenuPayload,
  AreaItem,
  AreaSavePayload,
  WorkScheduleTimesItem,
  ExceptionDayItem,
  SaveExceptionDayPayload,
  SmsUserItem,
  SmsUserPageQueryParams,
  SmsUserPayload,
  SmsStaffQueryParams
} from '@/api/system/entConfig'

/** 日期类别：0 节假日 / 1 周末调休上班（旧 SysCalendar.vue:133-137 下拉选项） */
export type CalendarDateType = 0 | 1

/** 日历工作日状态：节假日 / 调休上班 / 普通周末 / 普通工作日 */
export type CalendarDayKind = 'festival' | 'weekendWork' | 'weekend' | 'workday'

/** 地域添加类型：顶级 / 子级（旧 Area.vue:128-138） */
export type AreaAddType = 'top' | 'sub'

/** 表单校验结果 */
export interface FormCheckResult {
  isOk: boolean
  error: string
}

/** 批量操作前置校验结果 */
export interface BatchCheckResult {
  isOk: boolean
  error: string
}

/** 企业编辑表单模型（EntEditDialog 使用） */
export interface EntFormModel {
  entId?: number | string
  fullName: string
  shortName: string
  telPhone: string
  relaName: string
  email: string
  area: number | string | ''
  provinceId: number | string | ''
  cityId: number | string | ''
  entAddress: string
  logoId: number | string | ''
  logoPath: string
  webSite: string
  entIntro: string
  sort: number | string
  state: boolean
}

/** 区域编辑表单模型（AreaEditDialog 使用） */
export interface AreaFormModel {
  areaId?: number | string
  areaName: string
  areaCode: string
  upAreaId: number | string
  upcode: string
  areaLevel: number
  sort: number | string
  state: boolean
}

/** 短信配置表单模型（SystemSmsView 新增弹窗使用） */
export interface SmsFormModel {
  userId: number | string | ''
  staffName: string
  smsType: number | string | ''
}

/** 单个季节排班表单模型（WorkScheduleDialog 使用） */
export interface WorkScheduleSeasonModel {
  effectiveDate: string
  endDate: string
  morningStartTime: string
  morningEndTime: string
  afternoonStartTime: string
  afternoonEndTime: string
}

/** 日历单日视图模型 */
export interface CalendarDayView {
  /** yyyy-MM-dd */
  date: string
  day: number
  inMonth: boolean
}

/** 日历单月视图模型（周数组，周日为首日） */
export interface CalendarMonthView {
  year: number
  month: number
  weeks: CalendarDayView[][]
}

/** 节假日/调休上班日期集合（date → note） */
export interface ExceptionDayMaps {
  festivalMap: Record<string, string>
  weekendWorkMap: Record<string, string>
}

/** 日历单日状态 */
export interface CalendarDayState {
  kind: CalendarDayKind
  note: string
}

/** 企业管理员菜单树展示节点（el-tree 直接消费） */
export interface EntMenuTreeNodeView extends EntMenuTreeNode {
  children: EntMenuTreeNodeView[]
}

/** 区域树展示节点（el-tree 直接消费；expanded 为旧 Area.vue:30-40 formtTreeData 的展开标记） */
export interface AreaTreeNodeView extends AreaItem {
  title: string
  children: AreaTreeNodeView[]
  expanded: boolean
}

/** 上下班时间按季节拆分结果（WorkScheduleDialog 使用） */
export interface SplitWorkScheduleResult {
  summer: WorkScheduleSeasonModel
  winter: WorkScheduleSeasonModel
}

/** 排班保存载荷条目（导出供测试与视图复用） */
export type WorkScheduleSaveItem = WorkScheduleTimesItem

/** 企业开通列表查询初始参数（对齐旧 EntGrid.vue:79-87 的 paramData，pageSize 原样保留 5） */
export const DEFAULT_ENT_QUERY = {
  pageNo: 1,
  pageSize: 5,
  entName: '',
  deleteMark: 0,
  area: '',
  provinceId: '',
  cityId: '',
  state: ''
}

/** 短信配置列表查询初始参数（对齐旧 Sms.vue:156-179） */
export const DEFAULT_SMS_QUERY = {
  pageNo: 1,
  pageSize: 10,
  userName: '',
  smsType: ''
}

/** 短信配置选人查询初始参数（对齐旧 processEntrust/UserGrid.vue:51-58，pageSize 原样保留 5） */
export const DEFAULT_SMS_STAFF_QUERY = {
  pageNo: 1,
  pageSize: 5,
  staffName: ''
}

/**
 * 企业编辑表单初始模型（对齐旧 EntEdit.vue:97-183，sort 默认 10、state 默认启用）
 * 铁律五（弹窗重开全字段重置）：显式声明 entId 自有键且值为 undefined，
 * 使弹窗重开时 Object.assign(form, model) 能真正清除上一次编辑写入的 form.entId，
 * 避免残留主键命中「有主键」分支误调 updateSmEntApi 覆写旧记录（对照旧 EntEdit.vue:98-101 新增态主键为空串）
 */
export const DEFAULT_ENT_FORM = {
  entId: undefined,
  fullName: '',
  shortName: '',
  telPhone: '',
  relaName: '',
  email: '',
  area: '',
  provinceId: '',
  cityId: '',
  entAddress: '',
  logoId: '',
  logoPath: '',
  webSite: '',
  entIntro: '',
  sort: 10,
  state: true
}

/**
 * 区域编辑表单初始模型（对齐旧 AreaEdit.vue:59-96，upAreaId 初值 -1 驱动上级回填）
 * 铁律五（弹窗重开全字段重置）：显式声明 areaId 自有键且值为 undefined，
 * 使弹窗重开时 Object.assign(form, model) 能真正清除上一次编辑写入的 form.areaId，
 * 避免残留主键命中「有主键」分支误调 updateAreaApi 覆写旧记录（对照旧 AreaEdit.vue:60-63 新增态主键为空串）
 */
export const DEFAULT_AREA_FORM = {
  areaId: undefined,
  areaName: '',
  areaCode: '',
  upAreaId: -1,
  upcode: '',
  areaLevel: 1,
  sort: 10,
  state: true
}

/** 新增短信配置表单初始模型（对齐旧 Sms.vue:103-121） */
export const DEFAULT_SMS_FORM = {
  userId: '',
  staffName: '',
  smsType: ''
}

/** 单个季节（夏令时/冬令时）排班表单初始模型（对齐旧 SysCalendar.vue:174-192） */
export const DEFAULT_WORK_SCHEDULE_SEASON_FORM = {
  effectiveDate: '',
  endDate: '',
  morningStartTime: '',
  morningEndTime: '',
  afternoonStartTime: '',
  afternoonEndTime: ''
}
