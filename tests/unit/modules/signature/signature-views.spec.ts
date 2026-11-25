/**
 * 电子签章管理模块视图单元测试（任务卡 T-0029；T-0065 适配内联弹窗清零）
 * 覆盖 5 个视图全链路：签章记录查询与关联流程归一化跳转（LI-104-②）、
 * 签章设置开关与基础配置保存（LI-104-③）、印章设置增删改与启停用及关联主体、
 * 签章主体增删与启停用、签章流程管理（列表/详情弹窗/催办/撤销/发起解约，LI-104-②/③）
 * 全部接口经 vi.spyOn mock，不依赖真实后端（D19）
 * T-0065 铁律②：5 处 `:append-to-body="false"` 清零后，OaDialog 默认 teleport 挂载至
 *   document.body，故弹窗相关断言统一面向 document.body / 组件实例，严禁再查 wrapper 内联 DOM
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, DOMWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createWebHashHistory } from 'vue-router'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import { http } from '@/core/http'
import * as signatureApi from '@/api/signature'
import SignRecordView from '@/modules/signature/views/SignRecordView.vue'
import SignSettingView from '@/modules/signature/views/SignSettingView.vue'
import SealSettingView from '@/modules/signature/views/SealSettingView.vue'
import EntitySettingView from '@/modules/signature/views/EntitySettingView.vue'
import SignFlowManageView from '@/modules/signature/views/SignFlowManageView.vue'
import SignFlowDetailDialog from '@/modules/signature/components/SignFlowDetailDialog.vue'
import {
  asDirtyBackendPayload,
  createOaEmptyResultMock,
  mockElMessage,
  mockElMessageBoxConfirm,
  resetPlatformAdaptersForTest,
  setupPlatformTestSpies,
  type PlatformTestSpies
} from '../../../helpers'

/** 分页结果构造（对齐 PageResult 契约 list/total/pageNo/pageSize/pages） */
function page<T>(list: T[], total = list.length) {
  return { list, total, pageNo: 1, pageSize: 10, pages: 1 }
}

/** 标准挂载选项（T-0065：弹窗 teleport 至 document.body，故 attachTo 到 body） */
function mountOptions(extra: { props?: Record<string, string | number | boolean> } = {}) {
  return { attachTo: document.body, global: { plugins: [ElementPlus] }, ...extra }
}

/** 按文案查找视图内按钮 */
function findButtonByText(wrapper: ReturnType<typeof mount>, text: string) {
  return wrapper.findAll('button').find((item) => item.text() === text)
}

/** 点击查询栏「查询」 */
async function clickSearch(wrapper: ReturnType<typeof mount>) {
  await wrapper.find('.search-actions button.el-button--primary').trigger('click')
  await flushPromises()
}

/** 点击查询栏「重置」 */
async function clickReset(wrapper: ReturnType<typeof mount>) {
  const btn = wrapper.findAll('.search-actions button').find((item) => item.text() === '重置')
  if (!btn) throw new Error('未找到重置按钮')
  await btn.trigger('click')
  await flushPromises()
}

/**
 * 取 document.body 中当前打开的弹窗根元素（T-0065 铁律②：ElDialog teleport 目标）
 * 关闭态弹窗不渲染 DOM，同一时刻至多 1 个已挂载弹窗
 */
function findBodyDialog(): HTMLElement {
  const dialogs = Array.from(document.body.querySelectorAll('.el-dialog'))
  expect(dialogs.length, 'document.body 中应存在唯一已挂载弹窗').toBe(1)
  return dialogs[0] as HTMLElement
}

/** 弹窗根元素文本（用于内容断言，杜绝命中 wrapper 主页面文案） */
function bodyDialogText(): string {
  return findBodyDialog().textContent ?? ''
}

/** teleport 弹窗标题（OaDialog 默认 header 插槽渲染 .oa-dialog-heading h2） */
function bodyDialogTitle(): string {
  return (document.body.querySelector('.oa-dialog-heading h2')?.textContent ?? '').trim()
}

/** 在 body 弹窗内按选择器取元素（DOMWrapper，支持 setValue / trigger 等交互） */
function findBodyElement(selector: string): DOMWrapper<Element> {
  const element = findBodyDialog().querySelector(selector)
  expect(element, `弹窗内未找到元素【${selector}】`).toBeTruthy()
  return new DOMWrapper<Element>(element as Element)
}

/** 设置 teleport 弹窗输入框值 */
async function setDialogInput(placeholder: string, value: string) {
  await findBodyElement(`input[placeholder="${placeholder}"]`).setValue(value)
}

/** 点击 teleport 弹窗 footer 按钮 */
async function clickDialogButton(text: string) {
  const buttons = Array.from(findBodyDialog().querySelectorAll('.el-dialog__footer button')).filter(
    (item) => item.textContent?.trim() === text
  )
  expect(buttons.length, `未找到弹窗按钮: ${text}`).toBeGreaterThan(0)
  await new DOMWrapper<Element>(buttons[0]).trigger('click')
}

let platformSpies: PlatformTestSpies

/** 消息与平台适配器 mock（对齐 tests/helpers 强类型测试桩） */
function stubMessages() {
  mockElMessageBoxConfirm('confirm')
  mockElMessage()
  platformSpies = setupPlatformTestSpies()
}

/** 清理上一用例残留的弹窗 DOM 并复位平台适配器 */
beforeEach(() => {
  document.body.innerHTML = ''
})

afterEach(() => {
  resetPlatformAdaptersForTest()
})

/* ------------------------------------------------------------------ */
/* 一、签章记录（LI-104-②/③）                                           */
/* ------------------------------------------------------------------ */

describe('T-0029 视图单测：签章记录（SignRecordView）', () => {
  const signRecordRow = {
    wfInstId: 1001,
    wfId: 820116725460992,
    wfInstName: '工程分包合同流程一',
    createManName: '张三',
    createOrgName: '工程部',
    wfType: '工程分包合同(自营项目)',
    projectName: '某大道项目',
    contractCategoryName: '分包类合同',
    contractName: '分包合同A',
    createTime: '2026-11-01 10:00:00',
    signFileNum: 2,
    originalAttachList: [{ fileId: 501, fileName: '原件A.pdf' }],
    signedAttachList: [{ fileId: 502, fileName: '已签A.pdf' }]
  }

  const routerPushMock = vi.fn()

  /** 挂载（注入真实 router 以便断言 push） */
  function mountView() {
    const router = createRouter({
      history: createWebHashHistory(),
      routes: [{ path: '/', name: 'Root', component: { template: '<div />' } }]
    })
    routerPushMock.mockClear()
    vi.spyOn(router, 'push').mockImplementation(async (target) => {
      routerPushMock(target)
    })
    const wrapper = mount(SignRecordView, {
      attachTo: document.body,
      global: { plugins: [ElementPlus, router] }
    })
    return { wrapper, router }
  }

  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    vi.spyOn(signatureApi, 'pageSignRecordApi').mockResolvedValue(page([signRecordRow]))
    vi.spyOn(signatureApi, 'listOrgApi').mockResolvedValue([{ orgId: 88, orgName: '工程部' }])
    stubMessages()
  })

  it('初始加载按旧契约传参（六个字符串键恒传 + createOrgId/wfId 为 null）', async () => {
    const { wrapper } = mountView()
    await flushPromises()

    expect(signatureApi.pageSignRecordApi).toHaveBeenCalledWith({
      pageNo: 1,
      pageSize: 10,
      createName: '',
      createOrgId: null,
      wfId: null,
      wfInstName: '',
      projectName: '',
      contractCategory: '',
      contractNum: '',
      contractName: '',
      startTime: null,
      endTime: null
    })
    // 机构下拉经 GET /sm/org/listOrg 加载
    expect(signatureApi.listOrgApi).toHaveBeenCalled()
    expect(wrapper.text()).toContain('张三')
    expect(wrapper.text()).toContain('签章文件数量')
    wrapper.unmount()
  })

  it('LI-104-③：翻页后点击查询 pageNo 重置为 1', async () => {
    const { wrapper } = mountView()
    await flushPromises()

    wrapper
      .findComponent({ name: 'OaTable' })
      .vm.$emit('pagination-change', { pageNo: 2, pageSize: 10 })
    await flushPromises()
    expect(signatureApi.pageSignRecordApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 2 })
    )

    await clickSearch(wrapper)
    expect(signatureApi.pageSignRecordApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 1 })
    )
    wrapper.unmount()
  })

  it('重置：恢复默认查询参数并回第 1 页', async () => {
    const { wrapper } = mountView()
    await flushPromises()

    await wrapper.find('input[placeholder="签章申请人"]').setValue('张三')
    await clickSearch(wrapper)
    expect(signatureApi.pageSignRecordApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ createName: '张三' })
    )

    await clickReset(wrapper)
    expect(signatureApi.pageSignRecordApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ createName: '', pageNo: 1, startTime: null, endTime: null })
    )
    wrapper.unmount()
  })

  it('LI-104-②：点击关联流程名称按归一化路径 push（无 # 前缀）', async () => {
    const { wrapper } = mountView()
    await flushPromises()

    await wrapper.findAll('tbody .el-link')[0].trigger('click')
    await flushPromises()

    expect(routerPushMock).toHaveBeenCalledWith('/flow/contractCachetApplyNew?wfInstId=1001')
    wrapper.unmount()
  })

  it('LI-104-②：wfId 无匹配映射时不跳转（旧代码会 push 数字路径落入 404）', async () => {
    vi.spyOn(signatureApi, 'pageSignRecordApi').mockResolvedValue(
      page([{ ...signRecordRow, wfId: 999, wfInstId: 1002 }])
    )
    const { wrapper } = mountView()
    await flushPromises()

    await wrapper.findAll('tbody .el-link')[0].trigger('click')
    await flushPromises()

    expect(routerPushMock).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('查看原件列表：弹窗渲染文件名，预览经平台文件适配器收口（无 token 参数）', async () => {
    const { wrapper } = mountView()
    await flushPromises()

    // 表格内 el-link 顺序：关联流程名称、原件查看、已签章文件查看
    await wrapper.findAll('tbody .el-link')[1].trigger('click')
    await flushPromises()
    // T-0065 铁律②：弹窗 teleport 至 document.body，断言面向 body 弹窗
    expect(bodyDialogText()).toContain('原件A.pdf')

    await findBodyElement('.el-dialog__body .el-button').trigger('click')
    await flushPromises()
    expect(platformSpies.file.openProtectedFilePreview).toHaveBeenCalledTimes(1)
    const callArg = platformSpies.file.openProtectedFilePreview.mock.calls[0][0]
    expect(callArg).toMatchObject({ fileId: 501, mode: 'preview' })
    expect('token' in callArg).toBe(false)
    wrapper.unmount()
  })

  it('查看已签署文件列表：下载经平台文件适配器收口', async () => {
    const { wrapper } = mountView()
    await flushPromises()

    await wrapper.findAll('tbody .el-link')[2].trigger('click')
    await flushPromises()
    expect(bodyDialogText()).toContain('已签A.pdf')

    const buttons = findBodyDialog().querySelectorAll('.el-dialog__body .el-button')
    await new DOMWrapper<Element>(buttons[1]).trigger('click')
    await flushPromises()
    expect(platformSpies.file.openProtectedFilePreview).toHaveBeenCalledTimes(1)
    expect(platformSpies.file.openProtectedFilePreview).toHaveBeenCalledWith({
      fileId: 502,
      mode: 'download'
    })
    wrapper.unmount()
  })

  it('W3-05 P1-2：原件与已签章文件两核心下载列固定右侧（fixed="right"）', async () => {
    const { wrapper } = mountView()
    await flushPromises()

    const columns = wrapper.findAllComponents({ name: 'ElTableColumn' })
    const originalCol = columns.find((col) => col.props('label') === '原件')
    const signedCol = columns.find((col) => col.props('label') === '已签章文件')
    expect(originalCol?.props('fixed')).toBe('right')
    expect(signedCol?.props('fixed')).toBe('right')
    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ */
/* 二、签章设置（LI-104-③）                                             */
/* ------------------------------------------------------------------ */

describe('T-0029 视图单测：签章设置（SignSettingView，LI-104-③）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    vi.spyOn(signatureApi, 'getEsignEnableStatusApi').mockResolvedValue(true)
    vi.spyOn(signatureApi, 'getEsignSettingInfoApi').mockResolvedValue({ signingEntity: '甲公司' })
    vi.spyOn(signatureApi, 'switchEsignEnableStatusApi').mockResolvedValue(
      createOaEmptyResultMock()
    )
    vi.spyOn(signatureApi, 'updateEsignBaseSettingApi').mockResolvedValue(createOaEmptyResultMock())
    stubMessages()
  })

  it('初始化并行拉取启用状态与设置信息，启用态展示基础设置表单', async () => {
    const wrapper = mount(SignSettingView, mountOptions())
    await flushPromises()

    expect(signatureApi.getEsignEnableStatusApi).toHaveBeenCalled()
    expect(signatureApi.getEsignSettingInfoApi).toHaveBeenCalled()
    expect(wrapper.find('.el-switch').classes()).toContain('is-checked')
    expect(wrapper.text()).toContain('停用线上签章')
    expect(wrapper.text()).toContain('易签宝应用ID：')
    expect(wrapper.text()).toContain('易签宝企业ID：')
    wrapper.unmount()
  })

  it('停用态不展示基础设置表单主体', async () => {
    vi.spyOn(signatureApi, 'getEsignEnableStatusApi').mockResolvedValue(false)
    const wrapper = mount(SignSettingView, mountOptions())
    await flushPromises()

    expect(wrapper.find('.el-switch').classes()).not.toContain('is-checked')
    expect(wrapper.text()).toContain('启用线上签章')
    expect(wrapper.text()).not.toContain('易签宝应用ID：')
    wrapper.unmount()
  })

  it('LI-104-③：开关切换仅在后端返回成功后才更新状态', async () => {
    const wrapper = mount(SignSettingView, mountOptions())
    await flushPromises()

    await wrapper.find('.el-switch').trigger('click')
    await flushPromises()

    expect(signatureApi.switchEsignEnableStatusApi).toHaveBeenCalled()
    expect(wrapper.find('.el-switch').classes()).not.toContain('is-checked')
    expect(wrapper.text()).toContain('启用线上签章')
    wrapper.unmount()
  })

  it('LI-104-③：开关切换失败时保持原状态（旧版 v-model 即时翻转不同步）', async () => {
    vi.spyOn(signatureApi, 'switchEsignEnableStatusApi').mockRejectedValue(new Error('网络异常'))
    const wrapper = mount(SignSettingView, mountOptions())
    await flushPromises()

    await wrapper.find('.el-switch').trigger('click')
    await flushPromises()

    expect(signatureApi.switchEsignEnableStatusApi).toHaveBeenCalled()
    expect(wrapper.find('.el-switch').classes()).toContain('is-checked')
    expect(wrapper.text()).toContain('停用线上签章')
    wrapper.unmount()
  })

  it('基础设置 修改→保存：按旧契约单键提交并清空字段退出编辑', async () => {
    const wrapper = mount(SignSettingView, mountOptions())
    await flushPromises()

    // 第一个字段（易签宝应用ID）进入编辑态
    await wrapper.findAll('.setting-row button')[0].trigger('click')
    await flushPromises()
    expect(wrapper.findAll('.setting-row button')[0].text()).toBe('保存')

    await wrapper.find('.setting-input input').setValue('app-123')
    await wrapper.findAll('.setting-row button')[0].trigger('click')
    await flushPromises()

    expect(signatureApi.updateEsignBaseSettingApi).toHaveBeenCalledWith({ eSignAppId: 'app-123' })
    // 保存后清空字段并退出编辑（复刻旧 eSignAppIdEditFinish）
    expect((wrapper.find('.setting-input input').element as HTMLInputElement).value).toBe('')
    expect(wrapper.findAll('.setting-row button')[0].text()).toBe('修改')
    wrapper.unmount()
  })

  it('W3-05 P1-1/P1-4：基础设置表单 label-width="180px" 防断行撞车，保存按钮为 primary', async () => {
    const wrapper = mount(SignSettingView, mountOptions())
    await flushPromises()

    expect(wrapper.findComponent({ name: 'ElForm' }).props('labelWidth')).toBe('180px')
    await wrapper.findAll('.setting-row button')[0].trigger('click')
    await flushPromises()

    const saveBtn = wrapper.findAll('.setting-row button')[0]
    expect(saveBtn.text()).toBe('保存')
    expect(saveBtn.classes()).toContain('el-button--primary')
    expect(saveBtn.classes()).not.toContain('el-button--success')
    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ */
/* 三、印章设置（LI-104-③）                                             */
/* ------------------------------------------------------------------ */

describe('T-0029 视图单测：印章设置（SealSettingView，LI-104-③）', () => {
  const sealRow = {
    seqId: 7001,
    sealCode: 'SEAL-001',
    sealName: '甲公司公章',
    sealType: 101,
    ownershipOfSeal: '甲公司',
    relevanceEntity: 9001,
    relevanceEntityName: '甲公司',
    remark: '备案章',
    createManName: '管理员',
    state: 1
  }
  const disabledSealRow = {
    ...sealRow,
    seqId: 7002,
    sealName: '乙公司法人章',
    state: 0,
    sealType: 201
  }

  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    vi.spyOn(signatureApi, 'pageSealSettingApi').mockResolvedValue(page([sealRow, disabledSealRow]))
    vi.spyOn(signatureApi, 'saveSealApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(signatureApi, 'updateSealApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(signatureApi, 'disableSealApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(signatureApi, 'enableSealApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(signatureApi, 'deleteSealApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(signatureApi, 'pageEntitySettingApi').mockResolvedValue(
      page([{ seqId: 9001, orgName: '甲公司', transactorName: '张三', state: 1 }])
    )
    stubMessages()
  })

  it('初始加载按旧契约传参（pageNo/pageSize/sealCode/sealName/sealType/ownershipOfSeal/state）', async () => {
    const wrapper = mount(SealSettingView, mountOptions())
    await flushPromises()

    expect(signatureApi.pageSealSettingApi).toHaveBeenCalledWith({
      pageNo: 1,
      pageSize: 10,
      sealCode: '',
      sealName: '',
      sealType: '',
      ownershipOfSeal: '',
      state: ''
    })
    // 印章类别经纯函数映射展示
    expect(wrapper.text()).toContain('企业-公章')
    expect(wrapper.text()).toContain('法人章')
    expect(wrapper.text()).toContain('已启用')
    expect(wrapper.text()).toContain('已停用')
    wrapper.unmount()
  })

  it('LI-104-③：翻页后点击查询 pageNo 重置为 1', async () => {
    const wrapper = mount(SealSettingView, mountOptions())
    await flushPromises()

    wrapper
      .findComponent({ name: 'OaTable' })
      .vm.$emit('pagination-change', { pageNo: 2, pageSize: 10 })
    await flushPromises()
    expect(signatureApi.pageSealSettingApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 2 })
    )

    await clickSearch(wrapper)
    expect(signatureApi.pageSealSettingApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 1 })
    )
    wrapper.unmount()
  })

  it('新增印章：编号为空被纯函数校验拦截，不提交不关窗', async () => {
    const wrapper = mount(SealSettingView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '添加')!.trigger('click')
    await flushPromises()
    const dialog = wrapper.findComponent({ name: 'SealSettingDialog' })
    expect(dialog.props('modelValue')).toBe(true)

    await setDialogInput('请填入印章名称', '甲公司公章')
    await clickDialogButton('确定')

    expect(signatureApi.saveSealApi).not.toHaveBeenCalled()
    expect(ElMessage.warning).toHaveBeenCalledWith('请填入印章编号')
    expect(dialog.props('modelValue')).toBe(true)
    wrapper.unmount()
  })

  it('新增印章：必填齐备按六字段提交，成功后关窗并刷新', async () => {
    const wrapper = mount(SealSettingView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '添加')!.trigger('click')
    await flushPromises()
    await setDialogInput('请填入印章编号', 'SEAL-002')
    await setDialogInput('请填入印章名称', '测试章')
    await setDialogInput('请填入印章所属公司/项目', '甲公司')
    await clickDialogButton('确定')
    await flushPromises()

    expect(signatureApi.saveSealApi).toHaveBeenCalledWith({
      sealCode: 'SEAL-002',
      sealName: '测试章',
      sealType: '',
      ownershipOfSeal: '甲公司',
      relevanceEntity: null,
      remark: ''
    })
    expect(ElMessage.success).toHaveBeenCalledWith('新建印章信息成功!')
    expect(wrapper.findComponent({ name: 'SealSettingDialog' }).props('modelValue')).toBe(false)
    // 保存成功后刷新列表
    expect(signatureApi.pageSealSettingApi).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })

  it('编辑印章：整行回填并按 seqId 走 save 分流更新', async () => {
    const wrapper = mount(SealSettingView, mountOptions())
    await flushPromises()

    const rowButtons = wrapper.findAll('.row-actions button')
    await rowButtons[0].trigger('click') // 编辑
    await flushPromises()

    const dialog = wrapper.findComponent({ name: 'SealSettingDialog' })
    expect(dialog.props('modelValue')).toBe(true)
    expect(dialog.props('seal')).toEqual(sealRow)
    // T-0065 铁律②：弹窗 teleport 至 document.body，回填值断言面向 body 弹窗
    expect(
      (findBodyElement('input[placeholder="请填入印章编号"]').element as HTMLInputElement).value
    ).toBe('SEAL-001')

    await clickDialogButton('确定')
    await flushPromises()
    expect(signatureApi.saveSealApi).toHaveBeenCalledWith(
      expect.objectContaining({ seqId: 7001, sealCode: 'SEAL-001', sealName: '甲公司公章' })
    )
    expect(ElMessage.success).toHaveBeenCalledWith('印章信息修改成功!')
    wrapper.unmount()
  })

  it('停用：确认后按旧契约调裸 id 接口并刷新（LI-104-③ 失败不翻转）', async () => {
    const wrapper = mount(SealSettingView, mountOptions())
    await flushPromises()

    const rowButtons = wrapper.findAll('.row-actions button')
    // 第一行（state=1）操作按钮：编辑/关联签章主体/停用/删除
    await rowButtons[2].trigger('click')
    await flushPromises()

    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认要停用该印章嘛?',
      '提示',
      expect.anything()
    )
    expect(signatureApi.disableSealApi).toHaveBeenCalledWith(7001)
    expect(signatureApi.pageSealSettingApi).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })

  it('启用：确认后调裸 id 接口并刷新', async () => {
    const wrapper = mount(SealSettingView, mountOptions())
    await flushPromises()

    // 第二行（state=0）操作按钮：编辑/关联签章主体/启用/删除
    const secondRowButtons = wrapper.findAll('.el-table__row')[1].findAll('.row-actions button')
    await secondRowButtons[2].trigger('click')
    await flushPromises()

    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认要启用该印章嘛?',
      '提示',
      expect.anything()
    )
    expect(signatureApi.enableSealApi).toHaveBeenCalledWith(7002)
    expect(signatureApi.pageSealSettingApi).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })

  it('删除：确认后调裸 id 接口并刷新', async () => {
    const wrapper = mount(SealSettingView, mountOptions())
    await flushPromises()

    const rowButtons = wrapper.findAll('.row-actions button')
    await rowButtons[3].trigger('click')
    await flushPromises()

    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认要删除该印章信息嘛？',
      '提示',
      expect.anything()
    )
    expect(signatureApi.deleteSealApi).toHaveBeenCalledWith(7001)
    expect(signatureApi.pageSealSettingApi).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })

  it('LI-104-③：停用接口失败时保持原状态（不刷新、无成功提示）', async () => {
    vi.spyOn(signatureApi, 'disableSealApi').mockRejectedValue(new Error('网络异常'))
    const wrapper = mount(SealSettingView, mountOptions())
    await flushPromises()

    const rowButtons = wrapper.findAll('.row-actions button')
    await rowButtons[2].trigger('click')
    await flushPromises()

    expect(signatureApi.disableSealApi).toHaveBeenCalledWith(7001)
    // 失败不刷新列表（行状态保持原样）
    expect(signatureApi.pageSealSettingApi).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('关联签章主体：选择弹窗选中行后按主键+变更字段更新并提示', async () => {
    const wrapper = mount(SealSettingView, mountOptions())
    await flushPromises()

    const rowButtons = wrapper.findAll('.row-actions button')
    await rowButtons[1].trigger('click') // 关联签章主体
    await flushPromises()

    // 弹窗加载主体列表（对齐旧内嵌 EntitySetting 的 pageList 参数）
    expect(signatureApi.pageEntitySettingApi).toHaveBeenCalledWith({ pageNo: 1, pageSize: 10 })

    // T-0065 铁律②：选人弹窗 teleport 至 document.body，radio 与确定按钮均面向 body 断言
    await findBodyElement('.el-radio').trigger('click')
    await flushPromises()
    await clickDialogButton('确定')
    await flushPromises()

    expect(signatureApi.updateSealApi).toHaveBeenCalledWith({ seqId: 7001, relevanceEntity: 9001 })
    expect(ElMessage.success).toHaveBeenCalledWith('添加关联主体成功!')
    expect(signatureApi.pageSealSettingApi).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })

  it('印章弹窗标题按主键区分「添加印章/编辑印章」（LI-107 仅裁定主体弹窗标题口径）', async () => {
    const wrapper = mount(SealSettingView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '添加')!.trigger('click')
    await flushPromises()
    expect(bodyDialogTitle()).toBe('添加印章')
    wrapper.unmount()
  })

  it('T-0065 铁律④：state 为空串时停用/启用按钮均不渲染（旧 v-else 误显可点击「启用」）', async () => {
    vi.spyOn(signatureApi, 'pageSealSettingApi').mockResolvedValue(
      page([{ ...sealRow, seqId: 7003, state: '' }])
    )
    const wrapper = mount(SealSettingView, mountOptions())
    await flushPromises()

    const buttons = wrapper.findAll('.row-actions button').map((item) => item.text())
    expect(buttons).toEqual(['编辑', '关联签章主体', '删除'])
    wrapper.unmount()
  })

  it('T-0065 铁律④：关联主体印章行 seqId 为空串时确认不发起更新（空串不进后端 Long 字段）', async () => {
    vi.spyOn(signatureApi, 'pageSealSettingApi').mockResolvedValue(
      page([{ ...sealRow, seqId: '' }])
    )
    const wrapper = mount(SealSettingView, mountOptions())
    await flushPromises()

    const rowButtons = wrapper.findAll('.row-actions button')
    await rowButtons[1].trigger('click') // 关联签章主体
    await flushPromises()
    await findBodyElement('.el-radio').trigger('click')
    await flushPromises()
    await clickDialogButton('确定')
    await flushPromises()

    expect(signatureApi.updateSealApi).not.toHaveBeenCalled()
    expect(ElMessage.success).not.toHaveBeenCalledWith('添加关联主体成功!')
    wrapper.unmount()
  })

  it('W3-05 P1-2/P1-4：添加主按钮为 primary，操作列加宽至 260px 且固定右侧', async () => {
    const wrapper = mount(SealSettingView, mountOptions())
    await flushPromises()

    const addBtn = findButtonByText(wrapper, '添加')
    expect(addBtn?.classes()).toContain('el-button--primary')
    expect(addBtn?.classes()).not.toContain('el-button--success')

    const actionCol = wrapper
      .findAllComponents({ name: 'ElTableColumn' })
      .find((col) => col.props('label') === '操作')
    expect(actionCol?.props('width')).toBe('260')
    expect(actionCol?.props('fixed')).toBe('right')
    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ */
/* 四、签章主体设置                                                     */
/* ------------------------------------------------------------------ */

describe('T-0029 视图单测：签章主体设置（EntitySettingView）', () => {
  const entityRow = {
    seqId: 8001,
    orgId: 'org-1',
    orgName: '甲公司',
    transactorName: '张三',
    transactorPhone: '13800138000',
    remark: '备注',
    entryManName: '管理员',
    state: 1
  }
  const disabledEntityRow = { ...entityRow, seqId: 8002, orgName: '乙公司', state: 0 }

  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    vi.spyOn(signatureApi, 'pageEntitySettingApi').mockResolvedValue(
      page([entityRow, disabledEntityRow])
    )
    vi.spyOn(signatureApi, 'saveEntityApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(signatureApi, 'disableEntityApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(signatureApi, 'enableEntityApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(signatureApi, 'deleteEntityApi').mockResolvedValue(createOaEmptyResultMock())
    stubMessages()
  })

  it('初始加载按旧契约传参（仅 pageNo/pageSize）', async () => {
    const wrapper = mount(EntitySettingView, mountOptions())
    await flushPromises()

    expect(signatureApi.pageEntitySettingApi).toHaveBeenCalledWith({ pageNo: 1, pageSize: 10 })
    expect(wrapper.text()).toContain('甲公司')
    expect(wrapper.text()).toContain('13800138000')
    wrapper.unmount()
  })

  it('新增主体：主体名称为空被校验拦截', async () => {
    const wrapper = mount(EntitySettingView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '添加')!.trigger('click')
    await flushPromises()
    await clickDialogButton('确定')

    expect(signatureApi.saveEntityApi).not.toHaveBeenCalled()
    expect(ElMessage.warning).toHaveBeenCalledWith('请输入主体名称')
    wrapper.unmount()
  })

  it('新增主体：必填齐备按五字段提交并刷新', async () => {
    const wrapper = mount(EntitySettingView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '添加')!.trigger('click')
    await flushPromises()
    await setDialogInput('请输入账号ID 选填', 'org-2')
    await setDialogInput('请输入主体名称 必填', '丙公司')
    await setDialogInput('请输入经办人姓名 必填', '李四')
    await setDialogInput('请输入经办人电话 必填', '13900139000')
    await clickDialogButton('确定')
    await flushPromises()

    expect(signatureApi.saveEntityApi).toHaveBeenCalledWith({
      orgId: 'org-2',
      orgName: '丙公司',
      transactorName: '李四',
      transactorPhone: '13900139000',
      remark: ''
    })
    expect(ElMessage.success).toHaveBeenCalledWith('新建签章主体信息成功!')
    expect(signatureApi.pageEntitySettingApi).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })

  it('编辑主体：整行回填并按 seqId 提交', async () => {
    const wrapper = mount(EntitySettingView, mountOptions())
    await flushPromises()

    const rowButtons = wrapper.findAll('.row-actions button')
    await rowButtons[0].trigger('click') // 编辑
    await flushPromises()

    const dialog = wrapper.findComponent({ name: 'EntitySettingDialog' })
    expect(dialog.props('modelValue')).toBe(true)
    expect(dialog.props('entity')).toEqual(entityRow)

    await clickDialogButton('确定')
    await flushPromises()
    expect(signatureApi.saveEntityApi).toHaveBeenCalledWith(
      expect.objectContaining({ seqId: 8001, orgName: '甲公司' })
    )
    expect(ElMessage.success).toHaveBeenCalledWith('签章主体信息修改成功!')
    wrapper.unmount()
  })

  it('停用/启用/删除：确认后按旧契约调裸 id 接口并刷新', async () => {
    const wrapper = mount(EntitySettingView, mountOptions())
    await flushPromises()

    // 每行操作按钮共 3 个：编辑、停用/启用、删除
    // 第一行（state=1）：停用
    await wrapper.findAll('.row-actions button')[1].trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认要停用该签章主体嘛?',
      '提示',
      expect.anything()
    )
    expect(signatureApi.disableEntityApi).toHaveBeenCalledWith(8001)

    // 第二行（state=0）：启用
    const secondRowButtons = wrapper.findAll('.el-table__row')[1].findAll('.row-actions button')
    await secondRowButtons[1].trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认要启用该签章主体嘛?',
      '提示',
      expect.anything()
    )
    expect(signatureApi.enableEntityApi).toHaveBeenCalledWith(8002)

    // 第一行：删除
    await wrapper.findAll('.row-actions button')[2].trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认要删除该签章主体嘛？',
      '提示',
      expect.anything()
    )
    expect(signatureApi.deleteEntityApi).toHaveBeenCalledWith(8001)
    wrapper.unmount()
  })

  it('LI-104-③：停用接口失败时保持原状态（不刷新）', async () => {
    vi.spyOn(signatureApi, 'disableEntityApi').mockRejectedValue(new Error('网络异常'))
    const wrapper = mount(EntitySettingView, mountOptions())
    await flushPromises()

    await wrapper.findAll('.row-actions button')[1].trigger('click')
    await flushPromises()

    expect(signatureApi.disableEntityApi).toHaveBeenCalledWith(8001)
    expect(signatureApi.pageEntitySettingApi).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('T-0065 铁律④：state 为空串时停用/启用按钮均不渲染（旧 v-else 误显可点击「启用」）', async () => {
    vi.spyOn(signatureApi, 'pageEntitySettingApi').mockResolvedValue(
      page([{ ...entityRow, seqId: 8003, state: '' }])
    )
    const wrapper = mount(EntitySettingView, mountOptions())
    await flushPromises()

    const buttons = wrapper.findAll('.row-actions button').map((item) => item.text())
    expect(buttons).toEqual(['编辑', '删除'])
    wrapper.unmount()
  })

  it('LI-107 裁定：新增态弹窗标题为「新增签章主体」（严禁误写为「新增印章」）', async () => {
    const wrapper = mount(EntitySettingView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '添加')!.trigger('click')
    await flushPromises()
    expect(bodyDialogTitle()).toBe('新增签章主体')
    wrapper.unmount()
  })

  it('编辑态弹窗标题保持「编辑签章主体」', async () => {
    const wrapper = mount(EntitySettingView, mountOptions())
    await flushPromises()

    await wrapper.findAll('.row-actions button')[0].trigger('click') // 编辑
    await flushPromises()
    expect(bodyDialogTitle()).toBe('编辑签章主体')
    wrapper.unmount()
  })

  it('W3-05 P1-4：添加主按钮统一使用 primary 澄空主色', async () => {
    const wrapper = mount(EntitySettingView, mountOptions())
    await flushPromises()

    const addBtn = findButtonByText(wrapper, '添加')
    expect(addBtn?.classes()).toContain('el-button--primary')
    expect(addBtn?.classes()).not.toContain('el-button--success')
    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ */
/* 五、签章流程管理（LI-104-②/③）                                       */
/* ------------------------------------------------------------------ */

describe('T-0029 视图单测：签章流程管理（SignFlowManageView）', () => {
  const signingFlow = {
    flowId: 'flow-1',
    flowTitle: '工程分包合同签署',
    flowType: '工程分包合同',
    flowStatus: 1,
    flowStatusStr: '签署中',
    orgInitiatorName: '宏发路桥集团有限公司名称非常长需要截断',
    flowStartTime: '2026-11-01 09:00:00',
    flowEndTime: '/',
    wfId: 820116725460992,
    wfInstId: 1001,
    wfInstName: '工程分包合同流程一'
  }
  const finishedFlow = {
    ...signingFlow,
    flowId: 'flow-2',
    flowTitle: '采购合同签署',
    flowStatus: 2,
    flowStatusStr: '已完成'
  }
  const signFlowDetail = {
    signFlowTitle: '工程分包合同签署',
    initiatorOrgName: '宏发路桥',
    flowCreateManName: '张三',
    rescissionStatus: '未解约',
    signFlowStatus: 1,
    signFlowDescription: '签署中',
    signFlowExpireTimeStr: '2026-11-30 23:59:59',
    signFlowStartTimeStr: '2026-11-01 09:00:00',
    signFlowFinishTimeStr: '/',
    projectName: '某大道项目',
    wfId: 820116725460992,
    wfInstId: 1001,
    wfInstName: '工程分包合同流程一',
    signers: [
      {
        signOrder: 1,
        psnName: '张三',
        accountMobile: '13800138000',
        orgName: '宏发路桥',
        signStatusDesc: '已签署',
        statusUpdateTimeStr: '2026-11-02 10:00:00'
      }
    ],
    originalAttachList: [{ fileId: 601, fileName: '合同原件.pdf' }],
    signedAttachList: [{ fileId: 602, fileName: '合同已签.pdf' }]
  }

  /** 构造默认查询的毫秒期望值（与 buildSignFlowListParams 同一时钟口径） */
  function expectedDefaultParams() {
    const now = new Date()
    const year = now.getFullYear()
    const month = String(now.getMonth() + 1).padStart(2, '0')
    const day = String(now.getDate()).padStart(2, '0')
    const to = new Date(`${year}-${month}-${day}`)
    to.setHours(23, 59, 0, 0)
    return {
      pageNo: 1,
      pageSize: 10,
      signFlowStatus: [1, 2, 3, 5, 7],
      signFlowStartTimeFrom: new Date(`${year}-${month}-01`).getTime(),
      signFlowStartTimeTo: to.getTime(),
      signFlowFinishTimeFrom: '',
      signFlowFinishTimeTo: '',
      initiatorOrgId: ''
    }
  }

  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    vi.spyOn(signatureApi, 'pageSignFlowApi').mockResolvedValue(page([signingFlow, finishedFlow]))
    vi.spyOn(signatureApi, 'getSignFlowDetailApi').mockResolvedValue(signFlowDetail)
    vi.spyOn(signatureApi, 'urgeSignFlowApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(signatureApi, 'revokeSignFlowApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(signatureApi, 'initiateSignRescissionApi').mockResolvedValue({
      code: 0,
      data: { rescissionUrl: 'https://e-sign.example/rescission/flow-2' }
    })
    stubMessages()
  })

  it('初始加载按旧契约传参（默认五状态 + 当月 1 日至当天毫秒时间戳）', async () => {
    const wrapper = mount(SignFlowManageView, mountOptions())
    await flushPromises()

    expect(signatureApi.pageSignFlowApi).toHaveBeenCalledWith(expectedDefaultParams())
    expect(wrapper.text()).toContain('签署中')
    expect(wrapper.text()).toContain('已完成')
    wrapper.unmount()
  })

  it('LI-104-③：点击搜索 pageNo 重置为 1', async () => {
    const wrapper = mount(SignFlowManageView, mountOptions())
    await flushPromises()

    wrapper
      .findComponent({ name: 'OaTable' })
      .vm.$emit('pagination-change', { pageNo: 3, pageSize: 10 })
    await flushPromises()
    expect(signatureApi.pageSignFlowApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 3 })
    )

    await clickSearch(wrapper)
    expect(signatureApi.pageSignFlowApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 1 })
    )
    wrapper.unmount()
  })

  it('W3-05 P2-2：点击重置按钮恢复默认五状态、当月时间范围与第 1 页并重新查询', async () => {
    const wrapper = mount(SignFlowManageView, mountOptions())
    await flushPromises()

    // 修改筛选态：取消勾选「签署中」、翻到第 2 页并设置自定义时间范围
    const checkboxGroup = wrapper.findComponent({ name: 'ElCheckboxGroup' })
    checkboxGroup.vm.$emit('update:modelValue', [2])
    const datePickers = wrapper.findAllComponents({ name: 'ElDatePicker' })
    datePickers[0].vm.$emit('update:modelValue', '2025-01-01')
    datePickers[1].vm.$emit('update:modelValue', '2025-01-31')
    datePickers[2].vm.$emit('update:modelValue', '2025-01-10 08:00:00')
    datePickers[3].vm.$emit('update:modelValue', '2025-01-20 18:00:00')
    wrapper
      .findComponent({ name: 'OaTable' })
      .vm.$emit('pagination-change', { pageNo: 2, pageSize: 20 })
    await flushPromises()

    expect(signatureApi.pageSignFlowApi).toHaveBeenLastCalledWith(
      expect.objectContaining({
        pageNo: 2,
        pageSize: 20,
        signFlowStatus: [2],
        signFlowStartTimeFrom: new Date('2025-01-01').getTime()
      })
    )

    // 点击查询栏「重置」按钮：恢复默认五状态与当月 1 日至当天并立即重查
    await clickReset(wrapper)
    expect(signatureApi.pageSignFlowApi).toHaveBeenLastCalledWith(expectedDefaultParams())
    wrapper.unmount()
  })

  it('查看详情：弹窗渲染流程信息、签署人与附件', async () => {
    const wrapper = mount(SignFlowManageView, mountOptions())
    await flushPromises()

    await wrapper.findAll('tbody .el-link')[0].trigger('click') // 查看
    await flushPromises()

    expect(signatureApi.getSignFlowDetailApi).toHaveBeenCalledWith('flow-1')
    const dialog = wrapper.findComponent({ name: 'SignFlowDetailDialog' })
    expect(dialog.props('modelValue')).toBe(true)
    // T-0065 铁律②：详情弹窗 teleport 至 document.body，内容断言面向 body 弹窗
    expect(bodyDialogText()).toContain('工程分包合同签署')
    expect(bodyDialogText()).toContain('签署方')
    expect(bodyDialogText()).toContain('13800138000')
    expect(bodyDialogText()).toContain('原件：合同原件.pdf')
    expect(bodyDialogText()).toContain('已签章附件：合同已签.pdf')
    wrapper.unmount()
  })

  it('催办：确认后调接口、提示成功并延迟 1s 刷新', async () => {
    vi.useFakeTimers()
    try {
      const wrapper = mount(SignFlowManageView, mountOptions())
      await flushPromises()

      // 第一行（签署中）操作链接：查看/催签/撤销
      await wrapper.findAll('tbody .el-link')[1].trigger('click')
      await flushPromises()

      expect(ElMessageBox.confirm).toHaveBeenCalledWith(
        '您确认要向该条流程签署方发送催签短信么？',
        '提示',
        expect.anything()
      )
      expect(signatureApi.urgeSignFlowApi).toHaveBeenCalledWith('flow-1')
      expect(ElMessage.success).toHaveBeenCalledWith('催签成功')

      await vi.advanceTimersByTimeAsync(1000)
      await flushPromises()
      expect(signatureApi.pageSignFlowApi).toHaveBeenCalledTimes(2)
      wrapper.unmount()
    } finally {
      vi.useRealTimers()
    }
  })

  it('撤销：确认后调接口、提示成功并延迟 1s 刷新', async () => {
    vi.useFakeTimers()
    try {
      const wrapper = mount(SignFlowManageView, mountOptions())
      await flushPromises()

      await wrapper.findAll('tbody .el-link')[2].trigger('click') // 撤销
      await flushPromises()

      expect(ElMessageBox.confirm).toHaveBeenCalledWith(
        '您确认要撤销该条签署流程么？',
        '提示',
        expect.anything()
      )
      expect(signatureApi.revokeSignFlowApi).toHaveBeenCalledWith('flow-1')
      expect(ElMessage.success).toHaveBeenCalledWith('撤销成功')

      await vi.advanceTimersByTimeAsync(1000)
      await flushPromises()
      expect(signatureApi.pageSignFlowApi).toHaveBeenCalledTimes(2)
      wrapper.unmount()
    } finally {
      vi.useRealTimers()
    }
  })

  it('发起解约：确认后调接口并经平台 openExternalUrl 打开解约签署地址', async () => {
    const wrapper = mount(SignFlowManageView, mountOptions())
    await flushPromises()

    // 第二行（已完成）操作链接：查看/解约
    const secondRowLinks = wrapper.findAll('.el-table__row')[1].findAll('.el-link')
    await secondRowLinks[1].trigger('click')
    await flushPromises()

    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认要解约该条合同么？ 确认后将为您跳转至e签宝平台签署解约协议。',
      '提示',
      expect.anything()
    )
    expect(signatureApi.initiateSignRescissionApi).toHaveBeenCalledWith('flow-2')
    expect(platformSpies.navigation.openExternalUrl).toHaveBeenCalledWith(
      'https://e-sign.example/rescission/flow-2'
    )
    wrapper.unmount()
  })

  it('发起解约：接口未返回解约地址时触发警告且不调用外链出口', async () => {
    vi.spyOn(signatureApi, 'initiateSignRescissionApi').mockResolvedValueOnce({
      code: 0,
      data: { rescissionUrl: '' }
    })
    const wrapper = mount(SignFlowManageView, mountOptions())
    await flushPromises()

    const secondRowLinks = wrapper.findAll('.el-table__row')[1].findAll('.el-link')
    await secondRowLinks[1].trigger('click')
    await flushPromises()

    expect(ElMessage.warning).toHaveBeenCalledWith('未获取到解约签署地址，请稍后重试')
    expect(platformSpies.navigation.openExternalUrl).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('LI-104-②：详情弹窗关联 OA 流程链接经平台 openAppRoute 归一化打开，附件预览/下载走平台文件适配器', async () => {
    const router = createRouter({
      history: createWebHashHistory(),
      routes: [{ path: '/', name: 'Root', component: { template: '<div />' } }]
    })
    const wrapper = mount(SignFlowManageView, {
      attachTo: document.body,
      global: { plugins: [ElementPlus, router] }
    })
    await flushPromises()

    await wrapper.findAll('tbody .el-link')[0].trigger('click') // 查看
    await flushPromises()
    // 详情弹窗内「关联OA流程」链接（T-0065 铁律②：弹窗 teleport 至 document.body）
    const flowLink = findBodyElement('.el-link')
    await flowLink.trigger('click')
    await flushPromises()

    expect(platformSpies.navigation.openAppRoute).toHaveBeenCalledWith(
      '/flow/contractCachetApplyNew?wfInstId=1001',
      { router, windowName: '流程详情' }
    )

    // 合同附件预览与下载同样走平台文件适配器
    const fileButtons = findBodyDialog().querySelectorAll('.file-item .el-button')
    await new DOMWrapper<Element>(fileButtons[0]).trigger('click')
    await new DOMWrapper<Element>(fileButtons[1]).trigger('click')
    await flushPromises()
    expect(platformSpies.file.openProtectedFilePreview).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ fileId: 601, mode: 'preview' })
    )
    expect(platformSpies.file.openProtectedFilePreview).toHaveBeenNthCalledWith(2, {
      fileId: 601,
      mode: 'download'
    })
    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ */
/* 六、Jackson2Object 空串兜底（T-0065 加固铁律④）                        */
/* 后端全局把 JSON null 序列化为 ""（backend config/Jackson2Object.java:20-26）， */
/* http 拦截器解包后得到空字符串，`?? fallback` 对 "" 不触发，               */
/* 故 API 层必须显式对象非空守卫、视图侧列表必须 Array.isArray 守卫           */
/* ------------------------------------------------------------------ */

describe('T-0065 加固：接口空串兜底与空态渲染', () => {
  beforeEach(() => {
    // 还原前面各 describe 的模块级 spy，恢复 api 函数真实实现，仅在 http 解包层 mock 空串
    vi.restoreAllMocks()
    setActivePinia(createPinia())
  })

  it('getEsignSettingInfoApi：http 解包为空串时归一为空对象（`?? {}` 对 "" 不触发）', async () => {
    vi.spyOn(http, 'get').mockResolvedValue('')
    await expect(signatureApi.getEsignSettingInfoApi()).resolves.toEqual({})
  })

  it('pageSignFlowApi：http 解包为空串时归一为空分页', async () => {
    vi.spyOn(http, 'post').mockResolvedValue('')
    await expect(signatureApi.pageSignFlowApi({ pageNo: 1, pageSize: 10 })).resolves.toEqual({
      list: [],
      total: 0,
      pageSize: 10,
      pages: 0
    })
  })

  it('getEsignEnableStatusApi：空串归一为 false', async () => {
    vi.spyOn(http, 'get').mockResolvedValue('')
    await expect(signatureApi.getEsignEnableStatusApi()).resolves.toBe(false)
  })

  it('SignSettingView：双接口解包为空串时按停用态空渲染，不崩溃', async () => {
    vi.spyOn(http, 'get').mockResolvedValue('')
    const wrapper = mount(SignSettingView, mountOptions())
    await flushPromises()

    expect(wrapper.text()).toContain('启用线上签章')
    // 启用态才渲染基础设置表单，停用态不渲染
    expect(wrapper.text()).not.toContain('易签宝应用ID：')
    wrapper.unmount()
  })

  it('SignRecordView：记录接口解包为空串时降级为空列表渲染，不崩溃', async () => {
    vi.spyOn(http, 'post').mockResolvedValue('')
    vi.spyOn(http, 'get').mockResolvedValue('')
    const router = createRouter({
      history: createWebHashHistory(),
      routes: [{ path: '/', name: 'Root', component: { template: '<div />' } }]
    })
    const wrapper = mount(SignRecordView, {
      attachTo: document.body,
      global: { plugins: [ElementPlus, router] }
    })
    await flushPromises()

    // 请求契约不变（六字符串键恒传），响应空串经 Array.isArray 守卫降级为空列表
    expect(http.post).toHaveBeenCalledWith(
      '/esignSeal/pageList',
      expect.objectContaining({ pageNo: 1, contractNum: '' })
    )
    expect(wrapper.findAll('.el-table__row')).toHaveLength(0)
    expect(wrapper.text()).toContain('签章文件数量')
    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ */
/* 六-补、SignFlowDetailDialog 子表/附件列表空串降级（T-0065 铁律④）      */
/* components/SignFlowDetailDialog.vue:35-51 三个 computed 的            */
/* Array.isArray(x) ? x : [] 守卫独立覆盖（接口级兜底已由上文覆盖）        */
/* ------------------------------------------------------------------ */

describe('T-0065 加固：SignFlowDetailDialog 子表/附件列表空串降级', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    setActivePinia(createPinia())
  })

  it('signers/originalAttachList/signedAttachList 为空串时三列表均降级为空数组渲染', async () => {
    // 模拟后端 Jackson2Object 把 null 序列化为 "" 的实况：通过公共受控脏入参辅助器传入空串子表
    const emptyListDetail = asDirtyBackendPayload<signatureApi.SignFlowDetail>({
      signFlowTitle: '工程分包合同签署',
      flowCreateManName: '张三',
      rescissionStatus: '未解约',
      signFlowDescription: '签署中',
      signFlowExpireTimeStr: '2026-11-30 23:59:59',
      signFlowStartTimeStr: '2026-11-01 09:00:00',
      signFlowFinishTimeStr: '/',
      projectName: '某大道项目',
      wfId: 820116725460992,
      wfInstId: 1001,
      wfInstName: '工程分包合同流程一',
      signers: '',
      originalAttachList: '',
      signedAttachList: ''
    })

    const wrapper = mount(SignFlowDetailDialog, {
      attachTo: document.body,
      global: { plugins: [ElementPlus] },
      props: { modelValue: true, detail: emptyListDetail }
    })
    await flushPromises()

    const dialog = findBodyDialog()
    // 签署方表格绑定的 :data="signers" 必须经 Array.isArray 守卫归一为空数组
    expect(wrapper.findComponent({ name: 'ElTable' }).props('data')).toEqual([])
    // 其余字段正常展示（不受列表空串影响）
    expect(dialog.textContent).toContain('工程分包合同签署')
    expect(dialog.textContent).toContain('张三')
    expect(dialog.textContent).toContain('签署中')
    expect(dialog.textContent).toContain('某大道项目')
    expect(dialog.textContent).toContain('工程分包合同流程一')
    // 渲染层同步降级：签署方表无数据行、附件区无文件项且展示空态，不崩溃
    expect(dialog.querySelectorAll('.el-table__row')).toHaveLength(0)
    expect(dialog.querySelectorAll('.file-item')).toHaveLength(0)
    expect(dialog.textContent).toContain('暂无附件')
    wrapper.unmount()
  })
})
