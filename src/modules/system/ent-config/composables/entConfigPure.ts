/**
 * 企业开通、企业菜单分配、地域管理、系统日历与短信配置纯函数
 * 全部为无副作用纯函数，供视图与组件复用，便于单测（任务卡 T-0016 §3.2）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95
 * 说明：日历与排班相关纯函数因 D18 单文件 400 行门禁抽取至 entConfigCalendarPure.ts，
 * 本文件负责再导出，业务侧导入路径保持不变
 */

import type {
  AreaItem,
  AreaSavePayload,
  EntMenuTreeNode,
  SmEntItem,
  SmEntPayload,
  SmsUserItem,
  SmsUserPayload
} from '@/api/system/entConfig'
import type {
  AreaAddType,
  AreaFormModel,
  AreaTreeNodeView,
  BatchCheckResult,
  EntFormModel,
  EntMenuTreeNodeView,
  FormCheckResult,
  SmsFormModel
} from '../types'
import { DEFAULT_AREA_FORM, DEFAULT_ENT_FORM, DEFAULT_SMS_FORM } from '../types'

// 视图模型统一定义于 ../types，此处再导出以保持既有导入路径不变
export type {
  AreaFormModel,
  AreaTreeNodeView,
  BatchCheckResult,
  CalendarDayState,
  CalendarDayView,
  CalendarMonthView,
  EntFormModel,
  EntMenuTreeNodeView,
  ExceptionDayMaps,
  FormCheckResult,
  SmsFormModel,
  SplitWorkScheduleResult,
  WorkScheduleSeasonModel
} from '../types'

// 日历与排班纯函数抽取至 ./entConfigCalendarPure，此处再导出保持导入路径不变
export {
  buildCalendarDayState,
  buildClockTimeOptions,
  buildWorkScheduleSavePayload,
  buildYearMonths,
  createWorkScheduleSeasonModel,
  formatMonthDay,
  formatWorkTime,
  getSeasonText,
  getWeekdayLabels,
  getWeekdayOf,
  mergeExceptionDays,
  splitWorkScheduleInfo,
  toDateKey,
  validateWorkScheduleForms,
  validateWorkScheduleSeasonForm
} from './entConfigCalendarPure'

/* ------------------------------------------------------------ 企业开通表单 */

/** 官网地址正则，原样取旧 validator.js:48（非锚定，保持旧校验语义；字符类内 / 无需转义） */
export const WEB_SITE_URL_REGEXP = /http(s)?:\/\/([\w-]+\.)+[\w-]+(\/[\w- ./?%&=]*)?/

/** 企业编辑表单初始模型（对齐旧 EntEdit.vue:97-183） */
export function createEntFormModel(row?: SmEntItem | null): EntFormModel {
  const base: EntFormModel = { ...DEFAULT_ENT_FORM }
  if (!row) return base
  base.entId = row.entId
  base.fullName = row.fullName ?? ''
  base.shortName = row.shortName ?? ''
  base.telPhone = row.telPhone ?? ''
  base.relaName = row.relaName ?? ''
  base.email = row.email ?? ''
  base.area = row.area ?? ''
  base.provinceId = row.provinceId ?? ''
  base.cityId = row.cityId ?? ''
  base.entAddress = row.entAddress ?? ''
  base.logoId = row.logoId ?? ''
  base.logoPath = row.logoPath ?? ''
  base.webSite = row.webSite ?? ''
  base.entIntro = row.entIntro ?? ''
  base.sort = row.sort ?? 10
  base.state = Number(row.state) === 1
  return base
}

/**
 * LI-075：官网地址为选填项，为空放行，仅非空时校验 URL 格式
 * 对照旧 EntEdit.vue:167-173 的 rules: 'required|is_url'（旧实现不填无法提交，属已裁定缺陷）
 */
export function isValidWebSiteUrl(value: unknown): boolean {
  return WEB_SITE_URL_REGEXP.test(String(value ?? '').trim())
}

/**
 * 企业编辑表单校验
 * 必填项与提示文案对照旧 EntEdit.vue:97-183 的 rules / ruleTexts 及校验顺序
 */
export function validateEntForm(form: EntFormModel): FormCheckResult {
  if (!String(form.fullName ?? '').trim()) return { isOk: false, error: '企业全称不能为空' }
  if (!String(form.shortName ?? '').trim()) return { isOk: false, error: '企业简称不能为空' }
  const isEmpty = (value: unknown) => value === '' || value === null || value === undefined
  if (isEmpty(form.provinceId)) return { isOk: false, error: '所在省份不能为空' }
  if (isEmpty(form.cityId)) return { isOk: false, error: '所在城市不能为空' }
  if (isEmpty(form.area)) return { isOk: false, error: '所在大区不能为空' }
  if (isEmpty(form.sort)) return { isOk: false, error: '排序不能为空' }
  const sortNum = Number(form.sort)
  if (!Number.isFinite(sortNum) || sortNum < 0) {
    return { isOk: false, error: '请输入大于等于0的数字' }
  }
  if (String(form.webSite ?? '').trim() && !isValidWebSiteUrl(form.webSite)) {
    return { isOk: false, error: '官网地址必须以http开头' }
  }
  return { isOk: true, error: '' }
}

/**
 * 构造企业新增/修改请求体
 * 对照旧 EntEdit.vue:333-339：原样提交全表单字段，state 提交前转 0/1；
 * logoPath 为旧代码冗余保留项（后端 SmEnt 无该字段，保持接口契约零改动）
 */
export function buildEntPayload(form: EntFormModel): SmEntPayload {
  const payload: SmEntPayload = {
    fullName: String(form.fullName ?? '').trim(),
    shortName: String(form.shortName ?? '').trim(),
    telPhone: form.telPhone ?? '',
    relaName: form.relaName ?? '',
    email: form.email ?? '',
    area: form.area ?? '',
    provinceId: form.provinceId ?? '',
    cityId: form.cityId ?? '',
    entAddress: form.entAddress ?? '',
    logoId: form.logoId ?? '',
    logoPath: form.logoPath ?? '',
    webSite: form.webSite ?? '',
    entIntro: form.entIntro ?? '',
    sort: Number(form.sort),
    state: form.state ? 1 : 0
  }
  if (form.entId !== undefined && form.entId !== null && form.entId !== '') {
    payload.entId = form.entId
  }
  return payload
}

/**
 * LI-075：管理员账号默认生成规则（修复旧代码账号前缀缺失）
 * 打开弹窗时若企业未设置管理员，账号默认取 `${shortName}_admin`
 */
export function buildDefaultAdminLoginName(shortName?: string | null): string {
  return `${shortName ?? ''}_admin`
}

/** LI-075：管理员姓名默认生成规则 `${shortName}管理员` */
export function buildDefaultAdminUserName(shortName?: string | null): string {
  return `${shortName ?? ''}管理员`
}

/**
 * 企业行弱类型：el-table 插槽行类型 DefaultRow 无法赋给含必填字段的契约类型
 * （对齐 role-auth/components/UserSelectGrid.vue:146 的弱类型入参写法），测试字面量亦可直接传入
 */
export type EntRowLike = {
  entId?: number | string
  entLoginCode?: string
  sysLoginCode?: string
}

/** 分配账号按钮显隐（对照旧 EntGrid.vue:433-443 checkConfigBtn） */
export function canAssignEntAccount(row: EntRowLike): boolean {
  if (row.sysLoginCode && row.sysLoginCode === 'admin') return false
  return !row.entLoginCode
}

/** 重置密码按钮显隐（对照旧 EntGrid.vue:31） */
export function canResetEntPwd(row: EntRowLike): boolean {
  return Boolean(row.entLoginCode)
}

/** 分配菜单按钮显隐（对照旧 EntGrid.vue:32） */
export function canAssignEntMenu(row: EntRowLike): boolean {
  return Boolean(row.entLoginCode) && row.entLoginCode !== 'admin'
}

/** 启用状态文案（对照旧 EntGrid.vue:22） */
export function getEntStateText(state?: number | string): string {
  return Number(state) === 1 ? '已启用' : '未启用'
}

/* ------------------------------------------------------------ 企业管理员菜单 */

/** 把后端菜单树归一为 el-tree 数据：children 取 subMenus、checked 归一布尔 */
export function buildEntMenuTreeData(list?: EntMenuTreeNode[] | null): EntMenuTreeNodeView[] {
  return (list || []).map((node) => ({
    ...node,
    checked: Boolean(node.checked),
    children: buildEntMenuTreeData(node.subMenus)
  }))
}

/** 收集树中已勾选节点 id（逗号拼接由调用方完成，对齐旧 EntMenuConfig.vue:233-236） */
export function collectCheckedMenuIds(nodes: EntMenuTreeNodeView[]): Array<number | string> {
  const ids: Array<number | string> = []
  const walk = (list: EntMenuTreeNodeView[]) => {
    list.forEach((node) => {
      if (node.checked && node.menuId !== undefined && node.menuId !== null && node.menuId !== '') {
        ids.push(node.menuId)
      }
      if (node.children && node.children.length) walk(node.children)
    })
  }
  walk(nodes)
  return ids
}

/**
 * 收集已授权菜单的默认勾选键：**仅取 checked 为真的叶子节点**（无子节点）的 menuId
 * 背景：后端 EntController.checkChose 会把 sm_user_menu 中的菜单（含保存时一并入库的半选父节点）
 * 统一置为 checked；而 el-tree 在父子联动（checkStrictly=false）下，把父节点 menuId 放进
 * default-checked-keys 会经 setChecked(true, deep) 强制全选其全部子节点
 * （element-plus tree-store.mjs:90-97、node.mjs:264-298），导致未授权子菜单被误勾。
 * 故只收叶子键，由 el-tree 经 reInitChecked 向上自动计算父节点的全选/半选态
 * （element-plus node.mjs:295-297）
 */
export function collectEntMenuLeafCheckedKeys(
  nodes: EntMenuTreeNodeView[] | null | undefined
): Array<number | string> {
  const keys: Array<number | string> = []
  const walk = (list: EntMenuTreeNodeView[] | null | undefined) => {
    ;(list || []).forEach((node) => {
      const hasChildren = Array.isArray(node.children) && node.children.length > 0
      if (
        node.checked &&
        !hasChildren &&
        node.menuId !== undefined &&
        node.menuId !== null &&
        node.menuId !== ''
      ) {
        keys.push(node.menuId)
      }
      if (hasChildren) walk(node.children)
    })
  }
  walk(nodes)
  return keys
}

/* ------------------------------------------------------------------ 地域管理 */

/** 省份/下级区域列表转树数据（对照旧 Area.vue:30-40 formtTreeData） */
export function buildAreaTreeData(list?: AreaItem[] | null, expanded = true): AreaTreeNodeView[] {
  return (list || []).map((item) => ({
    ...item,
    title: item.areaName ?? '',
    children: [],
    expanded
  }))
}

/** 区域编辑表单初始模型（对齐旧 AreaEdit.vue:59-96） */
export function createAreaFormModel(row?: AreaItem | null): AreaFormModel {
  const base: AreaFormModel = { ...DEFAULT_AREA_FORM }
  if (!row) return base
  base.areaId = row.areaId
  base.areaName = row.areaName ?? ''
  base.areaCode = row.areaCode ?? ''
  base.upAreaId = row.upAreaId ?? -1
  base.upcode = row.upcode ?? ''
  base.areaLevel = Number(row.areaLevel ?? 1)
  base.sort = row.sort ?? 10
  base.state = Number(row.state ?? 1) === 1
  return base
}

/** 区域编辑校验（对照旧 AreaEdit.vue:68-73：区域名称必填） */
export function validateAreaForm(form: AreaFormModel): FormCheckResult {
  if (!String(form.areaName ?? '').trim()) return { isOk: false, error: '名称不能为空' }
  return { isOk: true, error: '' }
}

/** 地域等级推导（对照旧 Area.vue:197-199：上级大于 0 时为市级） */
export function resolveAreaLevel(
  upAreaId: number | string | '' | null | undefined,
  fallback = 1
): number {
  const value = Number(upAreaId)
  if (Number.isFinite(value) && value > 0) return 2
  return Number.isFinite(Number(fallback)) ? Number(fallback) : 1
}

/**
 * 构造区域新增/修改请求体
 * 复刻旧 Area.vue:185-199 的上级区域推导：顶级 upAreaId 归 0、负值回填选中节点、上级大于 0 时等级为 2
 */
export function buildAreaSavePayload(
  form: AreaFormModel,
  options: { addType: AreaAddType; selectedArea?: AreaItem | null }
): AreaSavePayload {
  let upAreaId = form.upAreaId
  let upcode = form.upcode ?? ''
  if (options.addType === 'top' && !upAreaId) {
    upAreaId = 0
  }
  const upAreaNum = Number(upAreaId)
  if (upAreaId !== '' && upAreaId !== null && upAreaId !== undefined && upAreaNum < 0) {
    upAreaId = options.selectedArea ? (options.selectedArea.areaId ?? 0) : 0
    upcode = options.selectedArea ? (options.selectedArea.areaCode ?? '') : ''
  }
  const payload: AreaSavePayload = {
    areaName: String(form.areaName ?? '').trim(),
    areaCode: form.areaCode ?? '',
    upAreaId,
    upcode,
    areaLevel: resolveAreaLevel(upAreaId, form.areaLevel),
    sort: Number(form.sort),
    state: form.state ? 1 : 0
  }
  if (form.areaId !== undefined && form.areaId !== null && form.areaId !== '') {
    payload.areaId = form.areaId
  }
  return payload
}

/* ------------------------------------------------------------------ 短信配置 */

/** 短信配置表单初始模型（对齐旧 Sms.vue:103-121） */
export function createSmsFormModel(): SmsFormModel {
  return { ...DEFAULT_SMS_FORM }
}

/** 短信配置表单校验（对照旧 Sms.vue:107-120 的 required 规则与提示） */
export function validateSmsForm(form: SmsFormModel): FormCheckResult {
  if (!String(form.staffName ?? '').trim()) return { isOk: false, error: '请选择员工' }
  if (form.smsType === '' || form.smsType === null || form.smsType === undefined) {
    return { isOk: false, error: '短信类型不能为空' }
  }
  return { isOk: true, error: '' }
}

/** 构造新增短信配置请求体（对齐旧 Sms.vue:396-401） */
export function buildSmsAddPayload(form: SmsFormModel): SmsUserPayload {
  return {
    userId: form.userId ?? '',
    staffName: String(form.staffName ?? '').trim(),
    smsType: form.smsType ?? ''
  }
}

/**
 * LI-076：按主键 seqId 切换选中态（修复旧 Sms.vue:338-355 按 userId 维护导致同用户多条冲突）
 */
export function toggleSeqIdSelection(
  selected: Array<number | string>,
  seqId: number | string
): Array<number | string> {
  const list = Array.isArray(selected) ? [...selected] : []
  const index = list.findIndex((id) => String(id) === String(seqId))
  if (index >= 0) {
    list.splice(index, 1)
    return list
  }
  list.push(seqId)
  return list
}

/** LI-076：按主键 seqId 判断选中态 */
export function isSeqIdSelected(
  selected: Array<number | string> | null | undefined,
  seqId: number | string
): boolean {
  return (selected || []).some((id) => String(id) === String(seqId))
}

/** 收集待删除主键集合（按 seqId 去重） */
export function collectSmsSeqIds(rows: SmsUserItem[]): Array<number | string> {
  const ids: Array<number | string> = []
  ;(rows || []).forEach((row) => {
    if (row && row.seqId !== undefined && row.seqId !== null && row.seqId !== '') {
      ids.push(row.seqId)
    }
  })
  return ids
}

/** 批量删除前置校验（对照旧 util.js:594-627 的空选拦截文案） */
export function checkSmsBatchOption(rows: SmsUserItem[]): BatchCheckResult {
  if (!collectSmsSeqIds(rows).length) return { isOk: false, error: '请选择需要删除的信息' }
  return { isOk: true, error: '' }
}

/* ------------------------------------------------------------------ 分页工具 */

/** 计算总页数（至少 1 页） */
export function getTotalPages(total: number, pageSize: number): number {
  const size = Number(pageSize) > 0 ? Number(pageSize) : 10
  return Math.max(1, Math.ceil((Number(total) || 0) / size))
}

/** 页码跳转可用判断（对照旧各页 isGoOk） */
export function isGoPageOk(toPage: number | string, pages: number): boolean {
  const page = Number(toPage)
  return Number.isFinite(page) && page >= 1 && page <= pages
}
