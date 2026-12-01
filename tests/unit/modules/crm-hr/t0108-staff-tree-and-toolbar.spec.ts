/**
 * T-0108 人事档案机构树默认展开一级部门、批量禁用中性灰与提示、OaTable error 态单测
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElButton } from 'element-plus'
import * as orgApi from '@/api/sys/org'
import * as hrApi from '@/api/crm/hr'
import * as dictApi from '@/api/sys/dict'
import OaErrorState from '@/components/error-state/OaErrorState.vue'
import CrmStaffView from '@/modules/crm-hr/views/CrmStaffView.vue'
import StaffGridPanel from '@/modules/crm-hr/components/StaffGridPanel.vue'

function findBtnByText(wrapper: ReturnType<typeof mount>, text: string) {
  return wrapper.findAllComponents(ElButton).find((btn) => btn.text().trim() === text)
}

beforeEach(() => {
  vi.restoreAllMocks()
  setActivePinia(createPinia())
  vi.spyOn(dictApi, 'getCustomDictValByKeyCodeApi').mockResolvedValue([])
  vi.spyOn(hrApi, 'pageStaffStateApi').mockResolvedValue({
    list: [],
    total: 0,
    pageNo: 1,
    pageSize: 10,
    pages: 0
  })
  vi.spyOn(hrApi, 'pagePostApi').mockResolvedValue({
    list: [],
    total: 0,
    pageNo: 1,
    pageSize: 10,
    pages: 0
  })
  vi.spyOn(hrApi, 'pageStationApi').mockResolvedValue({
    list: [],
    total: 0,
    pageNo: 1,
    pageSize: 10,
    pages: 0
  })
})

describe('T-0108 /crm/staff 左侧机构树默认展开与批量禁用体验', () => {
  it('CrmStaffView 加载机构树后自动展开根节点以露出下属一级部门', async () => {
    vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([
      {
        orgId: 1,
        entId: 1,
        displayName: '宏发路桥集团',
        children: [
          { orgId: 11, entId: 1, displayName: '工程部', children: [] },
          { orgId: 12, entId: 1, displayName: '财务部', children: [] }
        ]
      }
    ])
    vi.spyOn(hrApi, 'pageStaffApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })

    const wrapper = mount(CrmStaffView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await flushPromises()

    expect(wrapper.text()).toContain('宏发路桥集团')
    expect(wrapper.text()).toContain('工程部')
    expect(wrapper.text()).toContain('财务部')
    wrapper.unmount()
  })

  it('StaffGridPanel 禁用态批量按钮收敛为中性灰并显示原因提示，error 态触发 OaErrorState 与重试', async () => {
    const wrapper = mount(StaffGridPanel, {
      props: {
        list: [],
        total: 0,
        loading: false,
        error: '员工查询接口异常',
        pageNo: 1,
        pageSize: 10,
        staffName: '',
        stationName: '',
        onlyValid: true,
        selectedRows: [],
        crossEnterprise: true,
        selectedStaffId: ''
      },
      global: { plugins: [ElementPlus] }
    })

    for (const label of ['批量删除', '批量启用', '批量停用']) {
      const btn = findBtnByText(wrapper, label)
      expect(btn?.props('disabled')).toBe(true)
      expect(btn?.props('type')).toBe('default')
    }
    expect(wrapper.find('.toolbar-hint').text()).toContain('请先在左侧机构树选择本企业部门')

    const errorState = wrapper.findComponent(OaErrorState)
    expect(errorState.exists()).toBe(true)
    expect(wrapper.text()).toContain('员工查询接口异常')

    errorState.vm.$emit('retry')
    expect(wrapper.emitted('retry')).toHaveLength(1)
    wrapper.unmount()
  })
})
