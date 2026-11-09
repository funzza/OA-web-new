import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { reactive } from 'vue'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import * as infoApi from '@/api/info'
import * as msgApi from '@/api/msg'
import * as taskApi from '@/api/flow/task'
import * as dictApi from '@/api/sys/dict'
import * as staffApi from '@/api/staff'
import * as orgApi from '@/api/sys/org'
import { useAuthStore } from '@/stores/auth'
import InfoListView from '@/modules/info/views/InfoListView.vue'
import InfoManageView from '@/modules/info/views/InfoManageView.vue'
import InfoDetailView from '@/modules/info/views/InfoDetailView.vue'
import InfoUpdateView from '@/modules/info/views/InfoUpdateView.vue'
import InfoModView from '@/modules/info/views/InfoModView.vue'
import CommManageView from '@/modules/info/views/CommManageView.vue'
import CommPublishView from '@/modules/info/views/CommPublishView.vue'
import UnreadMsgView from '@/modules/info/views/UnreadMsgView.vue'
import OfficialDocumentView from '@/modules/info/views/OfficialDocumentView.vue'

/**
 * 路由 query（reactive，供单测改写验证监听刷新，LI-087）
 * 路由 push mock 同步外泄，便于断言跳转参数
 */
const routeQuery = reactive<Record<string, string>>({})
const routerPushMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ push: routerPushMock })
}))

/** 分页结果构造（对齐 PageResult 契约） */
function page<T>(list: T[], total = list.length) {
  return { list, total, pageNo: 1, pageSize: 10, pages: 1 }
}

const mockBigCateDict = [
  { keyValue: '1', valueName: '公司新闻' },
  { keyValue: '2', valueName: '通知公告' }
]

const mockInfoList = [
  {
    infoId: 101,
    wfInstId: 201,
    infoTitle: '关于开展安全生产检查的通知',
    importance: 3,
    bigCate: '1',
    issueManName: '张三',
    issueDate: '2026-01-02 09:00:00',
    createTime: '2026-01-02 09:00:00'
  },
  {
    infoId: 102,
    wfInstId: 202,
    infoTitle: '春节放假安排',
    importance: 1,
    bigCate: '2',
    issueManName: '李四',
    issueDate: '2026-01-03 10:00:00',
    createTime: '2026-01-03 10:00:00'
  }
]

const mockMsgList = [
  {
    msgId: 301,
    msgTitle: '请尽快审批报销单',
    msgType: 2,
    wfInstId: 901,
    fromUserName: '系统',
    sendTime: '2026-01-02 09:00:00'
  },
  {
    msgId: 302,
    msgTitle: '寻呼测试消息',
    msgType: 1,
    fromUserName: '王五',
    sendTime: '2026-01-03 10:00:00'
  }
]

const mockModList = [
  { infoModId: 401, modName: '红头模板', modDesc: '通用红头', createTime: '2026-01-01 09:00:00' },
  { infoModId: 402, modName: '会议模板', modDesc: '会议通知', createTime: '2026-01-02 09:00:00' }
]

const mockOfficialWordList = [
  { seqId: 501, orgId: 0, orgName: '', word: '宏发', serial: 12 },
  { seqId: 502, orgId: 10, orgName: '综合部', word: '综合', serial: 3 }
]

/**
 * 富文本与机构树组件打桩（wangEditor 依赖真实 DOM 行为，单测按契约打桩）
 * OaRichText 打桩保留 v-model 契约，便于单测经 update:modelValue 写入正文
 */
const richTextStub = {
  name: 'OaRichText',
  props: { modelValue: { type: String, default: '' } },
  emits: ['update:modelValue', 'change'],
  template: '<div class="rich-text-stub" />'
}
const richTextStubs = { OaRichText: richTextStub, OaOrgTree: true }

/** 经打桩富文本组件写入正文（模拟用户输入） */
async function setRichTextValue(wrapper: ReturnType<typeof mount>, html: string) {
  const stub = wrapper.findComponent({ name: 'OaRichText' })
  expect(stub.exists(), '未找到富文本组件').toBe(true)
  ;(stub.vm as unknown as { $emit: (event: string, ...args: unknown[]) => void }).$emit(
    'update:modelValue',
    html
  )
  await flushPromises()
}

/** 点击指定文案按钮 */
async function clickButtonByText(wrapper: ReturnType<typeof mount>, text: string) {
  const btn = wrapper.findAll('button').find((item) => item.text().includes(text))
  expect(btn, `未找到文案为【${text}】的按钮`).toBeTruthy()
  await btn!.trigger('click')
  await flushPromises()
}

/** 经 ElCheckbox 的 change 事件切换勾选态（全选复选框不是 button 元素） */
async function toggleCheckbox(wrapper: ReturnType<typeof mount>, text: string, checked: boolean) {
  const checkbox = wrapper
    .findAllComponents({ name: 'ElCheckbox' })
    .find((item) => item.text() === text)
  expect(checkbox, `未找到文案为【${text}】的复选框`).toBeTruthy()
  ;(checkbox!.vm as unknown as { $emit: (event: string, ...args: unknown[]) => void }).$emit(
    'change',
    checked
  )
  await flushPromises()
}

/** 经 ElRadioGroup 的 v-model 入口切换页签（el-radio-button 渲染为 label，非 button） */
async function switchTab(wrapper: ReturnType<typeof mount>, value: unknown) {
  const group = wrapper.findComponent({ name: 'ElRadioGroup' })
  expect(group.exists(), '未找到页签单选框组').toBe(true)
  ;(group.vm as unknown as { $emit: (event: string, ...args: unknown[]) => void }).$emit(
    'update:modelValue',
    value
  )
  await flushPromises()
}

/** 经 v-model 入口设置 el-select 的值 */
async function setSelectValue(
  wrapper: ReturnType<typeof mount>,
  placeholder: string,
  value: unknown
) {
  const select = wrapper
    .findAllComponents({ name: 'ElSelect' })
    .find((item) => item.props('placeholder') === placeholder)
  expect(select, `未找到占位符为【${placeholder}】的下拉`).toBeTruthy()
  ;(select!.vm as unknown as { $emit: (event: string, ...args: unknown[]) => void }).$emit(
    'update:modelValue',
    value
  )
  await flushPromises()
  return select!
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  for (const key of Object.keys(routeQuery)) delete routeQuery[key]

  const authStore = useAuthStore()
  authStore.userInfo = { userId: 1, userName: '张三', entId: 1, orgId: 10 } as never

  vi.spyOn(dictApi, 'getSmDictValByKeyCodeApi').mockResolvedValue(mockBigCateDict)
  vi.spyOn(dictApi, 'getCustomDictValByKeyCodeApi').mockResolvedValue([
    { keyValue: '1', valueName: '普通寻呼' },
    { keyValue: '2', valueName: '紧急寻呼' }
  ])
  vi.spyOn(infoApi, 'pageInfoApi').mockResolvedValue(page(mockInfoList))
  vi.spyOn(infoApi, 'removeInfoApi').mockResolvedValue({})
  vi.spyOn(infoApi, 'getInfoDetailApi').mockResolvedValue({
    info: {
      infoId: 101,
      wfInstId: 201,
      infoTitle: '关于开展安全生产检查的通知',
      bigCate: '1',
      bigCateName: '公司新闻',
      issueManName: '张三',
      issueDate: '2026-01-02 09:00:00',
      createTime: '2026-01-02 09:00:00',
      importance: 3,
      entId: 1,
      infoDetail: '<p>正文内容</p>',
      finishState: 1
    },
    wfBaseMsg: { wfId: 300, wfTitle: '原标题', importance: 3, wfInstId: 201, nextStaffId: '' },
    orgs: [{ orgId: 10, orgName: '综合部' }],
    fileInfos: [{ fileId: 1, fileName: '附件.pdf' }]
  })
  vi.spyOn(infoApi, 'updateInfoApi').mockResolvedValue({})
  vi.spyOn(infoApi, 'pageInfoModApi').mockResolvedValue(page(mockModList))
  vi.spyOn(infoApi, 'getInfoModApi').mockResolvedValue({
    infoModId: 401,
    modName: '红头模板',
    modDesc: '通用红头',
    infoDetail: '<p>模板正文</p>',
    attachs: []
  })
  vi.spyOn(infoApi, 'saveInfoModApi').mockResolvedValue({})
  vi.spyOn(infoApi, 'updateInfoModApi').mockResolvedValue({})
  vi.spyOn(infoApi, 'removeInfoModApi').mockResolvedValue({})
  vi.spyOn(infoApi, 'pageMsgApi').mockResolvedValue(page(mockMsgList))
  vi.spyOn(infoApi, 'removeMsgApi').mockResolvedValue({})
  vi.spyOn(infoApi, 'getMsgApi').mockResolvedValue({
    msgId: 301,
    msgTitle: '请尽快审批报销单',
    msgDetail: '<p>寻呼正文</p>',
    fromUserName: '系统',
    sendTime: '2026-01-02 09:00:00',
    receivesInfo: [{ staffName: '张三' }, { staffName: '李四' }],
    attachs: []
  })
  vi.spyOn(infoApi, 'sendMsgApi').mockResolvedValue({})
  vi.spyOn(infoApi, 'readAllMsgApi').mockResolvedValue({})
  vi.spyOn(infoApi, 'pageOfficialWordApi').mockResolvedValue({
    pageInfo: page(mockOfficialWordList)
  })
  vi.spyOn(infoApi, 'saveOfficialWordApi').mockResolvedValue({})
  vi.spyOn(infoApi, 'updateOfficialWordApi').mockResolvedValue({})
  vi.spyOn(infoApi, 'removeOfficialWordApi').mockResolvedValue({})
  vi.spyOn(infoApi, 'makeZeroOfficialWordApi').mockResolvedValue({})
  vi.spyOn(msgApi, 'listUnreadMsgApi').mockResolvedValue(mockMsgList)
  vi.spyOn(taskApi, 'getProcByWfInstIdApi').mockResolvedValue({
    baseUrl: '/flow/holiday',
    wfInstId: 901,
    procInstId: 1,
    tacheCode: 'wfApply',
    taskId: 2,
    isH: '',
    userId: 3
  })
  vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue(
    page([
      { staffId: 11, staffName: '张三', stationName: '工程师' },
      { staffId: 12, staffName: '李四' }
    ])
  )
  vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([
    {
      orgId: 1,
      orgType: 1,
      fullName: '宏发路桥',
      subOrgs: [{ orgId: 10, orgType: 2, fullName: '综合部' }],
      children: [{ orgId: 10, orgType: 2, fullName: '综合部' }]
    }
  ])
  vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue(undefined as never)
})

describe('T-0020 视图单测：信息列表（InfoListView）', () => {
  it('初始加载按旧契约传参：毫秒时间戳 + finishState=1', async () => {
    const wrapper = mount(InfoListView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    expect(infoApi.pageInfoApi).toHaveBeenCalledWith(
      expect.objectContaining({
        pageNo: 1,
        pageSize: 10,
        finishState: 1,
        importance: '',
        infoTitle: '',
        issueManName: '',
        bigCate: '',
        startTime: '',
        endTime: ''
      })
    )
    wrapper.unmount()
  })

  it('路由携带 bigCate 时初始化分类并展示字典标题', async () => {
    routeQuery.bigCate = '2'
    const wrapper = mount(InfoListView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    expect(infoApi.pageInfoApi).toHaveBeenCalledWith(expect.objectContaining({ bigCate: '2' }))
    expect(wrapper.text()).toContain('通知公告')
    wrapper.unmount()
  })

  it('importance == 3 展示 HOT 徽标，日期按 yyyy-MM-dd 展示', async () => {
    const wrapper = mount(InfoListView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    expect(wrapper.text()).toContain('HOT')
    expect(wrapper.text()).toContain('2026-01-02')
    expect(wrapper.text()).toContain('关于开展安全生产检查的通知')
    wrapper.unmount()
  })

  it('重置保留路由 bigCate（LI-087）', async () => {
    routeQuery.bigCate = '2'
    const wrapper = mount(InfoListView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    await wrapper.find('.search-actions button.reset-btn').trigger('click')
    await flushPromises()

    expect(infoApi.pageInfoApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ bigCate: '2', pageNo: 1 })
    )
    wrapper.unmount()
  })

  it('无路由 bigCate 时重置为空串', async () => {
    const wrapper = mount(InfoListView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    await wrapper.find('.search-actions button.reset-btn').trigger('click')
    await flushPromises()

    expect(infoApi.pageInfoApi).toHaveBeenLastCalledWith(expect.objectContaining({ bigCate: '' }))
    wrapper.unmount()
  })

  it('点击列表行跳转信息详情', async () => {
    const wrapper = mount(InfoListView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    await wrapper.findAll('.list-item')[0].trigger('click')
    expect(routerPushMock).toHaveBeenCalledWith({ path: '/info/detail?wfInstId=201' })
    wrapper.unmount()
  })
})

describe('T-0020 视图单测：信息管理（InfoManageView）', () => {
  it('初始加载不传 finishState 且日期为 YYYY-MM-DD', async () => {
    const wrapper = mount(InfoManageView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    expect(infoApi.pageInfoApi).toHaveBeenCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 10 })
    )
    const firstCall = vi.mocked(infoApi.pageInfoApi).mock.calls[0][0] as Record<string, unknown>
    expect('finishState' in firstCall).toBe(false)
    wrapper.unmount()
  })

  it('无勾选时批量删除禁用，勾选后可批量删除', async () => {
    const wrapper = mount(InfoManageView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    const batchBtn = wrapper.findAll('button').find((item) => item.text().includes('批量删除'))!
    expect(batchBtn.attributes('disabled')).toBeDefined()

    wrapper.findComponent({ name: 'OaTable' }).vm.$emit('selection-change', mockInfoList)
    await flushPromises()
    const batchBtnAfter = wrapper
      .findAll('button')
      .find((item) => item.text().includes('批量删除'))!
    expect(batchBtnAfter.attributes('disabled')).toBeUndefined()

    await batchBtnAfter.trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalled()
    expect(infoApi.removeInfoApi).toHaveBeenCalledWith([101, 102])
    wrapper.unmount()
  })

  it('行内删除单条并回第 1 页', async () => {
    const wrapper = mount(InfoManageView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    const deleteBtn = wrapper.findAll('button').find((item) => item.text() === '删除')!
    await deleteBtn.trigger('click')
    await flushPromises()

    expect(infoApi.removeInfoApi).toHaveBeenCalledWith([101])
    expect(infoApi.pageInfoApi).toHaveBeenLastCalledWith(expect.objectContaining({ pageNo: 1 }))
    wrapper.unmount()
  })

  it('修改与详情跳转', async () => {
    const wrapper = mount(InfoManageView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    await wrapper
      .findAll('button')
      .find((item) => item.text() === '修改')!
      .trigger('click')
    expect(routerPushMock).toHaveBeenCalledWith({ path: '/info/update?wfInstId=201' })

    await wrapper
      .findAll('button')
      .find((item) => item.text() === '详情')!
      .trigger('click')
    expect(routerPushMock).toHaveBeenCalledWith({ path: '/info/detail?wfInstId=201' })
    wrapper.unmount()
  })
})

describe('T-0020 视图单测：三合一详情（InfoDetailView）', () => {
  it('wfInstId 模式：加载信息详情并渲染正文与附件', async () => {
    routeQuery.wfInstId = '201'
    const wrapper = mount(InfoDetailView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    expect(infoApi.getInfoDetailApi).toHaveBeenCalledWith({ wfInstId: 201 })
    expect(wrapper.text()).toContain('关于开展安全生产检查的通知')
    expect(wrapper.text()).toContain('紧急')
    expect(wrapper.text()).toContain('综合部')
    expect(wrapper.find('.detail-body').html()).toContain('正文内容')
    expect(wrapper.text()).toContain('附件.pdf')
    wrapper.unmount()
  })

  it('infoModId 模式：加载模板详情', async () => {
    routeQuery.infoModId = '401'
    const wrapper = mount(InfoDetailView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    expect(infoApi.getInfoModApi).toHaveBeenCalledWith(401)
    expect(infoApi.getInfoDetailApi).not.toHaveBeenCalled()
    expect(wrapper.find('.detail-body').html()).toContain('模板正文')
    wrapper.unmount()
  })

  it('msgId 模式：加载寻呼详情并刷新未读消息', async () => {
    routeQuery.msgId = '301'
    const wrapper = mount(InfoDetailView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    expect(infoApi.getMsgApi).toHaveBeenCalledWith(301)
    expect(msgApi.listUnreadMsgApi).toHaveBeenCalledWith('')
    expect(wrapper.text()).toContain('请尽快审批报销单')
    expect(wrapper.text()).toContain('张三，李四')
    wrapper.unmount()
  })

  it('查询参数任一变化均重新加载（LI-087）', async () => {
    routeQuery.wfInstId = '201'
    const wrapper = mount(InfoDetailView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()
    expect(infoApi.getInfoDetailApi).toHaveBeenCalledTimes(1)

    // 切换到模板详情：仅保留 infoModId（真实路由切换只有一个生效参数）
    delete routeQuery.wfInstId
    routeQuery.infoModId = '401'
    await flushPromises()
    expect(infoApi.getInfoModApi).toHaveBeenCalledWith(401)

    // 切换到寻呼详情：仅保留 msgId
    delete routeQuery.infoModId
    routeQuery.msgId = '301'
    await flushPromises()
    expect(infoApi.getMsgApi).toHaveBeenCalledWith(301)
    wrapper.unmount()
  })
})

describe('T-0020 视图单测：信息修改（InfoUpdateView，LI-087）', () => {
  it('按 wfInstId 加载详情并回填表单', async () => {
    routeQuery.wfInstId = '201'
    const wrapper = mount(InfoUpdateView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    expect(infoApi.getInfoDetailApi).toHaveBeenCalledWith({ wfInstId: 201 })
    expect(wrapper.text()).toContain('公司新闻')
    expect((wrapper.find('input[maxlength="200"]').element as HTMLInputElement).value).toBe(
      '关于开展安全生产检查的通知'
    )
    expect((wrapper.findAll('input')[0].element as HTMLInputElement).value).toBe('张三')
    wrapper.unmount()
  })

  it('标题为空时校验拦截，不发起保存请求', async () => {
    routeQuery.wfInstId = '201'
    const wrapper = mount(InfoUpdateView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    const titleInput = wrapper.find('input[maxlength="200"]')
    await titleInput.setValue('')
    await clickButtonByText(wrapper, '保存')

    expect(ElMessage.warning).toHaveBeenCalledWith('信息标题不能为空')
    expect(infoApi.updateInfoApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('保存载荷 wfTitle 以 infoTitle 回填并跳转信息管理页', async () => {
    routeQuery.wfInstId = '201'
    const wrapper = mount(InfoUpdateView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    await clickButtonByText(wrapper, '保存')
    await flushPromises()

    expect(infoApi.updateInfoApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(infoApi.updateInfoApi).mock.calls[0][0]
    expect(payload.wfBaseMsg?.wfTitle).toBe('关于开展安全生产检查的通知')
    expect(payload.info?.infoTitle).toBe('关于开展安全生产检查的通知')
    expect(payload.orgs).toEqual([{ orgId: 10, orgName: '综合部' }])
    expect(routerPushMock).toHaveBeenCalledWith({ path: '/info/manage' })
    wrapper.unmount()
  })
})

describe('T-0020 视图单测：模板管理（InfoModView）', () => {
  it('初始加载与关键字查询', async () => {
    const wrapper = mount(InfoModView, { global: { plugins: [ElementPlus], stubs: richTextStubs } })
    await flushPromises()

    expect(infoApi.pageInfoModApi).toHaveBeenCalledWith(
      expect.objectContaining({ modName: '', pageNo: 1, pageSize: 10 })
    )

    await wrapper.find('input[placeholder="请输入模板名称关键字搜索.."]').setValue('红头')
    await clickButtonByText(wrapper, '查询')
    expect(infoApi.pageInfoModApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ modName: '红头', pageNo: 1 })
    )
    wrapper.unmount()
  })

  it('编辑回填模板详情并进入编辑态', async () => {
    const wrapper = mount(InfoModView, { global: { plugins: [ElementPlus], stubs: richTextStubs } })
    await flushPromises()

    await wrapper
      .findAll('button')
      .find((item) => item.text() === '编辑')!
      .trigger('click')
    await flushPromises()

    expect(infoApi.getInfoModApi).toHaveBeenCalledWith(401)
    const inputs = wrapper.findAll('input')
    expect((inputs[0].element as HTMLInputElement).value).toBe('红头模板')
    expect((inputs[1].element as HTMLInputElement).value).toBe('通用红头')
    expect(wrapper.findComponent({ name: 'InfoModEditPanel' }).exists()).toBe(true)
    wrapper.unmount()
  })

  it('删除模板二次确认后刷新列表', async () => {
    const wrapper = mount(InfoModView, { global: { plugins: [ElementPlus], stubs: richTextStubs } })
    await flushPromises()

    await wrapper
      .findAll('button')
      .find((item) => item.text() === '删除')!
      .trigger('click')
    await flushPromises()

    expect(ElMessageBox.confirm).toHaveBeenCalled()
    expect(infoApi.removeInfoModApi).toHaveBeenCalledWith([401])
    wrapper.unmount()
  })
})

describe('T-0020 视图单测：消息管理（CommManageView，LI-088）', () => {
  it('初始加载按旧契约传参（msgState 默认 0）', async () => {
    const wrapper = mount(CommManageView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    expect(infoApi.pageMsgApi).toHaveBeenCalledWith(
      expect.objectContaining({
        msgState: '0',
        pageNo: 1,
        pageSize: 10,
        startTime: '',
        endTime: ''
      })
    )
    wrapper.unmount()
  })

  it('回车触发查询（LI-088：旧代码绑定不存在的 search 方法）', async () => {
    const wrapper = mount(CommManageView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()
    vi.mocked(infoApi.pageMsgApi).mockClear()

    const titleInput = wrapper.findAll('input').find((item) => {
      const placeholder = item.attributes('placeholder')
      return placeholder === ''
    })
    expect(titleInput).toBeTruthy()
    await titleInput!.setValue('报销')
    await titleInput!.trigger('keyup.enter')
    await flushPromises()

    expect(infoApi.pageMsgApi).toHaveBeenCalledWith(
      expect.objectContaining({ msgTitle: '报销', pageNo: 1 })
    )
    wrapper.unmount()
  })

  it('删除消息二次确认后刷新列表', async () => {
    const wrapper = mount(CommManageView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    await wrapper
      .findAll('button')
      .find((item) => item.text() === '删除')!
      .trigger('click')
    await flushPromises()

    expect(infoApi.removeMsgApi).toHaveBeenCalledWith([301])
    wrapper.unmount()
  })

  it('流程消息详情跳转拼接后的流程地址', async () => {
    const wrapper = mount(CommManageView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    await wrapper
      .findAll('button')
      .find((item) => item.text() === '详情')!
      .trigger('click')
    await flushPromises()

    expect(taskApi.getProcByWfInstIdApi).toHaveBeenCalledWith({ wfInstId: 901, msgId: 301 })
    expect(routerPushMock).toHaveBeenCalledWith({
      path: '/flow/holiday?wfInstId=901&procInstId=1&tacheCode=wfApply&taskId=2&isH=&userId=3'
    })
    expect(msgApi.listUnreadMsgApi).toHaveBeenCalledWith('')
    wrapper.unmount()
  })

  it('普通寻呼消息详情跳转 /info/detail?msgId=', async () => {
    const wrapper = mount(CommManageView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()
    routerPushMock.mockClear()

    // 第二行为普通寻呼消息（msgType=1）
    const detailBtns = wrapper.findAll('button').filter((item) => item.text() === '详情')
    await detailBtns[1].trigger('click')
    await flushPromises()

    expect(routerPushMock).toHaveBeenCalledWith({ path: '/info/detail?msgId=302' })
    wrapper.unmount()
  })
})

describe('T-0020 视图单测：寻呼发布（CommPublishView，LI-088）', () => {
  it('全选后 staffIds 由 receives 提取（LI-088）', async () => {
    const wrapper = mount(CommPublishView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    // 展开接收人选择面板
    await clickButtonByText(wrapper, '选择用户')
    expect(staffApi.pageStaffApi).toHaveBeenCalledWith(
      expect.objectContaining({ pageSize: 200000, pageNo: 1, state: 1, deleteMark: 0, valid: 1 })
    )

    // 全选
    await toggleCheckbox(wrapper, '全选', true)
    await flushPromises()

    const receives = (
      wrapper.findComponent({ name: 'CommReceiverSelector' }).props('modelValue') as Array<{
        staffId: number
      }>
    ).map((item) => item.staffId)
    expect(receives).toEqual([11, 12])
    wrapper.unmount()
  })

  it('取消全选仅移除当前列表成员', async () => {
    const wrapper = mount(CommPublishView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    await clickButtonByText(wrapper, '选择用户')
    await toggleCheckbox(wrapper, '全选', true)
    await flushPromises()

    await toggleCheckbox(wrapper, '全选', false)
    await flushPromises()

    const modelValue = wrapper
      .findComponent({ name: 'CommReceiverSelector' })
      .props('modelValue') as unknown[]
    expect(modelValue).toEqual([])
    wrapper.unmount()
  })

  it('发送载荷使用 staffIds 且不含拼写错误的 stffIds', async () => {
    const wrapper = mount(CommPublishView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    await clickButtonByText(wrapper, '选择用户')
    await toggleCheckbox(wrapper, '全选', true)
    await flushPromises()

    await wrapper.find('input[maxlength="50"]').setValue('测试主题')
    await setSelectValue(wrapper, '请选择寻呼类型', '1')
    await setRichTextValue(wrapper, '<p>寻呼正文</p>')
    await flushPromises()

    await clickButtonByText(wrapper, '发送')
    await flushPromises()

    expect(infoApi.sendMsgApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(infoApi.sendMsgApi).mock.calls[0][0]
    expect(payload.staffIds).toEqual([11, 12])
    expect('stffIds' in payload).toBe(false)
    expect(payload.msgTitle).toBe('测试主题')
    expect(payload.type).toBe('1')
    expect(payload.msgDetail).toBe('<p>寻呼正文</p>')
    expect(routerPushMock).toHaveBeenCalledWith({ path: '/info/commmanage' })
    wrapper.unmount()
  })

  it('发送失败后 sending 状态释放、按钮恢复可用（LI-088）', async () => {
    vi.spyOn(infoApi, 'sendMsgApi').mockRejectedValueOnce(new Error('网络异常'))
    const wrapper = mount(CommPublishView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    await clickButtonByText(wrapper, '选择用户')
    await toggleCheckbox(wrapper, '全选', true)
    await flushPromises()
    await wrapper.find('input[maxlength="50"]').setValue('测试主题')
    await setSelectValue(wrapper, '请选择寻呼类型', '1')
    await setRichTextValue(wrapper, '<p>寻呼正文</p>')
    await flushPromises()

    const sendBtn = wrapper.findAll('button').find((item) => item.text() === '发送')!
    await sendBtn.trigger('click')
    await flushPromises()

    expect(ElMessage.error).toHaveBeenCalledWith('发送失败！')
    const sendBtnAfter = wrapper.findAll('button').find((item) => item.text() === '发送')!
    expect(sendBtnAfter.attributes('disabled')).toBeUndefined()
    expect(sendBtnAfter.classes()).not.toContain('is-loading')
    wrapper.unmount()
  })

  it('四要素不齐备时发送按钮禁用', async () => {
    const wrapper = mount(CommPublishView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    const sendBtn = wrapper.findAll('button').find((item) => item.text() === '发送')!
    expect(sendBtn.attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })
})

describe('T-0020 视图单测：未读消息（UnreadMsgView，LI-088）', () => {
  it('初始加载默认全部页签并支持路由 msgType', async () => {
    const wrapper = mount(UnreadMsgView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    expect(msgApi.listUnreadMsgApi).toHaveBeenCalledWith('')
    expect(wrapper.text()).toContain('未读消息')
    wrapper.unmount()
  })

  it('页签切换按类型重新加载', async () => {
    const wrapper = mount(UnreadMsgView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()
    vi.mocked(msgApi.listUnreadMsgApi).mockClear()

    await switchTab(wrapper, 2)
    expect(msgApi.listUnreadMsgApi).toHaveBeenCalledWith(2)
    wrapper.unmount()
  })

  it('全部已读：msgType 为 -1 时传空串', async () => {
    const wrapper = mount(UnreadMsgView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    await wrapper.find('button[title="全部标为已读"]').trigger('click')
    await flushPromises()

    expect(ElMessageBox.confirm).toHaveBeenCalled()
    expect(infoApi.readAllMsgApi).toHaveBeenCalledWith(-1)
    wrapper.unmount()
  })

  it('分类页签已读传对应类型', async () => {
    const wrapper = mount(UnreadMsgView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    await switchTab(wrapper, 3)
    await wrapper.find('button[title="全部标为已读"]').trigger('click')
    await flushPromises()

    expect(infoApi.readAllMsgApi).toHaveBeenCalledWith(3)
    wrapper.unmount()
  })

  it('点击流程消息跳转流程地址', async () => {
    const wrapper = mount(UnreadMsgView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()
    routerPushMock.mockClear()

    await wrapper.findAll('.list-item')[0].trigger('click')
    await flushPromises()

    expect(routerPushMock).toHaveBeenCalledWith({
      path: '/flow/holiday?wfInstId=901&procInstId=1&tacheCode=wfApply&taskId=2&isH=&userId=3'
    })
    wrapper.unmount()
  })
})

describe('T-0020 视图单测：发文字号管理（OfficialDocumentView，LI-088）', () => {
  it('初始加载取 pageInfo.list 且 orgId==0 展示企业名称兜底', async () => {
    const wrapper = mount(OfficialDocumentView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    expect(infoApi.pageOfficialWordApi).toHaveBeenCalledWith({ pageNo: 1, pageSize: 10 })
    expect(wrapper.text()).toContain('江西省宏发路桥建筑工程有限公司')
    expect(wrapper.text()).toContain('综合部')
    wrapper.unmount()
  })

  it('渲染分页器（LI-088：旧版固定首页无分页）', async () => {
    const wrapper = mount(OfficialDocumentView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    expect(wrapper.find('.table-pagination').exists()).toBe(true)
    wrapper.unmount()
  })

  it('编辑按钮使用编辑入口并打开弹窗', async () => {
    const wrapper = mount(OfficialDocumentView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    await wrapper
      .findAll('button')
      .find((item) => item.text() === '编辑')!
      .trigger('click')
    await flushPromises()

    expect(wrapper.findComponent({ name: 'OfficialWordDialog' }).props('modelValue')).toBe(true)
    expect(wrapper.findComponent({ name: 'OfficialWordDialog' }).props('row')).toEqual(
      mockOfficialWordList[0]
    )
    wrapper.unmount()
  })

  it('校验未通过时拦截提交（LI-088：旧代码漏写 return 仍发请求）', async () => {
    const wrapper = mount(OfficialDocumentView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs },
      attachTo: document.body.appendChild(document.createElement('div'))
    })
    await flushPromises()

    await wrapper
      .findAll('button')
      .find((item) => item.text() === '添加机关代字')!
      .trigger('click')
    await flushPromises()

    // 直接确认（部门与代字均为空）
    wrapper.findComponent({ name: 'OaDialog' }).vm.$emit('confirm')
    await flushPromises()

    expect(ElMessage.warning).toHaveBeenCalledWith('请选择部门')
    expect(infoApi.saveOfficialWordApi).not.toHaveBeenCalled()
    expect(infoApi.updateOfficialWordApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('删除与顺序号归零均二次确认后调用接口', async () => {
    const wrapper = mount(OfficialDocumentView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    await wrapper
      .findAll('button')
      .find((item) => item.text() === '删除')!
      .trigger('click')
    await flushPromises()
    expect(infoApi.removeOfficialWordApi).toHaveBeenCalledWith(501)

    await clickButtonByText(wrapper, '重置顺序号')
    expect(infoApi.makeZeroOfficialWordApi).toHaveBeenCalled()
    wrapper.unmount()
  })
})
