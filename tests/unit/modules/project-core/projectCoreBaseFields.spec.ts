/**
 * T-0067 返工 Slice C：项目基本信息「其他类别」清空联动回归单测
 * 覆盖：ProjectBaseInfoFields 的 projectProperty 字典切换时，切回非「其他」类别必须清空
 * otherProjectCate，再次选中「其他」时输入框为空（铁律 5：弹窗/表单状态严禁残留）。
 * 全部接口经 mock，不依赖真实后端（D19）。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import * as dictApi from '@/api/sys/dict'
import OaDictSelect from '@/components/dict/OaDictSelect.vue'
import { clearDictCache } from '@/components/dict/useDict'
import ProjectBaseInfoFields from '@/modules/project-core/components/form/ProjectBaseInfoFields.vue'
import {
  createEmptyProjectForm,
  provideProjectFormContext
} from '@/modules/project-core/composables/useProjectForm'

/** 宿主组件：提供表单上下文，并以受控 props 承接其他类别输入状态 */
const Host = defineComponent({
  name: 'ProjectBaseInfoFieldsHost',
  setup() {
    provideProjectFormContext(createEmptyProjectForm())
    const otherProjectCate = ref('')
    const isOtherProject = ref(false)
    return () =>
      h(ProjectBaseInfoFields, {
        otherProjectCate: otherProjectCate.value,
        'onUpdate:otherProjectCate': (value: string) => {
          otherProjectCate.value = value
        },
        isOtherProject: isOtherProject.value,
        'onUpdate:isOtherProject': (value: boolean) => {
          isOtherProject.value = value
        }
      })
  }
})

beforeEach(() => {
  clearDictCache()
  vi.spyOn(dictApi, 'getCustomDictValByKeyCodeApi').mockResolvedValue([
    { keyValue: 'A', valueName: '房建工程' },
    { keyValue: 'B', valueName: '其他工程' }
  ])
})

afterEach(() => {
  vi.restoreAllMocks()
  clearDictCache()
})

describe('T-0067 ProjectBaseInfoFields 其他类别清空联动', () => {
  it('切回非「其他」类别清空自定义类别，再次切「其他」输入框为空', async () => {
    const wrapper = mount(Host, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    const cateSelect = wrapper
      .findAllComponents(OaDictSelect)
      .find((item) => item.props('keyCode') === 'projectProperty')
    if (!cateSelect) throw new Error('未找到 keyCode=projectProperty 的 OaDictSelect')

    // 选「其他工程」：出现其他类别输入框
    cateSelect.vm.$emit('change', 'B', { keyValue: 'B', valueName: '其他工程' })
    await nextTick()
    expect(wrapper.find('.other-cate-input').exists()).toBe(true)

    await wrapper.find('.other-cate-input input').setValue('自定义类别')
    expect((wrapper.find('.other-cate-input input').element as HTMLInputElement).value).toBe(
      '自定义类别'
    )

    // 切回「房建工程」：其他类别输入框消失
    cateSelect.vm.$emit('change', 'A', { keyValue: 'A', valueName: '房建工程' })
    await nextTick()
    expect(wrapper.find('.other-cate-input').exists()).toBe(false)

    // 再次选「其他工程」：输入框出现且值为空（不残留「自定义类别」）
    cateSelect.vm.$emit('change', 'B', { keyValue: 'B', valueName: '其他工程' })
    await nextTick()
    expect(wrapper.find('.other-cate-input').exists()).toBe(true)
    expect((wrapper.find('.other-cate-input input').element as HTMLInputElement).value).toBe('')
    wrapper.unmount()
  })
})
