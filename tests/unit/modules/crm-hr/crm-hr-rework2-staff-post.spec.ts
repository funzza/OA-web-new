/**
 * T-0064 第 2 轮 [FAIL] 返工回归单测：员工编辑弹窗主表「职务」下拉写回（Slice-R4）
 * 覆盖：主表职务下拉改为 :model-value 单向绑定后，onPostChange 显式写回 form.postId，
 *       保证所选职务进入提交载荷；编辑预载不清空已有 stationId；编辑态主动切换职务时
 *       postId 写回新值且 stationId 清空。
 * 依据：旧前端 StaffEdit.vue:63 v-model+@change 由 v-model 自然写回 postId；
 *       同族正确参照 StaffPartTimePane.vue:31-35（写回 → 清空 → 上报）。
 * 一律离线 mock，严禁依赖后端或网络。
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import StaffEditDialog from '@/modules/crm-hr/components/StaffEditDialog.vue'
import type { PartTimeRowModel, StaffFormModel } from '@/modules/crm-hr/types'
import { mockAdapter } from './crm-hr-spec-helpers'

/** 取第 index 次 submit 上报的载荷 */
function submitPayload(
  wrapper: VueWrapper,
  index: number
): { form: StaffFormModel; partTimeInfoList: PartTimeRowModel[] } {
  const events = wrapper.emitted('submit') as Array<[unknown]> | undefined
  return events?.[index]?.[0] as { form: StaffFormModel; partTimeInfoList: PartTimeRowModel[] }
}

/** 点击标准弹窗确定按钮并冲刷微任务（OaDialog 默认 append-to-body，DOM 挂载于 document.body） */
async function clickConfirm() {
  const btn = document.body.querySelector('.confirm-btn') as HTMLButtonElement | null
  expect(btn).not.toBeNull()
  btn?.click()
  await flushPromises()
}

/** 按 el-form-item 标签定位内部 el-select（规避弹窗 append-to-body 后的 DOM teleport） */
function selectOfLabel(root: VueWrapper, label: string) {
  const item = root
    .findAllComponents({ name: 'ElFormItem' })
    .find((it) => it.props('label') === label)
  return item?.findComponent({ name: 'ElSelect' })
}

/** 新增态挂载员工编辑弹窗（主表职务下拉含总经理/副总经理两项） */
function mountAddDialog(container: HTMLDivElement) {
  return mount(StaffEditDialog, {
    props: {
      modelValue: true,
      selectedOrgId: '',
      stateList: [],
      dutyList: [
        { postId: 11, shortName: '总经理', fullName: '总经理', sort: 1 },
        { postId: 12, shortName: '副总经理', fullName: '副总经理', sort: 2 }
      ],
      stationList: [],
      partTimeStationList: {},
      editingRow: null
    },
    attachTo: container,
    global: { plugins: [ElementPlus] }
  })
}

describe('T-0064 返工 R4：员工编辑弹窗主表职务下拉写回', () => {
  let container: HTMLDivElement

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    vi.restoreAllMocks()
    // 离线桩：弹窗内选人/机构树/流程规则组等接口调用一律走桩，严禁触网
    mockAdapter([])
  })

  afterEach(() => {
    container.remove()
    document.body.innerHTML = ''
  })

  it('新增态选职务：postId 写回、stationId 清空、上报父级并进入提交载荷', async () => {
    const wrapper = mountAddDialog(container)
    await flushPromises()

    // ① 选职务：单向绑定下 onPostChange 必须显式写回 form.postId，否则后续提交丢失所选职务
    const postSelect = selectOfLabel(wrapper, '职务：')
    await postSelect?.vm.$emit('update:modelValue', 11)
    await flushPromises()
    // StaffEditDialog 以（主表固定 undefined, postId）转发给父级
    expect(wrapper.emitted('post-change')?.at(-1)).toEqual([undefined, 11])

    // ② 父级按职务回填岗位下拉后再选岗位
    await wrapper.setProps({
      stationList: [{ stationId: 5, shortName: '总经办', fullName: '总经办', postId: 11, sort: 1 }]
    })
    const stationSelect = selectOfLabel(wrapper, '岗位：')
    await stationSelect?.vm.$emit('update:modelValue', 5)
    await flushPromises()

    // ③ 提交载荷携带真实选中的职务与岗位（证明写回生效而非静默丢弃）
    await clickConfirm()
    expect(submitPayload(wrapper, 0).form.postId).toBe(11)
    expect(submitPayload(wrapper, 0).form.stationId).toBe(5)
    wrapper.unmount()
  })

  it('编辑态初始保留：预载 postId/stationId 原样进入提交载荷，已有岗位不被误清', async () => {
    const wrapper = mount(StaffEditDialog, {
      props: {
        modelValue: true,
        selectedOrgId: '',
        stateList: [],
        dutyList: [],
        stationList: [],
        partTimeStationList: {},
        editingRow: { staffId: 7, staffName: '张三', postId: 3, stationId: 4 }
      },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 编辑预载路径由 StaffEditDialog 直接 emit post-change，不经主表 handler，不得清空已有 stationId
    await clickConfirm()
    expect(submitPayload(wrapper, 0).form.postId).toBe(3)
    expect(submitPayload(wrapper, 0).form.stationId).toBe(4)
    wrapper.unmount()
  })

  it('编辑态主动切换职务：postId 写回新值、stationId 清空并进入提交载荷', async () => {
    const wrapper = mount(StaffEditDialog, {
      props: {
        modelValue: true,
        selectedOrgId: '',
        stateList: [],
        dutyList: [
          { postId: 3, shortName: '职务三', fullName: '职务三', sort: 3 },
          { postId: 5, shortName: '职务五', fullName: '职务五', sort: 5 }
        ],
        stationList: [],
        partTimeStationList: {},
        editingRow: { staffId: 7, staffName: '张三', postId: 3, stationId: 4 }
      },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 编辑打开时 StaffEditDialog 会因预载先 emit 一条 [undefined, 3]，须断言末条而非首条
    const postSelect = selectOfLabel(wrapper, '职务：')
    await postSelect?.vm.$emit('update:modelValue', 5)
    await flushPromises()
    const postChanges = wrapper.emitted('post-change')
    expect(postChanges?.[0]).toEqual([undefined, 3])
    expect(postChanges?.at(-1)).toEqual([undefined, 5])

    // 主动切换后：postId 写回 5（不再卡死旧值 3），stationId 清空（不再残留旧职务下的岗位 4）
    await clickConfirm()
    expect(submitPayload(wrapper, 0).form.postId).toBe(5)
    expect(submitPayload(wrapper, 0).form.stationId).toBe('')
    wrapper.unmount()
  })
})
