import { describe, expect, it } from 'vitest'
import type { MenuNode } from '@/api'
import {
  findMenuAncestors,
  flattenNavMenuItems,
  getFallbackParentPaths,
  normalizeMenuPath,
  resolveNavMatch,
  transformMenuTree,
  type NavMenuItem
} from '@/layouts/composables/useNavTree'

const FULL_NAV_TREE: NavMenuItem[] = [
  {
    id: 1,
    name: '主页',
    path: '/index/mfindex',
    target: '/index/mfindex',
    isExternal: false
  },
  {
    id: 10,
    name: '流程',
    path: '',
    target: '',
    isExternal: false,
    children: [
      { id: 101, name: '新建流程', path: '/flow/new', target: '/flow/new', isExternal: false },
      {
        id: 102,
        name: '待办事项',
        path: '/flow/waitdeal',
        target: '/flow/waitdeal',
        isExternal: false
      },
      {
        id: 103,
        name: '已办事项',
        path: '/flow/dealed',
        target: '/flow/dealed',
        isExternal: false
      },
      { id: 104, name: '我的请求', path: '/flow/index', target: '/flow/index', isExternal: false }
    ]
  },
  {
    id: 20,
    name: '项目管理',
    path: '',
    target: '',
    isExternal: false,
    children: [
      {
        id: 201,
        name: '项目列表',
        path: '/project/index',
        target: '/project/index',
        isExternal: false
      }
    ]
  },
  {
    id: 30,
    name: '投标管理',
    path: '',
    target: '',
    isExternal: false,
    children: [
      { id: 301, name: '投标列表', path: '/bid/index', target: '/bid/index', isExternal: false }
    ]
  },
  {
    id: 40,
    name: '信息管理',
    path: '',
    target: '',
    isExternal: false,
    children: [
      { id: 401, name: '信息列表', path: '/info/index', target: '/info/index', isExternal: false }
    ]
  }
]

describe('侧栏动态菜单树与路径转换 (nav-tree.spec.ts)', () => {
  describe('normalizeMenuPath', () => {
    it('空或仅 # 返回空路径与空 target', () => {
      expect(normalizeMenuPath(null)).toEqual({ path: '', target: '', isExternal: false })
      expect(normalizeMenuPath('')).toEqual({ path: '', target: '', isExternal: false })
      expect(normalizeMenuPath('#')).toEqual({ path: '', target: '', isExternal: false })
      expect(normalizeMenuPath('?onlyQuery=1')).toEqual({
        path: '',
        target: '',
        isExternal: false
      })
    })

    it('正确识别 http/https 外链并保留完整 target', () => {
      expect(normalizeMenuPath('https://oa.jxhflq.com/docs?v=2')).toEqual({
        path: 'https://oa.jxhflq.com/docs?v=2',
        target: 'https://oa.jxhflq.com/docs?v=2',
        isExternal: true
      })
      expect(normalizeMenuPath('http://192.168.1.1:8080')).toEqual({
        path: 'http://192.168.1.1:8080',
        target: 'http://192.168.1.1:8080',
        isExternal: true
      })
    })

    it('将 #/ 规范化为纯 path（供鉴权/祖先匹配）同时在 target 保留完整 ?query 参数', () => {
      expect(normalizeMenuPath('#/flow/holiday')).toEqual({
        path: '/flow/holiday',
        target: '/flow/holiday',
        isExternal: false
      })
      expect(normalizeMenuPath('#/personal/curruser?navIndex=1')).toEqual({
        path: '/personal/curruser',
        target: '/personal/curruser?navIndex=1',
        isExternal: false
      })
      expect(normalizeMenuPath('#/info/index?bigCate=2&tab=notice')).toEqual({
        path: '/info/index',
        target: '/info/index?bigCate=2&tab=notice',
        isExternal: false
      })
      expect(normalizeMenuPath('system/user/')).toEqual({
        path: '/system/user',
        target: '/system/user',
        isExternal: false
      })
      expect(normalizeMenuPath('info/index/?')).toEqual({
        path: '/info/index',
        target: '/info/index',
        isExternal: false
      })
    })
  })

  describe('transformMenuTree & flattenNavMenuItems', () => {
    it('只保留 state === 1 的菜单节点，剔除停用项，且保留带参 target', () => {
      const mockMenus: MenuNode[] = [
        {
          menuId: 1,
          menuName: '通知公告',
          menuUrl: '#/info/index?bigCate=2',
          state: 1
        },
        {
          menuId: 2,
          menuName: '废弃菜单',
          menuUrl: '#/flow/obsolete',
          state: 0
        }
      ]

      const tree = transformMenuTree(mockMenus)
      expect(tree).toHaveLength(1)
      expect(tree[0].name).toBe('通知公告')
      expect(tree[0].path).toBe('/info/index')
      expect(tree[0].target).toBe('/info/index?bigCate=2')
    })

    it('支持三级递归菜单树转换与扁平化导出（透传 target 查询参数）', () => {
      const mockMenus: MenuNode[] = [
        {
          menuId: 10,
          menuName: '一级目录',
          menuUrl: '#',
          state: 1,
          subMenus: [
            {
              menuId: 101,
              menuName: '二级目录',
              menuUrl: '#',
              state: 1,
              subMenus: [
                {
                  menuId: 1011,
                  menuName: '三级页面',
                  menuUrl: '#/flow/holiday?from=menu',
                  state: 1
                }
              ]
            }
          ]
        }
      ]

      const tree = transformMenuTree(mockMenus)
      expect(tree).toHaveLength(1)
      expect(tree[0].children).toHaveLength(1)
      expect(tree[0].children![0].children).toHaveLength(1)
      expect(tree[0].children![0].children![0].name).toBe('三级页面')

      const flat = flattenNavMenuItems(tree)
      expect(flat).toEqual([
        {
          id: 1011,
          name: '三级页面',
          path: '/flow/holiday',
          target: '/flow/holiday?from=menu',
          isExternal: false,
          groupPath: ['一级目录', '二级目录']
        }
      ])
    })
  })

  describe('findMenuAncestors', () => {
    it('能在多层菜单树中匹配目标路径并返回完整祖先链', () => {
      const tree: NavMenuItem[] = [
        {
          id: 1,
          name: '流程管理',
          path: '',
          target: '',
          isExternal: false,
          children: [
            {
              id: 2,
              name: '人事流程',
              path: '',
              target: '',
              isExternal: false,
              children: [
                {
                  id: 3,
                  name: '请假申请',
                  path: '/flow/holiday',
                  target: '/flow/holiday',
                  isExternal: false
                }
              ]
            }
          ]
        }
      ]

      const ancestors = findMenuAncestors(tree, '/flow/holiday')
      expect(ancestors).not.toBeNull()
      expect(ancestors).toHaveLength(3)
      expect(ancestors!.map((a) => a.name)).toEqual(['流程管理', '人事流程', '请假申请'])
    })

    it('未命中路径时返回 null', () => {
      const tree: NavMenuItem[] = [
        { id: 1, name: '首页', path: '/index/mfindex', target: '/index/mfindex', isExternal: false }
      ]
      expect(findMenuAncestors(tree, '/nonexistent/page')).toBeNull()
    })
  })

  describe('T-0103 流程单与详情子路由回退父菜单推导', () => {
    it('新建流程表单（无 wfInstId）高亮 /flow/new 并补全完整面包屑链路', () => {
      const match = resolveNavMatch(FULL_NAV_TREE, '/flow/AlterationOfContract', {}, '合同变更')
      expect(match.activeMenuPath).toBe('/flow/new')
      expect(match.ancestors.map((a) => a.name)).toEqual(['流程', '新建流程', '合同变更'])
    })

    it('待办流程表单（含有效 taskId 且非 0）高亮 /flow/waitdeal', () => {
      const match = resolveNavMatch(
        FULL_NAV_TREE,
        '/flow/LaborSubcontract',
        { wfInstId: '1001', taskId: '2002' },
        '劳务分包合同'
      )
      expect(match.activeMenuPath).toBe('/flow/waitdeal')
      expect(match.ancestors.map((a) => a.name)).toEqual(['流程', '待办事项', '劳务分包合同'])
    })

    it('已办/查看流程表单（含 wfInstId 且无有效 taskId 或 taskId=0）高亮 /flow/dealed，缺失时兜底 /flow/index', () => {
      const dealedMatch = resolveNavMatch(
        FULL_NAV_TREE,
        '/flow/holiday',
        { wfInstId: '1001', taskId: '0' },
        '休假流程申请'
      )
      expect(dealedMatch.activeMenuPath).toBe('/flow/dealed')
      expect(dealedMatch.ancestors.map((a) => a.name)).toEqual(['流程', '已办事项', '休假流程申请'])

      // 当菜单树不含 /flow/dealed 时，自动兜底到 /flow/index
      const treeWithoutDealed: NavMenuItem[] = [
        {
          id: 10,
          name: '流程',
          path: '',
          target: '',
          isExternal: false,
          children: [
            {
              id: 104,
              name: '我的请求',
              path: '/flow/index',
              target: '/flow/index',
              isExternal: false
            }
          ]
        }
      ]
      const fallbackMatch = resolveNavMatch(
        treeWithoutDealed,
        '/flow/holiday',
        { wfInstId: '1001', taskId: '' },
        '休假流程申请'
      )
      expect(fallbackMatch.activeMenuPath).toBe('/flow/index')
      expect(fallbackMatch.ancestors.map((a) => a.name)).toEqual([
        '流程',
        '我的请求',
        '休假流程申请'
      ])
    })

    it('/project/detail、/bid/detail|edit、/info/detail|edit 准确推导回退父菜单', () => {
      const proj = resolveNavMatch(FULL_NAV_TREE, '/project/detail', { projectId: '9' }, '项目详情')
      expect(proj.activeMenuPath).toBe('/project/index')
      expect(proj.ancestors.map((a) => a.name)).toEqual(['项目管理', '项目列表', '项目详情'])

      const bidEdit = resolveNavMatch(FULL_NAV_TREE, '/bid/edit', { bidId: '12' }, '项目修改')
      expect(bidEdit.activeMenuPath).toBe('/bid/index')
      expect(bidEdit.ancestors.map((a) => a.name)).toEqual(['投标管理', '投标列表', '项目修改'])

      const infoDetail = resolveNavMatch(FULL_NAV_TREE, '/info/detail', { msgId: '7' }, '信息详情')
      expect(infoDetail.activeMenuPath).toBe('/info/index')
      expect(infoDetail.ancestors.map((a) => a.name)).toEqual(['信息管理', '信息列表', '信息详情'])

      expect(getFallbackParentPaths('/bid/detail')).toEqual(['/bid/index', '/bid/manage'])
      expect(getFallbackParentPaths('/info/edit')).toEqual(['/info/index', '/info/manage'])
    })
  })
})
