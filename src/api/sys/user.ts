/**
 * 系统用户模块接口
 * 对照旧前端：src/store/modules/system/user/index.js:18-87、src/views/system/user/UserGrid.vue:112-119,309-340
 * 后端对照：SysUserController.java:54-398
 */

import { http } from '@/core/http'
import type { PageResult } from '@/types/api'

/**
 * 系统用户项契约
 * 对照后端：SmUserController.java:54-57（GET /sm/user/page 返回 PageInfo<SmUserExtend>）、
 * SmUserServiceImpl.java:218-243（pageUser）、SmUserMapper.xml:84-120（userInfo 查询列）、
 * dto/SmUserExtend.java:13-93（staffName/orgName/mobile 等扩展字段）
 */
export interface SystemUserItem {
  userId: number | string
  staffId?: number | string
  userName: string
  loginCode: string
  userType?: number | string
  orgId?: number | string
  orgName?: string
  entId?: number | string
  lockState?: number | string
  state?: number | string
  createTime?: string
  loginTimes?: number
  lastTime?: string
  /** 员工姓名（def_staff_base.staff_name，IFNULL 兜底空串） */
  staffName?: string
  /** 机构编码（sm_org.org_code） */
  orgCode?: string
  /** 企业名称（IFNULL(full_name, short_name)） */
  entName?: string
  /** 企业简称 */
  entShortName?: string
  /** 企业编码 */
  entCode?: string
  /** 手机（def_staff_base.mobile） */
  mobile?: string
  /** 邮箱（def_staff_base.email） */
  email?: string
  /** 岗位名称（def_station_info.full_name） */
  stationName?: string
  /** 是否在线 1 在线 0 离线（stm_user_online 计数推导） */
  online?: number | string
  /** 是否已赋权限 1 是 0 否（sm_user_menu 存在性推导） */
  hasAuth?: number | string
  /** 是否超级管理员 1 是 0 否（user_id=1 或 login_code like 'sys%' 推导） */
  isAdmin?: number | string
}

/**
 * 分页查询系统用户请求参数契约
 * 对照后端：SmUserMapper.xml:124-169（findUser 动态条件：entId/loginName/state/deleteMark/
 * orgId/isOnLine/hasAuth/keyword，服务端自动附带 currUserId 与 property=2）
 */
export interface UserPageQueryParams {
  loginName?: string
  keyword?: string
  state?: string | number | null
  entId?: string | number
  deleteMark?: number
  orgId?: string | number
  isOnLine?: string | number
  hasAuth?: number
  pageNo?: number
  pageSize?: number
}

/**
 * 保存/更新系统用户请求体契约
 * 对照后端：SysUserController.java:192-200（POST /sm/user/add，@RequestBody SmUser）、
 * :206-230（POST /sm/user/update，仅读 userId/loginCode/loginPwd/userType/state）；
 * 旧前端 UserEdit.vue:193-198 原样提交表单全字段
 */
export interface SaveUserPayload {
  userId?: number | string
  staffId: number | string
  userName: string
  userType: number | string
  loginCode: string
  state?: number
}

/**
 * 分页查询系统用户
 * 路径：GET /sm/user/page
 */
export function pageUserApi(params?: UserPageQueryParams): Promise<PageResult<SystemUserItem>> {
  const defaultParams: UserPageQueryParams = {
    entId: '',
    deleteMark: 0,
    pageNo: 1,
    pageSize: 10,
    ...params
  }
  return http.get<PageResult<SystemUserItem>>('/sm/user/page', defaultParams)
}

/**
 * 新增系统用户
 * 路径：POST /sm/user/add
 */
export function addUserApi(data: SaveUserPayload): Promise<unknown> {
  return http.post('/sm/user/add', data)
}

/**
 * 修改系统用户
 * 路径：POST /sm/user/update
 */
export function updateUserApi(data: SaveUserPayload): Promise<unknown> {
  return http.post('/sm/user/update', data)
}

/**
 * 删除用户（单行与批量共用）
 * 路径：GET /sm/user/delete
 * @param userIds 单个 ID 或英文逗号拼接的多个 ID
 */
export function deleteUserApi(userIds: number | string): Promise<unknown> {
  return http.get('/sm/user/delete', { userIds })
}

/**
 * 启用单行用户
 * 路径：GET /sm/user/enableUser
 */
export function enableUserApi(userId: number | string): Promise<unknown> {
  return http.get('/sm/user/enableUser', { userId })
}

/**
 * 停用单行用户
 * 路径：GET /sm/user/disableUser
 */
export function disableUserApi(userId: number | string): Promise<unknown> {
  return http.get('/sm/user/disableUser', { userId })
}

/**
 * 锁定单行用户
 * 路径：GET /sm/user/lockUser
 */
export function lockUserApi(userId: number | string): Promise<unknown> {
  return http.get('/sm/user/lockUser', { userId })
}

/**
 * 解锁单行用户
 * 路径：GET /sm/user/unlockUser
 */
export function unlockUserApi(userId: number | string): Promise<unknown> {
  return http.get('/sm/user/unlockUser', { userId })
}

/**
 * 重置单行用户密码为 000000
 * 路径：GET /sm/user/resetPwd
 */
export function resetPwdApi(userId: number | string): Promise<unknown> {
  return http.get('/sm/user/resetPwd', { userId })
}

/**
 * 批量重置密码
 * 路径：POST /sm/user/resetPwdBatch
 */
export function resetPwdBatchApi(userIds: Array<number | string>): Promise<unknown> {
  return http.post('/sm/user/resetPwdBatch', userIds)
}

/**
 * 批量启用用户
 * 路径：POST /sm/user/enableUserBatch
 */
export function enableUserBatchApi(userIds: Array<number | string>): Promise<unknown> {
  return http.post('/sm/user/enableUserBatch', userIds)
}

/**
 * 批量停用用户
 * 路径：POST /sm/user/disableUserBatch
 */
export function disableUserBatchApi(userIds: Array<number | string>): Promise<unknown> {
  return http.post('/sm/user/disableUserBatch', userIds)
}

/**
 * 批量锁定用户
 * 路径：POST /sm/user/lockUserBatch
 */
export function lockUserBatchApi(userIds: Array<number | string>): Promise<unknown> {
  return http.post('/sm/user/lockUserBatch', userIds)
}

/**
 * 批量解锁用户
 * 路径：POST /sm/user/unlockUserBatch
 */
export function unlockUserBatchApi(userIds: Array<number | string>): Promise<unknown> {
  return http.post('/sm/user/unlockUserBatch', userIds)
}

/**
 * 修改当前用户登录密码
 * 路径：POST /sm/user/modPasswd
 * @param params oldPwd 与 newPwd（均为 32 位小写 MD5 摘要）
 */
export function modPasswdApi(params: { oldPwd: string; newPwd: string }): Promise<unknown> {
  return http.post('/sm/user/modPasswd', params)
}

/**
 * 上传并更新当前用户头像
 * 路径：GET /sm/user/uploadAvatar
 * @param avatarId 附件文件 ID
 */
export function uploadUserAvatarApi(avatarId: number | string): Promise<unknown> {
  return http.get('/sm/user/uploadAvatar', { avatarId })
}
