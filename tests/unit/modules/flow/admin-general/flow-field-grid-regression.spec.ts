/**
 * T-0053 分片 C 回归单测：admin-general 2 视图的 FlowFieldGrid 接线
 * （FinancialInvitationApplyView.vue / StateOutApplyView.vue）
 *
 * 背景（任务卡 §2.1）：FlowFieldGrid.updateFieldValue 以整对象浅拷贝触发
 * update:modelValue，而各流程 composable 返回的 form 为 reactive(...)（非 ref）。
 * 视图模板误写 `<FlowFieldGrid v-model="form">` 时，Vue 3 编译出
 * `$event => (_isRef(form) ? (form.value = $event) : null)`，导致全部内置控件
 * （非自定义插槽）的用户输入被静默丢弃；且 StateOutApplyView 原有的
 * `@change="handleFieldChange"` 只派生 *Name、不写回普通字段，stayPerson /
 * stayNumber / phone / remark 等原本完全没有写回通道。
 *
 * 本文件挂载真实视图 + 真实 FlowFieldGrid（不 stub 任何流程组件），分层锁定：
 * 1. 真实 DOM 输入 → 同一 reactive form 原地更新；
 * 2. 保存载荷（saveFinPayApi / saveStayApi）携带新值；
 * 3. 门禁接线回归：逐个 FlowFieldGrid 派发 change(key, value) 必须原地写回
 *    （修复前视图侧没有任何 @change 监听，该层断言必然失败）；
 * 4. StateOut 联动陷阱：先单键写回再跑 handleFieldChange，*Name 派生值不被覆盖；
 * 5. 门禁零违规自锁：ESLint API 实测两视图 0 处 vue/no-restricted-syntax。
 * mock 骨架完整复用 tests/unit/modules/flow/admin-general/finpay-stay-flows.spec.ts。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import { ESLint } from 'eslint'
import FinancialInvitationApplyView from '@/modules/flow/admin-general/views/FinancialInvitationApplyView.vue'
import StateOutApplyView from '@/modules/flow/admin-general/views/StateOutApplyView.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import * as adminGeneralApi from '@/api/flow/admin-general'
import * as dictApi from '@/api/sys/dict'
import * as instApi from '@/api/flow/inst'
import {
  IN_OUT_STAY_OPTIONS,
  IS_CONTINUE_OPTIONS,
  STAY_SEX_OPTIONS,
  type FinPayFormModel,
  type StayFormModel
} from '@/modules/flow/admin-general/types'

interface FinPayVm {
  form: FinPayFormModel
}

interface StayVm {
  form: StayFormModel
}

const routeQuery: Record<string, string> = {}
const routerBackMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: routerBackMock, push: vi.fn(), replace: vi.fn() })
}))

/** 新建态默认登录用户（触发 isFormEdit = true） */
const applicantUser: UserInfo = {
  userId: 101,
  userName: '张三',
  loginCode: 'zhangsan',
  orgId: 10,
  orgName: '技术部',
  staffId: 1001,
  userType: 3
}

/** 门禁接线回归专用值（与真实输入值区分，便于定位失败层） */
const GATE_VALUE = '门禁回归值'

/** 按 value 取选项 label（联动派生断言不硬编码文案） */
function optionLabel(
  options: ReadonlyArray<{ label: string; value: string | number }>,
  value: unknown
): string {
  return options.find((opt) => String(opt.value) === String(value))?.label ?? ''
}

/** 请款单新建态挂载（含真实 FlowFieldGrid，不 stub 任何流程组件） */
async function mountFinPayView() {
  useAuthStore().userInfo = applicantUser
  const wrapper = mount(FinancialInvitationApplyView, { global: { plugins: [ElementPlus] } })
  await flushPromises()
  return wrapper
}

/** 入退宿新建态挂载（含真实 FlowFieldGrid，不 stub 任何流程组件） */
async function mountStayView() {
  useAuthStore().userInfo = applicantUser
  const wrapper = mount(StateOutApplyView, { global: { plugins: [ElementPlus] } })
  await flushPromises()
  return wrapper
}

describe('FinancialInvitationApplyView 内置控件写回回归 (T-0053)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]

    // 与 finpay-stay-flows.spec.ts 一致的 API mock 骨架
    vi.spyOn(dictApi, 'getDictValuesApi').mockResolvedValue([
      { keyValue: '1', valueName: '备案A' },
      { keyValue: '2', valueName: '备案B' }
    ])
    vi.spyOn(adminGeneralApi, 'getFinPayInfoApi').mockResolvedValue({
      wfBaseMsg: {},
      finPay: {},
      attachs: []
    })
    vi.spyOn(adminGeneralApi, 'saveFinPayApi').mockResolvedValue(10)
    vi.spyOn(adminGeneralApi, 'submitFinPayApi').mockResolvedValue({ success: true })
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
  })

  it('回归层 1：真实 DOM 输入（transferAmount / outAccount / outBank）写回同一 reactive form', async () => {
    const wrapper = await mountFinPayView()
    const vm = wrapper.vm as unknown as FinPayVm
    const formRefBefore = vm.form

    // 定位口径：Element Plus 的 el-input 把 :id 只落在 <label for>，故按
    // placeholder 定位真实内层控件（transferAmount 未配 placeholder，
    // 回退 FlowFieldGrid 默认「请输入累计付款金额(万元)」）
    await wrapper.find('input[placeholder="请输入累计付款金额(万元)"]').setValue('123')
    await wrapper.find('input[placeholder="请输入账号"]').setValue('622200001112222')
    await wrapper.find('textarea[placeholder="请输入转出开户行"]').setValue('中国银行某某分行')
    await flushPromises()

    // 修复前：v-model 编译为 _isRef(form) ? ... : null，三个断言全部失败
    expect(vm.form.transferAmount).toBe('123')
    expect(vm.form.outAccount).toBe('622200001112222')
    expect(vm.form.outBank).toBe('中国银行某某分行')
    // 原地写回：仍是同一个 reactive 实例，未被整体替换
    expect(vm.form).toBe(formRefBefore)
  })

  it('回归层 2：保存载荷携带新值（saveFinPayApi 的 payload.finPay.*）', async () => {
    const wrapper = await mountFinPayView()

    await wrapper.find('input[placeholder="请注意，现单位已改为“元”！"]').setValue('1000')
    await wrapper.find('input[placeholder="请输入累计付款金额(万元)"]').setValue('123')
    await wrapper.find('input[placeholder="请输入账号"]').setValue('622200001112222')
    await wrapper.find('textarea[placeholder="请输入转出开户行"]').setValue('中国银行某某分行')
    await flushPromises()

    // LI-080：草稿保存强校申请金额非空且为有效数字后才发请求
    const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))
    expect(saveBtn).toBeDefined()
    await saveBtn!.trigger('click')
    await flushPromises()

    expect(adminGeneralApi.saveFinPayApi).toHaveBeenCalledTimes(1)
    // 键路径依据 finPayStayPure.buildFinPayPayload：{ finPay, attachs, wfBaseMsg }
    const payload = vi.mocked(adminGeneralApi.saveFinPayApi).mock.calls[0][0]
    expect(payload.finPay.transferAmount).toBe('123')
    expect(payload.finPay.outAccount).toBe('622200001112222')
    expect(payload.finPay.outBank).toBe('中国银行某某分行')
  })

  it('回归层 3：三张 FlowFieldGrid 的 change 均单键原地写回（门禁接线）', async () => {
    const wrapper = await mountFinPayView()
    const vm = wrapper.vm as unknown as FinPayVm
    const formRefBefore = vm.form

    const grids = wrapper.findAllComponents(FlowFieldGrid)
    expect(grids.length).toBe(3)
    // 逐张派发 change(key, value)：首张 baseFields 全只读，取未参与联想的 applyDate
    // 仅验证接线存在；后两张取内置可编辑控件键（number / textarea）
    const gateKeys = ['applyDate', 'depositDisplay', 'outAccount']
    grids.forEach((grid, index) => {
      grid.vm.$emit('change', gateKeys[index], GATE_VALUE)
    })
    await flushPromises()

    expect(vm.form.applyDate).toBe(GATE_VALUE)
    expect(vm.form.depositDisplay).toBe(GATE_VALUE)
    expect(vm.form.outAccount).toBe(GATE_VALUE)
    expect(vm.form).toBe(formRefBefore)
  })
})

describe('StateOutApplyView 内置控件写回与联动回归 (T-0053)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]

    vi.spyOn(adminGeneralApi, 'getStayInfoApi').mockResolvedValue({
      wfBaseMsg: {},
      stay: {},
      fileInfos: []
    })
    vi.spyOn(adminGeneralApi, 'saveStayApi').mockResolvedValue(20)
    vi.spyOn(adminGeneralApi, 'submitStayApi').mockResolvedValue({ success: true })
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
  })

  it('回归层 1：真实 DOM 输入（stayPerson / phone / remark）写回同一 reactive form', async () => {
    const wrapper = await mountStayView()
    const vm = wrapper.vm as unknown as StayVm
    const formRefBefore = vm.form

    // 定位口径同请款单：按 placeholder 定位真实内层控件（未配 placeholder 的
    // stayPerson / phone 回退默认「请输入入住人」「请输入联系方式」）
    await wrapper.find('input[placeholder="请输入入住人"]').setValue('赵六')
    await wrapper.find('input[placeholder="请输入联系方式"]').setValue('13800000000')
    await wrapper.find('textarea[placeholder="请输入入退宿说明"]').setValue('长期入住')
    await flushPromises()

    // 修复前：普通字段完全没有写回通道（旧 @change 只做联动派生），三个断言全部失败
    expect(vm.form.stayPerson).toBe('赵六')
    expect(vm.form.phone).toBe('13800000000')
    expect(vm.form.remark).toBe('长期入住')
    expect(vm.form).toBe(formRefBefore)
  })

  it('回归层 2：保存载荷携带新值（saveStayApi 的 payload.stay.*）', async () => {
    const wrapper = await mountStayView()

    await wrapper.find('input[placeholder="请输入入住人"]').setValue('赵六')
    await wrapper.find('input[placeholder="请输入联系方式"]').setValue('13800000000')
    await wrapper.find('textarea[placeholder="请输入入退宿说明"]').setValue('长期入住')
    await flushPromises()

    // 旧系统保存不跑字段校验，直接点保存按钮
    const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))
    expect(saveBtn).toBeDefined()
    await saveBtn!.trigger('click')
    await flushPromises()

    expect(adminGeneralApi.saveStayApi).toHaveBeenCalledTimes(1)
    // 键路径依据 finPayStayPure.buildStayPayload：{ stay, wfBaseMsg, fileInfos }
    const payload = vi.mocked(adminGeneralApi.saveStayApi).mock.calls[0][0]
    expect(payload.stay.stayPerson).toBe('赵六')
    expect(payload.stay.phone).toBe('13800000000')
    expect(payload.stay.remark).toBe('长期入住')
  })

  it('回归层 3：两张 FlowFieldGrid 的 change 均单键原地写回（门禁接线）', async () => {
    const wrapper = await mountStayView()
    const vm = wrapper.vm as unknown as StayVm
    const formRefBefore = vm.form

    const grids = wrapper.findAllComponents(FlowFieldGrid)
    expect(grids.length).toBe(2)
    // 首张 baseFields 全只读，取未参与联想的 orgName 仅验证接线存在；
    // 第二张取内置可编辑文本控件键 phone（修复前无写回通道）
    const gateKeys = ['orgName', 'phone']
    grids.forEach((grid, index) => {
      grid.vm.$emit('change', gateKeys[index], GATE_VALUE)
    })
    await flushPromises()

    expect(vm.form.orgName).toBe(GATE_VALUE)
    expect(vm.form.phone).toBe(GATE_VALUE)
    expect(vm.form).toBe(formRefBefore)
  })

  it('回归层 4：联动陷阱——sex / inOutStay / isContinue 先写回再派生 *Name', async () => {
    const wrapper = await mountStayView()
    const vm = wrapper.vm as unknown as StayVm
    // 第二张 FlowFieldGrid 为入退宿信息字段（首张为流程基础信息）
    const grid = wrapper.findAllComponents(FlowFieldGrid)[1]

    grid.vm.$emit('change', 'sex', '1')
    await flushPromises()
    // 单键写回与联动派生同时生效，且联动键值本身不被旧快照覆盖
    expect(vm.form.sex).toBe('1')
    expect(vm.form.sexName).toBe(optionLabel(STAY_SEX_OPTIONS, '1'))

    grid.vm.$emit('change', 'inOutStay', '0')
    await flushPromises()
    expect(vm.form.inOutStay).toBe('0')
    expect(vm.form.inOutStayName).toBe(optionLabel(IN_OUT_STAY_OPTIONS, '0'))

    grid.vm.$emit('change', 'isContinue', '1')
    await flushPromises()
    expect(vm.form.isContinue).toBe('1')
    expect(vm.form.isContinueName).toBe(optionLabel(IS_CONTINUE_OPTIONS, '1'))
  })

  it('回归层 4：普通字段写回通道补齐——stayPerson 经 change 原地写回', async () => {
    const wrapper = await mountStayView()
    const vm = wrapper.vm as unknown as StayVm
    const grid = wrapper.findAllComponents(FlowFieldGrid)[1]

    grid.vm.$emit('change', 'stayPerson', '赵六')
    await flushPromises()

    expect(vm.form.stayPerson).toBe('赵六')
  })
})

describe('门禁零违规自锁：ESLint API 实测两视图 (T-0053 分片 C)', () => {
  it('FinancialInvitationApplyView.vue 与 StateOutApplyView.vue 均 0 处 vue/no-restricted-syntax', async () => {
    const eslint = new ESLint()
    const results = await eslint.lintFiles([
      'src/modules/flow/admin-general/views/FinancialInvitationApplyView.vue',
      'src/modules/flow/admin-general/views/StateOutApplyView.vue'
    ])
    expect(results).toHaveLength(2)

    for (const res of results) {
      // 只按 ruleId 过滤，避免被仓库基线 25 个无关 warning 干扰
      const gateHits = res.messages.filter((m) => m.ruleId === 'vue/no-restricted-syntax')
      expect(gateHits, `${res.filePath} 仍命中 FlowFieldGrid 无参 v-model 门禁`).toHaveLength(0)
      // 自锁：两文件不得残留任何 error 级消息
      const errors = res.messages.filter((m) => m.severity === 2)
      expect(errors, `${res.filePath} 残留 error 级消息`).toHaveLength(0)
    }
  }, 60000)
})
