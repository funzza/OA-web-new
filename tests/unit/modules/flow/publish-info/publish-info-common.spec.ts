import { describe, it, expect, vi, beforeEach } from 'vitest'
import { reactive } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import NewsFlowView from '@/modules/flow/publish-info/views/NewsFlowView.vue'
import AnnounceFlowView from '@/modules/flow/publish-info/views/AnnounceFlowView.vue'
import PublishInfoCommonForm from '@/modules/flow/publish-info/components/PublishInfoCommonForm.vue'
import {
  quillHtmlToWangEditorHtml,
  wangEditorToQuillHtml
} from '@/components/rich-text/quillCompat'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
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
import { flattenOrgTree } from '@/modules/flow/publish-info/composables/publishInfoPure'

/** 路由 query（响应式可变对象，供单测改写模拟新建/详情/跨单切换） */
const routeQuery = reactive<Record<string, string>>({})
const routerBackMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: routerBackMock, push: vi.fn(), replace: vi.fn() })
}))

/** 富文本组件打桩（wangEditor 依赖真实 DOM 行为，单测按契约打桩） */
const richEditorStub = {
  name: 'RichEditorWidget',
  props: {
    modelValue: { type: String, default: '' },
    height: { type: Number, default: 180 },
    disabled: { type: Boolean, default: false },
    placeholder: { type: String, default: '' }
  },
  emits: ['update:modelValue', 'change'],
  template: '<div class="rich-editor-stub" />'
}

/** 挂载全局配置（ElementPlus 插件 + 富文本打桩） */
function mountOptions() {
  return {
    global: {
      plugins: [ElementPlus],
      stubs: { RichEditorWidget: richEditorStub }
    }
  }
}

/** 挂载通用信息发布表单（默认公司新闻路由） */
function mountForm(title = '公司新闻') {
  return mount(PublishInfoCommonForm, { props: { title }, ...mountOptions() })
}

/** 挂载新建编辑态表单（当前登录用户即创建人，公司新闻路由） */
function mountEditorForm() {
  const authStore = useAuthStore()
  authStore.userInfo = editorUser
  routeQuery.bigCate = '1'
  routeQuery.wfId = '77'
  return mountForm()
}

/** 机构树（含嵌套部门，orgType 1 为企业、2 为分部、3 为部门） */
const mockOrgTree = [
  {
    orgId: 1,
    fullName: '宏发集团',
    shortName: '宏发',
    orgType: 1,
    children: [
      {
        orgId: 10,
        fullName: '宏发集团/总经办',
        orgType: 2,
        children: [{ orgId: 100, fullName: '宏发集团/总经办/综合部', orgType: 3, children: [] }]
      },
      { orgId: 20, fullName: '宏发集团/技术部', orgType: 2, children: [] }
    ]
  }
]

/** 详情回填数据（对齐 GET /busi/info/info 的 WfInfoMsg 结构） */
const mockDetail: PublishInfoDetailData = {
  info: {
    infoId: 555,
    wfInstId: 10,
    entId: 88,
    bigCate: '1',
    infoTitle: '关于开展安全生产检查的通知',
    importance: '2',
    infoDetail: '<p>正文内容</p>',
    newsType: '3',
    newsTypeName: '内部新闻',
    promPlatform: '1,2',
    remark: '备注',
    issueMan: 202,
    issueManName: '李四'
  },
  wfBaseMsg: { wfId: 77, wfTitle: '李四_旧标题_公司新闻', importance: '2', wfInstId: 10 },
  orgs: [{ orgId: 10, orgName: '总经办' }],
  receives: [{ userId: 202, staffId: 2002, staffName: '李四' }],
  fileInfos: [{ fileId: 'f1', fileName: '附件A.pdf' }]
}

/** 测试用登录用户（当前用户即创建人，进入编辑态） */
const editorUser: UserInfo = {
  userId: 101,
  userName: '张三',
  loginCode: 'zhangsan',
  orgId: 10,
  orgName: '技术部',
  staffId: 1001,
  userType: 3
}

/** 表单组件内部状态访问（script setup 经实例代理暴露） */
interface PublishInfoFormVm {
  form: PublishInfoFormModel
  defWfTitle: string
  selPlatforms: PublishInfoPlatformOption[]
  showTplModal: boolean
  changeMod: (val: unknown) => Promise<void>
}

/** 点击指定文案按钮 */
async function clickButton(wrapper: ReturnType<typeof mount>, text: string) {
  const btn = wrapper.findAll('button').find((item) => item.text().includes(text))
  expect(btn, `未找到文案为【${text}】的按钮`).toBeTruthy()
  await btn!.trigger('click')
  await flushPromises()
}

describe('通用信息发布流程表单 (PublishInfoCommonForm · NewsContent 体系)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const key of Object.keys(routeQuery)) delete routeQuery[key]

    vi.spyOn(dictApi, 'getSmDictValByKeyCodeApi').mockImplementation((keyCode: string) =>
      Promise.resolve(
        keyCode === 'newsType'
          ? [
              { keyValue: '1', valueName: '公司新闻' },
              { keyValue: '2', valueName: '行业新闻' }
            ]
          : [
              { keyValue: '1', valueName: '内网' },
              { keyValue: '2', valueName: '外网' }
            ]
      )
    )
    vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue(mockOrgTree)
    vi.spyOn(infoApi, 'pageInfoModApi').mockResolvedValue({
      list: [{ infoModId: 401, modName: '会议模板', modDesc: '会议通知' }],
      total: 1,
      pageNo: 1,
      pageSize: 10000,
      pages: 1
    })
    vi.spyOn(infoApi, 'getInfoModApi').mockResolvedValue({
      infoModId: 401,
      modName: '会议模板',
      infoDetail: '<p>模板正文</p>',
      attachs: [{ fileId: 't1', fileName: '模板附件.doc' }]
    })
    vi.spyOn(infoApi, 'saveInfoModApi').mockResolvedValue({})
    vi.spyOn(publishInfoApi, 'getPublishInfoApi').mockResolvedValue(mockDetail)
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
    vi.spyOn(instApi, 'cancelProcessApi').mockResolvedValue({})
    vi.spyOn(instApi, 'recallProcessApi').mockResolvedValue({})
  })

  it('① 新建态：渲染标题与字段、发布按钮显隐、无保存按钮、默认值正确', async () => {
    const wrapper = mountEditorForm()
    await flushPromises()

    // 页头标题与眉标
    expect(wrapper.text()).toContain('公司新闻')
    expect(wrapper.text()).toContain('INFORMATION PUBLISH')
    // 填写中徽标
    expect(wrapper.find('.status-badge').text()).toBe('填写中')

    // 字段与分节
    expect(wrapper.text()).toContain('流程标题')
    expect(wrapper.text()).toContain('基本信息')
    expect(wrapper.text()).toContain('发布范围')
    expect(wrapper.text()).toContain('信息内容')
    expect(wrapper.text()).toContain('附件区域')
    expect(wrapper.text()).toContain('新闻类型')
    expect(wrapper.text()).toContain('推广平台')
    expect(wrapper.text()).toContain('备注说明')
    expect(wrapper.text()).toContain('选择模板')

    // 动作栏：有发布（提交申请）与打印，无保存（旧保存按钮被注释 :48-50）
    const actionText = wrapper.find('.form-actions').text()
    expect(actionText).toContain('提交申请')
    expect(actionText).toContain('打印')
    expect(actionText).not.toContain('保存')
    expect(actionText).not.toContain('回退')
    expect(actionText).not.toContain('撤销')

    // 存为模板入口（编辑态显示，旧 :69-71）
    expect(wrapper.text()).toContain('存为模板')

    const vm = wrapper.vm as unknown as PublishInfoFormVm
    // 申请人与申请日期默认值（旧 :667,673-675）
    expect(vm.form.applyMan).toBe(101)
    expect(vm.form.applyManName).toBe('张三')
    expect(vm.form.applyDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    // 新闻类型默认第一项、推广平台默认全部（旧 :641-645,650-653）
    expect(vm.form.newsType).toBe('1')
    expect(vm.selPlatforms.map((item) => item.value)).toEqual(['1', '2'])
    // 新建默认全选部门（旧 doDefaultSelectAllOrg :750-766）
    expect(vm.form.orgs).toEqual([
      { orgId: 10, orgName: '宏发集团/总经办' },
      { orgId: 100, orgName: '宏发集团/总经办/综合部' },
      { orgId: 20, orgName: '宏发集团/技术部' }
    ])
    expect(vm.form.showSelOrgs).toBe(
      '【宏发集团/总经办】【宏发集团/总经办/综合部】【宏发集团/技术部】'
    )
  })

  it('② getPublishInfoApi 回填：form 字段、showSelOrgs、receives 与 promPlatform 解析', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = { ...editorUser, userId: 202, userName: '李四' }
    routeQuery.bigCate = '1'
    routeQuery.wfInstId = '10'
    routeQuery.isH = '1'

    const wrapper = mountForm()
    await flushPromises()

    expect(publishInfoApi.getPublishInfoApi).toHaveBeenCalledWith('10')

    const vm = wrapper.vm as unknown as PublishInfoFormVm
    // info 段回填
    expect(vm.form.infoTitle).toBe('关于开展安全生产检查的通知')
    expect(vm.form.infoDetail).toBe('<p>正文内容</p>')
    expect(vm.form.newsType).toBe('3')
    expect(vm.form.remark).toBe('备注')
    // 主体标识回填（旧 form 含 infoId/entId/bigCate 键 :435-443，回填后随载荷提交，
    // 后端 doSave 更新分支依赖 infoId：StmInfoServiceImpl.java:87,113）
    expect(vm.form.infoId).toBe(555)
    expect(vm.form.entId).toBe(88)
    expect(vm.form.bigCate).toBe('1')
    // 只读态新闻类型显名（旧 newsTypeName 回填 :406-408 + 只读展示 :96）
    expect(vm.form.newsTypeName).toBe('内部新闻')
    expect(wrapper.text()).toContain('内部新闻')
    // wfBaseMsg 段回填
    expect(vm.form.wfId).toBe(77)
    expect(vm.form.importance).toBe('2')
    // 申请人取发布人（旧 :866-867）
    expect(vm.form.applyMan).toBe(202)
    expect(vm.form.applyManName).toBe('李四')
    // 发布范围与接收人回填
    expect(vm.form.showSelOrgs).toBe('【总经办】')
    expect(vm.form.receives).toEqual([{ userId: 202, staffId: 2002, staffName: '李四' }])
    expect(vm.form.fileInfos).toEqual([{ fileId: 'f1', fileName: '附件A.pdf' }])
    // 已选平台解析（旧 :869-874，空值保护）
    expect(vm.selPlatforms).toEqual([
      { value: '1', label: '内网' },
      { value: '2', label: '外网' }
    ])

    // 归档只读态：徽标与动作栏
    expect(wrapper.find('.status-badge').text()).toBe('已归档')
    const actionText = wrapper.find('.form-actions').text()
    expect(actionText).toContain('打印')
    expect(actionText).not.toContain('提交')
    expect(actionText).not.toContain('保存')

    // 只读态展示：已选部门（澄空只读面板，无 textarea）、已选人员、富文本正文（LI-034 纯 HTML 展示）
    expect(wrapper.find('.scope-org-input textarea').exists()).toBe(false)
    expect(wrapper.find('.scope-org-readonly').text()).toBe('【总经办】')
    expect(wrapper.find('.receive-list').classes()).toContain('is-readonly')
    expect(wrapper.text()).toContain('已选部门')
    expect(wrapper.text()).toContain('【李四】')
    expect(wrapper.find('.action-hint').text()).toContain(
      '当前为只读/已归档查看态，仅支持打印与流转查阅'
    )
    // 只读富文本容器双类名（.oa-rich-text-readonly .publish-rich-body，v-html 渲染）
    const richBody = wrapper.find('.publish-rich-body')
    expect(richBody.exists()).toBe(true)
    expect(richBody.classes()).toContain('oa-rich-text-readonly')
    expect(richBody.html()).toContain('正文内容')
    // 只读态不渲染可编辑富文本（编辑/只读二态互斥，T-0060 E2E 闭环依赖该互斥性）
    expect(wrapper.find('.rich-editor-stub').exists()).toBe(false)
  })

  it('③ 提交载荷形状：wfBaseMsg/info/receives/fileInfos、promPlatform 拼接、defWfTitle、不含 orgs', async () => {
    const wrapper = mountEditorForm()
    await flushPromises()

    const vm = wrapper.vm as unknown as PublishInfoFormVm
    vm.form.infoTitle = '测试标题'
    vm.form.infoDetail = '<p>正文</p>'
    vm.form.remark = '测试备注'
    await clickButton(wrapper, '提交申请')

    expect(publishInfoApi.submitPublishInfoApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(publishInfoApi.submitPublishInfoApi).mock.calls[0][0]

    // 顶层结构（旧 getUploadData :909-928），且不含 orgs（旧 :925 已注释）
    expect(Object.keys(payload).sort()).toEqual(['fileInfos', 'info', 'receives', 'wfBaseMsg'])
    expect(payload).not.toHaveProperty('orgs')

    // wfBaseMsg 段（旧 :888-894；nextStaffId 旧初值为空串 NewsContent.vue:373-375）
    expect(payload.wfBaseMsg).toEqual({
      wfId: '77',
      wfTitle: '张三_测试标题_公司新闻',
      importance: '1',
      wfInstId: '',
      nextStaffId: ''
    })

    // info 段（旧 :896-907；infoId/entId 旧 form 初值均为空串 :435-443）
    expect(payload.info).toEqual({
      infoId: '',
      wfInstId: '',
      entId: '',
      bigCate: '1',
      infoTitle: '测试标题',
      importance: '1',
      infoDetail: '<p>正文</p>',
      newsType: '1',
      promPlatform: '1,2',
      remark: '测试备注'
    })

    // receives 仅含 userId/staffId（旧 :914-921）
    expect(payload.receives).toEqual([])
    expect(payload.fileInfos).toEqual([])
  })

  it('④ 信息标题为空时校验拦截提交', async () => {
    const warningSpy = vi.spyOn(ElMessage, 'warning')
    const wrapper = mountEditorForm()
    await flushPromises()

    await clickButton(wrapper, '提交申请')

    expect(warningSpy).toHaveBeenCalledWith('信息标题不能为空')
    expect(instApi.checkManTaskApi).not.toHaveBeenCalled()
    expect(publishInfoApi.submitPublishInfoApi).not.toHaveBeenCalled()
  })

  it('⑤ changeMod 模板选用回填 fileInfos 与 infoDetail', async () => {
    const wrapper = mountEditorForm()
    await flushPromises()

    const vm = wrapper.vm as unknown as PublishInfoFormVm
    await vm.changeMod(401)
    await flushPromises()

    expect(infoApi.getInfoModApi).toHaveBeenCalledWith(401)
    expect(vm.form.fileInfos).toEqual([{ fileId: 't1', fileName: '模板附件.doc' }])
    expect(vm.form.infoDetail).toBe('<p>模板正文</p>')
  })

  it('⑥ 存为模板：空内容拦截与 saveInfoModApi 参数', async () => {
    const errorSpy = vi.spyOn(ElMessage, 'error')
    const wrapper = mountEditorForm()
    await flushPromises()
    const vm = wrapper.vm as unknown as PublishInfoFormVm

    // 信息内容为空：拦截且不弹窗（旧 doSaveTpl :697-703）
    await clickButton(wrapper, '存为模板')
    expect(errorSpy).toHaveBeenCalledWith('请先填写信息内容')
    expect(vm.showTplModal).toBe(false)
    expect(infoApi.saveInfoModApi).not.toHaveBeenCalled()

    // 填写正文后打开弹窗并保存（旧 onTplOk :707-714）
    vm.form.infoDetail = '<p>正文</p>'
    vm.form.fileInfos = [{ fileId: 'f1', fileName: '附件A.pdf' }]
    await clickButton(wrapper, '存为模板')
    expect(vm.showTplModal).toBe(true)

    const dialogInputs = wrapper.findAll('.el-dialog input')
    expect(dialogInputs.length).toBe(2)
    // 模板名称与描述均限制 30 字（旧 :239-244）
    dialogInputs.forEach((item) => expect(item.attributes('maxlength')).toBe('30'))
    await dialogInputs[0].setValue('测试模板')
    await dialogInputs[1].setValue('测试描述')
    const confirmBtn = wrapper
      .findAll('.el-dialog__footer button')
      .find((item) => item.text() === '确定')
    await confirmBtn!.trigger('click')
    await flushPromises()

    expect(infoApi.saveInfoModApi).toHaveBeenCalledWith({
      modName: '测试模板',
      modDesc: '测试描述',
      attachs: [{ fileId: 'f1', fileName: '附件A.pdf' }],
      infoDetail: '<p>正文</p>'
    })
    expect(vm.showTplModal).toBe(false)
  })

  it('⑦ 新闻类型与推广平台仅在公司新闻路由渲染', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = editorUser

    routeQuery.bigCate = '1'
    routeQuery.wfId = '77'
    const newsWrapper = mount(NewsFlowView, mountOptions())
    await flushPromises()
    expect(newsWrapper.text()).toContain('新闻类型')
    expect(newsWrapper.text()).toContain('推广平台')

    for (const key of Object.keys(routeQuery)) delete routeQuery[key]
    routeQuery.bigCate = '2'
    routeQuery.wfId = '78'
    const announceWrapper = mount(AnnounceFlowView, mountOptions())
    await flushPromises()
    expect(announceWrapper.text()).toContain('公告')
    expect(announceWrapper.text()).not.toContain('新闻类型')
    expect(announceWrapper.text()).not.toContain('推广平台')
  })

  it('⑧ flattenOrgTree：嵌套机构树展平且排除企业级节点', () => {
    const orgs = flattenOrgTree(mockOrgTree)
    expect(orgs).toEqual([
      { orgId: 10, orgName: '宏发集团/总经办' },
      { orgId: 100, orgName: '宏发集团/总经办/综合部' },
      { orgId: 20, orgName: '宏发集团/技术部' }
    ])
    // 空值与非法输入保护
    expect(flattenOrgTree(undefined)).toEqual([])
    expect(flattenOrgTree([])).toEqual([])
  })

  it('⑧-b 发布范围：部门弹窗确认回写 showSelOrgs，已选人员支持单项删除', async () => {
    const wrapper = mountEditorForm()
    await flushPromises()
    const vm = wrapper.vm as unknown as PublishInfoFormVm

    // 部门弹窗确认（旧 onOk :812-820 收集口径）
    await clickButton(wrapper, '重新选择部门')
    const orgModal = wrapper.findComponent({ name: 'PublishInfoOrgModal' })
    expect(orgModal.props('modelValue')).toBe(true)
    orgModal.vm.$emit('confirm', [{ orgId: 20, orgName: '宏发集团/技术部' }])
    await flushPromises()
    expect(vm.form.showSelOrgs).toBe('【宏发集团/技术部】')

    // 已选人员单项删除（旧 SelectUser deleteReceives :229-231）
    vm.form.receives = [{ userId: 202, staffId: 2002, staffName: '李四' }]
    await flushPromises()
    const deleteBtn = wrapper.findAll('button').find((item) => item.text() === '删除')
    await deleteBtn!.trigger('click')
    expect(vm.form.receives).toEqual([])
  })

  it('⑨ 提交链路：submitProcess 经 checkManTask 与选人后调起 submitPublishInfoApi', async () => {
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(true)
    const wrapper = mountEditorForm()
    await flushPromises()

    const vm = wrapper.vm as unknown as PublishInfoFormVm
    vm.form.infoTitle = '测试标题'
    await clickButton(wrapper, '提交申请')

    // 需要人工选人：先调起选人弹窗，未直接提交
    expect(instApi.checkManTaskApi).toHaveBeenCalled()
    expect(publishInfoApi.submitPublishInfoApi).not.toHaveBeenCalled()
    const selManDialog = wrapper.findComponent({ name: 'SelDealManDialog' })
    expect(selManDialog.exists()).toBe(true)
    expect(selManDialog.props('modelValue')).toBe(true)

    // 确认处理人后执行提交，并回传 nextStaffId
    selManDialog.vm.$emit('confirm', { staffId: 303, staffName: '王五' })
    await flushPromises()

    expect(publishInfoApi.submitPublishInfoApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(publishInfoApi.submitPublishInfoApi).mock.calls[0][0]
    expect(payload.wfBaseMsg?.nextStaffId).toBe(303)
    expect(routerBackMock).toHaveBeenCalled()
  })

  it('⑩ 只读 v-html 接入 sanitizeHtml 净化 XSS，且 Quill ql-* 格式往返无损', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = { ...editorUser, userId: 202, userName: '李四' }
    routeQuery.bigCate = '1'
    routeQuery.wfInstId = '10'
    routeQuery.isH = '1'

    const dirtyQuillHtml =
      '<p class="ql-align-center ql-indent-2"><span class="ql-size-large ql-font-serif">居中缩进标题</span><script>window.__xss=1</script><img src="x" onerror="window.__xss=2" /></p>'
    vi.spyOn(publishInfoApi, 'getPublishInfoApi').mockResolvedValue({
      ...mockDetail,
      info: {
        ...mockDetail.info,
        infoDetail: dirtyQuillHtml
      }
    })

    const wrapper = mountForm()
    await flushPromises()

    const richBody = wrapper.find('.publish-rich-body')
    expect(richBody.exists()).toBe(true)
    const renderedHtml = richBody.html()
    expect(renderedHtml).toContain('居中缩进标题')
    expect(renderedHtml).toContain('ql-align-center')
    expect(renderedHtml).not.toContain('<script')
    expect(renderedHtml).not.toContain('onerror')

    // 验证 wangEditor 5 ↔ Quill ql-* 双向适配层回填保存无损
    const cleanQuillSample =
      '<p class="ql-align-center ql-indent-2"><span class="ql-size-large ql-font-serif">格式往返验证</span></p>'
    const wangHtml = quillHtmlToWangEditorHtml(cleanQuillSample)
    expect(wangHtml).toContain('text-align: center')
    expect(wangHtml).toContain('padding-left: 6em')
    const roundTripQuill = wangEditorToQuillHtml(wangHtml)
    expect(roundTripQuill).toContain('ql-align-center')
    expect(roundTripQuill).toContain('ql-indent-2')
    expect(roundTripQuill).toContain('ql-size-large')
    expect(roundTripQuill).toContain('ql-font-serif')
    expect(roundTripQuill).toContain('格式往返验证')
  })

  it('⑪ 真实 DOM 输入写入与跨单切换 route.query.wfInstId 完整重置旧单残留字段', async () => {
    const wrapper = mountEditorForm()
    await flushPromises()
    const vm = wrapper.vm as unknown as PublishInfoFormVm

    // 真实 DOM 事件写入信息标题
    const titleInput = wrapper.find('input#field-infoTitle')
    expect(titleInput.exists()).toBe(true)
    await titleInput.setValue('DOM事件写入标题')
    expect(vm.form.infoTitle).toBe('DOM事件写入标题')
    expect(vm.defWfTitle).toBe('张三_DOM事件写入标题_公司新闻')

    // 切到第 1 张详情单（含 remark / receives / fileInfos）
    routeQuery.wfInstId = '10'
    routeQuery.isH = '1'
    await flushPromises()
    expect(vm.form.infoTitle).toBe('关于开展安全生产检查的通知')
    expect(vm.form.remark).toBe('备注')
    expect(vm.form.receives?.length).toBe(1)
    expect(vm.form.fileInfos?.length).toBe(1)

    // 切换到第 2 张详情单（无 remark / receives / fileInfos），确认旧单字段被完整重置不残留
    vi.spyOn(publishInfoApi, 'getPublishInfoApi').mockResolvedValue({
      info: {
        infoId: 666,
        wfInstId: 20,
        bigCate: '1',
        infoTitle: '第二张单标题',
        infoDetail: '<p>第二张单正文</p>',
        newsType: 2,
        promPlatform: ''
      },
      wfBaseMsg: { wfId: 77, wfTitle: '王五_第二张单标题_公司新闻', importance: '1', wfInstId: 20 },
      orgs: [],
      receives: [],
      fileInfos: []
    })
    routeQuery.wfInstId = '20'
    await flushPromises()

    expect(vm.form.infoTitle).toBe('第二张单标题')
    expect(vm.form.newsType).toBe('2')
    expect(vm.form.remark).toBe('')
    expect(vm.form.newsTypeName).toBe('')
    expect(vm.form.receives).toEqual([])
    expect(vm.form.fileInfos).toEqual([])
    expect(vm.selPlatforms).toEqual([])
  })
})
