import { describe, it, expect, vi, beforeEach } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { MessageBoxData } from 'element-plus'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useFlowActionController } from '@/flow/composables/useFlowActionController'
import * as flowInstApi from '@/api/flow/inst'
import * as lodopCore from '@/core/lodop'

vi.mock('element-plus', () => ({
  ElMessage: {
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn()
  },
  ElMessageBox: {
    confirm: vi.fn()
  }
}))

const CONFIRM_RESULT: MessageBoxData = Object.assign('confirm' as const, {
  value: '',
  action: 'confirm' as const
})

describe('流程审批动作统一编排控制器 (useFlowActionController)', () => {
  const navigateBackMock = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('saveProcess：校验失败时不触发保存，成功时不执行 navigateBack', async () => {
    const controller = useFlowActionController({ onNavigateBack: navigateBackMock })
    const saveHook = vi.fn().mockResolvedValue({ id: 1 })
    const validateHook = vi.fn().mockResolvedValue(false)

    const failRes = await controller.saveProcess({
      validate: validateHook,
      onSave: saveHook
    })
    expect(failRes).toBe(false)
    expect(saveHook).not.toHaveBeenCalled()
    expect(navigateBackMock).not.toHaveBeenCalled()

    validateHook.mockResolvedValue(true)
    const successRes = await controller.saveProcess({
      validate: validateHook,
      onSave: saveHook
    })
    expect(successRes).toBe(true)
    expect(saveHook).toHaveBeenCalled()
    expect(ElMessage.success).toHaveBeenCalledWith('保存成功！')
    expect(navigateBackMock).not.toHaveBeenCalled()
  })

  it('submitProcess：校验失败时不发起提交', async () => {
    const controller = useFlowActionController({ onNavigateBack: navigateBackMock })
    const submitHook = vi.fn()
    const validateHook = vi.fn().mockResolvedValue(false)

    const result = await controller.submitProcess({
      validate: validateHook,
      onSubmit: submitHook
    })

    expect(result).toBe(false)
    expect(submitHook).not.toHaveBeenCalled()
    expect(navigateBackMock).not.toHaveBeenCalled()
  })

  it('submitProcess：checkManTask 返回 false 时直接提交', async () => {
    vi.spyOn(flowInstApi, 'checkManTaskApi').mockResolvedValue(false)
    const controller = useFlowActionController({ onNavigateBack: navigateBackMock })
    const submitHook = vi.fn().mockResolvedValue({ success: true })

    const result = await controller.submitProcess({
      taskId: 123,
      wfId: 456,
      onSubmit: submitHook
    })

    expect(result).toBe(true)
    expect(submitHook).toHaveBeenCalledWith()
    expect(ElMessage.success).toHaveBeenCalledWith('提交成功！')
    expect(navigateBackMock).toHaveBeenCalled()
  })

  it('submitProcess：checkManTask 返回 true 时唤起选人弹窗并携带 nextStaffId 提交', async () => {
    vi.spyOn(flowInstApi, 'checkManTaskApi').mockResolvedValue(true)
    const controller = useFlowActionController({ onNavigateBack: navigateBackMock })
    const submitHook = vi.fn().mockResolvedValue({ success: true })

    const result = await controller.submitProcess({
      taskId: 123,
      wfId: 456,
      onSubmit: submitHook
    })

    expect(result).toBe(true)
    expect(controller.selDealManVisible.value).toBe(true)
    expect(submitHook).not.toHaveBeenCalled()

    // 模拟选人确认
    await controller.handleStaffConfirmed({ staffId: 9999, staffName: '张三' })
    expect(controller.selDealManVisible.value).toBe(false)
    expect(submitHook).toHaveBeenCalledWith(9999)
    expect(ElMessage.success).toHaveBeenCalledWith('提交成功！')
    expect(navigateBackMock).toHaveBeenCalled()
  })

  it('finishProcess：审批意见为空时阻断并提示', async () => {
    const controller = useFlowActionController({ onNavigateBack: navigateBackMock })
    const finishHook = vi.fn()

    const result = await controller.finishProcess({
      taskId: 123,
      note: '   ',
      onFinish: finishHook
    })

    expect(result).toBe(false)
    expect(ElMessage.warning).toHaveBeenCalledWith('请填写您的审批意见或建议')
    expect(finishHook).not.toHaveBeenCalled()
  })

  it('finishProcess：意见填写完整且无需人工选人时直接完成任务调度', async () => {
    vi.spyOn(flowInstApi, 'checkManTaskApi').mockResolvedValue(false)
    const finishApiMock = vi.spyOn(flowInstApi, 'finishTaskApi').mockResolvedValue('')
    const controller = useFlowActionController({ onNavigateBack: navigateBackMock })

    const result = await controller.finishProcess({
      taskId: 123,
      wfId: 456,
      note: '同意拟办意见。'
    })

    expect(result).toBe(true)
    expect(finishApiMock).toHaveBeenCalledWith({
      taskId: 123,
      note: '同意拟办意见。'
    })
    expect(ElMessage.success).toHaveBeenCalledWith('提交成功！')
    expect(navigateBackMock).toHaveBeenCalled()
  })

  it('cancelProcess：确认后调用 cancelProcessApi 并透传 taskId', async () => {
    vi.mocked(ElMessageBox.confirm).mockResolvedValue(CONFIRM_RESULT)
    const cancelApiMock = vi.spyOn(flowInstApi, 'cancelProcessApi').mockResolvedValue('')
    const controller = useFlowActionController({ onNavigateBack: navigateBackMock })

    const result = await controller.cancelProcess(789, '流程撤销理由', 555)
    expect(result).toBe(true)
    expect(cancelApiMock).toHaveBeenCalledWith({
      wfInstId: 789,
      note: '流程撤销理由',
      taskId: 555
    })
    expect(ElMessage.success).toHaveBeenCalledWith('取消成功！')
    expect(navigateBackMock).toHaveBeenCalled()

    // 支持对象入参
    await controller.cancelProcess({ wfInstId: 888, note: '对象入参', taskId: 666 })
    expect(cancelApiMock).toHaveBeenCalledWith({
      wfInstId: 888,
      note: '对象入参',
      taskId: 666
    })
  })

  it('recallProcess：确认后调用 recallProcessApi 并提示返回', async () => {
    vi.mocked(ElMessageBox.confirm).mockResolvedValue(CONFIRM_RESULT)
    const recallApiMock = vi.spyOn(flowInstApi, 'recallProcessApi').mockResolvedValue('')
    const controller = useFlowActionController({ onNavigateBack: navigateBackMock })

    const result = await controller.recallProcess(321)
    expect(result).toBe(true)
    expect(recallApiMock).toHaveBeenCalledWith({ taskId: 321 })
    expect(ElMessage.success).toHaveBeenCalledWith('撤回成功！')
    expect(navigateBackMock).toHaveBeenCalled()
  })

  it('printProcess：调用底层 printWithFallback 双轨打印', async () => {
    const printSpy = vi
      .spyOn(lodopCore, 'printWithFallback')
      .mockResolvedValue({ ok: true, channel: 'browser' })
    const controller = useFlowActionController()

    const res = await controller.printProcess()
    expect(printSpy).toHaveBeenCalled()
    expect(res.ok).toBe(true)
  })

  it('默认 onNavigateBack（T-0082）：无栈内历史时经平台导航桥回落至 /flow/waitdeal', async () => {
    vi.spyOn(flowInstApi, 'checkManTaskApi').mockResolvedValue(false)
    const submitHook = vi.fn().mockResolvedValue({ ok: true })

    const EmptyHost = defineComponent({ template: '<div />' })
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/flow/new', component: EmptyHost },
        { path: '/flow/waitdeal', component: EmptyHost }
      ]
    })
    router.push('/flow/new')
    await router.isReady()

    let controllerRef: ReturnType<typeof useFlowActionController> | null = null
    const Host = defineComponent({
      setup() {
        controllerRef = useFlowActionController()
        return () => null
      }
    })
    const wrapper = mount(Host, {
      global: { plugins: [router] }
    })

    expect(controllerRef).not.toBeNull()
    const result = await controllerRef!.submitProcess({ taskId: 1, onSubmit: submitHook })
    expect(result).toBe(true)
    expect(submitHook).toHaveBeenCalledTimes(1)

    // 默认回退经平台 navigateBack：无栈内历史（history.state.back 为空）时 replace 待办列表
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/flow/waitdeal')

    wrapper.unmount()
  })

  it('默认 onNavigateBack（T-0082）：无注入上下文（隔离直调）时静默不导航且零报错', async () => {
    vi.spyOn(flowInstApi, 'checkManTaskApi').mockResolvedValue(false)
    const submitHook = vi.fn().mockResolvedValue({ ok: true })

    // 隔离单测环境下 useRouter() 返回 undefined，默认回退必须静默跳过而非崩溃
    const controller = useFlowActionController()
    const result = await controller.submitProcess({ taskId: 2, onSubmit: submitHook })

    expect(result).toBe(true)
    expect(submitHook).toHaveBeenCalledTimes(1)
  })
})
