import { describe, it, expect } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { h } from 'vue'
import OaTable from '@/components/table/OaTable.vue'
import ElementPlus, { ElTableColumn } from 'element-plus'

describe('标准数据表格 OaTable 验证 (oa-table.spec.ts)', () => {
  it('正确渲染列表数据与表格列，契约严格对齐 PageResult', async () => {
    const list = [
      { id: 1, name: '项目一', code: 'P001' },
      { id: 2, name: '项目二', code: 'P002' }
    ]

    const wrapper = mount(OaTable, {
      props: {
        list,
        total: 2,
        pageNo: 1,
        pageSize: 10
      },
      slots: {
        default: () => [
          h(ElTableColumn, { prop: 'id', label: 'ID', width: 60 }),
          h(ElTableColumn, { prop: 'name', label: '名称' }),
          h(ElTableColumn, { prop: 'code', label: '编码' })
        ]
      },
      global: { plugins: [ElementPlus] }
    })

    await flushPromises()
    const rows = wrapper.findAll('.el-table__row')
    expect(rows.length).toBe(2)
    expect(wrapper.text()).toContain('项目一')
    expect(wrapper.text()).toContain('P002')
  })

  it('分页事件 update:pageNo、update:pageSize 与 pagination-change 正常触发', async () => {
    const wrapper = mount(OaTable, {
      props: {
        list: [{ id: 1 }],
        total: 50,
        pageNo: 1,
        pageSize: 10
      },
      global: { plugins: [ElementPlus] }
    })

    const pagination = wrapper.findComponent({ name: 'ElPagination' })
    expect(pagination.exists()).toBe(true)

    // 触发当前页切换
    pagination.vm.$emit('current-change', 2)
    expect(wrapper.emitted('update:pageNo')).toBeTruthy()
    expect(wrapper.emitted('update:pageNo')![0]).toEqual([2])
    expect(wrapper.emitted('pagination-change')![0]).toEqual([{ pageNo: 2, pageSize: 10 }])

    // 触发每页条数切换
    pagination.vm.$emit('size-change', 20)
    expect(wrapper.emitted('update:pageSize')).toBeTruthy()
    expect(wrapper.emitted('update:pageSize')![0]).toEqual([20])
    expect(wrapper.emitted('pagination-change')![1]).toEqual([{ pageNo: 1, pageSize: 20 }])
  })

  it('支持 toolbar-left 与 toolbar-right 插槽自定义扩展操作', () => {
    const wrapper = mount(OaTable, {
      props: { list: [] },
      slots: {
        'toolbar-left': () => h('button', { class: 'btn-add' }, '新增'),
        'toolbar-right': () => h('button', { class: 'btn-export' }, '导出')
      },
      global: { plugins: [ElementPlus] }
    })

    expect(wrapper.find('.btn-add').text()).toBe('新增')
    expect(wrapper.find('.btn-export').text()).toBe('导出')
  })

  it('多选 selection-change 与行点击 row-click 事件正常向外抛出', async () => {
    const list = [{ id: 101, name: '条目A' }]
    const wrapper = mount(OaTable, {
      props: { list },
      global: { plugins: [ElementPlus] }
    })

    const elTable = wrapper.findComponent({ name: 'ElTable' })
    elTable.vm.$emit('selection-change', [list[0]])
    expect(wrapper.emitted('selection-change')![0]).toEqual([[list[0]]])

    const mockEvent = new MouseEvent('click')
    elTable.vm.$emit('row-click', list[0], {}, mockEvent)
    expect(wrapper.emitted('row-click')![0]).toEqual([list[0], {}, mockEvent])
  })
})
