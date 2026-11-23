import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, DOMWrapper, type VueWrapper } from '@vue/test-utils'
import OaStaffPickerDialog from '@/components/staff/OaStaffPickerDialog.vue'
import type { StaffQueryParams } from '@/api/staff'
import { httpClient } from '@/core/http'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import ElementPlus, { ElCheckbox } from 'element-plus'

describe('通用选员工弹窗 OaStaffPickerDialog 验证 (oa-staff-picker.spec.ts)', () => {
  const wrappers: VueWrapper[] = []

  function trackMount(options: Parameters<typeof mount>[1]): VueWrapper {
    const w = mount(OaStaffPickerDialog, options)
    wrappers.push(w)
    return w
  }

  beforeEach(() => {
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  afterEach(() => {
    while (wrappers.length > 0) {
      wrappers.pop()?.unmount()
    }
    document.body.innerHTML = ''
  })

  it('默认挂载至 body（appendToBody=true），默认调用 pageStaffApi（携带 state: 1, deleteMark: 0），validOnly: true 切换 pageValidStaffApi', async () => {
    const requestedUrls: string[] = []
    const requestedParams: StaffQueryParams[] = []

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      requestedUrls.push(config.url || '')
      requestedParams.push(config.params || {})
      return {
        data: {
          code: 0,
          msg: 'ok',
          data: { list: [], total: 0, pageNo: 1, pageSize: 10 }
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config
      } as AxiosResponse
    }

    // 1. 默认调用 pageStaffApi 且 appendToBody 为 true
    const wrapperDefault = trackMount({
      props: {
        modelValue: true,
        showOrgTree: false
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const oaDialog = wrapperDefault.findComponent({ name: 'OaDialog' })
    expect(oaDialog.exists()).toBe(true)
    expect(oaDialog.props('appendToBody')).toBe(true)

    expect(requestedUrls[0]).toContain('/staff/base/page')
    expect(requestedUrls[0]).not.toContain('/staff/base/valid/page')
    expect(requestedParams[0].state).toBe(1)
    expect(requestedParams[0].deleteMark).toBe(0)
    wrapperDefault.unmount()

    // 2. validOnly: true 调用 pageValidStaffApi
    requestedUrls.length = 0
    requestedParams.length = 0

    const wrapperValid = trackMount({
      props: {
        modelValue: true,
        validOnly: true,
        showOrgTree: false
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(requestedUrls[0]).toContain('/staff/base/valid/page')
    expect(requestedParams[0].state).toBeUndefined()
    expect(requestedParams[0].deleteMark).toBeUndefined()
    wrapperValid.unmount()
  })

  it('hasUser 参数归一化：false/null/undefined/"" 均不发送，避免触发 MyBatis 误判；真值透传', async () => {
    const capturedParams: StaffQueryParams[] = []

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      capturedParams.push(config.params || {})
      return {
        data: {
          code: 0,
          msg: 'ok',
          data: { list: [], total: 0 }
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config
      } as AxiosResponse
    }

    // 传入 false 时归一为 undefined
    trackMount({
      props: { modelValue: true, showOrgTree: false, hasUser: false },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(capturedParams[capturedParams.length - 1].hasUser).toBeUndefined()

    // 传入空字符串时归一为 undefined
    trackMount({
      props: { modelValue: true, showOrgTree: false, hasUser: '' },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(capturedParams[capturedParams.length - 1].hasUser).toBeUndefined()

    // 传入 true 时透传
    trackMount({
      props: { modelValue: true, showOrgTree: false, hasUser: true },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(capturedParams[capturedParams.length - 1].hasUser).toBe(true)
  })

  it('组织机构树节点联动与 onReset 清空机构参数', async () => {
    const requestedParams: StaffQueryParams[] = []

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if (config.url?.includes('/sm/org/tree')) {
        return {
          data: {
            code: 0,
            msg: 'ok',
            data: [
              {
                orgId: 100,
                fullName: '江西宏发建设集团',
                shortName: '宏发集团',
                orgType: 1,
                subOrgs: [
                  {
                    orgId: 201,
                    fullName: '工程一部',
                    shortName: '工程一部',
                    orgType: 2,
                    subOrgs: []
                  }
                ]
              }
            ]
          },
          status: 200,
          statusText: 'OK',
          headers: {},
          config
        } as AxiosResponse
      }

      if (config.url?.includes('/staff/base/page')) {
        requestedParams.push(config.params || {})
        return {
          data: {
            code: 0,
            msg: 'ok',
            data: {
              list: [
                {
                  staffId: 1,
                  staffName: '张三',
                  stationName: '项目经理',
                  orgName: '工程一部'
                }
              ],
              total: 1,
              pageNo: 1,
              pageSize: 10
            }
          },
          status: 200,
          statusText: 'OK',
          headers: {},
          config
        } as AxiosResponse
      }

      return {
        data: { code: 0, msg: 'ok', data: null },
        status: 200,
        statusText: 'OK',
        headers: {},
        config
      } as AxiosResponse
    }

    const wrapper = trackMount({
      props: {
        modelValue: true,
        showOrgTree: true,
        multiple: false
      },
      global: { plugins: [ElementPlus] }
    })

    await flushPromises()
    expect(requestedParams.length).toBeGreaterThan(0)

    const body = new DOMWrapper(document.body)

    // 找到 OaOrgTree 并模拟触发节点点击：企业节点 orgType === 1
    const orgTree = wrapper.findComponent({ name: 'OaOrgTree' })
    expect(orgTree.exists()).toBe(true)

    orgTree.vm.$emit('node-click', { orgId: 100, orgType: 1, shortName: '宏发集团' })
    await flushPromises()

    const lastParam1 = requestedParams[requestedParams.length - 1]
    expect(lastParam1.entId).toBe(100)
    expect(lastParam1.orgId).toBeUndefined()

    // 模拟触发部门节点点击：非企业节点 orgType === 2
    orgTree.vm.$emit('node-click', { orgId: 201, orgType: 2, shortName: '工程一部' })
    await flushPromises()

    const lastParam2 = requestedParams[requestedParams.length - 1]
    expect(lastParam2.entId).toBeUndefined()
    expect(lastParam2.orgId).toBe(201)

    // 点击“重置”按钮：机构条件清空
    const buttons = body.findAll('.picker-btn')
    const resetBtn = buttons.find((btn) => btn.text().includes('重置'))
    expect(resetBtn).toBeDefined()
    await resetBtn!.trigger('click')
    await flushPromises()

    const lastParam3 = requestedParams[requestedParams.length - 1]
    expect(lastParam3.entId).toBeUndefined()
    expect(lastParam3.orgId).toBeUndefined()
  })

  it('状态重置：选中后取消关闭、再次打开弹窗不残留脏选中态与筛选条件', async () => {
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      return {
        data: {
          code: 0,
          msg: 'ok',
          data: {
            list: [{ staffId: 10, staffName: '李四', stationName: '质检员', orgName: '质安部' }],
            total: 1,
            pageNo: 1,
            pageSize: 10
          }
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config
      } as AxiosResponse
    }

    const wrapper = trackMount({
      props: {
        modelValue: true,
        multiple: false,
        showOrgTree: false,
        selected: null
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const body = new DOMWrapper(document.body)

    // 选中第一行
    const row = body.find('.el-table__row')
    await row.trigger('click')
    await flushPromises()

    // 点击取消关闭弹窗
    const cancelBtn = body.find('.cancel-btn')
    await cancelBtn.trigger('click')
    expect(wrapper.emitted('cancel')).toBeTruthy()

    // 重新打开弹窗（外部将 modelValue 置为 false 后再次置为 true）
    await wrapper.setProps({ modelValue: false })
    await flushPromises()
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    // 确认未选中任何行，点击确认不派发确认内容
    await body.find('.confirm-btn').trigger('click')
    expect(wrapper.emitted('confirm')).toBeFalsy()
  })

  it('多选模式：支持勾选、已选标签删除与本页全选，确认后抛出 StaffItem 数组', async () => {
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      return {
        data: {
          code: 0,
          msg: 'ok',
          data: {
            list: [
              { staffId: 101, staffName: '赵六', stationName: '预算员' },
              { staffId: 102, staffName: '孙七', stationName: '材料员' }
            ],
            total: 2,
            pageNo: 1,
            pageSize: 10
          }
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config
      } as AxiosResponse
    }

    const wrapper = trackMount({
      props: {
        modelValue: true,
        multiple: true,
        showOrgTree: false
      },
      global: { plugins: [ElementPlus] }
    })

    await flushPromises()

    const body = new DOMWrapper(document.body)

    // 勾选本页全选
    const checkAll = wrapper.findComponent(ElCheckbox)
    checkAll.vm.$emit('update:modelValue', true)
    await flushPromises()

    let tags = body.findAll('.staff-tag')
    expect(tags.length).toBe(2)

    // 移除第一个标签
    const tagCloseBtn = tags[0].find('.el-tag__close')
    if (tagCloseBtn.exists()) {
      await tagCloseBtn.trigger('click')
    } else {
      wrapper.findComponent({ name: 'ElTag' }).vm.$emit('close')
    }
    await flushPromises()

    tags = body.findAll('.staff-tag')
    expect(tags.length).toBe(1)
    expect(tags[0].text()).toContain('孙七')

    // 确认
    await body.find('.confirm-btn').trigger('click')
    expect(wrapper.emitted('confirm')).toBeTruthy()
    const emittedList = wrapper.emitted('confirm')![0][0] as Array<{ staffId: number }>
    expect(emittedList.length).toBe(1)
    expect(emittedList[0].staffId).toBe(102)
  })
})
