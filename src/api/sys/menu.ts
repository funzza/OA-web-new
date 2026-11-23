/**
 * 系统菜单管理接口（T-0014，/system/menu）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/store/modules/system/menu/index.js:16-45（列表树/详情/增改删）
 * - src/views/system/menu/MenuEdit.vue:101-166（SmMenuPayload 表单全字段）
 * 后端对照：SysMenuController.java:74-135
 */

import { http } from '@/core/http'
import type { OaEmptyResult } from '@/types/api'

/** 菜单类型：1 菜单 / 2 按钮（后端 DictConstant.MenuType） */
export type MenuType = 1 | 2

/**
 * 系统菜单项契约（GET /sm/menu/list 列表行，子节点在 subMenus 字段）
 * 字段来源：后端 domain/SmMenu.java 全字段（menuId/menuCode/menuName/menuIcon/menuType/
 * menuUrl/menuDesc/upperMenuId/perms/sort/isLeaf/state），旧 MenuTree.vue:46-57 将其
 * subMenus 归一为 children 供 el-tree 消费
 */
export interface SmMenuItem {
  menuId?: number | string
  menuCode?: string
  menuName?: string
  menuIcon?: string
  menuType?: number | string
  menuUrl?: string
  menuDesc?: string
  upperMenuId?: number | string
  perms?: string
  sort?: number | string
  isLeaf?: number | string
  state?: number | string
  /** 后端下发的子菜单（旧前端 formtTreeData 取其归一为 children） */
  subMenus?: SmMenuItem[]
}

/**
 * el-tree 消费的菜单节点：SmMenuItem 附加 Element Plus 树临时属性
 * children/parent 非后端契约字段，提交前须经 stripMenuTreeProps 剥离
 * （旧 MenuTree.vue:179-183 / OrgTree.vue:245-248 同款处理）
 */
export interface SmMenuTreeNode extends SmMenuItem {
  children?: SmMenuTreeNode[]
  parent?: SmMenuTreeNode | null
}

/** 菜单新增/修改请求体（对齐旧 MenuEdit.vue formData 全字段，@RequestBody SmMenu） */
export interface SmMenuPayload {
  menuId?: number | string
  menuCode?: string
  menuName?: string
  menuIcon?: string
  menuType?: number | string
  menuUrl?: string
  menuDesc?: string
  upperMenuId?: number | string
  perms?: string
  sort?: number | string
  isLeaf?: number | string
  state?: number | string
}

/**
 * 查询菜单列表树
 * 路径：GET /sm/menu/list（SysMenuController.java:74-77）
 * @backend-debt(BD-001) 叶子菜单 subMenus 为 null 时经 Jackson2Object 序列化为 ""，树转换须判 Array.isArray
 * @backend-debt(BD-106) 后端按层级递归执行 N+1 全表查询组装菜单树，无缓存与批量拉取优化
 * @security-debt(SEC-101) 接口缺失 @RequiresPermissions 注解，低权限登录账号可枚举全站后台路由与权限码
 */
export function listSmMenuApi(): Promise<SmMenuItem[]> {
  return http.get<SmMenuItem[]>('/sm/menu/list')
}

/**
 * 查询菜单详情
 * 路径：GET /sm/menu/info（后端 SysMenuController.java:82-85 为 @GetMapping；
 * 旧 store/modules/system/menu/index.js:25 误写为 POST 且页面从未调用，按后端取 GET）
 * @backend-debt(BD-001) 可空字符串与上级属性在 null 时序列化为 ""
 * @backend-debt(BD-106) 旧前端与后端 HTTP 动词曾存在失配，新前端统一按后端真实 GET 契约收口
 * @security-debt(SEC-101) 菜单单条详情接口缺失 @RequiresPermissions 权限注解
 */
export function getSmMenuApi(menuId: number | string): Promise<SmMenuItem> {
  return http.get<SmMenuItem>('/sm/menu/info', { menuId })
}

/**
 * 新增菜单
 * 路径：POST /sm/menu/add（SysMenuController.java:91-98，SmMenuServiceImpl.java:41-66）
 * @backend-debt(BD-004) 返回新生成的 64 位雪花主键 menuId（JSON number）
 * @backend-debt(BD-007) 新增返回主键、修改/删除返回空串，写接口统一收口为 OaEmptyResult
 * @backend-debt(BD-106) 入参直绑持久化实体 SmMenu，且 verifyForm 在上级菜单不存在时直接触发 NPE
 */
export function addSmMenuApi(data: SmMenuPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/menu/add', data)
}

/**
 * 修改菜单
 * 路径：POST /sm/menu/update（SysMenuController.java:104-114）
 * @backend-debt(BD-001) 无参 Result.success() 经 Jackson2Object 序列化为 data: ""
 * @backend-debt(BD-007) 写操作空响应统一收敛为 OaEmptyResult
 * @backend-debt(BD-106) 入参直绑 SmMenu 实体，前端提交前必须通过 stripMenuTreeProps 剥离树临时属性
 */
export function updateSmMenuApi(data: SmMenuPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/sm/menu/update', data)
}

/**
 * 删除菜单
 * 路径：GET /sm/menu/delete（SysMenuController.java:120-135，SmMenuServiceImpl.java:98-112）
 * @backend-debt(BD-001) 无参 Result.success() 序列化为 data: ""
 * @backend-debt(BD-006) 物理删除系统菜单写操作误用幂等 GET 方法
 * @backend-debt(BD-007) 写操作空响应统一收敛为 OaEmptyResult
 * @backend-debt(BD-106) 后端在无事务保护下物理硬删菜单并循环逐条删角色关联，且漏清 sm_user_menu 孤儿授权
 */
export function deleteSmMenuApi(menuId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/sm/menu/delete', { menuId })
}
