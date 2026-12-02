/**
 * T-0112 全站流程公共底座三大升级离线单测
 * 覆盖：
 * 1. 模块 A：useFlowLogs 单次共享拉取（pageSize=50）、空串/0/NaN 守卫、FlowLogPanel 共享消费与独立挂载回退、
 *    FlowRailLogCard 显隐/排序/意见过滤/跳转完整日志、FlowLogPanel 内联耗时与 bottom-start Tooltip 修复；
 * 2. 模块 B：useFlowViewMode 4A 填报态/审阅态双场景独立记忆与重置、FlowShell + FlowTabBar 胶囊切换与 .is-glance 联动、
 *    flow-shell-glance.scss 高密度排版与 FlowActionBar 毛玻璃令牌对齐；
 * 3. 模块 C：FlowPrintLogSection 四列公文审批记录表渲染与空态隐藏。
 */

import fs from 'node:fs'
import path from 'node:path'
import { defineComponent, h, nextTick, ref } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { compileStyle } from 'vue/compiler-sfc'
import { swStorage } from '@/core/storage'
import {
  FLOW_VIEW_MODE_EDIT_KEY,
  FLOW_VIEW_MODE_REVIEW_KEY,
  useSettingStore
} from '@/stores/setting'
import {
  FlowLogPanel,
  FlowPrintLogSection,
  FlowRailLogCard,
  FlowShell,
  formatCompactLogTime,
  isValidProcInstId,
  useFlowLogs,
  useFlowViewMode,
  type FlowState
} from '@/flow'
import * as flowInstApi from '@/api/flow/inst'
import * as orgApi from '@/api/sys/org'
import * as staffApi from '@/api/staff'
import {
  parseDefinedTokens,
  scanContent,
  scanUndefinedCssVars
} from '../../../scripts/check-hardcoded-colors.mjs'

vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn()
  })
}))

function mountComposable<T>(factory: () => T, plugins: Array<ReturnType<typeof createPinia>> = []) {
  let result!: T
  const Harness = defineComponent({
    setup() {
      result = factory()
      return () => h('div')
    }
  })
  const wrapper = mount(Harness, { global: { plugins } })
  return { result, wrapper }
}

const ROOT_DIR = path.resolve(__dirname, '../../..')

function makeFlowState(isFormEdit: boolean): FlowState {
  return {
    isAdmin: false,
    isH: !isFormEdit,
    isFormEdit,
    isRecall: false,
    isOprate: !isFormEdit,
    isCancel: false,
    statusBadgeText: isFormEdit ? '填写中' : '待办理',
    showOpinionBox: !isFormEdit
  }
}

const SAMPLE_LOGS: flowInstApi.FlowTaskLogItem[] = [
  {
    id: 2,
    actName: '部门经理审批',
    dealUserName: '李经理',
    actionName: '同意',
    createTime: '2026-10-13 09:05:00',
    dealTime: '2026-10-13 10:20:00',
    useTime: '1小时15分钟',
    suggest: '情况属实，准假'
  },
  {
    id: 1,
    actName: '填写请假单',
    dealUserName: '张三',
    actionName: '提交',
    createTime: '2026-10-13 09:00:00',
    dealTime: '2026-10-13 09:05:00',
    useTime: '5分钟',
    suggest: '无'
  },
  {
    id: 3,
    actName: '分管副总审批',
    dealUserName: '王总',
    actionName: '待办理',
    createTime: '2026-10-13 10:20:00',
    dealTime: '',
    useTime: '',
    suggest: '   '
  }
]

describe('T-0112 全站流程速览模式、右栏审批日志与 A4 打印底座', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    swStorage.remove(FLOW_VIEW_MODE_EDIT_KEY)
    swStorage.remove(FLOW_VIEW_MODE_REVIEW_KEY)
    setActivePinia(createPinia())
    vi.spyOn(flowInstApi, 'getRefundableActApi').mockResolvedValue([])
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
    swStorage.remove(FLOW_VIEW_MODE_EDIT_KEY)
    swStorage.remove(FLOW_VIEW_MODE_REVIEW_KEY)
  })

  describe('1. 模块 B：useFlowViewMode 4A 双场景独立记忆与 FlowShell 切换', () => {
    it('填报态默认 standard、审阅态默认 glance，双场景独立记忆互不污染且支持 resetToDefault 复位', async () => {
      const isEditRef = ref<boolean>(true)
      const pinia = createPinia()
      setActivePinia(pinia)

      const { result: ctrl } = mountComposable(() => useFlowViewMode(isEditRef), [pinia])
      expect(`${ctrl.scene.value}:${ctrl.viewMode.value}`).toBe('edit:standard')

      // 切至审阅态：默认速览模式
      isEditRef.value = false
      await nextTick()
      expect(`${ctrl.scene.value}:${ctrl.viewMode.value}`).toBe('review:glance')

      // 在审阅态手动切为标准，仅记忆审阅偏好
      ctrl.setViewMode('standard')
      await nextTick()
      expect(`${ctrl.scene.value}:${ctrl.viewMode.value}`).toBe('review:standard')
      expect(swStorage.get<string>(FLOW_VIEW_MODE_REVIEW_KEY)).toBe('standard')
      expect(swStorage.get<string>(FLOW_VIEW_MODE_EDIT_KEY)).toBeNull()

      // 回到填报态手动切为速览，仅记忆填报偏好，不污染审阅偏好
      isEditRef.value = true
      await nextTick()
      expect(`${ctrl.scene.value}:${ctrl.viewMode.value}`).toBe('edit:standard')
      ctrl.setViewMode('glance')
      await nextTick()
      expect(`${ctrl.scene.value}:${ctrl.viewMode.value}`).toBe('edit:glance')

      isEditRef.value = false
      await nextTick()
      expect(`${ctrl.scene.value}:${ctrl.viewMode.value}`).toBe('review:standard')

      // 登出 resetToDefault 安全复位为「填报标准 + 审阅速览」
      const settingStore = useSettingStore()
      settingStore.resetToDefault()
      await nextTick()
      expect(`${ctrl.scene.value}:${ctrl.viewMode.value}`).toBe('review:glance')

      isEditRef.value = true
      await nextTick()
      expect(`${ctrl.scene.value}:${ctrl.viewMode.value}`).toBe('edit:standard')
    })

    it('FlowShell 审阅态默认启用 .is-glance，填报态默认标准模式，点击 FlowTabBar 胶囊实时切换', async () => {
      vi.spyOn(flowInstApi, 'pageProcTaskLogApi').mockResolvedValue({
        list: [],
        total: 0,
        pageNo: 1,
        pageSize: 50,
        pages: 0
      })
      const pinia = createPinia()
      setActivePinia(pinia)

      // 审阅态默认速览
      const reviewWrapper = mount(FlowShell, {
        props: {
          title: '请假申请',
          state: makeFlowState(false),
          procInstId: 5001
        },
        global: { plugins: [pinia, ElementPlus] }
      })
      await flushPromises()
      expect(reviewWrapper.find('.flow-shell').classes()).toContain('is-glance')

      const modeBtns = reviewWrapper.findAll('.flow-view-mode-switch .view-mode-btn')
      expect(modeBtns).toHaveLength(2)
      expect(modeBtns[0].classes()).toContain('active')
      expect(modeBtns[0].text()).toBe('速览')
      expect(modeBtns[1].text()).toBe('标准')

      // 审阅态点击「标准」切回标准模式，同时保持 .form-tabbar 内严格 3 个 tab 按钮
      await modeBtns[1].trigger('click')
      expect(reviewWrapper.find('.flow-shell').classes()).not.toContain('is-glance')
      expect(reviewWrapper.findAll('.form-tabbar button')).toHaveLength(3)

      // 另挂填报态 FlowShell：不受刚才审阅态切换污染，仍默认为标准模式
      const editWrapper = mount(FlowShell, {
        props: {
          title: '新建请假申请',
          state: makeFlowState(true)
        },
        global: { plugins: [pinia, ElementPlus] }
      })
      await flushPromises()
      expect(editWrapper.find('.flow-shell').classes()).not.toContain('is-glance')

      // 填报态手动点「速览」
      await editWrapper.findAll('.flow-view-mode-switch .view-mode-btn')[0].trigger('click')
      expect(editWrapper.find('.flow-shell').classes()).toContain('is-glance')
      expect(swStorage.get<string>(FLOW_VIEW_MODE_EDIT_KEY)).toBe('glance')
      expect(swStorage.get<string>(FLOW_VIEW_MODE_REVIEW_KEY)).toBe('standard')
    })
  })

  describe('2. 模块 A：useFlowLogs 单次共享拉取、空串守卫与 FlowLogPanel 兼容回退', () => {
    it('isValidProcInstId 严格防御空串 ""、0、"0"、负数、NaN 与 null/undefined', () => {
      expect(isValidProcInstId(undefined)).toBe(false)
      expect(isValidProcInstId(null)).toBe(false)
      expect(isValidProcInstId('')).toBe(false)
      expect(isValidProcInstId('   ')).toBe(false)
      expect(isValidProcInstId(0)).toBe(false)
      expect(isValidProcInstId('0')).toBe(false)
      expect(isValidProcInstId(-5)).toBe(false)
      expect(isValidProcInstId('abc')).toBe(false)
      expect(isValidProcInstId(1001)).toBe(true)
      expect(isValidProcInstId('2002')).toBe(true)
    })

    it('FlowShell 内三处日志消费者（右栏卡 / 页签 3 / 打印表）严格共享 1 次 pageSize=50 请求', async () => {
      const pageLogSpy = vi.spyOn(flowInstApi, 'pageProcTaskLogApi').mockResolvedValue({
        list: SAMPLE_LOGS,
        total: 3,
        pageNo: 1,
        pageSize: 50,
        pages: 1
      })

      const wrapper = mount(FlowShell, {
        props: {
          title: '出差申请',
          procInstId: '9101',
          state: makeFlowState(false),
          sections: [{ id: 'sec-1', number: '01', title: '基础信息' }]
        },
        global: { plugins: [createPinia(), ElementPlus] }
      })
      await flushPromises()

      // 核心断言：仅发起 1 次 pageSize=50 请求！
      expect(pageLogSpy).toHaveBeenCalledTimes(1)
      expect(pageLogSpy).toHaveBeenCalledWith({
        procInstId: '9101',
        pageNo: 1,
        pageSize: 50
      })

      // 右栏内嵌日志卡渲染正确且按时间正序
      const railCard = wrapper.findComponent(FlowRailLogCard)
      expect(railCard.exists()).toBe(true)
      const railNodes = railCard.findAll('.rail-log-node').map((el) => el.text())
      expect(railNodes).toEqual(['填写请假单', '部门经理审批', '分管副总审批'])
      // 仅有效意见渲染，空串与 "无" 自动隐去
      const railSuggests = railCard.findAll('.rail-log-suggest')
      expect(railSuggests).toHaveLength(1)
      expect(railSuggests[0].text()).toBe('情况属实，准假')

      // 点击「完整日志 ↗」切换至页签 3，且绝不触发二次重复请求
      await railCard.find('.rail-log-more-btn').trigger('click')
      await flushPromises()
      expect(wrapper.emitted('update:switchType')?.[0]).toEqual([3])
      expect(pageLogSpy).toHaveBeenCalledTimes(1)

      // 页签 3 FlowLogPanel 与底部打印表均已复用同一批数据
      const logPanel = wrapper.findComponent(FlowLogPanel)
      expect(logPanel.findAll('.timeline-item')).toHaveLength(3)
      const printSection = wrapper.findComponent(FlowPrintLogSection)
      expect(printSection.findAll('tbody tr')).toHaveLength(3)
    })

    it('新建草稿（procInstId 为空串 / 0 / undefined）不发请求，不渲染右栏日志卡与打印日志表', async () => {
      const pageLogSpy = vi.spyOn(flowInstApi, 'pageProcTaskLogApi')

      for (const emptyPid of ['', '0', 0, undefined, null]) {
        const wrapper = mount(FlowShell, {
          props: {
            title: '新建请假申请',
            procInstId: emptyPid,
            state: makeFlowState(true),
            sections: [{ id: 'sec-1', number: '01', title: '基础信息' }]
          },
          global: { plugins: [createPinia(), ElementPlus] }
        })
        await flushPromises()
        expect(wrapper.findComponent(FlowRailLogCard).exists()).toBe(false)
        expect(wrapper.find('.flow-print-log-section').exists()).toBe(false)
        wrapper.unmount()
      }
      expect(pageLogSpy).not.toHaveBeenCalled()
    })

    it('共享模式下 FlowLogPanel 主动翻页或改 pageSize 时按需发分页请求，脱离 FlowShell 独立挂载仍保持 pageSize=10', async () => {
      const pageLogSpy = vi
        .spyOn(flowInstApi, 'pageProcTaskLogApi')
        .mockImplementation(async (p) => {
          if (p.pageNo === 2) {
            return {
              list: [
                {
                  id: 51,
                  actName: '归档复核',
                  dealUserName: '周主管',
                  actionName: '办结',
                  createTime: '2026-10-14 08:00:00',
                  dealTime: '2026-10-14 08:10:00',
                  useTime: '10分钟'
                }
              ],
              total: 65,
              pageNo: 2,
              pageSize: p.pageSize ?? 50,
              pages: 2
            }
          }
          return {
            list: SAMPLE_LOGS,
            total: 65,
            pageNo: 1,
            pageSize: p.pageSize ?? 50,
            pages: 2
          }
        })

      // 1) 在 FlowShell 共享上下文内翻至第 2 页
      const shellWrapper = mount(FlowShell, {
        props: {
          title: '长流程审批',
          procInstId: 7788,
          switchType: 3,
          state: makeFlowState(false)
        },
        global: { plugins: [createPinia(), ElementPlus] }
      })
      await flushPromises()
      expect(pageLogSpy).toHaveBeenCalledTimes(1)
      expect(pageLogSpy).toHaveBeenLastCalledWith({ procInstId: 7788, pageNo: 1, pageSize: 50 })

      const logPanel = shellWrapper.findComponent(FlowLogPanel)
      const pagination = logPanel.findComponent({ name: 'ElPagination' })
      expect(pagination.exists()).toBe(true)
      pagination.vm.$emit('current-change', 2)
      await flushPromises()

      expect(pageLogSpy).toHaveBeenCalledTimes(2)
      expect(pageLogSpy).toHaveBeenLastCalledWith({ procInstId: 7788, pageNo: 2, pageSize: 50 })
      expect(logPanel.text()).toContain('归档复核')
      // 翻至第 2 页后流转概要仍锚定第 1 页共享发起人「张三」
      expect(logPanel.find('.log-summary-card').text()).toContain('张三')

      // 切回第 1 页且 pageSize 仍为 50：复用共享缓存，不再额外发请求
      pagination.vm.$emit('current-change', 1)
      await flushPromises()
      expect(pageLogSpy).toHaveBeenCalledTimes(2)

      shellWrapper.unmount()

      // 2) 脱离 FlowShell 独立挂载 FlowLogPanel：保持自主 pageSize=10 拉取
      pageLogSpy.mockClear()
      const standalone = mount(FlowLogPanel, {
        props: { procInstId: 6677 },
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()
      expect(pageLogSpy).toHaveBeenCalledTimes(1)
      expect(pageLogSpy).toHaveBeenCalledWith({ procInstId: 6677, pageNo: 1, pageSize: 10 })
      standalone.unmount()
    })

    it('useFlowLogs 在 procInstId 快速切换时忽略过期异步响应', async () => {
      let resolveFirst!: (val: {
        list: flowInstApi.FlowTaskLogItem[]
        total: number
        pageNo: number
        pageSize: number
        pages: number
      }) => void
      const firstPromise = new Promise<{
        list: flowInstApi.FlowTaskLogItem[]
        total: number
        pageNo: number
        pageSize: number
        pages: number
      }>((resolve) => {
        resolveFirst = resolve
      })

      vi.spyOn(flowInstApi, 'pageProcTaskLogApi').mockImplementation((params) => {
        if (String(params.procInstId) === '101') return firstPromise
        return Promise.resolve({
          list: [{ id: 9, actName: '最新流程节点', dealUserName: '新办理人', actionName: '同意' }],
          total: 1,
          pageNo: 1,
          pageSize: 50,
          pages: 1
        })
      })

      const pid = ref<number | string>(101)
      const { result: logs } = mountComposable(() => useFlowLogs(pid, { autoProvide: false }))
      pid.value = 202
      await flushPromises()
      expect(logs.sortedLogs.value.map((i) => i.actName)).toEqual(['最新流程节点'])

      // 旧请求滞后返回不应覆盖最新结果
      resolveFirst({
        list: [{ id: 8, actName: '过期流程节点', dealUserName: '旧办理人', actionName: '同意' }],
        total: 1,
        pageNo: 1,
        pageSize: 50,
        pages: 1
      })
      await flushPromises()
      expect(logs.sortedLogs.value.map((i) => i.actName)).toEqual(['最新流程节点'])
    })
  })

  describe('3. 模块 A 细节：FlowRailLogCard 精简时间与截断提示 + FlowLogPanel Tooltip 修复', () => {
    it('formatCompactLogTime 精简标准时间并保留非标准格式；FlowRailLogCard 展示截断脚注', () => {
      expect(formatCompactLogTime('2026-10-13 09:05:30')).toBe('10-13 09:05')
      expect(formatCompactLogTime('2026-10-13 09:05')).toBe('10-13 09:05')
      expect(formatCompactLogTime('')).toBe('—')
      expect(formatCompactLogTime('10月13日')).toBe('10月13日')

      const wrapper = mount(FlowRailLogCard, {
        props: {
          logs: SAMPLE_LOGS,
          total: 68
        }
      })
      expect(wrapper.find('.rail-log-count').text()).toBe('68')
      expect(wrapper.find('.rail-log-time').text()).toBe('10-13 09:05')
      expect(wrapper.find('.rail-log-footnote').text()).toContain('仅展示前 3 条')
    })

    it('FlowLogPanel 移除重复原生 title，耗时内联显示，Tooltip 为 bottom-start + showAfter=350', async () => {
      vi.spyOn(flowInstApi, 'pageProcTaskLogApi').mockResolvedValue({
        list: SAMPLE_LOGS,
        total: 3,
        pageNo: 1,
        pageSize: 10,
        pages: 1
      })

      const wrapper = mount(FlowLogPanel, {
        props: { procInstId: 4001 },
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()

      const items = wrapper.findAll('.timeline-item')
      expect(items).toHaveLength(3)
      for (const item of items) {
        expect(item.find('.timeline-row-meta').attributes('title')).toBeUndefined()
      }

      // 第 1 条有耗时 5分钟、第 2 条有耗时 1小时15分钟、第 3 条无耗时不渲染 .deal-duration
      expect(items[0].find('.deal-duration').text()).toBe('耗时 5分钟')
      expect(items[1].find('.deal-duration').text()).toBe('耗时 1小时15分钟')
      expect(items[2].find('.deal-duration').exists()).toBe(false)

      const tooltips = wrapper.findAllComponents({ name: 'ElTooltip' })
      expect(tooltips).toHaveLength(3)
      for (const tip of tooltips) {
        expect(tip.props('placement')).toBe('bottom-start')
        expect(tip.props('showAfter')).toBe(350)
      }
      expect(tooltips[0].props('content')).toBe('接收时间：2026-10-13 09:00:00')
    })
  })

  describe('4. 模块 C 与样式契约：FlowPrintLogSection、速览样式与 FlowActionBar 玻璃令牌', () => {
    it('FlowPrintLogSection 输出紧凑四列公文审批记录表（空列表不渲染）', () => {
      const emptyWrapper = mount(FlowPrintLogSection, { props: { logs: [] } })
      expect(emptyWrapper.find('.flow-print-log-section').exists()).toBe(false)

      const wrapper = mount(FlowPrintLogSection, {
        props: { logs: SAMPLE_LOGS }
      })
      expect(wrapper.find('.flow-print-log-section').exists()).toBe(true)
      const headers = wrapper.findAll('thead th').map((el) => el.text())
      expect(headers).toEqual(['审批节点', '办理人 / 状态', '审批意见', '办理时间'])

      const rows = wrapper.findAll('tbody tr')
      expect(rows).toHaveLength(3)
      // 第 1 行（正序）：填写请假单，"无" 意见归一为 —
      expect(rows[0].findAll('td').map((td) => td.text())).toEqual([
        '填写请假单',
        '张三（提交）',
        '—',
        '2026-10-13 09:05:00'
      ])
      // 第 2 行：保留有效审批意见
      expect(rows[1].findAll('td').map((td) => td.text())).toEqual([
        '部门经理审批',
        '李经理（同意）',
        '情况属实，准假',
        '2026-10-13 10:20:00'
      ])
      // 第 3 行：待办理回退 createTime
      expect(rows[2].findAll('td').map((td) => td.text())).toEqual([
        '分管副总审批',
        '王总（待办理）',
        '—',
        '2026-10-13 10:20:00'
      ])
    })

    it('flow-shell-glance.scss 编译零错误、含宽屏 3 列与水平紧凑网格，且零硬编码色值/禁语法', () => {
      const tokensContent = fs.readFileSync(path.join(ROOT_DIR, 'src/styles/tokens.scss'), 'utf-8')
      const definedTokens = parseDefinedTokens(tokensContent)
      const glanceScssPath = path.join(ROOT_DIR, 'src/flow/components/flow-shell-glance.scss')
      const glanceContent = fs.readFileSync(glanceScssPath, 'utf-8')

      expect(scanContent(glanceContent, 'src/flow/components/flow-shell-glance.scss')).toEqual([])
      expect(
        scanUndefinedCssVars(
          glanceContent,
          'src/flow/components/flow-shell-glance.scss',
          definedTokens
        )
      ).toEqual([])
      const glanceNoComments = glanceContent.replace(/\/\*[\s\S]*?\*\//g, '')
      expect(glanceNoComments).not.toMatch(/:has\s*\(/)

      const compiled = compileStyle({
        source: fs.readFileSync(
          path.join(ROOT_DIR, 'src/flow/components/flow-shell.scss'),
          'utf-8'
        ),
        filename: path.join(ROOT_DIR, 'src/flow/components/flow-shell.scss'),
        id: 'data-v-glance-test',
        scoped: true,
        preprocessLang: 'scss'
      })
      expect(compiled.errors).toEqual([])
      expect(compiled.code).toContain('min-width: 1440px')
      expect(compiled.code).toContain('repeat(3, minmax(0, 1fr))')
      expect(compiled.code).toContain(
        'grid-template-columns: var(--glance-label-width, 112px) minmax(0, 1fr)'
      )
    })

    it('FlowActionBar 吸底栏对齐消费 T-0110 毛玻璃令牌并保留 @supports 实色回退', () => {
      const actionBarContent = fs.readFileSync(
        path.join(ROOT_DIR, 'src/flow/components/FlowActionBar.vue'),
        'utf-8'
      )
      expect(actionBarContent).toContain('background: var(--form-actionbar-bg-fallback);')
      expect(actionBarContent).toContain('@supports (backdrop-filter: blur(1px))')
      expect(actionBarContent).toContain('background: var(--glass-shell-bg);')
      expect(actionBarContent).toContain('border-top-color: var(--glass-shell-border);')
      expect(actionBarContent).toContain('backdrop-filter: var(--glass-blur-shell);')
      expect(actionBarContent).toContain('-webkit-backdrop-filter: var(--glass-blur-shell);')
    })
  })
})
