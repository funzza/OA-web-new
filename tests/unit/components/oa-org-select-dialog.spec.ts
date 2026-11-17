import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, DOMWrapper, type VueWrapper } from '@vue/test-utils'
import OaOrgSelectDialog from '@/components/org/OaOrgSelectDialog.vue'
import { httpClient } from '@/core/http'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import ElementPlus from 'element-plus'

describe('部门选择弹窗 OaOrgSelectDialog 验证 (oa-org-select-dialog.spec.ts)', () => {
  let activeWrapper: VueWrapper | null = null

  beforeEach(() => {
    vi.restoreAllMocks()
    document.body.innerHTML = ''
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

  afterEach(() => {
    activeWrapper?.unmount()
    activeWrapper = null
    document.body.innerHTML = ''
  })

  it('默认挂载至 body（appendToBody=true），点击部门节点后取消关闭，再次打开弹窗时不残留旧选中态', async () => {
    const wrapper = mount(OaOrgSelectDialog, {
      props: {
        modelValue: true
      },
      global: { plugins: [ElementPlus] }
    })
    activeWrapper = wrapper

    await flushPromises()

    const oaDialog = wrapper.findComponent({ name: 'OaDialog' })
    expect(oaDialog.exists()).toBe(true)
    expect(oaDialog.props('appendToBody')).toBe(true)

    const body = new DOMWrapper(document.body)

    // 模拟 OaOrgTree 点击节点
    const orgTree = wrapper.findComponent({ name: 'OaOrgTree' })
    expect(orgTree.exists()).toBe(true)

    orgTree.vm.$emit('node-click', { orgId: 101, shortName: '工程部' })
    await flushPromises()

    // 点击取消（弹窗内容已 teleport 至 document.body）
    const cancelBtn = body.find('.cancel-btn')
    expect(cancelBtn.exists()).toBe(true)
    await cancelBtn.trigger('click')
    expect(wrapper.emitted('cancel')).toBeTruthy()

    // 再次打开弹窗
    await wrapper.setProps({ modelValue: false })
    await flushPromises()
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    // 直接点击确认：此时不应派发 confirm
    await body.find('.confirm-btn').trigger('click')
    expect(wrapper.emitted('confirm')).toBeFalsy()
  })

  it('选择部门后点击确定，正常派发 confirm 事件与选中节点', async () => {
    const wrapper = mount(OaOrgSelectDialog, {
      props: {
        modelValue: true
      },
      global: { plugins: [ElementPlus] }
    })
    activeWrapper = wrapper

    await flushPromises()

    const body = new DOMWrapper(document.body)
    const orgTree = wrapper.findComponent({ name: 'OaOrgTree' })
    orgTree.vm.$emit('node-click', { orgId: 101, shortName: '工程部' })
    await flushPromises()

    await body.find('.confirm-btn').trigger('click')
    expect(wrapper.emitted('confirm')).toBeTruthy()
    const emittedNode = wrapper.emitted('confirm')![0][0] as { orgId: number }
    expect(emittedNode.orgId).toBe(101)
  })
})
