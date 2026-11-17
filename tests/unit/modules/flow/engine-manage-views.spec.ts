/**
 * 流程引擎配置管理模块视图单测（任务卡 T-0019 §6.4）
 * 覆盖：环节管理 CRUD、流程模板管理与流程图绘制保存（LI-081）、
 * 流程应用与环节调度规则配置（含 LI-080 无死锁验证）、
 * 流程规则组与虚拟部门人员管理、/workflow/wfdraw 与 /workflow/wfshow 独立页面渲染。
 * 由四个并行执行代理的分块单测合并而成（接口全部 spy mock，不依赖后端）。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { DOMWrapper, mount, flushPromises } from '@vue/test-utils'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import FlowTacheView from '@/modules/flow/engine-manage/views/FlowTacheView.vue'
import TacheEditDialog from '@/modules/flow/engine-manage/components/TacheEditDialog.vue'
import TacheSelectorDialog from '@/modules/flow/engine-manage/components/TacheSelectorDialog.vue'
import FlowProcModView from '@/modules/flow/engine-manage/views/FlowProcModView.vue'
import ProcModEditDialog from '@/modules/flow/engine-manage/components/ProcModEditDialog.vue'
import WfDiagramDesigner from '@/modules/flow/engine-manage/components/WfDiagramDesigner.vue'
import WfDiagramPreview from '@/modules/flow/engine-manage/components/WfDiagramPreview.vue'
import WfDrawView from '@/modules/flow/engine-manage/views/WfDrawView.vue'
import WfShowView from '@/modules/flow/engine-manage/views/WfShowView.vue'
import FlowApplyView from '@/modules/flow/engine-manage/views/FlowApplyView.vue'
import ProcAppPanel from '@/modules/flow/engine-manage/components/ProcAppPanel.vue'
import ProcScheduPanel from '@/modules/flow/engine-manage/components/ProcScheduPanel.vue'
import FlowRuleGroupView from '@/modules/flow/engine-manage/views/FlowRuleGroupView.vue'
import RuleGroupWorkspace from '@/modules/flow/engine-manage/components/RuleGroupWorkspace.vue'
import * as engineApi from '@/api/flow/engineManage'
import * as orgApi from '@/api/sys/org'
import * as staffApi from '@/api/staff'
import {
  validateFlowGroupForm,
  validateVirtualOrgForm
} from '@/modules/flow/engine-manage/composables/useRuleGroup'

/** 路由 query 可变桩（wfdraw / wfshow 页面读取路由参数） */
const routerMock = vi.hoisted(() => ({
  query: {} as Record<string, string>,
  push: vi.fn()
}))

vi.mock('vue-router', () => ({
  useRoute: () => routerMock,
  useRouter: () => routerMock
}))

/** 合法流程图数据（开始 → 工作环节 → 结束） */
const validDiagram = {
  modId: 10001,
  modName: '测试模板',
  nodeDataArray: JSON.stringify([
    { key: 'K1', stepType: '0', text: '开始', figure: 'Circle', loc: '60 60' },
    { key: 'K2', stepType: '2', text: '工作节点', tacheId: '5', loc: '260 60' },
    { key: 'K3', stepType: '1', text: '结束', figure: 'Circle', loc: '660 60' }
  ]),
  linkDataArray: JSON.stringify([
    { lineId: 'L1', from: 'K1', to: 'K2' },
    { lineId: 'L2', from: 'K2', to: 'K3' }
  ])
}

/** 仅有开始节点的非法流程图（缺工作节点与结束节点） */
const invalidDiagram = {
  modId: 10001,
  nodeDataArray: JSON.stringify([
    { key: 'K1', stepType: '0', text: '开始', figure: 'Circle', loc: '60 60' }
  ]),
  linkDataArray: JSON.stringify([])
}

const procModMockList = [
  { modId: 10001, modName: '请假流程模板', modDesc: '员工请假', state: 1, sort: 10 },
  { modId: 10002, modName: '报销流程模板', modDesc: '费用报销', state: 0, sort: 20 }
]

describe('流程模板管理与流程图设计器（/flow/procmod、/workflow/wfdraw、/workflow/wfshow）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    routerMock.query = {}

    vi.spyOn(engineApi, 'pageProcModApi').mockResolvedValue({
      list: procModMockList,
      total: 2,
      pageNo: 1,
      pageSize: 10,
      pages: 1
    })
    vi.spyOn(engineApi, 'addProcModApi').mockResolvedValue({})
    vi.spyOn(engineApi, 'updateProcModApi').mockResolvedValue({})
    vi.spyOn(engineApi, 'deleteProcModApi').mockResolvedValue({})
    vi.spyOn(engineApi, 'enableProcModApi').mockResolvedValue({})
    vi.spyOn(engineApi, 'disableProcModApi').mockResolvedValue({})
    vi.spyOn(engineApi, 'deleteProcModBatchApi').mockResolvedValue({})
    vi.spyOn(engineApi, 'enableProcModBatchApi').mockResolvedValue({})
    vi.spyOn(engineApi, 'disableProcModBatchApi').mockResolvedValue({})
    vi.spyOn(engineApi, 'getProcModDetailApi').mockResolvedValue(validDiagram)
    vi.spyOn(engineApi, 'getProcModDetailByWfIdApi').mockResolvedValue(validDiagram)
    vi.spyOn(engineApi, 'saveProcModDetailApi').mockResolvedValue({})
    vi.spyOn(engineApi, 'pageTacheApi').mockResolvedValue({
      list: [{ tacheId: 88, tacheName: '测试环节', tacheDesc: '环节简介', tacheType: 2, state: 1 }],
      total: 1,
      pageNo: 1,
      pageSize: 8,
      pages: 1
    })

    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    vi.spyOn(ElMessageBox, 'prompt').mockResolvedValue({ value: '条件A' } as never)
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
  })

  /** 挂载模板列表主视图 */
  function mountProcModView() {
    return mount(FlowProcModView, { global: { plugins: [ElementPlus] } })
  }

  it('模板列表初始加载并回显名称、描述与启用状态', async () => {
    const wrapper = mountProcModView()
    await flushPromises()

    expect(engineApi.pageProcModApi).toHaveBeenCalledWith(
      expect.objectContaining({
        pageNo: 1,
        pageSize: 10,
        modName: '',
        state: null,
        deleteMark: 0
      })
    )

    const text = wrapper.text()
    expect(text).toContain('请假流程模板')
    expect(text).toContain('报销流程模板')
    expect(text).toContain('员工请假')
    expect(text).toContain('已启用')
    expect(text).toContain('未启用')
  })

  it('查询与重置联动分页参数并重新加载', async () => {
    const wrapper = mountProcModView()
    await flushPromises()

    const input = wrapper.find('.query-input input')
    await input.setValue('请假')
    await wrapper.find('.search-actions button.el-button--primary').trigger('click')
    await flushPromises()

    expect(engineApi.pageProcModApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ modName: '请假', pageNo: 1 })
    )

    await wrapper.find('.search-actions button.reset-btn').trigger('click')
    await flushPromises()

    expect(engineApi.pageProcModApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ modName: '', state: null, pageNo: 1 })
    )
  })

  it('批量启用/停用/删除：选中校验、确认与接口入参', async () => {
    const wrapper = mountProcModView()
    await flushPromises()

    const oaTable = wrapper.findComponent({ name: 'OaTable' })
    oaTable.vm.$emit('selection-change', procModMockList)
    await flushPromises()

    // 批量启用拦截：第 1 行已启用
    const enableBtn = wrapper
      .findAll('.toolbar-actions button')
      .find((b) => b.text().includes('批量启用'))
    await enableBtn!.trigger('click')
    expect(ElMessage.warning).toHaveBeenCalledWith('不能启用已经启用的信息！')
    expect(engineApi.enableProcModBatchApi).not.toHaveBeenCalled()

    // 批量停用拦截：第 2 行已停用
    const disableBtn = wrapper
      .findAll('.toolbar-actions button')
      .find((b) => b.text().includes('批量停用'))
    await disableBtn!.trigger('click')
    expect(ElMessage.warning).toHaveBeenCalledWith('不能停用已经停用的信息！')
    expect(engineApi.disableProcModBatchApi).not.toHaveBeenCalled()

    // 批量删除：确认后以 modId 数组为请求体
    const deleteBtn = wrapper
      .findAll('.toolbar-actions button')
      .find((b) => b.text().includes('批量删除'))
    await deleteBtn!.trigger('click')
    await flushPromises()

    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认删除选中的信息吗？',
      '提示',
      expect.anything()
    )
    expect(engineApi.deleteProcModBatchApi).toHaveBeenCalledWith([10001, 10002])
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')
  })

  it('行内操作：编辑、停用、启用、删除与绘制流程页签切换', async () => {
    const wrapper = mountProcModView()
    await flushPromises()

    // 停用第 1 行（state=1）
    const disableBtn = wrapper.findAll('.row-actions button').find((b) => b.text().includes('停用'))
    await disableBtn!.trigger('click')
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确定停用【请假流程模板】模板吗？',
      '提示',
      expect.anything()
    )
    expect(engineApi.disableProcModApi).toHaveBeenCalledWith(10001)
    expect(ElMessage.success).toHaveBeenCalledWith('已停用！')

    // 启用第 2 行（state=0）
    const enableBtn = wrapper.findAll('.row-actions button').find((b) => b.text().includes('启用'))
    await enableBtn!.trigger('click')
    expect(engineApi.enableProcModApi).toHaveBeenCalledWith(10002)
    expect(ElMessage.success).toHaveBeenCalledWith('已启用！')

    // 删除第 1 行
    const deleteBtn = wrapper.findAll('.row-actions button').find((b) => b.text().includes('删除'))
    await deleteBtn!.trigger('click')
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认删除【请假流程模板】模板吗？',
      '提示',
      expect.anything()
    )
    expect(engineApi.deleteProcModApi).toHaveBeenCalledWith(10001)
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')

    // 绘制流程：切到绘制页签并按 modId 加载流程图
    const drawBtn = wrapper
      .findAll('.row-actions button')
      .find((b) => b.text().includes('绘制流程'))
    await drawBtn!.trigger('click')
    await flushPromises()

    expect(engineApi.getProcModDetailApi).toHaveBeenCalledWith(10001)
    expect(wrapper.findComponent(WfDiagramDesigner).exists()).toBe(true)
    expect(wrapper.text()).toContain('【请假流程模板】流程绘制')
  })

  it('ProcModEditDialog 新增校验与保存入参', async () => {
    const container = document.createElement('div')
    document.body.appendChild(container)

    const wrapper = mount(ProcModEditDialog, {
      props: { modelValue: true, editingMod: null, appendToBody: false },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 1. 模板名称为空 → 校验拦截，不请求
    const oaDialog = wrapper.findComponent({ name: 'OaDialog' })
    oaDialog.vm.$emit('confirm')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith('模板名称不能为空')
    expect(engineApi.addProcModApi).not.toHaveBeenCalled()

    // 2. 排序为负 → 校验拦截
    const sortInput = wrapper.findAll('.procmod-form input').at(-1)!
    await sortInput.setValue('-3')
    const nameInput = wrapper.findAll('.procmod-form input')[0]
    await nameInput.setValue('新增模板')
    oaDialog.vm.$emit('confirm')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith('大于等于0的数字')
    expect(engineApi.addProcModApi).not.toHaveBeenCalled()

    // 3. 合法输入 → 新增，保存体含 modName/modDesc/modType/modListener/sort/state
    await sortInput.setValue('20')
    oaDialog.vm.$emit('confirm')
    await flushPromises()

    expect(engineApi.addProcModApi).toHaveBeenCalledWith(
      expect.objectContaining({
        modName: '新增模板',
        modDesc: '',
        modType: 1,
        modListener: '',
        sort: 20,
        state: 1
      })
    )
    expect(ElMessage.success).toHaveBeenCalledWith('添加成功！')
    expect(wrapper.emitted('saved')).toBeTruthy()

    wrapper.unmount()
    container.remove()
  })

  it('ProcModEditDialog 编辑回显并走修改接口', async () => {
    const container = document.createElement('div')
    document.body.appendChild(container)

    const wrapper = mount(ProcModEditDialog, {
      props: { modelValue: true, editingMod: procModMockList[0], appendToBody: false },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect((wrapper.findAll('.procmod-form input')[0].element as HTMLInputElement).value).toBe(
      '请假流程模板'
    )

    wrapper.findComponent({ name: 'OaDialog' }).vm.$emit('confirm')
    await flushPromises()

    expect(engineApi.updateProcModApi).toHaveBeenCalledWith(
      expect.objectContaining({
        modId: 10001,
        modName: '请假流程模板',
        modDesc: '员工请假',
        state: 1,
        sort: 10
      })
    )
    expect(ElMessage.success).toHaveBeenCalledWith('修改成功！')

    wrapper.unmount()
    container.remove()
  })

  it('设计器：加载详情渲染节点与连线', async () => {
    const wrapper = mount(WfDiagramDesigner, {
      props: { processMod: { modId: 10001, modName: '测试模板' } },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(engineApi.getProcModDetailApi).toHaveBeenCalledWith(10001)
    expect(wrapper.findAll('.wf-node')).toHaveLength(3)
    expect(wrapper.findAll('.wf-link')).toHaveLength(2)
    expect(wrapper.text()).toContain('【测试模板】流程绘制')
    expect(wrapper.find('.designer-caption').text()).toContain('流程绘制')
  })

  it('设计器：添加节点、拖拽移动与连线', async () => {
    const wrapper = mount(WfDiagramDesigner, {
      props: { processMod: { modId: 10001, modName: '测试模板' } },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const beforeCount = wrapper.findAll('.wf-node').length

    // 点击调色板“工作环节”按钮新增节点
    const paletteButtons = wrapper.findAll('.palette-item')
    const taskButton = paletteButtons.find((b) => b.text().includes('工作环节'))!
    await taskButton.trigger('click')
    await flushPromises()

    expect(wrapper.findAll('.wf-node')).toHaveLength(beforeCount + 1)
    expect(wrapper.text()).toContain('工作节点')

    // 拖拽第一个节点：mousedown → mousemove → mouseup
    const firstNode = wrapper.findAll('.wf-node')[0]
    await firstNode.trigger('mousedown', { clientX: 100, clientY: 100 })
    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 150, clientY: 140 }))
    window.dispatchEvent(new MouseEvent('mouseup'))
    await flushPromises()

    const movedTransform = wrapper.findAll('.wf-node')[0].attributes('transform')
    expect(movedTransform).toBe('translate(110 100)')

    // 连线模式：点源节点再点目标节点（新增节点与起始节点之间原本无连线）
    await wrapper.findAll('.designer-actions button')[0].trigger('click')
    await flushPromises()
    const linkCountBefore = wrapper.findAll('.wf-link').length

    const nodes = wrapper.findAll('.wf-node')
    await nodes[0].trigger('click')
    await nodes[nodes.length - 1].trigger('click')
    await flushPromises()

    expect(wrapper.findAll('.wf-link')).toHaveLength(linkCountBefore + 1)

    // 点击连线后进入选中态（is-selected 高亮类）
    await wrapper.findAll('.wf-link-hit')[0].trigger('click')
    await flushPromises()
    expect(wrapper.find('.wf-link.is-selected').exists()).toBe(true)

    // 点击节点后节点进入选中态
    await wrapper.findAll('.wf-node')[0].trigger('click')
    await flushPromises()
    expect(wrapper.find('.wf-node.is-selected').exists()).toBe(true)
  })

  it('设计器：双击工作节点绑定环节并回填 tacheId 与 text', async () => {
    const wrapper = mount(WfDiagramDesigner, {
      props: { processMod: { modId: 10001, modName: '测试模板' } },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 第 2 个节点为工作环节节点
    const workNode = wrapper.findAll('.wf-node')[1]
    await workNode.trigger('dblclick')
    await flushPromises()

    const selector = wrapper.findComponent(TacheSelectorDialog)
    expect(selector.exists()).toBe(true)
    expect(selector.props('modelValue')).toBe(true)

    // 确认选择环节：回填 text 与 tacheId
    selector.vm.$emit('confirm', { tacheId: 88, tacheName: '测试环节' })
    await flushPromises()

    expect(wrapper.findAll('.wf-node')[1].text()).toContain('测试环节')
    expect(selector.props('modelValue')).toBe(false)

    // 开始节点双击提示不可编辑
    await wrapper.findAll('.wf-node')[0].trigger('dblclick')
    expect(ElMessage.warning).toHaveBeenCalledWith('开始和结束节点不可编辑。')
  })

  it('设计器：双击连线编辑条件文本（text 与 condition 同步）', async () => {
    const wrapper = mount(WfDiagramDesigner, {
      props: { processMod: { modId: 10001, modName: '测试模板' } },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    await wrapper.findAll('.wf-link-hit')[0].trigger('dblclick')
    await flushPromises()

    expect(ElMessageBox.prompt).toHaveBeenCalled()
    expect(wrapper.findAll('.wf-link-text')[0].text()).toContain('条件A')
  })

  it('设计器：Delete 键删除选中节点及其连线', async () => {
    const wrapper = mount(WfDiagramDesigner, {
      props: { processMod: { modId: 10001, modName: '测试模板' } },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const nodeCount = wrapper.findAll('.wf-node').length
    const linkCount = wrapper.findAll('.wf-link').length

    // 选中第 2 个节点（含 2 条关联连线）后按 Delete
    await wrapper.findAll('.wf-node')[1].trigger('click')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete' }))
    await flushPromises()

    expect(wrapper.findAll('.wf-node')).toHaveLength(nodeCount - 1)
    expect(wrapper.findAll('.wf-link')).toHaveLength(linkCount - 2)
  })

  it('设计器：非法图保存被拓扑校验拦截且不发起请求', async () => {
    vi.spyOn(engineApi, 'getProcModDetailApi').mockResolvedValue(invalidDiagram)

    const wrapper = mount(WfDiagramDesigner, {
      props: { processMod: { modId: 10001, modName: '测试模板' } },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const saveBtn = wrapper
      .findAll('.designer-actions button')
      .find((b) => b.text().includes('保存流程设计图'))!
    await saveBtn.trigger('click')
    await flushPromises()

    expect(ElMessage.warning).toHaveBeenCalledWith('流程没有工作节点，请配置工作节点。')
    expect(engineApi.saveProcModDetailApi).not.toHaveBeenCalled()
  })

  it('设计器：合法图保存提交五字段载荷', async () => {
    const wrapper = mount(WfDiagramDesigner, {
      props: { processMod: { modId: 10001, modName: '测试模板' } },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const saveBtn = wrapper
      .findAll('.designer-actions button')
      .find((b) => b.text().includes('保存流程设计图'))!
    await saveBtn.trigger('click')
    await flushPromises()

    expect(engineApi.saveProcModDetailApi).toHaveBeenCalledTimes(1)
    const payload = (engineApi.saveProcModDetailApi as unknown as { mock: { calls: unknown[][] } })
      .mock.calls[0][0] as Record<string, string>

    expect(payload.class).toBe('"go.GraphLinksModel"')
    expect(payload.modelData).toBe(JSON.stringify({ position: '-5 -5' }))
    expect(payload.modId).toBe('10001')

    const nodes = JSON.parse(payload.nodeDataArray) as Array<Record<string, string>>
    const links = JSON.parse(payload.linkDataArray) as Array<Record<string, string>>
    expect(nodes).toHaveLength(3)
    expect(nodes.every((item) => typeof item.stepType === 'string')).toBe(true)
    expect(nodes.every((item) => typeof item.key === 'string')).toBe(true)
    expect(links).toHaveLength(2)
    expect(
      links.every((item) => typeof item.from === 'string' && typeof item.to === 'string')
    ).toBe(true)
    expect(ElMessage.success).toHaveBeenCalledWith('保存成功！')
    expect(wrapper.emitted('saved')).toBeTruthy()
  })

  it('设计器：无 modId 时提示未找到流程模板', async () => {
    const wrapper = mount(WfDiagramDesigner, {
      props: { processMod: null },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(ElMessage.error).toHaveBeenCalledWith('未找到您所配置的流程模板')
    expect(engineApi.getProcModDetailApi).not.toHaveBeenCalled()
    expect(wrapper.find('.designer-caption').text()).toBe('流程模板绘制')
  })

  it('设计器：绘制指南弹窗展示节点与操作说明', async () => {
    const wrapper = mount(WfDiagramDesigner, {
      props: { processMod: { modId: 10001, modName: '测试模板' } },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const helpBtn = wrapper
      .findAll('.designer-actions button')
      .find((b) => b.text().includes('绘制指南'))!
    await helpBtn.trigger('click')
    await flushPromises()

    // 弹窗内容经 teleport 挂载到 body，直接断言文档文本
    expect(document.body.textContent).toContain('流程节点介绍')
    expect(document.body.textContent).toContain('操作帮助说明')
    expect(document.body.textContent).toContain('开始节点')
    expect(document.body.textContent).toContain('节点连线')
  })

  it('查看器：按 modId 加载并渲染，空参提示未找到流程模板', async () => {
    const wrapper = mount(WfDiagramPreview, {
      props: { modId: 10001, wfName: '测试流程' },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(engineApi.getProcModDetailApi).toHaveBeenCalledWith(10001)
    expect(wrapper.findAll('.preview-node')).toHaveLength(3)
    expect(wrapper.findAll('.preview-link')).toHaveLength(2)
    expect(wrapper.text()).toContain('【测试流程】模板流程图')

    // 空参数：提示未找到流程模板且不渲染节点
    mount(WfDiagramPreview, { props: {}, global: { plugins: [ElementPlus] } })
    await flushPromises()
    expect(ElMessage.error).toHaveBeenCalledWith('未找到您所配置的流程模板')
  })

  it('查看器：按 wfId 加载（兼容旧两种加载方式）', async () => {
    const wrapper = mount(WfDiagramPreview, {
      props: { wfId: 394528203026432 },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(engineApi.getProcModDetailByWfIdApi).toHaveBeenCalledWith(394528203026432)
    expect(wrapper.findAll('.preview-node')).toHaveLength(3)
  })

  it('wfdraw 页面：带 modId 渲染设计器，无参数给空态', async () => {
    routerMock.query = { modId: '10001' }
    const wrapper = mount(WfDrawView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(engineApi.getProcModDetailApi).toHaveBeenCalledWith('10001')
    expect(wrapper.findComponent(WfDiagramDesigner).exists()).toBe(true)

    routerMock.query = {}
    const emptyWrapper = mount(WfDrawView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    expect(emptyWrapper.text()).toContain('未获取到流程模板参数')
    expect(emptyWrapper.findComponent(WfDiagramDesigner).exists()).toBe(false)
  })

  it('wfshow 页面：wfId 优先、兼容 modId，无参数给空态', async () => {
    routerMock.query = { wfId: '394528203026432', modId: '10001' }
    const wrapper = mount(WfShowView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(engineApi.getProcModDetailByWfIdApi).toHaveBeenCalledWith(394528203026432)
    expect(engineApi.getProcModDetailApi).not.toHaveBeenCalled()
    expect(wrapper.findComponent(WfDiagramPreview).exists()).toBe(true)

    routerMock.query = { modId: '10001' }
    mount(WfShowView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    expect(engineApi.getProcModDetailApi).toHaveBeenCalledWith(10001)

    routerMock.query = {}
    const emptyWrapper = mount(WfShowView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    expect(emptyWrapper.text()).toContain('未获取到流程参数')
    expect(emptyWrapper.findComponent(WfDiagramPreview).exists()).toBe(false)
  })
})

describe('环节配置（/flow/tache）', () => {
  const mockTacheList = [
    { tacheId: 1, tacheName: '起草', tacheDesc: '流程起草环节', tacheType: 2, state: 1 },
    { tacheId: 2, tacheName: '审核', tacheDesc: '流程审核环节', tacheType: 2, state: 0 }
  ]

  beforeEach(() => {
    vi.clearAllMocks()

    vi.spyOn(engineApi, 'pageTacheApi').mockResolvedValue({
      list: mockTacheList,
      total: 2,
      pageNo: 1,
      pageSize: 10,
      pages: 1
    })
    vi.spyOn(engineApi, 'addTacheApi').mockResolvedValue({} as never)
    vi.spyOn(engineApi, 'updateTacheApi').mockResolvedValue({} as never)
    vi.spyOn(engineApi, 'deleteTacheApi').mockResolvedValue({} as never)
    vi.spyOn(engineApi, 'enableTacheApi').mockResolvedValue({} as never)
    vi.spyOn(engineApi, 'disableTacheApi').mockResolvedValue({} as never)
    vi.spyOn(engineApi, 'deleteTacheBatchApi').mockResolvedValue({} as never)
    vi.spyOn(engineApi, 'enableTacheBatchApi').mockResolvedValue({} as never)
    vi.spyOn(engineApi, 'disableTacheBatchApi').mockResolvedValue({} as never)

    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
  })

  it('列表初始加载参数与渲染', async () => {
    const wrapper = mount(FlowTacheView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(engineApi.pageTacheApi).toHaveBeenCalledWith(
      expect.objectContaining({
        tacheName: '',
        state: null,
        entId: '',
        deleteMark: 0,
        pageNo: 1,
        pageSize: 10
      })
    )

    const text = wrapper.text()
    expect(text).toContain('起草')
    expect(text).toContain('审核')
    expect(text).toContain('流程起草环节')
    expect(text).toContain('已启用')
    expect(text).toContain('未启用')
  })

  it('查询与重置触发条件联动并重载数据', async () => {
    const wrapper = mount(FlowTacheView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const nameInput = wrapper.find('input[placeholder="环节名称"]')
    await nameInput.setValue('审批')

    const searchBtn = wrapper.find('.search-actions button.el-button--primary')
    await searchBtn.trigger('click')
    await flushPromises()

    expect(engineApi.pageTacheApi).toHaveBeenLastCalledWith(
      expect.objectContaining({
        tacheName: '审批',
        pageNo: 1
      })
    )

    const resetBtn = wrapper.find('.search-actions button.reset-btn')
    await resetBtn.trigger('click')
    await flushPromises()

    expect(engineApi.pageTacheApi).toHaveBeenLastCalledWith(
      expect.objectContaining({
        tacheName: '',
        state: null,
        pageNo: 1
      })
    )
  })

  it('添加弹窗打开与必填校验拦截', async () => {
    const wrapper = mount(FlowTacheView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const addBtn = wrapper.findAll('.toolbar-actions button').find((b) => b.text().includes('添加'))
    expect(addBtn).toBeTruthy()
    await addBtn!.trigger('click')
    await flushPromises()

    const editDialog = wrapper.findComponent(TacheEditDialog)
    expect(editDialog.props('modelValue')).toBe(true)

    // 环节名称为空时提交被校验拦截
    const oaDialog = wrapper.findComponent({ name: 'OaDialog' })
    oaDialog.vm.$emit('confirm')
    await flushPromises()

    expect(ElMessage.warning).toHaveBeenCalledWith('环节名称不能为空')
    expect(engineApi.addTacheApi).not.toHaveBeenCalled()
  })

  it('TacheEditDialog 新增保存成功链路', async () => {
    const container = document.createElement('div')
    document.body.appendChild(container)

    const wrapper = mount(TacheEditDialog, {
      props: {
        modelValue: true,
        tache: null,
        appendToBody: false
      },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 默认值：环节类型 2、启用状态 1
    const nameInput = wrapper.find('input[placeholder="请输入环节名称"]')
    expect((nameInput.element as HTMLInputElement).value).toBe('')
    await nameInput.setValue('测试环节')

    wrapper.findComponent({ name: 'OaDialog' }).vm.$emit('confirm')
    await flushPromises()

    expect(engineApi.addTacheApi).toHaveBeenCalledWith(
      expect.objectContaining({
        tacheName: '测试环节',
        tacheCode: '',
        tacheDesc: '',
        tacheType: 2,
        listenerList: '',
        listenerDesc: '',
        state: 1
      })
    )
    expect(ElMessage.success).toHaveBeenCalledWith('添加成功！')
    expect(wrapper.emitted('saved')).toBeTruthy()
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])

    wrapper.unmount()
    container.remove()
  })

  it('TacheEditDialog 编辑回填与修改成功链路', async () => {
    const container = document.createElement('div')
    document.body.appendChild(container)

    const wrapper = mount(TacheEditDialog, {
      props: {
        modelValue: true,
        tache: mockTacheList[0],
        appendToBody: false
      },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const nameInput = wrapper.find('input[placeholder="请输入环节名称"]')
    expect((nameInput.element as HTMLInputElement).value).toBe('起草')

    wrapper.findComponent({ name: 'OaDialog' }).vm.$emit('confirm')
    await flushPromises()

    expect(engineApi.updateTacheApi).toHaveBeenCalledWith(
      expect.objectContaining({
        tacheId: 1,
        tacheName: '起草',
        tacheType: 2,
        state: 1
      })
    )
    expect(engineApi.addTacheApi).not.toHaveBeenCalled()
    expect(ElMessage.success).toHaveBeenCalledWith('修改成功！')

    wrapper.unmount()
    container.remove()
  })

  it('批量删除确认链路与取消拦截', async () => {
    const wrapper = mount(FlowTacheView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const oaTable = wrapper.findComponent({ name: 'OaTable' })

    // 取消确认时不调用批量接口
    oaTable.vm.$emit('selection-change', mockTacheList)
    await flushPromises()
    vi.spyOn(ElMessageBox, 'confirm').mockRejectedValueOnce('cancel' as never)
    const batchDeleteBtn = wrapper
      .findAll('.toolbar-actions button')
      .find((b) => b.text().includes('批量删除'))
    await batchDeleteBtn!.trigger('click')
    await flushPromises()
    expect(engineApi.deleteTacheBatchApi).not.toHaveBeenCalled()

    // 确认后走批量删除接口并重置查询
    oaTable.vm.$emit('selection-change', mockTacheList)
    await flushPromises()
    await batchDeleteBtn!.trigger('click')
    await flushPromises()

    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认删除选中的信息吗？',
      '提示',
      expect.anything()
    )
    expect(engineApi.deleteTacheBatchApi).toHaveBeenCalledWith([1, 2])
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')
    expect(engineApi.pageTacheApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ tacheName: '', pageNo: 1 })
    )
  })

  it('批量启用/停用的状态校验拦截', async () => {
    const wrapper = mount(FlowTacheView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const oaTable = wrapper.findComponent({ name: 'OaTable' })

    // 选中已启用行后批量启用被拦截
    oaTable.vm.$emit('selection-change', [mockTacheList[0]])
    await flushPromises()
    const batchEnableBtn = wrapper
      .findAll('.toolbar-actions button')
      .find((b) => b.text().includes('批量启用'))
    await batchEnableBtn!.trigger('click')
    expect(ElMessage.warning).toHaveBeenCalledWith('不能启用已经启用的信息！')
    expect(engineApi.enableTacheBatchApi).not.toHaveBeenCalled()

    // 选中已停用行后批量停用被拦截
    oaTable.vm.$emit('selection-change', [mockTacheList[1]])
    await flushPromises()
    const batchDisableBtn = wrapper
      .findAll('.toolbar-actions button')
      .find((b) => b.text().includes('批量停用'))
    await batchDisableBtn!.trigger('click')
    expect(ElMessage.warning).toHaveBeenCalledWith('不能停用已经停用的信息！')
    expect(engineApi.disableTacheBatchApi).not.toHaveBeenCalled()

    // 选中可停用行后批量停用成功
    oaTable.vm.$emit('selection-change', [mockTacheList[0]])
    await flushPromises()
    await batchDisableBtn!.trigger('click')
    await flushPromises()
    expect(engineApi.disableTacheBatchApi).toHaveBeenCalledWith([1])
    expect(ElMessage.success).toHaveBeenCalledWith('停用成功！')
  })

  it('单行删除与启用/停用', async () => {
    const wrapper = mount(FlowTacheView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 停用第 1 行（state=1）
    const disableBtn = wrapper.findAll('.row-actions button').find((b) => b.text().includes('停用'))
    expect(disableBtn).toBeTruthy()
    await disableBtn!.trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确定停用【起草】环节吗？',
      '提示',
      expect.anything()
    )
    expect(engineApi.disableTacheApi).toHaveBeenCalledWith(1)
    expect(ElMessage.success).toHaveBeenCalledWith('已停用！')

    // 启用第 2 行（state=0）
    const enableBtn = wrapper.findAll('.row-actions button').find((b) => b.text().includes('启用'))
    expect(enableBtn).toBeTruthy()
    await enableBtn!.trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确定启用【审核】环节吗？',
      '提示',
      expect.anything()
    )
    expect(engineApi.enableTacheApi).toHaveBeenCalledWith(2)
    expect(ElMessage.success).toHaveBeenCalledWith('已启用！')

    // 删除第 1 行
    const deleteBtn = wrapper.findAll('.row-actions button').find((b) => b.text().includes('删除'))
    expect(deleteBtn).toBeTruthy()
    await deleteBtn!.trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认删除【起草】环节吗？',
      '提示',
      expect.anything()
    )
    expect(engineApi.deleteTacheApi).toHaveBeenCalledWith(1)
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')
  })

  it('TacheSelectorDialog 默认加载、单选与确定传出', async () => {
    const container = document.createElement('div')
    document.body.appendChild(container)

    const wrapper = mount(TacheSelectorDialog, {
      props: {
        modelValue: true,
        appendToBody: false
      },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(engineApi.pageTacheApi).toHaveBeenCalledWith(
      expect.objectContaining({
        pageNo: 1,
        pageSize: 8,
        tacheName: '',
        state: 1,
        entId: '',
        deleteMark: 0
      })
    )

    // 未选中行时确定被拦截
    wrapper.findComponent({ name: 'OaDialog' }).vm.$emit('confirm')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith('请选择环节信息。')
    expect(wrapper.emitted('confirm')).toBeFalsy()

    // 选中行后确定传出 { tacheId, tacheName }
    const oaTable = wrapper.findComponent({ name: 'OaTable' })
    oaTable.vm.$emit('row-click', {
      tacheId: 5,
      tacheName: '审批',
      tacheDesc: '审批环节',
      state: 1
    })
    await flushPromises()

    wrapper.findComponent({ name: 'OaDialog' }).vm.$emit('confirm')
    await flushPromises()

    expect(wrapper.emitted('confirm')?.[0]).toEqual([{ tacheId: 5, tacheName: '审批' }])
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])

    wrapper.unmount()
    container.remove()
  })
})

/**
 * 流程应用与环节调度配置视图单测（/flow/apply）
 * 范式：tests/unit/modules/system/system-user-view.spec.ts
 * 覆盖：页面渲染与页签切换、选中流程后加载应用列表、应用增改删与批量删除、
 * 调度弹窗打开即加载环节下拉、LI-080 无死锁验证、校验拦截、ruleType 清理逻辑、
 * 规则组页签（stubs 桩掉并发交付组件 RuleGroupWorkspace / WfDiagramPreview）。
 */

// 并发任务交付组件：单测中以 stubs 桩掉，避免依赖其内部实现
const RuleGroupWorkspaceStub = {
  name: 'RuleGroupWorkspace',
  props: {
    embedded: Boolean,
    wfId: [String, Number],
    flowGroupId: [String, Number],
    flowGroupName: String,
    targetOrgId: [String, Number]
  },
  template: `<div class="rule-group-workspace-stub"
      :data-embedded="String(embedded)"
      :data-wf-id="String(wfId)"
      :data-flow-group-id="String(flowGroupId)"
      :data-target-org-id="String(targetOrgId)">规则组工作台</div>`
}

const WfDiagramPreviewStub = {
  name: 'WfDiagramPreview',
  props: {
    wfId: [String, Number],
    wfName: String
  },
  template: `<div class="wf-diagram-preview-stub" :data-wf-id="String(wfId)">流程图预览</div>`
}

const mockFlowList = [
  { wfId: 1, wfName: '请假流程', wfCateId: 10, wfCateName: '行政类', state: 1 },
  { wfId: 2, wfName: '报销流程', wfCateId: 20, wfCateName: '财务类', state: 0 }
]

const mockCateList = [
  { wfCateId: 10, cateName: '行政类' },
  { wfCateId: 20, cateName: '财务类' }
]

const mockAppList = [
  {
    seqId: 101,
    wfId: 1,
    wfName: '请假流程',
    modId: 55,
    modName: '请假模板A',
    orgId: 0,
    orgName: '',
    appDesc: '普通请假',
    state: 1
  },
  {
    seqId: 102,
    wfId: 1,
    wfName: '请假流程',
    modId: 56,
    modName: '请假模板B',
    orgId: 7,
    orgName: '研发部',
    appDesc: '',
    state: 0,
    flowGroupId: 700,
    flowGroupName: '请假一组'
  }
]

const mockRuleList = [
  {
    ruleId: 900,
    appId: 101,
    wfId: 1,
    tacheId: 800,
    tacheName: '部门经理审批',
    ruleType: 5,
    ruleTypeName: '由申请人处理',
    state: 1
  },
  {
    ruleId: 901,
    appId: 101,
    wfId: 1,
    tacheId: 801,
    tacheName: '总经理审批',
    ruleType: 1,
    ruleTypeName: '指定岗位处理',
    stationId: 66,
    stationName: '总经理',
    state: 0
  }
]

const mockTacheList = [
  { tacheId: 800, tacheName: '部门经理审批' },
  { tacheId: 801, tacheName: '总经理审批' }
]

const mockStationList = [
  { stationId: 66, fullName: '总经理', shortName: '总' },
  { stationId: 67, fullName: '财务经理', shortName: '财务' }
]

const applyMockModList = [
  { modId: 55, modName: '请假模板A', state: 1 },
  { modId: 56, modName: '请假模板B', state: 1 }
]

const applyMockVirtualOrgList = [
  { orgId: 500, orgName: '虚拟部', fullName: '请假规则组虚拟部', isVirtual: 1 }
]

function pageResult<T>(list: T[], total = list.length) {
  return { list, total, pageNo: 1, pageSize: 10, pages: 1 }
}

/** 按按钮文案查找按钮（兼容 append-to-body 挂载至 document.body 的弹窗按钮） */
function findButton(wrapper: ReturnType<typeof mount>, text: string, scope = '') {
  const buttons = scope ? wrapper.findAll(`${scope} button`) : wrapper.findAll('button')
  const local = buttons.find((b) => b.text().includes(text))
  if (local) return local
  const bodyWrapper = new DOMWrapper(document.body)
  const bodyButtons = scope ? bodyWrapper.findAll(`${scope} button`) : bodyWrapper.findAll('button')
  return bodyButtons.find((b) => b.text().includes(text))
}

/** 切换 el-tabs 页签（经 ElTabs 的 v-model 入口，避免依赖 Element Plus 内部 DOM 结构） */
async function switchTab(wrapper: ReturnType<typeof mount>, index: number) {
  const tabs = wrapper.findComponent({ name: 'ElTabs' }) as unknown as {
    vm: { $emit: (event: string, value: unknown) => void }
  }
  tabs.vm.$emit('update:modelValue', index)
}

/** 经 v-model 入口设置 el-select 的值（按 placeholder 定位，OaTable 分页器自带 el-select，不能用下标索引） */
async function setSelectValue(
  wrapper: ReturnType<typeof mount>,
  placeholder: string,
  value: unknown
) {
  const select = wrapper
    .findAllComponents({ name: 'ElSelect' })
    .find((s) => s.props('placeholder') === placeholder) as unknown as
    { vm: { $emit: (event: string, ...args: unknown[]) => void } } | undefined
  expect(select, `未找到占位符为【${placeholder}】的下拉`).toBeTruthy()
  select!.vm.$emit('update:modelValue', value)
}

describe('流程应用与环节调度配置（/flow/apply，含 LI-080 无死锁验证）', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    vi.spyOn(engineApi, 'listWfInfoApi').mockResolvedValue(mockFlowList as never)
    vi.spyOn(engineApi, 'listFlowCateApi').mockResolvedValue(mockCateList as never)
    vi.spyOn(engineApi, 'pageProcAppApi').mockResolvedValue(pageResult(mockAppList) as never)
    vi.spyOn(engineApi, 'addProcAppApi').mockResolvedValue(1 as never)
    vi.spyOn(engineApi, 'updateProcAppApi').mockResolvedValue(1 as never)
    vi.spyOn(engineApi, 'deleteProcAppApi').mockResolvedValue(1 as never)
    vi.spyOn(engineApi, 'deleteProcAppBatchApi').mockResolvedValue(1 as never)
    vi.spyOn(engineApi, 'enableProcAppApi').mockResolvedValue(1 as never)
    vi.spyOn(engineApi, 'disableProcAppApi').mockResolvedValue(1 as never)
    vi.spyOn(engineApi, 'pageTacheRuleApi').mockResolvedValue(pageResult(mockRuleList) as never)
    vi.spyOn(engineApi, 'listWfTacheApi').mockResolvedValue(mockTacheList as never)
    vi.spyOn(engineApi, 'addTacheRuleApi').mockResolvedValue(1 as never)
    vi.spyOn(engineApi, 'updateTacheRuleApi').mockResolvedValue(1 as never)
    vi.spyOn(engineApi, 'deleteTacheRuleApi').mockResolvedValue(1 as never)
    vi.spyOn(engineApi, 'enableTacheRuleApi').mockResolvedValue(1 as never)
    vi.spyOn(engineApi, 'disableTacheRuleApi').mockResolvedValue(1 as never)
    vi.spyOn(engineApi, 'pageProcModApi').mockResolvedValue(pageResult(applyMockModList) as never)
    vi.spyOn(engineApi, 'pageStationApi').mockResolvedValue(pageResult(mockStationList) as never)
    vi.spyOn(engineApi, 'pageVirtualOrgApi').mockResolvedValue(
      pageResult(applyMockVirtualOrgList) as never
    )
    vi.spyOn(engineApi, 'getFlowGroupApi').mockResolvedValue({
      groupId: 700,
      groupName: '请假一组',
      targetOrgId: 500,
      state: 1
    } as never)
    vi.spyOn(engineApi, 'addFlowGroupApi').mockResolvedValue({
      groupId: 701,
      groupName: '请假一组',
      targetOrgId: 500
    } as never)
    vi.spyOn(engineApi, 'updateFlowGroupApi').mockResolvedValue(1 as never)
    vi.spyOn(engineApi, 'addFlowGroupStaffApi').mockResolvedValue({ addedCount: 1 } as never)
    vi.spyOn(engineApi, 'addFlowGroupStaffByConditionApi').mockResolvedValue({
      addedCount: 1
    } as never)

    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)

    // 通用组件内部请求（机构树 / 员工选择器），避免未 mock 的接口走真实网络
    vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([] as never)
    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue(pageResult([]) as never)
    vi.spyOn(staffApi, 'pageValidStaffApi').mockResolvedValue(pageResult([]) as never)
  })

  // ===================== FlowApplyView =====================

  it('页面渲染：流程列表、三页签、配置说明弹窗与流程图入口', async () => {
    const wrapper = mount(FlowApplyView, {
      global: {
        plugins: [ElementPlus],
        stubs: {
          RuleGroupWorkspace: RuleGroupWorkspaceStub,
          WfDiagramPreview: WfDiagramPreviewStub
        }
      }
    })
    await flushPromises()

    // 进入页面即加载流程列表与流程分类（旧 FlowGrid.vue created）
    expect(engineApi.listWfInfoApi).toHaveBeenCalledWith(
      expect.objectContaining({
        wfName: '',
        wfCateId: undefined,
        entId: '',
        state: 1,
        deleteMark: 0
      })
    )
    expect(engineApi.listFlowCateApi).toHaveBeenCalled()
    const text = wrapper.text()
    expect(text).toContain('请假流程')
    expect(text).toContain('报销流程')
    // LI-080 修复③：流程分类空选项为 null，严禁字符串 'null'
    expect(text).not.toContain("'null'")

    // 三个页签（旧 Index.vue b-tabs）
    expect(text).toContain('流程模板配置')
    expect(text).toContain('调度规则配置')
    expect(text).toContain('规则组配置')
    // 未选中流程模板应用时不展示“查看流程图”
    expect(text).not.toContain('查看流程图')
    // 未选中流程时不加载应用列表
    expect(engineApi.pageProcAppApi).not.toHaveBeenCalled()

    // 配置说明弹窗（旧 ConfigHelp.vue 三段说明文字）
    await findButton(wrapper, '配置说明')!.trigger('click')
    await flushPromises()
    const helpText = document.body.textContent || ''
    expect(helpText).toContain('关联模板')
    expect(helpText).toContain('路由方式')
    expect(helpText).toContain('调度规则')
    expect(helpText).toContain('一个流程理论上无限制关联模板，但同时只能启用一个有效的模板。')
    expect(helpText).toContain('选择规则组后不可再选机构，二者互斥。')
    expect(helpText).toContain('流程所有环节必须配置完整。')

    wrapper.unmount()
  })

  it('选中流程后加载应用列表，并联动调度规则页签', async () => {
    const wrapper = mount(FlowApplyView, {
      global: {
        plugins: [ElementPlus],
        stubs: {
          RuleGroupWorkspace: RuleGroupWorkspaceStub,
          WfDiagramPreview: WfDiagramPreviewStub
        }
      }
    })
    await flushPromises()

    // 点击左侧流程行选中流程（旧 Index.vue doConfigMod）
    const flowTable = wrapper.findAllComponents({ name: 'OaTable' })[0]
    flowTable.vm.$emit('row-click', mockFlowList[0])
    await flushPromises()

    // 应用列表按选中流程加载（契约参数：pageNo/pageSize/wfId/modName/entId/state）
    expect(engineApi.pageProcAppApi).toHaveBeenCalledWith(
      expect.objectContaining({
        pageNo: 1,
        pageSize: 10,
        wfId: 1,
        modName: '',
        entId: '',
        state: null
      })
    )
    const text = wrapper.text()
    expect(text).toContain('请假模板A')
    expect(text).toContain('请假模板B')
    // 路由方式派生标签：orgId=0 → 默认；orgId=7 → 机构
    expect(text).toContain('默认')
    expect(text).toContain('机构')
    // 启用状态：1 已启用 / 0 已停用
    expect(text).toContain('已启用')
    expect(text).toContain('已停用')

    // 点击行内“调度规则”→ 切到调度页签并记录选中应用
    await findButton(wrapper, '调度规则', '.row-actions')!.trigger('click')
    await flushPromises()
    // 调度规则列表按 appId=seqId + wfId 加载（后端强制 appId）
    expect(engineApi.pageTacheRuleApi).toHaveBeenCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 10, appId: 101, wfId: 1 })
    )
    expect(wrapper.text()).toContain('部门经理审批')
    // 选中应用后展示“查看流程图”
    expect(wrapper.text()).toContain('查看流程图')

    // 打开查看流程图弹窗：WfDiagramPreview 接收选中应用 wfId
    await findButton(wrapper, '查看流程图')!.trigger('click')
    await flushPromises()
    const diagramStub = new DOMWrapper(document.body).find('.wf-diagram-preview-stub')
    expect(diagramStub.exists()).toBe(true)
    expect(diagramStub.attributes('data-wf-id')).toBe('1')

    wrapper.unmount()
  })

  it('页签切换联动 configType，规则组页签以 stubs 渲染 RuleGroupWorkspace', async () => {
    const wrapper = mount(FlowApplyView, {
      global: {
        plugins: [ElementPlus],
        stubs: {
          RuleGroupWorkspace: RuleGroupWorkspaceStub,
          WfDiagramPreview: WfDiagramPreviewStub
        }
      }
    })
    await flushPromises()

    // 切到调度规则页签（tabIndex 1 ↔ configType 2）：无选中应用时给出引导提示
    await switchTab(wrapper, 1)
    await flushPromises()
    expect(wrapper.text()).toContain('请先在“流程模板配置”页签中点击“调度规则”选择流程模板应用')

    // 选中流程后切到规则组页签（tabIndex 2 ↔ configType 3）
    const flowTable = wrapper.findAllComponents({ name: 'OaTable' })[0]
    flowTable.vm.$emit('row-click', mockFlowList[0])
    await switchTab(wrapper, 2)
    await flushPromises()

    const ruleGroupStub = wrapper.find('.rule-group-workspace-stub')
    expect(ruleGroupStub.exists()).toBe(true)
    expect(ruleGroupStub.attributes('data-embedded')).toBe('true')
    expect(ruleGroupStub.attributes('data-wf-id')).toBe('1')
    // 未选中应用时规则组入参为空
    expect(ruleGroupStub.attributes('data-flow-group-id')).toBe('null')
    expect(ruleGroupStub.attributes('data-target-org-id')).toBe('null')

    // 选中第 2 行（带规则组 flowGroupId=700）后再进入规则组页签：透传 flowGroupId / targetOrgId
    await switchTab(wrapper, 0)
    await flushPromises()
    const secondRowActions = wrapper.findAll('.row-actions')[1]
    await secondRowActions
      .findAll('button')
      .find((b) => b.text().includes('规则组'))!
      .trigger('click')
    await flushPromises()
    const ruleGroupStub2 = wrapper.find('.rule-group-workspace-stub')
    expect(ruleGroupStub2.attributes('data-flow-group-id')).toBe('700')
    expect(ruleGroupStub2.attributes('data-target-org-id')).toBe('7')

    wrapper.unmount()
  })

  // ===================== ProcAppPanel =====================

  it('流程模板应用：新增（选模板）、编辑、删除、批量删除与启停', async () => {
    const wrapper = mount(ProcAppPanel, {
      props: { selectedFlow: mockFlowList[0] },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(engineApi.pageProcAppApi).toHaveBeenCalledWith(
      expect.objectContaining({ wfId: 1, modName: '', entId: '', state: null })
    )

    // ---------- 新增：未选模板时校验拦截 ----------
    await findButton(wrapper, '添加')!.trigger('click')
    await flushPromises()
    const editDialog = wrapper.findAllComponents({ name: 'OaDialog' })[0]
    editDialog.vm.$emit('confirm')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith('请选择流程模板！')
    expect(engineApi.addProcAppApi).not.toHaveBeenCalled()

    // ---------- 新增：选择流程模板弹窗分页并回填 ----------
    await findButton(wrapper, '选择流程模板')!.trigger('click')
    await flushPromises()
    // LI-080 修复③：选择器模式 state:1 以组件局部状态传入
    expect(engineApi.pageProcModApi).toHaveBeenCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 10, modName: '', state: 1, deleteMark: 0 })
    )
    const modTable = wrapper.findAllComponents({ name: 'OaTable' })[1]
    modTable.vm.$emit('row-click', applyMockModList[0])
    await flushPromises()
    const modInput = new DOMWrapper(document.body).find('.picker-inline input')
    expect((modInput.element as HTMLInputElement).value).toBe('请假模板A')

    // ---------- 新增：默认模式保存（orgId=0、不含 routingMode） ----------
    editDialog.vm.$emit('confirm')
    await flushPromises()
    expect(engineApi.addProcAppApi).toHaveBeenCalledWith(
      expect.objectContaining({ modId: 55, wfId: 1, orgId: 0, orgName: '', appDesc: '', state: 1 })
    )
    const addPayload = vi.mocked(engineApi.addProcAppApi).mock.calls[0][0] as Record<
      string,
      unknown
    >
    expect(addPayload).not.toHaveProperty('routingMode')
    expect(ElMessage.success).toHaveBeenCalledWith('添加成功！')

    // ---------- 编辑：回填后走 update ----------
    await findButton(wrapper, '编辑', '.row-actions')!.trigger('click')
    await flushPromises()
    expect(
      (new DOMWrapper(document.body).find('.picker-inline input').element as HTMLInputElement).value
    ).toBe('请假模板A')
    editDialog.vm.$emit('confirm')
    await flushPromises()
    expect(engineApi.updateProcAppApi).toHaveBeenCalledWith(
      expect.objectContaining({ seqId: 101, modId: 55, wfId: 1 })
    )
    expect(ElMessage.success).toHaveBeenCalledWith('修改成功！')

    // ---------- 删除：确认文案与 appId=seqId ----------
    await findButton(wrapper, '删除', '.row-actions')!.trigger('click')
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认删除选中的信息吗？',
      '提示',
      expect.anything()
    )
    await flushPromises()
    expect(engineApi.deleteProcAppApi).toHaveBeenCalledWith(101)
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')

    // ---------- 批量删除：checkEngineBatchOption idName 'seqId' ----------
    const oaTable = wrapper.findComponent({ name: 'OaTable' })
    oaTable.vm.$emit('selection-change', mockAppList)
    await flushPromises()
    await findButton(wrapper, '批量删除')!.trigger('click')
    await flushPromises()
    expect(engineApi.deleteProcAppBatchApi).toHaveBeenCalledWith([101, 102])
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')

    // 批量删除空选择拦截
    oaTable.vm.$emit('selection-change', [])
    await flushPromises()
    await findButton(wrapper, '批量删除')!.trigger('click')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith('请选择需要操作的信息！')

    // ---------- 启用 / 停用 ----------
    await findButton(wrapper, '启用', '.row-actions')!.trigger('click')
    await flushPromises()
    expect(engineApi.enableProcAppApi).toHaveBeenCalledWith(102)
    expect(ElMessage.success).toHaveBeenCalledWith('已启用！')

    await findButton(wrapper, '停用', '.row-actions')!.trigger('click')
    await flushPromises()
    expect(engineApi.disableProcAppApi).toHaveBeenCalledWith(101)
    expect(ElMessage.success).toHaveBeenCalledWith('已停用！')

    wrapper.unmount()
  })

  it('流程模板应用：机构模式必选机构，规则组模式先建规则组再存应用', async () => {
    const wrapper = mount(ProcAppPanel, {
      props: { selectedFlow: mockFlowList[0] },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    await findButton(wrapper, '添加')!.trigger('click')
    await flushPromises()
    const editDialog = wrapper.findAllComponents({ name: 'OaDialog' })[0]

    // 选择流程模板
    await findButton(wrapper, '选择流程模板')!.trigger('click')
    await flushPromises()
    wrapper.findAllComponents({ name: 'OaTable' })[1].vm.$emit('row-click', applyMockModList[0])
    await flushPromises()

    // ---------- 机构模式：未选机构被拦截 ----------
    const radioGroup = wrapper.findComponent({ name: 'ElRadioGroup' })
    radioGroup.vm.$emit('update:modelValue', 'org')
    await flushPromises()
    editDialog.vm.$emit('confirm')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith('请选择处理机构')
    expect(engineApi.addProcAppApi).not.toHaveBeenCalled()

    // 选择处理机构后保存
    wrapper.findComponent({ name: 'OaOrgSelectDialog' }).vm.$emit('confirm', {
      orgId: 7,
      fullName: '研发部',
      shortName: '研发'
    })
    await flushPromises()
    editDialog.vm.$emit('confirm')
    await flushPromises()
    expect(engineApi.addProcAppApi).toHaveBeenCalledWith(
      expect.objectContaining({ modId: 55, wfId: 1, orgId: 7, orgName: '研发部' })
    )

    // ---------- 规则组模式：未配置规则组被拦截 ----------
    await findButton(wrapper, '添加')!.trigger('click')
    await flushPromises()
    await findButton(wrapper, '选择流程模板')!.trigger('click')
    await flushPromises()
    wrapper.findAllComponents({ name: 'OaTable' })[1].vm.$emit('row-click', applyMockModList[0])
    await flushPromises()
    radioGroup.vm.$emit('update:modelValue', 'ruleGroup')
    await flushPromises()
    editDialog.vm.$emit('confirm')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith('请先配置规则组')
    expect(engineApi.addFlowGroupApi).not.toHaveBeenCalled()

    // 规则组模式内嵌表单（ProcAppRuleGroupSection）
    const section = wrapper.findComponent({ name: 'ProcAppRuleGroupSection' })
    expect(section.exists()).toBe(true)

    // 填写规则组名称与虚拟部门
    await section.find('.rule-group-name-input input').setValue('请假一组')
    await setSelectValue(section, '请选择规则组虚拟部门', 500)
    await flushPromises()

    // 按条件添加：先点“选择机构”打开机构弹窗，再选机构 + 岗位
    await findButton(section, '选择机构')!.trigger('click')
    await flushPromises()
    section.findComponent({ name: 'OaOrgSelectDialog' }).vm.$emit('confirm', {
      orgId: 7,
      fullName: '研发部',
      shortName: '研发'
    })
    await setSelectValue(section, '岗位（选填）', 66)
    await flushPromises()
    await findButton(section, '按条件添加')!.trigger('click')
    await flushPromises()
    expect(section.text()).toContain('按条件：研发部')

    // 保存：先建规则组 → 按条件关联员工 → 再存流程应用
    editDialog.vm.$emit('confirm')
    await flushPromises()
    expect(engineApi.addFlowGroupApi).toHaveBeenCalledWith(
      expect.objectContaining({ groupName: '请假一组', wfId: 1, targetOrgId: 500, state: 1 })
    )
    expect(engineApi.addFlowGroupStaffByConditionApi).toHaveBeenCalledWith(
      expect.objectContaining({ groupId: 701, orgId: 7, stationId: 66 })
    )
    expect(engineApi.addProcAppApi).toHaveBeenCalledWith(
      expect.objectContaining({
        modId: 55,
        wfId: 1,
        orgId: 500,
        flowGroupId: 701,
        flowGroupName: '请假一组'
      })
    )

    wrapper.unmount()
  })

  it('流程模板应用：编辑已绑规则组的应用时先更新规则组', async () => {
    const wrapper = mount(ProcAppPanel, {
      props: { selectedFlow: mockFlowList[0] },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 编辑第 2 行（已绑规则组 flowGroupId=700，orgId=7）
    const secondRowActions = wrapper.findAll('.row-actions')[1]
    await secondRowActions
      .findAll('button')
      .find((b) => b.text().includes('编辑'))!
      .trigger('click')
    await flushPromises()
    // 规则组子表单挂载后经 watch immediate 读取 groupId 并异步加载详情
    await flushPromises()
    const editDialog = wrapper.findAllComponents({ name: 'OaDialog' })[0]
    editDialog.vm.$emit('confirm')
    await flushPromises()

    expect(engineApi.getFlowGroupApi).toHaveBeenCalledWith(700)
    expect(engineApi.updateFlowGroupApi).toHaveBeenCalledWith(
      expect.objectContaining({ groupId: 700, groupName: '请假一组', targetOrgId: 500 })
    )
    expect(engineApi.updateProcAppApi).toHaveBeenCalledWith(
      expect.objectContaining({ seqId: 102, flowGroupId: 700, flowGroupName: '请假一组' })
    )

    wrapper.unmount()
  })

  // ===================== ProcScheduPanel =====================

  it('环节调度规则：列表加载、弹窗打开即加载环节下拉、增改删启停', async () => {
    const wrapper = mount(ProcScheduPanel, {
      props: { selectedFlow: mockFlowList[0], selectedProcApp: mockAppList[0] },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 列表按 appId=seqId + wfId 加载
    expect(engineApi.pageTacheRuleApi).toHaveBeenCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 10, appId: 101, wfId: 1 })
    )
    const text = wrapper.text()
    expect(text).toContain('部门经理审批')
    expect(text).toContain('总经理审批')
    // 处理方式：优先 ruleTypeName
    expect(text).toContain('由申请人处理')
    expect(text).toContain('指定岗位处理')
    expect(text).toContain('已启用')
    expect(text).toContain('已停用')

    // ---------- 打开新增弹窗即加载环节下拉与岗位下拉 ----------
    await findButton(wrapper, '添加')!.trigger('click')
    await flushPromises()
    expect(engineApi.listWfTacheApi).toHaveBeenCalledWith(101)
    expect(engineApi.pageStationApi).toHaveBeenCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 999999, deleteMark: 0, state: 1 })
    )

    const scheduDialog = wrapper.findAllComponents({ name: 'OaDialog' })[0]

    // ---------- 校验拦截：环节不能为空 ----------
    scheduDialog.vm.$emit('confirm')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith('环节不能为空')
    expect(engineApi.addTacheRuleApi).not.toHaveBeenCalled()

    // ---------- 保存：默认 ruleType=5 由申请人处理 ----------
    await setSelectValue(wrapper, '请选择流程环节', 800)
    await flushPromises()
    scheduDialog.vm.$emit('confirm')
    await flushPromises()
    expect(engineApi.addTacheRuleApi).toHaveBeenCalledWith(
      expect.objectContaining({ tacheId: 800, ruleType: 5, wfId: 1, appId: 101, state: 1 })
    )
    // “由申请人处理”无附加配置：不做指派字段清理（对齐旧 ProcScheduEdit.vue:408-417 分支），
    // 表单未填写的 staffId/orgId/stationId 保持缺省；provincePlace 以逗号拼接后为空串
    const rulePayload = vi.mocked(engineApi.addTacheRuleApi).mock.calls[0][0] as Record<
      string,
      unknown
    >
    expect(rulePayload.staffId).toBeUndefined()
    expect(rulePayload.orgId).toBeUndefined()
    expect(rulePayload.provincePlace).toBe('')
    expect(ElMessage.success).toHaveBeenCalledWith('添加成功！')

    // ---------- 编辑回填后走 update ----------
    await findButton(wrapper, '编辑', '.row-actions')!.trigger('click')
    await flushPromises()
    scheduDialog.vm.$emit('confirm')
    await flushPromises()
    expect(engineApi.updateTacheRuleApi).toHaveBeenCalledWith(
      expect.objectContaining({ ruleId: 900, tacheId: 800, ruleType: 5 })
    )
    expect(ElMessage.success).toHaveBeenCalledWith('修改成功！')

    // ---------- 删除与启停 ----------
    await findButton(wrapper, '删除', '.row-actions')!.trigger('click')
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认移除【部门经理审批】环节调度规则吗？',
      '提示',
      expect.anything()
    )
    await flushPromises()
    expect(engineApi.deleteTacheRuleApi).toHaveBeenCalledWith(900)
    expect(ElMessage.success).toHaveBeenCalledWith('移除成功！')

    await findButton(wrapper, '启用', '.row-actions')!.trigger('click')
    await flushPromises()
    expect(engineApi.enableTacheRuleApi).toHaveBeenCalledWith(901)
    expect(ElMessage.success).toHaveBeenCalledWith('已启用！')

    await findButton(wrapper, '停用', '.row-actions')!.trigger('click')
    await flushPromises()
    expect(engineApi.disableTacheRuleApi).toHaveBeenCalledWith(900)
    expect(ElMessage.success).toHaveBeenCalledWith('已停用！')

    wrapper.unmount()
  })

  it('环节调度规则：ruleType 清理逻辑（指定岗位处理时 staffId/orgId 为空）', async () => {
    const wrapper = mount(ProcScheduPanel, {
      props: { selectedFlow: mockFlowList[0], selectedProcApp: mockAppList[0] },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    await findButton(wrapper, '添加')!.trigger('click')
    await flushPromises()
    const scheduDialog = wrapper.findAllComponents({ name: 'OaDialog' })[0]

    // 切换处理方式为“指定岗位处理”（ruleType=1）
    wrapper.findComponent({ name: 'ElRadioGroup' }).vm.$emit('update:modelValue', 1)
    await flushPromises()

    // 未选岗位被拦截
    await setSelectValue(wrapper, '请选择流程环节', 800)
    await flushPromises()
    scheduDialog.vm.$emit('confirm')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith('请选择处理岗位！')
    expect(engineApi.addTacheRuleApi).not.toHaveBeenCalled()

    // 选择岗位后保存：清理条件数据（旧 ProcScheduEdit.vue:408-417）
    await setSelectValue(wrapper, '请选择处理岗位', 66)
    await flushPromises()
    scheduDialog.vm.$emit('confirm')
    await flushPromises()
    expect(engineApi.addTacheRuleApi).toHaveBeenCalledWith(
      expect.objectContaining({ tacheId: 800, ruleType: 1, stationId: 66, staffId: '', orgId: '' })
    )

    wrapper.unmount()
  })

  it('LI-080 无死锁：无选中时打开→关闭→再打开，恢复选中后环节下拉仍加载', async () => {
    const wrapper = mount(ProcScheduPanel, {
      props: { selectedFlow: null, selectedProcApp: null },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 无选中时打开弹窗：不加锁、直接早退并提示（旧代码在此分支泄漏模块级 context.lock）
    await findButton(wrapper, '添加')!.trigger('click')
    await flushPromises()
    expect(engineApi.listWfTacheApi).not.toHaveBeenCalled()
    expect(ElMessage.warning).toHaveBeenCalledWith(
      '您尚未选择流程模板应用，请关闭编辑窗口重新打开！'
    )

    // 关闭
    wrapper.findAllComponents({ name: 'OaDialog' })[0].vm.$emit('update:modelValue', false)
    await flushPromises()

    // 再次打开（仍无选中）：依旧不被锁卡住
    await findButton(wrapper, '添加')!.trigger('click')
    await flushPromises()
    wrapper.findAllComponents({ name: 'OaDialog' })[0].vm.$emit('update:modelValue', false)
    await flushPromises()

    // 恢复选中后再打开：环节下拉仍能正常加载（旧代码此时已被模块级锁永久锁死）
    await wrapper.setProps({ selectedFlow: mockFlowList[0], selectedProcApp: mockAppList[0] })
    await findButton(wrapper, '添加')!.trigger('click')
    await flushPromises()
    expect(engineApi.listWfTacheApi).toHaveBeenCalledWith(101)
    expect(engineApi.pageStationApi).toHaveBeenCalled()

    wrapper.unmount()
  })
})

/** 规则组分页返回结构（后端 PageInfo 口径） */
function pageOf<T>(list: T[], total: number) {
  return { list, total, pageNo: 1, pageSize: 10, pages: 1 }
}

const mockGroupList = [
  {
    groupId: 1,
    groupName: '财务审批组',
    groupDesc: '财务线规则组',
    wfId: 3,
    wfName: '报销流程',
    targetOrgId: 7,
    targetOrgName: '财务虚拟部',
    staffCount: 2,
    state: 1
  },
  {
    groupId: 2,
    groupName: '人事审批组',
    groupDesc: '',
    wfId: 4,
    wfName: '入职流程',
    targetOrgId: 8,
    targetOrgName: '人事虚拟部',
    staffCount: 0,
    state: 0
  }
]

const mockStaffList = [
  { staffId: 10, staffName: '张三', orgName: '财务部', stationName: '会计', dutyName: '专员' },
  { staffId: 11, staffName: '李四', orgName: '综合部', stationName: '出纳', dutyName: '主管' }
]

const rgMockVirtualOrgList = [
  { orgId: 7, fullName: '财务虚拟部', orgCode: 'V01', upOrgFullName: '总公司', state: 1 }
]

describe('流程规则组管理（/flow/manage/ruleGroup）', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    // ---------- /flowGroup/* 接口 ----------
    vi.spyOn(engineApi, 'pageFlowGroupApi').mockResolvedValue(pageOf(mockGroupList, 2))
    vi.spyOn(engineApi, 'getFlowGroupApi').mockResolvedValue(mockGroupList[0])
    vi.spyOn(engineApi, 'addFlowGroupApi').mockResolvedValue({ groupId: 99 })
    vi.spyOn(engineApi, 'updateFlowGroupApi').mockResolvedValue({})
    vi.spyOn(engineApi, 'deleteFlowGroupApi').mockResolvedValue({})
    vi.spyOn(engineApi, 'stopFlowGroupApi').mockResolvedValue({})
    vi.spyOn(engineApi, 'startFlowGroupApi').mockResolvedValue({})
    vi.spyOn(engineApi, 'pageVirtualOrgApi').mockResolvedValue(pageOf(rgMockVirtualOrgList, 1))
    vi.spyOn(engineApi, 'addVirtualOrgApi').mockResolvedValue({})
    vi.spyOn(engineApi, 'updateVirtualOrgApi').mockResolvedValue({})
    vi.spyOn(engineApi, 'deleteVirtualOrgApi').mockResolvedValue({})
    vi.spyOn(engineApi, 'pageFlowGroupStaffApi').mockResolvedValue(pageOf(mockStaffList, 2))
    vi.spyOn(engineApi, 'addFlowGroupStaffApi').mockResolvedValue({
      addedCount: 2,
      skippedCount: 0,
      conflictCount: 0,
      conflictList: []
    })
    vi.spyOn(engineApi, 'addFlowGroupStaffByConditionApi').mockResolvedValue({
      addedCount: 1,
      skippedCount: 0,
      conflictCount: 0,
      conflictList: []
    })
    vi.spyOn(engineApi, 'removeFlowGroupStaffApi').mockResolvedValue({})
    vi.spyOn(engineApi, 'pageStationApi').mockResolvedValue(
      pageOf([{ stationId: 8, stationName: '会计', fullName: '会计岗' }], 1)
    )
    vi.spyOn(engineApi, 'listWfInfoApi').mockResolvedValue([
      { wfId: 3, wfName: '报销流程' },
      { wfId: 4, wfName: '入职流程' }
    ])

    // ---------- 员工选择弹窗与机构树依赖 ----------
    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue(pageOf(mockStaffList, 2))
    vi.spyOn(staffApi, 'pageValidStaffApi').mockResolvedValue(pageOf(mockStaffList, 2))
    vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([])

    // ---------- 全局提示 ----------
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
  })

  // ===================== 纯函数校验 =====================

  it('validateFlowGroupForm：规则组名称必填与长度、说明长度、流程类型与虚拟部门必选', () => {
    expect(validateFlowGroupForm({ groupName: '', groupDesc: '', state: 1 })).toBe(
      '请输入规则组名称'
    )
    expect(
      validateFlowGroupForm({
        groupName: 'x'.repeat(51),
        groupDesc: '',
        wfId: 3,
        targetOrgId: 7,
        state: 1
      })
    ).toBe('名称不超过50字')
    expect(
      validateFlowGroupForm({
        groupName: 'x'.repeat(50),
        groupDesc: 'y'.repeat(256),
        wfId: 3,
        targetOrgId: 7,
        state: 1
      })
    ).toBe('说明不超过255字')
    expect(validateFlowGroupForm({ groupName: '测试', groupDesc: '', state: 1 })).toBe(
      '请选择流程类型'
    )
    expect(validateFlowGroupForm({ groupName: '测试', groupDesc: '', wfId: 3, state: 1 })).toBe(
      '请选择虚拟部门'
    )
    expect(
      validateFlowGroupForm({
        groupName: '测试',
        groupDesc: '说明',
        wfId: 3,
        targetOrgId: 7,
        state: 1
      })
    ).toBe('')
  })

  it('validateVirtualOrgForm：部门名称与编码必填及长度', () => {
    expect(
      validateVirtualOrgForm({ fullName: '', orgCode: '', orgType: 3, isVirtual: 1, state: 1 })
    ).toBe('请输入部门名称')
    expect(
      validateVirtualOrgForm({
        fullName: 'x'.repeat(51),
        orgCode: 'V1',
        orgType: 3,
        isVirtual: 1,
        state: 1
      })
    ).toBe('名称不超过50字')
    expect(
      validateVirtualOrgForm({
        fullName: '虚拟部',
        orgCode: '',
        orgType: 3,
        isVirtual: 1,
        state: 1
      })
    ).toBe('请输入部门编码')
    expect(
      validateVirtualOrgForm({
        fullName: '虚拟部',
        orgCode: 'x'.repeat(21),
        orgType: 3,
        isVirtual: 1,
        state: 1
      })
    ).toBe('编码不超过20字')
    expect(
      validateVirtualOrgForm({
        fullName: '虚拟部',
        orgCode: 'V01',
        orgType: 3,
        isVirtual: 1,
        state: 1
      })
    ).toBe('')
  })

  // ===================== 独立页面 =====================

  it('独立页面：初始渲染规则组列表、流程类型下拉与虚拟部门页签数据', async () => {
    const wrapper = mount(FlowRuleGroupView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(engineApi.pageFlowGroupApi).toHaveBeenCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 10 })
    )
    expect(engineApi.listWfInfoApi).toHaveBeenCalled()
    expect(engineApi.pageVirtualOrgApi).toHaveBeenCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 10, isVirtual: 1 })
    )

    const text = wrapper.text()
    expect(text).toContain('财务审批组')
    expect(text).toContain('报销流程')
    expect(text).toContain('财务虚拟部')
    expect(text).toContain('有效')
    // 虚拟部门页签列表
    expect(wrapper.find('.virtual-org-pane').text()).toContain('财务虚拟部')
    // 未选中规则组时不展示员工列表与选中提示
    expect(wrapper.text()).not.toContain('选中规则组：')
    expect(wrapper.find('.staff-table').exists()).toBe(false)

    // 流程类型下拉展开后包含"全部流程类型"空选项与流程列表（LI-080：空值不用字符串 'null'）
    const wfSelect = wrapper.findAllComponents({ name: 'ElSelect' })[0]
    await wfSelect.trigger('click')
    await flushPromises()
    expect(document.body.textContent).toContain('全部流程类型')
    expect(document.body.textContent).toContain('报销流程')
    expect(document.body.textContent).toContain('入职流程')

    // 工具栏"刷新"重新加载规则组列表（旧 RuleGroupGrid onRefresh）
    const refreshBtn = wrapper
      .find('.rule-group-workspace .toolbar-left')
      .findAll('button')
      .find((b) => b.text().includes('刷新'))
    await refreshBtn!.trigger('click')
    await flushPromises()
    expect(engineApi.pageFlowGroupApi).toHaveBeenCalledTimes(2)

    wrapper.unmount()
  })

  it('独立页面：流程类型筛选、名称查询与重置联动分页参数', async () => {
    const wrapper = mount(FlowRuleGroupView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 流程类型下拉变更（v-model 更新 + change 触发筛选，空选项为空串）
    const wfSelect = wrapper.findAllComponents({ name: 'ElSelect' })[0]
    await wfSelect.vm.$emit('update:modelValue', 4)
    await wfSelect.vm.$emit('change')
    await flushPromises()
    expect(engineApi.pageFlowGroupApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ wfId: 4, pageNo: 1 })
    )

    // 名称查询（回车与查询按钮均触发）
    const nameInput = wrapper.find('.query-input input')
    await nameInput.setValue('财务')
    const searchBtn = wrapper.find('.search-actions button.el-button--primary')
    await searchBtn.trigger('click')
    await flushPromises()
    expect(engineApi.pageFlowGroupApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ groupName: '财务', pageNo: 1 })
    )

    // 重置：清空名称与流程类型
    const resetBtn = wrapper.find('.search-actions button.reset-btn')
    await resetBtn.trigger('click')
    await flushPromises()
    expect(engineApi.pageFlowGroupApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ wfId: undefined, groupName: undefined, pageNo: 1 })
    )

    wrapper.unmount()
  })

  it('独立页面：规则组新增（含必填校验）与编辑回填', async () => {
    const wrapper = mount(FlowRuleGroupView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const findGroupDialog = () =>
      wrapper.findAllComponents({ name: 'OaDialog' }).find((d) => d.props('title') === '规则组编辑')

    // ---------- 新增 ----------
    const addBtn = wrapper.find('.rule-group-workspace .toolbar-left button')
    await addBtn.trigger('click')
    await flushPromises()
    const addDialog = findGroupDialog()
    expect(addDialog).toBeTruthy()

    // 空表单确认触发校验（名称优先）
    await addDialog!.vm.$emit('confirm')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith('请输入规则组名称')
    expect(engineApi.addFlowGroupApi).not.toHaveBeenCalled()

    // 填写流程类型、虚拟部门、名称、说明后保存
    const dialogSelects = addDialog!.findAllComponents({ name: 'ElSelect' })
    await dialogSelects[0].vm.$emit('update:modelValue', 3)
    await dialogSelects[1].vm.$emit('update:modelValue', 7)
    const bodyDom = new DOMWrapper(document.body)
    await bodyDom.find('input[placeholder="请输入规则组名称"]').setValue('测试新增组')
    await bodyDom.find('.workspace-form textarea').setValue('测试说明')
    await addDialog!.vm.$emit('confirm')
    await flushPromises()
    expect(engineApi.addFlowGroupApi).toHaveBeenCalledWith(
      expect.objectContaining({
        groupName: '测试新增组',
        groupDesc: '测试说明',
        wfId: 3,
        targetOrgId: 7,
        state: 1
      })
    )
    expect(ElMessage.success).toHaveBeenCalledWith('添加成功！')

    // ---------- 编辑 ----------
    const firstRow = wrapper.findAll('.rule-group-workspace .el-table__row')[0]
    const editBtn = firstRow.findAll('.row-actions button')[0]
    await editBtn.trigger('click')
    await flushPromises()
    const editDialog = findGroupDialog()
    const nameInput = bodyDom.find('input[placeholder="请输入规则组名称"]')
    expect((nameInput.element as HTMLInputElement).value).toBe('财务审批组')
    await nameInput.setValue('财务审批组改')
    await editDialog!.vm.$emit('confirm')
    await flushPromises()
    expect(engineApi.updateFlowGroupApi).toHaveBeenCalledWith(
      expect.objectContaining({
        groupId: 1,
        groupName: '财务审批组改',
        groupDesc: '财务线规则组',
        wfId: 3,
        targetOrgId: 7
      })
    )
    expect(ElMessage.success).toHaveBeenCalledWith('修改成功！')

    wrapper.unmount()
  })

  it('独立页面：规则组删除、停用与启用的确认文案与接口入参', async () => {
    const wrapper = mount(FlowRuleGroupView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const rows = wrapper.findAll('.rule-group-workspace .el-table__row')

    // 删除（第 1 行 state=1）
    await rows[0].findAll('.row-actions button')[1].trigger('click')
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '删除规则组【财务审批组】将同时移除组内所有员工，确认删除吗？',
      '提示',
      expect.anything()
    )
    await flushPromises()
    expect(engineApi.deleteFlowGroupApi).toHaveBeenCalledWith(1)
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')

    // 停用（第 1 行 state=1）
    await rows[0].findAll('.row-actions button')[2].trigger('click')
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认停用规则组【财务审批组】吗？',
      '提示',
      expect.anything()
    )
    await flushPromises()
    expect(engineApi.stopFlowGroupApi).toHaveBeenCalledWith(1)
    expect(ElMessage.success).toHaveBeenCalledWith('已停用！')

    // 启用（第 2 行 state=0）
    await rows[1].findAll('.row-actions button')[2].trigger('click')
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认启用规则组【人事审批组】吗？',
      '提示',
      expect.anything()
    )
    await flushPromises()
    expect(engineApi.startFlowGroupApi).toHaveBeenCalledWith(2)
    expect(ElMessage.success).toHaveBeenCalledWith('已启用！')

    wrapper.unmount()
  })

  it('独立页面：选中规则组展示员工列表与选中提示，行内查看员工按钮联动', async () => {
    const wrapper = mount(FlowRuleGroupView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const groupTable = wrapper.findAllComponents({ name: 'OaTable' })[0]
    await groupTable.vm.$emit('row-click', mockGroupList[0])
    await flushPromises()

    expect(engineApi.pageFlowGroupStaffApi).toHaveBeenCalledWith(
      expect.objectContaining({ groupId: 1, pageNo: 1, pageSize: 10 })
    )
    expect(wrapper.text()).toContain('选中规则组：【财务审批组】')
    expect(wrapper.text()).toContain('张三')
    expect(wrapper.text()).toContain('专员')

    // 行内"查看员工"按钮同样触发选中
    const viewStaffBtn = wrapper
      .findAll('.rule-group-workspace .el-table__row')[1]
      .findAll('.row-actions button')
      .find((b) => b.text().includes('查看员工'))
    await viewStaffBtn!.trigger('click')
    await flushPromises()
    expect(engineApi.pageFlowGroupStaffApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ groupId: 2 })
    )
    expect(wrapper.text()).toContain('选中规则组：【人事审批组】')

    wrapper.unmount()
  })

  it('独立页面：员工移除与批量移除的确认文案与接口入参', async () => {
    const wrapper = mount(FlowRuleGroupView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const groupTable = wrapper.findAllComponents({ name: 'OaTable' })[0]
    await groupTable.vm.$emit('row-click', mockGroupList[0])
    await flushPromises()

    const staffTable = wrapper.findAllComponents({ name: 'OaTable' })[1]

    // 单行移除
    const removeBtn = staffTable
      .findAll('.el-table__row')[0]
      .findAll('button')
      .find((b) => b.text().includes('移除'))
    await removeBtn!.trigger('click')
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认移除员工【张三】吗？',
      '提示',
      expect.anything()
    )
    await flushPromises()
    expect(engineApi.removeFlowGroupStaffApi).toHaveBeenCalledWith({ groupId: 1, staffIds: [10] })
    expect(ElMessage.success).toHaveBeenCalledWith('移除成功！')

    // 批量移除（先勾选两行）
    await staffTable.vm.$emit('selection-change', mockStaffList)
    await flushPromises()
    const batchBtn = wrapper.find('.staff-table .toolbar-left button.el-button--danger')
    await batchBtn.trigger('click')
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认批量移除选中的2名员工吗？',
      '提示',
      expect.anything()
    )
    await flushPromises()
    expect(engineApi.removeFlowGroupStaffApi).toHaveBeenCalledWith({
      groupId: 1,
      staffIds: [10, 11]
    })
    expect(ElMessage.success).toHaveBeenCalledWith('批量移除成功！')

    wrapper.unmount()
  })

  it('独立页面：添加员工——选择员工模式（OaStaffPickerDialog 多选）', async () => {
    const wrapper = mount(FlowRuleGroupView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const groupTable = wrapper.findAllComponents({ name: 'OaTable' })[0]
    await groupTable.vm.$emit('row-click', mockGroupList[0])
    await flushPromises()

    // 打开添加员工弹窗
    const addStaffBtn = wrapper.find('.staff-table .toolbar-left button')
    await addStaffBtn.trigger('click')
    await flushPromises()
    const staffDialog = wrapper
      .findAllComponents({ name: 'OaDialog' })
      .find((d) => d.props('title') === '添加员工')
    expect(staffDialog).toBeTruthy()

    // 未选择员工直接确定 → 拦截
    await staffDialog!.vm.$emit('confirm')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith('请选择要添加的员工')
    expect(engineApi.addFlowGroupStaffApi).not.toHaveBeenCalled()

    // 打开员工多选弹窗并确认选择
    const pickEntryBtn = findButton(wrapper, '选择员工')
    await pickEntryBtn!.trigger('click')
    await flushPromises()
    expect(staffApi.pageValidStaffApi).toHaveBeenCalled()

    const picker = wrapper.findAllComponents({ name: 'OaStaffPickerDialog' })[0]
    await picker.vm.$emit('confirm', [mockStaffList[0], mockStaffList[1]])
    await flushPromises()

    // 提交添加
    await staffDialog!.vm.$emit('confirm')
    await flushPromises()
    expect(engineApi.addFlowGroupStaffApi).toHaveBeenCalledWith({ groupId: 1, staffIds: [10, 11] })
    expect(ElMessage.success).toHaveBeenCalledWith('添加成功，共添加 2 名员工')
    // 添加成功后员工列表刷新
    expect(engineApi.pageFlowGroupStaffApi).toHaveBeenCalledTimes(2)

    wrapper.unmount()
  })

  it('独立页面：添加员工——按条件批量模式（部门 + 岗位）', async () => {
    const wrapper = mount(FlowRuleGroupView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const groupTable = wrapper.findAllComponents({ name: 'OaTable' })[0]
    await groupTable.vm.$emit('row-click', mockGroupList[0])
    await flushPromises()

    const addStaffBtn = wrapper.find('.staff-table .toolbar-left button')
    await addStaffBtn.trigger('click')
    await flushPromises()
    const staffDialog = wrapper
      .findAllComponents({ name: 'OaDialog' })
      .find((d) => d.props('title') === '添加员工')

    // 切换到"按条件批量添加"页签
    const staffTabs = staffDialog!.findComponent({ name: 'ElTabs' })
    await staffTabs.vm.$emit('update:modelValue', 'condition')
    await flushPromises()
    // 打开弹窗即加载岗位下拉
    expect(engineApi.pageStationApi).toHaveBeenCalledWith({
      pageNo: 1,
      pageSize: 9999,
      deleteMark: 0,
      state: 1
    })

    // 未选择部门直接确定 → 拦截
    await staffDialog!.vm.$emit('confirm')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith('请选择部门')
    expect(engineApi.addFlowGroupStaffByConditionApi).not.toHaveBeenCalled()

    // 选择部门
    const orgBtn = findButton(wrapper, '选择部门')
    await orgBtn!.trigger('click')
    await flushPromises()
    const orgPicker = wrapper
      .findAllComponents({ name: 'OaOrgSelectDialog' })
      .find((d) => d.props('title') === '选择部门')
    await orgPicker!.vm.$emit('confirm', { orgId: 5, fullName: '财务部', shortName: '财务' })
    await flushPromises()

    // 选择岗位（选填）
    const stationSelect = staffDialog!.findAllComponents({ name: 'ElSelect' })[0]
    await stationSelect.vm.$emit('update:modelValue', 8)

    // 提交
    await staffDialog!.vm.$emit('confirm')
    await flushPromises()
    expect(engineApi.addFlowGroupStaffByConditionApi).toHaveBeenCalledWith({
      groupId: 1,
      orgId: 5,
      stationId: 8
    })
    expect(ElMessage.success).toHaveBeenCalledWith('添加成功，共添加 1 名员工')

    wrapper.unmount()
  })

  it('独立页面：虚拟部门页签新增（含校验）与删除', async () => {
    const wrapper = mount(FlowRuleGroupView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const findOrgDialog = () =>
      wrapper
        .findAllComponents({ name: 'OaDialog' })
        .find((d) => d.props('title') === '虚拟部门编辑')

    // 新增
    const orgAddBtn = wrapper.find('.virtual-org-pane .toolbar-left button')
    await orgAddBtn.trigger('click')
    await flushPromises()
    const orgDialog = findOrgDialog()
    expect(orgDialog).toBeTruthy()

    // 空表单确认触发校验
    await orgDialog!.vm.$emit('confirm')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith('请输入部门名称')
    expect(engineApi.addVirtualOrgApi).not.toHaveBeenCalled()

    // 填写后保存（orgType=3、isVirtual=1 固定值）
    const bodyDom = new DOMWrapper(document.body)
    await bodyDom.find('input[placeholder="请输入部门名称"]').setValue('新虚拟部')
    await bodyDom.find('input[placeholder="请输入部门编码"]').setValue('V99')
    await orgDialog!.vm.$emit('confirm')
    await flushPromises()
    expect(engineApi.addVirtualOrgApi).toHaveBeenCalledWith(
      expect.objectContaining({
        fullName: '新虚拟部',
        orgCode: 'V99',
        orgType: 3,
        isVirtual: 1,
        state: 1
      })
    )
    expect(ElMessage.success).toHaveBeenCalledWith('添加成功！')

    // 删除
    const orgDeleteBtn = wrapper
      .find('.virtual-org-pane .el-table__row')
      .findAll('.row-actions button')[1]
    await orgDeleteBtn.trigger('click')
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认删除虚拟部门【财务虚拟部】吗？',
      '提示',
      expect.anything()
    )
    await flushPromises()
    expect(engineApi.deleteVirtualOrgApi).toHaveBeenCalledWith(7)
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功！')

    wrapper.unmount()
  })

  // ===================== 内嵌模式（/flow/apply 规则组面板） =====================

  it('内嵌模式：已绑定规则组时直接展示该组员工列表', async () => {
    const wrapper = mount(RuleGroupWorkspace, {
      props: { embedded: true, flowGroupId: 9, flowGroupName: '财务审批组' },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(engineApi.pageFlowGroupStaffApi).toHaveBeenCalledWith(
      expect.objectContaining({ groupId: 9 })
    )
    // 已绑定分支不加载规则组列表与流程类型下拉
    expect(engineApi.pageFlowGroupApi).not.toHaveBeenCalled()
    expect(engineApi.listWfInfoApi).not.toHaveBeenCalled()
    // 无筛选栏、无规则组表格
    expect(wrapper.find('.oa-search-bar').exists()).toBe(false)
    const text = wrapper.text()
    expect(text).toContain('规则组：【财务审批组】')
    expect(text).toContain('张三')
    expect(text).not.toContain('查看员工')

    wrapper.unmount()
  })

  it('内嵌模式：未绑定规则组时按 wfId 展示规则组列表，选中后展示员工列表', async () => {
    const wrapper = mount(RuleGroupWorkspace, {
      props: { embedded: true, wfId: 3 },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(engineApi.pageFlowGroupApi).toHaveBeenCalledWith(expect.objectContaining({ wfId: 3 }))
    // 内嵌模式无筛选栏与操作列（对齐旧 RuleGroupGrid isEmbedded 分支）
    expect(wrapper.find('.oa-search-bar').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('查看员工')
    expect(wrapper.find('.staff-table').exists()).toBe(false)

    // 选中行 → 员工列表 + group-selected 事件
    const groupTable = wrapper.findAllComponents({ name: 'OaTable' })[0]
    await groupTable.vm.$emit('row-click', mockGroupList[0])
    await flushPromises()
    expect(engineApi.pageFlowGroupStaffApi).toHaveBeenCalledWith(
      expect.objectContaining({ groupId: 1 })
    )
    expect(wrapper.emitted('group-selected')).toBeTruthy()
    expect(wrapper.emitted('group-selected')![0][0]).toEqual(mockGroupList[0])
    expect(wrapper.text()).toContain('张三')

    wrapper.unmount()
  })
})
