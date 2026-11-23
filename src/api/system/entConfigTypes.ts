/**
 * 企业开通、企业菜单分配、地域管理、系统日历与短信配置模块接口类型（T-0063 从 entConfig.ts 拆分）
 * 拆分原因：D18 单文件 400 有效行门禁；由 entConfig.ts 以 export * 重导出，业务侧导入路径不变
 * 对照后端（只读）：
 * - EntController.java:59-68,243-254、SmEnt.java:15-141、SmEntMapper.xml:33-55（entInfo 扩展列）
 * - AreaInfoController.java:41-107、SmAreaInfo.java:12-51
 * - WorkScheduleTimesController.java:24-51、WorkScheduleTimes.java:8-55
 * - ExceptionDaysController.java:52-63、StmExceptionDays.java:9-32
 * - SmsUserController.java:45-98、SmSmsUser.java:9-66、SmSmsUserMapper.xml:20-41（扩展列）
 * - StaffHandler.java:677-742、DefOpenManConfigMapper.xml:15-34
 * 对照旧前端（只读）：src/store/modules/system/open|area|sms、src/views/system/{open,area,calendar,sms_setting}
 */

import type { StaffQueryParams } from '@/api/staff'

/** 企业/地域/短信新增写接口返回的雪花主键或空串兜底类型（对照 BD-004 Long 主键与 BD-001 空串契约） */
export type SystemEntSavedId = number | string

/* ------------------------------------------------------------------ 企业开通 */

/** 企业列表行契约（GET /sm/ent/page，对齐 SmEntMapper.xml:33-55 的 entInfo 查询扩展字段） */
export interface SmEntItem {
  entId: number | string
  fullName?: string
  shortName?: string
  entCode?: string
  area?: number | string
  provinceId?: number | string
  cityId?: number | string
  entAddress?: string
  entIntro?: string
  telPhone?: string
  relaName?: string
  email?: string
  logoId?: number | string
  logoPath?: string
  webSite?: string
  sort?: number | string
  state?: number | string
  /** 大区名称（字典 area 的 value_name） */
  areaName?: string
  /** 省份名称（sm_area_info.area_name） */
  province?: string
  /** 城市名称（sm_area_info.area_name） */
  city?: string
  /** 企业系统管理员账号（sm_user property=2、source=1） */
  entLoginCode?: string
  /** 企业系统管理员用户ID */
  entUserId?: number | string
  /** 企业系统管理员角色ID（sm_role role_type=1） */
  entRoleId?: number | string
  /** 平台侧系统管理员账号（sm_user property=1、source=1） */
  sysLoginCode?: string
  createTime?: string
  deleteMark?: number | string
}

/** 企业分页查询参数（对齐旧 EntGrid.vue:79-87 的 paramData，名称过滤字段为 entName） */
export interface SmEntPageQueryParams {
  pageNo?: number
  pageSize?: number
  entName?: string
  deleteMark?: number
  area?: number | string
  provinceId?: number | string
  cityId?: number | string
  state?: number | string
}

/** 企业新增/修改请求体（对齐 SmEnt.java:15-141 域字段；旧 EntEdit.vue:333-339 原样提交全表单） */
export interface SmEntPayload {
  entId?: number | string
  fullName: string
  shortName: string
  telPhone?: string
  relaName?: string
  email?: string
  area?: number | string
  provinceId?: number | string
  cityId?: number | string
  entAddress?: string
  logoId?: number | string
  logoPath?: string
  webSite?: string
  entIntro?: string
  sort: number
  state: number
}

/** 分配企业管理员账号请求体（后端 EntController.java:59-68 仅读取 entId 与 loginCode） */
export interface AssignEntUserPayload {
  entId: number | string
  loginCode: string
}

/** 重置企业管理员密码请求体（后端 EntController.java:77-81 仅读取 entId） */
export interface ResetEntPwdPayload {
  entId: number | string
}

/** 查询企业管理员菜单树参数（后端 EntController.java:117-122 两者均断言非空） */
export interface ListEntUserMenuParams {
  entId: number | string
  entUserId: number | string
}

/** 企业管理员菜单树节点（后端 MenuNode extends SmMenu，旧 EntMenuConfig.vue:31-44 formtTreeData） */
export interface EntMenuTreeNode {
  menuId: number | string
  menuName: string
  menuCode?: string
  menuIcon?: string
  menuType?: number | string
  menuUrl?: string
  menuDesc?: string
  upperMenuId?: number | string
  perms?: string
  sort?: number | string
  isLeaf?: number | string
  state?: number | string
  /** 后端下发的子菜单 */
  subMenus?: EntMenuTreeNode[]
  /** 是否已授权（EntController.checkChose 置位） */
  checked?: boolean
}

/** 保存企业管理员菜单请求体（menuIds 为逗号拼接字符串） */
export interface SaveEntUserMenuPayload {
  entId: number | string
  entUserId: number | string
  menuIds: string
}

/* ------------------------------------------------------------------ 地域管理 */

/** 地域行契约（GET /sys/area/listProvince 与 /sys/area/listSubArea，对齐 SmAreaInfo.java:12-51） */
export interface AreaItem {
  areaId: number | string
  areaName?: string
  areaCode?: string
  upAreaId?: number | string
  upcode?: string
  /** 地域等级 1:省 2:市 3:区县 */
  areaLevel?: number | string
  sort?: number | string
  state?: number | string
}

/** 地域保存请求体（旧 Area.vue:185-199 与 AreaEdit.vue:214-220 的提交字段） */
export interface AreaSavePayload {
  areaId?: number | string
  areaName: string
  areaCode?: string
  upAreaId?: number | string
  upcode?: string
  areaLevel?: number
  sort: number
  state: number
}

/* ------------------------------------------------------------ 系统工作日历 */

/** 上下班时间行契约（对齐 WorkScheduleTimes.java:8-55） */
export interface WorkScheduleTimesItem {
  seqId?: number | string
  /** 日期范围开始日期（MM-dd） */
  effectiveDate?: string
  /** 日期范围结束日期（MM-dd） */
  endDate?: string
  /** 1 夏令时 2 冬令时 */
  season?: number | string
  morningStartTime?: string
  morningEndTime?: string
  afternoonStartTime?: string
  afternoonEndTime?: string
}

/** 节假日/调休上班行契约（对齐 StmExceptionDays.java:9-32） */
export interface ExceptionDayItem {
  seqId?: number | string
  /** 日期（yyyy-MM-dd） */
  date: string
  /** 日期所在年份 */
  year?: number | string
  /** 0 法定节假日 1 周末补班 */
  flag?: number | string
  /** 备注 */
  note?: string
}

/** 保存节假日/调休上班请求体（后端 ExceptionDaysController.java:52-62 为单对象） */
export interface SaveExceptionDayPayload {
  year?: number | string
  date: string
  note?: string
}

/* ------------------------------------------------------------------ 短信配置 */

/** 短信配置行契约（GET /sm/sms/page，对齐 SmSmsUser.java:9-66 与 SmSmsUserMapper.xml:20-22 扩展字段） */
export interface SmsUserItem {
  /** 主键，勾选与删除唯一标识（LI-076） */
  seqId: number | string
  userId?: number | string
  userName?: string
  smsType?: number | string
  smsTypeName?: string
  orgName?: string
  state?: number | string
  entId?: number | string
  createTime?: string
}

/** 短信配置分页查询参数（对齐旧 Sms.vue:248-252） */
export interface SmsUserPageQueryParams {
  pageNo?: number
  pageSize?: number
  userName?: string
  smsType?: number | string
}

/** 新增短信配置请求体（旧 Sms.vue:396-401 原样提交；staffName 为旧代码冗余保留项） */
export interface SmsUserPayload {
  userId: number | string
  staffName?: string
  smsType: number | string
}

/** 短信配置选人查询参数（对齐旧 processEntrust/UserGrid.vue:51-58 + mobile=1） */
export interface SmsStaffQueryParams extends StaffQueryParams {
  hasMobile?: number
  pageNo?: number
  pageSize?: number
  staffName?: string
}
