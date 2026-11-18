import { afterEach, describe, expect, it, vi } from 'vitest'
import { http } from '@/core/http'
import { getNavMenuApi, normalizeMenuNodes, type MenuNode } from '@/api'

/**
 * 构造带任意 subMenus 值的菜单节点（模拟与类型声明不符的真实响应：
 * 真机实测叶子节点 subMenus 为空字符串 ""，也可能为 null）
 */
function node(id: number, subMenus: unknown): MenuNode {
  const base: MenuNode = { menuId: id, menuName: `菜单${id}`, state: 1, subMenus: [] }
  return { ...base, subMenus: subMenus as MenuNode['subMenus'] }
}

describe('菜单 subMenus 归一 (LI-053, nav-menu.spec.ts)', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('normalizeMenuNodes', () => {
    it('空字符串 "" 归一为 []（真机实测叶子节点形态，对齐旧 Full.vue:29）', () => {
      const [leaf] = normalizeMenuNodes([node(1, '')])
      expect(leaf.subMenus).toEqual([])
    })

    it('null 与 undefined 归一为 []', () => {
      const [a, b] = normalizeMenuNodes([node(1, null), node(2, undefined)])
      expect(a.subMenus).toEqual([])
      expect(b.subMenus).toEqual([])
    })

    it('正常数组保持内容不变，并递归归一多层嵌套', () => {
      const tree = normalizeMenuNodes([
        node(1, [node(2, [node(3, ''), node(4, null)]), node(5, '')])
      ])
      const level1 = tree[0].subMenus ?? []
      const level2 = level1[0].subMenus ?? []
      expect(level1).toHaveLength(2)
      expect(level1[1].subMenus).toEqual([])
      expect(level2.map((n) => n.menuId)).toEqual([3, 4])
      expect(level2[0].subMenus).toEqual([])
      expect(level2[1].subMenus).toEqual([])
    })

    it('保留除 subMenus 外的全部字段，且不修改入参', () => {
      const input = [{ ...node(1, ''), menuUrl: '#/flow/holiday', menuIcon: 'icon-x' }]
      const out = normalizeMenuNodes(input)
      expect(out[0]).toMatchObject({ menuId: 1, menuUrl: '#/flow/holiday', menuIcon: 'icon-x' })
      expect(input[0].subMenus).toBe('')
    })

    it('入参本身不是数组时返回 []', () => {
      expect(normalizeMenuNodes('')).toEqual([])
      expect(normalizeMenuNodes(null)).toEqual([])
      expect(normalizeMenuNodes(undefined)).toEqual([])
    })
  })

  describe('getNavMenuApi', () => {
    it('请求路径不变，返回的每个节点 subMenus 均为数组，permissions 原样透传', async () => {
      const spy = vi.spyOn(http, 'get').mockResolvedValue({
        menus: [node(1, [node(2, '')]), node(3, null)],
        permissions: ['sys:user:list']
      })

      const nav = await getNavMenuApi()

      expect(spy).toHaveBeenCalledWith('/sm/menu/nav')
      expect(nav.permissions).toEqual(['sys:user:list'])
      expect(Array.isArray(nav.menus[0].subMenus)).toBe(true)
      expect(nav.menus[0].subMenus?.[0].subMenus).toEqual([])
      expect(nav.menus[1].subMenus).toEqual([])
    })

    it('响应缺少 menus 时得到空数组而不是抛错', async () => {
      vi.spyOn(http, 'get').mockResolvedValue({ permissions: [] })
      const nav = await getNavMenuApi()
      expect(nav.menus).toEqual([])
    })
  })
})
