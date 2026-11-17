/**
 * 证照办理与证照管理模块视图单元测试（任务卡 T-0028）
 * 覆盖：16 条路由与 LI-103 重定向、证照录入/查询/维护全链路、类别设置、
 * 归还提醒、费用登记/台账/账单、静态壳页快捷入口与 Blob 导出（无明文 token）
 * 以及 #8/#18/#19/#23 全部 P0/P1 修复项真实组件事件链路回归
 * 全部接口经 vi.spyOn mock，不依赖真实后端（D19）
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { defineComponent, h, type Component } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory, type Router } from 'vue-router'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import RealOaDialog from '@/components/dialog/OaDialog.vue'
import * as licenceApi from '@/api/licence'
import { licenceRoutes } from '@/modules/licence/routes'
import LicenceManageEditView from '@/modules/licence/views/LicenceManageEditView.vue'
import LicenceManageMaintainView from '@/modules/licence/views/LicenceManageMaintainView.vue'
import LicenceManageSearchView from '@/modules/licence/views/LicenceManageSearchView.vue'
import LicenceTypeSettingView from '@/modules/licence/views/LicenceTypeSettingView.vue'
import LicenceBackWarnSetView from '@/modules/licence/views/LicenceBackWarnSetView.vue'
import LicenceExpenseView from '@/modules/licence/views/LicenceExpenseView.vue'
import LicenceAccountView from '@/modules/licence/views/LicenceAccountView.vue'
import LicenceBillView from '@/modules/licence/views/LicenceBillView.vue'
import LicenceStaticEditView from '@/modules/licence/views/LicenceStaticEditView.vue'
import LicenceStaticMaintainView from '@/modules/licence/views/LicenceStaticMaintainView.vue'
import LicenceStaticSearchView from '@/modules/licence/views/LicenceStaticSearchView.vue'
import LicenceExpireSearchView from '@/modules/licence/views/LicenceExpireSearchView.vue'

/* ------------------------------------------------------------------ */
/* 测试基础设施                                                         */
/* ------------------------------------------------------------------ */

let router: Router

/**
 * 单测挂载辅助：生产环境 OaDialog 默认 appendToBody=true（修复 #23-1 路由连切 parentNode 崩溃），
 * 单测中透传真实 OaDialog 并将 appendToBody 设为 false 以便在 wrapper 内直接查询 .el-dialog
 */
const UnstubbedOaDialog: Component = { ...(RealOaDialog as Component), name: 'UnstubbedOaDialog' }

const InlineOaDialog = defineComponent({
  name: 'OaDialog',
  inheritAttrs: false,
  setup(_, { attrs, slots }) {
    return () => h(UnstubbedOaDialog, { ...attrs, appendToBody: false }, slots)
  }
})

function mountOptions() {
  return {
    global: {
      plugins: [ElementPlus, router],
      stubs: { OaDialog: InlineOaDialog as never }
    }
  }
}

/** 按文案查找按钮 */
function findButton(wrapper: ReturnType<typeof mount>, text: string) {
  return wrapper.findAll('button').find((item) => item.text().trim() === text)
}

/**
 * 切换页签（jsdom 下原生 radio 点击不触发 change，按组件 change 事件断言；
 * 先例见 tests/unit/crm-attendance.spec.ts:828）
 */
async function switchTab(wrapper: ReturnType<typeof mount>, value: unknown) {
  const group = wrapper.findComponent({ name: 'ElRadioGroup' })
  expect(group.exists(), '未找到页签单选框组').toBe(true)
  ;(group.vm as unknown as { $emit: (event: string, ...args: unknown[]) => void }).$emit(
    'change',
    value
  )
  await flushPromises()
}

/** 经 v-model 入口设置弹窗内下拉值（先例见 tests/unit/modules/info/info-views.spec.ts:151-167） */
async function setSelectByIndex(wrapper: ReturnType<typeof mount>, index: number, value: unknown) {
  const dialog = wrapper.find('.el-dialog')
  expect(dialog.exists(), '未找到弹窗').toBe(true)
  const select = dialog.findAllComponents({ name: 'ElSelect' })[index]
  expect(select, `未找到弹窗内下标 ${index} 的下拉框`).toBeTruthy()
  ;(select.vm as unknown as { $emit: (event: string, ...args: unknown[]) => void }).$emit(
    'update:modelValue',
    value
  )
  await flushPromises()
}

/** 分页响应构造（对齐 PageResult 契约） */
function page<T>(list: T[], total = list.length) {
  return { list, total, pageNo: 1, pageSize: 10, pages: 1 }
}

/** 类别树响应构造（cateTree 的 data） */
function cateTree() {
  return {
    cateId: 0,
    cateName: '证照类别',
    subCates: [
      { cateId: 10, cateName: '建造师', licenceType: 1, isLeaf: 1, subCates: [] },
      { cateId: 11, cateName: '造价师', licenceType: 1, isLeaf: 1, subCates: [] }
    ]
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  router = createRouter({ history: createMemoryHistory(), routes: [] })
  vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
  vi.spyOn(licenceApi, 'getLicenceCateTreeApi').mockResolvedValue(cateTree())
  vi.spyOn(licenceApi, 'getLicenceCateByCompanyApi').mockResolvedValue(cateTree())
  vi.spyOn(licenceApi, 'getHolderByCompanyListApi').mockResolvedValue([
    { value: 88, text: '甲公司' },
    { value: 89, text: '乙公司' }
  ])
  vi.spyOn(licenceApi, 'pageLicenceInfoApi').mockResolvedValue(page([]))
  vi.spyOn(licenceApi, 'getLicenceByHolderApi').mockResolvedValue([])
  vi.spyOn(licenceApi, 'listAttachsApi').mockResolvedValue([])
  vi.spyOn(licenceApi, 'pageCateCostApi').mockResolvedValue(page([]))
  vi.spyOn(licenceApi, 'pageLicenceAccountApi').mockResolvedValue(page([]))
  vi.spyOn(licenceApi, 'pageLicenceBillApi').mockResolvedValue(page([]))
  vi.spyOn(licenceApi, 'getLicenceWarnInfoApi').mockResolvedValue({
    seqId: 5,
    inDays: 30,
    outDays: 60,
    days: 90,
    entId: 1
  })
})

/* ------------------------------------------------------------------ */
/* 一、路由注册与 LI-103 重定向回归                                      */
/* ------------------------------------------------------------------ */

describe('T-0028 路由注册与 LI-103 回归', () => {
  it('导出 16 条路由，路径/名称与任务卡 §3.1 逐条一致', () => {
    expect(licenceRoutes).toHaveLength(16)
    const expected: [string, string][] = [
      ['/licence', 'LicenceRoot'],
      ['/licence/index', 'LicenceIndex'],
      ['/licence/edit', 'LicenceEdit'],
      ['/licence/maintain', 'LicenceMaintain'],
      ['/licence/search', 'LicenceSearch'],
      ['/licencemanage', 'LicenceManageRoot'],
      ['/licencemanage/index', 'LicenceManageIndex'],
      ['/licencemanage/edit', 'LicenceManageEdit'],
      ['/licencemanage/maintain', 'LicenceManageMaintain'],
      ['/licencemanage/search', 'LicenceManageSearch'],
      ['/licencemanage/typesetting', 'LicenceTypeSetting'],
      ['/licencemanage/expiresearch', 'LicenceExpireSearch'],
      ['/licencemanage/backwarnset', 'LicenceBackWarnSet'],
      ['/licencemanage/expense', 'LicenceExpense'],
      ['/licencemanage/account', 'LicenceAccount'],
      ['/licencemanage/bill', 'LicenceBill']
    ]
    for (const [path, name] of expected) {
      const route = licenceRoutes.find((item) => item.path === path)
      expect(route, `缺少路由 ${path}`).toBeTruthy()
      expect(route?.name).toBe(name)
    }
  })

  it('LI-103：两个根路由与两个空壳 Index 均重定向至对应 search 页', () => {
    const byName = (name: string) => licenceRoutes.find((item) => item.name === name)
    expect(byName('LicenceRoot')?.redirect).toBe('/licence/search')
    expect(byName('LicenceIndex')?.redirect).toBe('/licence/search')
    expect(byName('LicenceManageRoot')?.redirect).toBe('/licencemanage/search')
    expect(byName('LicenceManageIndex')?.redirect).toBe('/licencemanage/search')
  })

  it('12 个业务页均为懒加载组件（路由解耦）', () => {
    const lazyPaths = licenceRoutes
      .filter((route) => typeof route.component === 'function')
      .map((route) => route.component as () => Promise<{ default: unknown }>)
    expect(lazyPaths).toHaveLength(12)
  })
})

/* ------------------------------------------------------------------ */
/* 二、证照信息录入（/licencemanage/edit）                              */
/* ------------------------------------------------------------------ */

describe('T-0028 视图：证照信息录入（LicenceManageEditView）', () => {
  it('默认公司证照页签，工具栏无模板下载/导入；切换个人证照后出现', async () => {
    const wrapper = mount(LicenceManageEditView, mountOptions())
    await flushPromises()
    expect(findButton(wrapper, '添加')).toBeTruthy()
    expect(findButton(wrapper, '保存')).toBeTruthy()
    expect(findButton(wrapper, '删除')).toBeTruthy()
    expect(findButton(wrapper, '下载模板')).toBeFalsy()
    expect(findButton(wrapper, '导入')).toBeFalsy()

    await switchTab(wrapper, 2)
    expect(findButton(wrapper, '下载模板')).toBeTruthy()
    expect(findButton(wrapper, '导入')).toBeTruthy()
    wrapper.unmount()
  })

  it('添加弹窗录入个人证照并保存：时间戳转换后 POST /licence/info/input 且剥离 _localKey（修复 P0-5）', async () => {
    const inputMock = vi
      .spyOn(licenceApi, 'inputLicenceInfoApi')
      .mockResolvedValue(undefined as never)
    const wrapper = mount(LicenceManageEditView, mountOptions())
    await flushPromises()

    await switchTab(wrapper, 2)

    // 连续添加两行（张三、李四），验证独立 _localKey 不会全选联动
    for (const [name, idCard] of [
      ['张三', '11010519491231002X'],
      ['李四', '11010519491231002X']
    ]) {
      await findButton(wrapper, '添加')!.trigger('click')
      await flushPromises()
      const dialog = wrapper.find('.el-dialog')
      await dialog.find('.cate-picker-text').trigger('click')
      await flushPromises()
      await dialog.find('.tree-box .el-tree-node__content').trigger('click')
      await flushPromises()
      await dialog.find('input[placeholder="请输入姓名"]').setValue(name)
      await dialog.find('input[placeholder="请输入身份证号"]').setValue(idCard)
      await wrapper
        .findAll('.el-dialog__footer button')
        .find((b) => b.text() === '确定')!
        .trigger('click')
      await flushPromises()
    }
    expect(wrapper.text()).toContain('张三')
    expect(wrapper.text()).toContain('李四')

    // 仅勾选首行（张三）并保存
    await wrapper.findAll('.el-table__body .el-checkbox__original')[0].trigger('change')
    await flushPromises()
    await findButton(wrapper, '保存')!.trigger('click')
    await flushPromises()

    expect(inputMock).toHaveBeenCalledTimes(1)
    const payload = inputMock.mock.calls[0][0]
    expect(payload).toHaveLength(1)
    expect(payload[0]).toMatchObject({
      ownerName: '张三',
      idCard: '11010519491231002X',
      cateId: 10,
      cateName: '建造师',
      gender: '男',
      checked: false
    })
    expect('_localKey' in payload[0]).toBe(false)
    expect(payload[0].issuing).toBe('')
    // 剩余未勾选行（李四）仍保留在列表中，勾选后执行删除需弹二次确认
    expect(wrapper.text()).not.toContain('张三')
    expect(wrapper.text()).toContain('李四')
    await wrapper.findAll('.el-table__body .el-checkbox__original')[0].trigger('change')
    await flushPromises()
    await findButton(wrapper, '删除')!.trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认删除选中数据吗？',
      '提示',
      expect.any(Object)
    )
    expect(wrapper.text()).not.toContain('李四')
    wrapper.unmount()
  })

  it('LI-103：下载模板走 Blob 接口而非 window.open 明文 token URL', async () => {
    const downloadMock = vi
      .spyOn(licenceApi, 'downloadLicenceTemplateApi')
      .mockResolvedValue({ blob: new Blob(), filename: '证照.xls' })
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)
    const wrapper = mount(LicenceManageEditView, mountOptions())
    await flushPromises()
    await switchTab(wrapper, 2)
    await findButton(wrapper, '下载模板')!.trigger('click')
    await flushPromises()
    expect(downloadMock).toHaveBeenCalledTimes(1)
    expect(openSpy).not.toHaveBeenCalled()
    openSpy.mockRestore()
    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ */
/* 三、证照信息维护（/licencemanage/maintain）                          */
/* ------------------------------------------------------------------ */

describe('T-0028 视图：证照信息维护（LicenceManageMaintainView）', () => {
  it('挂载即分页查询（licenceType=1），不渲染裸勾选列（修复 P0-4），删除确认后调用删除接口', async () => {
    const pageMock = vi
      .spyOn(licenceApi, 'pageLicenceInfoApi')
      .mockResolvedValue(page([{ licenceId: 1, licenceNo: 'A001', cateName: '建造师' }]))
    const deleteMock = vi
      .spyOn(licenceApi, 'deleteLicenceInfoApi')
      .mockResolvedValue(undefined as never)
    const wrapper = mount(LicenceManageMaintainView, mountOptions())
    await flushPromises()
    expect(pageMock).toHaveBeenCalledWith(expect.objectContaining({ licenceType: 1 }))
    expect(wrapper.findAll('th').some((th) => th.text().trim() === '勾选')).toBe(false)

    await findButton(wrapper, '删除')!.trigger('click')
    await flushPromises()
    expect(deleteMock).toHaveBeenCalledWith([1])
    wrapper.unmount()
  })

  it('P0-3 & P1-3 & P1-4：录入弹窗重开清空残留附件，附件弹窗支持单行删除、未勾选警告及持有人视图联动刷新', async () => {
    vi.spyOn(licenceApi, 'pageLicenceInfoApi').mockResolvedValue(
      page([
        {
          licenceId: 9,
          professionalName: '一级建造师',
          cateName: '建造师',
          licenceNo: 'A009'
        }
      ])
    )
    vi.spyOn(licenceApi, 'listAttachsApi').mockResolvedValue([
      { seqId: 77, attInfo: { fileId: 901, fileName: '原件扫描.pdf' } }
    ])
    const removeAttachsMock = vi
      .spyOn(licenceApi, 'removeAttachsApi')
      .mockResolvedValue(undefined as never)
    const inputMock = vi
      .spyOn(licenceApi, 'inputLicenceInfoApi')
      .mockResolvedValue(undefined as never)

    const wrapper = mount(LicenceManageMaintainView, mountOptions())
    await flushPromises()

    // 1. 打开新增弹窗，模拟上传附件后确定，再重开弹窗确认 fileInfos 已清空（修复 P0-3）
    await findButton(wrapper, '添加')!.trigger('click')
    await flushPromises()
    const uploadComp = wrapper.findComponent({ name: 'OaAttachmentUpload' })
    uploadComp.vm.$emit('update:modelValue', [{ fileId: 501, fileName: '首次附件.pdf' }])
    await flushPromises()
    const addDialog = wrapper.findAll('.el-dialog').find((d) => d.text().includes('证照信息录入'))!
    await addDialog.find('.cate-picker-text').trigger('click')
    await flushPromises()
    await addDialog.find('.tree-box .el-tree-node__content').trigger('click')
    await flushPromises()
    await addDialog.find('input[placeholder="请输入证照名称"]').setValue('首次证照')
    await addDialog
      .findAll('.el-dialog__footer button')
      .find((b) => b.text() === '确定')!
      .trigger('click')
    await flushPromises()
    expect(inputMock.mock.calls[0][0][0].fileInfos).toEqual([
      { fileId: 501, fileName: '首次附件.pdf' }
    ])

    // 重开新增弹窗，不传新附件直接保存第 2 条：fileInfos 必须为空数组而非残留 501
    await findButton(wrapper, '添加')!.trigger('click')
    await flushPromises()
    const addDialog2 = wrapper.findAll('.el-dialog').find((d) => d.text().includes('证照信息录入'))!
    await addDialog2.find('.cate-picker-text').trigger('click')
    await flushPromises()
    await addDialog2.find('.tree-box .el-tree-node__content').trigger('click')
    await flushPromises()
    await addDialog2.find('input[placeholder="请输入证照名称"]').setValue('二次证照')
    await addDialog2
      .findAll('.el-dialog__footer button')
      .find((b) => b.text() === '确定')!
      .trigger('click')
    await flushPromises()
    expect(inputMock.mock.calls[1][0][0].fileInfos).toEqual([])

    // 2. 打开附件弹窗：未勾选点「删除选中」提示警告；点击操作列「删除」按 seqId 单行删除（修复 P1-4）
    await findButton(wrapper, '附件')!.trigger('click')
    await flushPromises()
    const attachDialog = wrapper
      .findAll('.el-dialog')
      .find((d) => d.find('h2').text().trim() === '证照附件')!
    await attachDialog
      .findAll('.el-dialog__footer button')
      .find((b) => b.text() === '删除选中')!
      .trigger('click')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith(
      expect.objectContaining({ message: '请先勾选要删除的附件' })
    )
    expect(removeAttachsMock).not.toHaveBeenCalled()

    const singleDeleteBtn = attachDialog
      .findAll('.el-table__body button')
      .find((b) => b.text() === '删除')!
    await singleDeleteBtn.trigger('click')
    await flushPromises()
    expect(removeAttachsMock).toHaveBeenCalledWith([77])
    wrapper.unmount()
  })

  it('个人证照持有人视图：查询到多个持证人弹出选择弹窗，未选择点确定弹警告（修复 P1-9）', async () => {
    vi.spyOn(licenceApi, 'getLicenceByHolderApi').mockResolvedValue([
      { idCard: '11010519491231002X', ownerName: '张三', sex: 1, companyName: '甲公司', list: [] },
      { idCard: '110105194912310021', ownerName: '张三', sex: 1, companyName: '乙公司', list: [] }
    ])
    const wrapper = mount(LicenceManageMaintainView, mountOptions())
    await flushPromises()

    await switchTab(wrapper, 2)

    await findButton(wrapper, '查询')!.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('找到多个相关人员')
    expect(wrapper.text()).toContain('请选择需要查看的证件信息')

    // 未点选任何卡片直接点确定应提示警告且不关窗
    await wrapper
      .findAll('.el-dialog__footer button')
      .find((b) => b.text().replace(/\s+/g, '') === '确定')!
      .trigger('click')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith(
      expect.objectContaining({ message: '请先选择需要查看的人员' })
    )
    wrapper.unmount()
  })

  it('P0-1 & P0-7：持有人视图先点人员 A 编辑再切左树人员 B 时自动退出编辑态并同步人员 B，先编辑证照再添加证照不残留旧 licenceId', async () => {
    const holderAMock = [
      {
        idCard: '11010519491231002X',
        ownerName: '张三',
        sex: 1,
        companyName: '甲公司',
        list: [{ licenceId: 101, cateId: 10, cateName: '建造师', licenceNo: 'A001' }]
      }
    ]
    const holderBMock = [
      {
        idCard: '110105494912310',
        ownerName: '李四',
        sex: 0,
        companyName: '乙公司',
        list: [{ licenceId: 202, cateId: 11, cateName: '造价师', licenceNo: 'B002' }]
      }
    ]
    vi.spyOn(licenceApi, 'getLicenceCateByCompanyApi').mockResolvedValue({
      cateId: 0,
      subCates: [
        {
          cateId: 88,
          cateName: '甲公司',
          upCateId: 0,
          subCates: [{ cateId: '11010519491231002X', cateName: '张三', upCateId: 88 }]
        },
        {
          cateId: 89,
          cateName: '乙公司',
          upCateId: 0,
          subCates: [{ cateId: '110105494912310', cateName: '李四', upCateId: 89 }]
        }
      ]
    })
    const holderApiMock = vi
      .spyOn(licenceApi, 'getLicenceByHolderApi')
      .mockResolvedValueOnce(holderAMock)
      .mockResolvedValueOnce(holderBMock)
      .mockResolvedValue(holderBMock)
    const updateHolderMock = vi
      .spyOn(licenceApi, 'updateHolderApi')
      .mockResolvedValue(undefined as never)
    const updateV2Mock = vi
      .spyOn(licenceApi, 'updateLicenceInfoV2Api')
      .mockResolvedValue(undefined as never)

    const wrapper = mount(LicenceManageMaintainView, mountOptions())
    await flushPromises()
    await switchTab(wrapper, 2)

    // 1. 点击查询加载人员 A（张三）
    await findButton(wrapper, '查询')!.trigger('click')
    await flushPromises()
    expect(wrapper.find('.summary-row').text()).toContain('张三')

    // 2. 点击摘要行「编辑」进入人员 A 编辑态，验证所属公司自动匹配甲公司（88）
    const summaryEditBtn = wrapper
      .find('.summary-actions')
      .findAll('button')
      .find((b) => b.text() === '编辑')!
    await summaryEditBtn.trigger('click')
    await flushPromises()
    expect(wrapper.find('.summary-actions').text()).toContain('完成')
    expect(wrapper.find('.summary-actions').text()).toContain('取消')

    // 3. 在未点取消的情况下点击左树切换至人员 B（李四）：编辑态必须自动复位且摘要切换为李四（修复 P0-7）
    const treePanel = wrapper.findComponent({ name: 'LicenceCateTreePanel' })
    treePanel.vm.$emit('node-click', {
      cateId: '110105494912310',
      cateName: '李四',
      upCateId: 89
    })
    await flushPromises()
    expect(holderApiMock).toHaveBeenCalledTimes(2)
    expect(wrapper.find('.summary-row').text()).toContain('李四')
    expect(wrapper.find('.summary-actions').text()).not.toContain('完成')

    // 4. 在人员 B 上点「编辑」→「完成」，提交的必须是李四 + 乙公司（89）+ [202]，绝不能串为张三！
    await wrapper
      .find('.summary-actions')
      .findAll('button')
      .find((b) => b.text() === '编辑')!
      .trigger('click')
    await flushPromises()
    await wrapper
      .find('.summary-actions')
      .findAll('button')
      .find((b) => b.text() === '完成')!
      .trigger('click')
    await flushPromises()
    expect(updateHolderMock).toHaveBeenCalledWith({
      licenceIdList: [202],
      ownerName: '李四',
      sex: 0,
      idCard: '110105494912310',
      companyId: 89
    })

    // 5. 先点击卡片「编辑」（licenceId=202），再关闭并点击摘要行「添加」（新增态，修复 P0-1）
    await wrapper
      .find('.header-actions')
      .findAll('button')
      .find((b) => b.text() === '编辑')!
      .trigger('click')
    await flushPromises()
    await wrapper
      .find('.summary-actions')
      .findAll('button')
      .find((b) => b.text() === '添加')!
      .trigger('click')
    await flushPromises()
    const v2Dialog = wrapper.findAll('.el-dialog').find((d) => d.text().includes('添加证照'))
    expect(v2Dialog, '新增态弹窗标题应为添加证照').toBeTruthy()
    await v2Dialog!.find('.cate-picker-text').trigger('click')
    await flushPromises()
    expect(licenceApi.getLicenceCateTreeApi).toHaveBeenLastCalledWith({ licenceType: 2 })
    await v2Dialog!.find('.tree-box .el-tree-node__content').trigger('click')
    await flushPromises()
    await v2Dialog!
      .findAll('.el-dialog__footer button')
      .find((b) => b.text() === '确定')!
      .trigger('click')
    await flushPromises()
    expect(updateV2Mock).toHaveBeenCalledTimes(1)
    const v2Payload = updateV2Mock.mock.calls[0][0]
    expect(v2Payload.licenceId).toBeUndefined()
    expect(v2Payload).toMatchObject({
      idCard: '110105494912310',
      cateId: 10,
      cateName: '建造师'
    })
    wrapper.unmount()
  })

  it('批量删除按钮在公司证照与个人证照列表视图可见（持有人视图隐藏），无勾选时禁用（#35 复核对齐）', async () => {
    const wrapper = mount(LicenceManageMaintainView, mountOptions())
    await flushPromises()
    const companyBatchDelete = findButton(wrapper, '批量删除')
    expect(companyBatchDelete).toBeTruthy()
    expect(companyBatchDelete!.attributes('disabled')).toBeDefined()

    // 切换至个人证照默认持有人视图：隐藏批量删除
    await switchTab(wrapper, 2)
    expect(findButton(wrapper, '批量删除')).toBeFalsy()

    // 切换至个人证照列表视图：展示批量删除且无勾选时禁用
    await findButton(wrapper, '切换视图')!.trigger('click')
    await flushPromises()
    const batchDelete = findButton(wrapper, '批量删除')
    expect(batchDelete).toBeTruthy()
    expect(batchDelete!.attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('发证/年检时间列按 YYYY-MM-DD 格式化（旧 dateFormat 过滤器语义）', async () => {
    vi.spyOn(licenceApi, 'pageLicenceInfoApi').mockResolvedValue(
      page([
        {
          licenceId: 1,
          professionalName: '一级建造师',
          cateName: '建造师',
          licenceNo: 'A001',
          issuing: '2026-03-05 00:00:00',
          remark: '备注'
        }
      ])
    )
    const wrapper = mount(LicenceManageMaintainView, mountOptions())
    await flushPromises()
    expect(wrapper.text()).toContain('2026-03-05')
    expect(wrapper.text()).not.toContain('2026-03-05 00:00:00')
    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ */
/* 四、证照查询（/licencemanage/search）                                */
/* ------------------------------------------------------------------ */

describe('T-0028 视图：证照查询（LicenceManageSearchView）', () => {
  it('挂载即分页查询；公司证照具备证书编号/名称筛选框（修复 P0-6）且导出走 outPutLicenceCompany', async () => {
    const exportMock = vi
      .spyOn(licenceApi, 'exportLicenceCompanyApi')
      .mockResolvedValue({ blob: new Blob(), filename: '公司证照导出.xls' })
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)
    const wrapper = mount(LicenceManageSearchView, mountOptions())
    await flushPromises()
    expect(licenceApi.pageLicenceInfoApi).toHaveBeenCalled()
    expect(wrapper.find('.search-bar').text()).toContain('证书编号/名称：')

    await findButton(wrapper, '导出')!.trigger('click')
    await flushPromises()
    expect(exportMock).toHaveBeenCalledTimes(1)
    expect(openSpy).not.toHaveBeenCalled()
    openSpy.mockRestore()
    wrapper.unmount()
  })

  it('切换个人证照后导出走 outPutLicence', async () => {
    const exportMock = vi
      .spyOn(licenceApi, 'exportLicencePersonalApi')
      .mockResolvedValue({ blob: new Blob(), filename: '个人证照导出.xls' })
    const wrapper = mount(LicenceManageSearchView, mountOptions())
    await flushPromises()
    await switchTab(wrapper, 2)
    await findButton(wrapper, '导出')!.trigger('click')
    await flushPromises()
    expect(exportMock).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('类别树面板含“全部”根节点且可通过关键字筛选（修复 P0-6）', async () => {
    const wrapper = mount(LicenceManageSearchView, mountOptions())
    await flushPromises()
    expect(wrapper.find('.licence-cate-tree-panel').exists()).toBe(true)
    const treeNodes = wrapper.findAll('.el-tree-node')
    expect(treeNodes.length).toBeGreaterThan(1)
    expect(treeNodes[0].text()).toContain('全部')
    await wrapper.find('.panel-filter input').setValue('建造')
    await flushPromises()
    const filtered = wrapper.findAll('.el-tree-node')
    expect(filtered.length).toBe(1)
    expect(filtered[0].text()).toContain('建造师')
    wrapper.unmount()
  })

  it('发证/年检时间列按 YYYY-MM-DD 格式化（旧 dateFormat 过滤器语义）', async () => {
    vi.spyOn(licenceApi, 'pageLicenceInfoApi').mockResolvedValue(
      page([
        {
          licenceId: 1,
          ownerName: '张三',
          cateName: '建造师',
          issuing: '2026-03-05 00:00:00',
          yearlyInspection: '2027-03-05 00:00:00',
          remark: '备注'
        }
      ])
    )
    const wrapper = mount(LicenceManageSearchView, mountOptions())
    await flushPromises()
    await switchTab(wrapper, 2)
    await findButton(wrapper, '切换视图')!.trigger('click')
    await flushPromises()
    expect(wrapper.text()).not.toContain('2026-03-05')
    await findButton(wrapper, '显示详细信息')!.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('2026-03-05')
    expect(wrapper.text()).toContain('2027-03-05')
    expect(wrapper.text()).not.toContain('2026-03-05 00:00:00')
    wrapper.unmount()
  })

  it('持有人视图为只读：不渲染编辑/添加/上传/删除等写操作（旧 Search.vue:106-199）', async () => {
    vi.spyOn(licenceApi, 'getLicenceByHolderApi').mockResolvedValue([
      {
        idCard: '11010519491231002X',
        ownerName: '张三',
        sex: 1,
        companyName: '甲公司',
        list: [
          {
            licenceId: 1,
            cateName: '建造师',
            licenceNo: 'A001',
            issuing: '2026-03-05 00:00:00',
            yearlyInspection: '2027-03-05 00:00:00',
            attachs: [{ fileId: 9, fileName: '证书.pdf' }]
          }
        ]
      }
    ])
    const wrapper = mount(LicenceManageSearchView, mountOptions())
    await flushPromises()
    await switchTab(wrapper, 2)
    await findButton(wrapper, '查询')!.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('张三')
    expect(wrapper.text()).toContain('建造师')
    expect(wrapper.text()).toContain('2026-03-05')
    for (const label of ['编辑', '添加', '上传', '删除', '完成']) {
      expect(findButton(wrapper, label), `只读查询页不应出现【${label}】按钮`).toBeFalsy()
    }
    expect(findButton(wrapper, '下载')).toBeTruthy()
    wrapper.unmount()
  })

  it('附件弹窗为只读：无上传区、无勾选列，底部仅关闭', async () => {
    vi.spyOn(licenceApi, 'pageLicenceInfoApi').mockResolvedValue(
      page([{ licenceId: 1, ownerName: '张三', cateName: '建造师', remark: '备注' }])
    )
    vi.spyOn(licenceApi, 'listAttachsApi').mockResolvedValue([
      { seqId: 1, attInfo: { fileId: 9, fileName: '证书.pdf' } }
    ])
    const wrapper = mount(LicenceManageSearchView, mountOptions())
    await flushPromises()
    await switchTab(wrapper, 2)
    await findButton(wrapper, '切换视图')!.trigger('click')
    await flushPromises()

    await findButton(wrapper, '附件')!.trigger('click')
    await flushPromises()
    expect(wrapper.find('.el-dialog').text()).toContain('证照附件')
    expect(wrapper.find('.attachment-area').exists()).toBe(false)
    expect(wrapper.find('.el-dialog .el-checkbox').exists()).toBe(false)
    const footerBtn = wrapper.findAll('.el-dialog__footer button').find((b) => b.text() === '关闭')
    expect(footerBtn).toBeTruthy()
    expect(wrapper.findAll('.el-dialog__footer button').some((b) => b.text() === '删除选中')).toBe(
      false
    )
    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ */
/* 五、类别设置（/licencemanage/typesetting）                           */
/* ------------------------------------------------------------------ */

describe('T-0028 视图：类别设置（LicenceTypeSettingView）', () => {
  it('添加顶级类别：GET /licence/cate/info/save', async () => {
    const saveMock = vi
      .spyOn(licenceApi, 'saveLicenceCateApi')
      .mockResolvedValue(undefined as never)
    const wrapper = mount(LicenceTypeSettingView, mountOptions())
    await flushPromises()
    expect(licenceApi.getLicenceCateTreeApi).toHaveBeenCalled()

    await findButton(wrapper, '添加顶级')!.trigger('click')
    await flushPromises()
    await wrapper.find('.el-dialog input').setValue('新增类别')
    await wrapper
      .findAll('.el-dialog__footer button')
      .find((b) => b.text() === '确定')!
      .trigger('click')
    await flushPromises()
    expect(saveMock).toHaveBeenCalledWith(
      expect.objectContaining({ upCateId: 0, cateName: '新增类别', licenceType: 1 })
    )
    wrapper.unmount()
  })

  it('选中节点后编辑改名点取消不污染树节点内存，点确定正常保存（修复 P1-5）', async () => {
    const updateMock = vi
      .spyOn(licenceApi, 'updateLicenceCateApi')
      .mockResolvedValue(undefined as never)
    const removeMock = vi
      .spyOn(licenceApi, 'removeLicenceCateApi')
      .mockResolvedValue(undefined as never)
    const wrapper = mount(LicenceTypeSettingView, mountOptions())
    await flushPromises()

    // 点击树节点选中「建造师」
    await wrapper.find('.el-tree-node__content').trigger('click')
    await flushPromises()
    expect(findButton(wrapper, '编辑')!.attributes('disabled')).toBeUndefined()

    // 打开编辑，修改输入框为「脏改名」后点击「取消」
    await findButton(wrapper, '编辑')!.trigger('click')
    await flushPromises()
    await wrapper.find('.el-dialog input').setValue('脏改名')
    await wrapper
      .findAll('.el-dialog__footer button')
      .find((b) => b.text() === '取消')!
      .trigger('click')
    await flushPromises()

    // 再点「添加子级」：标题中的上级名称必须仍为原「建造师」而非「脏改名」
    await findButton(wrapper, '添加子级')!.trigger('click')
    await flushPromises()
    expect(wrapper.find('.el-dialog').text()).toContain('证照类型新增【上级类型：建造师】')
    await wrapper
      .findAll('.el-dialog__footer button')
      .find((b) => b.text() === '取消')!
      .trigger('click')
    await flushPromises()

    // 再次打开编辑并确定保存
    await findButton(wrapper, '编辑')!.trigger('click')
    await flushPromises()
    await wrapper
      .findAll('.el-dialog__footer button')
      .find((b) => b.text() === '确定')!
      .trigger('click')
    await flushPromises()
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({ cateId: 10, cateName: '建造师', licenceType: 1 })
    )

    await wrapper.find('.el-tree-node__content').trigger('click')
    await flushPromises()
    await findButton(wrapper, '删除')!.trigger('click')
    await flushPromises()
    expect(removeMock).toHaveBeenCalledWith(expect.objectContaining({ cateId: 10 }))
    wrapper.unmount()
  })

  it('个人证照叶子节点标题带计费信息，isFree=2 编辑态归一为 0（计费）并拦截空金额（修复 P1-5 / #35）', async () => {
    vi.spyOn(licenceApi, 'getLicenceCateTreeApi').mockResolvedValue({
      cateId: 0,
      subCates: [
        { cateId: 20, cateName: '助理工程师', licenceType: 2, isLeaf: 1, isFree: 1, subCates: [] },
        { cateId: 21, cateName: '中级工程师', licenceType: 2, isLeaf: 1, isFree: 2, subCates: [] }
      ]
    })
    const updateMock = vi
      .spyOn(licenceApi, 'updateLicenceCateApi')
      .mockResolvedValue(undefined as never)
    const wrapper = mount(LicenceTypeSettingView, mountOptions())
    await flushPromises()
    await switchTab(wrapper, 2)
    const nodes = wrapper.findAll('.el-tree-node__content')
    expect(nodes[0].text()).toContain('助理工程师(不计费)')
    expect(nodes[1].text()).toContain('中级工程师(未设置金额)')

    // 选中 isFree=2 的「中级工程师」并点编辑：isFreeSelected 应归一为 0（计费），未填金额点确定必须被拦截
    await nodes[1].trigger('click')
    await flushPromises()
    await findButton(wrapper, '编辑')!.trigger('click')
    await flushPromises()
    const dialogSelect = wrapper.find('.el-dialog').findComponent({ name: 'ElSelect' })
    expect(dialogSelect.props('modelValue')).toBe(0)
    await wrapper
      .findAll('.el-dialog__footer button')
      .find((b) => b.text() === '确定')!
      .trigger('click')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenLastCalledWith(
      expect.objectContaining({ message: '请正确输入该证照计费金额' })
    )
    expect(updateMock).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ */
/* 六、归还提醒设置（/licencemanage/backwarnset）                       */
/* ------------------------------------------------------------------ */

describe('T-0028 视图：归还提醒设置（LicenceBackWarnSetView）', () => {
  it('挂载回填后端配置，保存合并原字段 POST /licence/warn/save', async () => {
    const saveMock = vi
      .spyOn(licenceApi, 'saveLicenceWarnApi')
      .mockResolvedValue(undefined as never)
    const wrapper = mount(LicenceBackWarnSetView, mountOptions())
    await flushPromises()
    const inputs = wrapper.findAll('.warn-input input')
    expect((inputs[0].element as HTMLInputElement).value).toBe('30')
    expect((inputs[2].element as HTMLInputElement).value).toBe('90')

    await findButton(wrapper, '保存')!.trigger('click')
    await flushPromises()
    expect(saveMock).toHaveBeenCalledWith(
      expect.objectContaining({ seqId: 5, inDays: 30, outDays: 60, days: 90, entId: 1 })
    )
    wrapper.unmount()
  })

  it('区分空值（不能为空）与负数（不可为负）警告文案且不调用保存接口（修复 P1-8）', async () => {
    const saveMock = vi
      .spyOn(licenceApi, 'saveLicenceWarnApi')
      .mockResolvedValue(undefined as never)
    const wrapper = mount(LicenceBackWarnSetView, mountOptions())
    await flushPromises()
    await wrapper.findAll('.warn-input input')[0].setValue('')
    await findButton(wrapper, '保存')!.trigger('click')
    await flushPromises()
    expect(saveMock).not.toHaveBeenCalled()
    expect(ElMessage.warning).toHaveBeenLastCalledWith(
      expect.objectContaining({ message: '省内项目证照归还提前预警天数不能为空' })
    )

    await wrapper.findAll('.warn-input input')[0].setValue('-5')
    await findButton(wrapper, '保存')!.trigger('click')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenLastCalledWith(
      expect.objectContaining({ message: '省内项目证照归还提前预警天数不可为负' })
    )
    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ */
/* 七、证件费用登记 / 台账 / 账单                                       */
/* ------------------------------------------------------------------ */

describe('T-0028 视图：证件费用登记（LicenceExpenseView）', () => {
  it('挂载查询类别费用，拦截非法金额，合法金额保存 POST /licence/cost/saveCost（修复 P1-7）', async () => {
    const listMock = vi
      .spyOn(licenceApi, 'pageCateCostApi')
      .mockResolvedValue(page([{ cateId: 1, cateName: '建造师', price: 100, discount: '0.9' }]))
    const saveMock = vi.spyOn(licenceApi, 'saveCateCostApi').mockResolvedValue(undefined as never)
    const wrapper = mount(LicenceExpenseView, mountOptions())
    await flushPromises()
    expect(listMock).toHaveBeenCalledWith(expect.objectContaining({ entId: '1' }))
    expect(wrapper.text()).toContain('建造师')

    await findButton(wrapper, '编辑')!.trigger('click')
    await flushPromises()
    await wrapper.find('.el-dialog input').setValue('abc')
    await wrapper
      .findAll('.el-dialog__footer button')
      .find((b) => b.text() === '确定')!
      .trigger('click')
    await flushPromises()
    expect(saveMock).not.toHaveBeenCalled()

    await wrapper.find('.el-dialog input').setValue('200')
    await wrapper
      .findAll('.el-dialog__footer button')
      .find((b) => b.text() === '确定')!
      .trigger('click')
    await flushPromises()
    expect(saveMock).toHaveBeenCalledWith(expect.objectContaining({ cateId: 1, price: '200' }))
    wrapper.unmount()
  })
})

describe('T-0028 视图：证件费用台账（LicenceAccountView）', () => {
  it('挂载查询台账，公司标准按百分数展示，发起流程跳转 ConstructorLicenceExpense', async () => {
    vi.spyOn(licenceApi, 'pageLicenceAccountApi').mockResolvedValue(
      page([
        {
          licenceId: 66,
          cateName: '建造师',
          ownerName: '张三',
          isStaff: 0,
          isFree: 0,
          payMode: 0,
          isCompany: 0,
          companyStandard: 0.7,
          addItems: 1,
          addItemsStandard: 0.8,
          amount: 500,
          realAmount: ''
        }
      ])
    )
    const pushSpy = vi.spyOn(router, 'push')
    const wrapper = mount(LicenceAccountView, mountOptions())
    await flushPromises()
    expect(wrapper.text()).toContain('70.0%')
    expect(wrapper.text()).toContain('500')

    await findButton(wrapper, '发起流程审批')!.trigger('click')
    await flushPromises()
    expect(pushSpy).toHaveBeenCalledWith('/flow/ConstructorLicenceExpense?licenceId=66')
    wrapper.unmount()
  })

  it('LI-103：导出费用明细走 Blob 接口，不拼 URL token', async () => {
    const exportMock = vi
      .spyOn(licenceApi, 'downloadLicenceAccountApi')
      .mockResolvedValue({ blob: new Blob(), filename: '证照费用明细表.xls' })
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)
    const wrapper = mount(LicenceAccountView, mountOptions())
    await flushPromises()
    await findButton(wrapper, '导出费用明细')!.trigger('click')
    await flushPromises()
    expect(exportMock).toHaveBeenCalledTimes(1)
    expect(openSpy).not.toHaveBeenCalled()
    openSpy.mockRestore()
    wrapper.unmount()
  })

  it('打开编辑弹窗保留既有 payRemark 不被 isFree 监听冲掉（修复 P0-2），切换不计费时金额清零', async () => {
    vi.spyOn(licenceApi, 'pageLicenceAccountApi').mockResolvedValue(
      page([
        {
          licenceId: 66,
          isStaff: 0,
          isFree: 0,
          payMode: 0,
          isCompany: 0,
          companyStandard: 0.7,
          addItems: 1,
          addItemsStandard: 0.8,
          realAmount: '',
          amount: 500,
          payRemark: '协议减免50元'
        }
      ])
    )
    const saveMock = vi
      .spyOn(licenceApi, 'saveLicenceAccountApi')
      .mockResolvedValue(undefined as never)
    const wrapper = mount(LicenceAccountView, mountOptions())
    await flushPromises()

    await findButton(wrapper, '编辑')!.trigger('click')
    await flushPromises()
    // 直接点击确定：原有 payRemark 必须完整保留，不得被 isFree watch 清空为 ""
    await wrapper
      .findAll('.el-dialog__footer button')
      .find((b) => b.text() === '确定')!
      .trigger('click')
    await flushPromises()
    expect(saveMock).toHaveBeenCalledWith(
      expect.objectContaining({
        licenceId: 66,
        isFree: 0,
        payRemark: '协议减免50元',
        companyStandard: 0.7,
        addItemsStandard: 0.8
      })
    )

    // 再次打开并主动切换为不计费（下标 1）：此时 payRemark 联动为“不计费”，金额清零
    await findButton(wrapper, '编辑')!.trigger('click')
    await flushPromises()
    await setSelectByIndex(wrapper, 1, 1)
    await wrapper
      .findAll('.el-dialog__footer button')
      .find((b) => b.text() === '确定')!
      .trigger('click')
    await flushPromises()

    expect(saveMock).toHaveBeenCalledTimes(2)
    expect(saveMock.mock.calls[1][0]).toMatchObject({
      licenceId: 66,
      isFree: 1,
      amount: 0,
      realAmount: 0,
      payRemark: '不计费',
      companyStandard: 0.7,
      addItemsStandard: 0.8
    })
    wrapper.unmount()
  })

  it('编辑弹窗标准值还原后精度超 4 位被拦截且不保存', async () => {
    vi.spyOn(licenceApi, 'pageLicenceAccountApi').mockResolvedValue(
      page([
        {
          licenceId: 66,
          isStaff: 0,
          isFree: 0,
          payMode: 0,
          isCompany: 0,
          companyStandard: 0.1234,
          addItems: 1,
          addItemsStandard: 0.8,
          realAmount: '',
          amount: 500
        }
      ])
    )
    const saveMock = vi
      .spyOn(licenceApi, 'saveLicenceAccountApi')
      .mockResolvedValue(undefined as never)
    const wrapper = mount(LicenceAccountView, mountOptions())
    await flushPromises()

    await findButton(wrapper, '编辑')!.trigger('click')
    await flushPromises()
    await wrapper.find('.el-dialog .el-input__inner').setValue('12.345%')
    await wrapper
      .findAll('.el-dialog__footer button')
      .find((b) => b.text() === '确定')!
      .trigger('click')
    await flushPromises()

    expect(saveMock).not.toHaveBeenCalled()
    expect(ElMessage.warning).toHaveBeenCalled()
    wrapper.unmount()
  })
})

describe('T-0028 视图：证件费用账单（LicenceBillView）', () => {
  it('页签切换即 payMode 切换，导出与发起流程走 Blob/路由', async () => {
    const billMock = vi
      .spyOn(licenceApi, 'pageLicenceBillApi')
      .mockResolvedValue(
        page([{ idCard: '11010519491231002X', ownerName: '张三', totalAmount: 1200, cateSum: 2 }])
      )
    const exportMock = vi
      .spyOn(licenceApi, 'downloadLicenceBillApi')
      .mockResolvedValue({ blob: new Blob(), filename: '证照费用账单.xls' })
    const pushSpy = vi.spyOn(router, 'push')
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)
    const wrapper = mount(LicenceBillView, mountOptions())
    await flushPromises()

    await switchTab(wrapper, 1)
    expect(billMock).toHaveBeenCalledWith(expect.objectContaining({ payMode: 1 }))

    await findButton(wrapper, '导出账单')!.trigger('click')
    await flushPromises()
    expect(exportMock).toHaveBeenCalledTimes(1)
    expect(openSpy).not.toHaveBeenCalled()

    await findButton(wrapper, '发起流程审批')!.trigger('click')
    await flushPromises()
    expect(pushSpy).toHaveBeenCalledWith(
      '/flow/ConstructorLicenceExpense?idCard=11010519491231002X'
    )
    openSpy.mockRestore()
    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ */
/* 八、静态壳页（LI-103）                                               */
/* ------------------------------------------------------------------ */

describe('T-0028 视图：静态壳页（LI-103 保留结构 + 快捷入口）', () => {
  it('/licence/edit 保留旧表格列并提供前往证照管理快捷入口', async () => {
    const wrapper = mount(LicenceStaticEditView, mountOptions())
    await flushPromises()
    for (const label of ['公司名称', '姓名', '身份证号', '证照类型', '专业', '备注', '办理状态']) {
      expect(wrapper.text()).toContain(label)
    }
    expect(wrapper.text()).toContain('前往证照信息录入')
    wrapper.unmount()
  })

  it('/licence/maintain 与 /licence/search 保留旧筛选与列结构', async () => {
    const maintain = mount(LicenceStaticMaintainView, mountOptions())
    await flushPromises()
    expect(maintain.text()).toContain('前往证照信息维护')
    for (const label of ['专业', '姓名', '办理状态', '身份证号']) {
      expect(maintain.text()).toContain(label)
    }
    maintain.unmount()

    const search = mount(LicenceStaticSearchView, mountOptions())
    await flushPromises()
    expect(search.text()).toContain('前往证照查询')
    expect(findButton(search, '导出')).toBeTruthy()
    search.unmount()
  })

  it('/licencemanage/expiresearch 保留旧筛选与 11 列', async () => {
    const wrapper = mount(LicenceExpireSearchView, mountOptions())
    await flushPromises()
    for (const label of ['办理类型', '证照类型', '证书编号', '姓名', '提前预警天数']) {
      expect(wrapper.text()).toContain(label)
    }
    expect(wrapper.text()).toContain('前往证照查询')
    wrapper.unmount()
  })

  it('LI-103：静态壳页无任何后端接口调用，且模块内 OaDialog 默认启用 appendToBody（修复 #23-1）', async () => {
    const wrapper = mount(LicenceStaticEditView, {
      global: { plugins: [ElementPlus, router] }
    })
    await flushPromises()
    expect(licenceApi.pageLicenceInfoApi).not.toHaveBeenCalled()
    expect(licenceApi.getLicenceCateTreeApi).not.toHaveBeenCalled()
    expect(wrapper.findComponent(RealOaDialog).props('appendToBody')).toBe(true)
    wrapper.unmount()
  })
})
