/**
 * T-0104 流程公共框架体验标杆升级全量离线单测
 * 覆盖 7 项 DoD：
 * 1. FlowMetaStrip 紧凑单行元信息头条 + FlowShell 接入与导出
 * 2. FlowLogPanel 竖向审批时间轴、意见 "无"/空白隐藏、单页分页隐藏、流转概要与表格轻切换
 * 3. FlowSection pendingCount + FlowNavRail 友好必填计数、每节待填微标、单一高亮与 Scrollspy 清理
 * 4. FlowActionBar「定位下一项必填 →」（默认自动定位 + 外部覆盖）与按钮主次安全隔离
 * 5. FlowFieldGrid wfTitle 展示态与 placeholder 净化（不改提交值）+ FieldWidget 单位括号去重
 * 6. FlowDiagramCanvas fitView 居中适配、缩放上限钳制与浮点缩放工具条
 * 7. FlowShell 撤除桌面重复反馈按钮、oa:flow-context-change 上报/清理与 H5 oa:open-feedback
 */

import { h, nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import {
  FlowActionBar,
  FlowFieldGrid,
  FlowLogPanel,
  FlowMetaStrip,
  FlowNavRail,
  FlowSection,
  FlowShell,
  OA_FLOW_CONTEXT_CHANGE_EVENT,
  OA_OPEN_FEEDBACK_EVENT,
  buildFieldPlaceholder,
  stripTrailingUnitFromLabel
} from '@/flow'
import VFormJsonRenderer from '@/flow/dynamic-form/VFormJsonRenderer.vue'
import { resolveActiveSectionByPositions } from '@/flow/composables/useFlowScrollspy'
import {
  buildFlowLogSummary,
  classifyLogNodeVariant,
  normalizeLogSuggest,
  sortLogsChronologically
} from '@/flow/utils/flowLogPure'
import { locateNextRequiredField } from '@/flow/utils/locateNextRequired'
import * as flowInstApi from '@/api/flow/inst'
import * as orgApi from '@/api/sys/org'
import * as staffApi from '@/api/staff'

const lfMocks = vi.hoisted(() => {
  let currentScale = 1.6
  const render = vi.fn()
  const fitView = vi.fn()
  const translateCenter = vi.fn()
  const setZoomMiniSize = vi.fn()
  const setZoomMaxSize = vi.fn()
  const setTheme = vi.fn()
  const on = vi.fn()
  const destroy = vi.fn()
  const getTransform = vi.fn(() => ({ SCALE_X: currentScale, SCALE_Y: currentScale }))
  const zoom = vi.fn((arg?: number | boolean) => {
    if (typeof arg === 'number') {
      currentScale = arg
    } else if (arg === true) {
      currentScale = Math.min(2, Number((currentScale + 0.1).toFixed(2)))
    } else if (arg === false) {
      currentScale = Math.max(0.4, Number((currentScale - 0.1).toFixed(2)))
    }
    return `${Math.round(currentScale * 100)}%`
  })
  const resetZoom = vi.fn(() => {
    currentScale = 1
  })

  class MockLogicFlow {
    render = render
    fitView = fitView
    translateCenter = translateCenter
    setZoomMiniSize = setZoomMiniSize
    setZoomMaxSize = setZoomMaxSize
    setTheme = setTheme
    on = on
    destroy = destroy
    getTransform = getTransform
    zoom = zoom
    resetZoom = resetZoom
  }

  return {
    MockLogicFlow,
    setScale: (s: number) => {
      currentScale = s
    },
    render,
    fitView,
    translateCenter,
    setZoomMiniSize,
    setZoomMaxSize,
    getTransform,
    zoom,
    resetZoom,
    destroy
  }
})

vi.mock('@logicflow/core', () => ({
  default: lfMocks.MockLogicFlow
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn()
  })
}))

import FlowDiagramCanvas from '@/flow/components/FlowDiagramCanvas.vue'

describe('T-0104 流程公共框架体验标杆升级', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    lfMocks.setScale(1.6)
    vi.spyOn(flowInstApi, 'getRefundableActApi').mockResolvedValue([])
    vi.spyOn(flowInstApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(flowInstApi, 'listBidProcApi').mockResolvedValue([])
    vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([])
    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  describe('1. FlowMetaStrip 紧凑单行元信息头条', () => {
    it('按单行 · 分隔渲染各项，防御空串/null 并保留 0', () => {
      const wrapper = mount(FlowMetaStrip, {
        props: {
          items: [
            { label: '流程标题', value: '劳务分包合同审批_张三' },
            { label: '编辑人', value: '张三' },
            { label: '编辑部门', value: '', emptyText: '未配置部门' },
            { label: '附件数', value: 0 },
            { label: '编辑日期', value: null }
          ]
        }
      })

      expect(wrapper.find('.flow-meta-strip').exists()).toBe(true)
      expect(wrapper.findAll('.meta-item')).toHaveLength(5)
      expect(wrapper.findAll('.meta-separator')).toHaveLength(4)
      expect(wrapper.text()).toContain('未配置部门')
      expect(wrapper.text()).toContain('附件数：0')
      expect(wrapper.text()).toContain('编辑日期：—')
    })

    it('items 为空时不渲染容器；FlowShell 支持 metaItems prop 与 #meta-strip 插槽', () => {
      const emptyWrapper = mount(FlowMetaStrip, { props: { items: [] } })
      expect(emptyWrapper.find('.flow-meta-strip').exists()).toBe(false)

      const propShell = mount(FlowShell, {
        props: {
          title: '劳务分包合同审批',
          metaItems: [
            { label: '编辑人', value: '李四' },
            { label: '编辑日期', value: '2026-12-01' }
          ]
        }
      })
      expect(propShell.find('.flow-meta-strip').text()).toContain('编辑人：李四')
      expect(propShell.find('.flow-meta-strip').text()).toContain('编辑日期：2026-12-01')

      const slotShell = mount(FlowShell, {
        props: { title: '合同变更' },
        slots: {
          'meta-strip': () => h('div', { class: 'custom-meta' }, '自定义元信息头条')
        }
      })
      expect(slotShell.find('.custom-meta').text()).toBe('自定义元信息头条')
    })
  })

  describe('2. FlowLogPanel 竖向审批时间轴 + 流转概要 + 表格轻切换', () => {
    it('纯函数：时间正序、待办置末、意见 "无"/空白过滤与流转概要推导', () => {
      const logs: flowInstApi.FlowTaskLogItem[] = [
        {
          id: 3,
          actName: '总经理终审',
          dealUserName: '王总',
          actionName: '待办理',
          createTime: '2026-10-13 11:00:00',
          dealTime: '',
          suggest: '无'
        },
        {
          id: 2,
          actName: '部门经理审批',
          dealUserName: '李经理',
          actionName: '退回',
          createTime: '2026-10-13 09:30:00',
          dealTime: '2026-10-13 10:30:00',
          useTime: '1小时',
          suggest: '请补充报价单'
        },
        {
          id: 1,
          actName: '填写申请单',
          dealUserName: '张三',
          actionName: '提交',
          createTime: '2026-10-13 09:00:00',
          dealTime: '2026-10-13 09:05:00',
          useTime: '5分钟',
          suggest: '   '
        }
      ]

      const sorted = sortLogsChronologically(logs)
      expect(sorted.map((item) => item.id)).toEqual([1, 2, 3])
      expect(classifyLogNodeVariant(sorted[0])).toBe('completed')
      expect(classifyLogNodeVariant(sorted[1])).toBe('returned')
      expect(classifyLogNodeVariant(sorted[2])).toBe('pending')
      expect(classifyLogNodeVariant({ actionName: '发起人撤回' })).toBe('recalled')

      expect(normalizeLogSuggest('')).toBeNull()
      expect(normalizeLogSuggest('   ')).toBeNull()
      expect(normalizeLogSuggest('无')).toBeNull()
      expect(normalizeLogSuggest(' 同意办理 ')).toBe('同意办理')

      const summary = buildFlowLogSummary(sorted)
      expect(summary.initiator).toBe('张三')
      expect(summary.startTime).toBe('2026-10-13 09:00:00')
      expect(summary.currentStatus).toBe('待办理')
      expect(summary.totalDuration).toBe('2小时')

      // < 60s 总耗时与后端 FmTaskLogServiceImpl 口径对齐，精确输出秒级（如 11秒）
      const fastSummary = buildFlowLogSummary([
        {
          id: 11,
          actName: '发起',
          dealUserName: '张三',
          actionName: '提交',
          createTime: '2026-10-13 09:00:00',
          dealTime: '2026-10-13 09:00:01',
          useTime: '1秒'
        },
        {
          id: 12,
          actName: '审核',
          dealUserName: '李四',
          actionName: '同意',
          createTime: '2026-10-13 09:00:01',
          dealTime: '2026-10-13 09:00:11',
          useTime: '10秒'
        }
      ])
      expect(fastSummary.totalDuration).toBe('11秒')
    })

    it('默认渲染竖向时间轴，隐藏 "无"/空意见气泡，总条数 <= pageSize 隐藏分页，可切换至表格模式', async () => {
      vi.spyOn(flowInstApi, 'pageProcTaskLogApi').mockResolvedValue({
        list: [
          {
            id: 1,
            actName: '发起申请',
            dealUserName: '张三',
            actionName: '提交',
            createTime: '2026-10-13 09:00:00',
            dealTime: '2026-10-13 09:05:00',
            useTime: '5分钟',
            suggest: '无'
          },
          {
            id: 2,
            actName: '分管领导审核',
            dealUserName: '陈副总',
            actionName: '同意',
            createTime: '2026-10-13 09:05:00',
            dealTime: '2026-10-13 10:05:00',
            useTime: '1小时',
            suggest: '同意按预算执行'
          },
          {
            id: 3,
            actName: '财务复核',
            dealUserName: '赵会计',
            actionName: '待办理',
            createTime: '2026-10-13 10:05:00',
            dealTime: '',
            suggest: ''
          }
        ],
        total: 3,
        pageSize: 10,
        pages: 1
      })

      const wrapper = mount(FlowLogPanel, {
        props: { procInstId: 8001 },
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()

      const items = wrapper.findAll('.timeline-item')
      expect(items).toHaveLength(3)
      expect(items[0].classes()).toContain('is-completed')
      expect(items[2].classes()).toContain('is-pending')

      // 第 1 条意见为 "无"、第 3 条为空，仅第 2 条渲染灰底气泡
      const bubbles = wrapper.findAll('.timeline-suggest')
      expect(bubbles).toHaveLength(1)
      expect(bubbles[0].text()).toBe('同意按预算执行')

      // 姓名首字头像 + 内联流转耗时 + bottom-start 接收时间轻提示（移除重复原生 title，T-0112）
      expect(items[0].find('.operator-avatar').text()).toBe('张')
      expect(items[0].find('.timeline-row-meta').attributes('title')).toBeUndefined()
      expect(items[0].find('.deal-duration').text()).toBe('耗时 5分钟')
      const tooltips = wrapper.findAllComponents({ name: 'ElTooltip' })
      expect(tooltips[0].props('placement')).toBe('bottom-start')
      expect(tooltips[0].props('showAfter')).toBe(350)
      expect(tooltips[0].props('content')).toBe('接收时间：2026-10-13 09:00:00')

      // 流转概要展示
      expect(wrapper.find('.log-summary-card').text()).toContain('流转概要')
      expect(wrapper.find('.log-summary-card').text()).toContain('张三')

      // total <= pageSize 自动隐藏分页栏
      expect(wrapper.find('.log-pagination').exists()).toBe(false)

      // 切换至表格模式
      const switchBtns = wrapper.findAll('.switch-btn')
      await switchBtns[1].trigger('click')
      await flushPromises()
      expect(wrapper.find('.approval-timeline').exists()).toBe(false)
      expect(wrapper.findComponent({ name: 'OaTable' }).exists()).toBe(true)
    })

    it('total > pageSize 时展示分页栏，且翻至第 2 页时流转概要仍锚定第 1 页发起人与发起时间', async () => {
      vi.spyOn(flowInstApi, 'pageProcTaskLogApi').mockImplementation(async (params) => {
        if (params.pageNo === 2) {
          return {
            list: [
              {
                id: 11,
                actName: '财务归档',
                dealUserName: '孙会计',
                actionName: '同意',
                createTime: '2026-10-13 11:00:00',
                dealTime: '2026-10-13 11:30:00'
              }
            ],
            total: 25,
            pageSize: 10,
            pages: 3
          }
        }
        return {
          list: [
            {
              id: 1,
              actName: '发起申请',
              dealUserName: '张三',
              actionName: '提交',
              createTime: '2026-10-13 09:00:00',
              dealTime: '2026-10-13 09:05:00'
            }
          ],
          total: 25,
          pageSize: 10,
          pages: 3
        }
      })

      const wrapper = mount(FlowLogPanel, {
        props: { procInstId: 8002 },
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()
      expect(wrapper.find('.log-pagination').exists()).toBe(true)
      expect(wrapper.find('.log-summary-card').text()).toContain('张三')

      // 翻至第 2 页：当前页首条为「孙会计」，但流转概要发起人/发起时间/总耗时起点仍锚定第 1 页「张三」
      const pagination = wrapper.findComponent({ name: 'ElPagination' })
      pagination.vm.$emit('current-change', 2)
      await flushPromises()

      const summaryText = wrapper.find('.log-summary-card').text()
      expect(summaryText).toContain('张三')
      expect(summaryText).toContain('2026-10-13 09:00:00')
      expect(summaryText).toContain('2小时30分钟')
      expect(summaryText).not.toContain('孙会计')
    })
  })

  describe('3. FlowSection pendingCount 与 FlowNavRail 必填计数 / 单一高亮 / Scrollspy', () => {
    it('FlowSection：未传 statusText 且 pendingCount > 0 自动格式化为「待填 N 项」', () => {
      const wrapper = mount(FlowSection, {
        props: { number: '02', title: '合同明细', pendingCount: 4 }
      })
      const badge = wrapper.find('.section-status')
      expect(badge.exists()).toBe(true)
      expect(badge.text()).toBe('待填 4 项')
      expect(badge.classes()).toContain('is-todo')

      // 显式 statusText 优先级高于 pendingCount
      const customWrapper = mount(FlowSection, {
        props: { number: '02', title: '合同明细', pendingCount: 4, statusText: '自定义提示' }
      })
      expect(customWrapper.find('.section-status').text()).toBe('自定义提示')
    })

    it('FlowNavRail：显示「0 / 35 必填」、每节「待填 n」、严格单一高亮且卸载清理 Scrollspy 监听', async () => {
      const addSpy = vi.spyOn(window, 'addEventListener')
      const removeSpy = vi.spyOn(window, 'removeEventListener')

      const sections = [
        { id: 'sec-a', number: '01', title: '基础信息' },
        { id: 'sec-b', number: '02', title: '合同条款' },
        { id: 'sec-c', number: '03', title: '附件说明' }
      ]

      const wrapper = mount(FlowNavRail, {
        props: {
          sections,
          activeId: 'sec-b',
          filledRequired: 0,
          totalRequired: 35,
          sectionStatus: { 'sec-a': 'done', 'sec-b': 'todo', 'sec-c': 'optional' },
          sectionPendingCounts: { 'sec-b': 5 }
        }
      })

      expect(wrapper.find('.progress-count').text()).toBe('0 / 35 必填')
      expect(wrapper.text()).not.toContain('0%')

      // 严格仅有一节处于 active 高亮
      const activeLinks = wrapper.findAll('.step-link.active')
      expect(activeLinks).toHaveLength(1)
      expect(activeLinks[0].attributes('href')).toBe('#sec-b')
      expect(activeLinks[0].attributes('aria-current')).toBe('step')

      // 每节待填微标
      expect(wrapper.findAll('.step-link')[1].find('.step-state.is-pending').text()).toBe('待填 5')

      // 验证 Scrollspy 算法纯函数
      expect(
        resolveActiveSectionByPositions([
          { id: 'sec-a', top: -180 },
          { id: 'sec-b', top: 40 },
          { id: 'sec-c', top: 480 }
        ])
      ).toBe('sec-b')

      expect(addSpy).toHaveBeenCalledWith('scroll', expect.any(Function), { passive: true })
      wrapper.unmount()
      expect(removeSpy).toHaveBeenCalledWith('scroll', expect.any(Function))
    })
  })

  describe('4. FlowActionBar 定位下一项必填与按钮主次安全隔离', () => {
    it('点击「定位下一项必填 →」自动跳过已填项并定位首个空必填项', async () => {
      const container = document.createElement('div')
      container.className = 'flow-shell'
      container.innerHTML = `
        <div class="leave-form">
          <div class="field" id="f1">
            <label>已填必填<span class="required">*</span></label>
            <input id="input-1" value="已有值" />
          </div>
          <div class="field" id="f2">
            <label>空必填项<span class="required">*</span></label>
            <input id="input-2" value="" />
          </div>
        </div>
      `
      document.body.appendChild(container)

      const targetField = document.getElementById('f2')!
      const targetInput = document.getElementById('input-2') as HTMLInputElement
      const scrollSpy = vi.fn()
      const focusSpy = vi.fn()
      targetField.scrollIntoView = scrollSpy
      targetInput.focus = focusSpy

      const found = locateNextRequiredField(container)
      expect(found).toBe(targetField)
      expect(scrollSpy).toHaveBeenCalledTimes(1)
      expect(focusSpy).toHaveBeenCalledTimes(1)
    })

    it('支持外部 @locate-next-required 回调覆盖，并按安全层级分组渲染右侧按钮', async () => {
      const customLocate = vi.fn()
      const wrapper = mount(FlowActionBar, {
        props: {
          actions: {
            showPrint: true,
            showRecall: true,
            showCancel: true,
            showBackDirect: true,
            showSave: true,
            showSubmit: true,
            showFinishProc: false
          },
          onLocateNextRequired: customLocate
        },
        global: { plugins: [ElementPlus] }
      })

      const locateBtn = wrapper.find('.locate-required-btn')
      expect(locateBtn.exists()).toBe(true)
      expect(locateBtn.text()).toContain('定位下一项必填')
      await locateBtn.trigger('click')
      expect(customLocate).toHaveBeenCalledTimes(1)

      // 验证右侧分组：工具幽灵组 -> 分隔线 -> 危险中性组 -> 主操作组（保存 -> 唯一主蓝提交最右）
      expect(wrapper.find('.action-group-tools .action-btn-print.action-btn-ghost').exists()).toBe(
        true
      )
      expect(wrapper.find('.action-divider').exists()).toBe(true)
      const dangerBtns = wrapper.findAll('.action-group-danger .action-btn-neutral-danger')
      expect(dangerBtns).toHaveLength(3)

      const primaryGroupBtns = wrapper.findAll('.action-group-primary button')
      expect(primaryGroupBtns[0].classes()).toContain('btn-save')
      expect(primaryGroupBtns[primaryGroupBtns.length - 1].classes()).toContain('btn-submit')
    })
  })

  describe('5. FlowFieldGrid wfTitle 展示净化与 FieldWidget 单位括号去重', () => {
    it('FlowFieldGrid 对 wfTitle 只读展示与 placeholder 净化尾随 _/__，绝不篡改 modelValue.wfTitle', () => {
      const formModel = {
        wfTitle: '劳务分包合同_张三__',
        projectCost: ''
      }

      const readonlyWrapper = mount(FlowFieldGrid, {
        props: {
          fields: [
            { key: 'wfTitle', label: '流程标题', readonly: true, span: 2 },
            { key: 'projectCost', label: '项目造价（万元）', type: 'number', unit: '万元' }
          ],
          modelValue: formModel,
          isFormEdit: true
        },
        global: { plugins: [ElementPlus] }
      })

      // 只读展示已清理尾随 __
      expect(readonlyWrapper.find('.field-readonly .readonly-value').text()).toBe(
        '劳务分包合同_张三'
      )
      // 源对象提交值 100% 原样不动！
      expect(formModel.wfTitle).toBe('劳务分包合同_张三__')

      // 默认 placeholder 剥离 label 尾部（万元）避免三连重复
      const numberInput = readonlyWrapper.find('input[type="number"]')
      expect(numberInput.attributes('placeholder')).toBe('请输入项目造价')
    })

    it('FieldWidget 与纯函数仅剥离常见计量/复合单位括号，绝不误删非单位业务限定词', async () => {
      // 正例：常见计量、货币、时间、比例及 `/` 复合单位应剥离
      expect(stripTrailingUnitFromLabel('项目造价（万元）')).toBe('项目造价')
      expect(stripTrailingUnitFromLabel('合同金额(元)')).toBe('合同金额')
      expect(stripTrailingUnitFromLabel('单价（元/吨）')).toBe('单价')
      expect(stripTrailingUnitFromLabel('限速(km/h)')).toBe('限速')
      expect(stripTrailingUnitFromLabel('面积(㎡)')).toBe('面积')
      expect(stripTrailingUnitFromLabel('税率(%)')).toBe('税率')
      expect(stripTrailingUnitFromLabel('（万元）')).toBe('（万元）')

      // 反例：非单位业务限定词严禁误删
      expect(stripTrailingUnitFromLabel('签约方(全称)')).toBe('签约方(全称)')
      expect(stripTrailingUnitFromLabel('合同类型（分类）')).toBe('合同类型（分类）')
      expect(stripTrailingUnitFromLabel('银行账号（对公）')).toBe('银行账号（对公）')
      expect(stripTrailingUnitFromLabel('联系电话(备用)')).toBe('联系电话(备用)')

      expect(buildFieldPlaceholder({ key: 'wfTitle', placeholder: '报销单__李四__' })).toBe(
        '报销单_李四'
      )

      const wrapper = mount(VFormJsonRenderer, {
        props: {
          formJson: {
            formConfig: {},
            widgetList: [
              { type: 'input', options: { name: 'cost', label: '项目造价（万元）' } },
              { type: 'number', options: { name: 'days', label: '计划工期(天)' } },
              { type: 'input', options: { name: 'party', label: '签约方(全称)' } }
            ]
          },
          formData: {}
        },
        global: { plugins: [ElementPlus] }
      })
      await nextTick()

      const inputs = wrapper.findAll('input')
      expect(inputs[0].attributes('placeholder')).toBe('请输入项目造价')
      expect(inputs[1].attributes('placeholder')).toBe('请输入计划工期')
      expect(inputs[2].attributes('placeholder')).toBe('请输入签约方(全称)')
    })
  })

  describe('6. FlowDiagramCanvas 居中适配、缩放上限与浮点缩放工具条', () => {
    it('fitView 留白并钳制最大缩放至 1.15 后垂直居中，支持工具条放大/缩小/居中适配', async () => {
      const widthSpy = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(960)
      const heightSpy = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(520)

      const wrapper = mount(FlowDiagramCanvas, {
        props: {
          graphData: {
            nodes: [
              { id: 'n1', type: 'circle', x: 110, y: 60, text: { value: '开始' } },
              { id: 'n2', type: 'rect', x: 300, y: 60, text: { value: '审批' } }
            ],
            edges: [{ id: 'e1', sourceNodeId: 'n1', targetNodeId: 'n2' }]
          }
        }
      })

      expect(lfMocks.fitView).toHaveBeenCalledWith(48, 48)
      // 初始模拟 SCALE_X=1.6 > 1.15，应钳制到 1.15 并调用 translateCenter
      expect(lfMocks.zoom).toHaveBeenCalledWith(1.15)
      expect(lfMocks.translateCenter).toHaveBeenCalled()
      await nextTick()
      expect(wrapper.find('.zoom-level').text()).toBe('115%')

      // 点击放大、缩小、适配按钮
      await wrapper.find('button[aria-label="放大流程图"]').trigger('click')
      expect(lfMocks.zoom).toHaveBeenCalledWith(true)

      await wrapper.find('button[aria-label="缩小流程图"]').trigger('click')
      expect(lfMocks.zoom).toHaveBeenCalledWith(false)

      const prevFitCount = lfMocks.fitView.mock.calls.length
      await wrapper.find('button[aria-label="居中适配流程图"]').trigger('click')
      expect(lfMocks.fitView.mock.calls.length).toBe(prevFitCount + 1)

      wrapper.unmount()
      widthSpy.mockRestore()
      heightSpy.mockRestore()
    })

    it('未传 height 时按节点纵向跨度自适应高度（300~480px，空图 340px），显式 height 严格优先', async () => {
      const emptyWrapper = mount(FlowDiagramCanvas, {
        props: { graphData: { nodes: [], edges: [] } }
      })
      expect(emptyWrapper.find('.lf-canvas-container').attributes('style')).toContain(
        'height: 340px'
      )
      emptyWrapper.unmount()

      const singleRowWrapper = mount(FlowDiagramCanvas, {
        props: {
          graphData: {
            nodes: [
              { id: 'n1', type: 'circle', x: 110, y: 60, text: { value: '开始' } },
              { id: 'n2', type: 'rect', x: 300, y: 60, text: { value: '审批' } }
            ],
            edges: []
          }
        }
      })
      expect(singleRowWrapper.find('.lf-canvas-container').attributes('style')).toContain(
        'height: 300px'
      )
      singleRowWrapper.unmount()

      const multiRowWrapper = mount(FlowDiagramCanvas, {
        props: {
          graphData: {
            nodes: [
              { id: 'n1', type: 'rect', x: 110, y: 0, text: { value: '分支A' } },
              { id: 'n2', type: 'rect', x: 110, y: 220, text: { value: '分支B' } }
            ],
            edges: []
          }
        }
      })
      expect(multiRowWrapper.find('.lf-canvas-container').attributes('style')).toContain(
        'height: 400px'
      )

      // 超大纵向跨度钳制上限 480px
      await multiRowWrapper.setProps({
        graphData: {
          nodes: [
            { id: 'n1', type: 'rect', x: 110, y: 0, text: { value: '顶' } },
            { id: 'n2', type: 'rect', x: 110, y: 600, text: { value: '底' } }
          ],
          edges: []
        }
      })
      expect(multiRowWrapper.find('.lf-canvas-container').attributes('style')).toContain(
        'height: 480px'
      )

      // 外部显式 height 严格优先
      await multiRowWrapper.setProps({ height: 600 })
      expect(multiRowWrapper.find('.lf-canvas-container').attributes('style')).toContain(
        'height: 600px'
      )
      multiRowWrapper.unmount()
    })
  })

  describe('7. FlowShell 顶栏反馈上下文自动联动与 H5 轻量反馈入口', () => {
    it('挂载/变更派发 oa:flow-context-change，卸载派发 null，点击 H5 轻量反馈派发 oa:open-feedback', async () => {
      const contextEvents: unknown[] = []
      const openEvents: unknown[] = []

      const onContext = (ev: Event) => {
        if (ev instanceof CustomEvent) contextEvents.push(ev.detail)
      }
      const onOpen = (ev: Event) => {
        if (ev instanceof CustomEvent) openEvents.push(ev.detail)
      }

      window.addEventListener(OA_FLOW_CONTEXT_CHANGE_EVENT, onContext)
      window.addEventListener(OA_OPEN_FEEDBACK_EVENT, onOpen)

      const wrapper = mount(FlowShell, {
        props: {
          title: '劳务分包合同审批',
          wfId: 108,
          wfInstId: '9001',
          procInstId: '9002',
          taskId: '9003',
          currentNodeName: '经营部初审'
        },
        global: { plugins: [ElementPlus] }
      })

      await flushPromises()

      // 桌面端页头不渲染重复反馈按钮
      expect(wrapper.find('.flow-feedback-btn').exists()).toBe(false)

      // 挂载即派发上下文
      expect(contextEvents[0]).toEqual({
        flowTitle: '劳务分包合同审批',
        flowName: '劳务分包合同审批',
        wfId: 108,
        wfInstId: '9001',
        procInstId: '9002',
        taskId: '9003',
        nodeName: '经营部初审'
      })

      // 节点名变更触发更新上报
      await wrapper.setProps({ currentNodeName: '分管副总审批' })
      await flushPromises()
      expect(contextEvents[contextEvents.length - 1]).toMatchObject({
        nodeName: '分管副总审批'
      })

      // H5 窄屏操作栏轻量反馈按钮派发 oa:open-feedback
      const mobileBtn = wrapper.find('.mobile-feedback-btn')
      expect(mobileBtn.exists()).toBe(true)
      await mobileBtn.trigger('click')
      expect(openEvents).toHaveLength(1)
      expect(openEvents[0]).toMatchObject({
        initialMode: 'bug',
        flowContext: {
          flowTitle: '劳务分包合同审批',
          nodeName: '分管副总审批'
        }
      })

      // 卸载清理上下文（detail === null）
      wrapper.unmount()
      expect(contextEvents[contextEvents.length - 1]).toBeNull()

      window.removeEventListener(OA_FLOW_CONTEXT_CHANGE_EVENT, onContext)
      window.removeEventListener(OA_OPEN_FEEDBACK_EVENT, onOpen)
    })
  })
})
