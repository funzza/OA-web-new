import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import FlowMetaStrip from '@/flow/components/FlowMetaStrip.vue'
import RedHeadFileForm from '@/modules/flow/publish-info/components/RedHeadFileForm.vue'
import RedHeadFileScopeSection from '@/modules/flow/publish-info/components/RedHeadFileScopeSection.vue'
import PublishInfoCommonForm from '@/modules/flow/publish-info/components/PublishInfoCommonForm.vue'
import type { PublishInfoOrgItem } from '@/modules/flow/publish-info/types'
import * as publishInfoApi from '@/api/flow/publish-info'
import * as infoApi from '@/api/info'
import * as orgApi from '@/api/sys/org'
import * as dictApi from '@/api/sys/dict'
import { useAuthStore } from '@/stores/auth'
import { createEmptyPageInfoMock } from '../../../../helpers'

const routeQuery = reactive<Record<string, string>>({})
const routePath = reactive({ value: '/flow/redheadfile' })

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery, path: routePath.value }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() })
}))

function buildOrgs(count: number): PublishInfoOrgItem[] {
  return Array.from({ length: count }, (_, idx) => ({
    orgId: String(idx + 1),
    orgName: `宏发集团/测试部门${idx + 1}`
  }))
}

describe('T-0107 RedHeadFileScopeSection 部门折叠摘要与次按钮降权', () => {
  it('已选部门超过 6 个时默认折叠为 6 枚 Tag + 展开全部(N)，点击可展开与收起', async () => {
    const orgs = buildOrgs(9)
    const showSelOrgs = orgs.map((o) => `【${o.orgName}】`).join('')

    const wrapper = mount(RedHeadFileScopeSection, {
      props: {
        orgs,
        showSelOrgs,
        receives: [],
        isFormEdit: true
      },
      global: { plugins: [ElementPlus] }
    })

    expect(wrapper.findAll('.scope-org-tag')).toHaveLength(6)
    const toggleBtn = wrapper.find('.scope-org-toggle')
    expect(toggleBtn.exists()).toBe(true)
    expect(toggleBtn.text()).toContain('展开全部(9)')

    await toggleBtn.trigger('click')
    expect(wrapper.findAll('.scope-org-tag')).toHaveLength(9)
    expect(toggleBtn.text()).toBe('收起')

    await toggleBtn.trigger('click')
    expect(wrapper.findAll('.scope-org-tag')).toHaveLength(6)
    wrapper.unmount()
  })

  it('已选部门不超过 6 个时不展示折叠按钮，且「重新选择部门」「选择人员」降权为 plain 次按钮', () => {
    const orgs = buildOrgs(4)
    const showSelOrgs = orgs.map((o) => `【${o.orgName}】`).join('')

    const wrapper = mount(RedHeadFileScopeSection, {
      props: {
        orgs,
        showSelOrgs,
        receives: [],
        isFormEdit: true
      },
      global: { plugins: [ElementPlus] }
    })

    expect(wrapper.findAll('.scope-org-tag')).toHaveLength(4)
    expect(wrapper.find('.scope-org-toggle').exists()).toBe(false)

    const orgBtn = wrapper.findAll('button').find((b) => b.text().includes('重新选择部门'))
    const staffBtn = wrapper.findAll('button').find((b) => b.text().includes('选择人员'))
    expect(orgBtn?.classes()).toContain('is-plain')
    expect(staffBtn?.classes()).toContain('is-plain')
    wrapper.unmount()
  })
})

describe('T-0107 返工回归：红头文件与信息发布详情态申请日期与已落库标题回填', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]
    routePath.value = '/flow/redheadfile'

    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: 202,
      userName: '审批人乙',
      loginCode: 'approver_b',
      orgId: 20,
      orgName: '行政办公部',
      staffId: 2002,
      userType: 3
    }

    vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([])
    vi.spyOn(dictApi, 'getSmDictValByKeyCodeApi').mockResolvedValue([])
    vi.spyOn(infoApi, 'getInfoModApi').mockResolvedValue({ attachs: [], infoDetail: '' })
    vi.spyOn(infoApi, 'pageOfficialWordApi').mockResolvedValue({
      pageInfo: createEmptyPageInfoMock()
    })
    vi.spyOn(infoApi, 'pageInfoModApi').mockResolvedValue(createEmptyPageInfoMock())
  })

  it('RedHeadFileForm 详情/归档态：时间戳 issueDate 准确回填申请日期且 FlowMetaStrip 优先展示已落库净化标题', async () => {
    const issueTs = new Date(2026, 9, 15, 10, 30, 0).getTime()
    vi.spyOn(publishInfoApi, 'getPublishInfoApi').mockResolvedValueOnce({
      wfBaseMsg: {
        wfInstId: '9501',
        wfId: '301',
        wfTitle: '李四__关于2026年度安全生产通知__红头文件_'
      },
      info: {
        infoId: '801',
        infoTitle: '关于2026年度安全生产通知',
        issueMan: '101',
        issueManName: '李四',
        issueDate: issueTs,
        createTime: '2026-10-14 08:00:00'
      },
      orgs: [],
      receives: [],
      fileInfos: []
    })

    routeQuery.wfInstId = '9501'
    routeQuery.isH = '1'
    const wrapper = mount(RedHeadFileForm, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const metaStrip = wrapper.findComponent(FlowMetaStrip)
    expect(metaStrip.exists()).toBe(true)
    const metaText = metaStrip.text()
    expect(metaText).toContain('流程标题：李四_关于2026年度安全生产通知_红头文件')
    expect(metaText).not.toContain('__')
    expect(metaText).toContain('申请人：李四')
    expect(metaText).toContain('申请日期：2026-10-15')
    expect(metaText).not.toContain('申请日期：—')

    // 原始落库 wfTitle 保持原样未篡改
    expect(wrapper.vm.form.wfTitle).toBe('李四__关于2026年度安全生产通知__红头文件_')
    wrapper.unmount()
  })

  it('RedHeadFileForm 详情态：防御 Jackson 空串 issueDate="" 兜底回填字符串 createTime 为 YYYY-MM-DD', async () => {
    vi.spyOn(publishInfoApi, 'getPublishInfoApi').mockResolvedValueOnce({
      wfBaseMsg: {
        wfInstId: '9502',
        wfId: '301',
        wfTitle: '王五_已归档自定义红头标题'
      },
      info: {
        infoId: '802',
        infoTitle: '测试红头文件',
        issueMan: '102',
        issueManName: '王五',
        issueDate: '',
        createTime: '2026-11-18 09:30:00'
      },
      orgs: [],
      receives: [],
      fileInfos: []
    })

    routeQuery.wfInstId = '9502'
    routeQuery.isH = '1'
    const wrapper = mount(RedHeadFileForm, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const metaStrip = wrapper.findComponent(FlowMetaStrip)
    expect(metaStrip.text()).toContain('申请日期：2026-11-18')
    expect(metaStrip.text()).toContain('流程标题：王五_已归档自定义红头标题')
    wrapper.unmount()
  })

  it('PublishInfoCommonForm 只读/归档态优先展示已落库 wfBaseMsg.wfTitle 并净化多余下划线', async () => {
    routePath.value = '/flow/notice'
    vi.spyOn(publishInfoApi, 'getPublishInfoApi').mockResolvedValueOnce({
      wfBaseMsg: {
        wfInstId: '9503',
        wfId: '302',
        wfTitle: '赵六__已归档通知自定义标题_'
      },
      info: {
        infoId: '803',
        infoTitle: '普通通知正文标题',
        issueMan: '103',
        issueManName: '赵六',
        issueDate: '2026-11-20'
      },
      orgs: [],
      receives: [],
      fileInfos: []
    })

    routeQuery.wfInstId = '9503'
    routeQuery.isH = '1'
    const wrapper = mount(PublishInfoCommonForm, {
      props: { title: '通知' },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const baseText = wrapper.find('#section-base').text()
    expect(baseText).toContain('赵六_已归档通知自定义标题')
    expect(baseText).not.toContain('__')
    expect(wrapper.vm.form.wfTitle).toBe('赵六__已归档通知自定义标题_')
    wrapper.unmount()
  })
})
