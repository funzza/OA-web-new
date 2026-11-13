/**
 * T-0041 返工补测：母版停用弹窗受控面（B3）。
 *
 * 对照旧 `src/views/performance/v2/templates/Templates.vue:569-605`（基准
 * 76d3468）：旧为 v-model 直写 presetDisableModal.reason/confirmed；新版
 * PresetDisableDialog 改为受控 props（reason/confirmed）+ update:reason /
 * update:confirmed / update:visible 回传，权威态落在 useTemplatePresets.modal，
 * 前端校验（空原因「请输入停用原因」/ 未勾选「请勾选确认」）亦在 composable。
 *
 * 断言落在 emit 载荷 / composable 状态 / disable 请求体上，不连后端。
 * EP el-dialog 在 jsdom 下 Teleport 到 body 致 find 不到内容，故以渲染 slot
 * 的 stub 承载 el-dialog，其余 EP 控件保持真实以便直接 emit。
 */
import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import PresetDisableDialog from '@/modules/performance-v2-settings/components/templates/PresetDisableDialog.vue'
import { useTemplatePresets } from '@/modules/performance-v2-settings/composables/useTemplatePresets'
import type { UseTemplatePresetsReturn } from '@/modules/performance-v2-settings/composables/useTemplatePresets'

/** el-dialog stub：渲染默认槽与 footer 槽（否则内容 Teleport 到 body 后不可 find） */
const dialogStub = {
  name: 'ElDialog',
  props: ['modelValue', 'title', 'width', 'closeOnClickModal'],
  template: '<div class="el-dialog-stub"><slot></slot><slot name="footer"></slot></div>'
}

interface DialogProps {
  visible: boolean
  message: string
  loading: boolean
  submitting: boolean
  frozen: boolean
  reason: string
  confirmed: boolean
}

function mountDialog(overrides: Partial<DialogProps> = {}) {
  const props: DialogProps = {
    visible: true,
    message: '停用标准母版「母版A」后，它将不能再被取用为设计来源。是否继续？',
    loading: false,
    submitting: false,
    frozen: false,
    reason: '',
    confirmed: false,
    ...overrides
  }
  return mount(PresetDisableDialog, {
    props,
    global: { stubs: { 'el-dialog': dialogStub } }
  })
}

/** 点击 footer 中文本匹配的 el-button（真实 DOM click，el-button 自带事件参数） */
function clickButton(wrapper: ReturnType<typeof mount>, text: string): void {
  const btn = wrapper.findAllComponents({ name: 'ElButton' }).find((b) => b.text().includes(text))
  void btn?.trigger('click')
}

/** 母版停用端到端 harness：注入 messager / 幂等键，禁用写落到 disables 收集器 */
function harness() {
  const message = { success: vi.fn(), warning: vi.fn(), error: vi.fn() }
  const disables: Array<{ id: unknown; body: unknown; key: string }> = []
  const presets = useTemplatePresets({
    listApi: { list: vi.fn(async () => ({ items: [], total: 0 }) as never) },
    disableApi: {
      get: vi.fn(
        async () => ({ presetId: 8, name: '母版A', status: 'ENABLED', rootVersion: 4 }) as never
      ),
      disable: vi.fn(async (id: unknown, body: unknown, key: string) => {
        disables.push({ id, body, key })
        return {}
      })
    },
    message,
    generateIdempotencyKey: () => 'idem-fixed'
  })
  return { presets, message, disables }
}

describe('PresetDisableDialog 受控面（B3）', () => {
  it('原因输入 emit update:reason，载荷为输入值', () => {
    const wrapper = mountDialog()
    const input = wrapper.findComponent({ name: 'ElInput' })
    expect(input.exists()).toBe(true)
    input.vm.$emit('update:model-value', '组织调整')
    expect(wrapper.emitted('update:reason')).toBeTruthy()
    expect(wrapper.emitted('update:reason')?.[0]).toEqual(['组织调整'])
  })

  it('勾选/取消 emit update:confirmed，载荷归一化为布尔', () => {
    const wrapper = mountDialog()
    const checkbox = wrapper.findComponent({ name: 'ElCheckbox' })
    expect(checkbox.exists()).toBe(true)
    checkbox.vm.$emit('update:model-value', true)
    checkbox.vm.$emit('update:model-value', false)
    expect(wrapper.emitted('update:confirmed')).toBeTruthy()
    expect(wrapper.emitted('update:confirmed')?.[0]).toEqual([true])
    expect(wrapper.emitted('update:confirmed')?.[1]).toEqual([false])
  })

  it('取消按钮与弹窗关闭都 emit update:visible 且载荷 false', () => {
    const wrapper = mountDialog()
    // 底部「取消」
    clickButton(wrapper, '取消')
    // 标题栏 X / 遮罩 / Esc 同一路径：el-dialog update:model-value(false)
    wrapper.findComponent({ name: 'ElDialog' }).vm.$emit('update:model-value', false)
    const events = wrapper.emitted('update:visible')
    expect(events).toBeTruthy()
    expect(events).toEqual([[false], [false]])
  })

  it('非 frozen：渲染原因与勾选，「确定停用」emit confirm', () => {
    const wrapper = mountDialog({ frozen: false })
    expect(wrapper.findComponent({ name: 'ElInput' }).exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'ElCheckbox' }).exists()).toBe(true)
    clickButton(wrapper, '确定停用')
    expect(wrapper.emitted('confirm')).toBeTruthy()
  })

  it('frozen：不渲染原因与勾选，「重试提交」emit confirm', () => {
    const wrapper = mountDialog({ frozen: true })
    expect(wrapper.findComponent({ name: 'ElInput' }).exists()).toBe(false)
    expect(wrapper.findComponent({ name: 'ElCheckbox' }).exists()).toBe(false)
    // 冻结态仍呈警示，仅显「重试提交」
    expect(wrapper.text()).toContain('上次提交结果未知，本次操作已冻结')
    clickButton(wrapper, '重试提交')
    expect(wrapper.emitted('confirm')).toBeTruthy()
  })
})

describe('PresetDisableDialog ↔ useTemplatePresets 端到端（B3）', () => {
  /**
   * 受控宿主：把 dialog 的 update:* 回写 composable modal（等价页面/Stack 接线）。
   * composable 经工厂闭包注入而非 prop，避免 vue/no-mutating-props（且禁 eslint-disable）。
   */
  function mountHarness(presets: UseTemplatePresetsReturn) {
    const DisableHarness = defineComponent({
      name: 'DisableHarness',
      setup() {
        return () =>
          h(PresetDisableDialog, {
            visible: presets.modal.value.visible,
            message: presets.modal.value.message,
            loading: presets.modal.value.loading,
            submitting: presets.modal.value.submitting,
            reason: presets.modal.value.reason,
            confirmed: presets.modal.value.confirmed,
            frozen: Boolean(presets.modal.value.frozenBody),
            'onUpdate:visible': (v: boolean) => {
              presets.modal.value.visible = v
            },
            'onUpdate:reason': (v: string) => {
              presets.modal.value.reason = v
            },
            'onUpdate:confirmed': (v: boolean) => {
              presets.modal.value.confirmed = v
            },
            onConfirm: () => {
              void presets.confirmDisable()
            }
          })
      }
    })
    return mount(DisableHarness, {
      global: { stubs: { 'el-dialog': dialogStub } }
    })
  }

  it('受控原因经确认进入停用请求体（{expectedVersion, confirm, reason}）', async () => {
    const env = harness()
    await env.presets.openDisable(8, '母版A')
    await flushPromises()
    expect(env.presets.modal.value.loading).toBe(false)

    const wrapper = mountHarness(env.presets)
    await flushPromises()

    // 受控回传：输入原因 → update:reason → composable modal.reason
    wrapper.findComponent({ name: 'ElInput' }).vm.$emit('update:model-value', '组织调整')
    await flushPromises()
    expect(env.presets.modal.value.reason).toBe('组织调整')
    // 勾选 → composable modal.confirmed
    wrapper.findComponent({ name: 'ElCheckbox' }).vm.$emit('update:model-value', true)
    await flushPromises()
    expect(env.presets.modal.value.confirmed).toBe(true)

    // 「确定停用」→ confirm → confirmDisable → 请求体携带受控 reason
    clickButton(wrapper, '确定停用')
    await flushPromises()
    expect(env.disables).toHaveLength(1)
    expect(env.disables[0].body).toEqual({ expectedVersion: 4, confirm: true, reason: '组织调整' })
  })

  it('空原因：不发写且 warning「请输入停用原因」', async () => {
    const env = harness()
    await env.presets.openDisable(8, '母版A')
    await flushPromises()
    const wrapper = mountHarness(env.presets)
    await flushPromises()
    // 只勾选、不填原因 → 前端校验拦截
    wrapper.findComponent({ name: 'ElCheckbox' }).vm.$emit('update:model-value', true)
    await flushPromises()
    clickButton(wrapper, '确定停用')
    await flushPromises()
    expect(env.disables).toHaveLength(0)
    expect(env.message.warning).toHaveBeenCalledWith('请输入停用原因')
  })
})
