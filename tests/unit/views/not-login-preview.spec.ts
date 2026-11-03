import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import NotLoginPreviewView from '@/app/views/NotLoginPreviewView.vue'
import { httpClient } from '@/core/http'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import ElementPlus, { ElMessage } from 'element-plus'
import { createRouter, createMemoryHistory } from 'vue-router'

describe('免登文件授权下载页 NotLoginPreviewView 验证 (not-login-preview.spec.ts)', () => {
  let router: ReturnType<typeof createRouter>

  beforeEach(() => {
    vi.restoreAllMocks()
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

  it('轮询分支 1（授权通过）：提示成功并在延迟后触发授权下载链接 (D15)', async () => {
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

    // 推进下载延迟跳转定时器
    await vi.advanceTimersByTimeAsync(3000)
    await flushPromises()

    expect(windowOpenSpy).toHaveBeenCalledTimes(1)
    const openedUrl = windowOpenSpy.mock.calls[0][0] as string
    expect(openedUrl).toContain('/authorizedFileDownload?fileId=909&down=1&reqId=12345')

    // 终态已重置
    expect(wrapper.find('.wait-alert').exists()).toBe(false)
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
