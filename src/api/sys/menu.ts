/**
 * 系统菜单管理接口（T-0014，/system/menu）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/store/modules/system/menu/index.js:16-45（列表树/详情/增改删）
 * - src/views/system/menu/MenuEdit.vue:101-166（SmMenuPayload 表单全字段）
 * 后端对照：SysMenuController.java:74-135
 */

import { http } from '@/core/http'

/** 菜单类型：1 菜单 / 2 按钮（后端 DictConstant.MenuType） */
export type MenuType = 1 | 2

/** 系统菜单项契约（GET /sm/menu/list 列表行，子节点在 subMenus 字段） */
export interface SmMenuItem {
  menuId: number | string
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
  [key: string]: unknown
}

/** 菜单新增/修改请求体（对齐旧 MenuEdit.vue formData 全字段） */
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
  sort?: number
  isLeaf?: number | string
  state?: number
  [key: string]: unknown
}

/**
 * 查询菜单列表树
 * 路径：GET /sm/menu/list
 */
export function listSmMenuApi(): Promise<SmMenuItem[]> {
  return http.get<SmMenuItem[]>('/sm/menu/list')
}

/**
 * 查询菜单详情
 * 路径：GET /sm/menu/info（后端 SysMenuController.java:82 为 @GetMapping；
 * 旧 store/modules/system/menu/index.js:25 误写为 POST 且页面从未调用，按后端取 GET）
 */
export function getSmMenuApi(menuId: number | string): Promise<SmMenuItem> {
  return http.get<SmMenuItem>('/sm/menu/info', { menuId })
}

/**
 * 新增菜单
 * 路径：POST /sm/menu/add
 */
export function addSmMenuApi(data: SmMenuPayload): Promise<unknown> {
  return http.post('/sm/menu/add', data)
}

/**
 * 修改菜单
 * 路径：POST /sm/menu/update
 */
export function updateSmMenuApi(data: SmMenuPayload): Promise<unknown> {
  return http.post('/sm/menu/update', data)
}

/**
 * 删除菜单
 * 路径：GET /sm/menu/delete
 */
export function deleteSmMenuApi(menuId: number | string): Promise<unknown> {
  return http.get('/sm/menu/delete', { menuId })
}
