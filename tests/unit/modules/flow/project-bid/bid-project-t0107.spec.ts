import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowShell from '@/flow/components/FlowShell.vue'
import BidProjectFlowView from '@/modules/flow/project-bid/views/BidProjectFlowView.vue'
import {
  BID_PROJECT_INFO_FIELDS,
  BID_PROJECT_OUTFEE_FIELDS,
  BID_RESULT_BID_FIELDS,
  BID_RESULT_DEPOSIT_FIELDS
} from '@/modules/flow/project-bid/utils/bidFlowSchemas'
import * as carQualApi from '@/api/car-qual'
import * as dictApi from '@/api/sys/dict'
import * as entConfigApi from '@/api/system/entConfig'
import { useAuthStore } from '@/stores/auth'

const routeQuery = reactive<Record<string, string>>({})

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() })
}))

describe('T-0107 BidProjectFlowView 分节徽标补绑与 bidFlowSchemas 单位去重', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]

    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: 101,
      userName: '投标专员',
      loginCode: 'bid_user',
      orgId: 10,
      orgName: '经营开发部',
      staffId: 201,
      userType: 3
    }

    vi.spyOn(entConfigApi, 'listProvinceApi').mockResolvedValue([])
    vi.spyOn(entConfigApi, 'listSubAreaApi').mockResolvedValue([])
    vi.spyOn(carQualApi, 'listQualInfoByUpApi').mockResolvedValue([])
    vi.spyOn(dictApi, 'getDictValuesApi').mockResolvedValue([])
  })

  it('BidProjectFlowView 所有 FlowSection 补绑 :status 与 :pending-count，且 FlowShell 接收中文眉标与待填计数', async () => {
    routeQuery.branch = '2'
    const wrapper = mount(BidProjectFlowView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const shell = wrapper.findComponent(FlowShell)
    expect(shell.props('eyebrow')).toBe('投标管理 · 投标项目立项')
    expect(shell.props('sectionPendingCounts')).toBeDefined()
    expect(shell.props('totalRequired')).toBeGreaterThan(0)

    const sections = wrapper.findAllComponents(FlowSection)
    expect(sections).toHaveLength(5)
    for (const sec of sections) {
      expect(sec.props('status')).toBeDefined()
      expect(typeof sec.props('pendingCount')).toBe('number')
    }

    wrapper.unmount()
  })

  it('bidFlowSchemas 所有已配 unit: "万元" 字段的 label 均不含尾部冗余 (万元)/(（万元）)', () => {
    const allFields = [
      ...BID_PROJECT_INFO_FIELDS,
      ...BID_PROJECT_OUTFEE_FIELDS,
      ...BID_RESULT_BID_FIELDS,
      ...BID_RESULT_DEPOSIT_FIELDS
    ]
    const wanFields = allFields.filter((f) => f.unit === '万元')
    expect(wanFields.length).toBe(6)
    for (const field of wanFields) {
      expect(field.label).not.toMatch(/[（(]\s*万元\s*[)）]/)
    }
  })
})
