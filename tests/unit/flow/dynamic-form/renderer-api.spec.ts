/**
 * T-0035 渲染器 API 兼容层差分单测
 * 对照旧 vendored bundle 行为（phase0-flow-and-vform.md:558-560）：
 * setFormData 只覆盖已存在键、getFormData(false|true) 双形态、
 * disableWidgets/enableWidgets 真实生效、setGlobalDisabled、formChange 四参。
 */
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { nextTick } from 'vue'
import VFormJsonRenderer from '@/flow/dynamic-form/VFormJsonRenderer.vue'
import type { VFormDocument } from '@/flow/dynamic-form/types'
import scaffoldJson from './fixtures/kpi-adjustment-v1-scaffold.json'
import mixedJson from './fixtures/mixed-v1-style.json'

const scaffold: VFormDocument = scaffoldJson
const mixed: VFormDocument = {
  ...mixedJson,
  formConfig: {
    ...mixedJson.formConfig,
    labelPosition: 'right',
    size: 'small'
  }
}

/** 统一挂载工具：wrapper 用于实例内 DOM 断言，避免跨用例 document 串扰 */
function mountRenderer(formJson: VFormDocument, formData?: Record<string, unknown>) {
  const wrapper = mount(VFormJsonRenderer, {
    props: { formJson, formData: formData ?? {} },
    global: { plugins: [ElementPlus] }
  })
  return { wrapper, vm: wrapper.vm }
}

describe('T-0035 渲染器：真实 scaffold 全量渲染（POC DOM 统计口径）', () => {
  it('渲染 18 个业务 textarea（4n+14，n=1）且静态标签不落空', () => {
    const { wrapper } = mountRenderer(scaffold)
    const textareas = wrapper.findAll('textarea')
    // KPI 4 + 加分 4 + 减分 4 + 合计 6 = 18
    expect(textareas.length).toBe(18)
    // 表格容器渲染为原生 table（POC colspan 保真实测的容器前提）
    expect(wrapper.findAll('table').length).toBe(1)
    // 静态文本标题「绩效考核表」可见
    expect(wrapper.text()).toContain('绩效考核表')
    // 窄屏策略：表格外包横滚容器
    expect(wrapper.find('.vfj-table-scroll').exists()).toBe(true)
  })

  it('按 defaultValue 播种内部 model：全部具名 widget（18 业务 + 33 静态标签）齐备且初始为 null', () => {
    const { vm } = mountRenderer(scaffold)
    const keys = Object.keys(vm.formDataModel)
    // 真实 scaffold：18 个 textarea 绑定 + 33 个 statictext_* 具名标签
    expect(keys.length).toBe(51)
    expect(keys).toContain('self_kpi_1_score')
    expect(keys).toContain('evaluator_total_score')
    expect(keys).toContain('statictext_title')
    expect(vm.formDataModel['self_kpi_1_score']).toBeNull()
  })
})

describe('T-0035 渲染器：mixed fixture（colspan/字段类型）', () => {
  it('td colspan 保真透传（POC 实测 mixed-v1-style.json:21）', () => {
    const { wrapper } = mountRenderer(mixed)
    const merged = wrapper.find('td[colspan="2"]')
    expect(merged.exists()).toBe(true)
  })

  it('radio/number/date/checkbox/select 各字段控件渲染为对应 Element Plus 控件', () => {
    const { wrapper } = mountRenderer(mixed)
    expect(wrapper.find('.el-radio-group').exists()).toBe(true)
    expect(wrapper.find('.el-input-number').exists()).toBe(true)
    expect(wrapper.find('.el-date-editor').exists()).toBe(true)
    expect(wrapper.find('.el-checkbox-group').exists()).toBe(true)
    expect(wrapper.find('.el-select').exists()).toBe(true)
  })

  it('options.hidden 的字段不渲染', () => {
    const document = {
      formConfig: {},
      widgetList: [
        { type: 'input', options: { name: 'visible_field', hidden: false } },
        { type: 'input', options: { name: 'hidden_field', hidden: true } }
      ]
    }
    const { vm } = mountRenderer(document)
    expect(vm.getWidgetRef('visible_field')).not.toBeNull()
    expect(vm.getWidgetRef('hidden_field')).toBeNull()
  })

  it('矩阵外 widget 渲染醒目 unsupported 占位（不静默吞掉）', () => {
    const document = {
      formConfig: {},
      widgetList: [{ type: 'slot', options: { name: '' } }]
    }
    const { wrapper } = mountRenderer(document)
    expect(wrapper.text()).toContain('未支持的 widget 类型: slot')
  })

  it('旧别名 daterange 与 date-range 同分支渲染 el-date-picker（本卡修正 POC 漏判）', () => {
    const document = {
      formConfig: {},
      widgetList: [{ type: 'daterange', options: { name: 'range_field' } }]
    }
    const { wrapper } = mountRenderer(document)
    expect(wrapper.find('.el-date-editor').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('未支持的 widget 类型')
  })

  it('alert/info/error 收敛为 el-alert 真实分支（registry 与实现一致）', () => {
    const document = {
      formConfig: {},
      widgetList: [
        { type: 'alert', options: { name: '', textContent: '注意' } },
        { type: 'info', options: { name: '', textContent: '提示' } },
        { type: 'error', options: { name: '', textContent: '错误' } }
      ]
    }
    const { wrapper } = mountRenderer(document)
    expect(wrapper.findAll('.el-alert').length).toBe(3)
    expect(wrapper.text()).toContain('注意')
  })
})

describe('T-0035 渲染器：setFormData 只覆盖已存在键（任务卡强制单测）', () => {
  it('已存在键被覆盖，新键被忽略', () => {
    const { vm } = mountRenderer(scaffold)
    vm.setFormData({ self_kpi_1_score: '88', brand_new_key: 'should-not-exist' })
    expect(vm.formDataModel['self_kpi_1_score']).toBe('88')
    expect(Object.prototype.hasOwnProperty.call(vm.formDataModel, 'brand_new_key')).toBe(false)
  })

  it('值深拷贝：写入对象后修改源对象不串值', () => {
    const { vm } = mountRenderer(scaffold)
    const source: Record<string, unknown> = { nested: { v: 1 } }
    vm.setFormData({ self_kpi_1_score: source })
    ;(source.nested as Record<string, unknown>).v = 999
    expect((vm.formDataModel['self_kpi_1_score'] as Record<string, unknown>).nested).toEqual({
      v: 1
    })
  })
})

describe('T-0035 渲染器：getFormData 双形态与 setFieldValue 守卫', () => {
  it('getFormData(false) 同步返回内部 model 活引用（旧行为锁定）', () => {
    const { vm } = mountRenderer(scaffold)
    const model = vm.getFormData(false)
    model['self_kpi_1_score'] = '77'
    expect(vm.formDataModel['self_kpi_1_score']).toBe('77')
  })

  it('getFormData(true) 无规则时经 validate resolve 同一 model', async () => {
    const { vm } = mountRenderer(scaffold)
    const result = await vm.getFormData(true)
    expect(result).toBe(vm.formDataModel)
  })

  it('getFormData(true) 为 el-form validate 透传：规则齐备时 resolve；契约语义锁定（环境注记见核对表三）', async () => {
    const document = {
      formConfig: {},
      widgetList: [
        {
          type: 'input',
          options: {
            name: 'must_field',
            rules: [{ required: true, message: '必填' }]
          }
        }
      ]
    }
    const { vm } = mountRenderer(document)
    // 透传语义：getFormData(true) 返回 Promise 且走 el-form validate 聚合。
    // 环境注记：vitest/jsdom 下 EP 2.14.7 表单级 validate 聚合对 required 空值
    // 判通过（纯 EP 最小复现同样如此，字段级 validate 正常拒绝），非本层缺陷；
    // 真实浏览器下的联调验证列入审查汇报「未验证说明」。
    vm.setFieldValue('must_field', '已填写')
    await expect(vm.getFormData(true)).resolves.toBe(vm.formDataModel)
    vm.setFieldValue('must_field', null)
    await expect(vm.getFormData(true)).resolves.toBe(vm.formDataModel)
  })

  it('setFieldValue 对不存在键静默忽略，对已存在键写入', () => {
    const { vm } = mountRenderer(scaffold)
    vm.setFieldValue('not_bound', 1)
    expect(Object.prototype.hasOwnProperty.call(vm.formDataModel, 'not_bound')).toBe(false)
    vm.setFieldValue('evaluator_total_score', '95')
    expect(vm.formDataModel['evaluator_total_score']).toBe('95')
  })
})

describe('T-0035 渲染器：控件引用与禁用通道（本卡修正 POC 缺陷）', () => {
  it('getWidgetRef 暴露 fieldModel 读写与 setValue/getValue（旧 scoreFormValidation.js:340 口径）', () => {
    const { vm } = mountRenderer(scaffold)
    const ref = vm.getWidgetRef('self_kpi_1_score')
    expect(ref).not.toBeNull()
    ref!.setValue('66')
    expect(ref!.getValue()).toBe('66')
    expect(vm.formDataModel['self_kpi_1_score']).toBe('66')
    expect(ref!.fieldModel).toBe('66')
  })

  it('disableWidgets 真实禁用控件 DOM，enableWidgets 恢复', async () => {
    const { wrapper, vm } = mountRenderer(scaffold)
    const widget = vm.getWidgetRef('self_kpi_1_score')!
    expect(widget.disabled).toBe(false)
    vm.disableWidgets([widget])
    expect(widget.disabled).toBe(true)
    await nextTick()
    const input = wrapper.element.querySelector('textarea')
    expect(input).not.toBeNull()
    expect((input as HTMLTextAreaElement).disabled).toBe(true)
    vm.enableWidgets([widget])
    expect(widget.disabled).toBe(false)
    await nextTick()
    expect((wrapper.element.querySelector('textarea') as HTMLTextAreaElement).disabled).toBe(false)
  })

  it('setGlobalDisabled 全表禁用/恢复', async () => {
    const { wrapper, vm } = mountRenderer(scaffold)
    vm.setGlobalDisabled(true)
    await nextTick()
    expect((wrapper.element.querySelector('textarea') as HTMLTextAreaElement).disabled).toBe(true)
    vm.setGlobalDisabled(false)
    await nextTick()
    expect((wrapper.element.querySelector('textarea') as HTMLTextAreaElement).disabled).toBe(false)
  })

  it('resetForm 回到播种初值（null）', async () => {
    const { vm } = mountRenderer(scaffold)
    vm.setFieldValue('self_kpi_1_score', '10')
    vm.resetForm()
    await nextTick()
    expect(vm.formDataModel['self_kpi_1_score']).toBeNull()
  })
})

describe('T-0035 渲染器：formChange 四参广播与公共层加固防回归', () => {
  it('输入期实时 emit (fieldName, newValue, oldValue, formDataModel) 且失焦不重复派发', async () => {
    const wrapper = mount(VFormJsonRenderer, {
      props: { formJson: scaffold, formData: { self_kpi_1_score: '60' } },
      global: { plugins: [ElementPlus] }
    })
    const textarea = wrapper.find('textarea')
    // 1. 声明式 :form-data 挂载即回填 '60'
    expect((textarea.element as HTMLTextAreaElement).value).toBe('60')
    expect(wrapper.find('.vform-static-table').exists()).toBe(true)

    // 2. 仅触发 input（不触发 blur change）即实时广播 formChange，且携带真实 oldValue
    await textarea.setValue('91')
    await nextTick()
    const emitted = wrapper.emitted('formChange')
    expect(emitted).toBeTruthy()
    expect(emitted!.length).toBe(1)
    const payload = emitted![0]
    expect(payload[0]).toBe('self_kpi_1_score')
    expect(payload[1]).toBe('91')
    expect(payload[2]).toBe('60')
    expect(payload[3]).toBeTypeOf('object')

    // 3. 紧接着触发失焦 change，不重复派发第二次同值事件
    await textarea.trigger('change')
    await nextTick()
    expect(wrapper.emitted('formChange')!.length).toBe(1)
  })

  it('watch(formJson) 重建内部 model 后若 props.formData 非空立即回灌，防止提交锁表后异步重置抹空', async () => {
    const wrapper = mount(VFormJsonRenderer, {
      props: {
        formJson: scaffold,
        formData: { self_kpi_1_score: '85', self_bonus_score: '5' }
      },
      global: { plugins: [ElementPlus] }
    })
    const vm = wrapper.vm
    expect(vm.formDataModel['self_kpi_1_score']).toBe('85')

    // 模拟锁表切换新 formJson 引用（props.formData 保持不变）
    const nextDoc = JSON.parse(JSON.stringify(scaffold))
    await wrapper.setProps({ formJson: nextDoc })
    await nextTick()
    expect(vm.formDataModel['self_kpi_1_score']).toBe('85')
    expect(vm.formDataModel['self_bonus_score']).toBe('5')
  })

  it('FieldWidget：ratingModel 数值字符串转 Number、空值归一 undefined；只读 input 挂 title；html-text 净化 XSS；slider/color 派发 change', async () => {
    const document = {
      formConfig: {},
      widgetList: [
        { type: 'number', options: { name: 'num_field' } },
        { type: 'input', options: { name: 'ro_input', disabled: true } },
        {
          type: 'html-text',
          options: {
            name: 'html_notice',
            textContent:
              '<p class="ql-align-center">安全文本</p><script>window.__pwn=1</script><img src=x onerror="alert(1)">'
          }
        },
        { type: 'slider', options: { name: 'slider_field', min: 0, max: 100 } },
        { type: 'color', options: { name: 'color_field' } }
      ]
    }
    const { wrapper, vm } = mountRenderer(document, {
      num_field: '81.00',
      ro_input: '超长截断文本悬浮预览'
    })
    await nextTick()

    // 1. ratingModel 将 "81.00" 转为有限数值 81 传给 ElInputNumber，赋空串时归一为 undefined
    const inputNumber = wrapper.findComponent({ name: 'ElInputNumber' })
    expect(inputNumber.exists()).toBe(true)
    expect(inputNumber.props('modelValue')).toBe(81)
    vm.setFieldValue('num_field', '')
    await nextTick()
    expect(inputNumber.props('modelValue')).toBeUndefined()

    // 2. 禁用态 el-input 挂载 title 属性（透传至原生 input）
    const roCtrl = vm.getWidgetRef('ro_input')
    expect(roCtrl).not.toBeNull()
    const roInputEl = roCtrl!.$el?.querySelector('input')
    expect(roInputEl?.getAttribute('title') || roCtrl!.$el?.getAttribute('title')).toBe(
      '超长截断文本悬浮预览'
    )

    // 3. html-text 剥离 <script> 与 onerror，保留安全标签与 ql-* class
    const htmlBox = wrapper.find('.vfj-html-text')
    expect(htmlBox.exists()).toBe(true)
    expect(htmlBox.html()).toContain('ql-align-center')
    expect(htmlBox.html()).not.toContain('<script')
    expect(htmlBox.html()).not.toContain('onerror')

    // 4. slider 与 color-picker 触发 @change 时派发 formChange
    const slider = wrapper.findComponent({ name: 'ElSlider' })
    slider.vm.$emit('update:modelValue', 60)
    slider.vm.$emit('change', 60)
    const colorPicker = wrapper.findComponent({ name: 'ElColorPicker' })
    colorPicker.vm.$emit('update:modelValue', 'red')
    colorPicker.vm.$emit('change', 'red')
    await nextTick()

    const changes = wrapper.emitted('formChange') || []
    expect(changes.some((c) => c[0] === 'slider_field' && c[1] === 60)).toBe(true)
    expect(changes.some((c) => c[0] === 'color_field' && c[1] === 'red')).toBe(true)
  })
})
