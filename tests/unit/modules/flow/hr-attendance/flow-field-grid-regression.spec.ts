/**
 * T-0053 分片 B：FlowFieldGrid v-model 门禁回归单测（hr-attendance 4 视图）
 *
 * 分层设计（4 视图字段事实已核实：唯一非插槽字段 wfTitle 均为 readonly，
 * 无内置可编辑字段，全部可编辑字段走 slotName 插槽，故不为凑测试改视图字段定义）：
 *   1. 真实 DOM 输入 → composable reactive form 状态（插槽内真实 el-input textarea）
 *   2. 保存载荷生效：DOM 输入值经保存 API 载荷传出（证明输入未被静默丢弃）
 *   3. 门禁接线回归：FlowFieldGrid $emit('change', 'wfTitle', v) → form 同键原地更新
 *      （修复前视图未接 @change 监听，该断言必然失败，构成真正回归网）
 *   4. 门禁零违规自锁：ESLint API 对 4 个 .vue 执行 vue/no-restricted-syntax 检查
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import type { Component } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import { ESLint } from 'eslint'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import AttendanceUnusualView from '@/modules/flow/hr-attendance/views/AttendanceUnusualView.vue'
import OutApplyView from '@/modules/flow/hr-attendance/views/OutApplyView.vue'
import WorkOvertimeView from '@/modules/flow/hr-attendance/views/WorkOvertimeView.vue'
import WorkTravelApplyView from '@/modules/flow/hr-attendance/views/WorkTravelApplyView.vue'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import * as hrAttendanceApi from '@/api/flow/hr-attendance'
import * as tripApi from '@/api/flow/hr-attendance/trip'
import * as outApi from '@/api/flow/hr-attendance/out'
import * as holidayApi from '@/api/flow/holiday'
import * as instApi from '@/api/flow/inst'
import * as orgApi from '@/api/sys/org'
import * as staffApi from '@/api/staff'
import * as modApi from '@/api/flow/mod'
import * as dictApi from '@/api/sys/dict'

const routeQuery: Record<string, string> = {}

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() })
}))

const CREATOR: UserInfo = {
  userId: 101,
  userName: '张三',
  loginCode: 'zhangsan',
  orgId: 10,
  orgName: '技术部',
  staffId: 1001,
  userType: 3
}

/** 本分片门禁范围内的 4 个视图（相对仓库根，供 ESLint API lintFiles 使用） */
const GATE_VIEW_FILES = [
  'src/modules/flow/hr-attendance/views/AttendanceUnusualView.vue',
  'src/modules/flow/hr-attendance/views/OutApplyView.vue',
  'src/modules/flow/hr-attendance/views/WorkOvertimeView.vue',
  'src/modules/flow/hr-attendance/views/WorkTravelApplyView.vue'
]

function mockCommonApis() {
  vi.spyOn(dictApi, 'getDictValuesApi').mockResolvedValue([])
  vi.spyOn(holidayApi, 'getThisYearFestivalsApi').mockResolvedValue([])
  vi.spyOn(holidayApi, 'getThisYearWeekendWorkDaysApi').mockResolvedValue([])
  vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([])
  vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
    list: [],
    total: 0,
    pageNo: 1,
    pageSize: 10,
    pages: 0
  })
  vi.spyOn(instApi, 'getRefundableActApi').mockResolvedValue([])
  vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
    list: [],
    total: 0,
    pageNo: 1,
    pageSize: 10,
    pages: 0
  })
  vi.spyOn(instApi, 'listBidProcApi').mockResolvedValue([])
  vi.spyOn(instApi, 'listProjectProcApi').mockResolvedValue([])
  vi.spyOn(instApi, 'getProcInstDetailApi').mockResolvedValue({
    wfInstId: 10,
    procInstId: 50
  } as never)
  vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
  vi.spyOn(instApi, 'finishTaskApi').mockResolvedValue({ success: true })
  vi.spyOn(instApi, 'cancelProcessApi').mockResolvedValue({ success: true })
  vi.spyOn(instApi, 'recallProcessApi').mockResolvedValue({ success: true })
  vi.spyOn(modApi, 'getProcModDetailApi').mockResolvedValue({} as never)
  vi.spyOn(modApi, 'getProcModDetailByWfIdApi').mockResolvedValue({} as never)
  vi.spyOn(hrAttendanceApi, 'getAttenInfoApi').mockResolvedValue({} as never)
  vi.spyOn(hrAttendanceApi, 'saveAttenApi').mockResolvedValue(10)
  vi.spyOn(hrAttendanceApi, 'submitAttenApi').mockResolvedValue({ success: true })
  vi.spyOn(hrAttendanceApi, 'getOvertimeInfoApi').mockResolvedValue({} as never)
  vi.spyOn(hrAttendanceApi, 'saveOvertimeApi').mockResolvedValue(20)
  vi.spyOn(hrAttendanceApi, 'submitOvertimeApi').mockResolvedValue({ success: true })
  vi.spyOn(tripApi, 'getTripInfoApi').mockResolvedValue({} as never)
  vi.spyOn(tripApi, 'saveTripApi').mockResolvedValue(10)
  vi.spyOn(tripApi, 'submitTripApi').mockResolvedValue({ success: true })
  vi.spyOn(outApi, 'getOutInfoApi').mockResolvedValue({} as never)
  vi.spyOn(outApi, 'saveOutApi').mockResolvedValue(10)
  vi.spyOn(outApi, 'submitOutApi').mockResolvedValue({ success: true })
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  for (const k of Object.keys(routeQuery)) delete routeQuery[k]
  mockCommonApis()
})

/** 新建态挂载（isFormEdit=true，插槽内可编辑控件才会渲染） */
function mountView(comp: Component): VueWrapper {
  useAuthStore().userInfo = CREATOR
  return mount(comp, { global: { plugins: [ElementPlus] } })
}

/** 按按钮文案查找底部动作栏按钮 */
function findBtn(wrapper: VueWrapper, text: string) {
  return wrapper.findAll('button').find((b) => b.text().includes(text))
}

/** 取视图 script setup 暴露的 reactive form（各视图字段类型不同，统一按索引签名断言） */
function formOf(wrapper: VueWrapper): Record<string, unknown> {
  return (wrapper.vm as unknown as { form: Record<string, unknown> }).form
}

/**
 * 门禁接线回归（4 视图共用）：对每个 FlowFieldGrid 逐个 $emit('change', 'wfTitle', v)，
 * 断言 form.wfTitle 被原地更新。修复前视图无 @change 监听，该断言必然失败。
 */
async function expectGateWiring(wrapper: VueWrapper) {
  const grids = wrapper.findAllComponents(FlowFieldGrid)
  expect(grids.length).toBe(2)
  for (const grid of grids) {
    grid.vm.$emit('change', 'wfTitle', '门禁回归值')
  }
  await flushPromises()
  expect(formOf(wrapper).wfTitle).toBe('门禁回归值')
}

/* ------------------------------------------------------------------ */
/* 一、考勤异常申诉 AttendanceUnusualView.vue                            */
/* ------------------------------------------------------------------ */

describe('AttendanceUnusualView.vue 门禁回归（T-0053）', () => {
  it('真实 DOM 输入：插槽内 textarea 写入 form.clockReason', async () => {
    const wrapper = mountView(AttendanceUnusualView)
    await flushPromises()

    const textarea = wrapper.find('.el-textarea__inner')
    expect(textarea.exists()).toBe(true)
    await textarea.setValue('插槽真实输入-未打卡原因')

    expect(formOf(wrapper).clockReason).toBe('插槽真实输入-未打卡原因')
  })

  it('保存载荷生效：clockReason 经 saveAttenApi 的 attenAllege.clockReason 传出', async () => {
    const wrapper = mountView(AttendanceUnusualView)
    await flushPromises()

    const form = formOf(wrapper)
    // 保存前需满足 clockDate → clockType 必填校验（旧 onSave validateForm :521,548）
    form.clockDate = '2026-11-10'
    form.clockType = '1'
    await flushPromises()

    await wrapper.find('.el-textarea__inner').setValue('保存载荷-未打卡原因')
    expect(form.clockReason).toBe('保存载荷-未打卡原因')

    await findBtn(wrapper, '保存')!.trigger('click')
    await flushPromises()

    expect(hrAttendanceApi.saveAttenApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(hrAttendanceApi.saveAttenApi).mock.calls[0][0]
    expect(payload.attenAllege.clockReason).toBe('保存载荷-未打卡原因')
  })

  it('门禁接线回归：FlowFieldGrid change 事件原地写回 form.wfTitle', async () => {
    const wrapper = mountView(AttendanceUnusualView)
    await flushPromises()
    await expectGateWiring(wrapper)
  })
})

/* ------------------------------------------------------------------ */
/* 二、外出申请 OutApplyView.vue                                         */
/* ------------------------------------------------------------------ */

describe('OutApplyView.vue 门禁回归（T-0053）', () => {
  it('真实 DOM 输入：插槽内 textarea 写入 form.outReason', async () => {
    const wrapper = mountView(OutApplyView)
    await flushPromises()

    const textarea = wrapper.find('.el-textarea__inner')
    expect(textarea.exists()).toBe(true)
    await textarea.setValue('插槽真实输入-外出事由')

    expect(formOf(wrapper).outReason).toBe('插槽真实输入-外出事由')
  })

  it('保存载荷生效：outReason 经 saveOutApi 载荷顶层 outReason 传出', async () => {
    const wrapper = mountView(OutApplyView)
    await flushPromises()

    await wrapper.find('.el-textarea__inner').setValue('保存载荷-外出事由')
    expect(formOf(wrapper).outReason).toBe('保存载荷-外出事由')

    await findBtn(wrapper, '保存')!.trigger('click')
    await flushPromises()

    expect(outApi.saveOutApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(outApi.saveOutApi).mock.calls[0][0]
    expect(payload.outReason).toBe('保存载荷-外出事由')
  })

  it('门禁接线回归：FlowFieldGrid change 事件原地写回 form.wfTitle', async () => {
    const wrapper = mountView(OutApplyView)
    await flushPromises()
    await expectGateWiring(wrapper)
  })
})

/* ------------------------------------------------------------------ */
/* 三、加班申请 WorkOvertimeView.vue                                     */
/* ------------------------------------------------------------------ */

describe('WorkOvertimeView.vue 门禁回归（T-0053）', () => {
  it('真实 DOM 输入：插槽内 textarea 写入 form.workReason', async () => {
    const wrapper = mountView(WorkOvertimeView)
    await flushPromises()

    const textarea = wrapper.find('.el-textarea__inner')
    expect(textarea.exists()).toBe(true)
    await textarea.setValue('插槽真实输入-加班事由')

    expect(formOf(wrapper).workReason).toBe('插槽真实输入-加班事由')
  })

  it('保存载荷生效：workReason 经 saveOvertimeApi 的 overtime.workReason 传出', async () => {
    const wrapper = mountView(WorkOvertimeView)
    await flushPromises()

    await wrapper.find('.el-textarea__inner').setValue('保存载荷-加班事由')
    expect(formOf(wrapper).workReason).toBe('保存载荷-加班事由')

    await findBtn(wrapper, '保存')!.trigger('click')
    await flushPromises()

    expect(hrAttendanceApi.saveOvertimeApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(hrAttendanceApi.saveOvertimeApi).mock.calls[0][0]
    expect(payload.overtime.workReason).toBe('保存载荷-加班事由')
  })

  it('门禁接线回归：FlowFieldGrid change 事件原地写回 form.wfTitle', async () => {
    const wrapper = mountView(WorkOvertimeView)
    await flushPromises()
    await expectGateWiring(wrapper)
  })
})

/* ------------------------------------------------------------------ */
/* 四、出差申请 WorkTravelApplyView.vue                                  */
/* ------------------------------------------------------------------ */

describe('WorkTravelApplyView.vue 门禁回归（T-0053）', () => {
  it('真实 DOM 输入：插槽内 textarea 写入 form.tripReason', async () => {
    const wrapper = mountView(WorkTravelApplyView)
    await flushPromises()

    const textarea = wrapper.find('.el-textarea__inner')
    expect(textarea.exists()).toBe(true)
    await textarea.setValue('插槽真实输入-出差事由')

    expect(formOf(wrapper).tripReason).toBe('插槽真实输入-出差事由')
  })

  it('保存载荷生效：tripReason 经 saveTripApi 载荷顶层 tripReason 传出', async () => {
    const wrapper = mountView(WorkTravelApplyView)
    await flushPromises()

    await wrapper.find('.el-textarea__inner').setValue('保存载荷-出差事由')
    expect(formOf(wrapper).tripReason).toBe('保存载荷-出差事由')

    await findBtn(wrapper, '保存')!.trigger('click')
    await flushPromises()

    expect(tripApi.saveTripApi).toHaveBeenCalledTimes(1)
    const payload = vi.mocked(tripApi.saveTripApi).mock.calls[0][0]
    expect(payload.tripReason).toBe('保存载荷-出差事由')
  })

  it('门禁接线回归：FlowFieldGrid change 事件原地写回 form.wfTitle', async () => {
    const wrapper = mountView(WorkTravelApplyView)
    await flushPromises()
    await expectGateWiring(wrapper)
  })
})

/* ------------------------------------------------------------------ */
/* 五、门禁零违规自锁                                                    */
/* ------------------------------------------------------------------ */

describe('门禁零违规自锁：4 视图 vue/no-restricted-syntax', () => {
  it('ESLint API lintFiles 对 4 个视图各 0 命中', async () => {
    const eslint = new ESLint()
    const results = await eslint.lintFiles(GATE_VIEW_FILES)

    expect(results).toHaveLength(4)
    for (const res of results) {
      const hits = res.messages.filter((m) => m.ruleId === 'vue/no-restricted-syntax')
      expect(hits, `${res.filePath} 仍存在 FlowFieldGrid 无参 v-model 违规`).toHaveLength(0)
    }
  }, 60000)

  it('反向对照：无参 v-model 写法必须被命中（证明自锁非空转）', async () => {
    const eslint = new ESLint()
    const badCode = `<template>
  <FlowFieldGrid v-model="form" :fields="fields" :is-form-edit="true" />
</template>
`
    const [res] = await eslint.lintText(badCode, {
      filePath: 'src/modules/flow/hr-attendance/views/GateNegativeControl.vue'
    })
    const hits = res.messages.filter((m) => m.ruleId === 'vue/no-restricted-syntax')
    expect(hits.length).toBeGreaterThan(0)
  }, 60000)
})
