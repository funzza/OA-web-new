/**
 * 证照办理与证照管理模块视图单元测试（任务卡 T-0028）
 * 覆盖：16 条路由与 LI-103 重定向、证照录入/查询/维护全链路、类别设置、
 * 归还提醒、费用登记/台账/账单、静态壳页快捷入口与 Blob 导出（无明文 token）
 * 全部接口经 vi.spyOn mock，不依赖真实后端（D19）
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory, type Router } from 'vue-router'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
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

function mountOptions() {
  return { global: { plugins: [ElementPlus, router] } }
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

  it('添加弹窗录入个人证照并保存：时间戳转换后 POST /licence/info/input', async () => {
    const inputMock = vi
      .spyOn(licenceApi, 'inputLicenceInfoApi')
      .mockResolvedValue(undefined as never)
    const wrapper = mount(LicenceManageEditView, mountOptions())
    await flushPromises()

    // 切换到个人证照
    await switchTab(wrapper, 2)

    // 打开录入弹窗
    await findButton(wrapper, '添加')!.trigger('click')
    await flushPromises()

    const dialog = wrapper.find('.el-dialog')
    expect(dialog.exists()).toBe(true)
    expect(dialog.text()).toContain('证照信息录入')

    // 选择证照类别（打开树 → 点击节点）
    await dialog.find('.cate-picker-text').trigger('click')
    await flushPromises()
    await dialog.find('.tree-box .el-tree-node__content').trigger('click')
    await flushPromises()

    // 填写必填项
    await dialog.find('input[placeholder="请输入姓名"]').setValue('张三')
    await dialog.find('input[placeholder="请输入身份证号"]').setValue('11010519491231002X')

    // 确定 → 本地列表新增一行
    await wrapper
      .findAll('.el-dialog__footer button')
      .find((b) => b.text() === '确定')!
      .trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('张三')

    // 勾选首行并保存
    await wrapper.find('.el-table__body .el-checkbox__original').trigger('change')
    await flushPromises()
    await findButton(wrapper, '保存')!.trigger('click')
    await flushPromises()

    expect(inputMock).toHaveBeenCalledTimes(1)
    const payload = inputMock.mock.calls[0][0] as Record<string, unknown>[]
    expect(payload).toHaveLength(1)
    expect(payload[0]).toMatchObject({
      ownerName: '张三',
      idCard: '11010519491231002X',
      cateId: 10,
      cateName: '建造师',
      gender: '男',
      checked: false
    })
    expect(payload[0].issuing).toBe('')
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
  it('挂载即分页查询（licenceType=1），删除确认后调用删除接口', async () => {
    const pageMock = vi
      .spyOn(licenceApi, 'pageLicenceInfoApi')
      .mockResolvedValue(page([{ licenceId: 1, licenceNo: 'A001', cateName: '建造师' }]))
    const deleteMock = vi
      .spyOn(licenceApi, 'deleteLicenceInfoApi')
      .mockResolvedValue(undefined as never)
    const wrapper = mount(LicenceManageMaintainView, mountOptions())
    await flushPromises()
    expect(pageMock).toHaveBeenCalledWith(expect.objectContaining({ licenceType: 1 }))

    await findButton(wrapper, '删除')!.trigger('click')
    await flushPromises()
    expect(deleteMock).toHaveBeenCalledWith([1])
    wrapper.unmount()
  })

  it('个人证照持有人视图：查询到多个持证人弹出选择弹窗', async () => {
    vi.spyOn(licenceApi, 'getLicenceByHolderApi').mockResolvedValue([
      { idCard: '11010519491231002X', ownerName: '张三', sex: 1, companyName: '甲公司', list: [] },
      { idCard: '110105194912310021', ownerName: '张三', sex: 1, companyName: '乙公司', list: [] }
    ])
    const wrapper = mount(LicenceManageMaintainView, mountOptions())
    await flushPromises()

    await switchTab(wrapper, 2)

    // 持有人视图下点击查询（无姓名时按空参数查询持证人）
    await findButton(wrapper, '查询')!.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('找到多个相关人员')
    expect(wrapper.text()).toContain('请选择需要查看的证件信息')
    wrapper.unmount()
  })

  it('批量删除按钮仅在个人证照列表视图可见且无勾选时禁用（复刻旧 v-if="!isHolderViewType" 行为）', async () => {
    const wrapper = mount(LicenceManageMaintainView, mountOptions())
    await flushPromises()
    // 公司证照视图（isHolderViewType 默认 true）不展示批量删除，与旧 Maintain.vue:85 一致
    expect(findButton(wrapper, '批量删除')).toBeFalsy()

    await switchTab(wrapper, 2)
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
  it('挂载即分页查询；公司证照导出走 outPutLicenceCompany（LI-103 无明文 token）', async () => {
    const exportMock = vi
      .spyOn(licenceApi, 'exportLicenceCompanyApi')
      .mockResolvedValue({ blob: new Blob(), filename: '公司证照导出.xls' })
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)
    const wrapper = mount(LicenceManageSearchView, mountOptions())
    await flushPromises()
    expect(licenceApi.pageLicenceInfoApi).toHaveBeenCalled()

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

  it('类别树面板渲染并可通过节点筛选', async () => {
    const wrapper = mount(LicenceManageSearchView, mountOptions())
    await flushPromises()
    expect(wrapper.find('.licence-cate-tree-panel').exists()).toBe(true)
    const treeNodes = wrapper.findAll('.el-tree-node')
    expect(treeNodes.length).toBeGreaterThan(0)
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
    // 个人证照列表视图（旧 computedFields 含 issuing/yearlyInspection 两列，属详情列）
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
    // 附件仅保留预览/下载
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

  it('选中节点后可编辑与删除', async () => {
    const updateMock = vi
      .spyOn(licenceApi, 'updateLicenceCateApi')
      .mockResolvedValue(undefined as never)
    const removeMock = vi
      .spyOn(licenceApi, 'removeLicenceCateApi')
      .mockResolvedValue(undefined as never)
    const wrapper = mount(LicenceTypeSettingView, mountOptions())
    await flushPromises()

    // 点击树节点选中
    await wrapper.find('.el-tree-node__content').trigger('click')
    await flushPromises()
    expect(findButton(wrapper, '编辑')!.attributes('disabled')).toBeUndefined()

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

    // 旧 updateCateInfo 保存后清空选中，与旧 TypeSetting.vue:269-274 一致，需重新选中再删除
    await wrapper.find('.el-tree-node__content').trigger('click')
    await flushPromises()
    await findButton(wrapper, '删除')!.trigger('click')
    await flushPromises()
    expect(removeMock).toHaveBeenCalledWith(expect.objectContaining({ cateId: 10 }))
    wrapper.unmount()
  })

  it('个人证照叶子节点标题带计费信息（旧 formtTreeData 语义）', async () => {
    vi.spyOn(licenceApi, 'getLicenceCateTreeApi').mockResolvedValue({
      cateId: 0,
      subCates: [
        { cateId: 20, cateName: '助理工程师', licenceType: 2, isLeaf: 1, isFree: 1, subCates: [] }
      ]
    })
    const wrapper = mount(LicenceTypeSettingView, mountOptions())
    await flushPromises()
    await switchTab(wrapper, 2)
    expect(wrapper.find('.el-tree-node__content').text()).toContain('助理工程师(不计费)')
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

  it('天数非法时警告且不调用保存接口', async () => {
    const saveMock = vi
      .spyOn(licenceApi, 'saveLicenceWarnApi')
      .mockResolvedValue(undefined as never)
    const wrapper = mount(LicenceBackWarnSetView, mountOptions())
    await flushPromises()
    await wrapper.findAll('.warn-input input')[0].setValue('')
    await findButton(wrapper, '保存')!.trigger('click')
    await flushPromises()
    expect(saveMock).not.toHaveBeenCalled()
    expect(ElMessage.warning).toHaveBeenCalled()
    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ */
/* 七、证件费用登记 / 台账 / 账单                                       */
/* ------------------------------------------------------------------ */

describe('T-0028 视图：证件费用登记（LicenceExpenseView）', () => {
  it('挂载查询类别费用，编辑保存 POST /licence/cost/saveCost', async () => {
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
    expect(wrapper.text()).toContain('500') // realAmount 空取 amount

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

  it('编辑弹窗保存 POST /licence/cost/saveAccount，不计费时金额清零', async () => {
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
    // 切换为不计费（弹窗内第 2 个下拉：是否计费）
    await setSelectByIndex(wrapper, 1, 1)
    await wrapper
      .findAll('.el-dialog__footer button')
      .find((b) => b.text() === '确定')!
      .trigger('click')
    await flushPromises()

    expect(saveMock).toHaveBeenCalledTimes(1)
    const payload = saveMock.mock.calls[0][0] as Record<string, unknown>
    expect(payload).toMatchObject({
      licenceId: 66,
      isFree: 1,
      amount: 0,
      realAmount: 0,
      payRemark: '不计费'
    })
    // 标准值由百分数字符串还原为小数后提交（后端 BigDecimal 契约，旧 Account.vue:537-538,561-562）
    expect(payload.companyStandard).toBe(0.7)
    expect(payload.addItemsStandard).toBe(0.8)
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
    // 公司标准改为 12.345%（还原为 0.12345，5 位小数，旧 Account.vue:551-558 checkForm 拦截）
    await wrapper.find('.el-dialog input').setValue('12.345%')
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

  it('LI-103：静态壳页无任何后端接口调用', async () => {
    const wrapper = mount(LicenceStaticEditView, mountOptions())
    await flushPromises()
    expect(licenceApi.pageLicenceInfoApi).not.toHaveBeenCalled()
    expect(licenceApi.getLicenceCateTreeApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
