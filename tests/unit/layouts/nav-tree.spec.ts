import { describe, expect, it } from 'vitest'
import type { MenuNode } from '@/api'
import {
  findMenuAncestors,
  normalizeMenuPath,
  transformMenuTree
} from '@/layouts/composables/useNavTree'

describe('侧栏动态菜单树与路径转换 (nav-tree.spec.ts)', () => {
  describe('normalizeMenuPath', () => {
    it('空或仅 # 返回空路径', () => {
      expect(normalizeMenuPath(null)).toEqual({ path: '', isExternal: false })
      expect(normalizeMenuPath('')).toEqual({ path: '', isExternal: false })
      expect(normalizeMenuPath('#')).toEqual({ path: '', isExternal: false })
    })

    it('正确识别 http/https 外链并标记 isExternal', () => {
      expect(normalizeMenuPath('https://oa.jxhflq.com/docs')).toEqual({
        path: 'https://oa.jxhflq.com/docs',
        isExternal: true
      })
      expect(normalizeMenuPath('http://192.168.1.1:8080')).toEqual({
        path: 'http://192.168.1.1:8080',
        isExternal: true
      })
    })

    it('将 #/ 规范化为 Vue Router 路径并剥离 query 参数', () => {
      expect(normalizeMenuPath('#/flow/holiday')).toEqual({
        path: '/flow/holiday',
        isExternal: false
      })
      expect(normalizeMenuPath('#/personal/curruser?navIndex=1')).toEqual({
        path: '/personal/curruser',
        isExternal: false
      })
      expect(normalizeMenuPath('system/user/')).toEqual({
        path: '/system/user',
        isExternal: false
      })
    })
  })

  describe('transformMenuTree', () => {
    it('只保留 state === 1 的菜单节点，剔除停用项', () => {
      const mockMenus: MenuNode[] = [
        {
          menuId: 1,
          menuName: '我的待办',
          menuUrl: '#/flow/waitdeal',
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
      expect(tree[0].name).toBe('我的待办')
      expect(tree[0].path).toBe('/flow/waitdeal')
    })

    it('支持三级递归菜单树转换', () => {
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
                  menuUrl: '#/flow/holiday',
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
      expect(tree[0].children![0].children![0].path).toBe('/flow/holiday')
    })
  })

  describe('findMenuAncestors', () => {
    it('能在多层菜单树中匹配目标路径并返回完整祖先链', () => {
      const tree = [
        {
          id: 1,
          name: '流程管理',
          path: '',
          isExternal: false,
          children: [
            {
              id: 2,
              name: '人事流程',
              path: '',
              isExternal: false,
              children: [
                {
                  id: 3,
                  name: '请假申请',
                  path: '/flow/holiday',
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
      const tree = [
        {
          id: 1,
          name: '首页',
          path: '/index/mfindex',
          isExternal: false
        }
      ]
      expect(findMenuAncestors(tree, '/nonexistent/page')).toBeNull()
    })
  })
})
