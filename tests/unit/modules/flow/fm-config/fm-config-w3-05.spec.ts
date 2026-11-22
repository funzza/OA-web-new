/**
 * 流程类型与信息配置（fm-config）Wave 3 W3-05 视觉与交互升级单元测试
 * 覆盖：
 * - P1-4：4 页主添加按钮澄空主色化（type="primary"）与批量工具条轻量化 plain 按钮（语义「启用」保留柔和成功态）
 * - P2-2：FlowCateView / FlowCateModView / CateModSelectorDialog 图标列空态回显 "—"（防御 Jackson null -> "" 与空白串）
 * - 契约回归：FlowCateView / FlowInfoView 自定义勾选与批量操作链路零变更、弹窗关闭重开全字段重置无残留
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import FlowCateView from '@/modules/flow/fm-config/views/FlowCateView.vue'
import FlowCateModView from '@/modules/flow/fm-config/views/FlowCateModView.vue'
import FlowInfoView from '@/modules/flow/fm-config/views/FlowInfoView.vue'
import FlowInfoModView from '@/modules/flow/fm-config/views/FlowInfoModView.vue'
import CateEditDialog from '@/modules/flow/fm-config/components/CateEditDialog.vue'
import CateModSelectorDialog from '@/modules/flow/fm-config/components/CateModSelectorDialog.vue'
import FlowInfoEditDialog from '@/modules/flow/fm-config/components/FlowInfoEditDialog.vue'
import FlowInfoModEditDialog from '@/modules/flow/fm-config/components/FlowInfoModEditDialog.vue'
import { resolveCateIconClass } from '@/modules/flow/fm-config/composables/fmConfigPure'
import * as fmConfigApi from '@/api/flow/fmConfig'

function page<T>(list: T[], total = list.length) {
  return { list, total, pageNo: 1, pageSize: 10, pages: 1 }
}

function mockMessageStub() {
  return { close: () => undefined }
}

describe('resolveCateIconClass（P2-2 图标空态归一化）', () => {
  it('空值、空串（Jackson null -> ""）与空白串统一返回空串', () => {
    expect(resolveCateIconClass(undefined)).toBe('')
    expect(resolveCateIconClass(null)).toBe('')
    expect(resolveCateIconClass('')).toBe('')
    expect(resolveCateIconClass('   ')).toBe('')
  })

  it('有效图标类自动去首尾空格并原样保留', () => {
    expect(resolveCateIconClass('fa fa-home')).toBe('fa fa-home')
    expect(resolveCateIconClass('  fa fa-star  ')).toBe('fa fa-star')
  })
})

describe('W3-05 P1-4 按钮澄空化统一与 P2-2 图标空态回显', () => {
  const originalConfirm = ElMessageBox.confirm

  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(fmConfigApi, 'pageFlowCateApi').mockResolvedValue(
      page([
        {
          wfCateId: 1,
          cateName: '人力资源类',
          cateIcon: '',
          cateDesc: '',
          sort: 1,
          state: 1
        },
        {
          wfCateId: 2,
          cateName: '行政办公类',
          cateIcon: 'fa fa-home',
          cateDesc: '办公审批',
          sort: 2,
          state: 0
        },
        {
          wfCateId: 3,
          cateName: '测试分类',
          cateIcon: '   ',
          cateDesc: '',
          sort: 3,
          state: 0
        }
      ])
    )
    vi.spyOn(fmConfigApi, 'pageFlowCateModApi').mockResolvedValue(
      page([
        { cateModId: 10, cateName: '无图标模板', cateIcon: '', sort: 1, state: 1 },
        { cateModId: 11, cateName: '带图标模板', cateIcon: 'fa fa-star', sort: 2, state: 0 }
      ])
    )
    vi.spyOn(fmConfigApi, 'pageFlowInfoApi').mockResolvedValue(
      page([
        {
          wfId: 21,
          wfName: '请假申请',
          wfCateId: 1,
          wfCateName: '人力资源类',
          createTime: '2026-11-22 10:00:00',
          state: 0
        }
      ])
    )
    vi.spyOn(fmConfigApi, 'listFlowCateApi').mockResolvedValue([
      { wfCateId: 1, cateName: '人力资源类' }
    ])
    vi.spyOn(fmConfigApi, 'pageFlowInfoModApi').mockResolvedValue(
      page([
        {
          wfModId: 31,
          wfName: '请假模板',
          wfCateModName: '人力资源类',
          createTime: '2026-11-22 10:00:00',
          state: 1
        }
      ])
    )
    vi.spyOn(fmConfigApi, 'listFlowCateModApi').mockResolvedValue([
      { cateModId: 10, cateName: '无图标模板' }
    ])
    vi.spyOn(fmConfigApi, 'listCanAddWfCateModApi').mockResolvedValue([
      { cateModId: 10, cateName: '无图标模板', cateIcon: '' },
      { cateModId: 11, cateName: '带图标模板', cateIcon: 'fa fa-book' }
    ])
    vi.spyOn(fmConfigApi, 'enableFlowCateBatchApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'enableFlowInfoBatchApi').mockResolvedValue({})
    Reflect.set(ElMessageBox, 'confirm', vi.fn().mockResolvedValue('confirm'))
    vi.spyOn(ElMessage, 'success').mockImplementation(mockMessageStub)
    vi.spyOn(ElMessage, 'warning').mockImplementation(mockMessageStub)
  })

  afterEach(() => {
    Reflect.set(ElMessageBox, 'confirm', originalConfirm)
  })

  it('FlowCateView：主按钮澄空蓝、批量按钮 plain 化、图标空态展示 "—" 且自定义勾选批量契约零变更', async () => {
    const wrapper = mount(FlowCateView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const toolbarButtons = wrapper.findAll('.toolbar-actions button')
    const addBtn = toolbarButtons.find((b) => b.text().includes('从流程类型库中添加'))!
    const delBtn = toolbarButtons.find((b) => b.text().includes('批量删除'))!
    const enableBtn = toolbarButtons.find((b) => b.text().includes('批量启用'))!
    const disableBtn = toolbarButtons.find((b) => b.text().includes('批量停用'))!

    expect(addBtn.classes()).toContain('el-button--primary')
    expect(addBtn.classes()).not.toContain('el-button--success')
    expect(delBtn.classes()).toEqual(expect.arrayContaining(['el-button--danger', 'is-plain']))
    expect(enableBtn.classes()).toEqual(expect.arrayContaining(['el-button--success', 'is-plain']))
    expect(disableBtn.classes()).toEqual(expect.arrayContaining(['el-button--warning', 'is-plain']))

    // 图标列：2 条空值（"" 与 "   "）回显 "—"，1 条有效图标渲染 <i>
    const emptyMarks = wrapper.findAll('.el-table__body .icon-empty')
    expect(emptyMarks.length).toBe(2)
    expect(emptyMarks.every((el) => el.text() === '—')).toBe(true)
    expect(wrapper.find('.el-table__body i.fa.fa-home').exists()).toBe(true)

    // 自定义勾选与批量启用契约回归（勾选第 2、3 行 state=0 后点批量启用）
    const checkboxes = wrapper.findAll('.el-table__body .el-checkbox__original')
    await checkboxes[1].trigger('change')
    await checkboxes[2].trigger('change')
    await flushPromises()

    await enableBtn.trigger('click')
    await flushPromises()
    expect(fmConfigApi.enableFlowCateBatchApi).toHaveBeenCalledWith([2, 3])
  })

  it('FlowCateModView：主按钮澄空蓝且图标列空值回显 "—"', async () => {
    const wrapper = mount(FlowCateModView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const addBtn = wrapper
      .findAll('.toolbar-actions button')
      .find((b) => b.text().includes('添加'))!
    expect(addBtn.classes()).toContain('el-button--primary')
    expect(addBtn.classes()).not.toContain('el-button--success')

    const emptyMarks = wrapper.findAll('.el-table__body .icon-empty')
    expect(emptyMarks.length).toBe(1)
    expect(emptyMarks[0].text()).toBe('—')
    expect(wrapper.find('.el-table__body i.fa.fa-star').exists()).toBe(true)
  })

  it('FlowInfoView：主按钮澄空蓝、批量按钮 plain 化且自定义勾选批量启用正常提交', async () => {
    const wrapper = mount(FlowInfoView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const toolbarButtons = wrapper.findAll('.toolbar-actions button')
    const addBtn = toolbarButtons.find((b) => b.text().includes('添加'))!
    const delBtn = toolbarButtons.find((b) => b.text().includes('批量删除'))!
    const enableBtn = toolbarButtons.find((b) => b.text().includes('批量启用'))!
    const disableBtn = toolbarButtons.find((b) => b.text().includes('批量停用'))!

    expect(addBtn.classes()).toContain('el-button--primary')
    expect(addBtn.classes()).not.toContain('el-button--success')
    expect(delBtn.classes()).toEqual(expect.arrayContaining(['el-button--danger', 'is-plain']))
    expect(enableBtn.classes()).toEqual(expect.arrayContaining(['el-button--success', 'is-plain']))
    expect(disableBtn.classes()).toEqual(expect.arrayContaining(['el-button--warning', 'is-plain']))

    const checkboxes = wrapper.findAll('.el-table__body .el-checkbox__original')
    await checkboxes[0].trigger('change')
    await flushPromises()

    await enableBtn.trigger('click')
    await flushPromises()
    expect(fmConfigApi.enableFlowInfoBatchApi).toHaveBeenCalledWith([21])
  })

  it('FlowInfoModView：主按钮澄空蓝', async () => {
    const wrapper = mount(FlowInfoModView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const addBtn = wrapper
      .findAll('.toolbar-actions button')
      .find((b) => b.text().includes('添加'))!
    expect(addBtn.classes()).toContain('el-button--primary')
    expect(addBtn.classes()).not.toContain('el-button--success')
  })

  it('CateModSelectorDialog：待选与已选表图标列空值均回显 "—"', async () => {
    const wrapper = mount(CateModSelectorDialog, {
      props: { modelValue: true },
      global: { plugins: [ElementPlus], stubs: { teleport: true } }
    })
    await flushPromises()

    const emptyBefore = wrapper.findAll('.el-table__body .icon-empty')
    expect(emptyBefore.length).toBe(1)
    expect(emptyBefore[0].text()).toBe('—')
    expect(wrapper.find('.el-table__body i.fa.fa-book').exists()).toBe(true)

    // 将无图标模板移入右侧已选列表，确认右侧同样回显 "—"
    const addButtons = wrapper.findAll('button').filter((b) => b.text().trim() === '添加')
    await addButtons[0].trigger('click')
    await flushPromises()

    const emptyAfter = wrapper.findAll('.el-table__body .icon-empty')
    expect(emptyAfter.length).toBe(1)
    expect(emptyAfter[0].text()).toBe('—')
  })
})

describe('W3-05 弹窗关闭重开全字段重置回归', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(fmConfigApi, 'createFlowCateModApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'updateFlowCateModApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'createFlowInfoApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'updateFlowInfoApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'createFlowInfoModApi').mockResolvedValue({})
    vi.spyOn(fmConfigApi, 'updateFlowInfoModApi').mockResolvedValue({})
    vi.spyOn(ElMessage, 'success').mockImplementation(mockMessageStub)
    vi.spyOn(ElMessage, 'warning').mockImplementation(mockMessageStub)
  })

  it('CateEditDialog 编辑关闭后切新增态不残留旧主键与名称', async () => {
    const wrapper = mount(CateEditDialog, {
      props: {
        modelValue: true,
        mode: 'cateMod',
        cate: { cateModId: 99, cateName: '旧模板名称', cateIcon: 'fa fa-home', sort: 5, state: 0 }
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    await wrapper.setProps({ modelValue: false, cate: null })
    await flushPromises()
    await wrapper.setProps({ modelValue: true, cate: null })
    await flushPromises()

    wrapper.findComponent({ name: 'OaDialog' }).vm.$emit('confirm')
    await flushPromises()

    expect(ElMessage.warning).toHaveBeenCalledWith('流程类型名称不能为空')
    expect(fmConfigApi.updateFlowCateModApi).not.toHaveBeenCalled()
    expect(fmConfigApi.createFlowCateModApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('FlowInfoEditDialog 与 FlowInfoModEditDialog 关闭重开新增态清空全部旧值', async () => {
    const infoWrapper = mount(FlowInfoEditDialog, {
      props: {
        modelValue: true,
        flowInfo: { wfId: 88, wfName: '旧流程', wfCateId: 1, sort: 3, state: 0, isCommon: 0 },
        cateList: [{ wfCateId: 1, cateName: '人力资源类' }]
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    await infoWrapper.setProps({ modelValue: false, flowInfo: null })
    await flushPromises()
    await infoWrapper.setProps({ modelValue: true, flowInfo: null })
    await flushPromises()

    infoWrapper.findComponent({ name: 'OaDialog' }).vm.$emit('confirm')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith('流程名称不能为空')
    expect(fmConfigApi.updateFlowInfoApi).not.toHaveBeenCalled()
    infoWrapper.unmount()

    const modWrapper = mount(FlowInfoModEditDialog, {
      props: {
        modelValue: true,
        flowMod: {
          wfModId: 77,
          wfName: '旧模板流程',
          wfCode: 'WF_OLD',
          cateModId: 10,
          baseUrl: '/old',
          sort: 2,
          state: 0,
          isCommon: 0
        },
        cateModList: [{ cateModId: 10, cateName: '无图标模板' }]
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    await modWrapper.setProps({ modelValue: false, flowMod: null })
    await flushPromises()
    await modWrapper.setProps({ modelValue: true, flowMod: null })
    await flushPromises()

    modWrapper.findComponent({ name: 'OaDialog' }).vm.$emit('confirm')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith('业务流程名称不能为空')
    expect(fmConfigApi.updateFlowInfoModApi).not.toHaveBeenCalled()
    modWrapper.unmount()
  })
})
