import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import FlowMetaStrip from '@/flow/components/FlowMetaStrip.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowShell from '@/flow/components/FlowShell.vue'
import StaffEntryApplyView from '@/modules/flow/hr-staff/views/StaffEntryApplyView.vue'
import * as hrStaffApi from '@/api/flow/hr-staff'
import { useAuthStore } from '@/stores/auth'
import { createEmptyPageInfoMock } from '../../../../helpers'

const routeQuery = reactive<Record<string, string>>({})

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() })
}))

describe('T-0107 StaffEntryApplyView 元信息头条、中文眉标与选择器按钮统一', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]

    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: 101,
      userName: '张人事',
      loginCode: 'hr_zhang',
      orgId: 5,
      orgName: '人力资源部',
      staffId: 501,
      userType: 3
    }

    vi.spyOn(hrStaffApi, 'pageStaffStateApi').mockResolvedValue(createEmptyPageInfoMock())
    vi.spyOn(hrStaffApi, 'pageStationApi').mockResolvedValue(createEmptyPageInfoMock())
    vi.spyOn(hrStaffApi, 'pagePostApi').mockResolvedValue(createEmptyPageInfoMock())
    vi.spyOn(hrStaffApi, 'getEsignEnableStatusApi').mockResolvedValue(false)
  })

  it('顶部 4 项只读元信息迁入 FlowMetaStrip、眉标中文化，且选机构/选上级统一为 primary plain 带放大镜按钮', async () => {
    const wrapper = mount(StaffEntryApplyView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const shell = wrapper.findComponent(FlowShell)
    expect(shell.props('eyebrow')).toBe('人事管理 · 员工入职')
    expect(shell.props('totalRequired')).toBe(21)

    const metaStrip = wrapper.findComponent(FlowMetaStrip)
    expect(metaStrip.exists()).toBe(true)
    const metaText = metaStrip.text()
    expect(metaText).toContain('流程标题')
    expect(metaText).toContain('申请人')
    expect(metaText).toContain('张人事')
    expect(metaText).toContain('申请部门')
    expect(metaText).toContain('人力资源部')
    expect(metaText).toContain('申请时间')
    expect(metaText).not.toContain('__')

    // 4 个分节全部接入 pendingCount
    const sections = wrapper.findAllComponents(FlowSection)
    expect(sections).toHaveLength(4)
    expect(sections[0]?.props('pendingCount')).toBe(1)
    expect(sections[1]?.props('pendingCount')).toBe(11)
    expect(sections[2]?.props('pendingCount')).toBe(8)
    expect(sections[3]?.props('pendingCount')).toBe(1)

    // 选机构 / 选上级按钮统一为 primary plain 风格并含放大镜图标
    const orgBtn = wrapper.findAll('button').find((b) => b.text().includes('选择机构'))
    const superiorBtn = wrapper.findAll('button').find((b) => b.text().includes('选择上级'))
    expect(orgBtn?.classes()).toContain('el-button--primary')
    expect(orgBtn?.classes()).toContain('is-plain')
    expect(orgBtn?.find('.el-icon').exists()).toBe(true)
    expect(superiorBtn?.classes()).toContain('el-button--primary')
    expect(superiorBtn?.classes()).toContain('is-plain')
    expect(superiorBtn?.find('.el-icon').exists()).toBe(true)

    wrapper.unmount()
  })
})
