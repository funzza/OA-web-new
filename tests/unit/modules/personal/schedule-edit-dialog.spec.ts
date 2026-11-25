/**
 * 个人日程新增/修改弹窗单元测试（ScheduleEditDialog.vue）
 * 覆盖（LI-068 / 铁律②④⑤）：
 * - 弹窗 teleport 挂载 document.body（移除 appendToBody: false 后 wrapper 内查不到内容，
 *   全部断言改面向 document.body / 组件实例）
 * - 新增/修改两种模式的动态标题切换
 * - 起止时间回填保留完整 YYYY-MM-DD HH:mm:ss，不截断时分秒
 * - 起止时间倒置拦截提交
 * - save/update 接口分发与载荷（执行人、importance 空串回落）
 * - 重开弹窗 createInitialForm() 全量重置，不残留上一条记录主键与字段
 */

import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import ScheduleEditDialog from '@/modules/personal/components/ScheduleEditDialog.vue'
import type { PersonalScheduleForm } from '@/modules/personal/types'
import * as homeApi from '@/api/home'
import * as dictApi from '@/api/sys/dict'
import { useAuthStore } from '@/stores/auth'
import { createOaEmptyResultMock, mockElMessage } from '../../../helpers'

/** 组件内部实例的最小形状（用于 teleport 后经 DOM 元素反查组件实例） */
interface VueComponentLike {
  type?: { name?: string }
  parent?: VueComponentLike | null
  emit?: (event: string, ...args: unknown[]) => void
}

function isVueComponentLike(value: unknown): value is VueComponentLike {
  return typeof value === 'object' && value !== null
}

/** 经 DOM 元素向上查找目标组件实例（teleport 后 VTU 的 wrapper 组件查询不可达） */
function findBodyComponentInstance(rootEl: Element, componentName: string): VueComponentLike {
  const rawParent: unknown = Reflect.get(rootEl, '__vueParentComponent')
  let instance: VueComponentLike | null = isVueComponentLike(rawParent) ? rawParent : null
  while (instance) {
    if (instance.type?.name === componentName) return instance
    instance = instance.parent ?? null
  }
  throw new Error(`弹窗内未找到 ${componentName} 组件实例`)
}

describe('ScheduleEditDialog.vue 日程弹窗（teleport 挂载 document.body，铁律②）', () => {
  let wrappers: VueWrapper[] = []

  /** teleport 后的弹窗根节点：内容在 document.body，wrapper 内查不到 */
  function bodyDialog(): Element | null {
    return document.body.querySelector('.el-dialog')
  }

  /** OaDialog 自定义 header 插槽内的标题 */
  function bodyDialogTitle(): string {
    return (document.body.querySelector('.oa-dialog-heading h2')?.textContent || '').trim()
  }

  /** OaDialog 自定义 footer 插槽内的按钮（取消 / 确定） */
  function bodyDialogButtons(): HTMLButtonElement[] {
    return Array.from(document.body.querySelectorAll('.oa-dialog-footer button'))
  }

  /** 弹窗体内标题输入框（按 placeholder 定位，避免依赖 DOM 顺序） */
  function bodyTitleInput(): HTMLInputElement {
    const input = document.body.querySelector<HTMLInputElement>(
      '.el-dialog__body input[placeholder="请输入日程标题"]'
    )
    if (!input) throw new Error('未找到日程标题输入框')
    return input
  }

  /** 弹窗体内内容多行输入框 */
  function bodyRecordTextarea(): HTMLTextAreaElement {
    const textarea = document.body.querySelector<HTMLTextAreaElement>(
      '.el-dialog__body textarea[placeholder="请输入日程内容"]'
    )
    if (!textarea) throw new Error('未找到日程内容输入框')
    return textarea
  }

  /** 弹窗体内的日期选择器根元素（顺序：开始、结束） */
  function bodyDateEditors(): Element[] {
    return Array.from(document.body.querySelectorAll('.el-dialog__body .el-date-editor'))
  }

  /** 弹窗体内的日程类型下拉根元素 */
  function bodySelect(): Element {
    const select = document.body.querySelector('.el-dialog__body .el-select')
    if (!select) throw new Error('未找到日程类型下拉')
    return select
  }

  /** 原生输入框赋值并派发 input 事件（el-input 的 @input 链路） */
  function setNativeValue(el: HTMLInputElement | HTMLTextAreaElement, value: string): void {
    el.value = value
    el.dispatchEvent(new Event('input', { bubbles: true }))
  }

  /** 经组件实例触发 update:modelValue（等价于旧 wrapper.vm.$emit 方案） */
  function emitModelUpdate(rootEl: Element, componentName: string, value: unknown): void {
    const instance = findBodyComponentInstance(rootEl, componentName)
    instance.emit?.('update:modelValue', value)
  }

  /** 点击弹窗 footer 的确定按钮 */
  async function clickConfirm(): Promise<void> {
    const confirmBtn = bodyDialogButtons().find((b) => b.textContent?.includes('确定'))
    if (!confirmBtn) throw new Error('未找到确定按钮')
    confirmBtn.click()
    await flushPromises()
  }

  function mountDialog(props: {
    modelValue: boolean
    editData?: Partial<PersonalScheduleForm> | null
  }): VueWrapper {
    const wrapper = mount(ScheduleEditDialog, {
      props,
      global: { plugins: [ElementPlus] },
      attachTo: document.body
    })
    wrappers.push(wrapper)
    return wrapper
  }

  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    document.body.innerHTML = ''
    mockElMessage()

    vi.spyOn(homeApi, 'saveScheduleApi').mockResolvedValue(1)
    vi.spyOn(homeApi, 'updateScheduleApi').mockResolvedValue(createOaEmptyResultMock())
    vi.spyOn(dictApi, 'getCustomDictValByKeyCodeApi').mockResolvedValue([
      { keyValue: '1', valueName: '会议' },
      { keyValue: '2', valueName: '外勤' }
    ])
  })

  afterEach(() => {
    wrappers.forEach((wrapper) => wrapper.unmount())
    wrappers = []
    document.body.innerHTML = ''
  })

  it('新增模式：弹窗 teleport 挂载 document.body 且标题为「新增日程」', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = { userId: 777, userName: '当前员工', loginCode: 'worker' }

    const wrapper = mountDialog({ modelValue: true, editData: null })
    await flushPromises()

    // 铁律②：内容挂到 document.body，wrapper 作用域内查不到弹窗 DOM
    expect(wrapper.find('.el-dialog').exists()).toBe(false)
    expect(bodyDialog()).not.toBeNull()
    expect(bodyDialogTitle()).toBe('新增日程')

    // W3-01 P2-1 & T-0086：起止时间选择器通过全局工具类 oa-w-full 满宽对齐，清零静态内联 style
    const editors = bodyDateEditors() as HTMLElement[]
    expect(editors).toHaveLength(2)
    editors.forEach((editor) => {
      expect(editor.classList.contains('oa-w-full')).toBe(true)
      expect(editor.getAttribute('style')).toBeNull()
    })
  })

  it('修改模式：标题动态切换且起止时间完整回填时分秒不截断 (LI-068)', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = { userId: 777, userName: '当前员工', loginCode: 'worker' }

    mountDialog({
      modelValue: true,
      editData: {
        schId: 88,
        schTitle: '已有日程',
        schRecord: '内容A',
        startTime: '2026-11-05 14:15:20',
        endTime: '2026-11-05 16:30:40',
        schType: '2',
        schToUserName: '张三'
      }
    })
    await flushPromises()

    expect(bodyDialogTitle()).toBe('修改日程')

    // 日期选择器输入框展示完整 YYYY-MM-DD HH:mm:ss，未被截断为 YYYY-MM-DD
    const editors = bodyDateEditors()
    expect(editors).toHaveLength(2)
    const startInput = editors[0].querySelector('input') as HTMLInputElement | null
    const endInput = editors[1].querySelector('input') as HTMLInputElement | null
    expect(startInput?.value).toBe('2026-11-05 14:15:20')
    expect(endInput?.value).toBe('2026-11-05 16:30:40')
  })

  it('新增模式提交：必填齐备后调用 saveScheduleApi 且载荷带回执行人与 importance 默认值', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = { userId: 777, userName: '当前员工', loginCode: 'worker' }
    const saveSpy = vi.spyOn(homeApi, 'saveScheduleApi')
    const updateSpy = vi.spyOn(homeApi, 'updateScheduleApi')

    mountDialog({ modelValue: true, editData: null })
    await flushPromises()

    // 标题与内容走原生 input 事件
    setNativeValue(bodyTitleInput(), '新日程任务')
    setNativeValue(bodyRecordTextarea(), '整理文档')

    // 起止时间与日程类型经组件实例触发（teleport 后 VTU 组件查询不可达）
    const editors = bodyDateEditors()
    emitModelUpdate(editors[0], 'ElDatePicker', '2026-11-05 10:00:00')
    emitModelUpdate(editors[1], 'ElDatePicker', '2026-11-05 12:00:00')
    emitModelUpdate(bodySelect(), 'ElSelect', '1')
    await flushPromises()

    await clickConfirm()

    expect(saveSpy).toHaveBeenCalledTimes(1)
    expect(updateSpy).not.toHaveBeenCalled()
    const payload = saveSpy.mock.calls[0][0]
    expect(payload.schId).toBeUndefined()
    expect(payload.schTitle).toBe('新日程任务')
    expect(payload.schRecord).toBe('整理文档')
    expect(payload.startTime).toBe(new Date('2026-11-05 10:00:00').getTime())
    expect(payload.endTime).toBe(new Date('2026-11-05 12:00:00').getTime())
    expect(payload.schType).toBe('1')
    expect(payload.importance).toBe(1)
    expect(payload.schToUser).toBe(777)
    expect(payload.schToUserName).toBe('当前员工')
  })

  it('修改模式提交：调用 updateScheduleApi 并携带 schId', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = { userId: 777, userName: '当前员工', loginCode: 'worker' }
    const updateSpy = vi.spyOn(homeApi, 'updateScheduleApi')
    const saveSpy = vi.spyOn(homeApi, 'saveScheduleApi')

    mountDialog({
      modelValue: true,
      editData: {
        schId: 88,
        schTitle: '已有日程',
        schRecord: '内容A',
        startTime: '2026-11-05 14:15:20',
        endTime: '2026-11-05 16:30:40',
        schType: '2',
        schToUserName: '张三'
      }
    })
    await flushPromises()

    await clickConfirm()

    expect(updateSpy).toHaveBeenCalledTimes(1)
    expect(saveSpy).not.toHaveBeenCalled()
    const payload = updateSpy.mock.calls[0][0]
    expect(payload.schId).toBe(88)
    expect(payload.startTime).toBe(new Date('2026-11-05 14:15:20').getTime())
    expect(payload.endTime).toBe(new Date('2026-11-05 16:30:40').getTime())
    // importance 缺失时（后端 null 序列化为 ""）必须回落默认值 1（铁律④）
    expect(payload.importance).toBe(1)
  })

  it('开始时间晚于结束时间：拦截提交且两个保存接口均不调用', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = { userId: 777, userName: '当前员工', loginCode: 'worker' }
    const saveSpy = vi.spyOn(homeApi, 'saveScheduleApi')
    const updateSpy = vi.spyOn(homeApi, 'updateScheduleApi')
    const { warning: warningSpy } = mockElMessage()

    mountDialog({ modelValue: true, editData: null })
    await flushPromises()

    setNativeValue(bodyTitleInput(), '倒置日程')
    setNativeValue(bodyRecordTextarea(), '时间倒置')

    const editors = bodyDateEditors()
    emitModelUpdate(editors[0], 'ElDatePicker', '2026-11-05 12:00:00')
    emitModelUpdate(editors[1], 'ElDatePicker', '2026-11-05 10:00:00')
    emitModelUpdate(bodySelect(), 'ElSelect', '1')
    await flushPromises()

    await clickConfirm()

    expect(warningSpy).toHaveBeenCalledWith('开始时间不能晚于结束时间')
    expect(saveSpy).not.toHaveBeenCalled()
    expect(updateSpy).not.toHaveBeenCalled()
  })

  it('重开弹窗全量重置：新增态不残留上一条编辑记录的主键与字段 (铁律⑤)', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = { userId: 777, userName: '当前员工', loginCode: 'worker' }
    const saveSpy = vi.spyOn(homeApi, 'saveScheduleApi')
    const updateSpy = vi.spyOn(homeApi, 'updateScheduleApi')

    const wrapper = mountDialog({
      modelValue: true,
      editData: {
        schId: 88,
        schTitle: '已有日程',
        schRecord: '内容A',
        startTime: '2026-11-05 14:15:20',
        endTime: '2026-11-05 16:30:40',
        schType: '2'
      }
    })
    await flushPromises()
    expect(bodyDialogTitle()).toBe('修改日程')

    // 关闭后切回新增态重新打开（等待离场过渡结束，避免残留旧弹窗节点）
    await wrapper.setProps({ modelValue: false })
    await flushPromises()
    await new Promise((resolve) => setTimeout(resolve, 60))
    await wrapper.setProps({ modelValue: true, editData: null })
    await flushPromises()

    // 标题回到新增态
    expect(bodyDialogTitle()).toBe('新增日程')
    // 标题、内容、起止时间全部清空，不残留上一条编辑记录
    expect(bodyTitleInput().value).toBe('')
    expect(bodyRecordTextarea().value).toBe('')
    const editors = bodyDateEditors()
    expect((editors[0].querySelector('input') as HTMLInputElement).value).toBe('')
    expect((editors[1].querySelector('input') as HTMLInputElement).value).toBe('')
    // 日程类型回落未选择（展示占位符），不残留编辑记录的「外勤」
    const placeholder = document.body.querySelector('.el-dialog__body .el-select__placeholder')
    expect(placeholder?.textContent?.trim()).toBe('请选择日程类型')
    // 执行人回填当前登录用户（旧 ScheduleEdit.vue:180-181），不残留上一条记录执行人
    // 日期选择器输入框同样带 readonly，故以 disabled 精确定位执行人输入框
    const executorInput = document.body.querySelector<HTMLInputElement>(
      '.el-dialog__body input[disabled]'
    )
    expect(executorInput?.value).toBe('当前员工')

    // 重开后走新增分发：补齐必填项提交，载荷不得携带上一条记录的 schId 与旧值
    setNativeValue(bodyTitleInput(), '重置后新日程')
    setNativeValue(bodyRecordTextarea(), '全新内容')
    emitModelUpdate(editors[0], 'ElDatePicker', '2026-12-01 09:00:00')
    emitModelUpdate(editors[1], 'ElDatePicker', '2026-12-01 10:00:00')
    emitModelUpdate(bodySelect(), 'ElSelect', '1')
    await flushPromises()
    await clickConfirm()

    expect(saveSpy).toHaveBeenCalledTimes(1)
    expect(updateSpy).not.toHaveBeenCalled()
    const payload = saveSpy.mock.calls[0][0]
    expect(payload.schId).toBeUndefined()
    expect(payload.schTitle).toBe('重置后新日程')
    expect(payload.schRecord).toBe('全新内容')
    expect(payload.startTime).toBe(new Date('2026-12-01 09:00:00').getTime())
  })
})
