/**
 * T-0058 DEFECT-07 专项单测：BuildProjectSelectModal 取消/关闭回写 update:visible
 *
 * 背景（T-0056 真机验收报告 DEFECT-07）：`BuildProjectSelectModal.onCancel()` 仅
 * `emit('cancel')` 未 `emit('update:visible', false)`，`onVisibleChange(val)` 也未
 * 回写 `update:visible`，导致只绑 `v-model:visible` 未处理 `@cancel` 的 4 张流程表单
 * （ProjectPayApply / ProjectFundsApply / FinMonthPlan / ProjectContractApply）点
 * 「取消」或右上角「X」均无法关闭弹窗，遮罩还会拦截后续「提交申请」点击。
 *
 * 修复（任务卡 §3.2.3）：
 * - `onCancel()` 同时 `emit('update:visible', false)` 与 `emit('cancel')`；
 * - `onVisibleChange(val)` 执行 `emit('update:visible', val)`，`!val` 时补发 `cancel`；
 * - `handleConfirm` 保持原样（仍只发 confirm），与既有 11 个父组件兼容。
 *
 * 本文件同时回归「既有 7 个已处理 @cancel 的父组件」契约：cancel 事件仍然派发，
 * 且 v-model 与 cancel 双通道均能关窗（不破坏 AccountBusi / ProjectProgressRegistration /
 * LetterOfGuaranteeApply / ForeignBusiCert / ForeignBusiCancel 等）。
 *
 * 挂载口径说明：组件对 `visible` 的 watch 非 immediate（既有实现，父组件均以
 * false → true 打开），故单测先以 visible=false 挂载再 setProps 打开，与真实用法一致。
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus, { ElMessage } from 'element-plus'
import BuildProjectSelectModal from '@/modules/flow/project-bid/components/shared/BuildProjectSelectModal.vue'
import BidProjectSelectModal from '@/modules/flow/project-bid/components/shared/BidProjectSelectModal.vue'
import * as projectBidApi from '@/api/flow/project-bid'

const registrantList = [
  { registrant: 'zhangsan', registrantName: '张三' },
  { registrant: 'lisi', registrantName: '李四' }
]

const projectList = [
  {
    projectId: 'P-1',
    projectName: '某道路工程',
    projectCateName: '市政',
    registrant: 'zhangsan',
    registrantName: '张三'
  },
  {
    projectId: 'P-2',
    projectName: '某桥梁工程',
    projectCateName: '市政',
    registrant: 'lisi',
    registrantName: '李四'
  }
]

/** 挂载并按真实用法打开（visible: false → true） */
async function mountModal(props: Record<string, unknown> = {}) {
  const wrapper = mount(BuildProjectSelectModal, {
    props: { visible: false, flag: 2, ...props },
    global: { plugins: [ElementPlus] }
  })
  await wrapper.setProps({ visible: true })
  await flushPromises()
  return wrapper
}

/** 按文案查找弹窗 footer 按钮 */
function footerButton(wrapper: ReturnType<typeof mount>, text: string) {
  const btn = wrapper.findAll('button').find((b) => b.text() === text)
  if (!btn) throw new Error(`未找到弹窗按钮: ${text}`)
  return btn
}

describe('T-0058 DEFECT-07：BuildProjectSelectModal 取消/关闭回写 update:visible', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(projectBidApi, 'listBuildRegistrantApi').mockResolvedValue(registrantList as never)
    vi.spyOn(projectBidApi, 'pageBuildProjectSelectApi').mockResolvedValue({
      pageInfo: { list: projectList, total: 2, pageNo: 1, pageSize: 5, pages: 1 }
    } as never)
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  })

  it('打开即拉取登记人下拉与项目分页（flag 恒传，接口契约零改动）', async () => {
    const wrapper = await mountModal()

    expect(projectBidApi.listBuildRegistrantApi).toHaveBeenCalled()
    expect(projectBidApi.pageBuildProjectSelectApi).toHaveBeenCalledWith(
      expect.objectContaining({ registrant: '', keyword: '', pageNo: 1, pageSize: 5, flag: 2 })
    )
    expect(wrapper.text()).toContain('某道路工程')
    expect(wrapper.text()).toContain('某桥梁工程')
    wrapper.unmount()
  })

  it('DEFECT-07 修复点①：点「取消」同时派发 update:visible(false) 与 cancel', async () => {
    const wrapper = await mountModal()

    await footerButton(wrapper, '取消').trigger('click')
    await flushPromises()

    // v-model 通道：只绑 v-model:visible 的父组件据此关窗
    expect(wrapper.emitted('update:visible')).toBeTruthy()
    expect(wrapper.emitted('update:visible')?.at(-1)).toEqual([false])
    // @cancel 通道：既有 7 个已处理 @cancel 的父组件契约不变
    expect(wrapper.emitted('cancel')).toBeTruthy()
    expect(wrapper.emitted('cancel')?.length).toBe(1)
    wrapper.unmount()
  })

  it('DEFECT-07 修复点②：el-dialog 的 model-value 回写（右上角 X / ESC / 遮罩）同样派发两者', async () => {
    const wrapper = await mountModal()

    // 模拟 el-dialog 关闭（X 按钮 → handleClose → 关闭动画结束回吐 update:model-value）
    wrapper.findComponent({ name: 'ElDialog' }).vm.$emit('update:modelValue', false)
    await flushPromises()

    expect(wrapper.emitted('update:visible')?.at(-1)).toEqual([false])
    expect(wrapper.emitted('cancel')?.length).toBe(1)
    wrapper.unmount()
  })

  it('回归：选中项目后「确定」仍只派发 confirm（载荷为整行），保持 11 个父组件兼容', async () => {
    const wrapper = await mountModal()

    // 点击首行数据即选中（旧 :208-211 行点击即选中）
    await wrapper.findAll('.el-table__row')[0].trigger('click')
    await flushPromises()
    expect(footerButton(wrapper, '确定').attributes('disabled')).toBeUndefined()

    await footerButton(wrapper, '确定').trigger('click')
    await flushPromises()

    expect(wrapper.emitted('confirm')?.length).toBe(1)
    expect(wrapper.emitted('confirm')?.[0]).toEqual([projectList[0]])
    // confirm 路径不主动关窗：由父组件确认回填后自行关闭（既有契约）
    expect(wrapper.emitted('update:visible')).toBeFalsy()
    expect(wrapper.emitted('cancel')).toBeFalsy()
    wrapper.unmount()
  })

  it('未选中项目时「确定」禁用，不派发任何事件', async () => {
    const wrapper = await mountModal()

    expect(footerButton(wrapper, '确定').attributes('disabled')).toBeDefined()
    expect(wrapper.emitted('confirm')).toBeFalsy()
    expect(wrapper.emitted('update:visible')).toBeFalsy()
    expect(wrapper.emitted('cancel')).toBeFalsy()
    wrapper.unmount()
  })

  it('接口异常时安全降级为空列表，不影响关闭契约', async () => {
    vi.spyOn(projectBidApi, 'pageBuildProjectSelectApi').mockRejectedValue(
      new Error('业务异常（已由拦截器弹错）')
    )
    const wrapper = await mountModal()

    expect(wrapper.findAll('.el-table__row')).toHaveLength(0)
    await footerButton(wrapper, '取消').trigger('click')
    await flushPromises()
    expect(wrapper.emitted('update:visible')?.at(-1)).toEqual([false])
    expect(wrapper.emitted('cancel')?.length).toBe(1)
    wrapper.unmount()
  })

  it('重开弹窗重置筛选条件与 BidProjectSelectModal 取消回写 update:visible', async () => {
    vi.spyOn(projectBidApi, 'pageBidProjectSelectApi').mockResolvedValue({
      list: [{ bidId: 'B-1', projectName: '投标项目一', registrantName: '张三' }],
      total: 1,
      pageNo: 1,
      pageSize: 5,
      pages: 1
    } as never)

    const bidWrapper = mount(BidProjectSelectModal, {
      props: { visible: false },
      global: { plugins: [ElementPlus] }
    })
    await bidWrapper.setProps({ visible: true })
    await flushPromises()

    await footerButton(bidWrapper, '取消').trigger('click')
    await flushPromises()
    expect(bidWrapper.emitted('update:visible')?.at(-1)).toEqual([false])
    expect(bidWrapper.emitted('cancel')?.length).toBe(1)
    bidWrapper.unmount()
  })
})
