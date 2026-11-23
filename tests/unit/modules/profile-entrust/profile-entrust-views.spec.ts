/**
 * T-0021 视图交互单测：我的资料列表/详情、资料详细（上传资料）与流程委托
 * 覆盖任务卡 §6.4 要求：
 * - 我的资料列表/详情（含 datumId 路由切换刷新、预览与下载不冒泡、重命名/复制/移动/删除）
 * - 资料详细查询与重置（createman 默认值，LI-089）
 * - 流程委托增删查与选人分页 pageNo（LI-090）
 * 另覆盖三个共用组件（DatumFolderModal / DatumProjectModal / EntrustEditDialog）的契约
 * T-0062：各弹窗已移除 :append-to-body="false"（内联弹窗清零），ElDialog 默认 teleport 到
 *         document.body，故弹窗内 DOM 断言一律面向 document.body 查询（组件实例仍可经
 *         wrapper.findComponent 定位，teleport 不影响组件树）
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises, DOMWrapper } from '@vue/test-utils'
import { reactive } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import MyProfileListView from '@/modules/profile-entrust/views/MyProfileListView.vue'
import FiledownListView from '@/modules/profile-entrust/views/FiledownListView.vue'
import MyProfileDetailView from '@/modules/profile-entrust/views/MyProfileDetailView.vue'
import ProcessEntrustView from '@/modules/profile-entrust/views/ProcessEntrustView.vue'
import EntrustEditDialog from '@/modules/profile-entrust/components/EntrustEditDialog.vue'
import EntrustWfPicker from '@/modules/profile-entrust/components/EntrustWfPicker.vue'
import DatumFolderModal from '@/modules/profile-entrust/components/DatumFolderModal.vue'
import DatumProjectModal from '@/modules/profile-entrust/components/DatumProjectModal.vue'
import * as profileApi from '@/api/profile-entrust'
import * as fileApi from '@/api/file'
import {
  captureLastApiPayload,
  createOaEmptyResultMock,
  mockElMessage,
  mockElMessageBoxConfirm
} from '../../../helpers'

/** 分页结果构造（对齐 PageResult 契约 list/total/pageNo/pageSize/pages） */
function page<T>(list: T[], total = list.length) {
  return { list, total, pageNo: 1, pageSize: 10, pages: 1 }
}

/** 资料列表：含 1 个文件夹（bidFlag=1）与 2 个普通文件（bidFlag=0） */
const mockDatumList = [
  {
    datumId: 1,
    datumName: '项目A',
    bidFlag: 1,
    attachId: 0,
    modifyTime: '2026-01-02 03:04:05',
    bidName: '全部项目'
  },
  {
    datumId: 2,
    datumName: '合同.pdf',
    bidFlag: 0,
    attachId: 9001,
    modifyTime: '2026-01-03 04:05:06',
    bidName: '项目A',
    createman: '张三'
  },
  {
    datumId: 3,
    datumName: '图纸.dwg',
    bidFlag: 0,
    attachId: 9002,
    modifyTime: '2026-01-04 05:06:07',
    bidName: '项目A',
    createman: '李四'
  }
]

/** 目标文件夹列表（DatumFolderModal 使用） */
const mockFolderList = [
  { datumId: 11, datumName: '项目B', bidFlag: 1, attachId: 0, modifyTime: '2026-02-01 08:00:00' },
  { datumId: 12, datumName: '项目C', bidFlag: 1, attachId: 0, modifyTime: '2026-02-02 08:00:00' }
]

const mockProjectList = [
  { bidId: 42, projectCode: 'P-42', projectName: '某某道路工程', registrantName: '王五' },
  { bidId: 43, projectCode: 'P-43', projectName: '某某桥梁工程', registrantName: '赵六' }
]

const mockRegistrantList = [
  { registrant: 501, registrantName: '王五' },
  { registrant: 502, registrantName: '赵六' }
]

const mockEntrustList = [
  {
    entrustId: 701,
    entrustUserName: '张三',
    trusteeUserName: '李四',
    wfName: '请假流程',
    beginDate: '2026-01-01 00:00:00',
    endDate: '2026-01-31 00:00:00'
  },
  {
    entrustId: 702,
    entrustUserName: '张三',
    trusteeUserName: '王五',
    wfName: '报销流程',
    beginDate: '2026-02-01 00:00:00',
    endDate: '2026-02-28 00:00:00'
  }
]

const mockWfList = [
  { wfId: 1, wfName: '请假流程' },
  { wfId: 2, wfName: '报销流程' },
  { wfId: 3, wfName: '用章流程' }
]

const mockStaffList = [
  { staffId: 11, staffName: '李四', orgName: '综合部', userId: 66 },
  { staffId: 12, staffName: '王五', orgName: '财务部', userId: 67 }
]

/** 路由状态：默认处于「我的资料详情」，datumId 由用例改写以验证 LI-089 刷新 */
const currentRouteState: {
  path: string
  query: Record<string, string | undefined>
} = reactive({
  path: '/myProfile/detail',
  query: { datumId: '77', datumName: '项目A' }
})

const routerPushMock = vi.fn()
const routerBackMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => currentRouteState,
  useRouter: () => ({
    push: routerPushMock,
    back: routerBackMock,
    replace: vi.fn(),
    go: vi.fn()
  })
}))

/**
 * 挂载选项
 * 说明：不全局 stub teleport —— el-select / el-date-picker 的下拉与弹层经 teleport 挂到 body，
 * 全局 stub 会触发 Element Plus 内部递归更新告警并阻断表格渲染（实测）。
 * T-0062：弹窗统一 teleport 到 document.body（OaDialog 默认 appendToBody: true），
 *         故挂载时 attachTo: document.body，弹窗内容断言经 document.body 查询。
 */
function mountOptions() {
  return {
    attachTo: document.body,
    global: { plugins: [ElementPlus] }
  }
}

/** 清理上一用例残留的弹窗 DOM（teleport 到 body，卸载即移除；此处兜底防串台） */
function resetBodyDialogs() {
  document.body.innerHTML = ''
}

/** 按按钮文案精确定位（trim 后全等，避免「删除」误命中「批量删除」） */
function findButtons(wrapper: ReturnType<typeof mount>, text: string) {
  return wrapper.findAll('button').filter((item) => item.text().trim() === text)
}

function findButton(wrapper: ReturnType<typeof mount>, text: string, index = 0) {
  const buttons = findButtons(wrapper, text)
  expect(buttons[index], `未找到按钮【${text}】(第 ${index + 1} 个)`).toBeTruthy()
  return buttons[index]
}

/**
 * 取 document.body 中当前打开的弹窗根元素（T-0062：ElDialog teleport 目标）
 * 关闭态弹窗不渲染 DOM（use-dialog.mjs:24 rendered 初始为 false），故同一时刻至多 1 个
 */
function findBodyDialog() {
  const dialogs = Array.from(document.body.querySelectorAll('.el-dialog'))
  expect(dialogs.length, 'document.body 中应存在唯一已挂载弹窗').toBe(1)
  return dialogs[0] as HTMLElement
}

/** 在 body 弹窗内按按钮文案定位（trim 后全等） */
function findBodyButton(text: string, index = 0) {
  const buttons = Array.from(findBodyDialog().querySelectorAll('button')).filter(
    (item) => item.textContent?.trim() === text
  )
  expect(buttons[index], `弹窗内未找到按钮【${text}】(第 ${index + 1} 个)`).toBeTruthy()
  return new DOMWrapper(buttons[index])
}

/** 在 body 弹窗内按选择器取元素（DOMWrapper，支持 setValue / trigger 等交互） */
function findBodyElement(selector: string) {
  const element = findBodyDialog().querySelector(selector)
  expect(element, `弹窗内未找到元素【${selector}】`).toBeTruthy()
  return new DOMWrapper(element as Element)
}

/** 弹窗根元素文本（用于内容断言，杜绝命中 wrapper 主页面文案） */
function bodyDialogText() {
  return findBodyDialog().textContent ?? ''
}

/** 点击查询栏「查询」按钮 */
async function clickSearch(wrapper: ReturnType<typeof mount>) {
  await wrapper.find('.search-actions button.el-button--primary').trigger('click')
  await flushPromises()
}

/** 点击查询栏「重置」按钮 */
async function clickReset(wrapper: ReturnType<typeof mount>) {
  await wrapper.find('.search-actions button.reset-btn').trigger('click')
  await flushPromises()
}

/** 按标题定位 OaDialog（一个视图内可能同时存在多个弹窗） */
function findDialogByTitle(wrapper: ReturnType<typeof mount>, title: string) {
  const dialog = wrapper
    .findAllComponents({ name: 'OaDialog' })
    .find((item) => item.props('title') === title)
  expect(dialog, `未找到标题为【${title}】的弹窗`).toBeTruthy()
  return dialog!
}

/** 取资料分页接口最近一次调用参数 */
function lastDatumPageQuery(): profileApi.DatumPageParams {
  return captureLastApiPayload(vi.mocked(profileApi.pageDatumApi)) ?? {}
}

/** 资料三个视图共用的接口 mock */
function stubDatumApis() {
  vi.spyOn(profileApi, 'pageDatumApi').mockResolvedValue(page(mockDatumList))
  vi.spyOn(profileApi, 'copyDatumApi').mockResolvedValue(createOaEmptyResultMock())
  vi.spyOn(profileApi, 'moveDatumApi').mockResolvedValue(createOaEmptyResultMock())
  vi.spyOn(profileApi, 'delDatumApi').mockResolvedValue(createOaEmptyResultMock())
  vi.spyOn(profileApi, 'renameDatumApi').mockResolvedValue(createOaEmptyResultMock())
  vi.spyOn(profileApi, 'addBidDatumApi').mockResolvedValue(createOaEmptyResultMock())
  vi.spyOn(profileApi, 'uploadDatumApi').mockResolvedValue(createOaEmptyResultMock())
  vi.spyOn(fileApi, 'uploadAttachmentApi').mockResolvedValue([{ fileId: 7001, fileName: 'a.pdf' }])
  vi.spyOn(fileApi, 'getFileNameApi').mockResolvedValue('合同.pdf')
  vi.spyOn(fileApi, 'buildOnlinePreviewUrl').mockReturnValue('/mock/preview/9001')
  vi.spyOn(fileApi, 'buildNotLoginFilePreviewHashUrl').mockReturnValue('/mock/download/9001')
}

/** 资料三个视图共用的消息 mock */
function stubMessages() {
  mockElMessageBoxConfirm('confirm')
  mockElMessage()
  vi.spyOn(window, 'open').mockImplementation(() => null)
}

/** 「选择项目」弹窗用到的接口 mock（打开弹窗即会拉数，缺 mock 会产生真实网络请求） */
function stubProjectModalApis() {
  vi.spyOn(profileApi, 'listDatumRegistrantApi').mockResolvedValue(mockRegistrantList)
  vi.spyOn(profileApi, 'pageDatumProjectApi').mockResolvedValue(page(mockProjectList))
}

describe('T-0021 视图单测：我的资料列表（MyProfileListView，/myProfile/list）', () => {
  beforeEach(() => {
    resetBodyDialogs()
    setActivePinia(createPinia())
    vi.clearAllMocks()
    currentRouteState.query = { datumId: '77', datumName: '项目A' }
    stubDatumApis()
    stubProjectModalApis()
    stubMessages()
  })

  it('初始加载按旧契约传参：datumName 为空时带 upperDatumId: 0，不发送日期与 createman', async () => {
    const wrapper = mount(MyProfileListView, mountOptions())
    await flushPromises()

    expect(profileApi.pageDatumApi).toHaveBeenCalledWith({
      datumName: '',
      pageNo: 1,
      pageSize: 10,
      deleteMark: 0,
      upperDatumId: 0
    })
    // 表格列含「所属项目」而无「上传者」（旧 Index.vue:167-173）
    expect(wrapper.text()).toContain('所属项目')
    expect(wrapper.text()).not.toContain('上传者')
    // 修改时间按 yyyy-MM-dd hh:mm:ss 展示
    expect(wrapper.find('.el-table__row').text()).toContain('2026-01-02 03:04:05')
    wrapper.unmount()
  })

  it('查询：资料名称非空时移除 upperDatumId 以支持全局搜索', async () => {
    const wrapper = mount(MyProfileListView, mountOptions())
    await flushPromises()

    await wrapper.find('input[placeholder="请输入资料名称"]').setValue('合同')
    await clickSearch(wrapper)

    const args = lastDatumPageQuery()
    expect(args.datumName).toBe('合同')
    expect(args.pageNo).toBe(1)
    expect('upperDatumId' in args).toBe(false)
    wrapper.unmount()
  })

  it('重置：恢复默认查询参数并回第 1 页', async () => {
    const wrapper = mount(MyProfileListView, mountOptions())
    await flushPromises()

    await wrapper.find('input[placeholder="请输入资料名称"]').setValue('合同')
    await clickSearch(wrapper)
    await clickReset(wrapper)

    expect(profileApi.pageDatumApi).toHaveBeenLastCalledWith({
      datumName: '',
      pageNo: 1,
      pageSize: 10,
      deleteMark: 0,
      upperDatumId: 0
    })
    wrapper.unmount()
  })

  it('LI-089：预览与下载事件相互独立，点下载只走下载通道不冒泡触发预览', async () => {
    const wrapper = mount(MyProfileListView, mountOptions())
    await flushPromises()

    await findButton(wrapper, '下载').trigger('click')
    await flushPromises()

    expect(fileApi.getFileNameApi).toHaveBeenCalledWith(9001)
    expect(fileApi.buildNotLoginFilePreviewHashUrl).toHaveBeenCalledWith(9001, '合同.pdf')
    expect(window.open).toHaveBeenCalledWith('/mock/download/9001', '_blank')
    // 严禁点击「下载」时冒泡触发外层预览
    expect(fileApi.buildOnlinePreviewUrl).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('点预览按钮走在线预览通道，不触发取文件名接口', async () => {
    const wrapper = mount(MyProfileListView, mountOptions())
    await flushPromises()

    await findButton(wrapper, '预览').trigger('click')
    await flushPromises()

    expect(fileApi.buildOnlinePreviewUrl).toHaveBeenCalledTimes(1)
    expect(window.open).toHaveBeenCalledWith('/mock/preview/9001', '_blank')
    expect(fileApi.getFileNameApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('文件夹行点击跳转详情并对资料名编码', async () => {
    const wrapper = mount(MyProfileListView, mountOptions())
    await flushPromises()

    await wrapper.find('.datum-link-folder').trigger('click')
    expect(routerPushMock).toHaveBeenCalledWith(
      '/myProfile/detail?datumId=1&datumName=%E9%A1%B9%E7%9B%AEA'
    )
    wrapper.unmount()
  })

  it('行内重命名：校验资料名并提交 { datumId, toName }', async () => {
    const wrapper = mount(MyProfileListView, mountOptions())
    await flushPromises()

    await findButton(wrapper, '重命名').trigger('click')
    await flushPromises()

    // T-0062：弹窗内容经 teleport 挂载到 document.body，须面向 body 查询
    const dialogInput = findBodyElement('input[placeholder="输入资料名"]')
    await dialogInput.setValue('合同扫描件.pdf')

    await findDialogByTitle(wrapper, '重命名资料').vm.$emit('confirm')
    await flushPromises()

    expect(profileApi.renameDatumApi).toHaveBeenCalledWith({ datumId: 2, toName: '合同扫描件.pdf' })
    expect(ElMessage.success).toHaveBeenCalledWith('资料重命名成功！')
    wrapper.unmount()
  })

  it('行内复制到：打开目标文件夹弹窗并提交 fromDatumIds / toDatumId', async () => {
    const wrapper = mount(MyProfileListView, mountOptions())
    await flushPromises()

    await findButton(wrapper, '复制到').trigger('click')
    await flushPromises()

    const folderModal = wrapper.findComponent(DatumFolderModal)
    expect(folderModal.props('title')).toBe('复制到')
    expect(folderModal.props('fromDatumIds')).toEqual([2])

    folderModal.vm.$emit('confirm', { datumId: 11, datumName: '项目B' })
    await flushPromises()

    expect(profileApi.copyDatumApi).toHaveBeenCalledWith({ fromDatumIds: [2], toDatumId: 11 })
    expect(ElMessage.success).toHaveBeenCalledWith('资料复制成功！')
    wrapper.unmount()
  })

  it('行内移动到：提交 moveTo 接口', async () => {
    const wrapper = mount(MyProfileListView, mountOptions())
    await flushPromises()

    await findButton(wrapper, '移动到').trigger('click')
    await flushPromises()

    const folderModal = wrapper.findComponent(DatumFolderModal)
    expect(folderModal.props('title')).toBe('移动到')

    folderModal.vm.$emit('confirm', { datumId: 12, datumName: '项目C' })
    await flushPromises()

    expect(profileApi.moveDatumApi).toHaveBeenCalledWith({ fromDatumIds: [2], toDatumId: 12 })
    expect(ElMessage.success).toHaveBeenCalledWith('资料移动成功！')
    wrapper.unmount()
  })

  it('单行删除：确认后提交该行 datumId 数组', async () => {
    const wrapper = mount(MyProfileListView, mountOptions())
    await flushPromises()

    // 第 2 个「删除」按钮属于第 2 行（普通文件，datumId=2）
    await findButton(wrapper, '删除', 1).trigger('click')
    await flushPromises()

    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认要删除该条资料?',
      '提示',
      expect.anything()
    )
    expect(profileApi.delDatumApi).toHaveBeenCalledWith([2])
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')
    wrapper.unmount()
  })

  it('铁律④：单行删除空主键时早退，不发确认也不调删除接口', async () => {
    // 后端 Jackson2Object 把 null 序列化为 ""：行主键为空串时不得当合法主键提交
    vi.spyOn(profileApi, 'pageDatumApi').mockResolvedValue(
      page([
        {
          datumId: '',
          datumName: '空主键.pdf',
          bidFlag: 0,
          attachId: 9003,
          modifyTime: '2026-01-05 06:07:08',
          bidName: '项目A'
        }
      ])
    )
    const wrapper = mount(MyProfileListView, mountOptions())
    await flushPromises()

    await findButton(wrapper, '删除').trigger('click')
    await flushPromises()

    expect(ElMessageBox.confirm).not.toHaveBeenCalled()
    expect(profileApi.delDatumApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('批量删除：取选中行 datumId 数组并使用批量确认文案', async () => {
    const wrapper = mount(MyProfileListView, mountOptions())
    await flushPromises()

    wrapper.findComponent({ name: 'OaTable' }).vm.$emit('selection-change', [mockDatumList[1]])
    await flushPromises()

    await findButton(wrapper, '批量删除').trigger('click')
    await flushPromises()

    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认要删除选中的资料?',
      '提示',
      expect.anything()
    )
    expect(profileApi.delDatumApi).toHaveBeenCalledWith([2])
    wrapper.unmount()
  })

  it('选择项目：确认后提交 bidId 数组', async () => {
    const wrapper = mount(MyProfileListView, mountOptions())
    await flushPromises()

    await findButton(wrapper, '选择项目').trigger('click')
    await flushPromises()

    wrapper
      .findComponent(DatumProjectModal)
      .vm.$emit('confirm', { bidId: 42, projectName: '某某道路工程', projectCode: 'P-42' })
    await flushPromises()

    expect(profileApi.addBidDatumApi).toHaveBeenCalledWith([42])
    expect(ElMessage.success).toHaveBeenCalledWith('项目添加成功！')
    wrapper.unmount()
  })

  it('上传：无选中行时目标 datumId 为 0，先取 fileId 再提交 uploadDatum', async () => {
    const wrapper = mount(MyProfileListView, mountOptions())
    await flushPromises()

    const file = new File(['content'], 'a.pdf', { type: 'application/pdf' })
    const input = wrapper.find('input[type="file"]')
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
    await input.trigger('change')
    await flushPromises()

    expect(fileApi.uploadAttachmentApi).toHaveBeenCalled()
    expect(profileApi.uploadDatumApi).toHaveBeenCalledWith({ datumId: 0, fileIds: [7001] })
    expect(ElMessage.success).toHaveBeenCalledWith('上传成功！')
    wrapper.unmount()
  })

  it('上传：仅选中单个文件夹时目标 datumId 取该文件夹 ID', async () => {
    const wrapper = mount(MyProfileListView, mountOptions())
    await flushPromises()

    wrapper.findComponent({ name: 'OaTable' }).vm.$emit('selection-change', [mockDatumList[0]])
    await flushPromises()

    const file = new File(['content'], 'a.pdf', { type: 'application/pdf' })
    const input = wrapper.find('input[type="file"]')
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
    await input.trigger('change')
    await flushPromises()

    expect(profileApi.uploadDatumApi).toHaveBeenCalledWith({ datumId: 1, fileIds: [7001] })
    wrapper.unmount()
  })

  it('W3-01：修改日期起止成组防断行，工具栏按钮遵循统一视觉层级', async () => {
    const wrapper = mount(MyProfileListView, mountOptions())
    await flushPromises()

    const dateGroup = wrapper.find('.date-range-group')
    expect(dateGroup.exists()).toBe(true)
    expect(dateGroup.text()).toContain('至')
    expect(dateGroup.findAll('input').length).toBe(2)

    expect(findButton(wrapper, '上传').classes()).toContain('el-button--primary')
    expect(findButton(wrapper, '选择项目').classes()).not.toContain('el-button--success')
    expect(findButton(wrapper, '批量复制到').classes()).not.toContain('el-button--success')
    expect(findButton(wrapper, '批量移动到').classes()).not.toContain('el-button--warning')
    const delBtn = findButton(wrapper, '批量删除')
    expect(delBtn.classes()).toContain('el-button--danger')
    expect(delBtn.classes()).toContain('is-plain')
    wrapper.unmount()
  })
})

describe('T-0021 视图单测：资料详细（FiledownListView，/filedown/index，LI-089）', () => {
  beforeEach(() => {
    resetBodyDialogs()
    setActivePinia(createPinia())
    vi.clearAllMocks()
    currentRouteState.query = { datumId: '77', datumName: '项目A' }
    stubDatumApis()
    stubProjectModalApis()
    stubMessages()
  })

  it('默认查询状态与重置均携带 createman 空串（LI-089 第⑤条）', async () => {
    const wrapper = mount(FiledownListView, mountOptions())
    await flushPromises()

    expect(profileApi.pageDatumApi).toHaveBeenCalledWith({
      datumName: '',
      createman: '',
      pageNo: 1,
      pageSize: 10,
      deleteMark: 0,
      upperDatumId: 0
    })

    await wrapper.find('input[placeholder="请输入上传者"]').setValue('张三')
    await clickSearch(wrapper)
    expect(lastDatumPageQuery().createman).toBe('张三')

    await clickReset(wrapper)
    expect(profileApi.pageDatumApi).toHaveBeenLastCalledWith({
      datumName: '',
      createman: '',
      pageNo: 1,
      pageSize: 10,
      deleteMark: 0,
      upperDatumId: 0
    })
    wrapper.unmount()
  })

  it('工具栏无上传按钮，且列含「上传者」、不含「所属项目」', async () => {
    const wrapper = mount(FiledownListView, mountOptions())
    await flushPromises()

    expect(findButtons(wrapper, '选择项目').length).toBe(1)
    expect(findButtons(wrapper, '上传').length).toBe(0)
    expect(wrapper.text()).toContain('上传者')
    expect(wrapper.text()).not.toContain('所属项目')
    expect(wrapper.find('input[type="file"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('预览与下载事件隔离（与我的资料列表同构）', async () => {
    const wrapper = mount(FiledownListView, mountOptions())
    await flushPromises()

    await findButton(wrapper, '下载').trigger('click')
    await flushPromises()

    expect(fileApi.buildNotLoginFilePreviewHashUrl).toHaveBeenCalledWith(9001, '合同.pdf')
    expect(fileApi.buildOnlinePreviewUrl).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('铁律④：单行删除空主键时早退，不发确认也不调删除接口', async () => {
    // 后端 Jackson2Object 把 null 序列化为 ""：行主键为空串时不得当合法主键提交
    vi.spyOn(profileApi, 'pageDatumApi').mockResolvedValue(
      page([
        {
          datumId: '',
          datumName: '空主键.pdf',
          bidFlag: 0,
          attachId: 9003,
          modifyTime: '2026-01-05 06:07:08'
        }
      ])
    )
    const wrapper = mount(FiledownListView, mountOptions())
    await flushPromises()

    await findButton(wrapper, '删除').trigger('click')
    await flushPromises()

    expect(ElMessageBox.confirm).not.toHaveBeenCalled()
    expect(profileApi.delDatumApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('W3-01：修改日期起止同组不跨行断裂，工具栏按钮层级统一', async () => {
    const wrapper = mount(FiledownListView, mountOptions())
    await flushPromises()

    const dateGroup = wrapper.find('.date-range-group')
    expect(dateGroup.exists()).toBe(true)
    expect(dateGroup.text()).toContain('至')
    expect(dateGroup.findAll('input').length).toBe(2)

    expect(findButton(wrapper, '选择项目').classes()).toContain('el-button--primary')
    expect(findButton(wrapper, '批量复制到').classes()).not.toContain('el-button--success')
    expect(findButton(wrapper, '批量移动到').classes()).not.toContain('el-button--warning')
    const delBtn = findButton(wrapper, '批量删除')
    expect(delBtn.classes()).toContain('el-button--danger')
    expect(delBtn.classes()).toContain('is-plain')
    wrapper.unmount()
  })
})

describe('T-0021 视图单测：我的资料详情（MyProfileDetailView，/myProfile/detail，LI-089）', () => {
  beforeEach(() => {
    resetBodyDialogs()
    setActivePinia(createPinia())
    vi.clearAllMocks()
    currentRouteState.query = { datumId: '77', datumName: '项目A' }
    stubDatumApis()
    vi.spyOn(fileApi, 'uploadAttachmentApi').mockResolvedValue([
      { fileId: 7002, fileName: 'b.pdf' }
    ])
    stubMessages()
  })

  it('初始加载：upperDatumId 取当前 route.query.datumId，且不带日期与 createman', async () => {
    const wrapper = mount(MyProfileDetailView, mountOptions())
    await flushPromises()

    expect(profileApi.pageDatumApi).toHaveBeenCalledWith({
      datumName: '',
      upperDatumId: '77',
      pageNo: 1,
      pageSize: 10,
      deleteMark: 0
    })
    expect(wrapper.text()).toContain('【项目A】资料列表')
    wrapper.unmount()
  })

  it('LI-089：route.query.datumId 变化时自动重新加载列表（同路由切子文件夹）', async () => {
    const wrapper = mount(MyProfileDetailView, mountOptions())
    await flushPromises()
    const before = vi.mocked(profileApi.pageDatumApi).mock.calls.length

    currentRouteState.query = { datumId: '88', datumName: '项目B' }
    await flushPromises()

    expect(vi.mocked(profileApi.pageDatumApi).mock.calls.length).toBeGreaterThan(before)
    expect(profileApi.pageDatumApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ upperDatumId: '88' })
    )
    expect(wrapper.text()).toContain('【项目B】资料列表')
    wrapper.unmount()
  })

  it('返回按钮：优先 router.back()', async () => {
    // jsdom 默认 history.length === 1，需模拟存在历史记录才能走到 router.back() 分支
    Object.defineProperty(window.history, 'length', { value: 2, configurable: true })
    const wrapper = mount(MyProfileDetailView, mountOptions())
    await flushPromises()

    await findButton(wrapper, '返回').trigger('click')

    expect(routerBackMock).toHaveBeenCalled()
    expect(routerPushMock).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('返回按钮：无历史记录时退化跳转我的资料列表', async () => {
    Object.defineProperty(window.history, 'length', { value: 1, configurable: true })
    const wrapper = mount(MyProfileDetailView, mountOptions())
    await flushPromises()

    await findButton(wrapper, '返回').trigger('click')

    expect(routerBackMock).not.toHaveBeenCalled()
    expect(routerPushMock).toHaveBeenCalledWith('/myProfile/list')
    wrapper.unmount()
  })

  it('上传：目标 datumId 固定为当前 route.query.datumId', async () => {
    const wrapper = mount(MyProfileDetailView, mountOptions())
    await flushPromises()

    const file = new File(['content'], 'b.pdf', { type: 'application/pdf' })
    const input = wrapper.find('input[type="file"]')
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
    await input.trigger('change')
    await flushPromises()

    expect(profileApi.uploadDatumApi).toHaveBeenCalledWith({ datumId: '77', fileIds: [7002] })
    wrapper.unmount()
  })

  it('预览与下载事件隔离（LI-089 第③条）', async () => {
    const wrapper = mount(MyProfileDetailView, mountOptions())
    await flushPromises()

    await findButton(wrapper, '下载').trigger('click')
    await flushPromises()

    expect(fileApi.buildNotLoginFilePreviewHashUrl).toHaveBeenCalledWith(9001, '合同.pdf')
    expect(fileApi.buildOnlinePreviewUrl).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('删除：确认后重置查询条件并回第 1 页', async () => {
    const wrapper = mount(MyProfileDetailView, mountOptions())
    await flushPromises()

    await findButton(wrapper, '删除', 1).trigger('click')
    await flushPromises()

    expect(profileApi.delDatumApi).toHaveBeenCalledWith([2])
    expect(profileApi.pageDatumApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 1, upperDatumId: '77' })
    )
    wrapper.unmount()
  })

  it('铁律④：单行删除空主键时早退，不发确认也不调删除接口', async () => {
    // 后端 Jackson2Object 把 null 序列化为 ""：行主键为空串时不得当合法主键提交
    vi.spyOn(profileApi, 'pageDatumApi').mockResolvedValue(
      page([
        {
          datumId: '',
          datumName: '空主键.pdf',
          bidFlag: 0,
          attachId: 9003,
          modifyTime: '2026-01-05 06:07:08',
          bidName: '项目A'
        }
      ])
    )
    const wrapper = mount(MyProfileDetailView, mountOptions())
    await flushPromises()

    await findButton(wrapper, '删除').trigger('click')
    await flushPromises()

    expect(ElMessageBox.confirm).not.toHaveBeenCalled()
    expect(profileApi.delDatumApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('铁律⑤：datumId 77 -> 88 切换时全量重置查询条件，不残留父目录搜索词与页码', async () => {
    const wrapper = mount(MyProfileDetailView, mountOptions())
    await flushPromises()

    // 父目录（datumId=77）下输入资料名称搜索词并翻到第 2 页，制造可残留的查询状态
    await wrapper.find('input[placeholder="请输入资料名称"]').setValue('合同')
    await clickSearch(wrapper)
    wrapper
      .findComponent({ name: 'OaTable' })
      .vm.$emit('pagination-change', { pageNo: 2, pageSize: 10 })
    await flushPromises()
    expect(lastDatumPageQuery()).toEqual(
      expect.objectContaining({ datumName: '合同', pageNo: 2, upperDatumId: '77' })
    )

    // 同实例切入子文件夹 datumId=88：查询条件必须全量重置（对齐旧 Detail.vue:100-104 paramData 初值）
    currentRouteState.query = { datumId: '88', datumName: '项目B' }
    await flushPromises()

    expect(profileApi.pageDatumApi).toHaveBeenLastCalledWith({
      datumName: '',
      upperDatumId: '88',
      pageNo: 1,
      pageSize: 10,
      deleteMark: 0
    })
    // 搜索词与页码不得残留父目录状态
    expect(
      (wrapper.find('input[placeholder="请输入资料名称"]').element as HTMLInputElement).value
    ).toBe('')
    expect(wrapper.text()).toContain('【项目B】资料列表')
    wrapper.unmount()
  })

  it('W3-01 P1-8：缺 datumName 参数时兜底显示「资料详情列表」，杜绝空括号「【】资料列表」', async () => {
    currentRouteState.query = { datumId: '1' }
    const wrapper = mount(MyProfileDetailView, mountOptions())
    await flushPromises()

    const header = wrapper.find('.detail-header-bar')
    expect(header.exists()).toBe(true)
    expect(header.text()).toContain('资料详情列表')
    expect(header.text()).not.toContain('【】')

    expect(findButton(wrapper, '批量复制到').classes()).not.toContain('el-button--success')
    const delBtn = findButton(wrapper, '批量删除')
    expect(delBtn.classes()).toContain('el-button--danger')
    expect(delBtn.classes()).toContain('is-plain')
    wrapper.unmount()
  })
})

describe('T-0021 视图单测：流程委托（ProcessEntrustView，/processEntrust/index，LI-090）', () => {
  beforeEach(() => {
    resetBodyDialogs()
    setActivePinia(createPinia())
    vi.clearAllMocks()
    currentRouteState.query = { datumId: '77', datumName: '项目A' }
    vi.spyOn(profileApi, 'pageEntrustApi').mockResolvedValue(page(mockEntrustList))
    vi.spyOn(profileApi, 'listEntrustWfApi').mockResolvedValue(mockWfList)
    vi.spyOn(profileApi, 'delEntrustApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(profileApi, 'pageEntrustTrusteeApi').mockResolvedValue(page(mockStaffList))
    stubMessages()
  })

  it('初始加载：拉取委托分页与可委托流程列表，起止日期按 yyyy-MM-dd 展示', async () => {
    const wrapper = mount(ProcessEntrustView, mountOptions())
    await flushPromises()

    expect(profileApi.pageEntrustApi).toHaveBeenCalledWith({
      trusteeUserName: '',
      wfId: '',
      pageNo: 1,
      pageSize: 10
    })
    expect(profileApi.listEntrustWfApi).toHaveBeenCalledWith(
      expect.objectContaining({ wfName: '', state: 1, deleteMark: 0, pageSize: 10000 })
    )
    const firstRow = wrapper.findAll('.el-table__body .el-table__row')[0]
    expect(firstRow.text()).toContain('2026-01-01')
    expect(firstRow.text()).toContain('2026-01-31')
    expect(firstRow.text()).toContain('请假流程')
    wrapper.unmount()
  })

  it('单行删除：确认后提交该行 entrustId 数组并回第 1 页', async () => {
    const wrapper = mount(ProcessEntrustView, mountOptions())
    await flushPromises()

    await findButton(wrapper, '删除').trigger('click')
    await flushPromises()

    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认要删除该委托?',
      '提示',
      expect.anything()
    )
    expect(profileApi.delEntrustApi).toHaveBeenCalledWith([701])
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')
    expect(profileApi.pageEntrustApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 1 })
    )
    wrapper.unmount()
  })

  it('批量删除：空选中时 warning 拦截，不发确认也不调接口', async () => {
    const wrapper = mount(ProcessEntrustView, mountOptions())
    await flushPromises()

    // 无选中行时按钮置灰（DOM 层前置防护）；jsdom 下置灰按钮不派发点击，
    // 故经 selection-change 注入“选中行存在但 entrustId 均为空”的可用态路径
    const batchBtn = findButton(wrapper, '批量删除')
    expect(batchBtn.attributes('disabled')).toBeDefined()

    wrapper
      .findComponent({ name: 'OaTable' })
      .vm.$emit('selection-change', [{ trusteeUserName: '无主键行' }])
    await flushPromises()
    expect(batchBtn.attributes('disabled')).toBeUndefined()

    await batchBtn.trigger('click')

    expect(ElMessage.warning).toHaveBeenCalledWith('请选择需要操作的信息！')
    expect(ElMessageBox.confirm).not.toHaveBeenCalled()
    expect(profileApi.delEntrustApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('批量删除：提交选中行 entrustId 数组（LI-090 第①条，不再调用未定义的 SWAPP.msg.confirm）', async () => {
    const wrapper = mount(ProcessEntrustView, mountOptions())
    await flushPromises()

    wrapper.findComponent({ name: 'OaTable' }).vm.$emit('selection-change', mockEntrustList)
    await flushPromises()

    await findButton(wrapper, '批量删除').trigger('click')
    await flushPromises()

    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认删除选中的信息吗？',
      '提示',
      expect.anything()
    )
    expect(profileApi.delEntrustApi).toHaveBeenCalledWith([701, 702])
    wrapper.unmount()
  })

  it('查询与重置：日期非空时参与查询，重置回空并回第 1 页', async () => {
    const wrapper = mount(ProcessEntrustView, mountOptions())
    await flushPromises()

    const dateInputs = wrapper.findAll(
      'input[placeholder="请选择开始时间"], input[placeholder="请选择结束时间"]'
    )
    expect(dateInputs.length).toBe(2)

    await clickReset(wrapper)
    expect(profileApi.pageEntrustApi).toHaveBeenLastCalledWith({
      trusteeUserName: '',
      wfId: '',
      pageNo: 1,
      pageSize: 10
    })
    wrapper.unmount()
  })

  it('添加：打开新增委托弹窗', async () => {
    const wrapper = mount(ProcessEntrustView, mountOptions())
    await flushPromises()

    await findButton(wrapper, '添加').trigger('click')
    await flushPromises()

    expect(wrapper.findComponent(EntrustEditDialog).props('modelValue')).toBe(true)
    wrapper.unmount()
  })

  it('W3-01：委托时间成组防断行，批量删除按钮为 danger plain 层级', async () => {
    const wrapper = mount(ProcessEntrustView, mountOptions())
    await flushPromises()

    const dateGroup = wrapper.find('.date-range-group')
    expect(dateGroup.exists()).toBe(true)
    expect(dateGroup.text()).toContain('至')
    const delBtn = findButton(wrapper, '批量删除')
    expect(delBtn.classes()).toContain('el-button--danger')
    expect(delBtn.classes()).toContain('is-plain')
    wrapper.unmount()
  })
})

describe('T-0021 组件单测：新增流程委托弹窗（EntrustEditDialog，LI-090）', () => {
  beforeEach(() => {
    resetBodyDialogs()
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.spyOn(profileApi, 'listEntrustWfApi').mockResolvedValue(mockWfList)
    vi.spyOn(profileApi, 'pageEntrustTrusteeApi').mockResolvedValue(page(mockStaffList))
    vi.spyOn(profileApi, 'addEntrustApi').mockResolvedValue(createOaEmptyResultMock())
    mockElMessage()
  })

  /** 通过真实日期控件填入起止日期（YYYY-MM-DD） */
  function fillDialogDateRange(
    wrapper: ReturnType<typeof mount>,
    beginDate: string,
    endDate: string
  ) {
    const datePickers = wrapper.findAllComponents({ name: 'ElDatePicker' })
    expect(datePickers.length).toBe(2)
    datePickers[0].vm.$emit('update:modelValue', beginDate)
    datePickers[1].vm.$emit('update:modelValue', endDate)
  }

  it('打开时拉取可委托流程与受托人第 1 页（pageNo 1、pageSize 5）', async () => {
    const wrapper = mount(EntrustEditDialog, {
      props: { modelValue: true },
      ...mountOptions()
    })
    await flushPromises()

    expect(profileApi.listEntrustWfApi).toHaveBeenCalled()
    expect(profileApi.pageEntrustTrusteeApi).toHaveBeenCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 5, staffName: '', state: 1, hasUser: 1 })
    )
    // T-0062：弹窗内容 teleport 到 body，面向 document.body 断言
    expect(bodyDialogText()).toContain('请假流程')
    wrapper.unmount()
  })

  it('LI-090：受托人输入框只读，禁止手输绕过 trusteeUserId', async () => {
    const wrapper = mount(EntrustEditDialog, {
      props: { modelValue: true },
      ...mountOptions()
    })
    await flushPromises()

    const trusteeInput = findBodyElement('input[placeholder="请选择"]')
    expect(trusteeInput.exists()).toBe(true)
    expect(trusteeInput.attributes('readonly')).toBeDefined()
    wrapper.unmount()
  })

  it('LI-090：受托人信息库点选行按 staffId 回查数据源，回填 userId 与姓名并切回委托信息页签', async () => {
    const wrapper = mount(EntrustEditDialog, {
      props: { modelValue: true },
      ...mountOptions()
    })
    await flushPromises()

    await findBodyButton('选择受托人').trigger('click')
    await flushPromises()
    expect(wrapper.findComponent({ name: 'ElTabs' }).props('modelValue')).toBe(1)

    // 受托人表格首个「选择」按钮对应 mockStaffList[0]（staffId 11 / userId 66 / 姓名 李四）
    await findBodyButton('选择').trigger('click')
    await flushPromises()

    expect(wrapper.findComponent({ name: 'ElTabs' }).props('modelValue')).toBe(0)
    expect((findBodyElement('input[placeholder="请选择"]').element as HTMLInputElement).value).toBe(
      '李四'
    )

    // 进一步补齐日期与流程后提交，断言回填进表单的 trusteeUserId 为真实 userId=66
    fillDialogDateRange(wrapper, '2026-01-01', '2026-01-31')
    wrapper.findComponent(EntrustWfPicker).vm.$emit('update:modelValue', [1])
    await flushPromises()
    await findDialogByTitle(wrapper, '设置委托').vm.$emit('confirm')
    await flushPromises()

    expect(profileApi.addEntrustApi).toHaveBeenCalledWith(
      expect.objectContaining({ trusteeUserId: 66, trusteeUserName: '李四' })
    )
    wrapper.unmount()
  })

  it('LI-090：全选后所有可委托流程进入选中集合', async () => {
    const wrapper = mount(EntrustEditDialog, {
      props: { modelValue: true },
      ...mountOptions()
    })
    await flushPromises()

    await findBodyElement('.wf-all input[type="checkbox"]').setValue(true)
    await flushPromises()

    expect(
      findBodyDialog().querySelectorAll('.wf-group input[type="checkbox"]:checked').length
    ).toBe(mockWfList.length)
    wrapper.unmount()
  })

  it('LI-090：选人分页翻页统一绑定 pageNo（修复旧 UserGrid.vue:30 误绑 pageNum）', async () => {
    const wrapper = mount(EntrustEditDialog, {
      props: { modelValue: true },
      ...mountOptions()
    })
    await flushPromises()

    wrapper.findComponent({ name: 'OaTable' }).vm.$emit('pagination-change', {
      pageNo: 2,
      pageSize: 5
    })
    await flushPromises()

    expect(profileApi.pageEntrustTrusteeApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 2, pageSize: 5 })
    )
    wrapper.unmount()
  })

  it('铁律⑤：重开弹窗全量重置表单、已选流程与受托人查询条件，不残留上一条记录', async () => {
    const wrapper = mount(EntrustEditDialog, {
      props: { modelValue: true },
      ...mountOptions()
    })
    await flushPromises()

    // 第一次打开：通过真实控件填写日期、选定受托人、勾选流程、翻到第 3 页并输入受托人姓名搜索词
    await findBodyButton('选择').trigger('click')
    fillDialogDateRange(wrapper, '2026-01-01', '2026-01-31')
    wrapper.findComponent(EntrustWfPicker).vm.$emit('update:modelValue', [1, 2])
    await findBodyElement('input[placeholder="请输入姓名"]').setValue('李四')
    wrapper.findComponent({ name: 'OaTable' }).vm.$emit('pagination-change', {
      pageNo: 3,
      pageSize: 5
    })
    await flushPromises()

    // 关闭后再次打开：必须全量回到初始态
    await wrapper.setProps({ modelValue: false })
    await flushPromises()
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    const datePickers = wrapper.findAllComponents({ name: 'ElDatePicker' })
    expect(datePickers[0].props('modelValue')).toBe('')
    expect(datePickers[1].props('modelValue')).toBe('')
    expect((findBodyElement('input[placeholder="请选择"]').element as HTMLInputElement).value).toBe(
      ''
    )
    expect(wrapper.findComponent(EntrustWfPicker).props('modelValue')).toEqual([])
    expect(
      (findBodyElement('input[placeholder="请输入姓名"]').element as HTMLInputElement).value
    ).toBe('')
    expect(wrapper.findComponent({ name: 'OaTable' }).props('pageNo')).toBe(1)
    expect(profileApi.pageEntrustTrusteeApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ staffName: '', pageNo: 1, pageSize: 5 })
    )
    wrapper.unmount()
  })

  it('LI-090：受托人仅填姓名未选人时提交被拦截', async () => {
    const wrapper = mount(EntrustEditDialog, {
      props: { modelValue: true },
      ...mountOptions()
    })
    await flushPromises()

    fillDialogDateRange(wrapper, '2026-01-01', '2026-01-31')
    // 模拟绕过只读输入框仅灌入受托人姓名而未经过选人回填 trusteeUserId
    await findBodyElement('input[placeholder="请选择"]').setValue('李四')
    await flushPromises()

    await findDialogByTitle(wrapper, '设置委托').vm.$emit('confirm')
    await flushPromises()

    expect(ElMessage.warning).toHaveBeenCalledWith('请选择受托人')
    expect(profileApi.addEntrustApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('LI-090：未选委托流程时提交被拦截', async () => {
    const wrapper = mount(EntrustEditDialog, {
      props: { modelValue: true },
      ...mountOptions()
    })
    await flushPromises()

    await findBodyButton('选择').trigger('click')
    fillDialogDateRange(wrapper, '2026-01-01', '2026-01-31')
    await flushPromises()

    await findDialogByTitle(wrapper, '设置委托').vm.$emit('confirm')
    await flushPromises()

    expect(ElMessage.warning).toHaveBeenCalledWith('请选择需要委托的流程')
    expect(profileApi.addEntrustApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('LI-090：表单与流程均合法时提交毫秒时间戳', async () => {
    const wrapper = mount(EntrustEditDialog, {
      props: { modelValue: true },
      ...mountOptions()
    })
    await flushPromises()

    await findBodyButton('选择').trigger('click')
    fillDialogDateRange(wrapper, '2026-01-01', '2026-01-31')
    wrapper.findComponent(EntrustWfPicker).vm.$emit('update:modelValue', [1, 2])
    await flushPromises()

    await findDialogByTitle(wrapper, '设置委托').vm.$emit('confirm')
    await flushPromises()

    expect(profileApi.addEntrustApi).toHaveBeenCalledWith({
      beginDate: new Date('2026-01-01').getTime(),
      endDate: new Date('2026-01-31').getTime(),
      trusteeUserName: '李四',
      trusteeUserId: 66,
      wfIds: [1, 2]
    })
    expect(ElMessage.success).toHaveBeenCalledWith('保存成功！')
    wrapper.unmount()
  })

  it('W3-01 P1-7：70 项流程在独立滚动区网格展示，支持搜索过滤、全选当前、清空与重开重置', async () => {
    const seventyWf = Array.from({ length: 70 }, (_, idx) => ({
      wfId: idx + 1,
      wfName: idx < 5 ? `合同审批流程-${idx + 1}` : `常规业务流程-${idx + 1}`
    }))
    vi.spyOn(profileApi, 'listEntrustWfApi').mockResolvedValue(seventyWf)

    const wrapper = mount(EntrustEditDialog, {
      props: { modelValue: true },
      ...mountOptions()
    })
    await flushPromises()

    expect(findBodyElement('.wf-scroll-body').exists()).toBe(true)
    expect(findBodyDialog().querySelectorAll('.wf-group .wf-item').length).toBe(70)
    expect(findBodyElement('.wf-count').text()).toContain('已选 0 / 70 项')

    // 搜索过滤至 5 项，点击「全选当前」仅勾选命中项
    const searchInput = findBodyElement('input[placeholder="搜索流程名称"]')
    await searchInput.setValue('合同')
    await flushPromises()
    expect(findBodyDialog().querySelectorAll('.wf-group .wf-item').length).toBe(5)
    expect(findBodyElement('.wf-all').text()).toContain('全选当前')

    await findBodyElement('.wf-all input[type="checkbox"]').setValue(true)
    await flushPromises()
    expect(findBodyElement('.wf-count').text()).toContain('已选 5 / 70 项')

    // 一键清空全部已选
    await findBodyButton('清空').trigger('click')
    await flushPromises()
    expect(findBodyElement('.wf-count').text()).toContain('已选 0 / 70 项')

    // 重开弹窗后搜索关键词同步清空（铁律⑤）
    await wrapper.setProps({ modelValue: false })
    await flushPromises()
    await wrapper.setProps({ modelValue: true })
    await flushPromises()
    expect(
      (findBodyElement('input[placeholder="搜索流程名称"]').element as HTMLInputElement).value
    ).toBe('')
    expect(findBodyDialog().querySelectorAll('.wf-group .wf-item').length).toBe(70)
    wrapper.unmount()
  })

  it('W3-01 P1-7：受托人弹窗加宽至 840px 且分页配置 [5, 10, 20] 与 compact 密度防裁切', async () => {
    const wrapper = mount(EntrustEditDialog, {
      props: { modelValue: true },
      ...mountOptions()
    })
    await flushPromises()

    const dialog = findDialogByTitle(wrapper, '设置委托')
    expect(dialog.props('width')).toBe('840px')

    const staffTable = wrapper.findComponent({ name: 'OaTable' })
    expect(staffTable.props('pageSizes')).toEqual([5, 10, 20])
    expect(staffTable.props('density')).toBe('compact')
    expect(staffTable.classes()).toContain('dialog-table')
    wrapper.unmount()
  })
})

describe('T-0021 组件单测：目标文件夹弹窗（DatumFolderModal，LI-089）', () => {
  beforeEach(() => {
    resetBodyDialogs()
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.spyOn(profileApi, 'pageDatumApi').mockResolvedValue(page(mockFolderList))
  })

  it('打开时按目标文件夹契约查询：bidFlag 1、upperDatumId 0、deleteMark 0', async () => {
    const wrapper = mount(DatumFolderModal, {
      props: { modelValue: true, fromDatumIds: [11] },
      ...mountOptions()
    })
    await flushPromises()

    expect(profileApi.pageDatumApi).toHaveBeenCalledWith({
      datumName: '',
      upperDatumId: 0,
      deleteMark: 0,
      bidFlag: 1,
      pageNo: 1,
      pageSize: 5
    })
    // LI-089：已选源文件夹被不可变剔除，禁止复制/移动到自身
    // T-0062：弹窗内容 teleport 到 body，面向 document.body 断言
    expect(bodyDialogText()).toContain('项目C')
    expect(bodyDialogText()).not.toContain('项目B')
    wrapper.unmount()
  })

  it('确认后回传目标 datumId 与资料名', async () => {
    const wrapper = mount(DatumFolderModal, {
      props: { modelValue: true, fromDatumIds: [] },
      ...mountOptions()
    })
    await flushPromises()

    await findBodyButton('选择').trigger('click')
    await findDialogByTitle(wrapper, '选择目标文件夹').vm.$emit('confirm')

    expect(wrapper.emitted('confirm')![0]).toEqual([{ datumId: 11, datumName: '项目B' }])
    wrapper.unmount()
  })
})

describe('T-0021 组件单测：添加项目弹窗（DatumProjectModal，LI-089）', () => {
  beforeEach(() => {
    resetBodyDialogs()
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.spyOn(profileApi, 'pageDatumProjectApi').mockResolvedValue(page(mockProjectList))
    vi.spyOn(profileApi, 'listDatumRegistrantApi').mockResolvedValue(mockRegistrantList)
  })

  it('打开时拉取登记人与项目分页（pageSize 5）', async () => {
    const wrapper = mount(DatumProjectModal, {
      props: { modelValue: true },
      ...mountOptions()
    })
    await flushPromises()

    expect(profileApi.listDatumRegistrantApi).toHaveBeenCalled()
    expect(profileApi.pageDatumProjectApi).toHaveBeenCalledWith(
      expect.objectContaining({ registrant: '', keyword: '', pageNo: 1, pageSize: 5 })
    )
    // T-0062：弹窗内容 teleport 到 body，面向 document.body 断言
    expect(bodyDialogText()).toContain('某某道路工程')
    expect(bodyDialogText()).toContain('某某桥梁工程')
    wrapper.unmount()
  })

  it('LI-089：登记人下拉按 v-for 渲染全部登记人选项（显式 (item, index) + 唯一键）', async () => {
    const wrapper = mount(DatumProjectModal, {
      props: { modelValue: true },
      ...mountOptions()
    })
    await flushPromises()

    // 逐个选中登记人，验证 v-for 数据源完整、选项可命中（键唯一才不致渲染错位）
    // 组件实例不受 teleport 影响，仍可经 findComponent 定位
    const select = wrapper.findComponent({ name: 'ElSelect' })
    for (const expected of ['王五', '赵六']) {
      const registrant = mockRegistrantList.find((item) => item.registrantName === expected)!
      select.vm.$emit('update:modelValue', registrant.registrant)
      await flushPromises()
      // T-0062：下拉已 teleport 到 body，选中态文案面向 document.body 断言
      expect(findBodyElement('.registrant-select').text()).toContain(expected)
    }

    // 清空后回到占位文案（clearable 行为，与旧 ProjectModal.vue:15 的「全部登记人」空选项等价）
    select.vm.$emit('update:modelValue', '')
    await flushPromises()
    expect(findBodyElement('.registrant-select').text()).toContain('请选择登记人')
    wrapper.unmount()
  })

  it('确认后回传 bidId', async () => {
    const wrapper = mount(DatumProjectModal, {
      props: { modelValue: true },
      ...mountOptions()
    })
    await flushPromises()

    await findBodyButton('选择').trigger('click')
    await findDialogByTitle(wrapper, '选择项目').vm.$emit('confirm')

    expect(wrapper.emitted('confirm')![0]).toEqual([
      { bidId: 42, projectName: '某某道路工程', projectCode: 'P-42' }
    ])
    wrapper.unmount()
  })
})
