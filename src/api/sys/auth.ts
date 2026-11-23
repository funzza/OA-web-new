/**
 * 系统认证与基础鉴权接口函数
 * 来源后端：SysLoginController.java, SysUserController.java, SysMenuController.java
 * 来源旧前端：src/store/modules/frame/auth/index.js
 */

import { http, type OaRequestOptions } from '@/core/http'
import type {
  LoginParams,
  LoginResult,
  LoginTokenData,
  MenuNode,
  NavData,
  SelectJobLoginParams,
  StaffPartTimeJob,
  SwitchJobParams,
  UserInfo
} from './types'

/**
 * 用户登录
 * 后端：SysLoginController.java:152-211 (@PostMapping("/login"))
 * 旧前端：src/store/modules/frame/auth/index.js:22
 * LI-049：当账号存在兼职岗位时返回 List<StaffPartTimeDto> 数组
 * @backend-debt(BD-007) 单岗返回 Token 对象、多兼职岗位返回 StaffPartTimeDto[] 多态顶层结构
 * @backend-debt(BD-041) sm_user_token 以 userId 为单主键覆盖互踢，且额外下发孤儿 jwtToken
 * @backend-debt(BD-101) 多岗位登录首步未签发预认证票据，与第二阶段选岗接口缺乏服务端状态绑定
 * @security-debt(SEC-046) 后端 loginPwd 判空缺少 else 分支，空口令请求会跳过密码校验
 * @security-debt(SEC-047) 后端在验密与状态检查前抢先落库绑定 wxMinOpenId
 * @security-debt(SEC-048) 初始口令或 90 天超期口令仍签发完整有效期会话令牌且后端零接口限制
 * @security-debt(SEC-049) 图形验证码生成后零比对、错误文案可枚举账号且连续 5 次永久锁号无频控
 */
export function loginApi(params: LoginParams): Promise<LoginResult> {
  return http.post<LoginResult>('/sm/login', params)
}

/**
 * 兼职多岗位选岗登录
 * 后端：SysLoginController.java:214-235 (@PostMapping("/selectJobLogin"))
 * LI-049 补齐接通
 * @backend-debt(BD-041) 选岗后覆盖写入单主键 sm_user_token 表，踢下线同账号其他终端会话
 * @backend-debt(BD-101) 选岗阶段脱离首步口令验证上下文，直接按请求体 loginCode 签发令牌
 * @security-debt(SEC-045) 后端在 ShiroConfig 中将该端点设为 anon 且未校验预认证票据与锁定状态
 */
export function selectJobLoginApi(params: SelectJobLoginParams): Promise<LoginTokenData> {
  return http.post<LoginTokenData>('/sm/selectJobLogin', params)
}

/**
 * 切换兼职岗位
 * 后端：SysLoginController.java:366-391 (@PostMapping("/switchPartTimeJob"))
 * LI-049 补齐接通
 * @backend-debt(BD-007) 切往相同岗位时返回无参 Result.success() 空串，切往不同岗位时返回新 Token 对象
 * @backend-debt(BD-041) 切岗先销毁当前用户单活会话再重发令牌，阻断多窗口平滑并存
 * @backend-debt(BD-101) 依赖客户端外传 loginCode 定位目标用户而非从已认证主体安全提取
 * @security-debt(SEC-045) 后端在 ShiroConfig 中将该端点设为 anon 免登暴露，可被匿名请求重置计数并换取令牌
 */
export function switchPartTimeJobApi(params: SwitchJobParams): Promise<LoginTokenData | void> {
  return http.post<LoginTokenData | void>('/sm/switchPartTimeJob', params)
}

/**
 * 退出登录
 * 后端：SysLoginController.java:243-251 (@PostMapping("/logout"))
 * 旧前端：src/store/modules/frame/auth/index.js:65
 * @backend-debt(BD-007) 登出成功返回无参 Result.success()（网络层为空串 ""）
 * @backend-debt(BD-102) 后端使用 logger.error 级别打印正常退出日志且登出不联动清理周边 SSO 会话
 */
export function logoutApi(showError: boolean = false): Promise<void> {
  return http.post<void>('/sm/logout', null, { showError })
}

/**
 * 服务端会话存活检查
 * 后端：SysLoginController.java:258-271 (@GetMapping("/checkLogin"))
 * 旧前端：src/store/modules/frame/auth/index.js:54
 * @backend-debt(BD-002) 会话失效时被前置过滤器拦截返回 HTTP 200 + code=1，而非标准 HTTP 401
 * @backend-debt(BD-102) 控制器设计未登录返 false，但因落入 /**=oauth2 过滤链实际在未登录时抛 code=1
 * @security-debt(SEC-051) 关联 OAuth2Realm 在令牌失效时向服务端错误日志输出完整明文 accessToken
 */
export function checkLoginApi(): Promise<boolean> {
  return http.get<boolean>('/sm/checkLogin', undefined, {
    showError: false
  })
}

/**
 * 获取当前登录用户信息
 * 后端：SysUserController.java:62-71 (@GetMapping("/getCurrUser"))
 * 旧前端：src/store/modules/frame/auth/index.js:75
 * @backend-debt(BD-001) 用户包装类可空字段（如 loginTimes/avatarId/logoId）经 Jackson2Object 序列化为 ""
 * @backend-debt(BD-104) 直接返回继承持久化实体 SmUser 的宽对象 SmUserExtend 而非裁剪视图 DTO
 * @security-debt(SEC-100) SmUser 未标 @JsonIgnore 导致密码盐值 salt 等非展示属性随当前用户响应裸返
 */
export function getCurrUserApi(options?: OaRequestOptions): Promise<UserInfo> {
  return options
    ? http.get<UserInfo>('/sm/user/getCurrUser', undefined, options)
    : http.get<UserInfo>('/sm/user/getCurrUser')
}

/**
 * 递归把非数组的 subMenus（真机实测叶子节点为空字符串 ""，也可能为 null）归一为 []
 * 对齐旧前端 src/containers/Full.vue:29 的 `item.subMenus || []`（LI-053）
 * 入参为 unknown：响应可能整体不是数组（旧 store 未做防护），此处统一收敛为 []
 */
export function normalizeMenuNodes(nodes: unknown): MenuNode[] {
  if (!Array.isArray(nodes)) {
    return []
  }
  return nodes.map((node: unknown) => normalizeMenuNode(node))
}

/** 单个菜单节点归一：透传除 subMenus 外的全部字段，subMenus 递归归一为数组 */
function normalizeMenuNode(node: unknown): MenuNode {
  const item = (node ?? {}) as MenuNode
  return {
    ...item,
    subMenus: normalizeMenuNodes(item.subMenus)
  }
}

/**
 * 获取当前用户菜单树与权限码列表
 * 后端：SysMenuController.java:43-69 (@GetMapping("/nav"))
 * 旧前端：src/store/modules/frame/auth/index.js:83
 * LI-053：返回前归一 subMenus，调用方可放心按数组使用
 * @backend-debt(BD-001) 叶子菜单节点 subMenus 为 null 时被序列化为空串 ""，需在防腐层递归归一为 []
 * @backend-debt(BD-100) 后端 nav() 使用 userName.matches(".*管理员.*") 姓名子串硬编码分流菜单与权限来源
 * @security-debt(SEC-101) 菜单权限体系依赖脆弱角色/姓名分支，前端维持路由白名单与权限码双重校验
 */
export async function getNavMenuApi(options?: OaRequestOptions): Promise<NavData> {
  const nav = options
    ? await http.get<NavData>('/sm/menu/nav', undefined, options)
    : await http.get<NavData>('/sm/menu/nav')
  if (!nav || typeof nav !== 'object') {
    return nav
  }
  return { ...nav, menus: normalizeMenuNodes(nav.menus) }
}

/**
 * 获取当前登录用户可选兼职岗位列表
 * 后端：SysUserController.java:607-610 (@GetMapping("/availablePartTimeJobs"))
 * 旧前端：src/components/Sidebar/Sidebar.vue:265
 * @backend-debt(BD-101) 无可选兼职岗位时 getUserSelectablePartTimeJobs 返回 null（序列化为 ""）而非空数组
 */
export async function getAvailablePartTimeJobsApi(): Promise<StaffPartTimeJob[]> {
  const res = await http.get<StaffPartTimeJob[] | '' | null>('/sm/user/availablePartTimeJobs')
  return Array.isArray(res) ? res : []
}
