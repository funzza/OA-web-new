/**
 * T-0037 designer 组 —— 考核表设计视图挂载单元测试
 * 覆盖：FormDesignerView 经 route.query 读取 staffId/createMan/entId/orgId/curPage
 * 并 provide 下传（旧 Vue.prototype 全局挂载的等价实现）、mounted 触发
 * loadForm + loadFormListByOrgId（旧 FormDesigner.vue:24-27）、工具栏渲染。
 * 接口经 vi.spyOn mock，不依赖真实后端（D19）。
 */
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import * as formBuilderApi from '@/api/performance-v1/form-builder'
import scaffold from '../../../flow/dynamic-form/fixtures/kpi-adjustment-v1-scaffold.json'
import FormDesignerView from '@/modules/performance-v1/views/FormDesignerView.vue'
import { performanceV1Routes } from '@/modules/performance-v1/routes'

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
})

async function mountView(query: string) {
  const router = createRouter({ history: createMemoryHistory(), routes: performanceV1Routes })
  await router.push(`/performance/FormDesigner${query}`)
  await router.isReady()
  // restoreTemplateType（getTemplateTypeByStaffId）一并 mock，避免测试环境真实发请求
  vi.spyOn(formBuilderApi, 'getTemplateTypeByStaffId').mockResolvedValue({ code: -1 })
  const wrapper = mount(FormDesignerView, {
    global: { plugins: [router] }
  })
  await flushPromises()
  return wrapper
}

describe('FormDesignerView 挂载链路', () => {
  it('query 契约：getForm {staffId, entId}、getFormListByOrg {orgId}，mounted 触发', async () => {
    const getFormSpy = vi.spyOn(formBuilderApi, 'getForm').mockResolvedValue(scaffold as never)
    const listSpy = vi.spyOn(formBuilderApi, 'getFormListByOrg').mockResolvedValue([] as never)
    const wrapper = await mountView(
      '?staffId=101&createMan=%E5%BC%A0%E4%B8%89&entId=9&orgId=7&curPage=3'
    )
    expect(getFormSpy).toHaveBeenCalledWith({ staffId: '101', entId: '9' })
    expect(listSpy).toHaveBeenCalledWith({ orgId: '7' })
    // 装载后预览渲染器出现（三栏中部）
    expect(wrapper.find('.vfj-renderer').exists()).toBe(true)
    expect(wrapper.find('.editor-title').text()).toBe('HF绩效考核表设计')
  })

  it('无模板（code=-1）时空结构静默展示，不弹错误', async () => {
    vi.spyOn(formBuilderApi, 'getForm').mockResolvedValue({ code: -1 } as never)
    vi.spyOn(formBuilderApi, 'getFormListByOrg').mockResolvedValue([] as never)
    const wrapper = await mountView('?staffId=101&entId=9&orgId=7')
    expect(ElMessage.error).not.toHaveBeenCalled()
    // 空结构：单行单单元格结构树
    expect(wrapper.findAll('.el-tree-node')).not.toHaveLength(0)
    expect(wrapper.text()).toContain('考核表表格')
  })
})
