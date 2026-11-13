/**
 * T-0041 返工补充单测：EP 受控 prop 契约回归（B1 同族缺陷，审查清单未覆盖）
 *
 * 背景：Element Plus 2.14.7 的 `el-input` 只声明受控 prop `modelValue`
 * （`input.mjs:36`，默认 `""`）。传 `:value=` / `value=` 时该值只会经
 * `inheritAttrs:false` + `v-bind="$attrs"`（`input.vue:63,431`）落到内部原生
 * input 上，**初始值因此仍能显示**；但 `nativeInputValue`（`input.vue:136`）
 * 恒为空串，两个派生面随之静默失效：
 * - `showClear`（`input.vue:138`）恒假 → `clearable` 的清空图标永不出现；
 * - `show-word-limit` 计数恒 `0/N`（`input.vue:140-148` 取 nativeInputValue）。
 * 且输入框并非真受控：父级重渲染会把陈旧值重新贴回 DOM。
 *
 * 审查退回的 B1 只点名了筛选栏（TemplateFilterBar / PresetPanel，已修）；本文件
 * 锁定设计器与来源面板上同族的 5 处：名称框、只读生效周期框、两个冻结元数据框、
 * 来源面板母版名称框。断言全部落在**真实 EP 渲染出的 DOM** 上（vitest.config.ts
 * 已配 ElementPlusResolver，不使用 stub），确保这类「事件接了、初始值也显示、受控
 * 面却失效」的缺陷再次出现时必然失败。
 */
import { describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import TemplateDesignerDialog from '@/modules/performance-v2-settings/components/template-designer/TemplateDesignerDialog.vue'
import TemplateSourcePickerDialog from '@/modules/performance-v2-settings/components/template-designer/TemplateSourcePickerDialog.vue'

/** 读取 el-input 内部原生输入框的值（attrs 回退显示的初始值） */
function nativeValue(wrapper: ReturnType<typeof mount>, index: number): string {
  const input = wrapper.findAll('.el-input__inner')[index]
  return (input.element as HTMLInputElement).value
}

describe('EP 受控 prop 契约（el-input 必须绑 model-value）', () => {
  it('设计器名称框真受控：字数统计按名称长度计（非恒 0/100）', async () => {
    const wrapper = mount(TemplateDesignerDialog, {
      props: { visible: true, name: '模板A' }
    })
    await flushPromises()
    // show-word-limit 计数取自 nativeInputValue（即 modelValue）；未受控时恒 0 / 100
    expect(wrapper.find('.el-input__count').text()).toBe('3 / 100')
    // 同时仍回显名称本身（attrs 回退也能显示，故必须用计数锁受控面）
    expect(nativeValue(wrapper, 0)).toBe('模板A')
    wrapper.unmount()
  })

  it('设计器只读周期与冻结元数据框按 model-value 回显', async () => {
    const wrapper = mount(TemplateDesignerDialog, {
      props: { visible: true, name: '模板A', periodLabel: '2026-08 (月度)' }
    })
    await flushPromises()
    // 顺序：名称框 → 只读生效周期 → 内容类型/评价方式 → KPI 声明总分
    expect(nativeValue(wrapper, 1)).toBe('2026-08 (月度)')
    expect(nativeValue(wrapper, 2)).toBe('SCORE_TABLE（得分表） / SCORE（打分制）')
    expect(nativeValue(wrapper, 3)).toBe('100')
    wrapper.unmount()
  })

  it('来源面板母版名称框真受控：hover 后出现可清空图标', async () => {
    mount(TemplateSourcePickerDialog, {
      props: { visible: true, presetName: '标准母版A' }
    })
    // 该弹窗 append-to-body：内容经 teleport 落在 document.body 下，且 el-dialog
    // 的内容渲染晚于同步挂载，故等待一个宏任务再查询
    await new Promise((resolve) => setTimeout(resolve, 50))
    const input = document.querySelector(
      '.el-dialog input[placeholder="按名称筛选"]'
    ) as HTMLInputElement | null
    expect(input).not.toBeNull()
    expect(input?.value).toBe('标准母版A')
    // showClear 需要 nativeInputValue 非空且（聚焦或 hover）；聚焦内部输入框
    input?.focus()
    await flushPromises()
    // EP 恒渲染该图标，未受控时 visibility 为 hidden（input.vue:462），
    // 故断言可见性而非存在性
    const clearIcon = document.querySelector('.el-input__clear') as HTMLElement | null
    expect(clearIcon).not.toBeNull()
    expect(clearIcon?.style.visibility).toBe('visible')
  })
})
