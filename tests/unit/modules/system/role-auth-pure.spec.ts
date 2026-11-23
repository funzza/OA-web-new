import { describe, it, expect } from 'vitest'
import { asDirtyBackendPayload } from '../../../helpers'
import {
  validateRoleForm,
  buildRolePayload,
  formatMenuTree,
  collectMenuDefaultCheckedKeys,
  collectMenuAuthIds,
  formatFlowTree,
  collectFlowDefaultCheckedKeys,
  isFlowLeafNode,
  collectFlowLeafIds,
  dedupeIds,
  dedupeByIds,
  joinIds,
  getTotalPages,
  sliceOrgPage,
  ORG_PAGE_SIZE,
  checkRoleBatchOption,
  ROLE_BATCH_OPTION_META,
  buildRoleNamesText,
  formatUserTypeText,
  isOrgPageAllChecked,
  toStateFlag,
  type RoleFormModel
} from '@/modules/system/role-auth/composables/roleAuthPure'
import type { MenuTreeNode, FlowTreeNode, RoleItem } from '@/api/system/roleAuth'

describe('角色表单校验 validateRoleForm（T-0015）', () => {
  const baseForm: RoleFormModel = {
    roleName: '系统管理员',
    roleDesc: '描述',
    sort: 10,
    state: true
  }

  it('角色名称为空或纯空白时拦截', () => {
    expect(validateRoleForm({ ...baseForm, roleName: '' })).toEqual({
      isOk: false,
      error: '角色名称不能为空'
    })
    expect(validateRoleForm({ ...baseForm, roleName: '   ' })).toEqual({
      isOk: false,
      error: '角色名称不能为空'
    })
  })

  it('排序为空时拦截', () => {
    expect(validateRoleForm({ ...baseForm, sort: '' })).toEqual({
      isOk: false,
      error: '排序不能为空'
    })
    expect(
      validateRoleForm({ ...baseForm, sort: asDirtyBackendPayload<number>(undefined) })
    ).toEqual({
      isOk: false,
      error: '排序不能为空'
    })
  })

  it('排序为负数或非数字时拦截', () => {
    expect(validateRoleForm({ ...baseForm, sort: -1 })).toEqual({
      isOk: false,
      error: '请输入大于等于0的数字'
    })
    expect(validateRoleForm({ ...baseForm, sort: 'abc' })).toEqual({
      isOk: false,
      error: '请输入大于等于0的数字'
    })
  })

  it('合法表单通过且允许排序为 0', () => {
    expect(validateRoleForm({ ...baseForm, sort: 0 })).toEqual({ isOk: true, error: '' })
    expect(validateRoleForm({ ...baseForm, sort: '5' })).toEqual({ isOk: true, error: '' })
  })
})

describe('角色请求体构造 buildRolePayload（T-0015）', () => {
  it('新增态不回传 roleId，state 转 0/1、sort 转数字', () => {
    expect(
      buildRolePayload({ roleName: ' 角色甲 ', roleDesc: '描述', sort: '8', state: true })
    ).toEqual({
      roleName: '角色甲',
      roleDesc: '描述',
      sort: 8,
      state: 1
    })
    expect(buildRolePayload({ roleName: '角色乙', roleDesc: '', sort: 0, state: false })).toEqual({
      roleName: '角色乙',
      roleDesc: '',
      sort: 0,
      state: 0
    })
  })

  it('编辑态回传 roleId', () => {
    expect(
      buildRolePayload({ roleId: 99, roleName: '角色丙', roleDesc: 'x', sort: 3, state: true })
    ).toEqual({ roleId: 99, roleName: '角色丙', roleDesc: 'x', sort: 3, state: 1 })
  })

  it('roleId 为空串时按新增态处理', () => {
    const payload = buildRolePayload({
      roleId: '',
      roleName: '角色丁',
      roleDesc: '',
      sort: 1,
      state: true
    })
    expect(payload.roleId).toBeUndefined()
  })
})

describe('菜单权限树格式化与默认勾选（T-0015）', () => {
  const rawTree: MenuTreeNode[] = [
    {
      menuId: 1,
      menuName: '系统管理',
      menuType: 1,
      checked: true,
      subMenus: [
        { menuId: 11, menuName: '角色管理', checked: true, subMenus: [] },
        { menuId: 12, menuName: '菜单配置', checked: false, subMenus: undefined }
      ]
    },
    { menuId: 2, menuName: '流程中心', checked: false }
  ]

  it('formatMenuTree 把 subMenus 归一为 children 并把 checked 归一为布尔', () => {
    const tree = formatMenuTree(rawTree)
    expect(tree).toHaveLength(2)
    expect(tree[0].children).toHaveLength(2)
    expect(tree[0].children[0].menuId).toBe(11)
    expect(tree[0].children[1].children).toEqual([])
    expect(tree[0].checked).toBe(true)
    expect(tree[1].checked).toBe(false)
  })

  it('formatMenuTree 对非数组输入返回空数组', () => {
    expect(formatMenuTree(undefined)).toEqual([])
    expect(formatMenuTree(null)).toEqual([])
    expect(formatMenuTree(asDirtyBackendPayload<MenuTreeNode[]>('x'))).toEqual([])
  })

  it('collectMenuDefaultCheckedKeys 仅收集叶子节点 menuId（父态由 el-tree 依据子态自动计算，P0 越权修复）', () => {
    // fixture：父节点 1 checked:true、子 11 checked:true、子 12 checked:false
    // 旧实现返回 [1, 11] 会把父键塞进 default-checked-keys，经 el-tree setChecked(true, deep)
    // 级联强制全选子 12；新实现仅收叶子，只返回 [11]
    expect(collectMenuDefaultCheckedKeys(formatMenuTree(rawTree))).toEqual([11])
  })

  it('collectMenuAuthIds 收集全选 + 半选（祖先）节点并去重（LI-073）', () => {
    const ids = collectMenuAuthIds(
      [{ menuId: 1 }, { menuId: 11 }, { menuId: 1 }],
      [{ menuId: 1 }, { menuId: 12 }]
    )
    expect(ids).toEqual([1, 11, 12])
  })

  it('collectMenuAuthIds 过滤空值且半选缺省为空数组', () => {
    expect(collectMenuAuthIds([{ menuId: '' }, { menuId: 5 }])).toEqual([5])
    expect(collectMenuAuthIds([{ menuId: 5 }])).toEqual([5])
  })
})

describe('流程权限树格式化与叶子收集（T-0015）', () => {
  const rawTree: FlowTreeNode[] = [
    {
      id: 100,
      name: '行政分类',
      checked: true,
      childrens: [
        { id: 1001, name: '出差申请', checked: true, childrens: null },
        { id: 1002, name: '休假申请', checked: false, childrens: null }
      ]
    },
    { id: 200, name: '财务分类', checked: false, childrens: [] }
  ]

  it('formatFlowTree 把 childrens 归一为 children', () => {
    const tree = formatFlowTree(rawTree)
    expect(tree).toHaveLength(2)
    expect(tree[0].children).toHaveLength(2)
    expect(tree[0].children[0].id).toBe(1001)
    expect(tree[0].children[0].children).toEqual([])
  })

  it('formatFlowTree 生成 nodeKey：分类 cate_ 前缀、流程叶子 wf_ 前缀，且原 id 保持不动', () => {
    const tree = formatFlowTree(rawTree)
    expect(tree[0].nodeKey).toBe('cate_100')
    expect(tree[0].id).toBe(100)
    expect(tree[0].children[0].nodeKey).toBe('wf_1001')
    expect(tree[0].children[0].id).toBe(1001)
    // 财务分类 childrens 为空数组：按「有无子节点」规则归为叶子态 wf_ 前缀
    // （后端 createWfNode 仅在 wfInfos 非空时才挂载分类，DataAuthController.java:161，
    // 线上不会出现空 childrens 的分类节点）
    expect(tree[1].nodeKey).toBe('wf_200')
  })

  it('formatFlowTree 对 wfCateId === wfId 同号场景生成不同 nodeKey（分类/流程命名空间隔离）', () => {
    const collisionTree: FlowTreeNode[] = [
      {
        id: 100,
        name: '行政分类',
        checked: true,
        childrens: [
          { id: 1001, name: '出差申请', checked: true, childrens: null },
          { id: 1002, name: '休假申请', checked: false, childrens: null }
        ]
      },
      {
        id: 200,
        name: '财务分类',
        checked: false,
        childrens: [{ id: 100, name: '报销流程', checked: false, childrens: null }]
      }
    ]
    const tree = formatFlowTree(collisionTree)
    // 分类 100 与流程 100 数值同号，nodeKey 必须不同（旧 node-key="id" 会 nodesMap 键覆盖）
    expect(tree[0].nodeKey).toBe('cate_100')
    expect(tree[1].children[0].nodeKey).toBe('wf_100')
    expect(tree[0].nodeKey).not.toBe(tree[1].children[0].nodeKey)
  })

  it('collectFlowDefaultCheckedKeys 仅收集叶子节点 nodeKey（父/分类键不进入，P0 越权修复）', () => {
    // fixture：分类 100 checked:true、叶子 1001 checked:true、叶子 1002 checked:false
    // 旧实现返回 [100, 1001] 会把分类键塞进 default-checked-keys 级联误勾 1002；
    // 新实现仅收叶子 nodeKey，只返回 ['wf_1001']
    expect(collectFlowDefaultCheckedKeys(formatFlowTree(rawTree))).toEqual(['wf_1001'])
  })

  it('collectFlowDefaultCheckedKeys 对 wfCateId === wfId 同号场景也只收已勾选叶子', () => {
    const collisionTree: FlowTreeNode[] = [
      {
        id: 100,
        name: '行政分类',
        checked: true,
        childrens: [
          { id: 1001, name: '出差申请', checked: true, childrens: null },
          { id: 1002, name: '休假申请', checked: false, childrens: null }
        ]
      },
      {
        id: 200,
        name: '财务分类',
        checked: false,
        childrens: [{ id: 100, name: '报销流程', checked: true, childrens: null }]
      }
    ]
    expect(collectFlowDefaultCheckedKeys(formatFlowTree(collisionTree))).toEqual([
      'wf_1001',
      'wf_100'
    ])
  })

  it('isFlowLeafNode 仅无子节点为叶子', () => {
    expect(isFlowLeafNode({ children: [] })).toBe(true)
    expect(isFlowLeafNode({ children: [{ id: 1 }] })).toBe(false)
    expect(isFlowLeafNode(null)).toBe(true)
  })

  it('collectFlowLeafIds 仅收集叶子流程 id（分类 id 不提交）', () => {
    const ids = collectFlowLeafIds([
      { id: 100, children: [{ id: 1001 }] },
      { id: 1001, children: [] },
      { id: 1002, children: [] },
      { id: '', children: [] }
    ])
    expect(ids).toEqual([1001, 1002])
  })
})

describe('ID 去重与拼接（T-0015 / LI-074）', () => {
  it('dedupeIds 保持首次出现顺序去重', () => {
    expect(dedupeIds([1, '1', 2, 1, 3])).toEqual([1, 2, 3])
  })

  it('dedupeByIds 按主键提取函数去重', () => {
    const list = [
      { userId: 1, userName: '甲' },
      { userId: 2, userName: '乙' },
      { userId: 1, userName: '甲重复' }
    ]
    expect(dedupeByIds(list, (item) => item.userId)).toEqual([
      { userId: 1, userName: '甲' },
      { userId: 2, userName: '乙' }
    ])
  })

  it('dedupeByIds 对非数组输入返回空数组', () => {
    expect(
      dedupeByIds(
        asDirtyBackendPayload<Array<{ userId: number }>>(undefined),
        (item: { userId: number }) => item.userId
      )
    ).toEqual([])
    expect(dedupeByIds([] as Array<{ userId: number }>, (item) => item.userId)).toEqual([])
  })

  it('joinIds 过滤空值并按逗号拼接', () => {
    expect(joinIds([1, 2, 3])).toBe('1,2,3')
    expect(
      joinIds([
        1,
        '',
        asDirtyBackendPayload<number>(null),
        asDirtyBackendPayload<number>(undefined),
        4
      ])
    ).toBe('1,4')
    expect(joinIds([])).toBe('')
  })
})

describe('机构范围前端分页（T-0015 / LI-074）', () => {
  const list = Array.from({ length: 25 }, (_, index) => index + 1)

  it('sliceOrgPage 首页取前 10 条', () => {
    expect(sliceOrgPage(list, 1, ORG_PAGE_SIZE)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  })

  it('sliceOrgPage 第 3 页取 21-25 共 5 条', () => {
    expect(sliceOrgPage(list, 3, ORG_PAGE_SIZE)).toEqual([21, 22, 23, 24, 25])
  })

  it('sliceOrgPage 页码非法（0 / 负数 / NaN / 空串）时钳位为第 1 页（修复旧 currPage 初值 "" 的空白 bug）', () => {
    expect(sliceOrgPage(list, 0)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    expect(sliceOrgPage(list, -5)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    expect(sliceOrgPage(list, Number.NaN)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    expect(sliceOrgPage(list, asDirtyBackendPayload<number>(''))).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10
    ])
  })

  it('sliceOrgPage 页码超出总页数时返回空数组', () => {
    expect(sliceOrgPage(list, 99)).toEqual([])
  })

  it('getTotalPages 计算总页数', () => {
    expect(getTotalPages(25, 10)).toBe(3)
    expect(getTotalPages(20, 10)).toBe(2)
    expect(getTotalPages(0)).toBe(0)
  })
})

describe('角色批量操作校验 checkRoleBatchOption（T-0015）', () => {
  const enabledRole: RoleItem = { roleId: 1, roleName: '已启用角色', state: 1 }
  const disabledRole: RoleItem = { roleId: 2, roleName: '已停用角色', state: 0 }

  it('空选中拦截', () => {
    expect(checkRoleBatchOption([], 1)).toEqual({
      isOk: false,
      ids: [],
      error: '请选择需要操作的信息！'
    })
  })

  it('批量删除无状态限制', () => {
    expect(checkRoleBatchOption([enabledRole, disabledRole], 1)).toEqual({
      isOk: true,
      ids: [1, 2],
      error: ''
    })
  })

  it('批量启用要求全部已停用', () => {
    expect(checkRoleBatchOption([disabledRole, disabledRole], 2)).toEqual({
      isOk: true,
      ids: [2, 2],
      error: ''
    })
    expect(checkRoleBatchOption([enabledRole, disabledRole], 2)).toEqual({
      isOk: false,
      ids: [1, 2],
      error: '不能启用已经启用的信息！'
    })
  })

  it('批量停用要求全部已启用', () => {
    expect(checkRoleBatchOption([enabledRole], 3)).toEqual({ isOk: true, ids: [1], error: '' })
    expect(checkRoleBatchOption([enabledRole, disabledRole], 3)).toEqual({
      isOk: false,
      ids: [1, 2],
      error: '不能停用已经停用的信息！'
    })
  })

  it('批量文案元数据与旧版一致', () => {
    expect(ROLE_BATCH_OPTION_META[1]).toEqual({
      confirmMsg: '您确认删除选中的信息吗？',
      successMsg: '删除成功！'
    })
    expect(ROLE_BATCH_OPTION_META[2]).toEqual({
      confirmMsg: '您确认启用选中的信息吗？',
      successMsg: '启用成功！'
    })
    expect(ROLE_BATCH_OPTION_META[3]).toEqual({
      confirmMsg: '您确认停用选中的信息吗？',
      successMsg: '停用成功！'
    })
  })
})

describe('展示辅助函数（T-0015）', () => {
  it('buildRoleNamesText 按旧格式拼接角色配置情况', () => {
    expect(buildRoleNamesText([{ roleName: '系统管理员' }, { roleName: '部门经理' }])).toBe(
      ' 【系统管理员】 【部门经理】'
    )
    expect(buildRoleNamesText([])).toBe('')
    expect(buildRoleNamesText(undefined)).toBe('')
  })

  it('formatUserTypeText 账号类型文案', () => {
    expect(formatUserTypeText(1)).toBe('系统管理员')
    expect(formatUserTypeText(2)).toBe('管理员')
    expect(formatUserTypeText(3)).toBe('普通用户')
    expect(formatUserTypeText('1')).toBe('系统管理员')
    expect(formatUserTypeText(9)).toBe('-')
    expect(formatUserTypeText(undefined)).toBe('-')
  })

  it('isOrgPageAllChecked 判断当前页是否全部选中', () => {
    const pageList = [{ orgId: 1 }, { orgId: 2 }]
    expect(isOrgPageAllChecked(pageList, [1, 2])).toBe(true)
    expect(isOrgPageAllChecked(pageList, [1])).toBe(false)
    expect(isOrgPageAllChecked([], [])).toBe(false)
  })
})

describe('状态标记归一 toStateFlag（Jackson null→"" 空串陷阱防御）', () => {
  it('空形态（空串 / null / undefined）返回 null，模板走 v-else "-" 分支', () => {
    expect(toStateFlag('')).toBeNull()
    expect(toStateFlag(null)).toBeNull()
    expect(toStateFlag(undefined)).toBeNull()
  })

  it('有限数字（含数字字符串）归一为 number', () => {
    expect(toStateFlag(0)).toBe(0)
    expect(toStateFlag(1)).toBe(1)
    expect(toStateFlag('0')).toBe(0)
    expect(toStateFlag('1')).toBe(1)
  })

  it('非有限值（NaN / 非数字字符串）返回 null', () => {
    expect(toStateFlag('abc')).toBeNull()
    expect(toStateFlag(Number.NaN)).toBeNull()
  })
})
