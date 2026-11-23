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
 * T-0063 / T-0077：接口类型按真实字段收紧并拆至 entConfigTypes.ts（D18 单文件 400 行门禁），
 * 此处以 export * 重导出，业务侧导入路径保持不变。
 */

import { http } from '@/core/http'
import type { OaEmptyResult, PageResult } from '@/types/api'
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
  SystemEntSavedId,
  WorkScheduleTimesItem
} from './entConfigTypes'

export * from './entConfigTypes'

/* ------------------------------------------------------------------ 企业开通 */

/**
 * 分页查询企业列表
 * 路径：GET /sm/ent/page
 * 对照后端 EntController.java:243-246 与 SmEntMapper.xml:33-55
 * @backend-debt(BD-004) 64 位雪花主键 entId/entUserId/entRoleId 以 JSON number 下发
 * @backend-debt(BD-005) Map<String, Object> 弱类型分页入参
 * @backend-debt(BD-124) 平台企业扩展列表混杂多表子查询列
 * @security-debt(SEC-124) EntController.java:243 缺失权限注解，普通租户账号可枚举入驻企业列表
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
 * 对照后端 EntController.java:251-254
 * @backend-debt(BD-001) 空字段经 Jackson2Object 序列化为空串
 * @backend-debt(BD-124) 直接裸返持久化实体 SmEnt
 * @security-debt(SEC-124) EntController.java:251 缺失权限注解，可传入任意 entId 跨企查询租户详情
 */
export function getSmEntInfoApi(entId: number | string): Promise<SmEntItem> {
  return http.get<SmEntItem>('/sm/ent/info', { entId })
}

/**
 * 新增企业
 * 路径：POST /sm/ent/add
 * 对照后端 EntController.java:260-288（返回 Result.success(seqId)）
 * @backend-debt(BD-004) 返回新建企业 64 位雪花主键 seqId
 * @backend-debt(BD-124) EntController.java:262 直绑持久化实体 SmEnt（含冗余 logoPath，关联 SEC-126）
 */
export function addSmEntApi(data: SmEntPayload): Promise<SystemEntSavedId> {
  return http.post<SystemEntSavedId>('/sm/ent/add', data)
}

/**
 * 修改企业
 * 路径：POST /sm/ent/update
 * 对照后端 EntController.java:294-309（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-009) 直绑 SmEnt 实体执行更新，前端须回传完整表单字段防止空覆盖
 * @backend-debt(BD-124) EntController.java:296 直绑持久化实体 SmEnt
 */
export function updateSmEntApi(data: SmEntPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/ent/update', data)
}

/**
 * 启用企业
 * 路径：GET /sm/ent/enable
 * 对照后端 EntController.java:316-321（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-006) 租户状态变更写操作误用幂等 GET 动词
 * @backend-debt(BD-124) 平台租户生命周期状态修改未采用 REST 资源动词
 */
export function enableSmEntApi(entId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/sm/ent/enable', { entId })
}

/**
 * 停用企业
 * 路径：GET /sm/ent/disable
 * 对照后端 EntController.java:328-333（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-006) 租户状态变更写操作误用幂等 GET 动词
 * @backend-debt(BD-124) 停用企业未同步吊销该租户活跃用户 Token（关联 SEC-048）
 */
export function disableSmEntApi(entId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/sm/ent/disable', { entId })
}

/**
 * 删除企业
 * 路径：GET /sm/ent/delete
 * 对照后端 EntController.java:339-345（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-006) 删除企业写操作误用幂等 GET 动词
 * @backend-debt(BD-124) 仅置企业软删标记未联动冻结下属会话
 */
export function deleteSmEntApi(entId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/sm/ent/delete', { entId })
}

/**
 * 分配企业管理员账号
 * 路径：POST /sm/ent/assignUser
 * 对照后端 EntController.java:57-69（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-006) Map<String, String> 弱契约请求体
 * @backend-debt(BD-124) 初始化企业管理员采用固定默认弱口令与单轮弱哈希（关联 SEC-067）
 */
export function assignEntUserApi(data: AssignEntUserPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/ent/assignUser', data)
}

/**
 * 重置企业管理员密码
 * 路径：POST /sm/ent/resetEntPwd
 * 对照后端 EntController.java:75-84（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-006) Map<String, String> 弱契约请求体
 * @backend-debt(BD-124) EntController.java:77-84 重置为固定弱口令且未清理存量登录 Token（关联 SEC-048/SEC-067）
 */
export function resetEntPwdApi(data: ResetEntPwdPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/ent/resetEntPwd', data)
}

/**
 * 查询企业管理员菜单树
 * 路径：GET /sm/ent/listUserMenu
 * 对照后端 EntController.java:116-135
 * @backend-debt(BD-121) EntController.java:167-184 checkChose 递归逐节点查库 N+1 且半选父节点返回 checked=true
 * @security-debt(SEC-124) EntController.java:116 缺失权限注解，可跨租户枚举企业管理员菜单授权树
 */
export function listEntUserMenuApi(params: ListEntUserMenuParams): Promise<EntMenuTreeNode[]> {
  return http.get<EntMenuTreeNode[]>('/sm/ent/listUserMenu', params)
}

/**
 * 保存企业管理员菜单
 * 路径：POST /sm/ent/saveEntUserMenu
 * 对照后端 EntController.java:217-238（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-120) EntController.java:229 以逗号拼接 menuIds 字符串传参并裸调 Long.valueOf
 */
export function saveEntUserMenuApi(data: SaveEntUserMenuPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/ent/saveEntUserMenu', data)
}

/* ------------------------------------------------------------------ 地域管理 */

/**
 * 查询全部省份
 * 路径：GET /sys/area/listProvince
 * 对照后端 AreaInfoController.java:41-47
 * @backend-debt(BD-004) areaId/upAreaId 以 JSON number 下发
 * @backend-debt(BD-125) 行政区划字典与后台维护共享同一无分级控制器（关联 SEC-103）
 */
export function listProvinceApi(): Promise<AreaItem[]> {
  return http.get<AreaItem[]>('/sys/area/listProvince')
}

/**
 * 查询下级区域（参数名为 upAreaId，对齐旧 Area.vue:245 与后端 AreaInfoController.java:54-61）
 * 路径：GET /sys/area/listSubArea
 * @backend-debt(BD-004) areaId/upAreaId 以 JSON number 下发
 * @backend-debt(BD-125) 行政区划查询接口未区分公共下拉与后台维护视图（关联 SEC-103）
 */
export function listSubAreaApi(upAreaId: number | string): Promise<AreaItem[]> {
  return http.get<AreaItem[]>('/sys/area/listSubArea', { upAreaId })
}

/**
 * 新增区域
 * 路径：POST /sys/area/save
 * 对照后端 AreaInfoController.java:69-76（返回 Result.success(areaInfo.getAreaId())）
 * @backend-debt(BD-001) 若未回填自增主键则 getAreaId() 为 null 并序列化为空串 ""
 * @backend-debt(BD-125) AreaInfoController.java:70 直绑持久化实体 SmAreaInfo
 */
export function saveAreaApi(data: AreaSavePayload): Promise<SystemEntSavedId> {
  return http.post<SystemEntSavedId>('/sys/area/save', data)
}

/**
 * 修改区域
 * 路径：POST /sys/area/update
 * 对照后端 AreaInfoController.java:85-93（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-014) AreaInfoController.java:88-90 校验 areaId 为空时调用 Result.error 未写 return 继续往下执行
 * @backend-debt(BD-125) 直绑 SmAreaInfo 实体更新且缺失主键前置阻断失效
 */
export function updateAreaApi(data: AreaSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sys/area/update', data)
}

/**
 * 删除区域
 * 路径：GET /sys/area/remove
 * 对照后端 AreaInfoController.java:102-107（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-006) 物理删除写操作误用幂等 GET 动词
 * @backend-debt(BD-125) AreaInfoController.java:104 未校验下级子区域与企业引用直接物理删除
 */
export function removeAreaApi(areaId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/sys/area/remove', { areaId })
}

/* ------------------------------------------------------------ 系统工作日历 */

/**
 * 查询当前上下班时间配置（返回夏令时/冬令时两条）
 * 路径：GET /sm/workSchedule/info
 * 对照后端 WorkScheduleTimesController.java:40-44
 * @backend-debt(BD-126) 全表 findAll() 无 ent_id 多租户隔离
 * @security-debt(SEC-122) WorkScheduleTimesController 全控制器缺失权限注解
 */
export function getWorkScheduleInfoApi(): Promise<WorkScheduleTimesItem[]> {
  return http.get<WorkScheduleTimesItem[]>('/sm/workSchedule/info')
}

/**
 * 查询指定日期生效的上下班时间（用于展示当前工作时间模式）
 * 路径：GET /sm/workSchedule/getWorkScheduleTimes（date 必填，旧 SysCalendar.vue:317-319 传当天）
 * 对照后端 WorkScheduleTimesController.java:47-51 → WorkScheduleTimesServiceImpl.java:29-44
 * @backend-debt(BD-001) 未匹配或空表时服务端返回 null，经 Jackson2Object 序列化为空串 ""
 * @backend-debt(BD-007) 成功响应 data 在对象 WorkScheduleTimesItem 与空串 "" 之间漂移
 * @backend-debt(BD-126) WorkScheduleTimesServiceImpl.java:31-43 用同一年份拼接起止月日，跨年冬令时恒不命中返回 null
 */
export function getWorkScheduleTimesApi(date: string): Promise<WorkScheduleTimesItem | '' | null> {
  return http.get<WorkScheduleTimesItem | '' | null>('/sm/workSchedule/getWorkScheduleTimes', {
    date
  })
}

/**
 * 保存上下班时间（请求体为夏/冬令时数组，对齐旧 SysCalendar.vue:269-283 与后端 List 入参）
 * 路径：POST /sm/workSchedule/save
 * 对照后端 WorkScheduleTimesController.java:24-37（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-126) WorkScheduleTimesController.java:26-34 无事务循环物理删除全表记录后重插且无 ent_id 隔离
 * @security-debt(SEC-122) POST /sm/workSchedule/save 零权限注解裸奔，任意登录账号可清空全库排班班次
 */
export function saveWorkScheduleApi(list: WorkScheduleTimesItem[]): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/workSchedule/save', list)
}

/**
 * 查询当年法定节假日列表
 * 路径：GET /sm/exceptionDays/get/thisYear/festival
 * 对照后端 ExceptionDaysController.java:140-155
 * @backend-debt(BD-011) ExceptionDaysController.java:142 硬编码服务端当年年份，不支持传 year 跨年查询（LI-082②）
 * @backend-debt(BD-127) 节假日表查询未按 ent_id 隔离且仅限当年
 * @security-debt(SEC-123) ExceptionDaysController 全控制器 11 个端点零权限注解
 */
export function getThisYearFestivalApi(): Promise<ExceptionDayItem[]> {
  return http.get<ExceptionDayItem[]>('/sm/exceptionDays/get/thisYear/festival')
}

/**
 * 查询当年周末调休上班列表
 * 路径：GET /sm/exceptionDays/get/thisYear/weekendWorkDay
 * 对照后端 ExceptionDaysController.java:161-175
 * @backend-debt(BD-011) ExceptionDaysController.java:163 硬编码服务端当年年份，不支持传 year 跨年查询（LI-082②）
 * @backend-debt(BD-127) 调休补班查询未按 ent_id 隔离且仅限当年
 * @security-debt(SEC-123) ExceptionDaysController 全控制器 11 个端点零权限注解
 */
export function getThisYearWeekendWorkDayApi(): Promise<ExceptionDayItem[]> {
  return http.get<ExceptionDayItem[]>('/sm/exceptionDays/get/thisYear/weekendWorkDay')
}

/**
 * 保存法定节假日（按日期先删后插，重复保存幂等）
 * 路径：POST /sm/exceptionDays/save/festival
 * 对照后端 ExceptionDaysController.java:52-55 → StmExceptionDaysServiceImpl.java:79-93（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-014) 后端 remove/update 为 return null 空桩（LI-082①），仅能单日循环调用保存
 * @backend-debt(BD-127) StmExceptionDaysServiceImpl.java:81-86 按 date 无 ent_id 先删后插，不支持已落库条目删除
 * @security-debt(SEC-123) POST /sm/exceptionDays/save/festival 缺失权限注解且底层 Service 含 IdsMapper 反模式
 */
export function saveFestivalApi(data: SaveExceptionDayPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/exceptionDays/save/festival', data)
}

/**
 * 保存周末调休上班（按日期先删后插，重复保存幂等）
 * 路径：POST /sm/exceptionDays/save/weekendWorkDay
 * 对照后端 ExceptionDaysController.java:60-63 → StmExceptionDaysServiceImpl.java:97-111（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-014) 后端 remove/update 为 return null 空桩（LI-082①），仅能单日循环调用保存
 * @backend-debt(BD-127) StmExceptionDaysServiceImpl.java:99-104 按 date 无 ent_id 先删后插，不支持已落库条目删除
 * @security-debt(SEC-123) POST /sm/exceptionDays/save/weekendWorkDay 缺失权限注解
 */
export function saveWeekendWorkDayApi(data: SaveExceptionDayPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/exceptionDays/save/weekendWorkDay', data)
}

/* ------------------------------------------------------------------ 短信配置 */

/**
 * 短信类型字典（custom 自定义字典源 keyCode=smsType，旧 Sms.vue:205，F-002 修复）
 * 路径：GET /custom/dict/getDictValByKeyCode（委托 src/api/sys/dict）
 * @backend-debt(BD-128) 短信类型归入企业自定义字典源 custom/dict，与系统字典 sm/dict 双轨并存（关联 SEC-102）
 */
export function getSmsTypeDictApi(): Promise<DictValueItem[]> {
  return getCustomDictValByKeyCodeApi('smsType')
}

/**
 * 企业所在大区字典（sm 源 keyCode=area，旧 EntEdit.vue:248）
 * 路径：GET /sm/dict/getDictValByKeyCode（委托 src/api/sys/dict）
 * @backend-debt(BD-124) 企业所属大区编码依赖系统字典 keyCode=area（关联 SEC-103）
 */
export function getEntAreaDictApi(): Promise<DictValueItem[]> {
  return getSmDictValByKeyCodeApi('area')
}

/**
 * 分页查询短信配置
 * 路径：GET /sm/sms/page
 * 对照后端 SmsUserController.java:95-98 与 SmSmsUserMapper.xml:20-41
 * @backend-debt(BD-004) 主键 seqId（LI-076 勾选删除唯一标识）与 userId 以 JSON number 下发
 * @backend-debt(BD-128) SmSmsUserMapper.xml:22-28 使用旧式逗号隐式连接与逐行双层标量子查询拼装 smsTypeName
 * @security-debt(SEC-125) SmsUserController.java:95 缺失权限注解
 */
export function pageSmsUserApi(params?: SmsUserPageQueryParams): Promise<PageResult<SmsUserItem>> {
  return http.get<PageResult<SmsUserItem>>('/sm/sms/page', { pageNo: 1, pageSize: 10, ...params })
}

/**
 * 新增短信配置
 * 路径：POST /sm/sms/add
 * 对照后端 SmsUserController.java:45-71（返回 Result.success(seqId)）
 * @backend-debt(BD-004) 返回 64 位雪花主键 seqId
 * @backend-debt(BD-128) SmsUserController.java:47-56 直绑 SmSmsUser（忽略冗余 staffName），重复配置时静默返回旧 seqId
 */
export function addSmsUserApi(data: SmsUserPayload): Promise<SystemEntSavedId> {
  return http.post<SystemEntSavedId>('/sm/sms/add', data)
}

/**
 * 删除短信配置（请求体为 seqId 数组，LI-076：一律以主键 seqId 为唯一标识）
 * 路径：POST /sm/sms/delete
 * 对照后端 SmsUserController.java:80-90（返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-006) 批量删除采用 POST 裸传 seqId 数组
 * @backend-debt(BD-128) SmsUserController.java:83-88 逐条 deleteById 未校验记录所属 entId
 */
export function deleteSmsUserApi(seqIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/sms/delete', seqIds)
}

/**
 * 分页查询可选员工（短信配置选人；默认参数对齐旧 UserGrid.vue:51-58 与 hasMobile=1）
 * 路径：GET /staff/base/page（复用 src/api/staff 既有函数）
 * @backend-debt(BD-128) 复用公共人员分页接口（关联 SEC-150），固定默认 pageSize=5 按需筛选有手机号员工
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
