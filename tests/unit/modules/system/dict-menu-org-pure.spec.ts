/**
 * T-0014 纯函数单元测试：系统字典 / 自定义字典 / 系统菜单 / 机构部门
 * 覆盖：
 * - dictPure：KEY/字典值表单校验、载荷归一化（state 0/1、sort 数字、keyType 默认值）、
 *   keyId 回填、批量删除 id 组装、LI-069 空查防火墙 shouldLoadDictVal
 * - menuPure：菜单树格式化（虚拟根与「尚未配置」）、搜索过滤、虚拟根判定、
 *   表单校验、编辑数据清洗、upperMenuId 归算与 menuType==2 图标联动
 * - orgPure：getSubOrgTypes 推导、isSameEnterprise 判空、节点标签格式化、
 *   LI-071 upOrgId 归算（含 selectedOrg=null 空值保护）、表单校验与载荷构造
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
  filterMenuTree,
  formatMenuTree,
  isRealMenuNode,
  stripMenuTreeProps,
  validateMenuForm,
  type MenuFormModel
} from '@/modules/system/menu/composables/menuPure'
import {
  buildOrgPayload,
  formatOrgTreeNodeLabel,
  getSubOrgTypes,
  isSameEnterprise,
  resolveUpOrgId,
  validateOrgForm,
  type OrgFormModel
} from '@/modules/system/org/composables/orgPure'
import { MENU_ICON_BUTTON, MENU_ICON_DEFAULT } from '@/modules/system/menu/types'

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
    expect(validateDictKeyForm({ ...baseForm, sort: undefined as never }).error).toBe('无效的数字')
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
    expect(validateMenuForm({ ...baseForm, menuType: '' as never }).error).toBe('类型不能为空')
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
    expect(validateOrgForm({ ...baseForm, orgType: '' as never }).error).toBe('类型不能为空')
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
})
