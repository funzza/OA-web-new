/**
 * 系统菜单管理纯函数（任务卡 T-0014 §4.1(2)）
 * 全部为无副作用纯函数，供视图与弹窗复用，便于单测
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * - src/views/system/menu/MenuTree.vue:46-57（formtTreeData 树归一）、87-94（虚拟根）、
 *   136-138（尚未配置标题）、177-184（回填前剥离树属性）、212-214（搜索）、
 *   219-225（节点点击选中）、232-234（upperMenuId 归算）、247（失败提示笔误）
 * - src/views/system/menu/MenuEdit.vue:101-166（表单默认值与 ruleTexts 校验规则）
 */

import type { SmMenuItem, SmMenuPayload, SmMenuTreeNode } from '@/api/sys/menu'
import {
  MENU_ICON_BUTTON,
  MENU_ICON_DEFAULT,
  MENU_ROOT_ID,
  MENU_SORT_DEFAULT,
  MENU_URL_DEFAULT,
  type MenuFormModel,
  type MenuTreeNodeView
} from '../types'

// 表单模型与树节点类型自 types 再导出，供弹窗/视图/单测按菜单模块统一引用
export type { MenuFormModel, MenuTreeNodeView } from '../types'

/** 菜单保存上下文：添加方式与添加子级时的上级菜单 */
export interface MenuSaveContext {
  addType: 'top' | 'sub' | 'edit'
  selectedMenu?: SmMenuItem | null
}

/** 表单校验结果 */
export interface MenuFormCheckResult {
  isOk: boolean
  error: string
}

/**
 * 非空判据（兼作类型窄化）：排除 undefined / null / 空串
 * 后端 Jackson2Object 全局把 null 序列化为 ""，空串不得裸转 0（菜单树中 0 代表顶级虚拟根）
 */
function isProvided(value: unknown): value is string | number | boolean {
  if (value === undefined || value === null || value === '') return false
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
}

/**
 * 枚举/数值字段归一：非空值转有限 number，空值或非有限值回落 fallback
 * 后端 Jackson2Object 全局把 null 序列化为 ""，严禁裸 Number('') 变 0——
 * 旧 MenuEdit.vue:126-127 menuType 初值为字符串 '1'（依赖 bootstrap-vue 宽松相等），
 * Element Plus el-select 为严格相等，须归一为 number 才能命中 MENU_TYPE_OPTIONS 数值项
 */
function toEnumNumber(value: unknown, fallback: number): number {
  if (value === '' || value === null || value === undefined) return fallback
  const num = Number(value)
  return Number.isFinite(num) ? num : fallback
}

/**
 * 状态列判据归一（铁律四：后端 Jackson null -> ""）
 * 空形态（""/null/undefined）与非有限值 → null；有限数字 → number
 * 供视图与单测复用，避免裸 Number("") === 0 把空值误判为「无效」
 */
export function toStateFlag(value: unknown): number | null {
  if (value === '' || value === null || value === undefined) return null
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

/** 新增菜单默认表单（对照旧 MenuEdit.vue:101-166 formData 初值） */
export function createMenuForm(): MenuFormModel {
  return {
    menuId: undefined,
    menuCode: '',
    menuName: '',
    menuIcon: MENU_ICON_DEFAULT,
    menuType: 1,
    menuUrl: MENU_URL_DEFAULT,
    menuDesc: '',
    upperMenuId: -1,
    perms: '',
    sort: MENU_SORT_DEFAULT,
    isLeaf: 1,
    state: true
  }
}

/**
 * 编辑回填表单（旧 MenuEdit.vue:220-246 loadFormFieldData）
 * 以新增默认值为基线全量重置（铁律五：可选主键置 undefined，不残留上一条记录 menuId），
 * 再按行数据逐字段窄化写入；数值/枚举字段显式判空（铁律四：后端 Jackson 把 null
 * 序列化为 ""，空串不得裸转 0——菜单树中 0 代表顶级虚拟根）
 */
export function fillMenuForm(row?: SmMenuItem | null): MenuFormModel {
  const form = createMenuForm()
  if (!row) return form
  if (isProvided(row.menuId)) {
    form.menuId = row.menuId
  }
  form.menuCode = row.menuCode ?? ''
  form.menuName = row.menuName ?? ''
  form.menuIcon = row.menuIcon ?? ''
  // 非空 menuType 归一为有限 number（空值/非有限回落 1），与 MENU_TYPE_OPTIONS 数值严格相等
  form.menuType = toEnumNumber(row.menuType, 1)
  form.menuUrl = row.menuUrl ?? MENU_URL_DEFAULT
  form.menuDesc = row.menuDesc ?? ''
  form.upperMenuId = isProvided(row.upperMenuId) ? row.upperMenuId : -1
  form.perms = row.perms ?? ''
  form.sort = isProvided(row.sort) ? row.sort : MENU_SORT_DEFAULT
  form.isLeaf = isProvided(row.isLeaf) ? row.isLeaf : 1
  form.state = isProvided(row.state) ? Number(row.state) === 1 : true
  return form
}

/**
 * 把后端菜单列表归一为 el-tree 数据并挂载虚拟根
 * 对照旧 MenuTree.vue:46-57（title/children/expanded 归一）与 87-94,136-138（虚拟根标题）
 * LI-070：虚拟根 ID 固定为 'rootid'（旧 MenuTree.vue:90 treeData 初值；
 * 旧 tpl:287 误写 'rootId' 大小写不匹配恒为真，此处以 isRealMenuNode 判定规避）
 */
export function formatMenuTree(list: SmMenuItem[] | undefined | null): MenuTreeNodeView[] {
  const children = toMenuNodes(list, true)
  return [
    {
      id: MENU_ROOT_ID,
      menuId: undefined,
      menuName: '系统菜单',
      title: children.length ? '系统菜单' : '系统菜单【尚未配置】',
      children,
      expanded: true
    }
  ]
}

/** 递归归一：subMenus → children、title = menuName；仅顶层 expanded 为 true */
function toMenuNodes(list: SmMenuItem[] | undefined | null, expanded: boolean): MenuTreeNodeView[] {
  if (!Array.isArray(list)) return []
  return list.map((item) => ({
    ...item,
    id: item.menuId,
    menuId: item.menuId,
    menuName: item.menuName ?? '',
    title: item.menuName ?? '',
    menuIcon: item.menuIcon,
    menuType: item.menuType,
    state: item.state,
    children: toMenuNodes(item.subMenus, false),
    expanded
  }))
}

/**
 * 按菜单名称过滤树（大小写不敏感）：保留命中节点及其祖先链，命中节点打 searched 标记
 * 关键字为空时原样返回（对照旧 MenuTree.vue:212-214 searchNodes 语义）
 */
export function filterMenuTree(nodes: MenuTreeNodeView[], keyword: string): MenuTreeNodeView[] {
  const kw = String(keyword ?? '').trim()
  if (!kw) return nodes
  const lowerKw = kw.toLowerCase()
  const walk = (list: MenuTreeNodeView[]): MenuTreeNodeView[] =>
    list.reduce<MenuTreeNodeView[]>((acc, node) => {
      const children = walk(Array.isArray(node.children) ? node.children : [])
      const hit = String(node.menuName ?? '')
        .toLowerCase()
        .includes(lowerKw)
      if (hit || children.length > 0) {
        acc.push({ ...node, searched: hit, children, expanded: true })
      }
      return acc
    }, [])
  return walk(nodes)
}

/** 是否为真实菜单节点（虚拟根无 menuId，对照旧 MenuTree.vue:220） */
export function isRealMenuNode(node: MenuTreeNodeView | null | undefined): boolean {
  return Boolean(node?.menuId)
}

/**
 * 菜单表单校验（对照旧 MenuEdit.vue:101-166 ruleTexts）
 * 顺序：名称 → 编码 → 类型 → URL → 排序（空 → 无效的数字；非有限数字或负数 → 大于等于0的数字）
 */
export function validateMenuForm(form: MenuFormModel): MenuFormCheckResult {
  if (!form || !String(form.menuName ?? '').trim()) {
    return { isOk: false, error: '名称不能为空' }
  }
  if (!String(form.menuCode ?? '').trim()) {
    return { isOk: false, error: '编码不能为空' }
  }
  if (form.menuType === '' || form.menuType === null || form.menuType === undefined) {
    return { isOk: false, error: '类型不能为空' }
  }
  if (!String(form.menuUrl ?? '').trim()) {
    return { isOk: false, error: '菜单URL不能为空' }
  }
  if (form.sort === '' || form.sort === null || form.sort === undefined) {
    return { isOk: false, error: '无效的数字' }
  }
  const sortNum = Number(form.sort)
  if (!Number.isFinite(sortNum) || sortNum < 0) {
    return { isOk: false, error: '大于等于0的数字' }
  }
  return { isOk: true, error: '' }
}

/**
 * 剥离树结构临时属性（children / subMenus / parent），返回浅拷贝（旧 MenuTree.vue:179-183）
 * 入参取 SmMenuTreeNode：el-tree 会在节点上挂 children/parent，提交前必须剔除
 */
export function stripMenuTreeProps(node: SmMenuTreeNode): SmMenuItem {
  const copy: SmMenuTreeNode = { ...node }
  delete copy.children
  delete copy.subMenus
  delete copy.parent
  return copy
}

/**
 * 构造菜单新增/修改请求体（对照旧 MenuTree.vue:228-257 menuSaveHandler）
 * upperMenuId 归算：顶级添加固定 0；其余为空串/缺失或负值时取上级菜单 ID，缺省 0
 * menuType 为按钮且图标为空时补 'icon-shield'；state 转 0/1；sort 转数字；isLeaf 缺省 1；
 * menuId 仅编辑态回传
 * 铁律四：后端 Jackson null -> ""，upperMenuId 空串与负值同样归算（Number('') === 0 不 < 0），
 * 上级菜单 ID 亦须显式判空（?? 不防空串），严禁把 '' 或空串写进 payload.upperMenuId
 */
export function buildMenuPayload(form: MenuFormModel, ctx: MenuSaveContext): SmMenuPayload {
  const upper = form.upperMenuId
  let upperMenuId: number | string = 0
  if (ctx.addType === 'top') {
    upperMenuId = 0
  } else if (upper === undefined || upper === null || upper === '' || Number(upper) < 0) {
    const selectedMenuId = ctx.selectedMenu?.menuId
    upperMenuId =
      selectedMenuId !== undefined && selectedMenuId !== null && selectedMenuId !== ''
        ? selectedMenuId
        : 0
  } else {
    upperMenuId = upper
  }

  // 按钮类型且图标为空时补默认图标（旧 MenuEdit.vue:312-319 的默认值语义）
  const menuIcon =
    Number(form.menuType) === 2 && !String(form.menuIcon ?? '').trim()
      ? MENU_ICON_BUTTON
      : (form.menuIcon ?? '')

  const payload: SmMenuPayload = {
    menuCode: form.menuCode ?? '',
    menuName: form.menuName ?? '',
    menuIcon,
    menuType: form.menuType,
    menuUrl: form.menuUrl ?? '',
    menuDesc: form.menuDesc ?? '',
    upperMenuId,
    perms: form.perms ?? '',
    sort: Number(form.sort),
    isLeaf: form.isLeaf ?? 1,
    state: form.state ? 1 : 0
  }
  if (form.menuId !== undefined && form.menuId !== null && form.menuId !== '') {
    payload.menuId = form.menuId
  }
  return payload
}
