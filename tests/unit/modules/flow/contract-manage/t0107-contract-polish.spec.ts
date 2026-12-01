import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import FlowMetaStrip from '@/flow/components/FlowMetaStrip.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowShell from '@/flow/components/FlowShell.vue'
import LaborSubcontractView from '@/modules/flow/contract-manage/views/LaborSubcontractView.vue'
import ContractCachetApplyNewView from '@/modules/flow/contract-manage/views/ContractCachetApplyNewView.vue'
import AlterationOfContractView from '@/modules/flow/contract-manage/views/AlterationOfContractView.vue'
import {
  buildContractCachetBaseFields,
  buildContractCachetCostFields
} from '@/modules/flow/contract-manage/components/contract-cachet-new/contractCachetNewFieldSchema'
import { buildAlterationBaseFields } from '@/modules/flow/contract-manage/components/contract-alteration/alterationFieldSchema'
import * as contractApi from '@/api/flow/contract-manage'
import * as dictApi from '@/api/sys/dict'
import { useAuthStore } from '@/stores/auth'

const routeQuery = reactive<Record<string, string>>({})

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() })
}))

function resetRouteQuery(next: Record<string, string> = {}) {
  for (const k of Object.keys(routeQuery)) delete routeQuery[k]
  Object.assign(routeQuery, next)
}

describe('T-0107 合同管理大表单元信息头条、中文眉标、待填角标与单位去重', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    resetRouteQuery()

    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: 10,
      userName: '发起人甲',
      loginCode: 'user_a',
      orgId: 20,
      orgName: '合约法务部',
      entId: 1,
      entName: '江西宏发路桥',
      staffId: 100,
      userType: 3
    }

    vi.spyOn(dictApi, 'getSmDictValByKeyCodeApi').mockResolvedValue([])
    vi.spyOn(contractApi, 'getEsignEnableStatusApi').mockResolvedValue(false)
  })

  it('LaborSubcontractView：4 项元信息进 FlowMetaStrip（净化 _ 不改提交值）、中文眉标、7 分节待填角标与导出幽灵降权', async () => {
    resetRouteQuery({ wfId: '304', tacheCode: 'wfApply' })
    const wrapper = mount(LaborSubcontractView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const shell = wrapper.findComponent(FlowShell)
    expect(shell.props('eyebrow')).toBe('合同管理 · 劳务分包合同')

    const metaStrip = wrapper.findComponent(FlowMetaStrip)
    expect(metaStrip.exists()).toBe(true)
    const metaText = metaStrip.text()
    expect(metaText).toContain('流程标题')
    expect(metaText).toContain('编辑人')
    expect(metaText).toContain('发起人甲')
    expect(metaText).toContain('编辑部门')
    expect(metaText).toContain('合约法务部')
    expect(metaText).toContain('编辑日期')
    expect(metaText).not.toContain('__')

    // 源表单 wfTitle 提交协议保持不变
    expect(wrapper.vm.form.wfTitle).toContain('合约法务部_发起人甲__劳务分包合同')

    // 7 个业务分节全部接入 pendingCount 且 FlowShell 收到总必填计数
    const sections = wrapper.findAllComponents(FlowSection)
    expect(sections).toHaveLength(7)
    for (const sec of sections) {
      expect(typeof sec.props('pendingCount')).toBe('number')
    }
    expect(shell.props('totalRequired')).toBeGreaterThan(0)
    expect(shell.props('sectionPendingCounts')).toBeDefined()

    // 导出合同 Word 按钮降权为柔和幽灵次按钮（text），不再使用 primary 亮蓝描边
    const exportBtn = wrapper.find('.action-btn-export-word')
    expect(exportBtn.exists()).toBe(true)
    expect(exportBtn.classes()).toContain('is-text')
    expect(exportBtn.classes()).not.toContain('el-button--primary')

    wrapper.unmount()
  })

  it('ContractCachetApplyNewView：元信息头条净化尾随 _、中文眉标与 schema 去除冗余单位标签', async () => {
    resetRouteQuery({ wfId: '201', tacheCode: 'wfApply' })
    const wrapper = mount(ContractCachetApplyNewView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const shell = wrapper.findComponent(FlowShell)
    expect(shell.props('eyebrow')).toContain('合同管理 · 合同用章申报')

    const metaStrip = wrapper.findComponent(FlowMetaStrip)
    expect(metaStrip.exists()).toBe(true)
    expect(metaStrip.text()).toContain('流程标题')
    expect(metaStrip.text()).not.toContain('__')
    expect(metaStrip.text()).toContain('报审日期')

    // Schema 单位与 label 零重复
    const baseFields = buildContractCachetBaseFields('1')
    expect(baseFields.some((f) => f.key === 'wfTitle')).toBe(false)
    const projectPrice = baseFields.find((f) => f.key === 'projectPrice')
    expect(projectPrice?.label).toBe('工程造价')
    expect(projectPrice?.unit).toBe('万元')
    expect(projectPrice?.placeholder).not.toContain('万元')

    const costFields = buildContractCachetCostFields({
      contractTypeOptions: [],
      showMaterialSelect: false,
      isContractModel: '1'
    })
    const contractPrice = costFields.find((f) => f.key === 'contractPrice')
    expect(contractPrice?.label).toBe('合同暂估含税总价')
    expect(contractPrice?.unit).toBe('元')
    expect(contractPrice?.placeholder).not.toContain('元')

    wrapper.unmount()
  })

  it('AlterationOfContractView：元信息头条净化下划线、中文眉标与分节 pendingCount 透传', async () => {
    resetRouteQuery({ wfId: '8801', tacheCode: 'wfApply' })
    const wrapper = mount(AlterationOfContractView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const shell = wrapper.findComponent(FlowShell)
    expect(shell.props('eyebrow')).toBe('合同管理 · 合同变更')

    const metaStrip = wrapper.findComponent(FlowMetaStrip)
    expect(metaStrip.exists()).toBe(true)
    expect(metaStrip.text()).toContain('流程标题')
    expect(metaStrip.text()).not.toContain('__')
    expect(metaStrip.text()).toContain('申请人')
    expect(metaStrip.text()).toContain('发起人甲')

    expect(buildAlterationBaseFields().some((f) => f.key === 'wfTitle')).toBe(false)

    const sections = wrapper.findAllComponents(FlowSection)
    expect(sections[0]?.props('pendingCount')).toBe(3)
    expect(sections[1]?.props('pendingCount')).toBe(1)

    wrapper.unmount()
  })
})
