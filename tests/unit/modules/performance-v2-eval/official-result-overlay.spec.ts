/**
 * T-0039 部门正式结果 —— 弹层组件表面单测
 * 以手工构造的页面对象（满足 OfficialResultPage 形状，不经
 * useOfficialResultPage 装配）真实挂载抽屉与确认框：
 * - 动作行（关闭/预览更正/确认执行）必须留在默认 body 插槽内照常渲染
 *   （旧 Element UI Drawer 2.15.10 仅消费 title + 默认插槽，源码注释
 *   OR.vue:331-334，迁移保持同一结构）；
 * - 显隐/禁用全部由 canPreviewButton/canExecuteButton 与状态量派生；
 * - 确认框摘要字段与确认 checkbox 渲染。
 *
 * jsdom 环境注记（归因经复核更正）：jsdom 无 matchMedia，而 @wangeditor
 * （经 performance-shared → flow/dynamic-form 引入）内置的 ssr-window
 * extend 会把缺失的 window.matchMedia 补成返回空对象的替身；EP el-drawer
 * 经 useResizable → useWindowSize → useMediaQuery 消费该替身时
 * useEventListener(mediaQuery) 即抛「el.addEventListener is not a
 * function」。该替身仅在键缺失时才安装，真实浏览器不受影响（代码阅读
 * 结论，未在真实浏览器运行验证）。本文件场景仍可独立于该环境差异完成
 * 组件表面断言；视图与真实弹层的完整集成（含 matchMedia stub）见
 * official-result-view.spec.ts。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import { reactive } from 'vue'
import type { OfficialResultPage } from '@/modules/performance-v2-eval/composables/useOfficialResultPage'
import OfficialResultDrawer from '@/modules/performance-v2-eval/components/officialResult/OfficialResultDrawer.vue'
import OfficialDrawerContent from '@/modules/performance-v2-eval/components/officialResult/OfficialDrawerContent.vue'
import OfficialCorrectionPanel from '@/modules/performance-v2-eval/components/officialResult/OfficialCorrectionPanel.vue'
import ExecuteConfirmDialog from '@/modules/performance-v2-eval/components/officialResult/ExecuteConfirmDialog.vue'
import { parsePreviewEnvelope } from '@/modules/performance-v2-eval/composables/officialResultModel'

const ROW = {
  orgId: 101,
  orgName: '工程一部',
  levelCode: 'B',
  levelName: '良好',
  rawCoefficient: '1.0',
  category: '施工',
  streakCount: 3,
  comment: '稳健',
  status: 'EFFECTIVE',
  deptResultVersion: 7,
  versionNo: 2,
  mutualEvidence: {
    submittedCards: [
      {
        evaluatingOrgId: 202,
        evaluatingOrgName: '工程二部',
        evaluatorStaffId: 2,
        evaluatorName: '李四',
        batchState: 'SUBMITTED',
        levelCode: 'A',
        comment: '同意优秀',
        submittedAt: '2026-09-30',
        reason: ''
      }
    ],
    missingSources: [{ evaluatingOrgId: 303, evaluatingOrgName: '', evaluatorName: '', reason: '' }]
  }
}

const PREVIEW = parsePreviewEnvelope({
  executable: true,
  sourceVersions: { deptPeriodVersion: 42, sourceResultVersion: 7 },
  previewAuthority: { ref: 'auth-ref-1' }
})

/** 手工装配的页面形状对象（子组件仅消费其中的字段与方法） */
function makeFakePage(overrides: Record<string, unknown> = {}): OfficialResultPage {
  return reactive({
    drawerVisible: true,
    drawerLoading: false,
    drawerError: null,
    drawerTitle: '部门正式结果 - 工程一部',
    openItem: ROW,
    canCorrect: true,
    canPreviewButton: false,
    canExecuteButton: false,
    previewing: false,
    executing: false,
    unknownCommand: null,
    reviewRequired: false,
    gradeOptions: [
      { code: 'A', name: '优秀', category: '', coefficient: '1.2', description: '' },
      { code: 'B', name: '良好', category: '', coefficient: '1.0', description: '' }
    ],
    gradeOptionsError: null,
    formLevelCode: '',
    formComment: '',
    formReason: '',
    preview: null,
    officialsError: null,
    officialsLoading: false,
    selectedPeriod: { periodType: 'MONTHLY', periodKey: '2026-09' },
    executeModal: { visible: false, confirmed: false },
    formatGradeOptionLabel: (opt: { name?: string; code: string }) =>
      (opt && (opt.name || opt.code)) || '',
    formatPeriodLabel: () => '2026-09 (月度)',
    reloadOpenItem: () => Promise.resolve(null),
    setDrawerVisible: () => {},
    setExecuteModalVisible: () => {},
    setExecuteConfirmed: () => {},
    setFormLevelCode: () => {},
    setFormComment: () => {},
    setFormReason: () => {},
    previewAction: () => undefined,
    openExecuteModalAction: () => {},
    confirmExecuteAction: () => undefined,
    ...overrides
  }) as unknown as OfficialResultPage
}

let wrapper: VueWrapper | null = null

function mountComponent(component: Parameters<typeof mount>[0], page: OfficialResultPage) {
  wrapper = mount(component, {
    props: { page },
    global: { plugins: [ElementPlus, createPinia()] },
    attachTo: document.body
  })
  return wrapper
}

function buttonLabelsIn(root: Element): string[] {
  return Array.from(root.querySelectorAll('button')).map((b) => (b.textContent || '').trim())
}

beforeEach(() => {
  vi.clearAllMocks()
  document.body.innerHTML = ''
  vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'info').mockImplementation(() => ({}) as never)
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

describe('抽屉动作行（默认 body 插槽，OR.vue:331-353 保真）', () => {
  it('打开后「关闭」渲染；未达预览/执行条件时不出现预览/执行按钮', async () => {
    mountComponent(OfficialResultDrawer, makeFakePage())
    await flushPromises()
    const footer = document.querySelector('.drawer-footer')
    expect(footer).not.toBeNull()
    const texts = buttonLabelsIn(footer as Element)
    expect(texts).toContain('关闭')
    expect(texts).not.toContain('预览更正')
    expect(texts).not.toContain('确认执行')
    // 抽屉标题 = 部门正式结果 - {orgName}
    expect((document.querySelector('.el-drawer__title')?.textContent || '').trim()).toBe(
      '部门正式结果 - 工程一部'
    )
  })

  it('三输入齐备且预览落地后：预览更正/确认执行按钮照常渲染', async () => {
    mountComponent(
      OfficialResultDrawer,
      makeFakePage({
        formLevelCode: 'A',
        formComment: '新评语',
        formReason: '更正原因',
        canPreviewButton: true,
        canExecuteButton: true,
        preview: PREVIEW
      })
    )
    await flushPromises()
    const footer = document.querySelector('.drawer-footer')
    expect(footer).not.toBeNull()
    const texts = buttonLabelsIn(footer as Element)
    expect(texts).toContain('关闭')
    expect(texts).toContain('预览更正')
    expect(texts).toContain('确认执行')
  })

  it('未知命令冻结/reviewRequired 时预览与执行按钮禁用', async () => {
    mountComponent(
      OfficialResultDrawer,
      makeFakePage({
        formLevelCode: 'A',
        formComment: '新评语',
        formReason: '更正原因',
        canPreviewButton: false,
        canExecuteButton: false,
        reviewRequired: true,
        preview: PREVIEW
      })
    )
    await flushPromises()
    const footer = document.querySelector('.drawer-footer')
    expect(footer).not.toBeNull()
    // canPreviewButton/canExecuteButton 由编排层派生为 false 时按钮隐藏（v-if）
    const texts = buttonLabelsIn(footer as Element)
    expect(texts).not.toContain('预览更正')
    expect(texts).not.toContain('确认执行')
  })
})

describe('抽屉内容（详情卡/当前结果/互评依据参考）', () => {
  it('详情头卡、五行摘要与互评依据参考卡渲染；状态回退 EFFECTIVE', async () => {
    mountComponent(OfficialDrawerContent, makeFakePage())
    await flushPromises()
    const body = document.body
    expect(body.textContent || '').toContain('deptResultVersion: 7')
    expect(body.textContent || '').toContain('versionNo: 2')
    expect(body.textContent || '').toContain('当前正式结果')
    expect(body.textContent || '').toContain('互评依据参考')
    expect(body.textContent || '').toContain(
      '（具名互评卡片仅作为更正参考，系统不计算平均分或推荐等级）'
    )
    expect(body.textContent || '').toContain('存在未提交互评的部门来源')
    expect(body.textContent || '').toContain('部门 303')
    expect(body.textContent || '').toContain('未报送')
    // submittedCards 表格列：评价部门/评价人/等级/意见
    expect(body.textContent || '').toContain('工程二部')
    expect(body.textContent || '').toContain('李四')
    expect(body.textContent || '').toContain('同意优秀')
  })

  it('互评依据为空时显示「暂无互评依据记录」', async () => {
    const emptyRow = {
      ...ROW,
      mutualEvidence: { submittedCards: [], missingSources: [] }
    }
    mountComponent(OfficialDrawerContent, makeFakePage({ openItem: emptyRow }))
    await flushPromises()
    expect(document.body.textContent || '').toContain('暂无互评依据记录')
  })
})

describe('版本化更正面板（OR.vue:238-328 保真）', () => {
  it('无 canCorrect 时 info 提示；等级选项渲染 name+系数', async () => {
    mountComponent(
      OfficialCorrectionPanel,
      makeFakePage({ canCorrect: false, gradeOptionsError: null })
    )
    await flushPromises()
    const body = document.body
    expect(body.textContent || '').toContain('当前账号没有 perf:final:correct，只能查看正式结果')
    expect(body.textContent || '').toContain('新评定等级')
    expect(body.textContent || '').toContain('新评语')
    expect(body.textContent || '').toContain('更正原因')
    // el-select 未展开时 options 不渲染，改验证 select 输入框存在
    expect(document.querySelector('.el-select')).not.toBeNull()
  })

  it('等级选项错误时 warning alert 显示 gradeOptionsError 文案', async () => {
    mountComponent(
      OfficialCorrectionPanel,
      makeFakePage({ gradeOptionsError: '无权限读取该部门等级选项' })
    )
    await flushPromises()
    expect(document.body.textContent || '').toContain('无权限读取该部门等级选项')
  })

  it('预览落地时渲染预览结果卡（可执行 tag + 摘要行）', async () => {
    mountComponent(
      OfficialCorrectionPanel,
      makeFakePage({ preview: PREVIEW, canPreviewButton: true })
    )
    await flushPromises()
    const body = document.body
    expect(body.textContent || '').toContain('预览结果')
    expect(body.textContent || '').toContain('可执行')
    expect(body.textContent || '').toContain('42')
    expect(body.textContent || '').toContain('受影响员工')
  })
})

describe('确认执行对话框（OR.vue:356-398 保真）', () => {
  it('摘要含目标部门/周期/expectedVersion/resultVersionId 与确认 checkbox', async () => {
    mountComponent(
      ExecuteConfirmDialog,
      makeFakePage({
        executeModal: { visible: true, confirmed: false },
        preview: PREVIEW
      })
    )
    await flushPromises()
    const dialog = document.querySelector('.el-dialog')
    expect(dialog).not.toBeNull()
    const text = dialog?.textContent || ''
    expect(text).toContain('确认执行部门正式结果更正')
    expect(text).toContain('工程一部')
    expect(text).toContain('2026-09 (月度)')
    expect(text).toContain('expectedVersion')
    expect(text).toContain('42')
    expect(text).toContain('resultVersionId')
    expect(text).toContain('我已核对预览影响范围，确认执行本次更正')
    expect(buttonLabelsIn(dialog as Element)).toContain('取消')
    expect(buttonLabelsIn(dialog as Element)).toContain('确认执行')
  })

  it('未知命令重试态下确认按钮文案切换为「重试执行」且无需勾选即可点', async () => {
    mountComponent(
      ExecuteConfirmDialog,
      makeFakePage({
        executeModal: { visible: true, confirmed: false },
        preview: PREVIEW,
        unknownCommand: {
          action: 'execute',
          method: 'POST',
          path: '/departments/101/final-results/7/correction',
          orgId: 101,
          resultVersionId: 7,
          body: {},
          key: 'key-0001'
        }
      })
    )
    await flushPromises()
    const dialog = document.querySelector('.el-dialog')
    expect(dialog).not.toBeNull()
    expect(buttonLabelsIn(dialog as Element)).toContain('重试执行')
    // 确认按钮在重试态不因未勾选而禁用
    const confirmButton = Array.from(dialog!.querySelectorAll('button')).find(
      (b) => (b.textContent || '').trim() === '重试执行'
    )
    expect(confirmButton?.hasAttribute('disabled')).toBe(false)
  })
})
