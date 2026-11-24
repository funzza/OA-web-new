/**
 * T-0082 侧栏外链菜单节点单测
 * 外链锚点在保留 href / target="_blank" / rel="noopener noreferrer" 渲染语义的同时，
 * 增绑 @click.prevent 走协议白名单 openExternalUrl 打开（防受限 WebView 跳走丢会话）。
 */

import { describe, expect, it, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import ElementPlus, { ElMenu } from 'element-plus'
import SidebarMenuNode from '@/layouts/components/SidebarMenuNode.vue'
import type { NavMenuItem } from '@/layouts/composables/useNavTree'

const { openExternalUrlMock } = vi.hoisted(() => ({
  openExternalUrlMock: vi.fn<(url: string) => Promise<boolean>>()
}))

vi.mock('@/core/platform/navigation', () => ({
  openExternalUrl: openExternalUrlMock
}))

const externalItem: NavMenuItem = {
  id: 'ext-1',
  name: '检测公司业务系统',
  path: 'https://oa.example.com/legacy',
  isExternal: true
}

const internalItem: NavMenuItem = {
  id: 'in-1',
  name: '请假申请',
  path: '/flow/holiday',
  isExternal: false
}

/** 侧栏菜单节点依赖 el-menu 上下文（el-menu-item 通过 inject 读取根菜单） */
function mountNode(item: NavMenuItem) {
  return mount(
    {
      template: '<el-menu><sidebar-menu-node :item="item" /></el-menu>',
      setup() {
        return { item }
      }
    },
    {
      global: {
        plugins: [ElementPlus],
        components: { ElMenu, SidebarMenuNode },
        stubs: {
          RouterLink: {
            template: '<a class="menu-link"><slot /></a>'
          }
        }
      }
    }
  )
}

describe('SidebarMenuNode 外链锚点 openExternalUrl 接线（T-0082）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    openExternalUrlMock.mockResolvedValue(true)
  })

  it('外链项保留 href / target / rel 渲染语义', () => {
    const wrapper = mountNode(externalItem)

    const link = wrapper.find('a.external-link')
    expect(link.exists()).toBe(true)
    expect(link.attributes('href')).toBe('https://oa.example.com/legacy')
    expect(link.attributes('target')).toBe('_blank')
    expect(link.attributes('rel')).toBe('noopener noreferrer')

    wrapper.unmount()
  })

  it('点击外链锚点以菜单路径调用协议白名单 openExternalUrl', async () => {
    const wrapper = mountNode(externalItem)

    await wrapper.find('a.external-link').trigger('click')
    expect(openExternalUrlMock).toHaveBeenCalledTimes(1)
    expect(openExternalUrlMock).toHaveBeenCalledWith('https://oa.example.com/legacy')

    wrapper.unmount()
  })

  it('站内路由菜单项不触发 openExternalUrl', async () => {
    const wrapper = mountNode(internalItem)

    expect(wrapper.find('a.external-link').exists()).toBe(false)
    await wrapper.find('.sidebar-menu-item').trigger('click')
    expect(openExternalUrlMock).not.toHaveBeenCalled()

    wrapper.unmount()
  })
})
