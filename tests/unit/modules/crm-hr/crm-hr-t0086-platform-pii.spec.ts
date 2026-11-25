/**
 * T-0086 Slice B 专项单测（crm-hr）：
 * - M4 StaffInfoFormPane：受保护头像经 useProtectedFileObjectUrl 加载，零 ?token= 暴露，编辑态 B 栏原值直绑；
 * - M11 ContractTplPanel：附件链无冗余 token、含 rel="noopener noreferrer"、点击经 openExternalUrl 桥接；
 * - SEC-034/036 StaffGridPanel & CrmRosterManageView：只读手机号/身份证号经 <OaSensitiveText> 默认脱敏并支持显隐切换。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import { httpClient } from '@/core/http/instance'
import * as hrApi from '@/api/crm/hr'
import StaffInfoFormPane from '@/modules/crm-hr/components/StaffInfoFormPane.vue'
import ContractTplPanel from '@/modules/crm-hr/components/ContractTplPanel.vue'
import StaffGridPanel from '@/modules/crm-hr/components/StaffGridPanel.vue'
import CrmRosterManageView from '@/modules/crm-hr/views/CrmRosterManageView.vue'
import { createStaffForm } from '@/modules/crm-hr/composables/staffPure'
import {
  setupPlatformTestSpies,
  resetPlatformAdaptersForTest
} from '../../../helpers/platformStubs'

describe('T-0086 crm-hr 平台收口与只读 PII 脱敏', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.restoreAllMocks()
  })

  afterEach(() => {
    resetPlatformAdaptersForTest()
    vi.restoreAllMocks()
  })

  it('M4 StaffInfoFormPane：经 useProtectedFileObjectUrl 加载 Blob ObjectURL，且 B 栏编辑输入框保持原值', async () => {
    const origCreate = URL.createObjectURL
    const origRevoke = URL.revokeObjectURL
    const createObjectUrlSpy = vi.fn(() => 'blob:http://localhost/staff-avatar-1')
    const revokeObjectUrlSpy = vi.fn()
    URL.createObjectURL = createObjectUrlSpy
    URL.revokeObjectURL = revokeObjectUrlSpy
    const requestSpy = vi.spyOn(httpClient, 'request').mockResolvedValue({
      data: new Blob(['fake-img'], { type: 'image/png' }),
      headers: { 'content-type': 'image/png' }
    })

    const form = createStaffForm()
    form.imageId = '9527'
    form.mobile = '13812345678'
    form.idCard = '430102199001011234'

    const wrapper = mount(StaffInfoFormPane, {
      props: { form, stateList: [], dutyList: [], stationList: [] },
      global: { plugins: [ElementPlus] }
    })
    try {
      await flushPromises()

      expect(requestSpy).toHaveBeenCalledWith(
        expect.objectContaining({ url: '/dlid/9527/1', responseType: 'blob' })
      )
      expect(createObjectUrlSpy).toHaveBeenCalledTimes(1)
      const img = wrapper.find('.avatar-preview')
      expect(img.exists()).toBe(true)
      expect(img.attributes('src')).toBe('blob:http://localhost/staff-avatar-1')
      expect(img.attributes('src')).not.toContain('token=')

      // B 栏编辑输入框必须保持原值直绑，严禁被掩码污染
      const inputValues = wrapper
        .findAll('input')
        .map((el) => (el.element as HTMLInputElement).value)
      expect(inputValues).toContain('13812345678')
      expect(inputValues).toContain('430102199001011234')
    } finally {
      wrapper.unmount()
      URL.createObjectURL = origCreate
      URL.revokeObjectURL = origRevoke
    }
  })

  it('M11 ContractTplPanel：模板下载链无 token 查询串、含 noopener noreferrer、点击经 openExternalUrl', async () => {
    const spies = setupPlatformTestSpies()
    const wrapper = mount(ContractTplPanel, {
      props: {
        loading: false,
        list: [
          {
            tplId: 10,
            tplName: '标准劳动合同',
            tplTypeName: '劳动类',
            filePath: '/tpl/demo.docx',
            fileName: 'demo.docx',
            state: 1
          }
        ],
        total: 1,
        pageNo: 1,
        pageSize: 10,
        selectedTplId: '',
        selectedRows: []
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const link = wrapper.find('a.file-link')
    expect(link.exists()).toBe(true)
    expect(link.attributes('rel')).toBe('noopener noreferrer')
    expect(link.attributes('href')).toContain('/dlfile/tpl/demo.docx')
    expect(link.attributes('href')).not.toContain('token=')

    await link.trigger('click')
    await flushPromises()
    expect(spies.navigation.openExternalUrl).toHaveBeenCalledWith(
      expect.stringContaining('/dlfile/tpl/demo.docx')
    )
    // 保留附件名称点击向表格行的冒泡行为（仅阻止浏览器默认跳转，不阻断 @row-click）
    expect(wrapper.emitted('row-click')).toHaveLength(1)
    wrapper.unmount()
  })

  it('SEC-036 StaffGridPanel：移动电话列默认脱敏并支持点击切换显隐', async () => {
    const wrapper = mount(StaffGridPanel, {
      props: {
        list: [{ staffId: 1, staffName: '张三', mobile: '13812345678', state: 1 }],
        total: 1,
        loading: false,
        pageNo: 1,
        pageSize: 10,
        staffName: '',
        stationName: '',
        onlyValid: true,
        selectedRows: [],
        crossEnterprise: false,
        selectedStaffId: ''
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(wrapper.text()).toContain('138****5678')
    expect(wrapper.text()).not.toContain('13812345678')

    await wrapper.find('.oa-sensitive-toggle').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('13812345678')
    wrapper.unmount()
  })

  it('SEC-034/036 CrmRosterManageView：花名册联系电话、身份证号与紧急联系人电话默认脱敏', async () => {
    vi.spyOn(hrApi, 'pageRosterApi').mockResolvedValue({
      list: [
        {
          id: 1,
          name: '李四',
          phone: '13987654321',
          idCard: '430102199001011234',
          contactPhone: '13711112222'
        }
      ],
      total: 1,
      pages: 1,
      pageNo: 1,
      pageSize: 10
    })

    const wrapper = mount(CrmRosterManageView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(wrapper.text()).toContain('139****4321')
    expect(wrapper.text()).toContain('430102********1234')
    expect(wrapper.text()).toContain('137****2222')
    expect(wrapper.text()).not.toContain('13987654321')
    expect(wrapper.text()).not.toContain('430102199001011234')
    expect(wrapper.text()).not.toContain('13711112222')
    wrapper.unmount()
  })
})
