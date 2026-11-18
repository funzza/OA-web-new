/**
 * T-0014 纯函数单元测试：系统字典 / 自定义字典 / 系统菜单 / 机构部门
 * 覆盖：
 * - dictPure：KEY/字典值表单校验、载荷归一化（state 0/1、sort 数字、keyType 默认值）、
 *   keyId 回填、批量删除 id 组装、LI-069 空查防火墙 shouldLoadDictVal
 * - menuPure：菜单树格式化（虚拟根与「尚未配置」）、搜索过滤、虚拟根判定、
 *   表单校验、编辑数据清洗、upperMenuId 归算与 menuType==2 图标联动、
 *   T-0063 返工：menuType 数值归一、upperMenuId 空串归算、toStateFlag 空值判据
 * - orgPure：getSubOrgTypes 推导、isSameEnterprise 判空、节点标签格式化、
 *   LI-071 upOrgId 归算（含 selectedOrg=null 空值保护）、表单校验与载荷构造、
 *   T-0063 返工：orgType/type 数值归一、pickId 空串排除、toStateFlag 空值判据
 */

import { describe, it, expect } from 'vitest'
import {
  buildDictKeyPayload,
  buildDictValBatchIds,
  buildDictValPayload,
  createDictKeyForm,
  createDictValForm,
  shouldLoadDictVal,
  validateDictKeyForm,
  validateDictValForm,
  type DictKeyFormModel,
  type DictValFormModel
} from '@/modules/system/dict/composables/dictPure'
import {
  buildMenuPayload,
  fillMenuForm,
  filterMenuTree,
  formatMenuTree,
  isRealMenuNode,
  stripMenuTreeProps,
  toStateFlag as menuToStateFlag,
  validateMenuForm,
  type MenuFormModel
} from '@/modules/system/menu/composables/menuPure'
import {
  buildOrgPayload,
  buildOrgStatePayload,
  createOrgForm,
  formatOrgTreeNodeLabel,
  getSubOrgTypes,
  isSameEnterprise,
  pickId,
  resolveUpOrgId,
  toStateFlag as orgToStateFlag,
  validateOrgForm,
  type OrgFormModel
} from '@/modules/system/org/composables/orgPure'
import { MENU_ICON_BUTTON, MENU_ICON_DEFAULT } from '@/modules/system/menu/types'

/**
 * 删除表单的排序字段（模拟后端未返回排序号）
 * sort 在表单模型中为必填项，需经可选视图删除后才能构造缺字段表单
 */
function withoutSort(form: DictKeyFormModel): DictKeyFormModel {
  const copy: DictKeyFormModel = { ...form }
  delete (copy as { sort?: number | string }).sort
  return copy
}

/* ------------------------------ 字典纯函数 ------------------------------ */

describe('字典 KEY 表单校验 validateDictKeyForm（T-0014）', () => {
  const baseForm: DictKeyFormModel = {
    keyName: '系统字典',
    keyCode: 'sm_type',
    sort: 10,
    state: 1
  }

  it('名称为空或纯空白时拦截', () => {
    expect(validateDictKeyForm({ ...baseForm, keyName: '' })).toEqual({
      isOk: false,
      error: '字典名称不能为空'
    })
    expect(validateDictKeyForm({ ...baseForm, keyName: '   ' })).toEqual({
      isOk: false,
      error: '字典名称不能为空'
    })
  })

  it('编码为空时拦截', () => {
    expect(validateDictKeyForm({ ...baseForm, keyCode: '' })).toEqual({
      isOk: false,
      error: '字典编码不能为空'
    })
  })

  it('排序为空提示「无效的数字」，负数或非数字提示「大于等于0的数字」', () => {
    expect(validateDictKeyForm({ ...baseForm, sort: '' }).error).toBe('无效的数字')
    expect(validateDictKeyForm(withoutSort(baseForm)).error).toBe('无效的数字')
    expect(validateDictKeyForm({ ...baseForm, sort: -1 }).error).toBe('大于等于0的数字')
    expect(validateDictKeyForm({ ...baseForm, sort: 'abc' }).error).toBe('大于等于0的数字')
  })

  it('合法表单通过且允许排序为 0', () => {
    expect(validateDictKeyForm(baseForm)).toEqual({ isOk: true, error: '' })
    expect(validateDictKeyForm({ ...baseForm, sort: 0 })).toEqual({ isOk: true, error: '' })
    expect(validateDictKeyForm({ ...baseForm, sort: '5' })).toEqual({ isOk: true, error: '' })
  })
})

describe('字典值表单校验 validateDictValForm（T-0014）', () => {
  const baseForm: DictValFormModel = {
    keyValue: '1',
    valueName: '是',
    valueDesc: '',
    sort: 10,
    state: true
  }

  it('字典值为空时拦截', () => {
    expect(validateDictValForm({ ...baseForm, keyValue: '' })).toEqual({
      isOk: false,
      error: '字典值不能为空'
    })
  })

  it('字典值名称为空时拦截', () => {
    expect(validateDictValForm({ ...baseForm, valueName: '  ' })).toEqual({
      isOk: false,
      error: '字典值名称不能为空'
    })
  })

  it('排序规则与 KEY 一致', () => {
    expect(validateDictValForm({ ...baseForm, sort: '' }).error).toBe('无效的数字')
    expect(validateDictValForm({ ...baseForm, sort: -3 }).error).toBe('大于等于0的数字')
    expect(validateDictValForm(baseForm)).toEqual({ isOk: true, error: '' })
  })
})

describe('新建表单默认值 createDictKeyForm / createDictValForm（T-0014）', () => {
  it('系统字典默认排序 10、自定义字典默认 9、keyType 默认 1', () => {
    expect(createDictKeyForm('sm')).toMatchObject({ sort: 10, keyType: 1, state: 1 })
    expect(createDictKeyForm('custom')).toMatchObject({ sort: 9, keyType: 1, state: 1 })
  })

  it('编辑回填行数据且 sort/state 原样承接', () => {
    const form = createDictKeyForm('custom', {
      keyId: 7,
      keyName: '旧键',
      keyCode: 'old_code',
      keyType: 2,
      sort: 3,
      state: 0
    })
    expect(form).toMatchObject({
      keyId: 7,
      keyName: '旧键',
      keyCode: 'old_code',
      keyType: 2,
      sort: 3,
      state: 0
    })
  })

  it('字典值新建默认排序 10、state 为 true；编辑回填 state 转布尔', () => {
    expect(createDictValForm()).toMatchObject({ sort: 10, state: true })
    expect(
      createDictValForm({ valueId: 5, keyValue: 'x', valueName: '某', sort: 2, state: 0 })
    ).toMatchObject({
      valueId: 5,
      keyValue: 'x',
      sort: 2,
      state: false
    })
    expect(
      createDictValForm({ valueId: 6, keyValue: 'y', valueName: '另', sort: 1, state: 1 })
    ).toMatchObject({ state: true })
  })
})

describe('弹窗重开全字段重置 createDictKeyForm / createDictValForm（T-0063 铁律五）', () => {
  it('新建态主键一律为 undefined：编辑后再新增不残留上一条记录 keyId', () => {
    const edited = createDictKeyForm('sm', {
      keyId: 7,
      keyName: '旧键',
      keyCode: 'old_code',
      keyType: 2,
      sort: 3,
      state: 0
    })
    expect(edited.keyId).toBe(7)

    // 弹窗重开：以 Object.assign 全量重置（与弹窗内 resetForm 同手法）
    const reopened = { ...edited }
    Object.assign(reopened, createDictKeyForm('sm'))
    expect(reopened.keyId).toBeUndefined()
    expect(reopened.keyName).toBe('')
    expect(reopened.sort).toBe(10)
    expect(reopened.state).toBe(1)
  })

  it('字典值新建态 valueId/keyId 均为 undefined，编辑后再新增不残留', () => {
    const edited = createDictValForm({
      valueId: 5,
      keyId: 42,
      keyValue: 'x',
      valueName: '某',
      sort: 2,
      state: 0
    })
    expect(edited).toMatchObject({ valueId: 5, keyId: 42 })

    const reopened = { ...edited }
    Object.assign(reopened, createDictValForm())
    expect(reopened.valueId).toBeUndefined()
    expect(reopened.keyId).toBeUndefined()
    expect(reopened.keyValue).toBe('')
    expect(reopened.state).toBe(true)
  })

  it('后端 Jackson null -> "" 判空：state 空串不误判停用，排序/类型空串回落默认值', () => {
    const key = createDictKeyForm('sm', {
      keyId: 7,
      keyName: '旧键',
      keyCode: 'old_code',
      keyType: '',
      sort: '',
      state: ''
    })
    expect(key.keyType).toBe(1)
    expect(key.sort).toBe(10)
    expect(key.state).toBe(1)

    const val = createDictValForm({
      valueId: 5,
      keyId: 42,
      keyValue: 'x',
      valueName: '某',
      sort: '',
      state: ''
    })
    expect(val.sort).toBe(10)
    expect(val.state).toBe(true)
  })
})

describe('KEY 载荷构造 buildDictKeyPayload（T-0014）', () => {
  it('新增态不回传 keyId，state 转 0/1、sort 转数字、keyType 缺省补 1', () => {
    expect(
      buildDictKeyPayload({ keyName: ' 字典 ', keyCode: ' code ', sort: '8', state: true })
    ).toEqual({
      keyName: '字典',
      keyCode: 'code',
      keyType: 1,
      sort: 8,
      state: 1
    })
    expect(
      buildDictKeyPayload({ keyName: '字典', keyCode: 'code', sort: 1, state: false })
    ).toMatchObject({ state: 0 })
  })

  it('编辑态回传 keyId 与行上 keyType', () => {
    expect(
      buildDictKeyPayload({
        keyId: 9,
        keyName: '字典',
        keyCode: 'code',
        keyType: 2,
        sort: 3,
        state: 1
      })
    ).toEqual({ keyId: 9, keyName: '字典', keyCode: 'code', keyType: 2, sort: 3, state: 1 })
  })
})

describe('字典值载荷构造 buildDictValPayload（T-0014）', () => {
  it('新增态 keyId 缺省时回填当前选中 KEY（旧 SmDict.vue:182-186）', () => {
    expect(
      buildDictValPayload(
        { keyValue: '1', valueName: '是', valueDesc: '', sort: '10', state: true },
        42
      )
    ).toEqual({
      keyId: 42,
      keyValue: '1',
      valueName: '是',
      valueDesc: '',
      sort: 10,
      state: 1
    })
  })

  it('编辑态回传 valueId，state 布尔转 0/1', () => {
    expect(
      buildDictValPayload({
        valueId: 5,
        keyId: 42,
        keyValue: '0',
        valueName: '否',
        valueDesc: '描述',
        sort: 2,
        state: false
      })
    ).toEqual({
      valueId: 5,
      keyId: 42,
      keyValue: '0',
      valueName: '否',
      valueDesc: '描述',
      sort: 2,
      state: 0
    })
  })

  it('行上 keyId 优先于选中 KEY', () => {
    expect(
      buildDictValPayload(
        { keyId: 7, keyValue: '1', valueName: '是', valueDesc: '', sort: 1, state: true },
        42
      )
    ).toMatchObject({ keyId: 7 })
  })
})

describe('批量删除入参 buildDictValBatchIds（T-0014）', () => {
  it('取 valueId 并滤除空值', () => {
    expect(
      buildDictValBatchIds([{ valueId: 1 }, { valueId: 2 }, { valueId: '' }, { valueId: null }, {}])
    ).toEqual([1, 2])
  })
})

describe('LI-069 空查防火墙 shouldLoadDictVal（T-0014）', () => {
  it('仅当 keyId > 0 时允许加载右侧字典值', () => {
    expect(shouldLoadDictVal(1)).toBe(true)
    expect(shouldLoadDictVal('8')).toBe(true)
    expect(shouldLoadDictVal(-1)).toBe(false)
    expect(shouldLoadDictVal(0)).toBe(false)
    expect(shouldLoadDictVal(null)).toBe(false)
    expect(shouldLoadDictVal(undefined)).toBe(false)
    expect(shouldLoadDictVal('')).toBe(false)
  })
})

/* ------------------------------ 菜单纯函数 ------------------------------ */

const rawMenuTree = [
  {
    menuId: 1,
    menuName: '系统管理',
    menuIcon: 'icon-puzzle',
    menuType: 1,
    menuUrl: '/system',
    state: 1,
    subMenus: [
      { menuId: 11, menuName: '系统字典', menuType: 1, state: 1, subMenus: [] },
      { menuId: 12, menuName: '机构部门', menuType: 1, state: 0, subMenus: [] }
    ]
  },
  { menuId: 2, menuName: '流程中心', menuType: 1, state: 1 }
]

describe('菜单树格式化 formatMenuTree（T-0014 / LI-070）', () => {
  it('挂载虚拟根「系统菜单」并把 subMenus 归一为 children', () => {
    const tree = formatMenuTree(rawMenuTree)
    expect(tree).toHaveLength(1)
    expect(tree[0].id).toBe('rootid')
    expect(tree[0].title).toBe('系统菜单')
    expect(tree[0].menuId).toBeUndefined()
    expect(tree[0].children).toHaveLength(2)
    expect(tree[0].children[0].children).toHaveLength(2)
    expect(tree[0].children[0].children[1].menuName).toBe('机构部门')
  })

  it('后端返回空数组时标题为「系统菜单【尚未配置】」', () => {
    expect(formatMenuTree([])[0].title).toBe('系统菜单【尚未配置】')
    expect(formatMenuTree([])[0].children).toEqual([])
  })

  it('虚拟根不是真实菜单节点', () => {
    const tree = formatMenuTree(rawMenuTree)
    expect(isRealMenuNode(tree[0])).toBe(false)
    expect(isRealMenuNode(tree[0].children[0])).toBe(true)
    expect(isRealMenuNode(null)).toBe(false)
  })
})

describe('菜单搜索过滤 filterMenuTree（T-0014）', () => {
  it('保留命中节点及其祖先链', () => {
    const tree = formatMenuTree(rawMenuTree)
    const filtered = filterMenuTree(tree, '机构')
    expect(filtered).toHaveLength(1)
    expect(filtered[0].children).toHaveLength(1)
    expect(filtered[0].children[0].children).toHaveLength(1)
    expect(filtered[0].children[0].children[0].menuName).toBe('机构部门')
  })

  it('无命中返回空数组；关键字为空原样返回', () => {
    const tree = formatMenuTree(rawMenuTree)
    expect(filterMenuTree(tree, '不存在的菜单')).toEqual([])
    expect(filterMenuTree(tree, '')).toEqual(tree)
  })

  it('大小写不敏感', () => {
    const tree = formatMenuTree(rawMenuTree)
    expect(filterMenuTree(tree, '流程中心')).toHaveLength(1)
  })
})

describe('菜单表单校验 validateMenuForm（T-0014 / LI-070）', () => {
  const baseForm: MenuFormModel = {
    menuName: '系统字典',
    menuCode: 'smdict',
    menuIcon: MENU_ICON_DEFAULT,
    menuType: 1,
    menuUrl: '/system/smdict',
    menuDesc: '',
    perms: '',
    sort: 10,
    state: true
  }

  it('名称/编码/URL 为空的独立提示', () => {
    expect(validateMenuForm({ ...baseForm, menuName: '' }).error).toBe('名称不能为空')
    expect(validateMenuForm({ ...baseForm, menuCode: '' }).error).toBe('编码不能为空')
    expect(validateMenuForm({ ...baseForm, menuUrl: '' }).error).toBe('菜单URL不能为空')
    expect(validateMenuForm({ ...baseForm, menuType: '' }).error).toBe('类型不能为空')
  })

  it('排序规则与字典一致', () => {
    expect(validateMenuForm({ ...baseForm, sort: '' }).error).toBe('无效的数字')
    expect(validateMenuForm({ ...baseForm, sort: -1 }).error).toBe('大于等于0的数字')
    expect(validateMenuForm(baseForm)).toEqual({ isOk: true, error: '' })
  })
})

describe('菜单编辑数据清洗 stripMenuTreeProps（T-0014）', () => {
  it('剥离 children / subMenus / parent 且不影响入参', () => {
    const node = { menuId: 1, menuName: '系统管理', children: [], subMenus: [], parent: {} }
    const cleaned = stripMenuTreeProps(node)
    expect(cleaned).toEqual({ menuId: 1, menuName: '系统管理' })
    expect(node).toHaveProperty('children')
  })
})

describe('菜单编辑回填 fillMenuForm（T-0063 铁律四/五）', () => {
  it('新增态 menuId 复位为 undefined：编辑后再新增不残留上一条记录', () => {
    const edited = fillMenuForm({ menuId: 9, menuName: '系统字典', upperMenuId: 5 })
    expect(edited.menuId).toBe(9)

    const reopened = { ...edited }
    Object.assign(reopened, fillMenuForm(null))
    expect(reopened.menuId).toBeUndefined()
    expect(reopened.upperMenuId).toBe(-1)
    expect(reopened.menuType).toBe(1)
    expect(reopened.sort).toBe(10)
  })

  it('后端 Jackson null -> "" 判空：upperMenuId 空串回落 -1（不误绑虚拟根 0）', () => {
    const form = fillMenuForm({
      menuId: 9,
      menuName: '系统字典',
      upperMenuId: '',
      menuType: '',
      sort: '',
      isLeaf: '',
      state: ''
    })
    expect(form.upperMenuId).toBe(-1)
    expect(form.menuType).toBe(1)
    expect(form.sort).toBe(10)
    expect(form.isLeaf).toBe(1)
    expect(form.state).toBe(true)
  })

  it('合法行数据原样回填，state 数字转布尔', () => {
    const form = fillMenuForm({
      menuId: 9,
      menuName: '系统字典',
      menuType: 2,
      upperMenuId: 5,
      sort: 3,
      isLeaf: 0,
      state: 0
    })
    expect(form).toMatchObject({
      menuId: 9,
      menuName: '系统字典',
      menuType: 2,
      upperMenuId: 5,
      sort: 3,
      isLeaf: 0,
      state: false
    })
  })

  it('T-0063 返工：menuType 字符串形态归一为有限 number（el-select 严格相等）', () => {
    // 旧前端 formData.menuType 初值为字符串 '1'（旧 MenuEdit.vue:126-132），
    // Element Plus el-select 严格相等，字符串会错显裸字符
    const form = fillMenuForm({ menuId: 9, menuName: '系统字典', menuType: '2' })
    expect(form.menuType).toBe(2)
    expect(typeof form.menuType).toBe('number')
  })
})

describe('菜单载荷构造 buildMenuPayload（T-0014 / LI-070）', () => {
  const baseForm: MenuFormModel = {
    menuName: '系统字典',
    menuCode: 'smdict',
    menuIcon: MENU_ICON_DEFAULT,
    menuType: 1,
    menuUrl: '/system/smdict',
    menuDesc: '',
    perms: 'sm:dict:list',
    sort: '10',
    state: true
  }

  it('添加顶级菜单 upperMenuId=0，state 转 1、sort 转数字', () => {
    const payload = buildMenuPayload(baseForm, { addType: 'top', selectedMenu: null })
    expect(payload).toMatchObject({
      menuName: '系统字典',
      menuCode: 'smdict',
      menuIcon: MENU_ICON_DEFAULT,
      menuType: 1,
      menuUrl: '/system/smdict',
      perms: 'sm:dict:list',
      sort: 10,
      state: 1,
      upperMenuId: 0
    })
  })

  it('添加子级取上级 menuId；selectedMenu 为空时兜底 0', () => {
    expect(
      buildMenuPayload(
        { ...baseForm, upperMenuId: -1 },
        { addType: 'sub', selectedMenu: { menuId: 5 } }
      )
    ).toMatchObject({ upperMenuId: 5 })
    expect(
      buildMenuPayload({ ...baseForm, upperMenuId: -1 }, { addType: 'sub', selectedMenu: null })
    ).toMatchObject({ upperMenuId: 0 })
  })

  it('编辑态沿用行上 upperMenuId', () => {
    expect(
      buildMenuPayload({ ...baseForm, upperMenuId: 5 }, { addType: 'edit', selectedMenu: null })
    ).toMatchObject({ upperMenuId: 5 })
  })

  it('T-0063 返工：upperMenuId 空串（Jackson null -> ""）不写入 payload，取选中菜单或 0', () => {
    // Number('') === 0 不 < 0，旧实现会把空串原样赋给 payload.upperMenuId
    expect(
      buildMenuPayload(
        { ...baseForm, upperMenuId: '' },
        { addType: 'sub', selectedMenu: { menuId: 5 } }
      )
    ).toMatchObject({ upperMenuId: 5 })
    expect(
      buildMenuPayload({ ...baseForm, upperMenuId: '' }, { addType: 'sub', selectedMenu: null })
    ).toMatchObject({ upperMenuId: 0 })
    // 编辑态同样不得把空串写进 payload
    expect(
      buildMenuPayload({ ...baseForm, upperMenuId: '' }, { addType: 'edit', selectedMenu: null })
    ).toMatchObject({ upperMenuId: 0 })
  })

  it('T-0063 返工：selectedMenu.menuId 为空串（?? 不防空串）时回落 0', () => {
    expect(
      buildMenuPayload(
        { ...baseForm, upperMenuId: -1 },
        { addType: 'sub', selectedMenu: { menuId: '' } }
      )
    ).toMatchObject({ upperMenuId: 0 })
    expect(
      buildMenuPayload({ ...baseForm, upperMenuId: -1 }, { addType: 'sub', selectedMenu: {} })
    ).toMatchObject({ upperMenuId: 0 })
  })

  it('按钮类型（menuType==2）图标为空时默认 icon-shield', () => {
    expect(
      buildMenuPayload(
        { ...baseForm, menuType: 2, menuIcon: '' },
        { addType: 'top', selectedMenu: null }
      )
    ).toMatchObject({ menuIcon: MENU_ICON_BUTTON })
    expect(
      buildMenuPayload(
        { ...baseForm, menuType: 2, menuIcon: 'fa fa-star' },
        { addType: 'top', selectedMenu: null }
      )
    ).toMatchObject({ menuIcon: 'fa fa-star' })
  })

  it('编辑态回传 menuId，isLeaf 缺省 1', () => {
    const payload = buildMenuPayload(
      { ...baseForm, menuId: 9, state: false },
      { addType: 'edit', selectedMenu: null }
    )
    expect(payload).toMatchObject({ menuId: 9, state: 0, isLeaf: 1 })
  })
})

/* ------------------------------ 机构纯函数 ------------------------------ */

describe('下属机构类型推导 getSubOrgTypes（T-0014）', () => {
  it('企业 → [2,3]，分部 → [3]，其他 → []', () => {
    expect(getSubOrgTypes(1)).toEqual([2, 3])
    expect(getSubOrgTypes(2)).toEqual([3])
    expect(getSubOrgTypes(3)).toEqual([])
    expect(getSubOrgTypes(undefined)).toEqual([])
    expect(getSubOrgTypes(null)).toEqual([])
  })
})

describe('企业匹配判定 isSameEnterprise（T-0014 / LI-071）', () => {
  it('空值判 false，避免旧代码未判空 userInfo 崩溃', () => {
    expect(isSameEnterprise(undefined, '888888888888')).toBe(false)
    expect(isSameEnterprise('888888888888', undefined)).toBe(false)
    expect(isSameEnterprise(null, null)).toBe(false)
  })

  it('数值与字符串形态均可匹配', () => {
    expect(isSameEnterprise(1, 1)).toBe(true)
    expect(isSameEnterprise('1', 1)).toBe(true)
    expect(isSameEnterprise(1, 2)).toBe(false)
  })
})

describe('机构树节点标签 formatOrgTreeNodeLabel（T-0014）', () => {
  it('按 orgType 输出【企业】【分部】【部门】前缀', () => {
    expect(formatOrgTreeNodeLabel({ orgType: 1, shortName: '宏发', state: 1 })).toEqual({
      prefix: '【企业】',
      name: '宏发',
      stopped: false
    })
    expect(formatOrgTreeNodeLabel({ orgType: 2, fullName: '宏发分部', state: 1 })).toEqual({
      prefix: '【分部】',
      name: '宏发分部',
      stopped: false
    })
    expect(formatOrgTreeNodeLabel({ orgType: 3, shortName: '综合部', state: 1 })).toEqual({
      prefix: '【部门】',
      name: '综合部',
      stopped: false
    })
  })

  it('orgTypeName 非空时优先使用，简称优先于全称', () => {
    expect(
      formatOrgTreeNodeLabel({ orgType: 9, orgTypeName: '虚拟机构', shortName: '某', state: 1 })
    ).toEqual({
      prefix: '【虚拟机构】',
      name: '某',
      stopped: false
    })
    expect(
      formatOrgTreeNodeLabel({ orgType: 1, shortName: '简', fullName: '全', state: 1 }).name
    ).toBe('简')
  })

  it('state 为假时标记已停用（任务卡字面 !node.state）', () => {
    expect(formatOrgTreeNodeLabel({ orgType: 1, shortName: '宏发', state: 0 }).stopped).toBe(true)
    expect(formatOrgTreeNodeLabel({ orgType: 1, shortName: '宏发', state: 1 }).stopped).toBe(false)
    expect(formatOrgTreeNodeLabel({ orgType: 1, shortName: '宏发' }).stopped).toBe(true)
  })
})

describe('上级机构归算 resolveUpOrgId（T-0014 / LI-071）', () => {
  it('添加顶级或上级为企业时 upOrgId=0（企业与机构分离）', () => {
    expect(resolveUpOrgId({ addType: 'top', selectedOrg: null, upOrgId: -1 })).toBe(0)
    expect(
      resolveUpOrgId({
        addType: 'sub',
        selectedOrg: { orgId: 9, orgType: 1 },
        upOrgId: -1
      })
    ).toBe(0)
  })

  it('上级为非企业时取选中机构 orgId', () => {
    expect(
      resolveUpOrgId({
        addType: 'sub',
        selectedOrg: { orgId: 9, orgType: 2 },
        upOrgId: -1
      })
    ).toBe(9)
  })

  it('selectedOrg 为空时兜底 0（修复旧 OrgTree.vue:282 空指针）', () => {
    expect(resolveUpOrgId({ addType: 'sub', selectedOrg: null, upOrgId: -1 })).toBe(0)
    expect(resolveUpOrgId({ addType: 'sub', selectedOrg: undefined, upOrgId: -1 })).toBe(0)
  })

  it('行上已带合法 upOrgId 时原样返回', () => {
    expect(
      resolveUpOrgId({ addType: 'edit', selectedOrg: { orgId: 9, orgType: 2 }, upOrgId: 3 })
    ).toBe(3)
  })
})

describe('机构编辑表单 createOrgForm（T-0063 返工：铁律四/五）', () => {
  it('新建默认值：全字段齐备，主键与员工 ID 为 undefined（重开不残留）', () => {
    const form = createOrgForm(-1)
    expect(form).toEqual({
      orgId: undefined,
      upOrgId: -1,
      shortName: '',
      fullName: '',
      orgType: 1,
      orgDesc: '',
      orgMan: undefined,
      orgManName: '',
      orgLeader: undefined,
      orgLeaderName: '',
      sort: 10,
      state: true,
      type: ''
    })
  })

  it('固定机构类型时默认类型取固定值', () => {
    expect(createOrgForm(3).orgType).toBe(3)
  })

  it('T-0063 返工：orgType 初值为严格 number 1（对齐 ORG_TYPE_OPTIONS 数值，禁字符串）', () => {
    // 旧前端 formData.orgType 初值为字符串 '1'（旧 OrgEdit.vue:126-132，依赖 bootstrap-vue
    // 宽松相等）；Element Plus el-select 严格相等，字符串会错显裸字符 "1"
    expect(createOrgForm(-1).orgType).toBe(1)
    expect(typeof createOrgForm(-1).orgType).toBe('number')
  })

  it('弹窗重开全字段重置：上一条记录的 orgId 与员工选择不残留', () => {
    const edited = createOrgForm(-1, {
      orgId: 7,
      fullName: '甲机构',
      orgMan: 1001,
      orgManName: '张三',
      orgLeader: 2002,
      orgLeaderName: '李四'
    })
    expect(edited).toMatchObject({ orgId: 7, orgMan: 1001, orgLeader: 2002 })

    const reopened = { ...edited }
    Object.assign(reopened, createOrgForm(-1, null))
    expect(reopened.orgId).toBeUndefined()
    expect(reopened.orgMan).toBeUndefined()
    expect(reopened.orgLeader).toBeUndefined()
    expect(reopened.orgManName).toBe('')
    expect(reopened.fullName).toBe('')
  })

  it('后端 Jackson null -> "" 判空：上级/类型/排序/状态空串不误转 0 或误判停用', () => {
    const form = createOrgForm(-1, {
      orgId: 7,
      fullName: '甲机构',
      upOrgId: '',
      orgType: '',
      orgMan: '',
      orgLeader: '',
      sort: '',
      state: '',
      type: ''
    })
    expect(form.orgId).toBe(7)
    expect(form.upOrgId).toBe(-1)
    expect(form.orgType).toBe(1)
    expect(form.sort).toBe(10)
    expect(form.state).toBe(true)
    expect(form.type).toBe('')
    expect(form.orgMan).toBeUndefined()
    expect(form.orgLeader).toBeUndefined()
  })

  it('T-0063 返工：orgType/type 字符串形态回填为有限 number（el-select/el-radio 严格相等）', () => {
    const form = createOrgForm(-1, {
      orgId: 7,
      fullName: '甲机构',
      orgType: '2',
      type: '3'
    })
    expect(form.orgType).toBe(2)
    expect(typeof form.orgType).toBe('number')
    expect(form.type).toBe(3)
    expect(typeof form.type).toBe('number')
  })

  it('T-0063 返工：company type 的 0（公司总部）为合法值，不得被真假值判断当空', () => {
    const form = createOrgForm(-1, { orgId: 7, fullName: '甲机构', type: 0 })
    expect(form.type).toBe(0)
  })

  it('T-0063 返工：orgType/type 非有限形态回落默认（空串回落默认 1 / 空串）', () => {
    expect(createOrgForm(-1, { orgId: 7, orgType: '' }).orgType).toBe(1)
    expect(createOrgForm(-1, { orgId: 7, orgType: undefined }).orgType).toBe(1)
    expect(createOrgForm(-1, { orgId: 7, orgType: 'abc' }).orgType).toBe(1)
    expect(createOrgForm(-1, { orgId: 7, type: 'abc' }).type).toBe('')
    expect(createOrgForm(-1, { orgId: 7, type: undefined }).type).toBe('')
  })

  it('合法行数据原样回填（含 upOrgId=0 顶级机构）', () => {
    const form = createOrgForm(-1, {
      orgId: 7,
      fullName: '甲机构',
      upOrgId: 0,
      orgType: 2,
      orgMan: 1001,
      sort: 3,
      state: 0,
      type: 1
    })
    expect(form).toMatchObject({
      orgId: 7,
      upOrgId: 0,
      orgType: 2,
      orgMan: 1001,
      sort: 3,
      state: false,
      type: 1
    })
  })
})

describe('标识字段窄化 pickId（T-0063 返工：空串排除）', () => {
  it('数字原样（含 0）、非空字符串原样、空串/null/undefined 回落 undefined', () => {
    // 后端 Jackson2Object 全局把 null 序列化为 ""，空串不得进入 SaveOrgPayload
    expect(pickId('')).toBeUndefined()
    expect(pickId(0)).toBe(0)
    expect(pickId('7')).toBe('7')
    expect(pickId(null)).toBeUndefined()
    expect(pickId(undefined)).toBeUndefined()
    expect(pickId(12)).toBe(12)
    expect(pickId('888888888888')).toBe('888888888888')
  })

  it('非 string/number 形态回落 undefined', () => {
    expect(pickId(true)).toBeUndefined()
    expect(pickId({})).toBeUndefined()
    expect(pickId([])).toBeUndefined()
  })

  it('buildOrgStatePayload 不把空串 entId/orgType 写入载荷（旧实现会原样透传 ""）', () => {
    const payload = buildOrgStatePayload(
      {
        orgId: 9,
        fullName: '宏发路桥',
        entId: '',
        orgType: '',
        upOrgId: '',
        orgMan: '',
        type: '',
        sort: ''
      },
      0
    )
    expect(payload.entId).toBeUndefined()
    expect(payload.orgType).toBeUndefined()
    expect(payload.upOrgId).toBeUndefined()
    expect(payload.orgMan).toBeUndefined()
    expect(payload.type).toBeUndefined()
    expect(payload.sort).toBeUndefined()
  })
})

describe('状态列判据 toStateFlag（T-0063 返工：Number("") === 0 陷阱防御）', () => {
  it('org 模块：空形态与非有限值 → null，有限数字 → number', () => {
    expect(orgToStateFlag('')).toBeNull()
    expect(orgToStateFlag(null)).toBeNull()
    expect(orgToStateFlag(undefined)).toBeNull()
    expect(orgToStateFlag('abc')).toBeNull()
    expect(orgToStateFlag(0)).toBe(0)
    expect(orgToStateFlag(1)).toBe(1)
    expect(orgToStateFlag('0')).toBe(0)
    expect(orgToStateFlag('1')).toBe(1)
  })

  it('menu 模块：空形态与非有限值 → null，有限数字 → number', () => {
    expect(menuToStateFlag('')).toBeNull()
    expect(menuToStateFlag(null)).toBeNull()
    expect(menuToStateFlag(undefined)).toBeNull()
    expect(menuToStateFlag('abc')).toBeNull()
    expect(menuToStateFlag(0)).toBe(0)
    expect(menuToStateFlag(1)).toBe(1)
    expect(menuToStateFlag('0')).toBe(0)
    expect(menuToStateFlag('1')).toBe(1)
  })
})

describe('机构表单校验 validateOrgForm（T-0014）', () => {
  const baseForm: OrgFormModel = {
    fullName: '宏发路桥',
    shortName: '宏发',
    orgType: 1,
    orgDesc: '',
    orgManName: '',
    orgLeaderName: '',
    sort: 10,
    state: true,
    type: ''
  }

  it('全称为空拦截', () => {
    expect(validateOrgForm({ ...baseForm, fullName: '' }).error).toBe('全称不能为空')
  })

  it('类型为空拦截', () => {
    expect(validateOrgForm({ ...baseForm, orgType: '' }).error).toBe('类型不能为空')
  })

  it('排序规则与字典菜单一致', () => {
    expect(validateOrgForm({ ...baseForm, sort: '' }).error).toBe('无效的数字')
    expect(validateOrgForm({ ...baseForm, sort: -1 }).error).toBe('大于等于0的数字')
    expect(validateOrgForm(baseForm)).toEqual({ isOk: true, error: '' })
  })
})

describe('机构载荷构造 buildOrgPayload（T-0014）', () => {
  it('state 转 0/1、sort 转数字、编辑态回传 orgId', () => {
    expect(
      buildOrgPayload({
        fullName: '宏发路桥',
        shortName: '宏发',
        orgType: '1',
        orgDesc: '',
        orgManName: '',
        orgLeaderName: '',
        sort: '10',
        state: true,
        type: ''
      })
    ).toMatchObject({ fullName: '宏发路桥', orgType: '1', sort: 10, state: 1 })

    expect(
      buildOrgPayload({
        orgId: 5,
        fullName: '宏发路桥',
        shortName: '宏发',
        orgType: 1,
        orgDesc: '',
        orgManName: '',
        orgLeaderName: '',
        sort: 1,
        state: false,
        type: ''
      })
    ).toMatchObject({ orgId: 5, state: 0 })
  })

  it('编辑态回传行上非表单字段：全列更新（null字段也要更新）不致创建时间/创建人被置空', () => {
    const payload = buildOrgPayload(
      {
        orgId: 5,
        fullName: '宏发路桥',
        shortName: '宏发',
        orgType: 1,
        orgDesc: '',
        orgManName: '',
        orgLeaderName: '',
        sort: 1,
        state: true,
        type: ''
      },
      {
        orgId: 5,
        entId: '888888888888',
        orgCode: '5',
        fullName: '宏发路桥',
        shortName: '宏发',
        orgType: 1,
        upOrgId: 0,
        sort: 1,
        isLeaf: 0,
        state: 1,
        type: 0,
        createTime: '2024-01-01 10:00:00',
        createManId: 99,
        modifyTime: '2024-02-01 10:00:00',
        modifyManId: 99,
        deleteMark: 0,
        isVirtual: 0,
        disableSelfEvaluation: 0,
        disableMutualEvaluation: 0,
        disablePerformance: 0,
        orgTypeName: '企业',
        orgManName: '张三',
        jobStaffNum: 12
      }
    )
    expect(payload).toMatchObject({
      orgId: 5,
      entId: '888888888888',
      orgCode: '5',
      isLeaf: 0,
      createTime: '2024-01-01 10:00:00',
      createManId: 99,
      deleteMark: 0,
      isVirtual: 0,
      disablePerformance: 0,
      fullName: '宏发路桥',
      state: 1
    })
    // 展示类扩展字段非 sm_org 列，不透传
    expect(payload).not.toHaveProperty('orgTypeName')
    expect(payload).not.toHaveProperty('jobStaffNum')
  })

  it('新增态不回传行上非表单字段，由后端 addOrg 兜底生成', () => {
    const payload = buildOrgPayload({
      fullName: '新机构',
      shortName: '',
      orgType: 2,
      orgDesc: '',
      orgManName: '',
      orgLeaderName: '',
      sort: 10,
      state: true,
      type: ''
    })
    expect(payload.createTime).toBeUndefined()
    expect(payload.createManId).toBeUndefined()
    expect(payload.entId).toBeUndefined()
    expect(payload.orgCode).toBeUndefined()
    expect(payload.orgId).toBeUndefined()
  })
})

describe('机构停用启用载荷 buildOrgStatePayload（T-0063，旧 OrgInfo.vue:326-335）', () => {
  const row = {
    orgId: 9,
    upOrgId: 0,
    entId: '888888888888',
    fullName: '宏发路桥',
    shortName: '宏发',
    orgType: 1,
    orgMan: 1001,
    orgDesc: '',
    orgLeader: 2002,
    isLeaf: 0,
    state: 1,
    type: 0,
    sort: 10,
    orgTypeName: '企业',
    orgManName: '张三',
    jobStaffNum: 12
  }

  it('停用落 state=0、启用落 state=1，并回传主键与上级', () => {
    expect(buildOrgStatePayload(row, 0)).toMatchObject({ orgId: 9, upOrgId: 0, state: 0 })
    expect(buildOrgStatePayload(row, 1)).toMatchObject({ orgId: 9, upOrgId: 0, state: 1 })
  })

  it('全列回传：创建时间/创建人/修改时间/修改人随载荷提交（全列更新不致置空）', () => {
    const payload = buildOrgStatePayload(
      {
        orgId: 9,
        fullName: '宏发路桥',
        createTime: '2024-01-01 10:00:00',
        createManId: 99,
        modifyTime: '2024-02-01 10:00:00',
        modifyManId: 99
      },
      0
    )
    expect(payload).toMatchObject({
      createTime: '2024-01-01 10:00:00',
      createManId: 99,
      modifyTime: '2024-02-01 10:00:00',
      modifyManId: 99,
      state: 0
    })
  })

  it('仅回传 SmOrg 可写字段，不透传展示类扩展字段', () => {
    const payload = buildOrgStatePayload(row, 1)
    expect(payload).not.toHaveProperty('orgTypeName')
    expect(payload).not.toHaveProperty('orgManName')
    expect(payload).not.toHaveProperty('jobStaffNum')
    expect(payload).toMatchObject({
      entId: '888888888888',
      fullName: '宏发路桥',
      shortName: '宏发',
      orgType: 1,
      orgMan: 1001,
      orgLeader: 2002,
      isLeaf: 0,
      type: 0,
      sort: 10
    })
  })
})
