import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus, { ElMessage, type MessageHandler } from 'element-plus'
import FeedbackDialog from '@/components/FeedbackDialog/FeedbackDialog.vue'
import * as msgApi from '@/api/msg'
import {
  FEEDBACK_PREFIX_BUG,
  FEEDBACK_PREFIX_SUGGESTION,
  clearDiagnosticErrors,
  recordDiagnosticError
} from '@/core/feedback'

describe('双模式问题报错 / 优化建议弹窗 (FeedbackDialog.vue)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    clearDiagnosticErrors()
    document.body.innerHTML = ''
    const noopHandler: MessageHandler = { close: vi.fn() }
    vi.spyOn(ElMessage, 'success').mockReturnValue(noopHandler)
    vi.spyOn(ElMessage, 'warning').mockReturnValue(noopHandler)
    vi.spyOn(ElMessage, 'error').mockReturnValue(noopHandler)
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('问题报错模式支持仅勾选快捷标签免手打直接提交，自动附带脱敏诊断上下文', async () => {
    recordDiagnosticError({
      source: 'http',
      method: 'POST',
      pathname: '/busi/leave/save?token=abc123',
      statusCode: 500,
      message: '提交失败'
    })

    const submitSpy = vi.spyOn(msgApi, 'submitFeedbackApi').mockResolvedValue('1880000001')

    const wrapper = mount(FeedbackDialog, {
      props: {
        modelValue: true,
        routePath: '/flow/holiday/edit',
        flowContext: {
          flowTitle: '请假申请单',
          wfId: 101,
          wfInstId: 202,
          procInstId: 303,
          taskId: 404
        }
      },
      global: { plugins: [ElementPlus] }
    })

    await flushPromises()

    // 验证 6 枚快捷标签全部渲染在 document.body（append-to-body 默认 true）
    const tags = document.body.querySelectorAll<HTMLButtonElement>('.quick-tag')
    expect(tags.length).toBe(6)

    // 仅勾选第一枚快捷标签，不输入任何正文
    tags[0].click()
    await flushPromises()

    // 展开诊断详情检查流程上下文与近期脱敏报错均可见
    const toggleDetailBtn =
      document.body.querySelector<HTMLButtonElement>('.toggle-diag-detail-btn')
    expect(toggleDetailBtn).not.toBeNull()
    toggleDetailBtn?.click()
    await flushPromises()

    const detailEl = document.body.querySelector('.diagnostics-detail')
    expect(detailEl?.textContent).toContain('/flow/holiday/edit')
    expect(detailEl?.textContent).toContain('请假申请单')
    expect(detailEl?.textContent).toContain('wfId=101')
    expect(detailEl?.textContent).toContain('/busi/leave/save')
    expect(detailEl?.textContent).not.toContain('abc123')

    // 点击确认提交
    const confirmBtn = document.body.querySelector<HTMLButtonElement>('.confirm-btn')
    expect(confirmBtn).not.toBeNull()
    confirmBtn?.click()
    await flushPromises()

    expect(submitSpy).toHaveBeenCalledTimes(1)
    const sentDetail = submitSpy.mock.calls[0][0].msgDetail
    expect(sentDetail.startsWith(FEEDBACK_PREFIX_BUG)).toBe(true)
    expect(sentDetail).toContain('快捷标签: 页面报错/白屏')
    expect(sentDetail).toContain(
      '流程=请假申请单, wfId=101, wfInstId=202, procInstId=303, taskId=404'
    )
    expect(wrapper.emitted('submitted')?.[0]).toEqual([{ msgId: '1880000001', mode: 'bug' }])
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([false])

    wrapper.unmount()
  })

  it('切换至优化建议模式：不强制选标签且默认不附带报错诊断栈', async () => {
    recordDiagnosticError({
      source: 'window',
      message: '历史报错不应带入优化建议'
    })

    const submitSpy = vi.spyOn(msgApi, 'submitFeedbackApi').mockResolvedValue('1880000002')

    const wrapper = mount(FeedbackDialog, {
      props: {
        modelValue: true,
        routePath: '/index/mfindex'
      },
      global: { plugins: [ElementPlus] }
    })

    await flushPromises()

    // 切换到「优化建议」页签
    const suggestionTab = document.body.querySelector<HTMLButtonElement>(
      '.mode-tab[data-mode="suggestion"]'
    )
    expect(suggestionTab).not.toBeNull()
    suggestionTab?.click()
    await flushPromises()

    // 不再展示报错标签和诊断卡片
    expect(document.body.querySelectorAll('.quick-tag').length).toBe(0)
    expect(document.body.querySelector('.diagnostics-card')).toBeNull()

    // 输入建议文本
    const textarea = document.body.querySelector<HTMLTextAreaElement>('#feedback-content-input')
    expect(textarea).not.toBeNull()
    if (textarea) {
      textarea.value = '希望能增加常用审批单快捷收藏功能'
      textarea.dispatchEvent(new Event('input'))
    }
    await flushPromises()

    const confirmBtn = document.body.querySelector<HTMLButtonElement>('.confirm-btn')
    confirmBtn?.click()
    await flushPromises()

    expect(submitSpy).toHaveBeenCalledTimes(1)
    const sentDetail = submitSpy.mock.calls[0][0].msgDetail
    expect(sentDetail.startsWith(FEEDBACK_PREFIX_SUGGESTION)).toBe(true)
    expect(sentDetail).toContain('希望能增加常用审批单快捷收藏功能')
    expect(sentDetail).not.toContain('现场诊断上下文')
    expect(sentDetail).not.toContain('历史报错不应带入优化建议')

    wrapper.unmount()
  })

  it('关闭脱敏诊断开关后，问题报错提交不再附带现场诊断上下文', async () => {
    const submitSpy = vi.spyOn(msgApi, 'submitFeedbackApi').mockResolvedValue('1880000003')

    const wrapper = mount(FeedbackDialog, {
      props: {
        modelValue: true,
        routePath: '/info/msg'
      },
      global: { plugins: [ElementPlus] }
    })

    await flushPromises()

    const tags = document.body.querySelectorAll<HTMLButtonElement>('.quick-tag')
    tags[1].click()
    await flushPromises()

    // 关闭 el-switch 开关
    const switchInput = document.body.querySelector<HTMLElement>('.diagnostics-toggle .el-switch')
    switchInput?.click()
    await flushPromises()

    const confirmBtn = document.body.querySelector<HTMLButtonElement>('.confirm-btn')
    confirmBtn?.click()
    await flushPromises()

    expect(submitSpy).toHaveBeenCalledTimes(1)
    const sentDetail = submitSpy.mock.calls[0][0].msgDetail
    expect(sentDetail.startsWith(FEEDBACK_PREFIX_BUG)).toBe(true)
    expect(sentDetail).not.toContain('现场诊断上下文')

    wrapper.unmount()
  })

  it('弹窗重开通过 createInitialForm() 全字段重置，不残留旧模式、旧标签与旧正文', async () => {
    const wrapper = mount(FeedbackDialog, {
      props: {
        modelValue: true,
        initialMode: 'bug',
        routePath: '/system/user'
      },
      global: { plugins: [ElementPlus] }
    })

    await flushPromises()

    // 选标签 + 写文字 + 切到优化建议
    const tags = document.body.querySelectorAll<HTMLButtonElement>('.quick-tag')
    tags[0].click()
    await flushPromises()

    const textarea = document.body.querySelector<HTMLTextAreaElement>('#feedback-content-input')
    if (textarea) {
      textarea.value = '上一次未提交的草稿文本'
      textarea.dispatchEvent(new Event('input'))
    }
    await flushPromises()

    const suggestionTab = document.body.querySelector<HTMLButtonElement>(
      '.mode-tab[data-mode="suggestion"]'
    )
    suggestionTab?.click()
    await flushPromises()
    expect(document.body.querySelectorAll('.quick-tag').length).toBe(0)

    // 关闭弹窗再重新打开
    await wrapper.setProps({ modelValue: false })
    await flushPromises()
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    // 应完全恢复到初始 bug 模式、空标签、空文本、默认开启诊断开关
    const reopenedTags = document.body.querySelectorAll<HTMLButtonElement>('.quick-tag')
    expect(reopenedTags.length).toBe(6)
    expect(document.body.querySelectorAll('.quick-tag.is-selected').length).toBe(0)

    const reopenedTextarea =
      document.body.querySelector<HTMLTextAreaElement>('#feedback-content-input')
    expect(reopenedTextarea?.value).toBe('')
    expect(document.body.querySelector('.diagnostics-card')).not.toBeNull()

    wrapper.unmount()
  })

  it('空内容拦截至校验提示，提交中防重锁避免重复请求', async () => {
    let resolveSubmit: ((val: string) => void) | undefined
    const submitSpy = vi.spyOn(msgApi, 'submitFeedbackApi').mockImplementation(
      () =>
        new Promise<string>((resolve) => {
          resolveSubmit = resolve
        })
    )

    const wrapper = mount(FeedbackDialog, {
      props: {
        modelValue: true
      },
      global: { plugins: [ElementPlus] }
    })

    await flushPromises()

    // 未选标签且未输入正文时点击提交 -> 拦截不发请求
    const confirmBtn = document.body.querySelector<HTMLButtonElement>('.confirm-btn')
    confirmBtn?.click()
    await flushPromises()
    expect(submitSpy).not.toHaveBeenCalled()

    // 勾选一个标签后连续点击两次确认 -> 防重锁保证仅发一次请求
    const tags = document.body.querySelectorAll<HTMLButtonElement>('.quick-tag')
    tags[2].click()
    await flushPromises()

    confirmBtn?.click()
    confirmBtn?.click()
    await flushPromises()
    expect(submitSpy).toHaveBeenCalledTimes(1)

    // 提交中点击取消按钮不应绕过保护关闭弹窗
    const cancelBtn = document.body.querySelector<HTMLButtonElement>('.cancel-btn')
    cancelBtn?.click()
    await flushPromises()
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()

    resolveSubmit?.('1880000009')
    await flushPromises()
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([false])

    wrapper.unmount()
  })

  it('routePath 兜底链路：无注入路由时经平台导航桥解析当前路径（T-0082 收口零 window.location）', async () => {
    // 未传 routePath 且未安装路由插件：兜底应取平台 getCurrentPathname 的
    // Web 环境解析结果（jsdom 路径为 '/'），不再直读 window.location
    const wrapper = mount(FeedbackDialog, {
      props: {
        modelValue: true
      },
      global: { plugins: [ElementPlus] }
    })

    await flushPromises()

    const toggleDetailBtn =
      document.body.querySelector<HTMLButtonElement>('.toggle-diag-detail-btn')
    expect(toggleDetailBtn).not.toBeNull()
    toggleDetailBtn?.click()
    await flushPromises()

    const routeRow = Array.from(document.body.querySelectorAll('.diag-row')).find((row) =>
      row.textContent?.includes('来源路由')
    )
    expect(routeRow?.querySelector('.diag-val')?.textContent).toBe('/')

    wrapper.unmount()
  })
})
