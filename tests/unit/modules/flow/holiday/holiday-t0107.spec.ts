import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import FlowShell from '@/flow/components/FlowShell.vue'
import HolidayApplyView from '@/modules/flow/holiday/views/HolidayApplyView.vue'
import * as dictApi from '@/api/sys/dict'
import * as holidayApi from '@/api/flow/holiday'
import * as orgApi from '@/api/sys/org'
import * as staffApi from '@/api/staff'
import { useAuthStore } from '@/stores/auth'

const routeQuery = reactive<Record<string, string>>({})

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() })
}))

describe('T-0107 HolidayApplyView 中文眉标与 placeholder 双句点清零', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]

    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: 101,
      userName: '测试员工',
      loginCode: 'emp01',
      orgId: 10,
      orgName: '技术部',
      staffId: 1001,
      userType: 3
    }
    vi.spyOn(dictApi, 'getDictValuesApi').mockResolvedValue([{ keyValue: '2', valueName: '事假' }])
    vi.spyOn(holidayApi, 'getThisYearFestivalsApi').mockResolvedValue([])
    vi.spyOn(holidayApi, 'getThisYearWeekendWorkDaysApi').mockResolvedValue([])
    vi.spyOn(holidayApi, 'getAnnualVacationResidueApi').mockResolvedValue(5)
    vi.spyOn(holidayApi, 'getAwardVacationResidueApi').mockResolvedValue(0)
    vi.spyOn(holidayApi, 'getWorkVacationResidueApi').mockResolvedValue(0)
    vi.spyOn(holidayApi, 'getExpatriateVacationResidueApi').mockResolvedValue(0)
    vi.spyOn(holidayApi, 'getMonthlyVacationResidueApi').mockResolvedValue(0)
    vi.spyOn(orgApi, 'getOrgInfoApi').mockResolvedValue({ orgId: 10, shortName: '技术部', type: 1 })
    vi.spyOn(staffApi, 'getStaffInfoDetailApi').mockResolvedValue({
      staffId: 1001,
      haveAnnualVacation: 1
    })
  })

  it('眉标切换为「人事考勤 · 请假申请」，且下拉/事由 placeholder 不含双句点 ".."', async () => {
    const wrapper = mount(HolidayApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const shell = wrapper.findComponent(FlowShell)
    expect(shell.props('eyebrow')).toBe('人事考勤 · 请假申请')
    expect(wrapper.find('.status-badge').text()).toBe('填写中')

    const html = wrapper.html()
    expect(html).not.toContain('请选择请假类型..')
    expect(html).not.toContain('请选择岗位类别..')
    expect(html).not.toContain('请输入请假事由..')
    expect(html).toContain('请选择请假类型')
    expect(html).toContain('请选择岗位类别')
    expect(html).toContain('请输入请假事由')

    wrapper.unmount()
  })
})
