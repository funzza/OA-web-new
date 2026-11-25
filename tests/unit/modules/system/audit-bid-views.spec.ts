import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, DOMWrapper } from '@vue/test-utils'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import { createOaEmptyResultMock, mockElMessage, mockElMessageBoxConfirm } from '../../../helpers'
import * as auditBidApi from '@/api/system/auditBid'
import * as staffApi from '@/api/staff'
import SystemLogView from '@/modules/system/audit-bid/views/SystemLogView.vue'
import FileOperationRecordView from '@/modules/system/audit-bid/views/FileOperationRecordView.vue'
import FileAccessReqRecordView from '@/modules/system/audit-bid/views/FileAccessReqRecordView.vue'
import BidOpenUserView from '@/modules/system/audit-bid/views/BidOpenUserView.vue'
import BidOpenStaffDialog from '@/modules/system/audit-bid/components/BidOpenStaffDialog.vue'

/** 分页结果构造（对齐 PageResult 契约 list/total/pageSize/pages） */
function page<T>(list: T[], total = list.length) {
  return { list, total, pageNo: 1, pageSize: 10, pages: 1 }
}

/**
 * 按标题取弹窗根元素
 * T-0063 后 OaDialog 默认 appendToBody=true，弹窗内容经 el-dialog Teleport 挂到 body，
 * 无法用 wrapper.find 查询，统一按标题取弹窗根元素
 */
function getDialogEl(title: string): HTMLElement {
  const heading = Array.from(document.querySelectorAll<HTMLElement>('h2')).find((node) =>
    node.textContent?.includes(title)
  )
  const dialog = heading?.closest('.el-dialog, .el-overlay') as HTMLElement | null
  if (!dialog) throw new Error(`未找到标题包含「${title}」的弹窗`)
  return dialog
}

/** 取弹窗内指定文案的按钮（精确匹配） */
function getDialogButton(dialog: HTMLElement, text: string): HTMLButtonElement {
  const button = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button')).find(
    (node) => node.textContent?.trim() === text
  )
  if (!button) throw new Error(`弹窗内未找到「${text}」按钮`)
  return button
}

/** 清理弹窗 Teleport 残留，避免跨用例串扰 */
afterEach(() => {
  document.querySelectorAll('.el-overlay, .el-popper').forEach((node) => node.remove())
})

const mockLogTypeDict = [
  { keyValue: '1', valueName: '登录日志' },
  { keyValue: '2', valueName: '操作日志' }
]

const mockSysLogList = [
  {
    seqId: 101,
    logType: '1',
    operation: '用户登录系统',
    createTime: '2026-01-01 09:00:00',
    userName: '张三',
    loginCode: 'zhangsan',
    ip: '10.1.1.2'
  },
  {
    seqId: 102,
    logType: '2',
    operation: '新增角色',
    createTime: '2026-01-02 10:30:00',
    userName: '李四',
    loginCode: 'lisi',
    ip: '10.1.1.3'
  }
]

const mockFileOperationList = [
  {
    staffName: '张三',
    orgName: '综合部',
    ipAddr: '10.2.0.1',
    clientType: 'web',
    ua: 'Chrome/120',
    fileName: '合同.pdf',
    operationType: 0,
    operationTime: '2026-01-01 08:00:00'
  },
  {
    staffName: '李四',
    orgName: '财务部',
    ipAddr: '10.2.0.2',
    clientType: 'applet',
    ua: 'MicroMessenger/8',
    fileName: '报表.xlsx',
    operationType: 1,
    operationTime: '2026-01-01 09:00:00'
  },
  {
    staffName: '王五',
    orgName: '工程部',
    ipAddr: '10.2.0.3',
    clientType: 'web',
    ua: 'Edge/120',
    fileName: '图纸.dwg',
    operationType: 2,
    operationTime: '2026-01-01 10:00:00'
  },
  {
    staffName: '赵六',
    orgName: '综合部',
    ipAddr: '10.2.0.4',
    clientType: 'web',
    ua: 'Chrome/121',
    fileName: '作废.txt',
    operationType: 3,
    operationTime: '2026-01-01 11:00:00'
  }
]

const mockFileAccessList = [
  {
    requestId: 501,
    requesterName: '张三',
    requestPhoneNumber: '13800000001',
    fileName: '招标文件.pdf',
    accessType: 0,
    reason: '办理业务需要',
    createTime: '2026-01-01 08:00:00',
    authorized: 0,
    handlerName: '',
    handleTime: ''
  },
  {
    requestId: 502,
    requesterName: '李四',
    requestPhoneNumber: '13800000002',
    fileName: '合同扫描件.pdf',
    accessType: 1,
    reason: '存档查阅',
    createTime: '2026-01-01 09:00:00',
    authorized: 1,
    handlerName: '王五',
    handleTime: '2026-01-01 09:30:00'
  }
]

const mockBidOpenList = [
  {
    seqId: 301,
    staffId: 11,
    staffName: '张三',
    isHeadOrg: 1,
    orgName: '综合部',
    mobile: '13800000001'
  },
  {
    seqId: 302,
    staffId: 12,
    staffName: '李四',
    isHeadOrg: 0,
    orgName: '财务部',
    mobile: '13800000002'
  }
]

const mockStaffList = [
  { staffId: 11, staffName: '张三', orgName: '综合部' },
  { staffId: 12, staffName: '李四', orgName: '财务部' }
]

/** 创建弹窗容器（对齐 role-auth-views.spec.ts 的 attachTo 模式） */
function createContainer() {
  const container = document.createElement('div')
  document.body.appendChild(container)
  return container
}

/** 按 placeholder 定位 el-select（OaTable 分页器自带 el-select，不可用下标索引） */
function findSelect(wrapper: ReturnType<typeof mount>, placeholder: string) {
  const select = wrapper
    .findAllComponents({ name: 'ElSelect' })
    .find((item) => item.props('placeholder') === placeholder)
  expect(select, `未找到占位符为【${placeholder}】的下拉`).toBeTruthy()
  return select!
}

/**
 * 经 v-model 入口设置 el-select 的值（对齐 engine-manage-views.spec.ts 模式）
 * 返回该下拉包装器，便于断言选中态文案（选项文案来自常量的 text 字段）
 */
async function setSelectValue(
  wrapper: ReturnType<typeof mount>,
  placeholder: string,
  value: unknown
) {
  const select = findSelect(wrapper, placeholder)
  select.vm.$emit('update:modelValue', value)
  await flushPromises()
  return select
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

describe('T-0017 视图单测：系统日志（SystemLogView）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(auditBidApi, 'pageSysLogApi').mockResolvedValue(page(mockSysLogList))
    vi.spyOn(auditBidApi, 'getLogTypeDictApi').mockResolvedValue(mockLogTypeDict)
  })

  it('初始加载按旧契约传参并拉取日志类型字典', async () => {
    const wrapper = mount(SystemLogView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(auditBidApi.pageSysLogApi).toHaveBeenCalledWith(
      expect.objectContaining({
        pageNo: 1,
        pageSize: 10,
        entId: '',
        userName: '',
        logType: '',
        operation: '',
        startTime: '',
        endTime: '',
        state: ''
      })
    )
    expect(auditBidApi.getLogTypeDictApi).toHaveBeenCalled()
    // 日志类型列经字典映射展示（keyValue -> valueName）
    expect(wrapper.text()).toContain('登录日志')
    expect(wrapper.text()).toContain('操作日志')
    wrapper.unmount()
  })

  it('查询与重置联动查询条件（重置后各字段回空并回第 1 页）', async () => {
    const wrapper = mount(SystemLogView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await wrapper.find('input[placeholder="请输入操作人名称"]').setValue('张三')
    await clickSearch(wrapper)
    expect(auditBidApi.pageSysLogApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ userName: '张三', pageNo: 1 })
    )

    await clickReset(wrapper)
    expect(auditBidApi.pageSysLogApi).toHaveBeenLastCalledWith(
      expect.objectContaining({
        userName: '',
        logType: '',
        operation: '',
        startTime: '',
        endTime: '',
        pageNo: 1
      })
    )
    wrapper.unmount()
  })

  it('日志类型下拉选中值参与查询且选中态展示字典文案', async () => {
    const wrapper = mount(SystemLogView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const logTypeSelect = await setSelectValue(wrapper, '请选择日志类型', '2')
    expect(logTypeSelect.text()).toContain('操作日志')

    await clickSearch(wrapper)
    expect(auditBidApi.pageSysLogApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ logType: '2', pageNo: 1 })
    )
    wrapper.unmount()
  })
})

describe('T-0017 视图单测：文件操作记录（FileOperationRecordView，LI-078）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(auditBidApi, 'listFileOperationRecordApi').mockResolvedValue(
      page(mockFileOperationList)
    )
  })

  it('初始加载与查询均携带 clientType 空串（LI-078）', async () => {
    const wrapper = mount(FileOperationRecordView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(auditBidApi.listFileOperationRecordApi).toHaveBeenCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 10, clientType: '' })
    )

    await wrapper.find('input[placeholder="请输入操作人名称"]').setValue('张三')
    await clickSearch(wrapper)
    expect(auditBidApi.listFileOperationRecordApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ staffName: '张三', clientType: '', pageNo: 1 })
    )
    wrapper.unmount()
  })

  it('重置后全部筛选条件回空并回第 1 页（LI-078 核心验收点）', async () => {
    const wrapper = mount(FileOperationRecordView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await wrapper.find('input[placeholder="请输入操作人名称"]').setValue('张三')
    await wrapper.find('input[placeholder="请输入文件名"]').setValue('合同.pdf')
    await setSelectValue(wrapper, '请选择操作类型', '1')
    await setSelectValue(wrapper, '请选择客户端', 'web')
    await clickSearch(wrapper)
    expect(auditBidApi.listFileOperationRecordApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ fileName: '合同.pdf', operationType: '1', clientType: 'web' })
    )

    await clickReset(wrapper)
    expect(auditBidApi.listFileOperationRecordApi).toHaveBeenLastCalledWith(
      expect.objectContaining({
        pageNo: 1,
        staffName: '',
        fileName: '',
        operationType: '',
        clientType: '',
        startTime: '',
        endTime: ''
      })
    )
    wrapper.unmount()
  })

  it('操作类型列按 0上传/1下载/2预览/3删除 映射', async () => {
    const wrapper = mount(FileOperationRecordView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const text = wrapper.text()
    expect(text).toContain('上传')
    expect(text).toContain('下载')
    expect(text).toContain('预览')
    expect(text).toContain('删除')
    // UA 列按后端真实 JSON 键名 ua 渲染（Jackson+LOWER_CAMEL_CASE 实证，见 auditBid.ts 注释）
    expect(text).toContain('Chrome/120')
    wrapper.unmount()
  })

  it('操作类型与客户端下拉文案来自常量 text 字段', async () => {
    const wrapper = mount(FileOperationRecordView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const typeSelect = await setSelectValue(wrapper, '请选择操作类型', '2')
    expect(typeSelect.text()).toContain('预览')
    const clientSelect = await setSelectValue(wrapper, '请选择客户端', 'applet')
    expect(clientSelect.text()).toContain('小程序端')
    wrapper.unmount()
  })
})

describe('T-0017 视图单测：文件访问请求记录（FileAccessReqRecordView，LI-077）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(auditBidApi, 'listFileAccessReqRecordApi').mockResolvedValue(page(mockFileAccessList))
    vi.spyOn(auditBidApi, 'allowFileAccessApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(auditBidApi, 'rejectFileAccessApi').mockResolvedValue(createOaEmptyResultMock())
    mockElMessage()
  })

  it('初始加载并渲染页面标题「文件访问请求记录」', async () => {
    const wrapper = mount(FileAccessReqRecordView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    // 主动加载不传 options（第二个参数为 undefined）
    expect(auditBidApi.listFileAccessReqRecordApi).toHaveBeenCalledWith(
      expect.objectContaining({
        pageNo: 1,
        pageSize: 10,
        requesterName: '',
        fileName: '',
        startTime: '',
        endTime: '',
        authorized: '',
        accessType: ''
      }),
      undefined
    )
    // LI-077：旧代码默认 caption 误复制为「文件操作日志」，此处必须修正
    expect(wrapper.text()).toContain('文件访问请求记录')
    wrapper.unmount()
  })

  it('请求状态与请求类型下拉文案来自常量 text 字段', async () => {
    const wrapper = mount(FileAccessReqRecordView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const statusSelect = await setSelectValue(wrapper, '请选择请求状态', '0')
    expect(statusSelect.text()).toContain('未处理')
    // 下载项旧版即为数字 1，选项 value 与文案均按常量原样绑定
    const typeSelect = await setSelectValue(wrapper, '请选择请求类型', 1)
    expect(typeSelect.text()).toContain('下载')
    wrapper.unmount()
  })

  it('同意/拒绝按钮可用性由 authorized 决定并走对应接口', async () => {
    const wrapper = mount(FileAccessReqRecordView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const rows = wrapper.findAll('tbody tr')
    expect(rows).toHaveLength(2)

    // 第一行 authorized=0：同意/拒绝均可点
    const firstRowButtons = rows[0].findAll('button')
    expect(firstRowButtons.map((item) => item.text())).toEqual(['同意', '拒绝'])
    expect(firstRowButtons[0].attributes('disabled')).toBeUndefined()
    expect(firstRowButtons[1].attributes('disabled')).toBeUndefined()

    // 第二行 authorized=1：已处理，两个按钮均禁用
    const secondRowButtons = rows[1].findAll('button')
    expect(secondRowButtons[0].attributes('disabled')).toBeDefined()
    expect(secondRowButtons[1].attributes('disabled')).toBeDefined()

    // 同意：与旧版一致无二次确认
    await firstRowButtons[0].trigger('click')
    await flushPromises()
    expect(auditBidApi.allowFileAccessApi).toHaveBeenCalledWith(501)
    expect(ElMessage.success).toHaveBeenCalledWith('处理成功！')

    // 拒绝
    await wrapper.findAll('tbody tr')[0].findAll('button')[1].trigger('click')
    await flushPromises()
    expect(auditBidApi.rejectFileAccessApi).toHaveBeenCalledWith(501)
    expect(ElMessage.success).toHaveBeenCalledWith('处理成功！')
    wrapper.unmount()
  })

  it('P1-2c：authorized 为 Jackson 空串时同意/拒绝按钮禁用（不得 Number("")===0 误判可点）', async () => {
    vi.mocked(auditBidApi.listFileAccessReqRecordApi).mockResolvedValue(
      page([{ ...mockFileAccessList[0], authorized: '' }])
    )
    const wrapper = mount(FileAccessReqRecordView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const rowButtons = wrapper.findAll('tbody tr')[0].findAll('button')
    expect(rowButtons[0].attributes('disabled')).toBeDefined()
    expect(rowButtons[1].attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })
})

describe('T-0017 视图单测：文件访问请求记录轮询（LI-077 定时器防叠加与卸载清理）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(auditBidApi, 'listFileAccessReqRecordApi').mockResolvedValue(page(mockFileAccessList))
    vi.spyOn(auditBidApi, 'allowFileAccessApi').mockResolvedValue(createOaEmptyResultMock())
    mockElMessage()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('挂载后 3000ms 触发一次静默拉取', async () => {
    const wrapper = mount(FileAccessReqRecordView, { global: { plugins: [ElementPlus] } })
    await vi.advanceTimersByTimeAsync(0)
    expect(auditBidApi.listFileAccessReqRecordApi).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(3000)
    expect(auditBidApi.listFileAccessReqRecordApi).toHaveBeenCalledTimes(2)
    expect(auditBidApi.listFileAccessReqRecordApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 1 }),
      expect.objectContaining({ showLoading: false, showError: false })
    )
    wrapper.unmount()
  })

  it('查询/翻页/审批后定时器不叠加，仅产生 1 次额外拉取', async () => {
    const wrapper = mount(FileAccessReqRecordView, { global: { plugins: [ElementPlus] } })
    await vi.advanceTimersByTimeAsync(0)

    // 注意：假定时器下 flushPromises 依赖被伪造的 setImmediate/setTimeout，
    // 统一改用 advanceTimersByTimeAsync(0) 刷新微任务与渲染队列
    await wrapper.find('.search-actions button.el-button--primary').trigger('click')
    await vi.advanceTimersByTimeAsync(0)
    wrapper.findComponent({ name: 'OaTable' }).vm.$emit('pagination-change', {
      pageNo: 2,
      pageSize: 10
    })
    await vi.advanceTimersByTimeAsync(0)
    await wrapper.findAll('tbody tr')[0].findAll('button')[0].trigger('click')
    await vi.advanceTimersByTimeAsync(0)

    const callCount = vi.mocked(auditBidApi.listFileAccessReqRecordApi).mock.calls.length
    await vi.advanceTimersByTimeAsync(3000)
    const afterCount = vi.mocked(auditBidApi.listFileAccessReqRecordApi).mock.calls.length
    expect(afterCount - callCount).toBe(1)
    wrapper.unmount()
  })

  it('卸载后定时器清理，不再产生任何拉取', async () => {
    const wrapper = mount(FileAccessReqRecordView, { global: { plugins: [ElementPlus] } })
    await vi.advanceTimersByTimeAsync(0)
    wrapper.unmount()

    const callCount = vi.mocked(auditBidApi.listFileAccessReqRecordApi).mock.calls.length
    await vi.advanceTimersByTimeAsync(10000)
    expect(vi.mocked(auditBidApi.listFileAccessReqRecordApi).mock.calls.length).toBe(callCount)
  })
})

describe('T-0017 视图单测：开标人员管理（BidOpenUserView）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(auditBidApi, 'pageBidOpenManApi').mockResolvedValue(page(mockBidOpenList))
    vi.spyOn(auditBidApi, 'removeBidOpenManApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue(page(mockStaffList))
    mockElMessageBoxConfirm()
    mockElMessage()
  })

  it('初始加载按旧契约传参（isHeadOrg 为 null 即全部）', async () => {
    const wrapper = mount(BidOpenUserView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(auditBidApi.pageBidOpenManApi).toHaveBeenCalledWith(
      expect.objectContaining({
        pageNo: 1,
        pageSize: 10,
        staffName: '',
        deleteMark: 0,
        isHeadOrg: null
      })
    )
    wrapper.unmount()
  })

  it('批量删除空选中被 warning 拦截', async () => {
    const wrapper = mount(BidOpenUserView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const batchBtn = wrapper
      .findAll('.toolbar-actions button')
      .find((item) => item.text().includes('批量删除'))!
    // 无选中行时按钮置灰（DOM 层前置防护）
    expect(batchBtn.attributes('disabled')).toBeDefined()

    // 选中行存在但 seqId 均为空：按钮解除置灰，但被批量前置校验拦截
    // （jsdom 下置灰按钮不会派发点击，故经 selection-change 走确定的可用态路径）
    wrapper.findComponent({ name: 'OaTable' }).vm.$emit('selection-change', [{ staffId: 99 }])
    await flushPromises()
    expect(batchBtn.attributes('disabled')).toBeUndefined()

    await batchBtn.trigger('click')
    expect(ElMessage.warning).toHaveBeenCalledWith('请选择需要操作的信息！')
    expect(ElMessageBox.confirm).not.toHaveBeenCalled()
    expect(auditBidApi.removeBidOpenManApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('选中行后批量删除传 seqId 数组', async () => {
    const wrapper = mount(BidOpenUserView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    wrapper.findComponent({ name: 'OaTable' }).vm.$emit('selection-change', mockBidOpenList)
    await flushPromises()
    const batchBtn = wrapper
      .findAll('.toolbar-actions button')
      .find((item) => item.text().includes('批量删除'))!
    expect(batchBtn.attributes('disabled')).toBeUndefined()

    await batchBtn.trigger('click')
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认删除选中的信息吗？',
      '提示',
      expect.anything()
    )
    expect(auditBidApi.removeBidOpenManApi).toHaveBeenCalledWith([301, 302])
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')
    wrapper.unmount()
  })

  it('单行删除确认文案与 seqId 入参', async () => {
    const wrapper = mount(BidOpenUserView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const deleteBtn = wrapper.findAll('.row-actions button').find((item) => item.text() === '删除')!
    await deleteBtn.trigger('click')
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认要删除该开标人员?',
      '提示',
      expect.anything()
    )
    expect(auditBidApi.removeBidOpenManApi).toHaveBeenCalledWith([301])
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')
    wrapper.unmount()
  })

  it('是否总公司筛选项文案来自常量 text 字段且参与查询', async () => {
    const wrapper = mount(BidOpenUserView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const headOrgSelect = await setSelectValue(wrapper, '请选择', '1')
    expect(headOrgSelect.text()).toContain('是')

    await clickSearch(wrapper)
    expect(auditBidApi.pageBidOpenManApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ isHeadOrg: '1', pageNo: 1 })
    )
    wrapper.unmount()
  })

  it('打开新增弹窗并按旧选人参数拉取员工分页（LI-078 绑定 pageNo）', async () => {
    const wrapper = mount(BidOpenUserView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await wrapper
      .findAll('.toolbar-actions button')
      .find((item) => item.text() === '添加')!
      .trigger('click')
    await flushPromises()

    expect(wrapper.findComponent({ name: 'BidOpenStaffDialog' }).props('modelValue')).toBe(true)
    expect(staffApi.pageStaffApi).toHaveBeenCalledWith(
      expect.objectContaining({
        staffName: '',
        state: 1,
        hasUser: 1,
        deleteMark: 0,
        pageNo: 1,
        pageSize: 5
      })
    )
    wrapper.unmount()
  })

  it('手机号列接入 OaSensitiveText 默认脱敏，点击显隐可查看明文', async () => {
    const wrapper = mount(BidOpenUserView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(wrapper.text()).toContain('138****0001')
    expect(wrapper.text()).not.toContain('13800000001')
    const toggleBtn = wrapper.find('.oa-sensitive-toggle')
    expect(toggleBtn.exists()).toBe(true)
    await toggleBtn.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('13800000001')
    wrapper.unmount()
  })
})

describe('T-0017 视图单测：新增开标人员弹窗（BidOpenStaffDialog，LI-078）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue(page(mockStaffList))
    vi.spyOn(auditBidApi, 'addBidOpenManApi').mockResolvedValue(301)
    mockElMessage()
  })

  /** 挂载并打开弹窗 */
  async function openDialog() {
    const container = createContainer()
    const wrapper = mount(BidOpenStaffDialog, {
      props: { modelValue: false },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()
    return { wrapper, container }
  }

  it('打开时重置表单并拉取员工分页第 1 页', async () => {
    const { wrapper, container } = await openDialog()

    expect(staffApi.pageStaffApi).toHaveBeenCalledWith(
      expect.objectContaining({
        staffName: '',
        state: 1,
        hasUser: 1,
        deleteMark: 0,
        pageNo: 1,
        pageSize: 5
      })
    )
    // 打开即回到「员工信息」页签（弹窗内容 teleport 至 body，经 document.body 断言）
    expect(getDialogEl('新增开标人员').textContent).toContain('员工信息')
    wrapper.unmount()
    container.remove()
  })

  it('弹窗内翻页绑定 pageNo 并重新拉取（LI-078）', async () => {
    const { wrapper, container } = await openDialog()

    wrapper.findComponent({ name: 'OaTable' }).vm.$emit('pagination-change', {
      pageNo: 3,
      pageSize: 5
    })
    await flushPromises()
    expect(staffApi.pageStaffApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 3, pageSize: 5 })
    )
    wrapper.unmount()
    container.remove()
  })

  it('员工信息库查询与重置回传 pageNo 与 staffName', async () => {
    const { wrapper, container } = await openDialog()

    const dialog = getDialogEl('新增开标人员')
    const nameInput = dialog.querySelector<HTMLInputElement>('input[placeholder="请输入姓名"]')
    expect(nameInput).toBeTruthy()
    await new DOMWrapper(nameInput as HTMLInputElement).setValue('张三')
    await new DOMWrapper(getDialogButton(dialog, '查询')).trigger('click')
    await flushPromises()
    expect(staffApi.pageStaffApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ staffName: '张三', pageNo: 1, pageSize: 5 })
    )

    await new DOMWrapper(getDialogButton(dialog, '重置')).trigger('click')
    await flushPromises()
    expect(staffApi.pageStaffApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ staffName: '', pageNo: 1, pageSize: 5 })
    )
    wrapper.unmount()
    container.remove()
  })

  it('是否总公司表单项文案来自常量 text 字段', async () => {
    const { wrapper, container } = await openDialog()

    const formSelect = await setSelectValue(wrapper, '请选择', '0')
    expect(formSelect.text()).toContain('否')
    wrapper.unmount()
    container.remove()
  })

  it('选择员工后保存并 emit saved', async () => {
    const { wrapper, container } = await openDialog()

    const dialog = getDialogEl('新增开标人员')
    const firstRow = dialog.querySelectorAll<HTMLElement>('tbody tr')[0]
    expect(firstRow).toBeTruthy()
    const chooseBtn = Array.from(firstRow.querySelectorAll<HTMLButtonElement>('button')).find(
      (item) => item.textContent?.trim() === '选择'
    )
    expect(chooseBtn).toBeTruthy()
    await new DOMWrapper(chooseBtn as HTMLButtonElement).trigger('click')
    await flushPromises()

    // 选择后回填表单并切回「员工信息」页签
    const staffNameInput = dialog.querySelector<HTMLInputElement>('input[placeholder="请选择"]')
    expect((staffNameInput as HTMLInputElement).value).toBe('张三')

    wrapper.findComponent({ name: 'OaDialog' }).vm.$emit('confirm')
    await flushPromises()
    expect(auditBidApi.addBidOpenManApi).toHaveBeenCalledWith({
      staffId: 11,
      staffName: '张三',
      isHeadOrg: '1'
    })
    expect(ElMessage.success).toHaveBeenCalledWith('保存成功！')
    expect(wrapper.emitted('saved')).toBeTruthy()
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])
    wrapper.unmount()
    container.remove()
  })

  it('员工为空时保存被拦截且弹窗不关闭', async () => {
    const { wrapper, container } = await openDialog()

    wrapper.findComponent({ name: 'OaDialog' }).vm.$emit('confirm')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith('开标人员不能为空')
    expect(auditBidApi.addBidOpenManApi).not.toHaveBeenCalled()
    expect(wrapper.emitted('update:modelValue')).toBeFalsy()
    wrapper.unmount()
    container.remove()
  })
})

describe('T-0017 视图单测：无打印/导出入口回归防护（旧源码 4 页均无打印导出能力）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(auditBidApi, 'pageSysLogApi').mockResolvedValue(page(mockSysLogList))
    vi.spyOn(auditBidApi, 'getLogTypeDictApi').mockResolvedValue(mockLogTypeDict)
    vi.spyOn(auditBidApi, 'listFileOperationRecordApi').mockResolvedValue(
      page(mockFileOperationList)
    )
    vi.spyOn(auditBidApi, 'listFileAccessReqRecordApi').mockResolvedValue(page(mockFileAccessList))
    vi.spyOn(auditBidApi, 'pageBidOpenManApi').mockResolvedValue(page(mockBidOpenList))
  })

  it('SystemLogView 不渲染打印/导出/下载入口', async () => {
    const wrapper = mount(SystemLogView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(wrapper.findAll('button').some((item) => /打印|导出|下载/.test(item.text()))).toBe(false)
    wrapper.unmount()
  })

  it('FileOperationRecordView 不渲染打印/导出/下载入口', async () => {
    const wrapper = mount(FileOperationRecordView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(wrapper.findAll('button').some((item) => /打印|导出|下载/.test(item.text()))).toBe(false)
    wrapper.unmount()
  })

  it('FileAccessReqRecordView 不渲染打印/导出/下载入口', async () => {
    const wrapper = mount(FileAccessReqRecordView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(wrapper.findAll('button').some((item) => /打印|导出|下载/.test(item.text()))).toBe(false)
    wrapper.unmount()
  })

  it('BidOpenUserView 不渲染打印/导出/下载入口', async () => {
    const wrapper = mount(BidOpenUserView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(wrapper.findAll('button').some((item) => /打印|导出|下载/.test(item.text()))).toBe(false)
    wrapper.unmount()
  })
})
