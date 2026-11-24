import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { ref } from 'vue'
import { useDict, fetchDictItems, clearDictCache } from '@/components/dict/useDict'
import OaDictSelect from '@/components/dict/OaDictSelect.vue'
import { httpClient } from '@/core/http'
import { useAuthStore } from '@/stores/auth'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import ElementPlus from 'element-plus'

describe('数据字典 useDict 与 OaDictSelect 组件验证 (use-dict.spec.ts)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    clearDictCache()
  })

  describe('useDict 内存缓存与并发去重', () => {
    it('相同 source 与 keyCode 的并发请求仅触发一次底层 HTTP 调用', async () => {
      let callCount = 0
      httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
        callCount++
        return {
          data: {
            code: 0,
            msg: 'ok',
            data: [
              { keyValue: '1', valueName: '类型A' },
              { keyValue: '2', valueName: '类型B' }
            ]
          },
          status: 200,
          statusText: 'OK',
          headers: {},
          config
        } as AxiosResponse
      }

      // 并发触发 3 次相同请求
      const [p1, p2, p3] = await Promise.all([
        fetchDictItems('sm', 'test_key'),
        fetchDictItems('sm', 'test_key'),
        fetchDictItems('sm', 'test_key')
      ])

      expect(callCount).toBe(1)
      expect(p1.length).toBe(2)
      expect(p2).toBe(p1)
      expect(p3).toBe(p1)

      // 后续再次获取依然命中内存缓存
      const p4 = await fetchDictItems('sm', 'test_key')
      expect(callCount).toBe(1)
      expect(p4).toBe(p1)

      // clearDictCache 后重新发起请求
      clearDictCache()
      await fetchDictItems('sm', 'test_key')
      expect(callCount).toBe(2)
    })

    it('SEC-032：缓存键拼入 entId 防跨企业串数据，切企后独立拉取互不污染', async () => {
      setActivePinia(createPinia())
      const authStore = useAuthStore()
      authStore.userInfo = { userId: 1, userName: '张三', loginCode: 'z3', entId: 101 }

      let callCount = 0
      httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
        callCount += 1
        const entId = authStore.userInfo?.entId ?? 0
        return {
          data: {
            code: 0,
            msg: 'ok',
            data: [{ keyValue: String(entId), valueName: `企业${entId}字典` }]
          },
          status: 200,
          statusText: 'OK',
          headers: {},
          config
        } as AxiosResponse
      }

      const ent101Items = await fetchDictItems('custom', 'projectProperty')
      expect(ent101Items[0].valueName).toBe('企业101字典')
      expect(callCount).toBe(1)

      // 切换至企业 202：缓存键不同，严禁命中企业 101 缓存
      authStore.userInfo = { userId: 1, userName: '张三', loginCode: 'z3', entId: 202 }
      const ent202Items = await fetchDictItems('custom', 'projectProperty')
      expect(ent202Items[0].valueName).toBe('企业202字典')
      expect(callCount).toBe(2)
    })

    it('useDict 响应式 hook 支持动态切换 keyCode 并提供 refresh', async () => {
      httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
        const code = config.params?.keyCode
        return {
          data: {
            code: 0,
            msg: 'ok',
            data: [{ keyValue: `val-${code}`, valueName: `Name-${code}` }]
          },
          status: 200,
          statusText: 'OK',
          headers: {},
          config
        } as AxiosResponse
      }

      const codeRef = ref('code1')
      const { items, refresh } = useDict('sm', codeRef)

      await flushPromises()
      expect(items.value.length).toBe(1)
      expect(items.value[0].valueName).toBe('Name-code1')

      // 切换 code
      codeRef.value = 'code2'
      await flushPromises()
      expect(items.value[0].valueName).toBe('Name-code2')

      // 手动 refresh
      const refreshed = await refresh()
      expect(refreshed.length).toBe(1)
    })
  })

  describe('OaDictSelect 组件渲染与归一化匹配', () => {
    it('readonly 态支持 number 与 string 类型的 keyValue 归一化回显匹配', async () => {
      httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
        return {
          data: {
            code: 0,
            msg: 'ok',
            data: [
              { keyValue: 10, valueName: '员工出勤' },
              { keyValue: '20', valueName: '出差打卡' }
            ]
          },
          status: 200,
          statusText: 'OK',
          headers: {},
          config
        } as AxiosResponse
      }

      // 数字匹配字符串
      const wrapper1 = mount(OaDictSelect, {
        props: {
          keyCode: 'att_type',
          modelValue: '10', // 字符串
          readonly: true
        },
        global: { plugins: [ElementPlus] }
      })

      await flushPromises()
      expect(wrapper1.find('.dict-readonly-text').text()).toBe('员工出勤')

      // 字符串匹配数字
      const wrapper2 = mount(OaDictSelect, {
        props: {
          keyCode: 'att_type',
          modelValue: 20, // 数字
          readonly: true
        },
        global: { plugins: [ElementPlus] }
      })

      await flushPromises()
      expect(wrapper2.find('.dict-readonly-text').text()).toBe('出差打卡')

      // 无匹配且非空时回显原值
      const wrapper3 = mount(OaDictSelect, {
        props: {
          keyCode: 'att_type',
          modelValue: '999',
          readonly: true
        },
        global: { plugins: [ElementPlus] }
      })

      await flushPromises()
      expect(wrapper3.find('.dict-readonly-text').text()).toBe('999')

      // 空值时回显 emptyText
      const wrapper4 = mount(OaDictSelect, {
        props: {
          keyCode: 'att_type',
          modelValue: null,
          readonly: true,
          emptyText: '未选择'
        },
        global: { plugins: [ElementPlus] }
      })

      await flushPromises()
      expect(wrapper4.find('.dict-readonly-text').text()).toBe('未选择')
    })

    it('可编辑态（readonly: false）支持 number 与 string 跨类型绑定值命中选项，且清空时统一触发 null', async () => {
      httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
        return {
          data: {
            code: 0,
            msg: 'ok',
            data: [
              { keyValue: '10', valueName: '员工出勤' },
              { keyValue: '20', valueName: '出差打卡' }
            ]
          },
          status: 200,
          statusText: 'OK',
          headers: {},
          config
        } as AxiosResponse
      }

      // 数字 10 绑定后端字符串 '10' 的字典项
      const wrapper = mount(OaDictSelect, {
        props: {
          keyCode: 'att_type',
          modelValue: 10,
          readonly: false
        },
        global: { plugins: [ElementPlus] }
      })

      await flushPromises()

      // el-select 内部的 modelValue 归一化为选项类型 '10'
      const select = wrapper.findComponent({ name: 'ElSelect' })
      expect(select.exists()).toBe(true)
      expect(select.props('modelValue')).toBe('10')

      // 模拟清空：Element Plus el-select 默认 update:modelValue(undefined)
      select.vm.$emit('update:modelValue', undefined)
      await flushPromises()

      expect(wrapper.emitted('update:modelValue')).toBeTruthy()
      expect(wrapper.emitted('update:modelValue')![0][0]).toBeNull()
      expect(wrapper.emitted('change')).toBeTruthy()
      expect(wrapper.emitted('change')![0][0]).toBeNull()
      expect(wrapper.emitted('change')![0][1]).toBeUndefined()
    })
  })
})
