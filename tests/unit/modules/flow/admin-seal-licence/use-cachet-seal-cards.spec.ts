import { describe, it, expect, vi, beforeEach } from 'vitest'
import { reactive } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import UseCachetApplyView from '@/modules/flow/admin-seal-licence/views/UseCachetApplyView.vue'
import OaCheckCardGroup from '@/components/form/OaCheckCardGroup.vue'
import FlowShell from '@/flow/components/FlowShell.vue'
import { SEAL_USE_WF_BRANCH_IDS } from '@/modules/flow/admin-seal-licence/composables/sealCommon'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import * as sealApi from '@/api/flow/admin-seal-licence'
import * as buildApi from '@/api/project/build'
import * as dictApi from '@/api/sys/dict'
import * as instApi from '@/api/flow/inst'
import * as staffApi from '@/api/staff'

const routeQuery = reactive<Record<string, string>>({})

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() })
}))

const CREATOR: UserInfo = {
  userId: 101,
  userName: '张三',
  loginCode: 'zhangsan',
  orgId: 10,
  orgName: '技术部',
  staffId: 1001,
  entId: 1,
  entName: '宏发路桥',
  userType: 3
}

describe('UseCachetApplyView.vue 印章芯片化与填写进度联动（Wave 2 · §5.4）', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const key of Object.keys(routeQuery)) delete routeQuery[key]

    const authStore = useAuthStore()
    authStore.userInfo = { ...CREATOR }

    vi.spyOn(dictApi, 'getDictValuesApi').mockResolvedValue([
      { keyValue: '1', valueName: '公司公章' },
      { keyValue: '2', valueName: '财务专用章' },
      { keyValue: '3', valueName: '发票专用章' }
    ])
    vi.spyOn(sealApi, 'getSealUseInfoApi').mockResolvedValue({})
    vi.spyOn(sealApi, 'saveSealUseApi').mockResolvedValue(888)
    vi.spyOn(sealApi, 'submitSealUseApi').mockResolvedValue(888)
    vi.spyOn(buildApi, 'listBuildRegistrantApi').mockResolvedValue([])
    vi.spyOn(buildApi, 'pageBuildProjectApi').mockResolvedValue({
      pageInfo: { list: [], total: 0, pageSize: 5, pages: 0 }
    })
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(instApi, 'getRefundableActApi').mockResolvedValue([])
    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
  })

  it('使用 OaCheckCardGroup 渲染印章芯片、支持多选并实时回显已选汇总与填写进度', async () => {
    const wrapper = mount(UseCachetApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const cardGroup = wrapper.findComponent(OaCheckCardGroup)
    expect(cardGroup.exists()).toBe(true)

    const cards = wrapper.findAll('.oa-check-card')
    expect(cards).toHaveLength(3)

    // 初始未选公章，汇总区提示点选，进度未 100%
    expect(wrapper.find('.seal-selected-summary').text()).toContain('请点选本次需要使用的公章')
    const shell = wrapper.findComponent(FlowShell)
    expect(shell.props('sectionStatus')).toEqual({
      'section-base': 'done',
      'section-apply': 'done',
      'section-seal': 'todo',
      'section-attach': 'optional'
    })

    // 点选「公司公章」与「财务专用章」
    await cards[0].trigger('click')
    await cards[1].trigger('click')
    await flushPromises()

    expect(wrapper.find('.seal-selected-summary').text()).toContain(
      '已选 2 枚：公司公章、财务专用章'
    )

    // 填写用途说明后，section-seal 转为 done，右侧进度条升至 100%
    const useDescTextarea = wrapper.find('#field-useDesc')
    await useDescTextarea.setValue('用于签署工程补充协议')
    await flushPromises()

    expect(shell.props('sectionStatus')).toEqual({
      'section-base': 'done',
      'section-apply': 'done',
      'section-seal': 'done',
      'section-attach': 'optional'
    })
    expect(wrapper.find('.progress-count').text()).toBe('3 / 3 必填')

    // 提交载荷保持 100% 原始契约（sealDescs 数组为 keyValue 集合）
    const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交申请'))
    await submitBtn!.trigger('click')
    await flushPromises()
    expect(sealApi.submitSealUseApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(sealApi.submitSealUseApi).mock.calls[0][0]
    expect(payload.sealDescs).toEqual(['1', '2'])
  })

  it('字典 sealDesc 返回空数组时显示防御性空态提示', async () => {
    vi.spyOn(dictApi, 'getDictValuesApi').mockResolvedValue([])

    const wrapper = mount(UseCachetApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(wrapper.find('.oa-check-cards-empty').text()).toContain(
      '字典 sealDesc 未返回可选公章，请联系管理员'
    )
    expect(wrapper.find('.seal-selected-summary').exists()).toBe(false)
  })

  it('隐私程度分段单选切换写入 form.isHide 且带 maxlength 字段开启字数计数', async () => {
    const wrapper = mount(UseCachetApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const segBtns = wrapper.findAll('.hide-segmented .seg-option')
    expect(segBtns).toHaveLength(2)
    expect(segBtns[0].attributes('aria-checked')).toBe('true')

    await segBtns[1].trigger('click')
    await flushPromises()
    expect(segBtns[1].attributes('aria-checked')).toBe('true')

    // 保存载荷携带 isHide = '1'
    const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))
    await saveBtn!.trigger('click')
    await flushPromises()
    const payload = vi.mocked(sealApi.saveSealUseApi).mock.calls[0][0]
    expect(payload.wfBaseMsg.isHide).toBe('1')

    // 用途说明开启 500 字计数
    expect(wrapper.find('.character-count').text()).toBe('0/500')
  })

  it('合作项目分支未选项目时 section-apply 为 todo，归档只读态 #field-sealDescs-readonly 正常回显', async () => {
    routeQuery.wfId = String(SEAL_USE_WF_BRANCH_IDS.cooperativeProject)
    const wrapper = mount(UseCachetApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const shell = wrapper.findComponent(FlowShell)
    expect(shell.props('sectionStatus')?.['section-apply']).toBe('todo')

    // 切换为已归档只读详情态（isH=1）
    routeQuery.wfInstId = '10'
    routeQuery.isH = '1'
    vi.spyOn(sealApi, 'getSealUseInfoApi').mockResolvedValue({
      wfBaseMsg: { wfInstId: '10', wfId: routeQuery.wfId, wfTitle: '归档公章单', isHide: '1' },
      sealUse: { applyMan: '101', orgName: '技术部', useDesc: '归档用途' },
      sealDescs: ['1', '3'],
      fileInfos: []
    })

    const readonlyWrapper = mount(UseCachetApplyView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(readonlyWrapper.findComponent(OaCheckCardGroup).exists()).toBe(false)
    expect(readonlyWrapper.text()).toContain('公司公章、发票专用章')
    expect(readonlyWrapper.text()).toContain('隐私')
  })
})
