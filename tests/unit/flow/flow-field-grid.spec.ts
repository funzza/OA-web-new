import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import type { FlowFieldSchema } from '@/flow/types'

describe('单份定义多态字段渲染器 (FlowFieldGrid.vue)', () => {
  const testFields: FlowFieldSchema[] = [
    {
      key: 'flowTitle',
      label: '流程标题',
      readonly: true,
      span: 2
    },
    {
      key: 'holidayType',
      label: '请假类型',
      type: 'select',
      displayKey: 'holidayTypeName',
      required: true,
      options: [
        { label: '事假', value: 'personal' },
        { label: '病假', value: 'sick' }
      ]
    },
    {
      key: 'totalDays',
      label: '请假天数',
      type: 'number',
      unit: '天'
    },
    {
      key: 'reason',
      label: '请假事由',
      type: 'textarea',
      maxlength: 256,
      required: true
    }
  ]

  const modelValue = {
    flowTitle: '系统管理员_请假申请',
    holidayType: 'personal',
    holidayTypeName: '事假',
    totalDays: 3,
    reason: '家中有事处理'
  }

  it('编辑态 (isFormEdit = true)：系统固有字段仍保持只读，业务字段切换为对应输入控件', () => {
    const wrapper = mount(FlowFieldGrid, {
      props: {
        fields: testFields,
        modelValue,
        isFormEdit: true
      }
    })

    // flowTitle 为 readonly: true，渲染只读容器
    const flowTitleField = wrapper.find('.field-wide.field-readonly')
    expect(flowTitleField.exists()).toBe(true)
    expect(flowTitleField.text()).toContain('流程标题')
    expect(flowTitleField.text()).toContain('系统生成')
    expect(flowTitleField.text()).toContain('系统管理员_请假申请')

    // holidayType、totalDays、reason 渲染为可编辑控件
    expect(wrapper.find('input[type="number"]').exists()).toBe(true)
    expect(wrapper.find('textarea').exists()).toBe(true)
    expect(wrapper.text()).toContain('6/256') // 存在字数统计结构（"家中有事处理" 为 6 字）
  })

  it('只读态 (isFormEdit = false)：全部字段切换为无框纯文本展示并读取 displayKey', () => {
    const wrapper = mount(FlowFieldGrid, {
      props: {
        fields: testFields,
        modelValue,
        isFormEdit: false
      }
    })

    // 不应存在任何可编辑 input 或 textarea
    expect(wrapper.findAll('input').length).toBe(0)
    expect(wrapper.findAll('textarea').length).toBe(0)

    // 请假类型通过 displayKey 展示 holidayTypeName
    expect(wrapper.text()).toContain('事假')
    // 天数展示单位后缀
    expect(wrapper.text()).toContain('3 天')
    expect(wrapper.text()).toContain('家中有事处理')
  })

  it('只读态空值安全回退破折号 —', () => {
    const wrapper = mount(FlowFieldGrid, {
      props: {
        fields: [
          { key: 'department', label: '申请部门' },
          { key: 'emptyDays', label: '天数', unit: '天' }
        ],
        modelValue: {},
        isFormEdit: false
      }
    })

    expect(wrapper.text()).toContain('申请部门')
    expect(wrapper.text()).toContain('—')
  })

  it('只读态：未配 displayKey 的 select 字段回退匹配 options 的 label', () => {
    const wrapper = mount(FlowFieldGrid, {
      props: {
        fields: [
          {
            key: 'status',
            label: '审核状态',
            type: 'select',
            options: [
              { label: '待审核', value: '1' },
              { label: '审核通过', value: '2' }
            ]
          }
        ],
        modelValue: { status: '2' },
        isFormEdit: false
      }
    })

    expect(wrapper.text()).toContain('审核状态')
    expect(wrapper.text()).toContain('审核通过')
  })

  it('自定义插槽与更新事件派发', async () => {
    const wrapper = mount(FlowFieldGrid, {
      props: {
        fields: [{ key: 'customField', label: '自定义插槽字段', type: 'slot' }],
        modelValue: { customField: '初始内容' },
        isFormEdit: true
      },
      slots: {
        'field-customField': `<template #field-customField="{ value, update }">
          <button class="custom-slot-btn" @click="update('更新后的内容')">{{ value }}</button>
        </template>`
      }
    })

    const btn = wrapper.find('.custom-slot-btn')
    expect(btn.exists()).toBe(true)
    expect(btn.text()).toBe('初始内容')

    await btn.trigger('click')
    expect(wrapper.emitted('update:modelValue')).toBeTruthy()
    expect(wrapper.emitted('change')).toBeTruthy()
    expect(wrapper.emitted('change')![0]).toEqual(['customField', '更新后的内容'])
  })

  it('dict-select 字段透传 dictSource 给 OaDictSelect，缺省回退 sm（F-005）', () => {
    const wrapper = mount(FlowFieldGrid, {
      props: {
        fields: [
          {
            key: 'sealDesc',
            label: '公章类型',
            type: 'dict-select',
            keyCode: 'sealDesc',
            dictSource: 'custom'
          },
          {
            key: 'infoCate',
            label: '信息分类',
            type: 'dict-select',
            keyCode: 'infoBigCate'
          }
        ],
        modelValue: { sealDesc: '', infoCate: '' },
        isFormEdit: true
      },
      global: {
        stubs: {
          OaDictSelect: {
            name: 'OaDictSelect',
            props: ['source', 'keyCode', 'modelValue'],
            template: '<div class="stub-dict" :data-source="source" :data-code="keyCode" />'
          }
        }
      }
    })

    const selects = wrapper.findAll('.stub-dict')
    expect(selects).toHaveLength(2)
    expect(selects[0].attributes('data-source')).toBe('custom')
    expect(selects[0].attributes('data-code')).toBe('sealDesc')
    expect(selects[1].attributes('data-source')).toBe('sm')
    expect(selects[1].attributes('data-code')).toBe('infoBigCate')
  })

  it('sensitiveType：仅在只读态渲染 OaSensitiveText 脱敏，编辑态严禁污染输入控件与 #field-<key> 契约（SEC-034~036）', async () => {
    const sensitiveFields: FlowFieldSchema[] = [
      { key: 'idCard', label: '身份证号', sensitiveType: 'idCard' },
      { key: 'bankAccount', label: '银行账号', sensitiveType: 'bankCard' },
      { key: 'mobile', label: '联系电话', sensitiveType: 'phone' },
      { key: 'salary', label: '期望薪资', type: 'number', unit: '元', sensitiveType: 'salary' }
    ]
    const sensitiveModel = {
      idCard: '430102199001011234',
      bankAccount: '6222021001123456789',
      mobile: '13812345678',
      salary: 15000
    }

    // 1. 只读态：全部以 OaSensitiveText 默认脱敏渲染，点击可显隐且不改源对象
    const readonlyWrapper = mount(FlowFieldGrid, {
      props: {
        fields: sensitiveFields,
        modelValue: sensitiveModel,
        isFormEdit: false
      }
    })

    const sensitiveNodes = readonlyWrapper.findAll('.oa-sensitive-value')
    expect(sensitiveNodes).toHaveLength(4)
    expect(sensitiveNodes[0].text()).toBe('430102********1234')
    expect(sensitiveNodes[1].text()).toBe('6222***********6789')
    expect(sensitiveNodes[2].text()).toBe('138****5678')
    expect(sensitiveNodes[3].text()).toBe('**** 元')

    const toggleButtons = readonlyWrapper.findAll('button.oa-sensitive-toggle')
    expect(toggleButtons).toHaveLength(4)
    await toggleButtons[0].trigger('click')
    expect(sensitiveNodes[0].text()).toBe('430102199001011234')
    expect(sensitiveModel.idCard).toBe('430102199001011234')

    // 2. 编辑态：严禁渲染 OaSensitiveText，保持原生输入框、明文值与 label[for="field-<key>"] 契约
    const editWrapper = mount(FlowFieldGrid, {
      props: {
        fields: sensitiveFields,
        modelValue: sensitiveModel,
        isFormEdit: true
      }
    })

    expect(editWrapper.findAll('.oa-sensitive-text')).toHaveLength(0)
    expect(editWrapper.find('label[for="field-idCard"]').exists()).toBe(true)
    expect(editWrapper.find('label[for="field-bankAccount"]').exists()).toBe(true)
    expect(editWrapper.find('label[for="field-mobile"]').exists()).toBe(true)
    expect(editWrapper.find('label[for="field-salary"]').exists()).toBe(true)

    const editInputs = editWrapper.findAll('input')
    expect(editInputs.map((i) => i.element.value)).toEqual([
      '430102199001011234',
      '6222021001123456789',
      '13812345678',
      '15000'
    ])
  })
})
