/**
 * 系统用户模块接口
 * 对照旧前端：src/store/modules/system/user/index.js:18-87、src/views/system/user/UserGrid.vue:112-119,309-340
 * 后端对照：SysUserController.java:54-398
 */

import { http } from '@/core/http'
import type { OaEmptyResult, PageResult } from '@/types/api'

/**
 * 系统用户项契约
 * 对照后端：SysUserController.java:54-57（GET /sm/user/page 返回 PageInfo<SmUserExtend>）、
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
 * 路径：GET /sm/user/page（SysUserController.java:54-57，SmUserServiceImpl.java:218-243）
 * @backend-debt(BD-001) 用户扩展行可空数值与时间列在 null 时经 Jackson2Object 序列化为 ""
 * @backend-debt(BD-005) 入参采用 Map<String, String> 裸调 Integer.parseInt 解析页码
 * @backend-debt(BD-104) 底层 SmUserMapper.xml 存在右表 sm_ent 的 WHERE ent_id 过滤退化风险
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
 * 路径：POST /sm/user/add（SysUserController.java:192-200，关联 SEC-121）
 * @backend-debt(BD-004) 返回新生成的 64 位雪花主键 userId（JSON number）
 * @backend-debt(BD-007) 新增返回主键而修改/状态操作返回空串，统一以 OaEmptyResult 收口
 * @backend-debt(BD-104) 后端直绑持久化实体 SmUser，未隔离只读控制列，前端严格白名单构造 SaveUserPayload
 * @security-debt(SEC-067) 新建账号默认口令常量固定且采用伪随机静态盐值与单轮快速 SHA-256 哈希
 */
export function addUserApi(data: SaveUserPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/user/add', data)
}

/**
 * 修改系统用户
 * 路径：POST /sm/user/update（SysUserController.java:206-230，关联 SEC-121）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-007) 写操作空响应统一收敛为 OaEmptyResult
 * @backend-debt(BD-104) 入参直绑 SmUser 实体且 findById(userId) 未校验目标用户是否归属当前租户 entId
 * @security-debt(SEC-067) 若传入密码则复用原固定盐值重算单轮哈希，从不轮换盐值
 */
export function updateUserApi(data: SaveUserPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/user/update', data)
}

/**
 * 删除用户（单行与批量共用）
 * 路径：GET /sm/user/delete（SysUserController.java:372-398，关联 SEC-121）
 * @param userIds 单个 ID 或英文逗号拼接的多个 ID
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 批量逻辑删除用户写操作误用 GET 查询串逗号拼接 ID
 * @backend-debt(BD-007) 写操作空响应统一收敛为 OaEmptyResult
 * @backend-debt(BD-014) 后端第 383、388 行校验待办流程与超管禁删时漏写 return 关键字（LI-058），前端须前置拦截
 * @backend-debt(BD-103) 删除操作未校验目标账号所属 entId，且与其他批量 POST 数组接口协议割裂
 * @security-debt(SEC-048) 删除用户后未同步清理 sm_user_token 表活跃令牌，存量会话在过期前仍可访问接口
 */
export function deleteUserApi(userIds: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/sm/user/delete', { userIds })
}

/**
 * 启用单行用户
 * 路径：GET /sm/user/enableUser（SysUserController.java:236-248，关联 SEC-121）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 修改用户启用状态写操作误用幂等 GET 方法
 * @backend-debt(BD-007) 写操作空响应统一收敛为 OaEmptyResult
 * @backend-debt(BD-103) 单行启用走 GET 且未验 entId，批量启用走 POST 验 entId，同域契约分裂
 * @security-debt(SEC-048) 状态变更与会话令牌表解耦，依赖鉴权层实时校验账号状态
 */
export function enableUserApi(userId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/sm/user/enableUser', { userId })
}

/**
 * 停用单行用户
 * 路径：GET /sm/user/disableUser（SysUserController.java:270-282，关联 SEC-121）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 修改用户停用状态写操作误用幂等 GET 方法
 * @backend-debt(BD-007) 写操作空响应统一收敛为 OaEmptyResult
 * @backend-debt(BD-103) 单行停用直接按主键 findById 更新，缺失租户 entId 归属校验
 * @security-debt(SEC-048) 停用账号后未吊销 sm_user_token 活跃会话且 OAuth2Realm 未二次核验 state
 */
export function disableUserApi(userId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/sm/user/disableUser', { userId })
}

/**
 * 锁定单行用户
 * 路径：GET /sm/user/lockUser（SysUserController.java:304-316，关联 SEC-121）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 锁定用户状态写操作误用幂等 GET 方法
 * @backend-debt(BD-007) 写操作空响应统一收敛为 OaEmptyResult
 * @backend-debt(BD-103) 单行锁定未校验目标用户 entId，与批量锁定契约不一致
 * @security-debt(SEC-048) 锁定账号后未清理已签发的存量登录令牌
 */
export function lockUserApi(userId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/sm/user/lockUser', { userId })
}

/**
 * 解锁单行用户
 * 路径：GET /sm/user/unlockUser（SysUserController.java:338-350，关联 SEC-121）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 解锁用户状态写操作误用幂等 GET 方法
 * @backend-debt(BD-007) 写操作空响应统一收敛为 OaEmptyResult
 * @backend-debt(BD-103) 解锁时仅置 lockState 未同步清零错误密码计数 currLoginTimes，且未校验 entId
 * @security-debt(SEC-048) 认证状态与锁定计数字段缺少统一原子状态机维护
 */
export function unlockUserApi(userId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/sm/user/unlockUser', { userId })
}

/**
 * 重置单行用户密码为默认初始口令
 * 路径：GET /sm/user/resetPwd（SysUserController.java:134-153，关联 SEC-121）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 重置用户口令高敏写操作误用幂等 GET 方法
 * @backend-debt(BD-007) 写操作空响应统一收敛为 OaEmptyResult
 * @backend-debt(BD-103) 单行重置直接 findById 未核验目标账号所属租户 entId
 * @security-debt(SEC-048) 重置口令后未销毁目标账号存量活跃 Token
 * @security-debt(SEC-067) 重置为固定弱口令常量且沿用旧盐值不轮换
 */
export function resetPwdApi(userId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/sm/user/resetPwd', { userId })
}

/**
 * 批量重置密码
 * 路径：POST /sm/user/resetPwdBatch（SysUserController.java:159-169，SmUserServiceImpl.java:72-89）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写操作空响应统一收敛为 OaEmptyResult
 * @backend-debt(BD-103) 批量重置漏将 chgPwdTime 重置为纪元初始值，导致 90 天内改过密的用户重置后不触发强改提示
 * @security-debt(SEC-048) 批量重置口令后未批量吊销目标用户已签发会话令牌
 * @security-debt(SEC-067) 批量重置统一写入固定默认弱口令且不轮换密码盐值
 */
export function resetPwdBatchApi(userIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/user/resetPwdBatch', userIds)
}

/**
 * 批量启用用户
 * 路径：POST /sm/user/enableUserBatch（SysUserController.java:254-264）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写操作空响应统一收敛为 OaEmptyResult
 * @backend-debt(BD-103) 接收裸主键 JSON 数组而非结构化命令 DTO，与单行 GET 端点风格分裂
 * @security-debt(SEC-048) 批量状态变更与认证会话缓存未建立联动机制
 */
export function enableUserBatchApi(userIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/user/enableUserBatch', userIds)
}

/**
 * 批量停用用户
 * 路径：POST /sm/user/disableUserBatch（SysUserController.java:288-298）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写操作空响应统一收敛为 OaEmptyResult
 * @backend-debt(BD-103) 接收裸主键 JSON 数组，与单行 GET 端点风格分裂
 * @security-debt(SEC-048) 批量停用后未同步清理 sm_user_token 表对应在线令牌
 */
export function disableUserBatchApi(userIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/user/disableUserBatch', userIds)
}

/**
 * 批量锁定用户
 * 路径：POST /sm/user/lockUserBatch（SysUserController.java:322-332）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写操作空响应统一收敛为 OaEmptyResult
 * @backend-debt(BD-103) 接收裸主键 JSON 数组，与单行 GET 端点风格分裂
 * @security-debt(SEC-048) 批量锁定后未同步吊销被锁账号的存量活跃会话令牌
 */
export function lockUserBatchApi(userIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/user/lockUserBatch', userIds)
}

/**
 * 批量解锁用户
 * 路径：POST /sm/user/unlockUserBatch（SysUserController.java:356-366）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写操作空响应统一收敛为 OaEmptyResult
 * @backend-debt(BD-103) 批量解锁 SQL 仅更新 lock_state 未重置 curr_login_times，下次输错 1 次即再次锁死
 * @security-debt(SEC-048) 锁定状态与失败计数缺乏统一事务重置
 */
export function unlockUserBatchApi(userIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/user/unlockUserBatch', userIds)
}

/**
 * 修改当前用户登录密码
 * 路径：POST /sm/user/modPasswd（SysUserController.java:102-128）
 * @param params oldPwd 与 newPwd（均为 32 位小写 MD5 摘要）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-007) 写操作空响应统一收敛为 OaEmptyResult
 * @backend-debt(BD-104) 入参采用弱类型 Map<String, String> 接收预哈希字符串，服务端无法校验明文密码复杂度
 * @security-debt(SEC-048) 服务端改密后未主动吊销旧 Token，依赖前端改密成功后主动调用 logout
 * @security-debt(SEC-067) 采用客户端预 MD5 + 服务端单轮 SHA-256 且不轮换静态盐值（LI-066）
 * @security-debt(SEC-104) 接口无原密码暴力试错速率限制，前端强制校验不少于 8 位多字符集复杂度
 */
export function modPasswdApi(params: { oldPwd: string; newPwd: string }): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/user/modPasswd', params)
}

/**
 * 上传并更新当前用户头像
 * 路径：GET /sm/user/uploadAvatar（SysUserController.java:80-93）
 * @param avatarId 附件文件 ID
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 更新当前用户头像绑定写库操作误用幂等 GET 方法（LI-067）
 * @backend-debt(BD-007) 写操作空响应统一收敛为 OaEmptyResult
 * @backend-debt(BD-104) 先调 /upload 上传再调 GET 绑定 avatarId 两步非原子，且不清理历史旧头像文件
 * @security-debt(SEC-104) 后端未校验 avatarId 对应附件的上传归属人与安全图片 MIME 类型，前端先行限制位图格式
 */
export function uploadUserAvatarApi(avatarId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/sm/user/uploadAvatar', { avatarId })
}
