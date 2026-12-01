import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { reactive } from 'vue'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import * as infoApi from '@/api/info'
import type { MsgReceiveItem } from '@/api/info'
import * as msgApi from '@/api/msg'
import * as taskApi from '@/api/flow/task'
import * as dictApi from '@/api/sys/dict'
import * as staffApi from '@/api/staff'
import * as orgApi from '@/api/sys/org'
import { useAuthStore } from '@/stores/auth'
import { httpClient } from '@/core/http/instance'
import { clearProtectedMediaCache } from '@/core/platform/protectedMedia'
import {
  createOaEmptyResultMock,
  installObjectUrlMock,
  mockElMessage,
  mockElMessageBoxConfirm,
  resetPlatformAdaptersForTest,
  setupPlatformTestSpies,
  type PlatformTestSpies
} from '../../../helpers'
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
const routerBackMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ push: routerPushMock, back: routerBackMock })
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
  stub.vm.$emit('update:modelValue', html)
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
  checkbox!.vm.$emit('change', checked)
  await flushPromises()
}

/** 经 ElRadioGroup 的 v-model 入口切换页签（el-radio-button 渲染为 label，非 button） */
async function switchTab(wrapper: ReturnType<typeof mount>, value: number) {
  const group = wrapper.findComponent({ name: 'ElRadioGroup' })
  expect(group.exists(), '未找到页签单选框组').toBe(true)
  group.vm.$emit('update:modelValue', value)
  await flushPromises()
}

/** 经 v-model 入口设置 el-select 的值 */
async function setSelectValue(
  wrapper: ReturnType<typeof mount>,
  placeholder: string,
  value: string | number
) {
  const select = wrapper
    .findAllComponents({ name: 'ElSelect' })
    .find((item) => item.props('placeholder') === placeholder)
  expect(select, `未找到占位符为【${placeholder}】的下拉`).toBeTruthy()
  select!.vm.$emit('update:modelValue', value)
  await flushPromises()
  return select!
}

/** 经 v-model 入口设置 el-date-picker 的值（对齐 setSelectValue 范式） */
async function setDateValue(wrapper: ReturnType<typeof mount>, placeholder: string, value: string) {
  const picker = wrapper
    .findAllComponents({ name: 'ElDatePicker' })
    .find((item) => item.props('placeholder') === placeholder)
  expect(picker, `未找到占位符为【${placeholder}】的日期选择器`).toBeTruthy()
  await picker!.vm.$emit('update:modelValue', value)
  await flushPromises()
}

/** 按占位符取 el-date-picker 组件（断言互校验清空后的当前值） */
function findDatePicker(wrapper: ReturnType<typeof mount>, placeholder: string) {
  const picker = wrapper
    .findAllComponents({ name: 'ElDatePicker' })
    .find((item) => item.props('placeholder') === placeholder)
  expect(picker, `未找到占位符为【${placeholder}】的日期选择器`).toBeTruthy()
  return picker!
}

/**
 * 取 document.body 中当前打开的弹窗根元素
 * OaDialog 默认 appendToBody: true，el-dialog 经 teleport 挂到 document.body，
 * wrapper 作用域内查不到弹窗 DOM（铁律②），断言一律面向 document.body
 */
function findBodyDialog(): HTMLElement {
  const dialogs = Array.from(document.body.querySelectorAll('.el-dialog'))
  expect(dialogs.length, 'document.body 中应存在唯一已挂载弹窗').toBe(1)
  return dialogs[0] as HTMLElement
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  for (const key of Object.keys(routeQuery)) delete routeQuery[key]

  const authStore = useAuthStore()
  authStore.userInfo = {
    userId: 1,
    userName: '张三',
    loginCode: 'zhangsan',
    staffId: 1,
    staffName: '张三',
    entId: 1,
    entName: '宏发路桥',
    orgId: 10,
    orgName: '综合部',
    userType: 1,
    isAdmin: 1
  }

  vi.spyOn(dictApi, 'getSmDictValByKeyCodeApi').mockResolvedValue(mockBigCateDict)
  vi.spyOn(dictApi, 'getCustomDictValByKeyCodeApi').mockResolvedValue([
    { keyValue: '1', valueName: '普通寻呼' },
    { keyValue: '2', valueName: '紧急寻呼' }
  ])
  vi.spyOn(infoApi, 'pageInfoApi').mockResolvedValue(page(mockInfoList))
  vi.spyOn(infoApi, 'removeInfoApi').mockResolvedValue(createOaEmptyResultMock())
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
  vi.spyOn(infoApi, 'updateInfoApi').mockResolvedValue(createOaEmptyResultMock())
  vi.spyOn(infoApi, 'pageInfoModApi').mockResolvedValue(page(mockModList))
  vi.spyOn(infoApi, 'getInfoModApi').mockResolvedValue({
    infoModId: 401,
    modName: '红头模板',
    modDesc: '通用红头',
    infoDetail: '<p>模板正文</p>',
    attachs: []
  })
  vi.spyOn(infoApi, 'saveInfoModApi').mockResolvedValue(401)
  vi.spyOn(infoApi, 'updateInfoModApi').mockResolvedValue(createOaEmptyResultMock())
  vi.spyOn(infoApi, 'removeInfoModApi').mockResolvedValue(createOaEmptyResultMock())
  vi.spyOn(infoApi, 'pageMsgApi').mockResolvedValue(page(mockMsgList))
  vi.spyOn(infoApi, 'removeMsgApi').mockResolvedValue(createOaEmptyResultMock())
  vi.spyOn(infoApi, 'getMsgApi').mockResolvedValue({
    msgId: 301,
    msgTitle: '请尽快审批报销单',
    msgDetail: '<p>寻呼正文</p>',
    fromUserName: '系统',
    sendTime: '2026-01-02 09:00:00',
    receivesInfo: [{ staffName: '张三' }, { staffName: '李四' }],
    attachs: []
  })
  vi.spyOn(infoApi, 'sendMsgApi').mockResolvedValue(createOaEmptyResultMock())
  vi.spyOn(infoApi, 'readAllMsgApi').mockResolvedValue(createOaEmptyResultMock())
  vi.spyOn(infoApi, 'pageOfficialWordApi').mockResolvedValue({
    pageInfo: page(mockOfficialWordList)
  })
  vi.spyOn(infoApi, 'saveOfficialWordApi').mockResolvedValue(createOaEmptyResultMock())
  vi.spyOn(infoApi, 'updateOfficialWordApi').mockResolvedValue(createOaEmptyResultMock())
  vi.spyOn(infoApi, 'removeOfficialWordApi').mockResolvedValue(createOaEmptyResultMock())
  vi.spyOn(infoApi, 'makeZeroOfficialWordApi').mockResolvedValue(createOaEmptyResultMock())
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
  mockElMessage()
  mockElMessageBoxConfirm('confirm')
})

let platformSpies: PlatformTestSpies

beforeEach(() => {
  platformSpies = setupPlatformTestSpies()
})

afterEach(() => {
  resetPlatformAdaptersForTest()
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

  it('点击列表行以 { path, query } 跳转信息详情（W3-01 P0-1）', async () => {
    const wrapper = mount(InfoListView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    await wrapper.findAll('.list-item')[0].trigger('click')
    expect(routerPushMock).toHaveBeenCalledWith({
      path: '/info/detail',
      query: { wfInstId: '201' }
    })
    wrapper.unmount()
  })

  it('同实例切换路由 bigCate 时全量重置查询条件并重新请求（P1-4b）', async () => {
    routeQuery.bigCate = '1'
    const wrapper = mount(InfoListView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()
    expect(infoApi.pageInfoApi).toHaveBeenLastCalledWith(expect.objectContaining({ bigCate: '1' }))

    // 模拟用户输入与翻页：路由切换后必须全量重置回第 1 页并清空查询词
    await wrapper.find('input[placeholder="请输入.."]').setValue('残留标题')
    wrapper.findComponent({ name: 'ElPagination' }).vm.$emit('current-change', 3)
    await flushPromises()
    vi.mocked(infoApi.pageInfoApi).mockClear()

    // 同路由 query 切换（AppShell.vue:14 的 router-view 无 :key，实例复用）
    routeQuery.bigCate = '2'
    await flushPromises()

    // 重新请求，且查询条件重置为仅带新 bigCate 的初始值
    expect(infoApi.pageInfoApi).toHaveBeenCalledTimes(1)
    expect(infoApi.pageInfoApi).toHaveBeenCalledWith({
      importance: '',
      startTime: '',
      endTime: '',
      infoTitle: '',
      issueManName: '',
      bigCate: '2',
      pageNo: 1,
      pageSize: 10,
      finishState: 1
    })
    expect(wrapper.findComponent({ name: 'ElPagination' }).props('currentPage')).toBe(1)
    expect(wrapper.text()).toContain('通知公告')
    wrapper.unmount()
  })

  it('保留 ul 列表结构并升级标准 el-pagination，切换每页条数时 pageNo 归 1（W3-05 P1-5）', async () => {
    vi.spyOn(infoApi, 'pageInfoApi').mockResolvedValue(page(mockInfoList, 35))
    const wrapper = mount(InfoListView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    // 保持 <ul> 门户新闻列表结构（非 OaTable）
    expect(wrapper.find('ul.text-list').exists()).toBe(true)
    expect(wrapper.find('.page-jumper').exists()).toBe(false)
    const pagination = wrapper.findComponent({ name: 'ElPagination' })
    expect(pagination.exists()).toBe(true)
    expect(pagination.props('layout')).toBe('total, sizes, prev, pager, next, jumper')
    expect(pagination.props('pageSize')).toBe(10)

    // 先翻至第 3 页
    pagination.vm.$emit('current-change', 3)
    await flushPromises()
    expect(infoApi.pageInfoApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 3, pageSize: 10 })
    )

    // 切换 pageSize 后必须将 pageNo 归 1 并重新查询
    pagination.vm.$emit('size-change', 20)
    await flushPromises()
    expect(infoApi.pageInfoApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 20 })
    )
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
    const firstCall = vi.mocked(infoApi.pageInfoApi).mock.calls[0][0]
    expect(Object.keys(firstCall ?? {})).not.toContain('finishState')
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

  it('修改与详情以 { path, query } 跳转（W3-01 P0-1）', async () => {
    const wrapper = mount(InfoManageView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    await wrapper
      .findAll('button')
      .find((item) => item.text() === '修改')!
      .trigger('click')
    expect(routerPushMock).toHaveBeenCalledWith({
      path: '/info/update',
      query: { wfInstId: '201' }
    })

    await wrapper
      .findAll('button')
      .find((item) => item.text() === '详情')!
      .trigger('click')
    expect(routerPushMock).toHaveBeenCalledWith({
      path: '/info/detail',
      query: { wfInstId: '201' }
    })
    wrapper.unmount()
  })
  it('起止时间倒置时清空当前字段并警告（P1-4a：旧 manage/Index.vue:179-194 互校验补齐）', async () => {
    const wrapper = mount(InfoManageView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    // 先设开始时间，再设早于它的结束时间：结束时间被清空 + 警告
    await setDateValue(wrapper, '请选择开始时间', '2026-01-10')
    await setDateValue(wrapper, '请选择结束时间', '2026-01-01')
    expect(ElMessage.warning).toHaveBeenCalledWith('结束时间不能早于开始时间')
    expect(findDatePicker(wrapper, '请选择结束时间').props('modelValue')).toBe('')

    // 反向：先设结束时间，再设晚于它的开始时间：开始时间被清空 + 警告
    await setDateValue(wrapper, '请选择结束时间', '2026-01-20')
    await setDateValue(wrapper, '请选择开始时间', '2026-02-01')
    expect(ElMessage.warning).toHaveBeenCalledWith('开始时间不能晚于结束时间')
    expect(findDatePicker(wrapper, '请选择开始时间').props('modelValue')).toBe('')

    // 同向区间不触发清空与警告
    vi.mocked(ElMessage.warning).mockClear()
    await setDateValue(wrapper, '请选择结束时间', '2026-03-01')
    await setDateValue(wrapper, '请选择开始时间', '2026-02-01')
    expect(ElMessage.warning).not.toHaveBeenCalled()
    expect(findDatePicker(wrapper, '请选择开始时间').props('modelValue')).toBe('2026-02-01')
    wrapper.unmount()
  })

  it('单条删除主键为空串时早退；批量哨兵 id===0 行为不变；删除成功后清空勾选（P0-3）', async () => {
    // 后端 Jackson2Object 全局 null -> ""：行主键可能为空串
    vi.spyOn(infoApi, 'pageInfoApi').mockResolvedValue(
      page([
        {
          infoId: '',
          wfInstId: 203,
          infoTitle: '空主键行',
          createTime: '2026-01-04 09:00:00'
        }
      ])
    )
    const wrapper = mount(InfoManageView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    // 空串单条主键：严禁弹确认框、严禁发起删除请求（铁律④：Number("") === 0 误走批量）
    await wrapper
      .findAll('button')
      .find((item) => item.text() === '删除')!
      .trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).not.toHaveBeenCalled()
    expect(infoApi.removeInfoApi).not.toHaveBeenCalled()

    // 批量哨兵严格 id === 0：勾选后批量删除行为不变
    wrapper.findComponent({ name: 'OaTable' }).vm.$emit('selection-change', mockInfoList)
    await flushPromises()
    const batchBtn = wrapper.findAll('button').find((item) => item.text().includes('批量删除'))!
    expect(batchBtn.attributes('disabled')).toBeUndefined()
    await batchBtn.trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalled()
    expect(infoApi.removeInfoApi).toHaveBeenCalledWith([101, 102])

    // 删除成功后表格勾选被清空：批量删除按钮恢复禁用
    const batchBtnAfter = wrapper
      .findAll('button')
      .find((item) => item.text().includes('批量删除'))!
    expect(batchBtnAfter.attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('启用 OaTable 标准分页（size 变更归第 1 页）且按钮样式澄空化（W3-05 P1-4/P1-5）', async () => {
    vi.spyOn(infoApi, 'pageInfoApi').mockResolvedValue(page(mockInfoList, 35))
    const wrapper = mount(InfoManageView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    expect(wrapper.find('.table-pagination').exists()).toBe(true)
    expect(wrapper.find('.page-jumper-bar').exists()).toBe(false)

    // 批量删除按钮采用 danger + plain，行内「详情」改 primary 链接按钮
    const batchBtn = wrapper.findAll('button').find((item) => item.text().includes('批量删除'))!
    expect(batchBtn.classes()).toContain('el-button--danger')
    expect(batchBtn.classes()).toContain('is-plain')
    const detailBtn = wrapper.findAll('button').find((item) => item.text() === '详情')!
    expect(detailBtn.classes()).toContain('el-button--primary')

    // 先翻至第 2 页，再切换每页条数须将 pageNo 归 1
    const oaTable = wrapper.findComponent({ name: 'OaTable' })
    oaTable.vm.$emit('pagination-change', { pageNo: 2, pageSize: 10 })
    await flushPromises()
    expect(infoApi.pageInfoApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 2, pageSize: 10 })
    )

    oaTable.vm.$emit('pagination-change', { pageNo: 2, pageSize: 20 })
    await flushPromises()
    expect(infoApi.pageInfoApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 20 })
    )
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

  it('信息正文接入 sanitizeHtml：script 与 onerror 均被剥离（T-0062）', async () => {
    routeQuery.wfInstId = '201'
    vi.spyOn(infoApi, 'getInfoDetailApi').mockResolvedValue({
      info: {
        infoId: 101,
        wfInstId: 201,
        infoTitle: '关于开展安全生产检查的通知',
        bigCateName: '公司新闻',
        issueManName: '张三',
        createTime: '2026-01-02 09:00:00',
        infoDetail: '<p>正文内容</p><script>alert(1)</script><img src=x onerror=alert(1)>'
      }
    })
    const wrapper = mount(InfoDetailView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    // LI-034 不回归：净化后正文仍按纯 HTML + Quill 兼容样式渲染
    const bodyHtml = wrapper.find('.detail-body').html()
    expect(bodyHtml).toContain('正文内容')
    expect(bodyHtml).toContain('oa-rich-text-readonly')
    // XSS 面清零
    expect(bodyHtml).not.toContain('<script')
    expect(bodyHtml).not.toContain('onerror')
    expect(bodyHtml).not.toContain('alert(1)')
    wrapper.unmount()
  })

  it('信息正文含历史 /dlid/{id}/1 与 /dlfile/ 图片时：首次渲染零 token= 且 /dlid/ 无网络 src，水合后转为 blob: URL（T-0083 / SEC-001）', async () => {
    clearProtectedMediaCache()
    routeQuery.wfInstId = '201'
    const urlEnv = installObjectUrlMock('blob:http://localhost/info-detail-img-')
    let resolveBlob!: (val: { data: Blob; headers: Record<string, string> }) => void
    const pendingBlob = new Promise<{ data: Blob; headers: Record<string, string> }>((r) => {
      resolveBlob = r
    })
    const requestSpy = vi.spyOn(httpClient, 'request').mockReturnValueOnce(pendingBlob)

    vi.spyOn(infoApi, 'getInfoDetailApi').mockResolvedValue({
      info: {
        infoId: 101,
        wfInstId: 201,
        infoTitle: '带受保护历史插图的通知',
        bigCateName: '通知公告',
        issueManName: '张三',
        createTime: '2026-01-02 09:00:00',
        infoDetail:
          '<p><img class="legacy-dlid" src="/oa/dlid/888/1?token=expired-legacy" alt="历史插图"><img class="legacy-dlfile" src="/oa/dlfile/2026/pub.jpg?token=expired-legacy-2" alt="公共插图"></p>'
      }
    })

    const wrapper = mount(InfoDetailView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    // 首次渲染出正文瞬间（Blob 请求尚未 resolve）：/dlid/ 无网络 src 且带 data-file-id，/dlfile/ 已剥离 token=
    const dlidImg = wrapper.find('.detail-body img.legacy-dlid')
    const dlfileImg = wrapper.find('.detail-body img.legacy-dlfile')
    expect(dlidImg.exists()).toBe(true)
    expect(dlidImg.attributes('src')).toBeUndefined()
    expect(dlidImg.attributes('data-file-id')).toBe('888')
    expect(dlfileImg.attributes('src')).toBe('/oa/dlfile/2026/pub.jpg')
    expect(wrapper.find('.detail-body').html()).not.toContain('expired-legacy')
    expect(wrapper.find('.detail-body').html()).not.toContain('token=')
    expect(wrapper.find('.detail-body').html()).not.toContain('/dlid/')

    // Blob 请求返回后自动水合为会话内 blob: URL
    resolveBlob({
      data: new Blob(['png-bytes'], { type: 'image/png' }),
      headers: { 'content-type': 'image/png' }
    })
    await flushPromises()

    expect(requestSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'GET',
        url: '/dlid/888/1',
        responseType: 'blob'
      })
    )
    expect(dlidImg.attributes('src')).toBe('blob:http://localhost/info-detail-img-1')
    expect(dlfileImg.attributes('src')).toBe('/oa/dlfile/2026/pub.jpg')

    wrapper.unmount()
    clearProtectedMediaCache()
    urlEnv.restore()
    requestSpy.mockRestore()
  })

  it('模板正文接入 sanitizeHtml：script 与 onerror 均被剥离（T-0062）', async () => {
    routeQuery.infoModId = '401'
    vi.spyOn(infoApi, 'getInfoModApi').mockResolvedValue({
      infoModId: 401,
      modName: '红头模板',
      infoDetail: '<p>模板正文</p><script>alert(1)</script><img src=x onerror=alert(1)>',
      attachs: []
    })
    const wrapper = mount(InfoDetailView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    const bodyHtml = wrapper.find('.detail-body').html()
    expect(bodyHtml).toContain('模板正文')
    expect(bodyHtml).not.toContain('<script')
    expect(bodyHtml).not.toContain('onerror')
    wrapper.unmount()
  })

  it('寻呼正文接入 sanitizeHtml：script 与 onerror 均被剥离（T-0062）', async () => {
    routeQuery.msgId = '301'
    vi.spyOn(infoApi, 'getMsgApi').mockResolvedValue({
      msgId: 301,
      msgTitle: '请尽快审批报销单',
      msgDetail: '<p>寻呼正文</p><script>alert(1)</script><img src=x onerror=alert(1)>',
      fromUserName: '系统',
      sendTime: '2026-01-02 09:00:00',
      receivesInfo: [{ staffName: '张三' }],
      attachs: []
    })
    const wrapper = mount(InfoDetailView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    const bodyHtml = wrapper.find('.detail-body').html()
    expect(bodyHtml).toContain('寻呼正文')
    expect(bodyHtml).not.toContain('<script')
    expect(bodyHtml).not.toContain('onerror')
    wrapper.unmount()
  })

  it('wfInstId 切至 msgId 后旧信息模式标题/正文/接收部门不再残留（T-0062）', async () => {
    routeQuery.wfInstId = '201'
    const wrapper = mount(InfoDetailView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()
    expect(wrapper.text()).toContain('关于开展安全生产检查的通知')
    expect(wrapper.text()).toContain('综合部')
    expect(wrapper.find('.detail-body').html()).toContain('正文内容')

    // 仅保留 msgId（真实路由切换只有一个生效参数）
    delete routeQuery.wfInstId
    routeQuery.msgId = '301'
    await flushPromises()

    expect(infoApi.getMsgApi).toHaveBeenCalledWith(301)
    expect(wrapper.text()).not.toContain('关于开展安全生产检查的通知')
    expect(wrapper.text()).not.toContain('综合部')
    expect(wrapper.text()).not.toContain('正文内容')
    expect(wrapper.text()).toContain('请尽快审批报销单')
    expect(wrapper.text()).toContain('张三，李四')
    wrapper.unmount()
  })

  it('wfInstId 切至 infoModId 后旧信息模式标题不再残留（T-0062）', async () => {
    routeQuery.wfInstId = '201'
    const wrapper = mount(InfoDetailView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()
    expect(wrapper.text()).toContain('关于开展安全生产检查的通知')

    delete routeQuery.wfInstId
    routeQuery.infoModId = '401'
    await flushPromises()

    expect(infoApi.getInfoModApi).toHaveBeenCalledWith(401)
    expect(wrapper.text()).not.toContain('关于开展安全生产检查的通知')
    expect(wrapper.text()).not.toContain('综合部')
    expect(wrapper.find('.detail-body').html()).toContain('模板正文')
    wrapper.unmount()
  })

  it('msgId 切至 wfInstId 后旧寻呼模式标题/接收人不再残留（T-0062）', async () => {
    routeQuery.msgId = '301'
    const wrapper = mount(InfoDetailView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()
    expect(wrapper.text()).toContain('请尽快审批报销单')

    delete routeQuery.msgId
    routeQuery.wfInstId = '201'
    await flushPromises()

    expect(wrapper.text()).not.toContain('请尽快审批报销单')
    expect(wrapper.text()).toContain('关于开展安全生产检查的通知')
    wrapper.unmount()
  })

  it('接口异常时不残留上一模式数据（T-0062）', async () => {
    routeQuery.wfInstId = '201'
    const wrapper = mount(InfoDetailView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()
    expect(wrapper.text()).toContain('关于开展安全生产检查的通知')

    vi.spyOn(infoApi, 'getMsgApi').mockRejectedValueOnce(new Error('网络异常'))
    delete routeQuery.wfInstId
    routeQuery.msgId = '301'
    await flushPromises()

    // 失败提示由 http 拦截器统一处理；视图侧必须保持数据为空而非残留旧模式内容
    expect(wrapper.text()).not.toContain('关于开展安全生产检查的通知')
    expect(wrapper.text()).not.toContain('综合部')
    expect(wrapper.find('.detail-body').exists()).toBe(false)
    wrapper.unmount()
  })

  it('三个查询参数全部缺失时不发接口并展示 OaErrorState 缺参引导（T-0062 / T-0108）', async () => {
    const wrapper = mount(InfoDetailView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    expect(infoApi.getInfoDetailApi).not.toHaveBeenCalled()
    expect(infoApi.getInfoModApi).not.toHaveBeenCalled()
    expect(infoApi.getMsgApi).not.toHaveBeenCalled()
    expect(wrapper.find('.detail-body').exists()).toBe(false)
    expect(wrapper.text()).toContain('未指定公告单据')
    expect(wrapper.text()).toContain('缺少公告参数，请从信息列表选择后查看')
    wrapper.unmount()
  })

  it('顶部「返回」按钮经平台 navigateBack 按模式传对应回退路径（W3-05 P2-1 / T-0086）', async () => {
    routeQuery.wfInstId = '201'
    const wrapper = mount(InfoDetailView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    await clickButtonByText(wrapper, '返回')
    expect(platformSpies.navigation.navigateBack).toHaveBeenCalledWith(
      expect.anything(),
      '/info/index'
    )

    delete routeQuery.wfInstId
    routeQuery.infoModId = '401'
    await flushPromises()
    await clickButtonByText(wrapper, '返回')
    expect(platformSpies.navigation.navigateBack).toHaveBeenLastCalledWith(
      expect.anything(),
      '/info/mod'
    )

    delete routeQuery.infoModId
    routeQuery.msgId = '301'
    await flushPromises()
    await clickButtonByText(wrapper, '返回')
    expect(platformSpies.navigation.navigateBack).toHaveBeenLastCalledWith(
      expect.anything(),
      '/info/commmanage'
    )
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

  it('重要程度空串时回退默认值 1，严禁被 Jackson null -> "" 放行为空（T-0062）', async () => {
    routeQuery.wfInstId = '201'
    // 后端全局把 null 序列化为空串：wfBaseMsg.importance 与 info.importance 均为 ''
    vi.spyOn(infoApi, 'getInfoDetailApi').mockResolvedValue({
      info: {
        infoId: 101,
        infoTitle: '标题',
        bigCate: '1',
        bigCateName: '公司新闻',
        importance: '',
        infoDetail: '<p>x</p>',
        finishState: 1
      },
      wfBaseMsg: { wfId: 300, wfTitle: '', importance: '', wfInstId: 201 },
      orgs: [{ orgId: 10, orgName: '综合部' }],
      fileInfos: []
    })
    const wrapper = mount(InfoUpdateView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    await clickButtonByText(wrapper, '保存')
    await flushPromises()

    expect(infoApi.updateInfoApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(infoApi.updateInfoApi).mock.calls[0][0]
    expect(payload.wfBaseMsg?.importance).toBe('1')
    expect(payload.info?.importance).toBe('1')
    wrapper.unmount()
  })

  it('详情接口异常时表单保持初始空态，不提交残留内容（T-0062）', async () => {
    routeQuery.wfInstId = '201'
    vi.spyOn(infoApi, 'getInfoDetailApi').mockRejectedValueOnce(new Error('网络异常'))
    const wrapper = mount(InfoUpdateView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    expect((wrapper.find('input[maxlength="200"]').element as HTMLInputElement).value).toBe('')
    await clickButtonByText(wrapper, '保存')
    await flushPromises()
    // 标题为空被必填校验拦截，不会把空态内容提交上去
    expect(ElMessage.warning).toHaveBeenCalledWith('信息标题不能为空')
    expect(infoApi.updateInfoApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })
  it('同实例切换 wfInstId 重新加载详情，切到无参时表单全量重置（P1-4b 铁律⑤）', async () => {
    routeQuery.wfInstId = '201'
    const wrapper = mount(InfoUpdateView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()
    expect(infoApi.getInfoDetailApi).toHaveBeenCalledTimes(1)
    expect((wrapper.find('input[maxlength="200"]').element as HTMLInputElement).value).toBe(
      '关于开展安全生产检查的通知'
    )

    // 同路由切换办理单（AppShell.vue:14 的 router-view 无 :key，实例复用）：重新加载详情
    routeQuery.wfInstId = '202'
    await flushPromises()
    expect(infoApi.getInfoDetailApi).toHaveBeenCalledTimes(2)
    expect(infoApi.getInfoDetailApi).toHaveBeenLastCalledWith({ wfInstId: 202 })

    // 切到无 wfInstId：不再发请求，且表单全量重置回初始空态，严禁残留上一条记录
    delete routeQuery.wfInstId
    await flushPromises()
    expect(infoApi.getInfoDetailApi).toHaveBeenCalledTimes(2)
    expect((wrapper.find('input[maxlength="200"]').element as HTMLInputElement).value).toBe('')
    expect((wrapper.findAll('input')[0].element as HTMLInputElement).value).toBe('')
    wrapper.unmount()
  })

  it('顶部补返回按钮、保存改 primary、只读发布人/时间带澄空灰底类（W3-05 P1-4/P2-1）', async () => {
    routeQuery.wfInstId = '201'
    const wrapper = mount(InfoUpdateView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    const saveBtn = wrapper.findAll('button').find((item) => item.text() === '保存')!
    expect(saveBtn.classes()).toContain('el-button--primary')
    expect(wrapper.findAll('.readonly-field')).toHaveLength(2)

    await clickButtonByText(wrapper, '返回')
    expect(platformSpies.navigation.navigateBack).toHaveBeenCalledWith(
      expect.anything(),
      '/info/manage'
    )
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

  it('详情接口失败时不进入编辑态，避免空白面板误新建记录（DEF-P3-001 加固）', async () => {
    vi.mocked(infoApi.getInfoModApi).mockRejectedValueOnce(new Error('detail failed'))
    const wrapper = mount(InfoModView, { global: { plugins: [ElementPlus], stubs: richTextStubs } })
    await flushPromises()

    await wrapper
      .findAll('button')
      .find((item) => item.text() === '编辑')!
      .trigger('click')
    await flushPromises()

    expect(infoApi.getInfoModApi).toHaveBeenCalledWith(401)
    expect(wrapper.findComponent({ name: 'InfoModEditPanel' }).exists()).toBe(false)
    expect(wrapper.find('input[placeholder="请输入模板名称关键字搜索.."]').exists()).toBe(true)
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

  it('预览模板以 { path, query } 跳转详情页（W3-01 P0-1）', async () => {
    const wrapper = mount(InfoModView, { global: { plugins: [ElementPlus], stubs: richTextStubs } })
    await flushPromises()

    await wrapper
      .findAll('button')
      .find((item) => item.text() === '预览')!
      .trigger('click')
    expect(routerPushMock).toHaveBeenCalledWith({
      path: '/info/detail',
      query: { infoModId: '401' }
    })
    wrapper.unmount()
  })

  it('切换编辑行时全量重置面板，不残留上一条模板内容（T-0062）', async () => {
    const wrapper = mount(InfoModView, { global: { plugins: [ElementPlus], stubs: richTextStubs } })
    await flushPromises()

    // 先编辑第一条模板（infoModId 401）
    await wrapper
      .findAll('button')
      .find((item) => item.text() === '编辑')!
      .trigger('click')
    await flushPromises()
    const inputs = wrapper.findAll('input')
    expect((inputs[0].element as HTMLInputElement).value).toBe('红头模板')

    // 返回列表后点「添加」进入新增态，面板必须全量重置
    await clickButtonByText(wrapper, '返回列表')
    await flushPromises()
    await clickButtonByText(wrapper, '添加')
    await flushPromises()

    const inputsAfterAdd = wrapper.findAll('input')
    expect((inputsAfterAdd[0].element as HTMLInputElement).value).toBe('')
    expect((inputsAfterAdd[1].element as HTMLInputElement).value).toBe('')
    // 新增态无 infoModId：保存按钮可用性由名称/描述/正文三门禁把守，删除按钮不渲染
    expect(wrapper.findAll('button').some((item) => item.text() === '删除模板')).toBe(false)

    // 保存按钮在三项未填时禁用
    const saveBtn = wrapper.findAll('button').find((item) => item.text() === '保存模板')!
    expect(saveBtn.attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('单条删除主键为空串时早退；批量哨兵 id===0 行为不变；删除成功后清空勾选（P0-3）', async () => {
    // 后端 Jackson2Object 全局 null -> ""：行主键可能为空串
    vi.spyOn(infoApi, 'pageInfoModApi').mockResolvedValue(
      page([
        {
          infoModId: '',
          modName: '空主键模板',
          modDesc: '模板描述',
          createTime: '2026-01-05 09:00:00'
        }
      ])
    )
    const wrapper = mount(InfoModView, { global: { plugins: [ElementPlus], stubs: richTextStubs } })
    await flushPromises()

    // 空串单条主键：严禁弹确认框、严禁发起删除请求（铁律④：Number("") === 0 误走批量）
    await wrapper
      .findAll('button')
      .find((item) => item.text() === '删除')!
      .trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).not.toHaveBeenCalled()
    expect(infoApi.removeInfoModApi).not.toHaveBeenCalled()

    // 批量哨兵严格 id === 0：勾选后批量删除行为不变
    wrapper.findComponent({ name: 'OaTable' }).vm.$emit('selection-change', mockModList)
    await flushPromises()
    const batchBtn = wrapper.findAll('button').find((item) => item.text().includes('批量删除'))!
    expect(batchBtn.attributes('disabled')).toBeUndefined()
    await batchBtn.trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalled()
    expect(infoApi.removeInfoModApi).toHaveBeenCalledWith([401, 402])

    // 删除成功后表格勾选被清空：批量删除按钮恢复禁用
    const batchBtnAfter = wrapper
      .findAll('button')
      .find((item) => item.text().includes('批量删除'))!
    expect(batchBtnAfter.attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('启用 OaTable 标准分页（size 变更归第 1 页）且列表与编辑面板按钮澄空化（W3-05 P1-4/P1-5）', async () => {
    vi.spyOn(infoApi, 'pageInfoModApi').mockResolvedValue(page(mockModList, 35))
    const wrapper = mount(InfoModView, { global: { plugins: [ElementPlus], stubs: richTextStubs } })
    await flushPromises()

    expect(wrapper.find('.table-pagination').exists()).toBe(true)
    expect(wrapper.find('.page-jumper-bar').exists()).toBe(false)

    const addBtn = wrapper.findAll('button').find((item) => item.text() === '添加')!
    expect(addBtn.classes()).toContain('el-button--primary')
    const batchBtn = wrapper.findAll('button').find((item) => item.text().includes('批量删除'))!
    expect(batchBtn.classes()).toContain('el-button--danger')
    expect(batchBtn.classes()).toContain('is-plain')
    const previewBtn = wrapper.findAll('button').find((item) => item.text() === '预览')!
    expect(previewBtn.classes()).toContain('el-button--primary')

    // 翻至第 2 页后切 pageSize，必须将 pageNo 归 1
    const oaTable = wrapper.findComponent({ name: 'OaTable' })
    oaTable.vm.$emit('pagination-change', { pageNo: 2, pageSize: 10 })
    await flushPromises()
    expect(infoApi.pageInfoModApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 2, pageSize: 10 })
    )

    oaTable.vm.$emit('pagination-change', { pageNo: 2, pageSize: 20 })
    await flushPromises()
    expect(infoApi.pageInfoModApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 20 })
    )

    // 进入编辑面板后保存按钮同样为 primary
    await addBtn.trigger('click')
    await flushPromises()
    const saveBtn = wrapper.findAll('button').find((item) => item.text() === '保存模板')!
    expect(saveBtn.classes()).toContain('el-button--primary')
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

    const titleInput = wrapper.find('input[placeholder="请输入消息标题"]')
    expect(titleInput.exists()).toBe(true)
    await titleInput.setValue('报销')
    await titleInput.trigger('keyup.enter')
    await flushPromises()

    expect(infoApi.pageMsgApi).toHaveBeenCalledWith(
      expect.objectContaining({ msgTitle: '报销', pageNo: 1 })
    )
    wrapper.unmount()
  })

  it('使用 OaTable 标准分页并展示消息类型标签（W3-01 P1-5）', async () => {
    const wrapper = mount(CommManageView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    expect(wrapper.find('.table-pagination').exists()).toBe(true)
    expect(wrapper.find('.page-jumper-bar').exists()).toBe(false)
    expect(wrapper.text()).toContain('流程消息')
    expect(wrapper.text()).toContain('寻呼消息')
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

  it('流程消息详情以 { path, query } 跳转并完整保留 baseUrl 查询参数（W3-01 P0-1）', async () => {
    vi.spyOn(taskApi, 'getProcByWfInstIdApi').mockResolvedValueOnce({
      baseUrl: '/flow/news?bigCate=1',
      wfInstId: 901,
      procInstId: 1,
      tacheCode: 'wfApply',
      taskId: 2,
      isH: '1',
      userId: 0
    })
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
      path: '/flow/news',
      query: {
        bigCate: '1',
        wfInstId: '901',
        procInstId: '1',
        tacheCode: 'wfApply',
        taskId: '2',
        isH: '1',
        userId: '0'
      }
    })
    expect(msgApi.listUnreadMsgApi).toHaveBeenCalledWith('')
    wrapper.unmount()
  })

  it('流程消息缺少 baseUrl 或接口异常时回退 { path: "/info/detail", query: { msgId } }', async () => {
    vi.spyOn(taskApi, 'getProcByWfInstIdApi').mockResolvedValueOnce({
      baseUrl: '',
      wfInstId: 901
    })
    const wrapper = mount(CommManageView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()
    routerPushMock.mockClear()

    await wrapper
      .findAll('button')
      .find((item) => item.text() === '详情')!
      .trigger('click')
    await flushPromises()
    expect(routerPushMock).toHaveBeenLastCalledWith({
      path: '/info/detail',
      query: { msgId: '301' }
    })

    vi.spyOn(taskApi, 'getProcByWfInstIdApi').mockRejectedValueOnce(new Error('network'))
    routerPushMock.mockClear()
    await wrapper
      .findAll('button')
      .find((item) => item.text() === '详情')!
      .trigger('click')
    await flushPromises()
    expect(routerPushMock).toHaveBeenLastCalledWith({
      path: '/info/detail',
      query: { msgId: '301' }
    })
    wrapper.unmount()
  })

  it('普通寻呼消息详情以 { path, query } 跳转 /info/detail（W3-01 P0-1）', async () => {
    const wrapper = mount(CommManageView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()
    routerPushMock.mockClear()

    // 第二行为普通寻呼消息（msgType=1）
    const detailBtns = wrapper.findAll('button').filter((item) => item.text() === '详情')
    await detailBtns[1].trigger('click')
    await flushPromises()

    expect(routerPushMock).toHaveBeenCalledWith({
      path: '/info/detail',
      query: { msgId: '302' }
    })
    wrapper.unmount()
  })

  it('单条删除主键为空串时早退；批量哨兵 id===0 行为不变；删除成功后清空勾选（P0-3）', async () => {
    // 后端 Jackson2Object 全局 null -> ""：行主键可能为空串
    vi.spyOn(infoApi, 'pageMsgApi').mockResolvedValue(
      page([
        {
          msgId: '',
          msgTitle: '空主键消息',
          msgType: 1,
          fromUserName: '王五',
          sendTime: '2026-01-03 10:00:00'
        }
      ])
    )
    const wrapper = mount(CommManageView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    // 空串单条主键：严禁弹确认框、严禁发起删除请求（铁律④：Number("") === 0 误走批量）
    await wrapper
      .findAll('button')
      .find((item) => item.text() === '删除')!
      .trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).not.toHaveBeenCalled()
    expect(infoApi.removeMsgApi).not.toHaveBeenCalled()

    // 批量哨兵严格 id === 0：勾选后批量删除行为不变
    wrapper.findComponent({ name: 'OaTable' }).vm.$emit('selection-change', mockMsgList)
    await flushPromises()
    const batchBtn = wrapper.findAll('button').find((item) => item.text().includes('批量删除'))!
    expect(batchBtn.attributes('disabled')).toBeUndefined()
    await batchBtn.trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalled()
    expect(infoApi.removeMsgApi).toHaveBeenCalledWith([301, 302])

    // 删除成功后表格勾选被清空：批量删除按钮恢复禁用
    const batchBtnAfter = wrapper
      .findAll('button')
      .find((item) => item.text().includes('批量删除'))!
    expect(batchBtnAfter.attributes('disabled')).toBeDefined()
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

  it('重置经工厂函数全量清空表单，且附件/接收人为全新数组（T-0062）', async () => {
    const wrapper = mount(CommPublishView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    await clickButtonByText(wrapper, '选择用户')
    await toggleCheckbox(wrapper, '全选', true)
    await flushPromises()
    await wrapper.find('input[maxlength="50"]').setValue('测试主题')
    await setRichTextValue(wrapper, '<p>寻呼正文</p>')
    await flushPromises()

    const before = wrapper.findComponent({ name: 'CommReceiverSelector' }).props('modelValue')
    expect(before).toHaveLength(2)
    expect(before?.map((item: MsgReceiveItem) => item.staffId)).toEqual([11, 12])

    // 页面存在两个「重置」按钮：前者为接收人面板的查询重置，后者为寻呼表单全量重置
    const resetBtn = wrapper
      .findAll('button')
      .filter((item) => item.text() === '重置')
      .at(-1)!
    await resetBtn.trigger('click')
    await flushPromises()

    expect(ElMessageBox.confirm).toHaveBeenCalled()
    const after = wrapper.findComponent({ name: 'CommReceiverSelector' }).props('modelValue')
    expect(after).toEqual([])
    // 工厂函数返回全新数组引用，杜绝与默认常量共享同一可变数组
    expect(after).not.toBe(before)
    expect((wrapper.find('input[maxlength="50"]').element as HTMLInputElement).value).toBe('')
    expect(infoApi.sendMsgApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('表单 label-width 110px、接收用户空态占位清晰、寻呼类型空字典展示无数据提示（W3-05 P1-1/P2-3）', async () => {
    vi.spyOn(dictApi, 'getCustomDictValByKeyCodeApi').mockResolvedValueOnce([])
    const wrapper = mount(CommPublishView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    expect(wrapper.findComponent({ name: 'ElForm' }).props('labelWidth')).toBe('110px')
    const receiverDisplay = wrapper.find('.receiver-display')
    expect(receiverDisplay.classes()).toContain('is-empty')
    expect(receiverDisplay.text()).toContain('暂未选择接收用户')

    const typeSelect = wrapper
      .findAllComponents({ name: 'ElSelect' })
      .find((item) => item.props('placeholder') === '请选择寻呼类型')!
    expect(typeSelect.props('noDataText')).toBe('暂无寻呼类型字典数据')
    expect(typeSelect.findAllComponents({ name: 'ElOption' })).toHaveLength(0)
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

  it('点击流程消息与普通寻呼消息均以 { path, query } 跳转（W3-01 P0-1）', async () => {
    const wrapper = mount(UnreadMsgView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()
    routerPushMock.mockClear()

    await wrapper.findAll('.list-item')[0].trigger('click')
    await flushPromises()

    expect(routerPushMock).toHaveBeenCalledWith({
      path: '/flow/holiday',
      query: {
        wfInstId: '901',
        procInstId: '1',
        tacheCode: 'wfApply',
        taskId: '2',
        isH: '',
        userId: '3'
      }
    })

    routerPushMock.mockClear()
    await wrapper.findAll('.list-item')[1].trigger('click')
    await flushPromises()
    expect(routerPushMock).toHaveBeenCalledWith({
      path: '/info/detail',
      query: { msgId: '302' }
    })
    wrapper.unmount()
  })

  it('全部标为已读展示清晰文字按钮，空态渲染 el-empty（W3-01 P1-6）', async () => {
    vi.spyOn(msgApi, 'listUnreadMsgApi').mockResolvedValueOnce([])
    const wrapper = mount(UnreadMsgView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    const readAllBtn = wrapper.find('button[title="全部标为已读"]')
    expect(readAllBtn.exists()).toBe(true)
    expect(readAllBtn.text()).toContain('全部标为已读')
    expect(wrapper.findComponent({ name: 'ElEmpty' }).exists()).toBe(true)
    wrapper.unmount()
  })

  it('初始页签由路由 msgType 决定；切到无参路由回落「全部」且只加载一次（P1-4b）', async () => {
    routeQuery.msgType = '2'
    const wrapper = mount(UnreadMsgView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    // 初始仅一次请求，页签按路由 msgType 生效（旧 UnReadMsg.vue:62-66 语义）
    expect(msgApi.listUnreadMsgApi).toHaveBeenCalledTimes(1)
    expect(msgApi.listUnreadMsgApi).toHaveBeenCalledWith(2)
    expect(wrapper.findComponent({ name: 'ElRadioGroup' }).props('modelValue')).toBe(2)

    // 同路由切到无参路由（AppShell.vue:14 的 router-view 无 :key，实例复用）
    vi.mocked(msgApi.listUnreadMsgApi).mockClear()
    delete routeQuery.msgType
    await flushPromises()

    // 页签回落「全部」，且只触发一次加载，严禁连发两次请求
    expect(wrapper.findComponent({ name: 'ElRadioGroup' }).props('modelValue')).toBe(-1)
    expect(msgApi.listUnreadMsgApi).toHaveBeenCalledTimes(1)
    expect(msgApi.listUnreadMsgApi).toHaveBeenCalledWith('')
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

  it('编辑回填只读「部门」展示企业名称兜底（P0-1b：orgId==0 时后端 orgName 为 ""）', async () => {
    const wrapper = mount(OfficialDocumentView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs },
      attachTo: document.body
    })
    await flushPromises()

    // 编辑第一行：orgId=0 / orgName=''（后端 left join sm_org 无匹配 -> null -> ""，
    // 旧 officialDocument.vue:255-260 在列表行原地补企业名，:275-284 整行拷入表单）
    await wrapper
      .findAll('button')
      .find((item) => item.text() === '编辑')!
      .trigger('click')
    await flushPromises()

    // 弹窗经 teleport 挂到 document.body：只读「部门」输入框必须回显企业名称，严禁空白
    const orgInput = findBodyDialog().querySelector<HTMLInputElement>('input[readonly]')
    expect(orgInput, '弹窗内未找到只读「部门」输入框').toBeTruthy()
    expect(orgInput?.value).toBe('江西省宏发路桥建筑工程有限公司')
    wrapper.unmount()
  })

  it('按钮澄空化统一且切换每页条数时 pageNo 归 1（W3-05 P1-4）', async () => {
    const wrapper = mount(OfficialDocumentView, {
      global: { plugins: [ElementPlus], stubs: richTextStubs }
    })
    await flushPromises()

    const addBtn = wrapper.findAll('button').find((item) => item.text().includes('添加机关代字'))!
    expect(addBtn.classes()).toContain('el-button--primary')
    const resetBtn = wrapper.findAll('button').find((item) => item.text().includes('重置顺序号'))!
    expect(resetBtn.classes()).toContain('el-button--warning')
    expect(resetBtn.classes()).toContain('is-plain')

    const oaTable = wrapper.findComponent({ name: 'OaTable' })
    oaTable.vm.$emit('pagination-change', { pageNo: 2, pageSize: 10 })
    await flushPromises()
    expect(infoApi.pageOfficialWordApi).toHaveBeenLastCalledWith({ pageNo: 2, pageSize: 10 })

    oaTable.vm.$emit('pagination-change', { pageNo: 2, pageSize: 20 })
    await flushPromises()
    expect(infoApi.pageOfficialWordApi).toHaveBeenLastCalledWith({ pageNo: 1, pageSize: 20 })
    wrapper.unmount()
  })
})
