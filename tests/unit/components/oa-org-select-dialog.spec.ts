import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import OaOrgSelectDialog from '@/components/org/OaOrgSelectDialog.vue'
import { httpClient } from '@/core/http'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import ElementPlus from 'element-plus'

describe('部门选择弹窗 OaOrgSelectDialog 验证 (oa-org-select-dialog.spec.ts)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      return {
        data: {
          code: 0,
          msg: 'ok',
          data: [
            {
              orgId: 101,
              fullName: '工程管理部',
              shortName: '工程部',
              orgType: 2,
              subOrgs: []
            }
          ]
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config
      } as AxiosResponse
    }
  })

  it('点击部门节点后取消关闭，再次打开弹窗时不残留旧选中态，直接确认不派发脏数据', async () => {
    const wrapper = mount(OaOrgSelectDialog, {
      props: {
        modelValue: true
      },
      global: { plugins: [ElementPlus] }
    })

    await flushPromises()

    // 模拟 OaOrgTree 点击节点
    const orgTree = wrapper.findComponent({ name: 'OaOrgTree' })
    expect(orgTree.exists()).toBe(true)

    orgTree.vm.$emit('node-click', { orgId: 101, shortName: '工程部' })
    await flushPromises()

    // 点击取消
    const cancelBtn = wrapper.find('.cancel-btn')
    await cancelBtn.trigger('click')
    expect(wrapper.emitted('cancel')).toBeTruthy()

    // 再次打开弹窗
    await wrapper.setProps({ modelValue: false })
    await flushPromises()
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    // 直接点击确认：此时不应派发 confirm
    await wrapper.find('.confirm-btn').trigger('click')
    expect(wrapper.emitted('confirm')).toBeFalsy()
  })

  it('选择部门后点击确定，正常派发 confirm 事件与选中节点', async () => {
    const wrapper = mount(OaOrgSelectDialog, {
      props: {
        modelValue: true
      },
      global: { plugins: [ElementPlus] }
    })

    await flushPromises()

    const orgTree = wrapper.findComponent({ name: 'OaOrgTree' })
    orgTree.vm.$emit('node-click', { orgId: 101, shortName: '工程部' })
    await flushPromises()

    await wrapper.find('.confirm-btn').trigger('click')
    expect(wrapper.emitted('confirm')).toBeTruthy()
    const emittedNode = wrapper.emitted('confirm')![0][0] as { orgId: number }
    expect(emittedNode.orgId).toBe(101)
  })
})
