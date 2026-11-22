import { describe, it, expect, vi, beforeEach } from 'vitest'
import { reactive } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import NewsFlowView from '@/modules/flow/publish-info/views/NewsFlowView.vue'
import RedHeadFileFlowView from '@/modules/flow/publish-info/views/RedHeadFileFlowView.vue'
import RedHeadFileForm from '@/modules/flow/publish-info/components/RedHeadFileForm.vue'
import PublishInfoCommonForm from '@/modules/flow/publish-info/components/PublishInfoCommonForm.vue'
import PublishInfoScopeSection from '@/modules/flow/publish-info/components/PublishInfoScopeSection.vue'
import OaStaffPickerDialog from '@/components/staff/OaStaffPickerDialog.vue'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import type { OrgTreeNode } from '@/api/sys/org'
import type { PublishInfoDetailData } from '@/api/flow/publish-info'
import type {
  PublishInfoFormModel,
  PublishInfoPlatformOption
} from '@/modules/flow/publish-info/types'
import * as publishInfoApi from '@/api/flow/publish-info'
import * as infoApi from '@/api/info'
import * as dictApi from '@/api/sys/dict'
import * as orgApi from '@/api/sys/org'
import * as staffApi from '@/api/staff'
import * as instApi from '@/api/flow/inst'

const routeQuery = reactive<Record<string, string>>({})
const routerBackMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: routerBackMock, push: vi.fn(), replace: vi.fn() })
}))

vi.mock('@/flow/dynamic-form/widgets/RichEditorWidget.vue', () => ({
  default: {
    name: 'RichEditorWidget',
    props: { modelValue: { type: String, default: '' } },
    emits: ['update:modelValue', 'change'],
    template: '<div class="rich-editor-stub" />'
  }
}))

const editorUser: UserInfo = {
  userId: 101,
  userName: '张三',
  loginCode: 'zhangsan',
  orgId: 10,
  orgName: '技术部',
  staffId: 1001,
  userType: 3
}

const mockOrgTree: OrgTreeNode[] = [
  {
    orgId: 1,
    fullName: '宏发集团',
    orgType: 1,
    children: [
      { orgId: 10, fullName: '宏发集团/总经办', orgType: 2, children: [] },
      { orgId: 20, fullName: '宏发集团/技术部', orgType: 2, children: [] }
    ]
  }
]

interface CommonVm {
  form: PublishInfoFormModel
  defWfTitle: string
  selPlatforms: PublishInfoPlatformOption[]
  sectionStatus: Record<string, string>
}

interface RedHeadVm {
  form: PublishInfoFormModel
  defWfTitle: string
  sectionStatus: Record<string, string>
}

describe('W3-02 分片 C：公文信息发布 9 视图 P0/P1/P2 修复回归', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const key of Object.keys(routeQuery)) delete routeQuery[key]

    const authStore = useAuthStore()
    authStore.userInfo = editorUser

    vi.spyOn(dictApi, 'getSmDictValByKeyCodeApi').mockImplementation((keyCode: string) =>
      Promise.resolve(
        keyCode === 'newsType'
          ? [
              { keyValue: '1', valueName: '公司新闻' },
              { keyValue: '2', valueName: '行业动态' }
            ]
          : [
              { keyValue: '1', valueName: '微信公众号' },
              { keyValue: '2', valueName: '官网' }
            ]
      )
    )
    vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue(mockOrgTree)
    vi.spyOn(infoApi, 'pageInfoModApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10000,
      pages: 0
    })
    vi.spyOn(infoApi, 'getInfoModApi').mockResolvedValue({
      attachs: [{ fileId: 't1', fileName: '红头模板.docx' }],
      infoDetail: '<p>发布规范正文</p>'
    })
    vi.spyOn(infoApi, 'pageOfficialWordApi').mockResolvedValue({
      pageInfo: {
        list: [{ seqId: 100, word: '赣宏发字' }],
        total: 1,
        pageNo: 1,
        pageSize: 10,
        pages: 1
      }
    })
    vi.spyOn(publishInfoApi, 'getPublishInfoApi').mockResolvedValue({} as PublishInfoDetailData)
    vi.spyOn(publishInfoApi, 'submitPublishInfoApi').mockResolvedValue({})
    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
    vi.spyOn(instApi, 'finishTaskApi').mockResolvedValue({})
  })

  it('P0-2：直接访问 /flow/news 缺少 bigCate query 时仍兜底 bigCate=1 并拉取新闻类型与推广平台字典', async () => {
    routeQuery.wfId = '77'
    const wrapper = mount(NewsFlowView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(dictApi.getSmDictValByKeyCodeApi).toHaveBeenCalledWith('newsType')
    expect(dictApi.getSmDictValByKeyCodeApi).toHaveBeenCalledWith('promPlatform')

    const commonWrapper = wrapper.findComponent(PublishInfoCommonForm)
    const vm = commonWrapper.vm as unknown as CommonVm
    expect(vm.form.bigCate).toBe('1')
    expect(vm.form.newsType).toBe('1')
    expect(vm.selPlatforms).toEqual([
      { value: '1', label: '微信公众号' },
      { value: '2', label: '官网' }
    ])

    // 填标题后提交，载荷 bigCate 为 '1' 且推广平台序列化完整
    vm.form.infoTitle = '无参数进入新闻测试'
    await flushPromises()
    await wrapper.find('button.btn-submit').trigger('click')
    await flushPromises()

    const payload = vi.mocked(publishInfoApi.submitPublishInfoApi).mock.calls[0][0]
    expect(payload.info?.bigCate).toBe('1')
    expect(payload.info?.newsType).toBe('1')
    expect(payload.info?.promPlatform).toBe('1,2')
    wrapper.unmount()
  })

  it('P1-2 & P2-1 & P2-4：通用发布补齐 section-status、动态分态 save-hint、去绿按钮与无双下划线标题', async () => {
    routeQuery.wfId = '77'
    const wrapper = mount(PublishInfoCommonForm, {
      props: { title: '公司新闻' },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const vm = wrapper.vm as unknown as CommonVm

    // P2-4：新建未填标题时无双下划线「__」
    expect(vm.defWfTitle).toBe('张三_公司新闻')
    expect(vm.defWfTitle).not.toContain('__')

    // P2-1：「存为模板」按钮改为 primary plain，移除 success 绿
    const tplBtn = wrapper.findAll('button').find((btn) => btn.text().includes('存为模板'))
    expect(tplBtn).toBeTruthy()
    expect(tplBtn!.classes()).toContain('el-button--primary')
    expect(tplBtn!.classes()).toContain('is-plain')
    expect(tplBtn!.classes()).not.toContain('el-button--success')

    // P1-2：编辑态未填标题 -> todo + 缺填提示；填标题后 -> done + 可提交审批/发布
    expect(vm.sectionStatus['section-base']).toBe('todo')
    expect(wrapper.text()).toContain('填写进度')
    expect(wrapper.find('.action-hint').text()).toContain('还差 1 项必填：标题')

    vm.form.infoTitle = '季度生产通报'
    await flushPromises()
    expect(vm.sectionStatus['section-base']).toBe('done')
    expect(vm.defWfTitle).toBe('张三_季度生产通报_公司新闻')
    expect(wrapper.find('.action-hint').text()).toContain('必填信息已完整，可提交审批/发布。')
    expect(wrapper.find('.action-hint').text()).not.toContain('可保存')
    wrapper.unmount()
  })

  it('P1-5：PublishInfoScopeSection 只读态无 textarea，空部门与空人员均回显「—」', () => {
    const wrapper = mount(PublishInfoScopeSection, {
      props: {
        orgs: [],
        showSelOrgs: '',
        receives: [],
        orgTreeData: [],
        checkedOrgIds: [],
        isFormEdit: false
      },
      global: { plugins: [ElementPlus] }
    })

    expect(wrapper.find('textarea').exists()).toBe(false)
    expect(wrapper.find('.scope-org-readonly').text()).toBe('—')
    expect(wrapper.find('.receive-list').classes()).toContain('is-readonly')
    expect(wrapper.find('.receive-list .scope-empty').text()).toBe('—')
    wrapper.unmount()
  })

  it('P1-2 & P1-6 & P2-4 & P2-5：红头文件进度/分态提示、范围预览与删人、按需挂载选人弹窗、眉标一致', async () => {
    const wrapper = mount(RedHeadFileFlowView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const formWrapper = wrapper.findComponent(RedHeadFileForm)
    const vm = formWrapper.vm as unknown as RedHeadVm

    // P2-5：与其余 8 视图统一 eyebrow
    expect(wrapper.text()).toContain('INFORMATION PUBLISH')
    // P2-4：新建未填标题无双下划线
    expect(vm.defWfTitle).toBe('张三_红头文件')
    expect(vm.defWfTitle).not.toContain('__')

    // P1-2：编辑态动态进度与提示（绝不误显「可保存」）
    expect(vm.sectionStatus['section-base']).toBe('todo')
    expect(wrapper.find('.action-hint').text()).toContain('还差 1 项必填：文件标题')
    expect(wrapper.find('.action-hint').text()).not.toContain('可保存')

    // P1-6：编辑态展示部门名称摘要，未打开时不挂载 OaStaffPickerDialog
    expect(wrapper.text()).toContain('已选 2 个部门')
    expect(wrapper.text()).toContain('【宏发集团/总经办】【宏发集团/技术部】')
    expect(wrapper.findComponent(OaStaffPickerDialog).exists()).toBe(false)
    expect(staffApi.pageStaffApi).not.toHaveBeenCalled()

    // 点击「选择人员」后按需挂载 OaStaffPickerDialog，确认后展示标签且支持单项删除
    const pickStaffBtn = wrapper.findAll('button').find((b) => b.text().includes('选择人员'))
    expect(pickStaffBtn).toBeTruthy()
    await pickStaffBtn!.trigger('click')
    await flushPromises()
    const picker = wrapper.findComponent(OaStaffPickerDialog)
    expect(picker.exists()).toBe(true)

    picker.vm.$emit('confirm', [{ userId: 202, staffId: 2002, staffName: '李四' }])
    await flushPromises()
    expect(wrapper.text()).toContain('【李四】')

    const delBtn = wrapper.findAll('button').find((b) => b.text().trim() === '删除')
    expect(delBtn).toBeTruthy()
    await delBtn!.trigger('click')
    await flushPromises()
    expect(vm.form.receives).toEqual([])

    // 填入标题后进度完成
    vm.form.infoTitle = '年度表彰红头文件'
    await flushPromises()
    expect(vm.sectionStatus['section-base']).toBe('done')
    expect(wrapper.find('.action-hint').text()).toContain('必填信息已完整，可提交审批/发布。')

    // 切换已归档只读态：明确展示只读/归档提示
    vi.spyOn(publishInfoApi, 'getPublishInfoApi').mockResolvedValue({
      info: {
        infoId: '5',
        wfInstId: '10',
        infoTitle: '归档红头文件',
        issueMan: '101',
        issueManName: '张三'
      },
      wfBaseMsg: { wfInstId: '10', wfId: '1', importance: '1' },
      orgs: [],
      receives: [],
      fileInfos: []
    })
    routeQuery.wfInstId = '10'
    routeQuery.isH = '1'
    await flushPromises()
    expect(wrapper.find('.action-hint').text()).toContain(
      '当前为只读/已归档查看态，仅支持打印与流转查阅'
    )
    wrapper.unmount()
  })
})
