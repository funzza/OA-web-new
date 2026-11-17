/**
 * T-0058 DEFECT-04 专项单测：/flow/apply 两处纯展示弹窗的确认键关闭
 *
 * 背景（T-0056 真机验收报告 DEFECT-04）：公共层 `OaDialog.vue` 的 `onConfirm()`
 * 只派发 `confirm` 事件、不置 `visible.value = false`（全仓 91 处表单编辑弹窗依赖
 * 「校验 + 接口保存成功后手动关窗」这一契约，严禁在公共层改为自动关窗）。
 * 于是只绑 `v-model` 未处理 `@confirm` 的纯展示弹窗无法经确认键关闭。
 *
 * 本卡按任务卡 §3.2.2 在调用方补齐 `@confirm`：FlowApplyView 的「配置说明」与
 * 「查看流程图」两处。本文件同时作为公共层契约的回归护栏——断言 `OaDialog`
 * 收到 confirm 时不会自行改 modelValue（防止后续有人改坏公共层语义）。
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { DOMWrapper, mount, flushPromises } from '@vue/test-utils'
import ElementPlus, { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import FlowApplyView from '@/modules/flow/engine-manage/views/FlowApplyView.vue'
import * as engineApi from '@/api/flow/engineManage'
import * as orgApi from '@/api/sys/org'
import * as staffApi from '@/api/staff'

/** 路由 query 可变桩 */
const routerMock = vi.hoisted(() => ({ query: {} as Record<string, string> }))

vi.mock('vue-router', () => ({
  useRoute: () => routerMock,
  useRouter: () => routerMock
}))

const mockFlowList = [
  { wfId: 1, wfName: '请假流程', wfCateId: 10, wfCateName: '行政类', state: 1 },
  { wfId: 2, wfName: '报销流程', wfCateId: 20, wfCateName: '财务类', state: 0 }
]
const mockCateList = [
  { wfCateId: 10, cateName: '行政类' },
  { wfCateId: 20, cateName: '财务类' }
]

/** 并发交付组件桩（避免依赖其内部实现） */
const RuleGroupWorkspaceStub = {
  name: 'RuleGroupWorkspace',
  props: {
    embedded: Boolean,
    wfId: [String, Number],
    flowGroupId: [String, Number],
    flowGroupName: String,
    targetOrgId: [String, Number]
  },
  template: '<div class="rule-group-workspace-stub">规则组工作台</div>'
}

const WfDiagramPreviewStub = {
  name: 'WfDiagramPreview',
  props: { wfId: [String, Number], wfName: String },
  template: '<div class="wf-diagram-preview-stub">流程图预览</div>'
}

/** 调度规则面板桩：本文件只关注两处纯展示弹窗，桩掉以免触发其内部接口 */
const ProcScheduPanelStub = {
  name: 'ProcScheduPanel',
  props: { selectedFlow: Object, selectedProcApp: Object },
  template: '<div class="proc-schedu-panel-stub">调度规则配置</div>'
}

function mountView() {
  return mount(FlowApplyView, {
    global: {
      plugins: [ElementPlus],
      stubs: {
        RuleGroupWorkspace: RuleGroupWorkspaceStub,
        WfDiagramPreview: WfDiagramPreviewStub,
        ProcScheduPanel: ProcScheduPanelStub
      }
    }
  })
}

/** 按按钮文案查找按钮（兼容 append-to-body 挂载至 document.body 的弹窗按钮） */
function findButton(wrapper: ReturnType<typeof mount>, text: string) {
  const local = wrapper.findAll('button').find((b) => b.text().includes(text))
  if (local) return local
  return new DOMWrapper(document.body).findAll('button').find((b) => b.text().includes(text))
}

/** 按标题查找 FlowApplyView 内的 OaDialog（同页 ProcAppPanel 等子组件也含 OaDialog） */
function findDialogByTitle(wrapper: ReturnType<typeof mount>, title: string) {
  const dialog = wrapper
    .findAllComponents({ name: 'OaDialog' })
    .find((item) => item.props('title') === title)
  if (!dialog) throw new Error(`未找到标题为「${title}」的 OaDialog`)
  return dialog
}

describe('T-0058 DEFECT-04：FlowApplyView 纯展示弹窗确认键关闭（/flow/apply）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(engineApi, 'listWfInfoApi').mockResolvedValue(mockFlowList as never)
    vi.spyOn(engineApi, 'listFlowCateApi').mockResolvedValue(mockCateList as never)
    vi.spyOn(engineApi, 'pageProcAppApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 1
    } as never)
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
    vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([] as never)
    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({ list: [], total: 0 } as never)
    vi.spyOn(staffApi, 'pageValidStaffApi').mockResolvedValue({ list: [], total: 0 } as never)
  })

  it('点「配置说明」打开弹窗，点「我知道了」关闭弹窗', async () => {
    const wrapper = mountView()
    await flushPromises()

    await findButton(wrapper, '配置说明')!.trigger('click')
    await flushPromises()
    const helpDialog = findDialogByTitle(wrapper, '配置说明')
    expect(helpDialog.props('modelValue')).toBe(true)
    expect(document.body.textContent).toContain('关联模板')

    // 确认键（confirm-text=我知道了）必须关闭弹窗（DEFECT-04 修复点）
    await findButton(wrapper, '我知道了')!.trigger('click')
    await flushPromises()
    expect(helpDialog.props('modelValue')).toBe(false)
    wrapper.unmount()
  })

  it('选中流程模板应用后「查看流程图」可打开，点「关闭」关窗', async () => {
    vi.spyOn(engineApi, 'pageProcAppApi').mockResolvedValue({
      list: [
        {
          seqId: 101,
          wfId: 1,
          wfName: '请假流程',
          modId: 55,
          modName: '请假模板A',
          orgId: 0,
          orgName: '',
          flowGroupId: null,
          flowGroupName: '',
          state: 1
        }
      ],
      total: 1,
      pageNo: 1,
      pageSize: 10,
      pages: 1
    } as never)

    const wrapper = mountView()
    await flushPromises()

    // 选中左侧流程 → ProcAppPanel 加载应用列表
    const flowTable = wrapper.findAllComponents({ name: 'OaTable' })[0]
    flowTable.vm.$emit('row-click', mockFlowList[0])
    await flushPromises()

    // 点应用行「调度规则」→ FlowApplyView 记录 selectedProcApp → 出现「查看流程图」入口
    const appTable = wrapper.findAllComponents({ name: 'OaTable' })[1]
    appTable
      .findAll('button')
      .find((b) => b.text().includes('调度规则'))!
      .trigger('click')
    await flushPromises()
    await findButton(wrapper, '查看流程图')!.trigger('click')
    await flushPromises()
    const diagramDialog = findDialogByTitle(wrapper, '查看流程图')
    expect(diagramDialog.props('modelValue')).toBe(true)
    expect(new DOMWrapper(document.body).find('.wf-diagram-preview-stub').exists()).toBe(true)

    // 确认键（confirm-text=关闭）必须关闭弹窗（DEFECT-04 修复点）
    await findButton(wrapper, '关闭')!.trigger('click')
    await flushPromises()
    expect(diagramDialog.props('modelValue')).toBe(false)
    wrapper.unmount()
  })

  it('公共层契约回归：点 OaDialog 确认键只派发 confirm，不改 modelValue', async () => {
    // el-dialog 默认 appendToBody，需 attachTo 文档内容器才能查询到 footer 按钮
    const container = document.createElement('div')
    document.body.appendChild(container)
    const wrapper = mount(OaDialog, {
      props: {
        modelValue: true,
        title: '纯展示',
        showCancel: false,
        confirmText: '我知道了',
        appendToBody: false
      },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    await wrapper.find('.confirm-btn').trigger('click')
    await flushPromises()

    // 只派发 confirm 事件，modelValue 仍由调用方的 @confirm 驱动（严禁公共层自动关窗）
    expect(wrapper.emitted('confirm')).toBeTruthy()
    expect(wrapper.emitted('update:modelValue')).toBeFalsy()
    wrapper.unmount()
    container.remove()
  })
})
