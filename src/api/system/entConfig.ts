/**
 * 企业开通、企业菜单分配、地域管理、系统日历与短信配置模块接口
 * 覆盖路由：/system/open、/system/entmenu、/system/area、/system/sysCalendar、/system/sms
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/store/modules/system/open/index.js:16-89（企业分页/增改/启停/删/分配账号/重置密码/菜单树）
 * - src/store/modules/system/area/index.js:16-43（省份/下级区域/增改删）
 * - src/views/system/calendar/SysCalendar.vue:269-337,371-393,555-576（排班与节假日调休）
 * - src/views/system/sms_setting/Sms.vue:204-212,245-263,372-407（短信类型字典/分页/增/删）
 * - src/views/processEntrust/UserGrid.vue:51-58,145-166（选人分页参数）
 * 后端对照：EntController.java、AreaInfoController.java、WorkScheduleTimesController.java、
 * ExceptionDaysController.java、SmsUserController.java、StaffHandler.java
 *
 * 任务卡 §4.1 与实测契约存在 9 处表述差异（listSubArea 的 upAreaId、assignUser 的 loginCode、
 * listUserMenu/saveEntUserMenu 的 entId+entUserId、ent/page 的 entName、workSchedule/save 的
 * 数组载荷、exceptionDays/save 的单对象、sms/add 的 staffName 等），一律以旧前端+后端实测
 * 为准，差异逐条记录于 docs/checklists/system-ent-config.md「任务卡与实测契约差异」专节。
 * T-0063：接口类型按真实字段收紧并拆至 entConfigTypes.ts（D18 单文件 400 行门禁），
 * 此处以 export * 重导出，业务侧导入路径保持不变。
 */

import { http } from '@/core/http'
import type { PageResult } from '@/types/api'
import {
  getCustomDictValByKeyCodeApi,
  getSmDictValByKeyCodeApi,
  type DictValueItem
} from '@/api/sys/dict'
import { pageStaffApi, type StaffItem } from '@/api/staff'
import type {
  AreaItem,
  AreaSavePayload,
  AssignEntUserPayload,
  EntMenuTreeNode,
  ExceptionDayItem,
  ListEntUserMenuParams,
  ResetEntPwdPayload,
  SaveEntUserMenuPayload,
  SaveExceptionDayPayload,
  SmsStaffQueryParams,
  SmsUserItem,
  SmsUserPageQueryParams,
  SmsUserPayload,
  SmEntItem,
  SmEntPageQueryParams,
  SmEntPayload,
  WorkScheduleTimesItem
} from './entConfigTypes'

export * from './entConfigTypes'

/* ------------------------------------------------------------------ 企业开通 */

/**
 * 分页查询企业列表
 * 路径：GET /sm/ent/page
 */
export function pageSmEntApi(params?: SmEntPageQueryParams): Promise<PageResult<SmEntItem>> {
  return http.get<PageResult<SmEntItem>>('/sm/ent/page', {
    pageNo: 1,
    pageSize: 5,
    deleteMark: 0,
    ...params
  })
}

/**
 * 查询企业详情
 * 路径：GET /sm/ent/info
 */
export function getSmEntInfoApi(entId: number | string): Promise<SmEntItem> {
  return http.get<SmEntItem>('/sm/ent/info', { entId })
}

/**
 * 新增企业
 * 路径：POST /sm/ent/add
 */
export function addSmEntApi(data: SmEntPayload): Promise<unknown> {
  return http.post('/sm/ent/add', data)
}

/**
 * 修改企业
 * 路径：POST /sm/ent/update
 */
export function updateSmEntApi(data: SmEntPayload): Promise<unknown> {
  return http.post('/sm/ent/update', data)
}

/**
 * 启用企业
 * 路径：GET /sm/ent/enable
 */
export function enableSmEntApi(entId: number | string): Promise<unknown> {
  return http.get('/sm/ent/enable', { entId })
}

/**
 * 停用企业
 * 路径：GET /sm/ent/disable
 */
export function disableSmEntApi(entId: number | string): Promise<unknown> {
  return http.get('/sm/ent/disable', { entId })
}

/**
 * 删除企业
 * 路径：GET /sm/ent/delete
 */
export function deleteSmEntApi(entId: number | string): Promise<unknown> {
  return http.get('/sm/ent/delete', { entId })
}

/**
 * 分配企业管理员账号
 * 路径：POST /sm/ent/assignUser
 */
export function assignEntUserApi(data: AssignEntUserPayload): Promise<unknown> {
  return http.post('/sm/ent/assignUser', data)
}

/**
 * 重置企业管理员密码（初始密码 000000）
 * 路径：POST /sm/ent/resetEntPwd
 */
export function resetEntPwdApi(data: ResetEntPwdPayload): Promise<unknown> {
  return http.post('/sm/ent/resetEntPwd', data)
}

/**
 * 查询企业管理员菜单树
 * 路径：GET /sm/ent/listUserMenu
 */
export function listEntUserMenuApi(params: ListEntUserMenuParams): Promise<EntMenuTreeNode[]> {
  return http.get<EntMenuTreeNode[]>('/sm/ent/listUserMenu', params)
}

/**
 * 保存企业管理员菜单
 * 路径：POST /sm/ent/saveEntUserMenu
 */
export function saveEntUserMenuApi(data: SaveEntUserMenuPayload): Promise<unknown> {
  return http.post('/sm/ent/saveEntUserMenu', data)
}

/* ------------------------------------------------------------------ 地域管理 */

/**
 * 查询全部省份
 * 路径：GET /sys/area/listProvince
 */
export function listProvinceApi(): Promise<AreaItem[]> {
  return http.get<AreaItem[]>('/sys/area/listProvince')
}

/**
 * 查询下级区域（参数名为 upAreaId，对齐旧 Area.vue:245 与后端 AreaInfoController.java:55）
 * 路径：GET /sys/area/listSubArea
 */
export function listSubAreaApi(upAreaId: number | string): Promise<AreaItem[]> {
  return http.get<AreaItem[]>('/sys/area/listSubArea', { upAreaId })
}

/**
 * 新增区域
 * 路径：POST /sys/area/save
 */
export function saveAreaApi(data: AreaSavePayload): Promise<unknown> {
  return http.post('/sys/area/save', data)
}

/**
 * 修改区域
 * 路径：POST /sys/area/update
 */
export function updateAreaApi(data: AreaSavePayload): Promise<unknown> {
  return http.post('/sys/area/update', data)
}

/**
 * 删除区域
 * 路径：GET /sys/area/remove
 */
export function removeAreaApi(areaId: number | string): Promise<unknown> {
  return http.get('/sys/area/remove', { areaId })
}

/* ------------------------------------------------------------ 系统工作日历 */

/**
 * 查询当前上下班时间配置（返回夏令时/冬令时两条）
 * 路径：GET /sm/workSchedule/info
 */
export function getWorkScheduleInfoApi(): Promise<WorkScheduleTimesItem[]> {
  return http.get<WorkScheduleTimesItem[]>('/sm/workSchedule/info')
}

/**
 * 查询指定日期生效的上下班时间（用于展示当前工作时间模式）
 * 路径：GET /sm/workSchedule/getWorkScheduleTimes（date 必填，旧 SysCalendar.vue:317-319 传当天）
 */
export function getWorkScheduleTimesApi(date: string): Promise<WorkScheduleTimesItem> {
  return http.get<WorkScheduleTimesItem>('/sm/workSchedule/getWorkScheduleTimes', { date })
}

/**
 * 保存上下班时间（请求体为夏/冬令时数组，对齐旧 SysCalendar.vue:269-283 与后端 List 入参）
 * 路径：POST /sm/workSchedule/save
 */
export function saveWorkScheduleApi(list: WorkScheduleTimesItem[]): Promise<unknown> {
  return http.post('/sm/workSchedule/save', list)
}

/**
 * 查询当年法定节假日列表
 * 路径：GET /sm/exceptionDays/get/thisYear/festival
 */
export function getThisYearFestivalApi(): Promise<ExceptionDayItem[]> {
  return http.get<ExceptionDayItem[]>('/sm/exceptionDays/get/thisYear/festival')
}

/**
 * 查询当年周末调休上班列表
 * 路径：GET /sm/exceptionDays/get/thisYear/weekendWorkDay
 */
export function getThisYearWeekendWorkDayApi(): Promise<ExceptionDayItem[]> {
  return http.get<ExceptionDayItem[]>('/sm/exceptionDays/get/thisYear/weekendWorkDay')
}

/**
 * 保存法定节假日（按日期先删后插，重复保存幂等）
 * 路径：POST /sm/exceptionDays/save/festival
 */
export function saveFestivalApi(data: SaveExceptionDayPayload): Promise<unknown> {
  return http.post('/sm/exceptionDays/save/festival', data)
}

/**
 * 保存周末调休上班（按日期先删后插，重复保存幂等）
 * 路径：POST /sm/exceptionDays/save/weekendWorkDay
 */
export function saveWeekendWorkDayApi(data: SaveExceptionDayPayload): Promise<unknown> {
  return http.post('/sm/exceptionDays/save/weekendWorkDay', data)
}

/* ------------------------------------------------------------------ 短信配置 */

/**
 * 短信类型字典（custom 自定义字典源 keyCode=smsType，旧 Sms.vue:205，F-002 修复）
 * 路径：GET /custom/dict/getDictValByKeyCode
 */
export function getSmsTypeDictApi(): Promise<DictValueItem[]> {
  return getCustomDictValByKeyCodeApi('smsType')
}

/**
 * 企业所在大区字典（sm 源 keyCode=area，旧 EntEdit.vue:248）
 * 路径：GET /sm/dict/getDictValByKeyCode
 */
export function getEntAreaDictApi(): Promise<DictValueItem[]> {
  return getSmDictValByKeyCodeApi('area')
}

/**
 * 分页查询短信配置
 * 路径：GET /sm/sms/page
 */
export function pageSmsUserApi(params?: SmsUserPageQueryParams): Promise<PageResult<SmsUserItem>> {
  return http.get<PageResult<SmsUserItem>>('/sm/sms/page', { pageNo: 1, pageSize: 10, ...params })
}

/**
 * 新增短信配置
 * 路径：POST /sm/sms/add
 */
export function addSmsUserApi(data: SmsUserPayload): Promise<unknown> {
  return http.post('/sm/sms/add', data)
}

/**
 * 删除短信配置（请求体为 seqId 数组，LI-076：一律以主键 seqId 为唯一标识）
 * 路径：POST /sm/sms/delete
 */
export function deleteSmsUserApi(seqIds: Array<number | string>): Promise<unknown> {
  return http.post('/sm/sms/delete', seqIds)
}

/**
 * 分页查询可选员工（短信配置选人；默认参数对齐旧 UserGrid.vue:51-58 与 mobile=1）
 * 路径：GET /staff/base/page（复用 src/api/staff 既有函数）
 */
export function pageSmsStaffApi(params?: SmsStaffQueryParams): Promise<PageResult<StaffItem>> {
  return pageStaffApi({
    hasMobile: 1,
    state: 1,
    hasUser: 1,
    deleteMark: 0,
    pageNo: 1,
    pageSize: 5,
    ...params
  })
}
