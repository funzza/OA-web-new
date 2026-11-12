/**
 * T-0039 部门互评撤回 —— 视图编排层单测
 *
 * 用「测试替身组件」替换 WithdrawDetailDrawer / WithdrawExecuteDialog（组件
 * 名与真实组件一致、emit 契约同名、渲染等价交互面），完整驱动 权限门 →
 * 状态链 → 候选三态 → 预览 → 执行 → 冻结/恢复 全链（vi.spyOn
 * @/api/performance-v2-eval + memory router + ElementPlus + Pinia，参照
 * projectContractViews.spec.ts 模式）。真实 drawer/dialog 的表面行为与
 * disabled 语义在 mutualWithdrawDrawerSurface.spec.ts 单独挂载覆盖
 * （el-drawer/el-dialog 在视图内挂载是 jsdom+VTU 组合的已知雷点，与同卡
 * 其他页实现者的收窄口径一致）。不依赖真实后端（D19）。
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { createPinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import * as perfApi from '@/api/performance-v2-eval'
import { configurePermissionAccessor } from '@/core/permission'
import MutualWithdrawView from '@/modules/performance-v2-eval/views/MutualWithdrawView.vue'
import type { WithdrawPreviewNormalized } from '@/modules/performance-v2-eval/composables/mutualWithdrawModel'

const PAGE_PATH = '/performance/department/mutual-withdraw'

/* ---------------------------------------------------------------- fixtures */

/** 权限注入（替代旧 checkCurrActionAuthed 读 authMenus.permissions） */
function grantPermissions(perms: string[]): void {
  configurePermissionAccessor({ getPermissions: () => perms, getMenuList: () => [] })
}

/** 新 core 业务失败形态：BusinessError{code,message,raw=保留失败 Result} */
function resultError(reasonCode: string, message: string): Error {
  const error = new Error(message) as Error & { code: number; name: string; raw: unknown }
  error.name = 'BusinessError'
  error.code = -1
  error.raw = { code: -1, message, data: { reasonCode, details: [] } }
  return error
}

/**
 * 传输层失败（业务结果未知）：复现真实 core 形态
 * BusinessError{code:status??-1（恒数值）, raw=response.data??axios错误}
 * （src/core/http/instance.ts:205-212）——raw 为 axios 形错误（无数值 code），
 * 解 raw 后被 isUnknownWithdrawResult 判未知并冻结 {body,key}。
 */
function transportError(message: string): Error {
  const axiosError = new Error('timeout of 30000ms exceeded') as Error & { code: string }
  axiosError.code = 'ECONNABORTED'
  const error = new Error(message) as Error & { code: number; name: string; raw: unknown }
  error.name = 'BusinessError'
  error.code = 504
  error.raw = axiosError
  return error
}

/** 合法候选行 fixture */
function targetRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    evaluatingOrgId: 11,
    evaluatingOrgName: '技术一部',
    evaluatorId: 22,
    evaluatorName: '考评人甲',
    batchId: 33,
    batchState: 'SUBMITTED',
    batchVersion: 7,
    deptPeriod: { id: 5, version: 9 },
    stageState: 'MUTUAL_OPEN',
    memberCount: 6,
    ...overrides
  }
}

/** GET /mutual/withdrawal-targets 聚合 data 负载（api 层已解包 Result.data） */
function targetsData(items: Record<string, unknown>[]): Record<string, unknown> {
  return { items, total: items.length, page: 1, pageSize: items.length, hasNext: false }
}

/** 预览 data 负载（deptPeriodVersion=9 ≠ batchVersion=7，专验版本来源红线） */
const previewData: Record<string, unknown> = {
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
}

const discoverData = {
  code: 0,
  data: {
    items: [
      { periodType: 'MONTHLY', periodKey: '2026-09' },
      { periodType: 'MONTHLY', periodKey: '2026-10' }
    ],
    serverDefault: { periodType: 'MONTHLY', periodKey: '2026-09' }
  }
}

/* -------------------------------------------------------- 测试替身（同 emit 面） */

/** 抽屉替身：等价交互面（原因输入/预览摘要/三个按钮），emit 契约与真实组件一致 */
const DrawerStub = defineComponent({
  name: 'WithdrawDetailDrawer',
  props: {
    visible: { type: Boolean, default: false },
    title: { type: String, default: '' },
    item: { type: Object, default: null },
    reason: { type: String, default: '' },
    reasonDisabled: { type: Boolean, default: false },
    preview: { type: Object, default: null },
    canPreviewButton: { type: Boolean, default: false },
    canExecuteButton: { type: Boolean, default: false },
    previewing: { type: Boolean, default: false },
    executing: { type: Boolean, default: false },
    unknownCommand: { type: Boolean, default: false },
    reviewRequired: { type: Boolean, default: false }
  },
  emits: [
    'update:visible',
    'update:reason',
    'reason-input',
    'close',
    'preview',
    'open-execute-modal'
  ],
  setup(props, { emit }) {
    const preview = () => props.preview as WithdrawPreviewNormalized | null
    return () =>
      props.visible
        ? h('div', { class: 'test-drawer' }, [
            h('h5', { class: 'test-title' }, props.title),
            props.item
              ? h('div', { class: 'test-detail' }, [
                  'orgId：' + String((props.item as Record<string, unknown>).evaluatingOrgId),
                  'batchVersion：' + String((props.item as Record<string, unknown>).batchVersion)
                ])
              : null,
            h('textarea', {
              class: 'test-reason',
              value: props.reason,
              disabled: props.reasonDisabled,
              onInput: (e: Event) => {
                emit('update:reason', (e.target as HTMLTextAreaElement).value)
                emit('reason-input')
              }
            }),
            preview()
              ? h('div', { class: 'test-preview-panel' }, [
                  preview()!.executable ? '可执行' : '不可执行',
                  '批次版本 ' + String(preview()!.sourceVersions.batchVersion),
                  '部门周期版本 ' + String(preview()!.sourceVersions.deptPeriodVersion),
                  'ref ' + String(preview()!.previewAuthority && preview()!.previewAuthority.ref)
                ])
              : null,
            props.canPreviewButton
              ? h(
                  'button',
                  {
                    class: 'test-preview-btn',
                    disabled: props.executing || props.unknownCommand || props.reviewRequired,
                    onClick: () => emit('preview')
                  },
                  '预览撤回'
                )
              : null,
            props.canExecuteButton
              ? h(
                  'button',
                  {
                    class: 'test-execute-btn',
                    disabled: props.previewing || props.unknownCommand || props.reviewRequired,
                    onClick: () => emit('open-execute-modal')
                  },
                  '确认执行'
                )
              : null,
            h(
              'button',
              {
                class: 'test-close-btn',
                disabled: props.previewing || props.executing,
                onClick: () => emit('close')
              },
              '关闭'
            )
          ])
        : null
  }
})

/** 执行弹窗替身：勾选/取消/确认（含未知命令免勾选与文案切换） */
const DialogStub = defineComponent({
  name: 'WithdrawExecuteDialog',
  props: {
    visible: { type: Boolean, default: false },
    confirmed: { type: Boolean, default: false },
    item: { type: Object, default: null },
    periodLabel: { type: String, default: '' },
    reason: { type: String, default: '' },
    preview: { type: Object, default: null },
    executing: { type: Boolean, default: false },
    unknownCommandAction: { type: String, default: null }
  },
  emits: ['update:visible', 'update:confirmed', 'cancel', 'confirm'],
  setup(props, { emit }) {
    return () =>
      props.visible
        ? h('div', { class: 'test-dialog' }, [
            props.item && props.preview
              ? h('div', { class: 'test-dialog-body' }, [
                  'expectedVersion ' +
                    String(
                      (props.preview as WithdrawPreviewNormalized).sourceVersions.batchVersion
                    ),
                  String((props.item as Record<string, unknown>).evaluatingOrgName),
                  props.periodLabel
                ])
              : null,
            h('input', {
              type: 'checkbox',
              class: 'test-confirm-checkbox',
              checked: props.confirmed,
              disabled: props.unknownCommandAction !== null,
              onChange: (e: Event) =>
                emit('update:confirmed', (e.target as HTMLInputElement).checked)
            }),
            h(
              'button',
              {
                class: 'test-cancel-btn',
                disabled: props.executing,
                onClick: () => emit('cancel')
              },
              '取消'
            ),
            h(
              'button',
              {
                class: 'test-confirm-btn',
                disabled: !props.confirmed && props.unknownCommandAction !== 'execute',
                onClick: () => emit('confirm')
              },
              props.unknownCommandAction === 'execute' ? '重试执行' : '确认执行'
            )
          ])
        : null
  }
})

/* ---------------------------------------------------------------- 挂载辅助 */

let wrapper: VueWrapper | null = null
let router: Router

async function mountPage(): Promise<VueWrapper> {
  router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: PAGE_PATH, name: 'PerfV2MutualWithdraw', component: MutualWithdrawView }]
  })
  await router.push(PAGE_PATH)
  await router.isReady()
  const instance = mount(MutualWithdrawView, {
    global: {
      plugins: [ElementPlus, createPinia(), router],
      stubs: { WithdrawDetailDrawer: DrawerStub, WithdrawExecuteDialog: DialogStub }
    }
  })
  wrapper = instance
  await flushAll()
  return instance
}

async function flushAll(): Promise<void> {
  await flushPromises()
  await nextTick()
  await flushPromises()
}

/** 按可见文本找页面内元素/按钮 */
function findButton(root: VueWrapper | null, text: string, scope?: string) {
  const container = scope ? root!.find(scope) : root!
  if (!container.exists()) return undefined
  return container.findAll('button').find((el) => el.text().trim() === text)
}

async function clickButton(text: string, scope?: string): Promise<void> {
  const button = findButton(wrapper, text, scope)
  expect(button, `按钮「${text}」应存在`).toBeTruthy()
  await button!.trigger('click')
  await flushAll()
}

async function typeReason(text: string): Promise<void> {
  const textarea = wrapper!.find('.test-reason')
  expect(textarea.exists(), '替身原因输入框应存在').toBe(true)
  await textarea.setValue(text)
  await flushAll()
}

/** 准备到「执行弹窗已开」状态 */
async function prepareReadyToExecute(): Promise<void> {
  await mountPage()
  await clickButton('撤回')
  await typeReason('复核有误')
  await clickButton('预览撤回', '.test-drawer')
  await clickButton('确认执行', '.test-drawer')
}

/** 勾选执行确认并点击「确认执行」 */
async function checkAndConfirm(): Promise<void> {
  const checkbox = wrapper!.find('.test-confirm-checkbox')
  expect(checkbox.exists(), '执行确认复选框应存在').toBe(true)
  await checkbox.setValue(true)
  await flushAll()
  await clickButton('确认执行', '.test-dialog')
}

/** 每用例后卸载挂载实例：teleport 弹层的活 app 不清理会污染后续挂载 */
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  document.body.innerHTML = ''
})

beforeEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
  grantPermissions(['perf:mutual:withdraw'])
  vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'info').mockImplementation(() => ({}) as never)
  vi.spyOn(perfApi, 'discoverPeriods').mockResolvedValue(discoverData as never)
  vi.spyOn(perfApi, 'getAllWithdrawalTargets').mockResolvedValue(
    targetsData([targetRow()]) as never
  )
  vi.spyOn(perfApi, 'previewMutualWithdraw').mockResolvedValue(previewData as never)
  vi.spyOn(perfApi, 'executeMutualWithdraw').mockResolvedValue({} as never)
  vi.spyOn(perfApi, 'generateIdempotencyKey').mockReturnValue('key-fixed')
})

/* ------------------------------------------------------------ 视图编排层 */

describe('路由与权限门（旧 MutualWithdraw.vue:24-30,419-428）', () => {
  it('无权限：整页只渲染「无访问权限」el-result，且不发起周期发现与候选读取', async () => {
    grantPermissions([])
    await mountPage()
    expect(wrapper!.text()).toContain('无访问权限')
    expect(wrapper!.text()).toContain('您没有部门互评撤回的权限')
    expect(findButton(wrapper, '返回')).toBeTruthy()
    expect(perfApi.discoverPeriods).not.toHaveBeenCalled()
    expect(perfApi.getAllWithdrawalTargets).not.toHaveBeenCalled()
  })

  it('有权限：discover 以 HANDLING entryClass 调用，serverDefault 成为选中周期', async () => {
    await mountPage()
    expect(perfApi.discoverPeriods).toHaveBeenCalledWith({ entryClass: 'HANDLING' })
    expect(wrapper!.text()).toContain('2026年9月考核')
    expect(perfApi.getAllWithdrawalTargets).toHaveBeenCalledWith(
      expect.objectContaining({ periodType: 'MONTHLY', periodKey: '2026-09' })
    )
  })

  it('发现失败：error alert + 重试按钮；重试后恢复', async () => {
    vi.mocked(perfApi.discoverPeriods).mockRejectedValueOnce(new Error('周期发现超时'))
    await mountPage()
    expect(wrapper!.text()).toContain('周期发现超时')
    expect(findButton(wrapper, '重试')).toBeTruthy()
    vi.mocked(perfApi.discoverPeriods).mockResolvedValueOnce(discoverData as never)
    await clickButton('重试')
    expect(wrapper!.text()).toContain('当期可撤回批次')
  })

  it('无任何可办理周期：显式空态文案且不发候选读取', async () => {
    vi.mocked(perfApi.discoverPeriods).mockResolvedValue({
      code: 0,
      data: { items: [], serverDefault: null }
    } as never)
    await mountPage()
    expect(wrapper!.text()).toContain('当前没有可撤回互评的考核周期')
    expect(wrapper!.text()).toContain('请使用系统给出的考核周期，页面不会按今天自动选期。')
    expect(perfApi.getAllWithdrawalTargets).not.toHaveBeenCalled()
  })
})

describe('候选列表三态（旧 :88-166）', () => {
  it('列表渲染服务端投影与工具栏计数', async () => {
    await mountPage()
    expect(wrapper!.text()).toContain('当期可撤回批次 (共 1 个)')
    expect(wrapper!.text()).toContain('技术一部')
    expect(wrapper!.text()).toContain('orgId: 11')
    expect(wrapper!.text()).toContain('考评人甲')
    expect(wrapper!.text()).toContain('v7')
    expect(wrapper!.text()).toContain('SUBMITTED')
    expect(wrapper!.text()).toContain('MUTUAL_OPEN')
  })

  it('候选加载权限失败：文案覆盖为无权限口径 + 重试按钮', async () => {
    vi.mocked(perfApi.getAllWithdrawalTargets).mockRejectedValue(
      resultError('PERF_FORBIDDEN', '禁止访问') as never
    )
    await mountPage()
    expect(wrapper!.text()).toContain('无权限访问当前周期互评撤回候选')
    expect(wrapper!.text()).not.toContain('禁止访问')
    expect(findButton(wrapper, '重试')).toBeTruthy()
  })

  it('候选为空：诚实空态文案', async () => {
    vi.mocked(perfApi.getAllWithdrawalTargets).mockResolvedValue(targetsData([]) as never)
    await mountPage()
    expect(wrapper!.text()).toContain('当前周期没有可撤回的已报送互评批次')
    expect(wrapper!.text()).toContain('本页只列出当期已报送且互评阶段仍开启的批次')
  })

  it('候选装配畸形行 fail-closed：列表错误文案可重试', async () => {
    vi.mocked(perfApi.getAllWithdrawalTargets).mockResolvedValue(
      targetsData([{ evaluatingOrgId: 0 }]) as never
    )
    await mountPage()
    expect(wrapper!.text()).toContain('互评撤回候选缺少有效的评价部门标识')
  })
})

describe('抽屉打开与预览绑定（旧 :169-280,538-637）', () => {
  it('行内撤回打开抽屉：明细与标题投影；原因空时无预览/执行按钮', async () => {
    await mountPage()
    await clickButton('撤回')
    expect(wrapper!.find('.test-drawer').exists()).toBe(true)
    expect(wrapper!.find('.test-title').text()).toBe('互评撤回 - 技术一部')
    expect(wrapper!.find('.test-detail').text()).toContain('orgId：11')
    expect(wrapper!.find('.test-detail').text()).toContain('batchVersion：7')
    expect(wrapper!.find('.test-preview-btn').exists()).toBe(false)
    expect(wrapper!.find('.test-execute-btn').exists()).toBe(false)
  })

  it('填写原因后「预览撤回」出现；点击以 {commandDraft} 发预览且渲染预览摘要', async () => {
    await mountPage()
    await clickButton('撤回')
    await typeReason('复核有误，需要退回修改')
    const previewButton = wrapper!.find('.test-preview-btn')
    expect(previewButton.exists()).toBe(true)
    expect(previewButton.attributes('disabled')).toBeUndefined()
    await previewButton.trigger('click')
    await flushAll()
    expect(perfApi.previewMutualWithdraw).toHaveBeenCalledTimes(1)
    expect(vi.mocked(perfApi.previewMutualWithdraw).mock.calls[0][0]).toEqual({
      commandDraft: {
        period: { periodType: 'MONTHLY', periodKey: '2026-09' },
        evaluatingOrgId: 11,
        evaluatorId: 22,
        reason: '复核有误，需要退回修改'
      }
    })
    const panel = wrapper!.find('.test-preview-panel').text()
    expect(panel).toContain('可执行')
    expect(panel).toContain('批次版本 7')
    expect(panel).toContain('部门周期版本 9')
    expect(panel).toContain('ref pv-1')
    expect(wrapper!.find('.test-execute-btn').exists()).toBe(true)
  })

  it('预览不可执行：warning + 不可执行 + 无确认执行按钮', async () => {
    vi.mocked(perfApi.previewMutualWithdraw).mockResolvedValue({
      ...previewData,
      executable: false,
      reasonCode: 'PERF_STAGE_CLOSED'
    } as never)
    await mountPage()
    await clickButton('撤回')
    await typeReason('复核有误')
    await clickButton('预览撤回', '.test-drawer')
    expect(ElMessage.warning).toHaveBeenCalledWith('预览不可执行，不能提交互评撤回')
    expect(wrapper!.find('.test-preview-panel').text()).toContain('不可执行')
    expect(wrapper!.find('.test-execute-btn').exists()).toBe(false)
  })

  it('预览响应到达前原因漂移：丢弃授权，不渲染预览、结束 loading', async () => {
    let resolvePreview: ((value: unknown) => void) | undefined
    vi.mocked(perfApi.previewMutualWithdraw).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolvePreview = resolve
        }) as never
    )
    await mountPage()
    await clickButton('撤回')
    await typeReason('第一次原因')
    await clickButton('预览撤回', '.test-drawer')
    // 响应未到先改原因 → previewSeq 自增，旧响应过期
    await typeReason('第二次原因')
    resolvePreview!(previewData)
    await flushAll()
    expect(wrapper!.find('.test-preview-panel').exists()).toBe(false)
    expect(wrapper!.find('.test-execute-btn').exists()).toBe(false)
    expect(wrapper!.findComponent(DrawerStub).props('previewing')).toBe(false)
  })

  it('预览成功后再次输入原因即弃授权（旧 :583-585）', async () => {
    await mountPage()
    await clickButton('撤回')
    await typeReason('第一次原因')
    await clickButton('预览撤回', '.test-drawer')
    expect(wrapper!.find('.test-preview-panel').exists()).toBe(true)
    await typeReason('第二次原因')
    expect(wrapper!.find('.test-preview-panel').exists()).toBe(false)
    expect(wrapper!.find('.test-execute-btn').exists()).toBe(false)
  })

  it('预览六码过期错误：reviewRequired 横幅 + 刷新重开并清原因', async () => {
    vi.mocked(perfApi.previewMutualWithdraw).mockRejectedValue(
      resultError('PERF_PREVIEW_EXPIRED', '预览授权已过期') as never
    )
    await mountPage()
    await clickButton('撤回')
    await typeReason('复核有误')
    await clickButton('预览撤回', '.test-drawer')
    expect(ElMessage.warning).toHaveBeenCalledWith('预览授权已过期')
    expect(wrapper!.text()).toContain('互评批次或预览已更新，请重新预览后再撤回')
    // 刷新候选重开：同目标仍在列表 → 抽屉保持、原因清空
    expect(perfApi.getAllWithdrawalTargets).toHaveBeenCalledTimes(2)
    expect(wrapper!.find('.test-drawer').exists()).toBe(true)
    const textarea = wrapper!.find('.test-reason').element as HTMLTextAreaElement
    expect(textarea.value).toBe('')
  })
})

describe('执行确认弹窗与命令体（旧 :282-322,643-709）', () => {
  it('弹窗展示 expectedVersion=batchVersion；勾选后确认执行以正确 body+key 调用', async () => {
    await prepareReadyToExecute()
    const dialogBody = wrapper!.find('.test-dialog-body').text()
    expect(dialogBody).toContain('expectedVersion 7')
    expect(dialogBody).toContain('技术一部')
    expect(dialogBody).toContain('2026年9月考核')
    const confirmButton = wrapper!.find('.test-confirm-btn')
    expect(confirmButton.text().trim()).toBe('确认执行')
    expect(confirmButton.attributes('disabled')).toBeDefined()
    await checkAndConfirm()
    expect(perfApi.executeMutualWithdraw).toHaveBeenCalledTimes(1)
    const [body, key] = vi.mocked(perfApi.executeMutualWithdraw).mock.calls[0]
    // 红线：expectedVersion 唯一来源 = 预览批次版本（7），绝不用 deptPeriodVersion（9）
    expect(body.expectedVersion).toBe(7)
    expect(body.expectedVersion).not.toBe(9)
    expect(body.previewAuthority).toEqual({ ref: 'pv-1' })
    expect(body).toEqual({
      period: { periodType: 'MONTHLY', periodKey: '2026-09' },
      evaluatingOrgId: 11,
      evaluatorId: 22,
      reason: '复核有误',
      expectedVersion: 7,
      previewAuthority: { ref: 'pv-1' }
    })
    expect(key).toBe('key-fixed')
    expect(ElMessage.success).toHaveBeenCalledWith('互评批次已撤回，考评人可重新编辑报送')
    // 成功链刷新候选：同目标仍在 → 抽屉重开且原因清空
    expect(perfApi.getAllWithdrawalTargets).toHaveBeenCalledTimes(2)
    expect(wrapper!.find('.test-drawer').exists()).toBe(true)
    const textarea = wrapper!.find('.test-reason').element as HTMLTextAreaElement
    expect(textarea.value).toBe('')
  })

  it('执行成功但目标已消失：resetWithdrawContext 关抽屉', async () => {
    vi.mocked(perfApi.getAllWithdrawalTargets)
      .mockResolvedValueOnce(targetsData([targetRow()]) as never)
      .mockResolvedValue(
        targetsData([targetRow({ evaluatingOrgId: 99, evaluatorId: 88, batchId: 77 })]) as never
      )
    await prepareReadyToExecute()
    await checkAndConfirm()
    expect(ElMessage.success).toHaveBeenCalled()
    expect(wrapper!.find('.test-drawer').exists()).toBe(false)
  })

  it('未知结果（传输失败）：冻结横幅 + 同 body 同 key 重放', async () => {
    vi.mocked(perfApi.executeMutualWithdraw)
      .mockRejectedValueOnce(transportError('network interrupted') as never)
      .mockResolvedValueOnce({} as never)
    await prepareReadyToExecute()
    await checkAndConfirm()
    // 冻结面（旧 :57 条件：弹窗开着时横幅不重复显示，弹窗切「重试执行」按钮）
    expect(wrapper!.text()).not.toContain('上次互评撤回结果未知，已冻结')
    expect(findButton(wrapper, '刷新列表')!.attributes('disabled')).toBeDefined()
    const radio = wrapper!.find('.period-selector input')
    expect((radio.element as HTMLInputElement).disabled).toBe(true)
    expect(perfApi.executeMutualWithdraw).toHaveBeenCalledTimes(1)
    const firstCall = vi.mocked(perfApi.executeMutualWithdraw).mock.calls[0]
    const retryButton = wrapper!.find('.test-confirm-btn')
    expect(retryButton.text().trim()).toBe('重试执行')
    expect(retryButton.attributes('disabled')).toBeUndefined()
    const checkbox = wrapper!.find('.test-confirm-checkbox')
    expect((checkbox.element as HTMLInputElement).disabled).toBe(true)
    // 「取消」关弹窗后冻结横幅出现（旧 :56-66），「重试原命令」是唯一出口；
    // 点击后 flushAll 已跑完同 body 同 key 的重放并成功关弹窗
    await clickButton('取消', '.test-dialog')
    expect(wrapper!.text()).toContain('上次互评撤回结果未知，已冻结')
    expect(wrapper!.text()).toContain(
      '上次撤回结果未确认，重试不会重复撤回。在结果确认前，切换周期或修改内容不会另开一次撤回。'
    )
    await clickButton('重试原命令')
    expect(perfApi.executeMutualWithdraw).toHaveBeenCalledTimes(2)
    const [secondBody, secondKey] = vi.mocked(perfApi.executeMutualWithdraw).mock.calls[1]
    // 同 body 同 key 重放（红线：重试绝不另开一次撤回命令）。body 经
    // unknownCommand（响应式 record）读取与旧页面一致，逐字段深比对
    expect(secondBody).toStrictEqual(firstCall[0])
    expect(secondKey).toBe(firstCall[1])
    expect(secondKey).toBe('key-fixed')
    expect(ElMessage.success).toHaveBeenCalled()
    expect(wrapper!.text()).not.toContain('上次互评撤回结果未知，已冻结')
  })

  it('六码过期错误（执行期）：reviewRequired、刷新重开清原因、核对后预览门恢复', async () => {
    vi.mocked(perfApi.executeMutualWithdraw).mockRejectedValue(
      resultError('PERF_STALE_VERSION', '批次已被他人更新') as never
    )
    await prepareReadyToExecute()
    await checkAndConfirm()
    expect(ElMessage.warning).toHaveBeenCalledWith('批次已被他人更新')
    expect(wrapper!.text()).toContain('互评批次或预览已更新，请重新预览后再撤回')
    expect(perfApi.getAllWithdrawalTargets).toHaveBeenCalledTimes(2)
    expect(wrapper!.find('.test-drawer').exists()).toBe(true)
    // 重开清原因（旧 :562）：原因空 → 预览门未重新生效，无预览/执行按钮可发
    expect((wrapper!.find('.test-reason').element as HTMLTextAreaElement).value).toBe('')
    expect(wrapper!.find('.test-preview-btn').exists()).toBe(false)
    expect(wrapper!.find('.test-execute-btn').exists()).toBe(false)
    // 刷新完成后「我已重新核对」可点，解除冻结
    const ackButton = findButton(wrapper, '我已重新核对')
    expect(ackButton).toBeTruthy()
    expect(ackButton!.attributes('disabled')).toBeUndefined()
    await ackButton!.trigger('click')
    await flushAll()
    expect(ElMessage.info).toHaveBeenCalledWith('核对完成，请重新预览后再执行撤回')
    expect(wrapper!.text()).not.toContain('互评批次或预览已更新，请重新预览后再撤回')
    // 核对完成后重新填写原因，预览门恢复（预览按钮随原因出现）
    await typeReason('重新填写')
    expect(wrapper!.find('.test-preview-btn').exists()).toBe(true)
    expect(wrapper!.find('.test-preview-btn').attributes('disabled')).toBeUndefined()
  })

  it('刷新失败期间「我已重新核对」禁用（reviewConfirmEnabled fail-closed）', async () => {
    vi.mocked(perfApi.getAllWithdrawalTargets)
      .mockResolvedValueOnce(targetsData([targetRow()]) as never)
      .mockRejectedValue(resultError('PERF_INTERNAL_ERROR', '读取失败') as never)
    vi.mocked(perfApi.executeMutualWithdraw).mockRejectedValue(
      resultError('PERF_HARD_LOCKED', '已锁定') as never
    )
    await prepareReadyToExecute()
    await checkAndConfirm()
    expect(wrapper!.text()).toContain('刷新失败，页面保持冻结')
    const ackButton = findButton(wrapper, '我已重新核对')
    expect(ackButton).toBeTruthy()
    expect(ackButton!.attributes('disabled')).toBeDefined()
  })

  it('其余业务失败：仅 $message.error，无冻结横幅', async () => {
    vi.mocked(perfApi.executeMutualWithdraw).mockRejectedValue(
      resultError('PERF_WITHDRAW_SELECTOR_INVALID', '目标无效') as never
    )
    await prepareReadyToExecute()
    await checkAndConfirm()
    expect(ElMessage.error).toHaveBeenCalledWith('目标无效')
    expect(wrapper!.text()).not.toContain('上次互评撤回结果未知，已冻结')
    expect(wrapper!.text()).not.toContain('互评批次或预览已更新')
  })
})

/* ------------------------------------------------------------ 组件表面层 */
