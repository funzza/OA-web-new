import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import NotLoginPreviewView from '@/app/views/NotLoginPreviewView.vue'
import { httpClient } from '@/core/http'
import { openProtectedFilePreview } from '@/core/platform/file'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import ElementPlus, { ElMessage } from 'element-plus'
import { createRouter, createMemoryHistory } from 'vue-router'

// 平台受保护文件通道部分打桩（保留其余真实导出，防桶依赖断裂）：
// 页面层单测只验证一次性授权下载的参数编排，不触发真实 Blob 另存实现
vi.mock('@/core/platform/file', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/core/platform/file')>()
  return {
    ...actual,
    openProtectedFilePreview: vi.fn()
  }
})

describe('免登文件授权下载页 NotLoginPreviewView 验证 (not-login-preview.spec.ts)', () => {
  let router: ReturnType<typeof createRouter>
  const previewSpy = vi.mocked(openProtectedFilePreview)

  beforeEach(() => {
    vi.restoreAllMocks()
    previewSpy.mockReset()
    previewSpy.mockResolvedValue(undefined)
    vi.useFakeTimers()

    router = createRouter({
      history: createMemoryHistory(),
      routes: [
        {
          path: '/notLoginOnlineFilePreview/Index',
          component: NotLoginPreviewView
        }
      ]
    })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('表单必填校验：姓名为空时阻断提交并给出错误提示', async () => {
    const errorSpy = vi.spyOn(ElMessage, 'error')
    let apiCalled = false

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      apiCalled = true
      return {
        data: { code: 0, msg: 'ok', data: 999 },
        status: 200,
        statusText: 'OK',
        headers: {},
        config
      } as AxiosResponse
    }

    router.push('/notLoginOnlineFilePreview/Index?fileId=808&fileName=test.pdf')
    await router.isReady()

    const wrapper = mount(NotLoginPreviewView, {
      global: { plugins: [ElementPlus, router] }
    })

    await flushPromises()

    // 点击下载文件按钮（姓名为空）
    const downloadBtn = wrapper.find('.download-submit-btn')
    await downloadBtn.trigger('click')
    await flushPromises()

    expect(errorSpy).toHaveBeenCalledWith('请按要求填写姓名、申请理由等信息！')
    expect(apiCalled).toBe(false)
  })

  it('轮询分支 1（授权通过）：提示成功并在延迟后经平台通道触发一次性授权下载 (D15 / T-0082 收口)', async () => {
    const successSpy = vi.spyOn(ElMessage, 'success')
    const windowOpenSpy = vi.spyOn(window, 'open').mockImplementation(() => null)

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if (config.url?.includes('/fileAccess/requestFileAccess')) {
        return {
          data: { code: 0, msg: 'ok', data: 12345 },
          status: 200,
          statusText: 'OK',
          headers: {},
          config
        } as AxiosResponse
      }

      if (config.url?.includes('/fileAccess/getResult')) {
        return {
          data: { code: 0, msg: 'ok', data: 1 }, // 1: 授权通过
          status: 200,
          statusText: 'OK',
          headers: {},
          config
        } as AxiosResponse
      }

      return {
        data: { code: 0, msg: 'ok', data: null },
        status: 200,
        statusText: 'OK',
        headers: {},
        config
      } as AxiosResponse
    }

    router.push('/notLoginOnlineFilePreview/Index?fileId=909&fileName=secret.docx')
    await router.isReady()

    const wrapper = mount(NotLoginPreviewView, {
      global: { plugins: [ElementPlus, router] }
    })

    await flushPromises()

    // 填写姓名并提交
    const inputs = wrapper.findAllComponents({ name: 'ElInput' })
    // inputs[1] 为姓名
    inputs[1].vm.$emit('update:modelValue', '王工程')
    await flushPromises()

    await wrapper.find('.download-submit-btn').trigger('click')
    await flushPromises()

    expect(wrapper.find('.wait-alert').exists()).toBe(true)

    // 推进 3000ms 触发轮询
    await vi.advanceTimersByTimeAsync(3000)
    await flushPromises()

    expect(successSpy).toHaveBeenCalledWith(
      '恭喜！已获得管理员授权，正在为您跳转文件下载，请勿关闭页面！'
    )

    // 延迟下载动作尚未触发（保持 2.5s 延迟语义）
    expect(previewSpy).not.toHaveBeenCalled()

    // 推进下载延迟定时器：经平台一次性授权下载通道（后端 isExecuted 一次性语义）
    await vi.advanceTimersByTimeAsync(3000)
    await flushPromises()

    expect(previewSpy).toHaveBeenCalledTimes(1)
    expect(previewSpy).toHaveBeenCalledWith({
      fileId: '909',
      fileName: 'secret.docx',
      mode: 'authorized-download',
      reqId: 12345
    })

    // T-0082 收口断言：严禁残留裸 window.open 直跳下载地址
    expect(windowOpenSpy).not.toHaveBeenCalled()

    // 终态已重置
    expect(wrapper.find('.wait-alert').exists()).toBe(false)
  })

  it('授权下载失败分支：捕获异常弹出 ElMessage.error、无未捕获拒绝且重置页面状态（T-0082 遗留修补 #1）', async () => {
    const errorSpy = vi.spyOn(ElMessage, 'error')
    const unhandledSpy = vi.fn()
    process.on('unhandledRejection', unhandledSpy)

    try {
      httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
        if (config.url?.includes('/fileAccess/requestFileAccess')) {
          return {
            data: { code: 0, msg: 'ok', data: 54321 },
            status: 200,
            statusText: 'OK',
            headers: {},
            config
          } as AxiosResponse
        }
        if (config.url?.includes('/fileAccess/getResult')) {
          return {
            data: { code: 0, msg: 'ok', data: 1 },
            status: 200,
            statusText: 'OK',
            headers: {},
            config
          } as AxiosResponse
        }
        return {
          data: { code: 0, msg: 'ok', data: null },
          status: 200,
          statusText: 'OK',
          headers: {},
          config
        } as AxiosResponse
      }

      router.push('/notLoginOnlineFilePreview/Index?fileId=910&fileName=fail.docx')
      await router.isReady()

      const wrapper = mount(NotLoginPreviewView, {
        global: { plugins: [ElementPlus, router] }
      })
      await flushPromises()

      // 1. 具体错误消息透出
      previewSpy.mockRejectedValueOnce(new Error('授权凭据已失效'))
      const inputs = wrapper.findAllComponents({ name: 'ElInput' })
      inputs[1].vm.$emit('update:modelValue', '张工')
      await wrapper.find('.download-submit-btn').trigger('click')
      await flushPromises()
      expect(wrapper.find('.wait-alert').exists()).toBe(true)

      await vi.advanceTimersByTimeAsync(3000)
      await flushPromises()
      await vi.advanceTimersByTimeAsync(2500)
      await flushPromises()

      expect(errorSpy).toHaveBeenCalledWith('授权凭据已失效')
      expect(wrapper.find('.wait-alert').exists()).toBe(false)
      expect(wrapper.find('.download-submit-btn').attributes('disabled')).toBeUndefined()

      // 2. 非 Error 异常走默认兜底文案
      errorSpy.mockClear()
      previewSpy.mockRejectedValueOnce('unknown-failure')
      inputs[1].vm.$emit('update:modelValue', '张工')
      await wrapper.find('.download-submit-btn').trigger('click')
      await flushPromises()
      await vi.advanceTimersByTimeAsync(3000)
      await flushPromises()
      await vi.advanceTimersByTimeAsync(2500)
      await flushPromises()

      expect(errorSpy).toHaveBeenCalledWith('文件下载失败，请稍后重试')
      expect(wrapper.find('.wait-alert').exists()).toBe(false)

      // 3. ERR_CANCELED 静默忽略不弹错，仍正常 reset()
      errorSpy.mockClear()
      previewSpy.mockRejectedValueOnce(
        Object.assign(new Error('canceled'), { code: 'ERR_CANCELED' })
      )
      inputs[1].vm.$emit('update:modelValue', '张工')
      await wrapper.find('.download-submit-btn').trigger('click')
      await flushPromises()
      await vi.advanceTimersByTimeAsync(3000)
      await flushPromises()
      await vi.advanceTimersByTimeAsync(2500)
      await flushPromises()

      expect(errorSpy).not.toHaveBeenCalled()
      expect(wrapper.find('.wait-alert').exists()).toBe(false)
      expect(unhandledSpy).not.toHaveBeenCalled()
    } finally {
      process.off('unhandledRejection', unhandledSpy)
    }
  })

  it('轮询分支 2（拒绝）与 3（已取消，LI-013 补齐提示）与 4（超时）', async () => {
    const errorSpy = vi.spyOn(ElMessage, 'error')
    const warningSpy = vi.spyOn(ElMessage, 'warning')

    let currentStatus = 2

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if (config.url?.includes('/fileAccess/requestFileAccess')) {
        return {
          data: { code: 0, msg: 'ok', data: 666 },
          status: 200,
          statusText: 'OK',
          headers: {},
          config
        } as AxiosResponse
      }
      if (config.url?.includes('/fileAccess/getResult')) {
        return {
          data: { code: 0, msg: 'ok', data: currentStatus },
          status: 200,
          statusText: 'OK',
          headers: {},
          config
        } as AxiosResponse
      }
      return { data: { code: 0, msg: 'ok' }, status: 200, headers: {}, config } as AxiosResponse
    }

    router.push('/notLoginOnlineFilePreview/Index?fileId=100&fileName=test.pdf')
    await router.isReady()

    const wrapper = mount(NotLoginPreviewView, {
      global: { plugins: [ElementPlus, router] }
    })
    await flushPromises()

    // 1. 测试 status = 2（拒绝）
    currentStatus = 2
    const inputs = wrapper.findAllComponents({ name: 'ElInput' })
    inputs[1].vm.$emit('update:modelValue', '李某')
    await wrapper.find('.download-submit-btn').trigger('click')
    await flushPromises()

    await vi.advanceTimersByTimeAsync(3000)
    await flushPromises()

    expect(errorSpy).toHaveBeenCalledWith(
      '抱歉！未获得管理员授权，您可与管理员联系沟通后再次使用本页面发起申请！'
    )
    expect(wrapper.find('.wait-alert').exists()).toBe(false)

    // 2. 测试 status = 3（取消，LI-013）
    currentStatus = 3
    inputs[1].vm.$emit('update:modelValue', '李某')
    await wrapper.find('.download-submit-btn').trigger('click')
    await flushPromises()

    await vi.advanceTimersByTimeAsync(3000)
    await flushPromises()

    expect(warningSpy).toHaveBeenCalledWith(
      '此次文件申请已被取消，您可与管理员联系沟通后再次使用本页面发起申请！'
    )
    expect(wrapper.find('.wait-alert').exists()).toBe(false)

    // 3. 测试 status = 4（超时）
    currentStatus = 4
    inputs[1].vm.$emit('update:modelValue', '李某')
    await wrapper.find('.download-submit-btn').trigger('click')
    await flushPromises()

    await vi.advanceTimersByTimeAsync(3000)
    await flushPromises()

    expect(errorSpy).toHaveBeenCalledWith(
      '抱歉！此次请求已超时，您可与管理员联系沟通后再次使用本页面发起申请！'
    )
    expect(wrapper.find('.wait-alert').exists()).toBe(false)
  })

  it('组件卸载清理定时器零泄漏（LI-013）', async () => {
    const clearIntervalSpy = vi.spyOn(window, 'clearInterval')
    const clearTimeoutSpy = vi.spyOn(window, 'clearTimeout')

    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if (config.url?.includes('/fileAccess/requestFileAccess')) {
        return {
          data: { code: 0, msg: 'ok', data: 777 },
          status: 200,
          statusText: 'OK',
          headers: {},
          config
        } as AxiosResponse
      }
      return {
        data: { code: 0, msg: 'ok', data: 0 }, // 0: 等待中
        status: 200,
        statusText: 'OK',
        headers: {},
        config
      } as AxiosResponse
    }

    router.push('/notLoginOnlineFilePreview/Index?fileId=200&fileName=wait.pdf')
    await router.isReady()

    const wrapper = mount(NotLoginPreviewView, {
      global: { plugins: [ElementPlus, router] }
    })
    await flushPromises()

    const inputs = wrapper.findAllComponents({ name: 'ElInput' })
    inputs[1].vm.$emit('update:modelValue', '周某')
    await wrapper.find('.download-submit-btn').trigger('click')
    await flushPromises()

    expect(wrapper.find('.wait-alert').exists()).toBe(true)

    // 卸载组件
    wrapper.unmount()
    await flushPromises()

    expect(clearIntervalSpy).toHaveBeenCalled()
    expect(clearTimeoutSpy).toHaveBeenCalled()
  })
})
