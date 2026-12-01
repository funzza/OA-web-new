import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import OaTable from '@/components/table/OaTable.vue'
import ElementPlus, { ElTableColumn } from 'element-plus'

describe('标准数据表格 OaTable 验证 (oa-table.spec.ts)', () => {
  afterEach(() => {
    vi.useRealTimers()
  })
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

  it('error 为真且非加载中时渲染 OaErrorState 替代假空态，点击重试向外抛出 retry 事件', async () => {
    const wrapper = mount(OaTable, {
      props: {
        list: [],
        total: 0,
        loading: false,
        error: '列表接口返回异常，请稍后重试'
      },
      global: { plugins: [ElementPlus] }
    })

    expect(wrapper.find('.oa-error-state').exists()).toBe(true)
    expect(wrapper.find('.oa-table-empty').exists()).toBe(false)
    expect(wrapper.text()).toContain('列表接口返回异常，请稍后重试')

    await wrapper.find('.oa-error-state .retry-btn').trigger('click')
    expect(wrapper.emitted('retry')?.length).toBe(1)

    // 进入重试加载态后隐藏异常态
    await wrapper.setProps({ loading: true })
    expect(wrapper.find('.oa-error-state').exists()).toBe(false)
  })

  it('首次加载（loading && data.length === 0）延迟 300ms 才渲染骨架屏，提前结束或卸载必清 timer', async () => {
    vi.useFakeTimers()
    const wrapper = mount(OaTable, {
      props: {
        list: [],
        loading: true
      },
      global: { plugins: [ElementPlus] }
    })

    // 299ms 内不闪烁骨架屏，也不展示“暂无相关数据”误导用户
    vi.advanceTimersByTime(299)
    await nextTick()
    expect(wrapper.find('.oa-table-skeleton').exists()).toBe(false)
    expect(wrapper.find('.oa-table-empty').exists()).toBe(false)

    // 满 300ms 后显示轻量骨架屏
    vi.advanceTimersByTime(1)
    await nextTick()
    expect(wrapper.find('.oa-table-skeleton').exists()).toBe(true)

    // 数据返回后关闭骨架屏并展示真实行
    await wrapper.setProps({
      loading: false,
      list: [{ id: 1, name: '公路养护一标' }]
    })
    await flushPromises()
    expect(wrapper.find('.oa-table-skeleton').exists()).toBe(false)

    // 再次进入首次加载并在 300ms 前卸载，确保清理 timer 无泄漏
    await wrapper.setProps({ loading: true, list: [] })
    const clearSpy = vi.spyOn(globalThis, 'clearTimeout')
    wrapper.unmount()
    expect(clearSpy).toHaveBeenCalled()
  })

  it('翻页/筛选加载（loading && data.length > 0）保留既有行数据并展示顶部 2px 细进度条', async () => {
    const wrapper = mount(OaTable, {
      props: {
        list: [{ id: 1, name: '既有记录A' }],
        total: 20,
        loading: true
      },
      slots: {
        default: () => [h(ElTableColumn, { prop: 'name', label: '名称' })]
      },
      global: { plugins: [ElementPlus] }
    })

    await flushPromises()
    expect(wrapper.find('.oa-table-progress').exists()).toBe(true)
    expect(wrapper.find('.oa-table-skeleton').exists()).toBe(false)
    expect(wrapper.findAll('.el-table__row').length).toBe(1)
    expect(wrapper.text()).toContain('既有记录A')
  })

  it('样式契约：表头防折行、固定列滚动态仅留 1px 分界线（不覆写 EP inset 投影）、骨架屏动画单缓动并遵循 reduced-motion', () => {
    const scssPath = path.resolve(process.cwd(), 'src/components/table/oa-table.scss')
    const scss = fs.readFileSync(scssPath, 'utf8')

    expect(scss).toContain('white-space: nowrap;')
    expect(scss).toContain('.el-table-fixed-column--left.is-last-column')
    expect(scss).toContain('.el-table-fixed-column--right.is-first-column')
    expect(scss).toContain('border-right: 1px solid var(--line-strong);')
    expect(scss).toContain('border-left: 1px solid var(--line-strong);')
    expect(scss).not.toContain('--el-table-fixed-left-column')
    expect(scss).not.toContain('--el-table-fixed-right-column')
    expect(scss).not.toContain('box-shadow: var(--shadow-2)')
    expect(scss).toContain('animation: oa-table-skeleton-pulse 1.4s var(--ease-standard) infinite;')
    expect(scss).not.toContain('var(--ease-standard) ease-in-out')
    expect(scss).toContain('prefers-reduced-motion: reduce')
  })
})
