/**
 * 企业开通、企业菜单分配、地域管理、系统日历与短信配置纯函数单元测试（任务卡 T-0016 §6.4）
 * 覆盖 entConfigPure.ts 的全部导出函数：
 * - 企业表单校验（含 LI-075 选填 webSite）、管理员默认名生成、按钮显隐、菜单树归一
 * - 地域树构建、层级推导与保存载荷（复刻旧 Area.vue:185-199 的负值回填）
 * - 日历月份网格、星期工具、节假日/调休合并与四态优先级（LI-076）
 * - 上下班时间格式化、季节排班校验与保存、短信配置按 seqId 勾选去重（LI-076）、分页工具
 */

import { describe, it, expect } from 'vitest'
import { asDirtyBackendPayload } from '../../../helpers'
import {
  WEB_SITE_URL_REGEXP,
  buildAreaSavePayload,
  buildAreaTreeData,
  buildCalendarDayState,
  buildClockTimeOptions,
  buildDefaultAdminLoginName,
  buildDefaultAdminUserName,
  buildEntMenuTreeData,
  buildEntPayload,
  buildSmsAddPayload,
  buildWorkScheduleSavePayload,
  buildYearMonths,
  canAssignEntAccount,
  canAssignEntMenu,
  canResetEntPwd,
  checkSmsBatchOption,
  collectCheckedMenuIds,
  collectEntMenuLeafCheckedKeys,
  collectSmsSeqIds,
  createAreaFormModel,
  createEntFormModel,
  createSmsFormModel,
  createWorkScheduleSeasonModel,
  formatMonthDay,
  formatWorkTime,
  getEntStateText,
  getSeasonText,
  getTotalPages,
  getWeekdayLabels,
  getWeekdayOf,
  isGoPageOk,
  isSeqIdSelected,
  isValidWebSiteUrl,
  mergeExceptionDays,
  resolveAreaLevel,
  splitWorkScheduleInfo,
  toDateKey,
  toSortInputValue,
  toggleSeqIdSelection,
  validateAreaForm,
  validateEntForm,
  validateSmsForm,
  validateWorkScheduleForms,
  validateWorkScheduleSeasonForm,
  type EntFormModel,
  type EntMenuTreeNodeView
} from '@/modules/system/ent-config/composables/entConfigPure'
import type {
  AreaItem,
  EntMenuTreeNode,
  ExceptionDayItem,
  SmEntItem,
  SmsUserItem,
  WorkScheduleTimesItem
} from '@/api/system/entConfig'

/* --------------------------------------------------------------- 共享夹具 */

const validEntForm: EntFormModel = {
  ...createEntFormModel(),
  fullName: '某某科技有限公司',
  shortName: '某某科技',
  provinceId: 10,
  cityId: 20,
  area: 1
}

const entWithSysAdmin: SmEntItem = { entId: 1, sysLoginCode: 'admin' }
const entNoLogin: SmEntItem = { entId: 2, entLoginCode: '' }
const entWithEntLogin: SmEntItem = { entId: 3, entLoginCode: 'entuser' }
const entWithAdminLogin: SmEntItem = { entId: 4, entLoginCode: 'admin' }

/* ------------------------------------------------------- 企业编辑表单模型 */

describe('企业编辑表单初始模型 createEntFormModel（对齐旧 EntEdit.vue:97-183）', () => {
  it('无行返回默认模型（sort=10、state 启用、无 entId）', () => {
    const form = createEntFormModel()
    expect(form.fullName).toBe('')
    expect(form.sort).toBe(10)
    expect(form.state).toBe(true)
    expect(form.entId).toBeUndefined()
  })

  it('有行映射字段，state 依据 Number(state)===1 归一布尔', () => {
    const row: SmEntItem = {
      entId: 5,
      fullName: '甲公司',
      shortName: '甲',
      telPhone: '123',
      relaName: '李四',
      email: 'a@b.com',
      area: 2,
      provinceId: 11,
      cityId: 22,
      entAddress: '地址',
      logoId: 7,
      logoPath: '/logo.png',
      webSite: 'http://a.com',
      entIntro: '简介',
      sort: 3,
      state: 1
    }
    const form = createEntFormModel(row)
    expect(form.entId).toBe(5)
    expect(form.fullName).toBe('甲公司')
    expect(form.provinceId).toBe(11)
    expect(form.logoPath).toBe('/logo.png')
    expect(form.sort).toBe(3)
    expect(form.state).toBe(true)
    expect(createEntFormModel({ entId: 6, state: 0 }).state).toBe(false)
  })

  it('P0-2：无行时返回对象携带 entId 自有键（值为 undefined），保证 Object.assign 能清除弹窗残留主键', () => {
    const model = createEntFormModel()
    expect('entId' in model).toBe(true)
    expect(model.entId).toBeUndefined()
  })

  it('P1-1：area 归一为字符串（对齐字典 keyValue），空串与缺键回落空串', () => {
    // 后端 SmEnt.area 为 Integer、SmDictValue.keyValue 为 String，需转字符串才能与 el-select 选项严格相等
    expect(createEntFormModel({ entId: 1, area: 1 }).area).toBe('1')
    expect(createEntFormModel({ entId: 2, area: '2' }).area).toBe('2')
    // Jackson 空串与缺键（undefined，与 null 同命中 != null 分支）均回落空串
    expect(createEntFormModel({ entId: 3, area: '' }).area).toBe('')
    expect(createEntFormModel({ entId: 4 }).area).toBe('')
  })
})

/* --------------------------------------------------------- 企业表单校验 */

describe('企业编辑表单校验 validateEntForm（对照旧 EntEdit.vue:97-183）', () => {
  it('合法表单通过（webSite 选填为空放行，LI-075）', () => {
    expect(validateEntForm(validEntForm)).toEqual({ isOk: true, error: '' })
  })

  it('6 个必填项逐条缺失时给出对应提示', () => {
    expect(validateEntForm({ ...validEntForm, fullName: '' })).toEqual({
      isOk: false,
      error: '企业全称不能为空'
    })
    expect(validateEntForm({ ...validEntForm, fullName: '   ' })).toEqual({
      isOk: false,
      error: '企业全称不能为空'
    })
    expect(validateEntForm({ ...validEntForm, shortName: '' })).toEqual({
      isOk: false,
      error: '企业简称不能为空'
    })
    expect(validateEntForm({ ...validEntForm, provinceId: '' })).toEqual({
      isOk: false,
      error: '所在省份不能为空'
    })
    expect(validateEntForm({ ...validEntForm, cityId: '' })).toEqual({
      isOk: false,
      error: '所在城市不能为空'
    })
    expect(validateEntForm({ ...validEntForm, area: '' })).toEqual({
      isOk: false,
      error: '所在大区不能为空'
    })
    expect(validateEntForm({ ...validEntForm, sort: '' })).toEqual({
      isOk: false,
      error: '排序不能为空'
    })
  })

  it('provinceId / cityId / area 为 null 或 undefined 也判为空', () => {
    expect(
      validateEntForm({ ...validEntForm, provinceId: asDirtyBackendPayload<string>(null) })
    ).toEqual({
      isOk: false,
      error: '所在省份不能为空'
    })
    expect(
      validateEntForm({ ...validEntForm, cityId: asDirtyBackendPayload<string>(undefined) })
    ).toEqual({
      isOk: false,
      error: '所在城市不能为空'
    })
    expect(validateEntForm({ ...validEntForm, area: asDirtyBackendPayload<string>(null) })).toEqual(
      {
        isOk: false,
        error: '所在大区不能为空'
      }
    )
  })

  it('排序为非数字或负数时拦截', () => {
    expect(validateEntForm({ ...validEntForm, sort: 'abc' })).toEqual({
      isOk: false,
      error: '请输入大于等于0的数字'
    })
    expect(validateEntForm({ ...validEntForm, sort: -1 })).toEqual({
      isOk: false,
      error: '请输入大于等于0的数字'
    })
  })

  it('webSite 三态：空串放行 / 合法 URL 通过 / 非法 URL 报错（LI-075）', () => {
    expect(validateEntForm({ ...validEntForm, webSite: '' })).toEqual({ isOk: true, error: '' })
    expect(validateEntForm({ ...validEntForm, webSite: 'http://www.example.com' })).toEqual({
      isOk: true,
      error: ''
    })
    expect(validateEntForm({ ...validEntForm, webSite: 'https://example.com/path' })).toEqual({
      isOk: true,
      error: ''
    })
    expect(validateEntForm({ ...validEntForm, webSite: 'ftp://example.com' })).toEqual({
      isOk: false,
      error: '官网地址必须以http开头'
    })
    expect(validateEntForm({ ...validEntForm, webSite: 'example.com' })).toEqual({
      isOk: false,
      error: '官网地址必须以http开头'
    })
  })
})

describe('企业请求体构造 buildEntPayload（对照旧 EntEdit.vue:333-339）', () => {
  it('state 布尔转 0/1、sort 转数字、新增态不回传 entId', () => {
    const payload = buildEntPayload({ ...validEntForm, sort: '8', state: true })
    expect(payload.state).toBe(1)
    expect(payload.sort).toBe(8)
    expect(payload.entId).toBeUndefined()
    const payload2 = buildEntPayload({ ...validEntForm, sort: 0, state: false })
    expect(payload2.state).toBe(0)
    expect(payload2.sort).toBe(0)
  })

  it('编辑态回传 entId，entId 为空串按新增态处理', () => {
    expect(buildEntPayload({ ...validEntForm, entId: 99 }).entId).toBe(99)
    expect(buildEntPayload({ ...validEntForm, entId: '' }).entId).toBeUndefined()
  })

  it('字段原样透传（含 logoPath 冗余项），fullName / shortName 去空白', () => {
    const payload = buildEntPayload({
      ...validEntForm,
      fullName: '  某某科技  ',
      shortName: ' 甲 ',
      telPhone: '0755-123',
      logoId: 7,
      logoPath: '/upload/logo.png',
      webSite: 'http://a.com',
      entIntro: '简介'
    })
    expect(payload.fullName).toBe('某某科技')
    expect(payload.shortName).toBe('甲')
    expect(payload.telPhone).toBe('0755-123')
    expect(payload.logoId).toBe(7)
    expect(payload.logoPath).toBe('/upload/logo.png')
    expect(payload.webSite).toBe('http://a.com')
    expect(payload.entIntro).toBe('简介')
  })
})

describe('官网地址校验 isValidWebSiteUrl（LI-075，对照旧 validator.js:48）', () => {
  it('http / https 前缀且含域名的合法 URL 通过', () => {
    expect(isValidWebSiteUrl('http://example.com')).toBe(true)
    expect(isValidWebSiteUrl('https://example.com')).toBe(true)
    expect(isValidWebSiteUrl('http://a.b.c')).toBe(true)
    expect(isValidWebSiteUrl('https://example.com/path?x=1&y=2')).toBe(true)
    expect(isValidWebSiteUrl('  http://example.com  ')).toBe(true)
  })

  it('缺协议、纯域名、空值不通过', () => {
    expect(isValidWebSiteUrl('example.com')).toBe(false)
    expect(isValidWebSiteUrl('ftp://example.com')).toBe(false)
    expect(isValidWebSiteUrl('')).toBe(false)
    expect(isValidWebSiteUrl(null)).toBe(false)
    expect(isValidWebSiteUrl(undefined)).toBe(false)
  })

  it('WEB_SITE_URL_REGEXP 为非锚定正则，保持旧校验语义', () => {
    expect(WEB_SITE_URL_REGEXP.test('前缀 http://a.com 后缀')).toBe(true)
    expect(WEB_SITE_URL_REGEXP.test('http://a')).toBe(false)
  })
})

describe('管理员默认账号生成（LI-075，修复旧 EntAdminConfig 前缀缺失）', () => {
  it('buildDefaultAdminLoginName 取 ${shortName}_admin', () => {
    expect(buildDefaultAdminLoginName('某某')).toBe('某某_admin')
    expect(buildDefaultAdminLoginName('')).toBe('_admin')
    expect(buildDefaultAdminLoginName()).toBe('_admin')
    expect(buildDefaultAdminLoginName(null)).toBe('_admin')
  })

  it('buildDefaultAdminUserName 取 ${shortName}管理员', () => {
    expect(buildDefaultAdminUserName('某某')).toBe('某某管理员')
    expect(buildDefaultAdminUserName('')).toBe('管理员')
    expect(buildDefaultAdminUserName()).toBe('管理员')
    expect(buildDefaultAdminUserName(null)).toBe('管理员')
  })
})

/* --------------------------------------------------------- 企业按钮显隐 */

describe('企业按钮显隐判定（对照旧 EntGrid.vue:22,31-32,433-443）', () => {
  it('canAssignEntAccount：平台超管 admin 不可再分配账号', () => {
    expect(canAssignEntAccount(entWithSysAdmin)).toBe(false)
    expect(canAssignEntAccount({ entId: 9, sysLoginCode: 'admin', entLoginCode: 'x' })).toBe(false)
  })

  it('canAssignEntAccount：无企业登录账号时可分配，已有则不可', () => {
    expect(canAssignEntAccount(entNoLogin)).toBe(true)
    expect(canAssignEntAccount(entWithEntLogin)).toBe(false)
  })

  it('canResetEntPwd：有企业登录账号才可重置密码', () => {
    expect(canResetEntPwd(entWithEntLogin)).toBe(true)
    expect(canResetEntPwd(entNoLogin)).toBe(false)
    expect(canResetEntPwd(entWithAdminLogin)).toBe(true)
  })

  it('canAssignEntMenu：有企业账号且非 admin 才可分配菜单', () => {
    expect(canAssignEntMenu(entWithEntLogin)).toBe(true)
    expect(canAssignEntMenu(entNoLogin)).toBe(false)
    expect(canAssignEntMenu(entWithAdminLogin)).toBe(false)
  })

  it('getEntStateText：启用状态文案', () => {
    expect(getEntStateText(1)).toBe('已启用')
    expect(getEntStateText('1')).toBe('已启用')
    expect(getEntStateText(0)).toBe('未启用')
    expect(getEntStateText('0')).toBe('未启用')
    expect(getEntStateText(undefined)).toBe('未启用')
  })
})

/* --------------------------------------------------- 企业管理员菜单树 */

describe('企业管理员菜单树 buildEntMenuTreeData / collectCheckedMenuIds', () => {
  const rawMenu: EntMenuTreeNode[] = [
    {
      menuId: 1,
      menuName: '系统管理',
      checked: true,
      subMenus: [
        { menuId: 11, menuName: '角色管理', checked: true, subMenus: [] },
        { menuId: 12, menuName: '菜单配置', checked: false, subMenus: [] }
      ]
    },
    { menuId: 2, menuName: '流程中心', checked: false, subMenus: [] }
  ]

  const rawMenuDeep: EntMenuTreeNode[] = [
    {
      menuId: 1,
      menuName: '系统管理',
      checked: true,
      subMenus: [
        {
          menuId: 10,
          menuName: '企业配置',
          checked: true,
          subMenus: [{ menuId: 100, menuName: '企业开通', checked: true }]
        },
        { menuId: 12, menuName: '菜单配置', checked: false }
      ]
    }
  ]

  it('buildEntMenuTreeData：children 取 subMenus、checked 归一布尔', () => {
    const tree = buildEntMenuTreeData(rawMenu)
    expect(tree).toHaveLength(2)
    expect(tree[0].children).toHaveLength(2)
    expect(tree[0].children[0].menuId).toBe(11)
    expect(tree[0].children[0].children).toEqual([])
    expect(tree[0].checked).toBe(true)
    expect(tree[1].checked).toBe(false)
  })

  it('buildEntMenuTreeData：空输入返回空数组，缺省 checked 归一为 false', () => {
    expect(buildEntMenuTreeData(undefined)).toEqual([])
    expect(buildEntMenuTreeData(null)).toEqual([])
    const tree = buildEntMenuTreeData([
      { menuId: 1, menuName: '甲', checked: true, subMenus: [] },
      { menuId: 2, menuName: '乙', subMenus: [] }
    ])
    expect(tree[0].checked).toBe(true)
    expect(tree[1].checked).toBe(false)
  })

  it('buildEntMenuTreeData：递归把深层 subMenus 归一为 children', () => {
    const tree = buildEntMenuTreeData(rawMenuDeep)
    expect(tree[0].children[0].menuId).toBe(10)
    expect(tree[0].children[0].children[0].menuId).toBe(100)
  })

  it('collectCheckedMenuIds：深层递归收集已勾选 menuId', () => {
    expect(collectCheckedMenuIds(buildEntMenuTreeData(rawMenuDeep))).toEqual([1, 10, 100])
  })

  it('collectCheckedMenuIds：跳过空 menuId（对齐旧 EntMenuConfig.vue:233-236）', () => {
    const nodes: EntMenuTreeNodeView[] = [
      { menuId: '', menuName: '空主键', checked: true, children: [] },
      { menuId: 5, menuName: '有效', checked: true, children: [] }
    ]
    expect(collectCheckedMenuIds(nodes)).toEqual([5])
  })

  it('collectEntMenuLeafCheckedKeys：只收 checked 为真的叶子节点，父节点交 el-tree 计算半选', () => {
    // 父 1 checked 但其子 12 未勾选：只收叶子 11，避免父键强制全选子节点
    expect(collectEntMenuLeafCheckedKeys(buildEntMenuTreeData(rawMenu))).toEqual([11])
  })

  it('collectEntMenuLeafCheckedKeys：深层递归只收末端叶子，跳过空 menuId', () => {
    expect(collectEntMenuLeafCheckedKeys(buildEntMenuTreeData(rawMenuDeep))).toEqual([100])
    const nodes: EntMenuTreeNodeView[] = [
      { menuId: '', menuName: '空主键', checked: true, children: [] },
      { menuId: 5, menuName: '有效', checked: true, children: [] }
    ]
    expect(collectEntMenuLeafCheckedKeys(nodes)).toEqual([5])
  })

  it('collectEntMenuLeafCheckedKeys：父节点已勾选但子节点全未勾选时不产生键（无叶子可表达）', () => {
    const nodes: EntMenuTreeNodeView[] = [
      {
        menuId: 1,
        menuName: '父',
        checked: true,
        children: [
          { menuId: 11, menuName: '子甲', checked: false, children: [] },
          { menuId: 12, menuName: '子乙', checked: false, children: [] }
        ]
      }
    ]
    expect(collectEntMenuLeafCheckedKeys(nodes)).toEqual([])
  })

  it('collectEntMenuLeafCheckedKeys：空输入返回空数组', () => {
    expect(collectEntMenuLeafCheckedKeys(undefined)).toEqual([])
    expect(collectEntMenuLeafCheckedKeys(null)).toEqual([])
    expect(collectEntMenuLeafCheckedKeys([])).toEqual([])
  })
})

/* --------------------------------------------------------------- 地域管理 */

describe('地域树构建与表单（对照旧 Area.vue:30-40 / AreaEdit.vue:59-96）', () => {
  const provinces: AreaItem[] = [
    { areaId: 1, areaName: '北京市', areaCode: '110000' },
    { areaId: 2, areaName: '浙江省', areaCode: '330000' }
  ]

  it('buildAreaTreeData：title 取 areaName、children 初始空、expanded 传参', () => {
    const tree = buildAreaTreeData(provinces)
    expect(tree).toHaveLength(2)
    expect(tree[0].title).toBe('北京市')
    expect(tree[0].children).toEqual([])
    expect(tree[0].expanded).toBe(true)
    expect(buildAreaTreeData(provinces, false)[0].expanded).toBe(false)
  })

  it('buildAreaTreeData：空输入返回空数组，缺省 areaName 标题为空串', () => {
    expect(buildAreaTreeData(undefined)).toEqual([])
    expect(buildAreaTreeData([{ areaId: 3 }])[0].title).toBe('')
  })

  it('createAreaFormModel：无行返回默认模型（upAreaId=-1 驱动上级回填）', () => {
    expect(createAreaFormModel()).toEqual({
      areaName: '',
      areaCode: '',
      upAreaId: -1,
      upcode: '',
      areaLevel: 1,
      sort: 10,
      state: true
    })
  })

  it('createAreaFormModel：有行映射字段与启停态', () => {
    const form = createAreaFormModel({
      areaId: 8,
      areaName: '杭州市',
      areaCode: '330100',
      upAreaId: 3,
      upcode: '330000',
      areaLevel: 2,
      sort: 2,
      state: 1
    })
    expect(form.areaId).toBe(8)
    expect(form.areaName).toBe('杭州市')
    expect(form.upAreaId).toBe(3)
    expect(form.upcode).toBe('330000')
    expect(form.areaLevel).toBe(2)
    expect(form.state).toBe(true)
  })

  it('createAreaFormModel：缺省 upAreaId 回填 -1、缺省 state 视为启用', () => {
    const form = createAreaFormModel({ areaId: 9, areaName: '宁波市' })
    expect(form.upAreaId).toBe(-1)
    expect(form.areaLevel).toBe(1)
    expect(form.state).toBe(true)
  })

  it('P0-2：无行时返回对象携带 areaId 自有键（值为 undefined），upAreaId 空串回落 -1', () => {
    const model = createAreaFormModel()
    expect('areaId' in model).toBe(true)
    expect(model.areaId).toBeUndefined()
    // 铁律四：Jackson null -> "" 不触发 ??，空串须显式判空回落 -1 驱动上级回填
    expect(createAreaFormModel({ areaId: 1, upAreaId: '' }).upAreaId).toBe(-1)
  })

  it('createEntFormModel：Jackson 空串防御——sort 空串回退 10、state 空串按未启用（T-0063）', () => {
    // 后端 Jackson2Object 全局 null -> ""：sort/state 为空串
    const emptyForm = createEntFormModel({
      entId: 7,
      fullName: '甲公司',
      shortName: '甲',
      sort: '',
      state: ''
    })
    expect(emptyForm.sort).toBe(10)
    expect(emptyForm.state).toBe(false)
    // 缺省 state 仍按旧 EntEdit.vue:179-182 默认启用
    expect(createEntFormModel({ entId: 8, fullName: '乙', shortName: '乙' }).state).toBe(true)
    // 合法值不受影响：sort=0 为有效排序，state=1 为启用
    const validForm = createEntFormModel({
      entId: 9,
      fullName: '丙',
      shortName: '丙',
      sort: 0,
      state: 1
    })
    expect(validForm.sort).toBe(0)
    expect(validForm.state).toBe(true)
  })

  it('createAreaFormModel：Jackson 空串防御——areaLevel 空串回退 1（严禁裸 Number 变 0）（T-0063）', () => {
    const emptyForm = createAreaFormModel({
      areaId: 8,
      areaName: '杭州市',
      areaLevel: '',
      sort: '',
      state: ''
    })
    expect(emptyForm.areaLevel).toBe(1)
    expect(emptyForm.sort).toBe(10)
    expect(emptyForm.state).toBe(false)
    expect(createAreaFormModel({ areaId: 9, areaName: '宁波市' }).state).toBe(true)
    const validForm = createAreaFormModel({
      areaId: 10,
      areaName: '苏州市',
      areaLevel: 2,
      sort: 3,
      state: 1
    })
    expect(validForm.areaLevel).toBe(2)
    expect(validForm.sort).toBe(3)
    expect(validForm.state).toBe(true)
  })

  it('validateAreaForm：区域名称必填（对照旧 AreaEdit.vue:68-73）', () => {
    expect(validateAreaForm(createAreaFormModel())).toEqual({ isOk: false, error: '名称不能为空' })
    expect(validateAreaForm({ ...createAreaFormModel(), areaName: '   ' })).toEqual({
      isOk: false,
      error: '名称不能为空'
    })
    expect(validateAreaForm({ ...createAreaFormModel(), areaName: '北京市' })).toEqual({
      isOk: true,
      error: ''
    })
  })

  it('resolveAreaLevel：上级大于 0 为市级，否则取兜底（对照旧 Area.vue:197-199）', () => {
    expect(resolveAreaLevel(5)).toBe(2)
    expect(resolveAreaLevel('3')).toBe(2)
    expect(resolveAreaLevel(0)).toBe(1)
    expect(resolveAreaLevel(-1)).toBe(1)
    expect(resolveAreaLevel(0, 2)).toBe(2)
    expect(resolveAreaLevel('abc', 1)).toBe(1)
  })
})

describe('排序输入显示值 toSortInputValue（T-0063 Jackson 空串防御）', () => {
  it('空串与空值显示为空，严禁裸 Number("") 变 0 造假值', () => {
    expect(toSortInputValue('')).toBeUndefined()
    expect(toSortInputValue(null)).toBeUndefined()
    expect(toSortInputValue(undefined)).toBeUndefined()
    expect(toSortInputValue('abc')).toBeUndefined()
  })

  it('有限数字与数字字符串正常显示（含 0）', () => {
    expect(toSortInputValue(10)).toBe(10)
    expect(toSortInputValue(0)).toBe(0)
    expect(toSortInputValue('8')).toBe(8)
    expect(toSortInputValue('0')).toBe(0)
  })
})

describe('地域保存载荷 buildAreaSavePayload（复刻旧 Area.vue:185-199）', () => {
  const parentArea: AreaItem = { areaId: 5, areaName: '北京市', areaCode: '110000' }

  it('顶级新增：upAreaId 归 0、等级 1、state 转 1、不回传 areaId', () => {
    const payload = buildAreaSavePayload(createAreaFormModel(), {
      addType: 'top',
      selectedArea: null
    })
    expect(payload.upAreaId).toBe(0)
    expect(payload.upcode).toBe('')
    expect(payload.areaLevel).toBe(1)
    expect(payload.state).toBe(1)
    expect(payload.areaId).toBeUndefined()
  })

  it('子级新增：upAreaId 取选中节点、upcode 取上级编码、等级 2', () => {
    const payload = buildAreaSavePayload(createAreaFormModel(), {
      addType: 'sub',
      selectedArea: parentArea
    })
    expect(payload.upAreaId).toBe(5)
    expect(payload.upcode).toBe('110000')
    expect(payload.areaLevel).toBe(2)
  })

  it('编辑态：保留 areaId 与原上级', () => {
    const editForm = createAreaFormModel({
      areaId: 12,
      areaName: '杭州市',
      areaCode: '330100',
      upAreaId: 3,
      upcode: '330000',
      areaLevel: 2,
      sort: 2,
      state: 1
    })
    const payload = buildAreaSavePayload(editForm, { addType: 'sub', selectedArea: null })
    expect(payload.areaId).toBe(12)
    expect(payload.upAreaId).toBe(3)
    expect(payload.upcode).toBe('330000')
  })

  it('upAreaId 负值回填选中节点（复刻旧 Area.vue:185-199）', () => {
    const payload = buildAreaSavePayload(createAreaFormModel(), {
      addType: 'sub',
      selectedArea: parentArea
    })
    expect(payload.upAreaId).toBe(5)
    expect(payload.upcode).toBe('110000')
  })

  it('upAreaId 负值且未选中上级时归 0、等级 1', () => {
    const payload = buildAreaSavePayload(createAreaFormModel(), {
      addType: 'sub',
      selectedArea: null
    })
    expect(payload.upAreaId).toBe(0)
    expect(payload.upcode).toBe('')
    expect(payload.areaLevel).toBe(1)
  })

  it('areaName 去空白、sort 转数字、state 转 0/1', () => {
    const form = { ...createAreaFormModel(), areaName: '  苏州市  ', sort: '7', state: false }
    const payload = buildAreaSavePayload(form, { addType: 'sub', selectedArea: parentArea })
    expect(payload.areaName).toBe('苏州市')
    expect(payload.sort).toBe(7)
    expect(payload.state).toBe(0)
  })

  it('P0-2：upAreaId 空串纳入回填分支——子级取选中节点、无选中归 0、顶级归 0（铁律四）', () => {
    // 空串（Jackson null -> ""）不得原样赋给 payload.upAreaId；子级取选中节点
    const subPayload = buildAreaSavePayload(
      { ...createAreaFormModel(), upAreaId: '' },
      { addType: 'sub', selectedArea: parentArea }
    )
    expect(subPayload.upAreaId).toBe(5)
    expect(subPayload.upcode).toBe('110000')
    // 子级但未选中上级：归 0
    const subNoSel = buildAreaSavePayload(
      { ...createAreaFormModel(), upAreaId: '' },
      { addType: 'sub', selectedArea: null }
    )
    expect(subNoSel.upAreaId).toBe(0)
    // 顶级：空串归 0
    const topPayload = buildAreaSavePayload(
      { ...createAreaFormModel(), upAreaId: '' },
      { addType: 'top', selectedArea: null }
    )
    expect(topPayload.upAreaId).toBe(0)
  })
})

/* ------------------------------------------------------------- 系统日历 */

describe('日期与星期工具', () => {
  it('toDateKey 输出本地时区 yyyy-MM-dd（避免 toISOString 跨时区偏移）', () => {
    expect(toDateKey(new Date(2024, 0, 5))).toBe('2024-01-05')
    expect(toDateKey(new Date(2024, 11, 31))).toBe('2024-12-31')
    expect(toDateKey(new Date(2024, 1, 29))).toBe('2024-02-29')
  })

  it('getWeekdayLabels：周日为首日且每次返回新数组', () => {
    expect(getWeekdayLabels()).toEqual(['日', '一', '二', '三', '四', '五', '六'])
    const labels = getWeekdayLabels()
    labels[0] = 'X'
    expect(getWeekdayLabels()[0]).toBe('日')
  })

  it('getWeekdayOf：解析日期键星期，非法输入归 0', () => {
    expect(getWeekdayOf('2024-01-01')).toBe(1)
    expect(getWeekdayOf('2024-01-06')).toBe(6)
    expect(getWeekdayOf('2024-01-07')).toBe(0)
    expect(getWeekdayOf('abc')).toBe(0)
    expect(getWeekdayOf('')).toBe(0)
  })
})

describe('全年日历网格 buildYearMonths（周日为首日，含邻月补位）', () => {
  const months = buildYearMonths(2024)

  it('生成全年 12 个月，月份为 1~12', () => {
    expect(months).toHaveLength(12)
    expect(months.map((m) => m.month)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    expect(months.every((m) => m.year === 2024)).toBe(true)
  })

  it('每周固定 7 天且以周日为首日', () => {
    months.forEach((m) => {
      m.weeks.forEach((week) => {
        expect(week).toHaveLength(7)
        expect(getWeekdayOf(week[0].date)).toBe(0)
      })
    })
  })

  it('1 月邻月补位：首格为上年 12 月且 inMonth=false', () => {
    const jan = months[0]
    expect(jan.weeks[0][0]).toEqual({ date: '2023-12-31', day: 31, inMonth: false })
    expect(jan.weeks[0][1]).toEqual({ date: '2024-01-01', day: 1, inMonth: true })
  })

  it('闰年 2 月含 29 日且 inMonth=true', () => {
    const febDays = months[1].weeks.flat()
    expect(febDays).toContainEqual({ date: '2024-02-29', day: 29, inMonth: true })
  })

  it('12 月尾部补位跨年到次年 1 月且 inMonth=false', () => {
    const decDays = months[11].weeks.flat()
    expect(decDays.some((d) => d.inMonth === false && d.date.startsWith('2025-01'))).toBe(true)
  })
})

describe('节假日/调休合并 mergeExceptionDays 与单日状态 buildCalendarDayState（LI-076）', () => {
  const festivalList: ExceptionDayItem[] = [{ date: '2024-01-01', note: '元旦' }]
  const weekendWorkList: ExceptionDayItem[] = [{ date: '2024-01-06', note: '周六补班' }]

  it('mergeExceptionDays：节假日与调休列表转日期→备注映射', () => {
    const maps = mergeExceptionDays(festivalList, weekendWorkList)
    expect(maps.festivalMap).toEqual({ '2024-01-01': '元旦' })
    expect(maps.weekendWorkMap).toEqual({ '2024-01-06': '周六补班' })
  })

  it('mergeExceptionDays：缺 note 兜底空串、缺 date 跳过、空入参返回空映射', () => {
    expect(mergeExceptionDays([{ date: '2024-05-01' }], []).festivalMap).toEqual({
      '2024-05-01': ''
    })
    expect(
      mergeExceptionDays([{ date: '' }, { date: '2024-10-01', note: '国庆' }], null).festivalMap
    ).toEqual({
      '2024-10-01': '国庆'
    })
    expect(mergeExceptionDays(undefined, undefined)).toEqual({
      festivalMap: {},
      weekendWorkMap: {}
    })
  })

  it('buildCalendarDayState：四态优先级 节假日 > 调休上班 > 周末 > 工作日，note 透传', () => {
    const maps = mergeExceptionDays(festivalList, weekendWorkList)
    expect(buildCalendarDayState('2024-01-01', maps)).toEqual({ kind: 'festival', note: '元旦' })
    expect(buildCalendarDayState('2024-01-06', maps)).toEqual({
      kind: 'weekendWork',
      note: '周六补班'
    })
    expect(buildCalendarDayState('2024-01-07', maps)).toEqual({ kind: 'weekend', note: '' })
    expect(buildCalendarDayState('2024-01-08', maps)).toEqual({ kind: 'workday', note: '' })
  })

  it('buildCalendarDayState：同日在节假日与调休表中时节假日优先', () => {
    const maps = mergeExceptionDays(
      [{ date: '2024-01-06', note: '法定' }],
      [{ date: '2024-01-06', note: '补班' }]
    )
    expect(buildCalendarDayState('2024-01-06', maps)).toEqual({ kind: 'festival', note: '法定' })
  })

  it('buildCalendarDayState：空列表按星期归属周末/工作日', () => {
    const empty = mergeExceptionDays(undefined, undefined)
    expect(buildCalendarDayState('2024-01-08', empty)).toEqual({ kind: 'workday', note: '' })
    expect(buildCalendarDayState('2024-01-06', empty)).toEqual({ kind: 'weekend', note: '' })
    expect(buildCalendarDayState('2024-01-07', empty)).toEqual({ kind: 'weekend', note: '' })
  })
})

describe('工作时间模式与时间选项', () => {
  it('getSeasonText：season 为 1 或 "1" 为夏令时，其余冬令时（对照旧 SysCalendar.vue:321-325）', () => {
    expect(getSeasonText(1)).toBe('夏令时')
    expect(getSeasonText('1')).toBe('夏令时')
    expect(getSeasonText(2)).toBe('冬令时')
    expect(getSeasonText('2')).toBe('冬令时')
    expect(getSeasonText(0)).toBe('冬令时')
    expect(getSeasonText(undefined)).toBe('冬令时')
  })

  it('buildClockTimeOptions：08:00 ~ 17:30 步进 30 分共 20 项（对照旧 SysCalendar.vue:339-354）', () => {
    const options = buildClockTimeOptions()
    expect(options).toHaveLength(20)
    expect(options[0]).toBe('08:00')
    expect(options[1]).toBe('08:30')
    expect(options[18]).toBe('17:00')
    expect(options[19]).toBe('17:30')
  })

  it('formatMonthDay：Date 与字符串均归一为 MM-dd，空值与无法解析原样处理', () => {
    expect(formatMonthDay(new Date(2024, 0, 5))).toBe('01-05')
    expect(formatMonthDay(new Date(2024, 11, 31))).toBe('12-31')
    expect(formatMonthDay('2024-03-08')).toBe('03-08')
    expect(formatMonthDay('03-08')).toBe('03-08')
    expect(formatMonthDay('2024-3-8')).toBe('03-08')
    expect(formatMonthDay('2024-03-08T10:00:00')).toBe('03-08')
    expect(formatMonthDay(null)).toBe('')
    expect(formatMonthDay(undefined)).toBe('')
    expect(formatMonthDay('')).toBe('')
    expect(formatMonthDay('abc')).toBe('abc')
  })

  it('formatWorkTime：归一为 HH:mm:00，非法原样返回、空值为空串', () => {
    expect(formatWorkTime('8:5')).toBe('08:05:00')
    expect(formatWorkTime('08:00')).toBe('08:00:00')
    expect(formatWorkTime('08:30:15')).toBe('08:30:00')
    expect(formatWorkTime('8:5:30')).toBe('08:05:00')
    expect(formatWorkTime('abc')).toBe('abc')
    expect(formatWorkTime('8')).toBe('8')
    expect(formatWorkTime('')).toBe('')
    expect(formatWorkTime(null)).toBe('')
    expect(formatWorkTime(undefined)).toBe('')
  })
})

describe('季节排班 splitWorkScheduleInfo 与校验（对照旧 SysCalendar.vue:293-299，LI-076）', () => {
  const scheduleList: WorkScheduleTimesItem[] = [
    {
      season: 1,
      effectiveDate: '2024-05-01',
      endDate: '2024-09-30',
      morningStartTime: '08:00',
      morningEndTime: '12:00',
      afternoonStartTime: '14:00',
      afternoonEndTime: '18:00'
    },
    {
      season: 2,
      effectiveDate: '2024-10-01',
      endDate: '2025-04-30',
      morningStartTime: '08:30',
      morningEndTime: '12:30',
      afternoonStartTime: '14:30',
      afternoonEndTime: '18:30'
    }
  ]

  it('createWorkScheduleSeasonModel：返回 6 字段全空的独立副本', () => {
    const model = createWorkScheduleSeasonModel()
    expect(model).toEqual({
      effectiveDate: '',
      endDate: '',
      morningStartTime: '',
      morningEndTime: '',
      afternoonStartTime: '',
      afternoonEndTime: ''
    })
    expect(createWorkScheduleSeasonModel()).not.toBe(model)
  })

  it('splitWorkScheduleInfo：season=1 归夏令时、season=2 归冬令时，日期归一 MM-dd', () => {
    const { summer, winter } = splitWorkScheduleInfo(scheduleList)
    expect(summer.effectiveDate).toBe('05-01')
    expect(summer.endDate).toBe('09-30')
    expect(summer.morningStartTime).toBe('08:00')
    expect(summer.afternoonEndTime).toBe('18:00')
    expect(winter.effectiveDate).toBe('10-01')
    expect(winter.endDate).toBe('04-30')
    expect(winter.morningStartTime).toBe('08:30')
  })

  it('splitWorkScheduleInfo：season 为字符串 "1" 归夏令时', () => {
    const { summer, winter } = splitWorkScheduleInfo([{ season: '1', effectiveDate: '2024-05-01' }])
    expect(summer.effectiveDate).toBe('05-01')
    expect(winter.effectiveDate).toBe('')
  })

  it('splitWorkScheduleInfo：缺 season 归冬令时，缺字段兜底空串', () => {
    const { summer, winter } = splitWorkScheduleInfo([
      { effectiveDate: '2024-03-01', morningStartTime: '09:00' }
    ])
    expect(summer.effectiveDate).toBe('')
    expect(winter.effectiveDate).toBe('03-01')
    expect(winter.morningStartTime).toBe('09:00')
    expect(winter.morningEndTime).toBe('')
  })

  it('splitWorkScheduleInfo：空列表返回两个空模型', () => {
    const { summer, winter } = splitWorkScheduleInfo([])
    expect(summer).toEqual(createWorkScheduleSeasonModel())
    expect(winter).toEqual(createWorkScheduleSeasonModel())
    expect(splitWorkScheduleInfo(undefined).summer).toEqual(createWorkScheduleSeasonModel())
  })

  it('validateWorkScheduleSeasonForm：6 字段逐条必填（LI-076）', () => {
    const empty = createWorkScheduleSeasonModel()
    expect(validateWorkScheduleSeasonForm(empty, '夏令时')).toEqual({
      isOk: false,
      error: '夏令时开始日期不能为空'
    })
    expect(validateWorkScheduleSeasonForm({ ...empty, effectiveDate: '05-01' }, '夏令时')).toEqual({
      isOk: false,
      error: '夏令时结束日期不能为空'
    })
    expect(
      validateWorkScheduleSeasonForm(
        { ...empty, effectiveDate: '05-01', endDate: '09-30' },
        '夏令时'
      )
    ).toEqual({ isOk: false, error: '夏令时上午上班时间不能为空' })
    expect(
      validateWorkScheduleSeasonForm(
        { ...empty, effectiveDate: '05-01', endDate: '09-30', morningStartTime: '08:00' },
        '夏令时'
      )
    ).toEqual({ isOk: false, error: '夏令时上午下班时间不能为空' })
    expect(
      validateWorkScheduleSeasonForm(
        {
          ...empty,
          effectiveDate: '05-01',
          endDate: '09-30',
          morningStartTime: '08:00',
          morningEndTime: '12:00'
        },
        '夏令时'
      )
    ).toEqual({ isOk: false, error: '夏令时下午上班时间不能为空' })
    expect(
      validateWorkScheduleSeasonForm(
        {
          ...empty,
          effectiveDate: '05-01',
          endDate: '09-30',
          morningStartTime: '08:00',
          morningEndTime: '12:00',
          afternoonStartTime: '14:00'
        },
        '夏令时'
      )
    ).toEqual({ isOk: false, error: '夏令时下午下班时间不能为空' })
    const full = {
      effectiveDate: '05-01',
      endDate: '09-30',
      morningStartTime: '08:00',
      morningEndTime: '12:00',
      afternoonStartTime: '14:00',
      afternoonEndTime: '18:00'
    }
    expect(validateWorkScheduleSeasonForm(full, '冬令时')).toEqual({ isOk: true, error: '' })
  })

  it('validateWorkScheduleForms：先校验夏令时再校验冬令时（LI-076）', () => {
    const empty = createWorkScheduleSeasonModel()
    const full = {
      effectiveDate: '05-01',
      endDate: '09-30',
      morningStartTime: '08:00',
      morningEndTime: '12:00',
      afternoonStartTime: '14:00',
      afternoonEndTime: '18:00'
    }
    expect(validateWorkScheduleForms(empty, full)).toEqual({
      isOk: false,
      error: '夏令时开始日期不能为空'
    })
    expect(validateWorkScheduleForms(full, { ...full, morningEndTime: '' })).toEqual({
      isOk: false,
      error: '冬令时上午下班时间不能为空'
    })
    expect(validateWorkScheduleForms(full, full)).toEqual({ isOk: true, error: '' })
  })

  it('buildWorkScheduleSavePayload：夏/冬令时两条，season 1/2、日期 MM-dd、时间 HH:mm:00', () => {
    const summer = {
      effectiveDate: '2024-05-01',
      endDate: '2024-09-30',
      morningStartTime: '8:0',
      morningEndTime: '12:0',
      afternoonStartTime: '14:0',
      afternoonEndTime: '18:0'
    }
    const winter = {
      effectiveDate: '2024-10-01',
      endDate: '2025-04-30',
      morningStartTime: '08:30',
      morningEndTime: '12:30',
      afternoonStartTime: '14:30',
      afternoonEndTime: '18:30'
    }
    const payload = buildWorkScheduleSavePayload(summer, winter)
    expect(payload).toHaveLength(2)
    expect(payload[0]).toEqual({
      season: 1,
      effectiveDate: '05-01',
      endDate: '09-30',
      morningStartTime: '08:00:00',
      morningEndTime: '12:00:00',
      afternoonStartTime: '14:00:00',
      afternoonEndTime: '18:00:00'
    })
    expect(payload[1]).toEqual({
      season: 2,
      effectiveDate: '10-01',
      endDate: '04-30',
      morningStartTime: '08:30:00',
      morningEndTime: '12:30:00',
      afternoonStartTime: '14:30:00',
      afternoonEndTime: '18:30:00'
    })
  })
})

/* ------------------------------------------------------------- 短信配置 */

describe('短信配置表单与载荷（对照旧 Sms.vue:103-121,396-401）', () => {
  it('createSmsFormModel：返回三字段全空的独立副本', () => {
    expect(createSmsFormModel()).toEqual({ userId: '', staffName: '', smsType: '' })
    expect(createSmsFormModel()).not.toBe(createSmsFormModel())
  })

  it('validateSmsForm：员工与短信类型必填，smsType 为 0 视为有效', () => {
    expect(validateSmsForm(createSmsFormModel())).toEqual({ isOk: false, error: '请选择员工' })
    expect(validateSmsForm({ ...createSmsFormModel(), staffName: '   ' })).toEqual({
      isOk: false,
      error: '请选择员工'
    })
    expect(validateSmsForm({ ...createSmsFormModel(), staffName: '张三' })).toEqual({
      isOk: false,
      error: '短信类型不能为空'
    })
    expect(validateSmsForm({ ...createSmsFormModel(), staffName: '张三', smsType: 1 })).toEqual({
      isOk: true,
      error: ''
    })
    expect(validateSmsForm({ ...createSmsFormModel(), staffName: '张三', smsType: 0 })).toEqual({
      isOk: true,
      error: ''
    })
  })

  it('buildSmsAddPayload：staffName 去空白、字段原样透传', () => {
    expect(buildSmsAddPayload({ userId: 5, staffName: ' 张三 ', smsType: 2 })).toEqual({
      userId: 5,
      staffName: '张三',
      smsType: 2
    })
    expect(buildSmsAddPayload(createSmsFormModel())).toEqual({
      userId: '',
      staffName: '',
      smsType: ''
    })
  })
})

describe('短信配置按 seqId 勾选（LI-076，修复旧 Sms.vue:338-355 按 userId 冲突）', () => {
  const smsRows: SmsUserItem[] = [
    { seqId: 1, userId: 100 },
    { seqId: 2, userId: 100 },
    { seqId: 3, userId: 200 }
  ]

  it('toggleSeqIdSelection：按 seqId 增删选中', () => {
    expect(toggleSeqIdSelection([], 5)).toEqual([5])
    expect(toggleSeqIdSelection([5], 5)).toEqual([])
    expect(toggleSeqIdSelection([1, 2, 3], 2)).toEqual([1, 3])
  })

  it('toggleSeqIdSelection：按字符串比对，1 与 "1" 视为同一主键', () => {
    expect(toggleSeqIdSelection([1, '2'], 2)).toEqual([1])
    expect(toggleSeqIdSelection([1], '1')).toEqual([])
  })

  it('toggleSeqIdSelection：非数组入参按空数组处理', () => {
    expect(toggleSeqIdSelection(asDirtyBackendPayload<Array<number | string>>(null), 5)).toEqual([
      5
    ])
  })

  it('toggleSeqIdSelection：不修改原数组', () => {
    const origin = [1, 2]
    const result = toggleSeqIdSelection(origin, 3)
    expect(origin).toEqual([1, 2])
    expect(result).toEqual([1, 2, 3])
  })

  it('LI-076：同一 userId 的多条不同 seqId 互不干扰', () => {
    const afterFirst = toggleSeqIdSelection([], 11)
    const afterSecond = toggleSeqIdSelection(afterFirst, 12)
    expect(afterSecond).toEqual([11, 12])
    expect(isSeqIdSelected(afterSecond, 11)).toBe(true)
    expect(isSeqIdSelected(afterSecond, 12)).toBe(true)
  })

  it('isSeqIdSelected：判断选中态并容忍空值', () => {
    expect(isSeqIdSelected([1, 2, 3], 2)).toBe(true)
    expect(isSeqIdSelected([1, 2, 3], 4)).toBe(false)
    expect(isSeqIdSelected([], 1)).toBe(false)
    expect(isSeqIdSelected(null, 1)).toBe(false)
    expect(isSeqIdSelected(['2'], 2)).toBe(true)
  })

  it('collectSmsSeqIds：收集非空 seqId，跳过空值', () => {
    expect(collectSmsSeqIds(smsRows)).toEqual([1, 2, 3])
    expect(collectSmsSeqIds([{ seqId: '' }, { seqId: 5 }])).toEqual([5])
    expect(collectSmsSeqIds([])).toEqual([])
    expect(
      collectSmsSeqIds(asDirtyBackendPayload<Array<{ seqId: number | string }>>(undefined))
    ).toEqual([])
  })

  it('checkSmsBatchOption：空选拦截（对照旧 util.js:594-627）', () => {
    expect(checkSmsBatchOption([])).toEqual({ isOk: false, error: '请选择需要删除的信息' })
    expect(checkSmsBatchOption([{ seqId: '' }])).toEqual({
      isOk: false,
      error: '请选择需要删除的信息'
    })
    expect(checkSmsBatchOption(smsRows)).toEqual({ isOk: true, error: '' })
  })
})

/* --------------------------------------------------------------- 分页工具 */

describe('分页工具 getTotalPages / isGoPageOk', () => {
  it('getTotalPages：计算总页数且至少 1 页', () => {
    expect(getTotalPages(25, 10)).toBe(3)
    expect(getTotalPages(20, 10)).toBe(2)
    expect(getTotalPages(41, 10)).toBe(5)
    expect(getTotalPages(0, 10)).toBe(1)
    expect(getTotalPages(1, 10)).toBe(1)
  })

  it('getTotalPages：pageSize 非法时回退 10', () => {
    expect(getTotalPages(5, 0)).toBe(1)
    expect(getTotalPages(15, -3)).toBe(2)
  })

  it('isGoPageOk：页码边界与非法值（对照旧各页 isGoOk）', () => {
    expect(isGoPageOk(1, 5)).toBe(true)
    expect(isGoPageOk(5, 5)).toBe(true)
    expect(isGoPageOk(6, 5)).toBe(false)
    expect(isGoPageOk(0, 5)).toBe(false)
    expect(isGoPageOk('3', 5)).toBe(true)
    expect(isGoPageOk('abc', 5)).toBe(false)
    expect(isGoPageOk(2, 0)).toBe(false)
  })
})
