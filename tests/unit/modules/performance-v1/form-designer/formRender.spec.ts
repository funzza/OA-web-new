/**
 * T-0037 designer 组 —— 考核表查看（FormRender 只读渲染壳）单元测试
 * 覆盖：默认空 formJson 与旧 FormRender.vue:14 逐键一致、getJson 成功装载
 * （归一 + setGlobalDisabled 整表只读）、空数据/失败按 2s/4s/6s 重试至 3 次
 * 后提示、归一失败走重试链路、视图挂载链路（query 契约 staffId/entId，
 * formId 不读取）。
 * 接口经 vi.spyOn mock，不依赖真实后端（D19）。
 */
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import * as formBuilderApi from '@/api/performance-v1/form-builder'
import scaffold from '../../../flow/dynamic-form/fixtures/kpi-adjustment-v1-scaffold.json'
import {
  makeRenderDefaultDocument,
  useFormRender
} from '@/modules/performance-v1/composables/form-editor/useFormRender'
import FormRenderView from '@/modules/performance-v1/views/FormRenderView.vue'
import { performanceV1Routes } from '@/modules/performance-v1/routes'

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('默认空 formJson（FormRender.vue:14 照抄）', () => {
  it('formConfig 键值与旧默认一致', () => {
    const doc = makeRenderDefaultDocument()
    expect(doc.widgetList).toEqual([])
    expect(doc.formConfig).toEqual({
      modelName: 'formData',
      refName: 'vForm',
      rulesName: 'rules',
      labelWidth: 80,
      labelPosition: 'left',
      size: '',
      labelAlign: 'label-left-align',
      cssCode: '',
      customClass: '',
      functions: '',
      layoutType: 'PC',
      onFormCreated: '',
      onFormMounted: '',
      onFormDataChange: '',
      onFormValidate: ''
    })
  })
})

describe('getJson 装载与只读', () => {
  it('成功：归一装载 + setGlobalDisabled(true)，参数 {staffId, entId}', async () => {
    const getJsonSpy = vi.spyOn(formBuilderApi, 'getJson').mockResolvedValue(scaffold as never)
    const { rendererRef, formJson, loadFormJson } = useFormRender({
      staffId: '101',
      entId: '9'
    })
    const disabledSpy = vi.fn()
    rendererRef.value = { setFormJson: vi.fn(), setGlobalDisabled: disabledSpy }
    await loadFormJson()
    expect(getJsonSpy).toHaveBeenCalledWith({ staffId: '101', entId: '9' })
    expect(formJson.value.widgetList).toHaveLength(1)
    // 归一补齐：static-text schema 缺省
    const first = (formJson.value.widgetList?.[0].rows?.[0].cols?.[0].widgetList?.[0].options ??
      {}) as Record<string, unknown>
    expect(first.preWrap).toBe(true)
    expect(disabledSpy).toHaveBeenCalledWith(true)
    expect(ElMessage.error).not.toHaveBeenCalled()
  })

  it('空数据（后端空字符串）→ 视为失败进入重试', async () => {
    vi.spyOn(formBuilderApi, 'getJson').mockResolvedValue('')
    vi.useFakeTimers()
    const { loadFormJson } = useFormRender({ staffId: '101', entId: '9' })
    const promise = loadFormJson()
    await vi.advanceTimersByTimeAsync(0)
    await vi.advanceTimersByTimeAsync(2000)
    await vi.advanceTimersByTimeAsync(4000)
    await vi.advanceTimersByTimeAsync(6000)
    await promise
    expect(formBuilderApi.getJson).toHaveBeenCalledTimes(4)
    expect(ElMessage.error).toHaveBeenCalledWith('加载表单数据失败，请刷新页面重试')
  })

  it('请求失败 → 同样重试链路（2s/4s/6s，共 4 次）', async () => {
    vi.spyOn(formBuilderApi, 'getJson').mockRejectedValue(new Error('Network Error'))
    vi.useFakeTimers()
    const { loadFormJson } = useFormRender({ staffId: '101', entId: '9' })
    const promise = loadFormJson()
    await vi.advanceTimersByTimeAsync(0)
    await vi.advanceTimersByTimeAsync(2000)
    await vi.advanceTimersByTimeAsync(4000)
    await vi.advanceTimersByTimeAsync(6000)
    await promise
    expect(formBuilderApi.getJson).toHaveBeenCalledTimes(4)
    expect(ElMessage.error).toHaveBeenCalledTimes(1)
  })

  it('中途成功即停止重试', async () => {
    const getJsonSpy = vi.spyOn(formBuilderApi, 'getJson')
    getJsonSpy.mockRejectedValueOnce(new Error('timeout'))
    getJsonSpy.mockRejectedValueOnce(new Error('timeout'))
    getJsonSpy.mockResolvedValue(scaffold as never)
    vi.useFakeTimers()
    const { formJson, loadFormJson } = useFormRender({ staffId: '101', entId: '9' })
    const promise = loadFormJson()
    await vi.advanceTimersByTimeAsync(0)
    await vi.advanceTimersByTimeAsync(2000)
    await vi.advanceTimersByTimeAsync(4000)
    await promise
    expect(getJsonSpy).toHaveBeenCalledTimes(3)
    expect(formJson.value.widgetList).toHaveLength(1)
    expect(ElMessage.error).not.toHaveBeenCalled()
  })

  it('归一失败（非法结构）→ 走重试链路', async () => {
    vi.spyOn(formBuilderApi, 'getJson').mockResolvedValue({ formConfig: {} } as never)
    vi.useFakeTimers()
    const { loadFormJson } = useFormRender({ staffId: '101', entId: '9' })
    const promise = loadFormJson()
    await vi.advanceTimersByTimeAsync(0)
    await vi.advanceTimersByTimeAsync(2000)
    await vi.advanceTimersByTimeAsync(4000)
    await vi.advanceTimersByTimeAsync(6000)
    await promise
    expect(formBuilderApi.getJson).toHaveBeenCalledTimes(4)
    expect(ElMessage.error).toHaveBeenCalledWith('加载表单数据失败，请刷新页面重试')
  })
})

describe('视图挂载（query 契约）', () => {
  it('route.query staffId/entId 传入 getJson，formId 不参与', async () => {
    const getJsonSpy = vi.spyOn(formBuilderApi, 'getJson').mockResolvedValue(scaffold as never)
    const router = createRouter({ history: createMemoryHistory(), routes: performanceV1Routes })
    await router.push('/performance/FormRender?formId=88&staffId=101&entId=9')
    await router.isReady()
    mount(FormRenderView, {
      global: { plugins: [router] }
    })
    await flushPromises()
    expect(getJsonSpy).toHaveBeenCalledWith({ staffId: '101', entId: '9' })
  })

  it('query 缺失时原样传 undefined（axios 丢弃参数，同旧行为）', async () => {
    const getJsonSpy = vi.spyOn(formBuilderApi, 'getJson').mockResolvedValue(scaffold as never)
    const router = createRouter({ history: createMemoryHistory(), routes: performanceV1Routes })
    await router.push('/performance/FormRender')
    await router.isReady()
    mount(FormRenderView, {
      global: { plugins: [router] }
    })
    await flushPromises()
    expect(getJsonSpy).toHaveBeenCalledWith({ staffId: undefined, entId: undefined })
  })
})
