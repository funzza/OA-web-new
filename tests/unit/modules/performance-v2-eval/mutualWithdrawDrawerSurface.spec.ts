/**
 * T-0039 部门互评撤回 —— 组件表面层单测（真实 drawer/dialog 单独挂载）
 *
 * 覆盖真实 WithdrawDetailDrawer / WithdrawExecuteDialog 的表面行为：明细卡与
 * 预览面板渲染、原因输入 emits、footer 按钮 disabled 语义、弹窗文案切换与
 * 免勾选逻辑（旧 MutualWithdraw.vue :169-322 的 Element Plus 等价实现）。
 * 每用例独立挂载并卸载（避免 teleport 弹层活 app 跨用例污染）。
 * 视图编排联动（谁在何时置位/调用）见 mutualWithdrawView.spec.ts。
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import ElementPlus from 'element-plus'
import WithdrawDetailDrawer from '@/modules/performance-v2-eval/components/mutualWithdraw/WithdrawDetailDrawer.vue'
import WithdrawExecuteDialog from '@/modules/performance-v2-eval/components/mutualWithdraw/WithdrawExecuteDialog.vue'
import type {
  WithdrawalCandidateRow,
  WithdrawPreviewNormalized
} from '@/modules/performance-v2-eval/composables/mutualWithdrawModel'

const previewNormalized = {
  executable: true,
  reasonCode: null,
  scope: { evaluatingOrgId: 11, evaluatorId: 22 },
  sourceVersions: { deptPeriodVersion: 9, batchVersion: 7, currentItemVersions: [101] },
  affectedCount: 2,
  deptCompletionStateBefore: 'IN_PROGRESS',
  previewAuthority: { ref: 'pv-1', action: 'MUTUAL_WITHDRAW', expiresAt: '2026-11-30' },
  safePostStateSummary: {
    batchStateAfter: 'DRAFT',
    deptCompletionStateAfter: null,
    withdrawnItemCount: 3,
    obligationGenerationAction: 'NONE'
  }
} as WithdrawPreviewNormalized

const candidateItem = {
  evaluatingOrgId: 11,
  evaluatingOrgName: '技术一部',
  evaluatorId: 22,
  evaluatorName: '考评人甲',
  batchId: 33,
  batchState: 'SUBMITTED',
  batchVersion: 7,
  deptPeriod: { id: 5, version: 9 },
  stageState: 'MUTUAL_OPEN',
  memberCount: 6
} as WithdrawalCandidateRow

let wrapper: VueWrapper | null = null

/* ---------------------------------------------------------------- 弹层壳替身 */

/**
 * EP 弹层可见态渲染（overlay/focus-trap）在 jsdom 触发已知雷点；此处以透传
 * slot 的轻壳替身替换 ElDrawer/ElDialog 表面，使被测组件自身的默认/插槽
 * 内容（明细卡、预览面板、footer 按钮、摘要框）真实渲染可断言。
 */
const DrawerShellStub = defineComponent({
  name: 'ElDrawer',
  props: { modelValue: { type: Boolean, default: false }, title: { type: String, default: '' } },
  setup(props, { slots }) {
    return () =>
      h('div', { class: 'shell-drawer', 'data-visible': String(props.modelValue) }, [
        h('div', { class: 'shell-drawer-title' }, props.title),
        slots.default ? slots.default() : null,
        slots.footer ? h('div', { class: 'shell-drawer-footer' }, slots.footer()) : null
      ])
  }
})

const DialogShellStub = defineComponent({
  name: 'ElDialog',
  props: { modelValue: { type: Boolean, default: false }, title: { type: String, default: '' } },
  setup(props, { slots }) {
    return () =>
      props.modelValue
        ? h('div', { class: 'shell-dialog', 'data-title': props.title }, [
            slots.default ? slots.default() : null,
            slots.footer ? h('div', { class: 'shell-dialog-footer' }, slots.footer()) : null
          ])
        : null
  }
})

/** 挂载选项：EP 插件 + 弹层壳替身 */
function surfaceOptions() {
  return {
    global: {
      plugins: [ElementPlus],
      stubs: { ElDrawer: DrawerShellStub, ElDialog: DialogShellStub }
    }
  }
}

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  document.body.innerHTML = ''
})

beforeEach(() => {
  document.body.innerHTML = ''
})

function findButton(wrapperLocal: VueWrapper, text: string) {
  return wrapperLocal.findAll('button').find((el) => el.text().trim() === text)
}

describe('WithdrawDetailDrawer 组件表面（旧 :169-280 等价实现）', () => {
  function mountDrawer(propsOverride: Record<string, unknown> = {}) {
    wrapper = mount(WithdrawDetailDrawer, {
      ...surfaceOptions(),
      props: {
        visible: true,
        title: '互评撤回 - 技术一部',
        item: candidateItem,
        reason: '',
        reasonDisabled: false,
        preview: null,
        canPreviewButton: true,
        canExecuteButton: true,
        previewing: false,
        executing: false,
        unknownCommand: false,
        reviewRequired: false,
        ...propsOverride
      }
    })
    return wrapper
  }

  it('visible=false 时壳替身标记隐藏（可稳定挂载）', () => {
    const drawer = mountDrawer({
      visible: false,
      item: null,
      canPreviewButton: false,
      canExecuteButton: false
    })
    expect(drawer.find('.shell-drawer').exists()).toBe(true)
    expect(drawer.find('.shell-drawer').attributes('data-visible')).toBe('false')
  })

  it('明细卡与原因表单渲染；原因输入发出 update:reason 与 reason-input', async () => {
    const drawer = mountDrawer()
    expect(drawer.find('.detail-header-card').text()).toContain('技术一部')
    expect(drawer.find('.detail-header-card').text()).toContain('SUBMITTED')
    expect(drawer.find('.detail-header-card').text()).toContain('orgId：11')
    expect(drawer.find('.detail-header-card').text()).toContain('考评人：考评人甲 (22)')
    expect(drawer.find('.detail-header-card').text()).toContain('batchId：33')
    expect(drawer.find('.detail-header-card').text()).toContain('batchVersion：7')
    expect(drawer.find('.detail-header-card').text()).toContain('deptPeriod：5 / v9')
    expect(drawer.find('.detail-header-card').text()).toContain('stageState：MUTUAL_OPEN')
    expect(drawer.find('.shell-drawer-title').text()).toBe('互评撤回 - 技术一部')
    expect(drawer.find('.el-form-item').text()).toContain('撤回原因')
    const textarea = drawer.find('textarea')
    expect(textarea.attributes('placeholder')).toBe('请填写撤回原因（必填）')
    await textarea.setValue('复核有误')
    expect(drawer.emitted('update:reason')).toEqual([['复核有误']])
    expect(drawer.emitted('reason-input')).toHaveLength(1)
  })

  it('reasonDisabled 禁用原因输入（unknownCommand/reviewRequired 冻结，旧 :203）', () => {
    expect(
      (mountDrawer({ reasonDisabled: true }).find('textarea').element as HTMLTextAreaElement)
        .disabled
    ).toBe(true)
    expect((mountDrawer().find('textarea').element as HTMLTextAreaElement).disabled).toBe(false)
  })

  it('预览面板渲染投影字段与固定提示；preview 为 null 时不渲染', () => {
    const withPreview = mountDrawer({ preview: previewNormalized })
    const panel = withPreview.find('.preview-card').text()
    expect(panel).toContain('预览结果')
    expect(panel).toContain('可执行')
    expect(panel).toContain('受影响批次：')
    expect(panel).toContain('2')
    expect(panel).toContain('批次版本：')
    expect(panel).toContain('7')
    expect(panel).toContain('部门周期版本：')
    expect(panel).toContain('9')
    expect(panel).toContain('部门完成状态（前）：')
    expect(panel).toContain('IN_PROGRESS')
    expect(panel).toContain('撤回后状态：')
    expect(panel).toContain('DRAFT / 撤回条目 3 / 义务动作 NONE')
    // deptCompletionStateAfter=null → 「部门完成状态（后）」行不渲染
    expect(panel).not.toContain('部门完成状态（后）：')
    expect(panel).toContain('预览授权：')
    expect(panel).toContain('MUTUAL_WITHDRAW / ref pv-1')
    expect(panel).toContain('/ 过期于 2026-11-30')
    expect(panel).toContain('预览仅为安全校验投影，不展示评语、成绩、卡片正文或哈希')
    expect(mountDrawer().find('.preview-card').exists()).toBe(false)
  })

  it('预览不可执行标签与 deptCompletionStateAfter 展示（旧 :211-242,430-436）', () => {
    const notExecutable = mountDrawer({
      preview: {
        ...previewNormalized,
        executable: false,
        reasonCode: 'PERF_STAGE_CLOSED',
        safePostStateSummary: {
          batchStateAfter: 'DRAFT',
          deptCompletionStateAfter: 'DONE',
          withdrawnItemCount: 3,
          obligationGenerationAction: 'NONE'
        }
      }
    })
    const panel = notExecutable.find('.preview-card').text()
    expect(panel).toContain('不可执行')
    expect(panel).toContain('PERF_STAGE_CLOSED')
    expect(panel).toContain('部门完成状态（后）：')
    expect(panel).toContain('DONE')
  })

  it('footer 按钮 disabled 语义：冻结面与在途操作（旧 :261-278）', () => {
    const base = mountDrawer()
    expect(findButton(base, '关闭')!.attributes('disabled')).toBeUndefined()
    expect(findButton(base, '预览撤回')!.attributes('disabled')).toBeUndefined()
    expect(findButton(base, '确认执行')!.attributes('disabled')).toBeUndefined()

    // unknownCommand：预览/执行禁用
    const frozenUnknown = mountDrawer({ unknownCommand: true })
    expect(findButton(frozenUnknown, '预览撤回')!.attributes('disabled')).toBeDefined()
    expect(findButton(frozenUnknown, '确认执行')!.attributes('disabled')).toBeDefined()

    // reviewRequired：预览/执行禁用
    const frozenReview = mountDrawer({ reviewRequired: true })
    expect(findButton(frozenReview, '预览撤回')!.attributes('disabled')).toBeDefined()
    expect(findButton(frozenReview, '确认执行')!.attributes('disabled')).toBeDefined()

    // 在途：关闭禁用；previewing 禁执行；executing 禁预览
    const previewing = mountDrawer({ previewing: true })
    expect(findButton(previewing, '关闭')!.attributes('disabled')).toBeDefined()
    expect(findButton(previewing, '确认执行')!.attributes('disabled')).toBeDefined()
    const executing = mountDrawer({ executing: true })
    expect(findButton(executing, '关闭')!.attributes('disabled')).toBeDefined()
    expect(findButton(executing, '预览撤回')!.attributes('disabled')).toBeDefined()
  })

  it('footer 按钮显隐与 emits 契约（旧 :262-278）', async () => {
    const drawer = mountDrawer({ canPreviewButton: false, canExecuteButton: false })
    // canPreview/canExecute 均为 false 时两按钮不渲染
    expect(findButton(drawer, '预览撤回')).toBeUndefined()
    expect(findButton(drawer, '确认执行')).toBeUndefined()
    await findButton(drawer, '关闭')!.trigger('click')
    expect(drawer.emitted('close')).toHaveLength(1)
    await drawer.setProps({ canPreviewButton: true, canExecuteButton: true })
    await findButton(drawer, '预览撤回')!.trigger('click')
    expect(drawer.emitted('preview')).toHaveLength(1)
    await findButton(drawer, '确认执行')!.trigger('click')
    expect(drawer.emitted('open-execute-modal')).toHaveLength(1)
  })
})

describe('WithdrawExecuteDialog 组件表面（旧 :282-322 等价实现）', () => {
  function mountDialog(propsOverride: Record<string, unknown> = {}) {
    wrapper = mount(WithdrawExecuteDialog, {
      ...surfaceOptions(),
      props: {
        visible: true,
        confirmed: false,
        item: candidateItem,
        periodLabel: '2026年9月考核',
        reason: '复核有误',
        preview: previewNormalized,
        executing: false,
        unknownCommandAction: null,
        ...propsOverride
      }
    })
    return wrapper
  }

  it('visible=false 时壳替身标记隐藏；visible=true 展示警告/摘要/expectedVersion=批次版本', () => {
    expect(mountDialog({ visible: false }).find('.shell-dialog').exists()).toBe(false)
    const dialog = mountDialog()
    const text = dialog.text()
    // 弹窗标题经壳替身 data-title 承载
    expect(dialog.find('.shell-dialog').attributes('data-title')).toBe('确认执行互评撤回')
    expect(text).toContain('撤回将把该批次退回草稿，考评人可在阶段结束前重新编辑并报送，请仔细核对')
    expect(text).toContain('技术一部')
    expect(text).toContain('考评人甲')
    expect(text).toContain('2026年9月考核')
    expect(text).toContain('复核有误')
    // expectedVersion 唯一来源：preview.sourceVersions.batchVersion（旧 :302）
    expect(text).toContain('expectedVersion：')
    expect(text).toContain('7')
    expect(text).toContain('我已核对预览影响范围，确认执行本次撤回')
  })

  it('确认按钮初始禁用（disabled=!confirmed）与勾选 emits（旧 :304-316）', async () => {
    const dialog = mountDialog()
    // mount 静态 props 无 v-model 回写闭环：按钮保持禁用态（disabled=""）
    expect(findButton(dialog, '确认执行')!.attributes('disabled')).toBeDefined()
    const checkbox = dialog.find('.el-checkbox__original')
    await checkbox.setValue(true)
    // 勾选经 update:confirmed 上抛；「勾选后可点」的闭环在视图编排层覆盖
    expect(dialog.emitted('update:confirmed')).toEqual([[true]])
    expect(findButton(dialog, '确认执行')!.attributes('disabled')).toBeDefined()
  })

  it('unknown execute：免勾选即可点、复选框禁用、文案切「重试执行」（旧 :313-319）', () => {
    const dialog = mountDialog({ unknownCommandAction: 'execute' })
    const retryButton = findButton(dialog, '重试执行')!
    expect(retryButton).toBeTruthy()
    // unknown execute 免勾选即可点（无 disabled 属性）
    expect(retryButton.attributes('disabled')).toBeUndefined()
    expect((dialog.find('.el-checkbox__original').element as HTMLInputElement).disabled).toBe(true)
    expect(findButton(dialog, '确认执行')).toBeUndefined()
  })

  it('取消/确认 emits；executing 禁取消（旧 :311-321）', async () => {
    const dialog = mountDialog()
    await findButton(dialog, '取消')!.trigger('click')
    expect(dialog.emitted('cancel')).toHaveLength(1)
    // confirmed 置位后确认按钮可点（勾选闭环在视图编排层覆盖）
    await dialog.setProps({ confirmed: true })
    await findButton(dialog, '确认执行')!.trigger('click')
    expect(dialog.emitted('confirm')).toHaveLength(1)
    const executing = mountDialog({ executing: true })
    expect(findButton(executing, '取消')!.attributes('disabled')).toBeDefined()
  })
})
