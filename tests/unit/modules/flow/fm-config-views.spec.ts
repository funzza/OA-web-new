/**
 * 流程引擎配置（一）视图与交互单元测试
 * 覆盖四个页面的查询、从模板库添加、新增/编辑、单行/批量删除与启停用全链路，
 * 并直验 LI-079 三项已裁定修复：
 * ① 流程类型编辑凭主键 wfCateId 判定修改分支；
 * ② 流程信息 / 流程信息模板下拉必填校验拦截字符串 'null'；
 * ③ 模板选择器空选拦截，严禁提交空串 ID。
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import FlowCateView from '@/modules/flow/fm-config/views/FlowCateView.vue'
import FlowCateModView from '@/modules/flow/fm-config/views/FlowCateModView.vue'
import FlowInfoView from '@/modules/flow/fm-config/views/FlowInfoView.vue'
import FlowInfoModView from '@/modules/flow/fm-config/views/FlowInfoModView.vue'
import CateEditDialog from '@/modules/flow/fm-config/components/CateEditDialog.vue'
import CateModSelectorDialog from '@/modules/flow/fm-config/components/CateModSelectorDialog.vue'
import FlowInfoEditDialog from '@/modules/flow/fm-config/components/FlowInfoEditDialog.vue'
import FlowModSelectorDialog from '@/modules/flow/fm-config/components/FlowModSelectorDialog.vue'
import FlowInfoModEditDialog from '@/modules/flow/fm-config/components/FlowInfoModEditDialog.vue'
import * as fmConfigApi from '@/api/flow/fmConfig'

/** 流程类型列表：第 1 行故意不带 cateModId（LI-079① 旧实现会误判为新增） */
const mockCateList = [
  { wfCateId: 5, cateModId: '', cateName: '行政办公', cateDesc: '行政类流程', sort: 10, state: 1 },
  { wfCateId: 6, cateModId: 20, cateName: '财务流程', cateDesc: '财务类流程', sort: 20, state: 0 }
]

const mockCateModList = [
  { cateModId: 20, cateName: '财务模板', cateDesc: '财务', sort: 10, state: 1 },
  { cateModId: 21, cateName: '行政模板', cateDesc: '行政', sort: 20, state: 0 }
]

const mockFlowInfoList = [
  {
    wfId: 9,
    wfName: '请假申请',
    wfCateId: 5,
    wfCateName: '行政办公',
    wfDesc: '请假',
    sort: 10,
    state: 1,
    isCommon: 1,
    createTime: '2026-11-05 10:00:00'
  },
  {
    wfId: 10,
    wfName: '报销申请',
    wfCateId: 6,
    wfCateName: '财务流程',
    wfDesc: '报销',
    sort: 20,
    state: 0,
    isCommon: 0,
    createTime: '2026-11-05 11:00:00'
  }
]

const mockFlowModList = [
  {
    wfModId: 11,
    wfName: '请假模板',
    wfCode: 'WF-LEAVE',
    cateModId: 20,
    wfCateModName: '财务模板',
    baseUrl: '/flow/holiday',
    mobUrl: '/flow/holiday',
    state: 1,
    sort: 10,
    isCommon: 1,
    createTime: '2026-11-05 10:00:00'
  }
]

/** 构造分页响应 */
function page<T>(list: T[], total = list.length) {
  return { list, total, pageNo: 1, pageSize: 10, pages: 1 }
}

/** 触发指定组件内 OaDialog 的确定（teleport 不影响组件树查找） */
async function confirmDialog(parent: {
  findComponent: (c: unknown) => { exists: () => boolean; vm: { $emit: (e: string) => void } }
}) {
  const dialog = parent.findComponent({ name: 'OaDialog' })
  expect(dialog.exists()).toBe(true)
  dialog.vm.$emit('confirm')
  await flushPromises()
}

describe('FlowCateView 流程类型页', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(fmConfigApi, 'pageFlowCateApi').mockResolvedValue(page(mockCateList))
    vi.spyOn(fmConfigApi, 'listFlowCateApi').mockResolvedValue([])
    vi.spyOn(fmConfigApi, 'listCanAddWfCateModApi').mockResolvedValue(mockCateModList)
    vi.spyOn(fmConfigApi, 'addFlowCateFromModApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'createFlowCateApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'updateFlowCateApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'deleteFlowCateApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'enableFlowCateApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'disableFlowCateApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'deleteFlowCateBatchApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'enableFlowCateBatchApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'disableFlowCateBatchApi').mockResolvedValue({})
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  })

  it('初始加载按契约默认参数分页查询并渲染列表', async () => {
    const wrapper = mount(FlowCateView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(fmConfigApi.pageFlowCateApi).toHaveBeenCalledWith(
      expect.objectContaining({
        cateName: '',
        state: null,
        entId: '',
        deleteMark: 0,
        pageNo: 1,
        pageSize: 10
      })
    )
    expect(wrapper.text()).toContain('行政办公')
    expect(wrapper.text()).toContain('财务流程')
    expect(wrapper.text()).toContain('已启用')
    expect(wrapper.text()).toContain('未启用')
    expect(wrapper.text()).toContain('从流程类型库中添加')
  })

  it('查询与重置正确联动分页参数', async () => {
    const wrapper = mount(FlowCateView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await wrapper.findAll('.oa-search-bar input')[0].setValue('行政')
    await wrapper
      .findAll('.oa-search-bar button')
      .find((b) => b.text().includes('查询'))!
      .trigger('click')
    await flushPromises()
    expect(fmConfigApi.pageFlowCateApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ cateName: '行政', pageNo: 1 })
    )

    await wrapper
      .findAll('.oa-search-bar button')
      .find((b) => b.text().includes('重置'))!
      .trigger('click')
    await flushPromises()
    expect(fmConfigApi.pageFlowCateApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ cateName: '', pageNo: 1 })
    )
  })

  it('编辑保存凭主键 wfCateId 走修改分支（LI-079①：旧实现误用 cateModId）', async () => {
    const wrapper = mount(FlowCateView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    // 第 1 行 wfCateId=5 且 cateModId 为空，旧实现会误判为新增
    await wrapper
      .findAll('.row-actions button')
      .find((b) => b.text().includes('编辑'))!
      .trigger('click')
    await flushPromises()

    await confirmDialog(wrapper.findComponent(CateEditDialog))

    expect(fmConfigApi.updateFlowCateApi).toHaveBeenCalledTimes(1)
    expect(fmConfigApi.updateFlowCateApi).toHaveBeenCalledWith(
      expect.objectContaining({ wfCateId: 5, cateName: '行政办公' })
    )
    expect(fmConfigApi.createFlowCateApi).not.toHaveBeenCalled()
    expect(ElMessage.success).toHaveBeenCalledWith('修改成功！')
  })

  it('单行删除确认链路与提示文案对齐旧前端', async () => {
    const wrapper = mount(FlowCateView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await wrapper
      .findAll('.row-actions button')
      .find((b) => b.text().includes('删除'))!
      .trigger('click')
    await flushPromises()

    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认删除【行政办公】流程类型吗？',
      '提示',
      expect.anything()
    )
    expect(fmConfigApi.deleteFlowCateApi).toHaveBeenCalledWith(5)
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')
  })

  it('单行启停按 state 分流并提示', async () => {
    const wrapper = mount(FlowCateView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    // 第 1 行 state=1 → 停用
    await wrapper
      .findAll('.row-actions button')
      .find((b) => b.text().includes('停用'))!
      .trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确定停用【行政办公】流程类型吗？',
      '提示',
      expect.anything()
    )
    expect(fmConfigApi.disableFlowCateApi).toHaveBeenCalledWith(5)
    expect(ElMessage.success).toHaveBeenCalledWith('已停用！')

    // 第 2 行 state=0 → 启用
    await wrapper
      .findAll('.row-actions button')
      .find((b) => b.text().includes('启用'))!
      .trigger('click')
    await flushPromises()
    expect(fmConfigApi.enableFlowCateApi).toHaveBeenCalledWith(6)
    expect(ElMessage.success).toHaveBeenCalledWith('已启用！')
  })

  it('批量删除走 ID 数组请求体并重置回第 1 页', async () => {
    const wrapper = mount(FlowCateView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const checkboxes = wrapper.findAll('.el-table__body .el-checkbox__original')
    expect(checkboxes.length).toBe(2)
    await checkboxes[0].trigger('change')
    await checkboxes[1].trigger('change')
    await flushPromises()

    await wrapper
      .findAll('.toolbar-actions button')
      .find((b) => b.text().includes('批量删除'))!
      .trigger('click')
    await flushPromises()

    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认删除选中的信息吗？',
      '提示',
      expect.anything()
    )
    expect(fmConfigApi.deleteFlowCateBatchApi).toHaveBeenCalledWith([5, 6])
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')
    expect(fmConfigApi.pageFlowCateApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 1 })
    )
  })

  it('批量启用对已启用项前置拦截（复刻 checkBatchOption）', async () => {
    const wrapper = mount(FlowCateView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const checkboxes = wrapper.findAll('.el-table__body .el-checkbox__original')
    await checkboxes[0].trigger('change')
    await flushPromises()

    await wrapper
      .findAll('.toolbar-actions button')
      .find((b) => b.text().includes('批量启用'))!
      .trigger('click')
    await flushPromises()

    expect(ElMessage.warning).toHaveBeenCalledWith('不能启用已经启用的信息！')
    expect(fmConfigApi.enableFlowCateBatchApi).not.toHaveBeenCalled()
  })

  it('未勾选时批量按钮禁用', async () => {
    const wrapper = mount(FlowCateView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    const batchBtn = wrapper
      .findAll('.toolbar-actions button')
      .find((b) => b.text().includes('批量删除'))!
    expect(batchBtn.attributes('disabled')).toBeDefined()
  })
})

describe('FlowCateModView 流程类型模板页', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(fmConfigApi, 'pageFlowCateModApi').mockResolvedValue(page(mockCateModList))
    vi.spyOn(fmConfigApi, 'createFlowCateModApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'updateFlowCateModApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'deleteFlowCateModApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'enableFlowCateModApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'disableFlowCateModApi').mockResolvedValue({})
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  })

  it('初始加载与行操作链路', async () => {
    const wrapper = mount(FlowCateModView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(fmConfigApi.pageFlowCateModApi).toHaveBeenCalledWith(
      expect.objectContaining({ cateName: '', state: null, entId: '', deleteMark: 0 })
    )
    expect(wrapper.text()).toContain('财务模板')
    // 死复选框列不再迁移：表体无勾选框
    expect(wrapper.findAll('.el-table__body .el-checkbox__original').length).toBe(0)

    await wrapper
      .findAll('.row-actions button')
      .find((b) => b.text().includes('删除'))!
      .trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认删除【财务模板】流程类型吗？',
      '提示',
      expect.anything()
    )
    expect(fmConfigApi.deleteFlowCateModApi).toHaveBeenCalledWith(20)

    await wrapper
      .findAll('.row-actions button')
      .find((b) => b.text().includes('停用'))!
      .trigger('click')
    await flushPromises()
    expect(fmConfigApi.disableFlowCateModApi).toHaveBeenCalledWith(20)
  })

  it('点击添加打开编辑弹窗新增态', async () => {
    const wrapper = mount(FlowCateModView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await wrapper
      .findAll('.toolbar-actions button')
      .find((b) => b.text().includes('添加'))!
      .trigger('click')
    await flushPromises()

    const dialog = wrapper.findComponent(CateEditDialog)
    expect(dialog.props('modelValue')).toBe(true)
    expect(dialog.props('mode')).toBe('cateMod')
    expect(dialog.props('cate')).toBeNull()
  })
})

describe('FlowInfoView 流程信息页', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(fmConfigApi, 'pageFlowInfoApi').mockResolvedValue(page(mockFlowInfoList))
    vi.spyOn(fmConfigApi, 'listFlowCateApi').mockResolvedValue([
      { wfCateId: 5, cateName: '行政办公' },
      { wfCateId: 6, cateName: '财务流程' }
    ])
    vi.spyOn(fmConfigApi, 'listCanAddWfModApi').mockResolvedValue(mockFlowModList)
    vi.spyOn(fmConfigApi, 'addFlowInfoFromModApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'createFlowInfoApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'updateFlowInfoApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'deleteFlowInfoApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'enableFlowInfoApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'disableFlowInfoApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'deleteFlowInfoBatchApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'enableFlowInfoBatchApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'disableFlowInfoBatchApi').mockResolvedValue({})
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  })

  it('初始加载流程类型下拉与分页参数', async () => {
    const wrapper = mount(FlowInfoView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(fmConfigApi.listFlowCateApi).toHaveBeenCalled()
    expect(fmConfigApi.pageFlowInfoApi).toHaveBeenCalledWith(
      expect.objectContaining({
        wfName: '',
        wfCateId: '',
        state: null,
        entId: '',
        deleteMark: 0,
        pageNo: 1,
        pageSize: 10
      })
    )
    expect(wrapper.text()).toContain('请假申请')
    expect(wrapper.text()).toContain('行政办公')
    expect(wrapper.text()).toContain('2026-11-05 10:00:00')
  })

  it('编辑行回填并打开流程信息编辑弹窗', async () => {
    const wrapper = mount(FlowInfoView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await wrapper
      .findAll('.row-actions button')
      .find((b) => b.text().includes('编辑'))!
      .trigger('click')
    await flushPromises()

    const dialog = wrapper.findComponent(FlowInfoEditDialog)
    expect(dialog.props('modelValue')).toBe(true)
    expect(dialog.props('flowInfo')).toEqual(expect.objectContaining({ wfId: 9 }))
    // 下拉使用页面级流程类型列表
    expect(dialog.props('cateList')).toEqual([
      { wfCateId: 5, cateName: '行政办公' },
      { wfCateId: 6, cateName: '财务流程' }
    ])
  })

  it('删除与启停按业务流程文案与主键链路', async () => {
    const wrapper = mount(FlowInfoView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await wrapper
      .findAll('.row-actions button')
      .find((b) => b.text().includes('删除'))!
      .trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认删除【请假申请】业务流程吗？',
      '提示',
      expect.anything()
    )
    expect(fmConfigApi.deleteFlowInfoApi).toHaveBeenCalledWith(9)

    await wrapper
      .findAll('.row-actions button')
      .find((b) => b.text().includes('停用'))!
      .trigger('click')
    await flushPromises()
    expect(fmConfigApi.disableFlowInfoApi).toHaveBeenCalledWith(9)
  })

  it('批量停用对已停用项前置拦截', async () => {
    const wrapper = mount(FlowInfoView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const checkboxes = wrapper.findAll('.el-table__body .el-checkbox__original')
    await checkboxes[1].trigger('change')
    await flushPromises()

    await wrapper
      .findAll('.toolbar-actions button')
      .find((b) => b.text().includes('批量停用'))!
      .trigger('click')
    await flushPromises()

    expect(ElMessage.warning).toHaveBeenCalledWith('不能停用已经停用的信息！')
    expect(fmConfigApi.disableFlowInfoBatchApi).not.toHaveBeenCalled()
  })
})

describe('FlowInfoModView 流程信息模板页', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(fmConfigApi, 'pageFlowInfoModApi').mockResolvedValue(page(mockFlowModList))
    vi.spyOn(fmConfigApi, 'listFlowCateModApi').mockResolvedValue(mockCateModList)
    vi.spyOn(fmConfigApi, 'createFlowInfoModApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'updateFlowInfoModApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'deleteFlowInfoModApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'enableFlowInfoModApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'disableFlowInfoModApi').mockResolvedValue({})
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  })

  it('初始加载流程类型模板下拉与列表', async () => {
    const wrapper = mount(FlowInfoModView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(fmConfigApi.listFlowCateModApi).toHaveBeenCalled()
    expect(fmConfigApi.pageFlowInfoModApi).toHaveBeenCalledWith(
      expect.objectContaining({ wfName: '', cateModId: '', state: null, deleteMark: 0 })
    )
    expect(wrapper.text()).toContain('请假模板')
    expect(wrapper.text()).toContain('财务模板')
    expect(wrapper.text()).toContain('2026-11-05 10:00:00')
  })

  it('删除与启停链路', async () => {
    const wrapper = mount(FlowInfoModView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await wrapper
      .findAll('.row-actions button')
      .find((b) => b.text().includes('删除'))!
      .trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认删除【请假模板】业务流程吗？',
      '提示',
      expect.anything()
    )
    expect(fmConfigApi.deleteFlowInfoModApi).toHaveBeenCalledWith(11)

    await wrapper
      .findAll('.row-actions button')
      .find((b) => b.text().includes('停用'))!
      .trigger('click')
    await flushPromises()
    expect(fmConfigApi.disableFlowInfoModApi).toHaveBeenCalledWith(11)
  })
})

describe('CateEditDialog 流程类型/模板编辑弹窗', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(fmConfigApi, 'createFlowCateApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'updateFlowCateApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'createFlowCateModApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'updateFlowCateModApi').mockResolvedValue({})
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  })

  it('cate 模式：空表单确定时拦截必填', async () => {
    const wrapper = mount(CateEditDialog, {
      props: { modelValue: true, mode: 'cate', cate: null },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    await confirmDialog(wrapper)
    expect(ElMessage.warning).toHaveBeenCalledWith('流程类型名称不能为空')
    expect(fmConfigApi.createFlowCateApi).not.toHaveBeenCalled()
  })

  it('cate 模式：无主键行走新增分支', async () => {
    const wrapper = mount(CateEditDialog, {
      props: {
        modelValue: true,
        mode: 'cate',
        cate: { cateName: '新增类型', cateIcon: 'fa fa-home', sort: 5, state: 1, cateDesc: '' }
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    await confirmDialog(wrapper)
    expect(fmConfigApi.createFlowCateApi).toHaveBeenCalledWith(
      expect.objectContaining({ cateName: '新增类型', cateIcon: 'fa fa-home', sort: 5 })
    )
    expect(fmConfigApi.updateFlowCateApi).not.toHaveBeenCalled()
    expect(ElMessage.success).toHaveBeenCalledWith('添加成功！')
  })

  it('cateMod 模式：带主键行走修改分支', async () => {
    const wrapper = mount(CateEditDialog, {
      props: {
        modelValue: true,
        mode: 'cateMod',
        cate: { cateModId: 20, cateName: '财务模板', sort: 10, state: 1, cateDesc: '' }
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    await confirmDialog(wrapper)
    expect(fmConfigApi.updateFlowCateModApi).toHaveBeenCalledWith(
      expect.objectContaining({ cateModId: 20, cateName: '财务模板' })
    )
    expect(fmConfigApi.createFlowCateModApi).not.toHaveBeenCalled()
  })
})

describe('FlowInfoEditDialog 流程信息编辑弹窗（LI-079②）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(fmConfigApi, 'createFlowInfoApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'updateFlowInfoApi').mockResolvedValue({})
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  })

  it('未选择流程类型（wfCateId 缺省）时拦截并提示，不发起请求', async () => {
    const wrapper = mount(FlowInfoEditDialog, {
      props: {
        modelValue: true,
        flowInfo: { wfName: '请假申请', sort: 10, state: 1, isCommon: 1 },
        cateList: [{ wfCateId: 5, cateName: '行政办公' }]
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    await confirmDialog(wrapper)
    expect(ElMessage.warning).toHaveBeenCalledWith('流程类型不能为空')
    expect(fmConfigApi.createFlowInfoApi).not.toHaveBeenCalled()
    expect(fmConfigApi.updateFlowInfoApi).not.toHaveBeenCalled()
  })

  it('wfCateId 为字符串 null 时同样拦截', async () => {
    const wrapper = mount(FlowInfoEditDialog, {
      props: {
        modelValue: true,
        flowInfo: { wfName: '请假申请', wfCateId: 'null', sort: 10, state: 1, isCommon: 1 },
        cateList: []
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    await confirmDialog(wrapper)
    expect(ElMessage.warning).toHaveBeenCalledWith('流程类型不能为空')
    expect(fmConfigApi.createFlowInfoApi).not.toHaveBeenCalled()
  })

  it('合法行按主键 wfId 走修改分支', async () => {
    const wrapper = mount(FlowInfoEditDialog, {
      props: {
        modelValue: true,
        flowInfo: { wfId: 9, wfName: '请假申请', wfCateId: 5, sort: 10, state: 1, isCommon: 1 },
        cateList: [{ wfCateId: 5, cateName: '行政办公' }]
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    await confirmDialog(wrapper)
    expect(fmConfigApi.updateFlowInfoApi).toHaveBeenCalledWith(
      expect.objectContaining({ wfId: 9, wfName: '请假申请', wfCateId: 5 })
    )
    expect(fmConfigApi.createFlowInfoApi).not.toHaveBeenCalled()
  })
})

describe('FlowInfoModEditDialog 流程信息模板编辑弹窗（LI-079②）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(fmConfigApi, 'createFlowInfoModApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'updateFlowInfoModApi').mockResolvedValue({})
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  })

  it('cateModId 为字符串 null 时拦截并提示', async () => {
    const wrapper = mount(FlowInfoModEditDialog, {
      props: {
        modelValue: true,
        flowMod: {
          wfName: '请假模板',
          wfCode: 'WF-LEAVE',
          cateModId: 'null',
          baseUrl: '/flow/holiday',
          sort: 10
        },
        cateModList: []
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    await confirmDialog(wrapper)
    expect(ElMessage.warning).toHaveBeenCalledWith('业务流程类型不能为空')
    expect(fmConfigApi.createFlowInfoModApi).not.toHaveBeenCalled()
  })

  it('合法行按主键 wfModId 走修改分支并携带 tacheType', async () => {
    const wrapper = mount(FlowInfoModEditDialog, {
      props: {
        modelValue: true,
        flowMod: {
          wfModId: 11,
          wfName: '请假模板',
          wfCode: 'WF-LEAVE',
          cateModId: 20,
          baseUrl: '/flow/holiday',
          mobUrl: '/flow/holiday',
          sort: 10,
          state: 1,
          isCommon: 1
        },
        cateModList: [{ cateModId: 20, cateName: '财务模板' }]
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    await confirmDialog(wrapper)
    expect(fmConfigApi.updateFlowInfoModApi).toHaveBeenCalledWith(
      expect.objectContaining({
        wfModId: 11,
        wfCode: 'WF-LEAVE',
        cateModId: 20,
        baseUrl: '/flow/holiday',
        tacheType: 2
      })
    )
    expect(fmConfigApi.createFlowInfoModApi).not.toHaveBeenCalled()
  })
})

describe('CateModSelectorDialog 从流程类型库中添加（LI-079③）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(fmConfigApi, 'listCanAddWfCateModApi').mockResolvedValue(mockCateModList)
    vi.spyOn(fmConfigApi, 'addFlowCateFromModApi').mockResolvedValue({})
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  })

  it('打开时加载可添加模板列表', async () => {
    const wrapper = mount(CateModSelectorDialog, {
      props: { modelValue: true },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(fmConfigApi.listCanAddWfCateModApi).toHaveBeenCalled()
    expect(wrapper.findComponent({ name: 'OaDialog' }).exists()).toBe(true)
  })

  it('未勾选任何模板点确定被拦截，不发送空串请求', async () => {
    const wrapper = mount(CateModSelectorDialog, {
      props: { modelValue: true },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    await confirmDialog(wrapper)
    expect(ElMessage.warning).toHaveBeenCalledWith('请至少选择一条模板记录')
    expect(fmConfigApi.addFlowCateFromModApi).not.toHaveBeenCalled()
  })

  it('勾选后确定提交去重逗号分隔的 cateModIds', async () => {
    const wrapper = mount(CateModSelectorDialog, {
      props: { modelValue: true },
      global: { plugins: [ElementPlus], stubs: { teleport: true } }
    })
    await flushPromises()

    const addBtn = wrapper.findAll('button').find((b) => b.text().includes('添加'))
    expect(addBtn).toBeTruthy()
    await addBtn!.trigger('click')
    await flushPromises()

    await confirmDialog(wrapper)
    expect(fmConfigApi.addFlowCateFromModApi).toHaveBeenCalledWith({ cateModIds: '20' })
    expect(ElMessage.success).toHaveBeenCalledWith('添加成功！')
  })
})

describe('FlowModSelectorDialog 从流程信息库中添加（LI-079③）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(fmConfigApi, 'listCanAddWfModApi').mockResolvedValue(mockFlowModList)
    vi.spyOn(fmConfigApi, 'addFlowInfoFromModApi').mockResolvedValue({})
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  })

  it('打开时加载可添加流程信息模板列表', async () => {
    const wrapper = mount(FlowModSelectorDialog, {
      props: { modelValue: true },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(fmConfigApi.listCanAddWfModApi).toHaveBeenCalled()
    expect(wrapper.findComponent({ name: 'OaDialog' }).exists()).toBe(true)
  })

  it('未勾选任何模板点确定被拦截，不发送空串请求', async () => {
    const wrapper = mount(FlowModSelectorDialog, {
      props: { modelValue: true },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    await confirmDialog(wrapper)
    expect(ElMessage.warning).toHaveBeenCalledWith('请至少选择一条模板记录')
    expect(fmConfigApi.addFlowInfoFromModApi).not.toHaveBeenCalled()
  })

  it('勾选后确定提交去重逗号分隔的 wfModIds', async () => {
    const wrapper = mount(FlowModSelectorDialog, {
      props: { modelValue: true },
      global: { plugins: [ElementPlus], stubs: { teleport: true } }
    })
    await flushPromises()

    const addBtn = wrapper.findAll('button').find((b) => b.text().includes('添加'))
    expect(addBtn).toBeTruthy()
    await addBtn!.trigger('click')
    await flushPromises()

    await confirmDialog(wrapper)
    expect(fmConfigApi.addFlowInfoFromModApi).toHaveBeenCalledWith({ wfModIds: '11' })
  })
})
