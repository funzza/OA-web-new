import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus, { ElMessage, type MessageHandler } from 'element-plus'
import FeedbackDialog from '@/components/FeedbackDialog/FeedbackDialog.vue'
import * as msgApi from '@/api/msg'
import { FEEDBACK_MAX_LENGTH, REDACTED_TEXT, clearDiagnosticErrors } from '@/core/feedback'

describe('FeedbackDialog 去工单化与流程/报错上下文注入验证 (feedback-dialog-t0102.spec.ts)', () => {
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

  it('6 枚快捷标签使用 3×2 匀称网格，顶部含亲和副标题，主界面不露出工程字数计数', async () => {
    const scssPath = path.resolve(
      process.cwd(),
      'src/components/FeedbackDialog/feedback-dialog.scss'
    )
    const scss = fs.readFileSync(scssPath, 'utf8')
    expect(scss).toContain('grid-template-columns: repeat(3, minmax(0, 1fr));')

    const wrapper = mount(FeedbackDialog, {
      props: {
        modelValue: true,
        routePath: '/flow/new'
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(document.body.querySelectorAll('.quick-tag').length).toBe(6)
    expect(document.body.querySelector('.oa-dialog-subtitle')?.textContent).toContain(
      '点选下方标签'
    )
    // 折叠前主界面不露出「预计上报长度」及常规长度下的 el-input 字数计数
    expect(document.body.textContent).not.toContain('预计上报长度')
    expect(document.body.querySelector('.el-input__count')).toBeNull()

    // 输入或粘贴 >= 800 字接近 1000 上限时显示字数计数，避免静默截断无感知
    const textarea = document.body.querySelector<HTMLTextAreaElement>('#feedback-content-input')
    if (textarea) {
      textarea.value = 'a'.repeat(800)
      textarea.dispatchEvent(new Event('input'))
    }
    await flushPromises()
    expect(document.body.querySelector('.el-input__count')?.textContent).toContain('800 / 1000')

    // 展开「查看诊断详情」后可见预计上报长度
    const toggleBtn = document.body.querySelector<HTMLButtonElement>('.toggle-diag-detail-btn')
    expect(toggleBtn?.textContent).toContain('查看诊断详情')
    toggleBtn?.click()
    await flushPromises()

    expect(document.body.querySelector('.diagnostics-detail')?.textContent).toContain(
      '预计上报长度'
    )
    wrapper.unmount()
  })

  it('支持 flowName / nodeName 与 contextHint 自动脱敏并编入诊断预览与提交载荷，且硬限 <= 1800 字符', async () => {
    const submitSpy = vi.spyOn(msgApi, 'submitFeedbackApi').mockResolvedValue('1990000001')

    const wrapper = mount(FeedbackDialog, {
      props: {
        modelValue: true,
        initialMode: 'bug',
        routePath: '/flow/labor-subcontract',
        contextHint: '提交异常 token=secret_hint_888',
        flowContext: {
          flowName: '劳务分包合同审批',
          wfId: '501',
          wfInstId: '9001',
          procInstId: '9002',
          nodeName: '财务复核'
        }
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 展开诊断详情验证上下文与脱敏
    document.body.querySelector<HTMLButtonElement>('.toggle-diag-detail-btn')?.click()
    await flushPromises()

    const detailText = document.body.querySelector('.diagnostics-detail')?.textContent ?? ''
    expect(detailText).toContain('劳务分包合同审批')
    expect(detailText).toContain('节点=财务复核')
    expect(detailText).toContain(`token=${REDACTED_TEXT}`)
    expect(detailText).not.toContain('secret_hint_888')

    // 勾选标签并填写长文本，验证上报包含上下文且总长 <= 1800
    document.body.querySelector<HTMLButtonElement>('.quick-tag')?.click()
    await flushPromises()

    const textarea = document.body.querySelector<HTMLTextAreaElement>('#feedback-content-input')
    if (textarea) {
      textarea.value = '超长异常补充说明'.repeat(180)
      textarea.dispatchEvent(new Event('input'))
    }
    await flushPromises()

    document.body.querySelector<HTMLButtonElement>('.confirm-btn')?.click()
    await flushPromises()

    expect(submitSpy).toHaveBeenCalledTimes(1)
    const sentDetail = submitSpy.mock.calls[0][0].msgDetail
    expect(sentDetail.length).toBeLessThanOrEqual(FEEDBACK_MAX_LENGTH)
    expect(sentDetail).not.toContain('secret_hint_888')
    expect(sentDetail).toContain('流程=劳务分包合同审批')

    wrapper.unmount()
  })

  it('initialMode="suggestion" 打开时直接进入优化建议模式并展示对应亲和副标题', async () => {
    const wrapper = mount(FeedbackDialog, {
      props: {
        modelValue: true,
        initialMode: 'suggestion'
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(document.body.querySelectorAll('.quick-tag').length).toBe(0)
    expect(document.body.querySelector('.oa-dialog-subtitle')?.textContent).toContain('改进想法')

    wrapper.unmount()
  })
})
