import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DOMWrapper, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import OaBuildProjectSelectDialog from '@/components/project/OaBuildProjectSelectDialog.vue'
import {
  listBuildRegistrantApi,
  pageBuildProjectApi,
  type BuildProjectItem,
  type BuildProjectPageResult,
  type BuildRegistrantItem
} from '@/api/project/build'

vi.mock('@/api/project/build', () => ({
  listBuildRegistrantApi: vi.fn(),
  pageBuildProjectApi: vi.fn()
}))

const mockListRegistrant = vi.mocked(listBuildRegistrantApi)
const mockPageBuildProject = vi.mocked(pageBuildProjectApi)

const SAMPLE_REGISTRANTS: BuildRegistrantItem[] = [
  { registrant: 10, registrantName: '张三' },
  { registrant: 20, registrantName: '李四' }
]

const SAMPLE_PROJECTS: BuildProjectItem[] = [
  {
    projectId: 101,
    projectCode: 'HF-2026-001',
    projectName: '沪宁高速扩建一期',
    projectCateName: '公路工程',
    registrant: 10,
    registrantName: '张三'
  },
  {
    projectId: 202,
    projectCode: 'HF-2026-002',
    projectName: '长江大桥维修加固',
    projectCateName: '桥梁工程',
    registrant: 20,
    registrantName: '李四'
  }
]

function makePageResult(
  list: BuildProjectItem[] = SAMPLE_PROJECTS,
  total: number = list.length
): BuildProjectPageResult {
  return {
    pageInfo: {
      list,
      total,
      pageNum: 1,
      pageSize: 5,
      pages: Math.max(1, Math.ceil(total / 5))
    }
  }
}

describe('施工立项项目选择弹窗 OaBuildProjectSelectDialog', () => {
  let activeWrapper: VueWrapper | null = null

  beforeEach(() => {
    vi.clearAllMocks()
    document.body.innerHTML = ''
    mockListRegistrant.mockResolvedValue(SAMPLE_REGISTRANTS)
    mockPageBuildProject.mockResolvedValue(makePageResult())
  })

  afterEach(() => {
    activeWrapper?.unmount()
    activeWrapper = null
    document.body.innerHTML = ''
  })

  it('默认 auto 无 flag 模式发送 11 键兼容载荷，展示项目编号列并挂载至 body', async () => {
    const wrapper = mount(OaBuildProjectSelectDialog, {
      props: { visible: true },
      global: { plugins: [ElementPlus] }
    })
    activeWrapper = wrapper
    await flushPromises()

    expect(mockListRegistrant).toHaveBeenCalledTimes(1)
    expect(mockPageBuildProject).toHaveBeenCalledWith({
      projectCate: '',
      registrant: '',
      keyword: '',
      pageNo: 1,
      pageSize: 5,
      manager: '',
      engineer: '',
      startTime: '',
      endTime: '',
      areaName: '',
      bidDate: ''
    })

    const dialog = wrapper.findComponent({ name: 'ElDialog' })
    expect(dialog.props('appendToBody')).toBe(true)

    const body = new DOMWrapper(document.body)
    expect(body.text()).toContain('项目编号')
    expect(body.text()).toContain('HF-2026-001')
    expect(body.find('.reset-btn').exists()).toBe(false)
  })

  it('传 flag / compact 模式发送 5 键载荷，支持 projectCateName 第二列与重置按钮', async () => {
    const wrapper = mount(OaBuildProjectSelectDialog, {
      props: {
        visible: true,
        flag: 6,
        queryMode: 'compact',
        secondColumn: 'projectCateName',
        showReset: true
      },
      global: { plugins: [ElementPlus] }
    })
    activeWrapper = wrapper
    await flushPromises()

    expect(mockPageBuildProject).toHaveBeenCalledWith({
      registrant: '',
      keyword: '',
      pageNo: 1,
      pageSize: 5,
      flag: 6
    })

    const body = new DOMWrapper(document.body)
    expect(body.text()).toContain('项目类别')
    expect(body.text()).toContain('公路工程')
    expect(body.find('.reset-btn').exists()).toBe(true)

    const keywordInput = body.find('.filter-input input')
    await keywordInput.setValue('大桥')
    await body.find('.search-btn').trigger('click')
    await flushPromises()
    expect(mockPageBuildProject).toHaveBeenLastCalledWith({
      registrant: '',
      keyword: '大桥',
      pageNo: 1,
      pageSize: 5,
      flag: 6
    })

    await body.find('.reset-btn').trigger('click')
    await flushPromises()
    expect(mockPageBuildProject).toHaveBeenLastCalledWith({
      registrant: '',
      keyword: '',
      pageNo: 1,
      pageSize: 5,
      flag: 6
    })
  })

  it('重开弹窗全量重置查询条件与选中态（铁律 5 修复）', async () => {
    const wrapper = mount(OaBuildProjectSelectDialog, {
      props: { visible: true, flag: 2 },
      global: { plugins: [ElementPlus] }
    })
    activeWrapper = wrapper
    await flushPromises()

    const body = new DOMWrapper(document.body)
    await body.find('.filter-input input').setValue('沪宁')
    await body.find('.search-btn').trigger('click')
    await flushPromises()

    const table = wrapper.findComponent({ name: 'ElTable' })
    table.vm.$emit('row-click', SAMPLE_PROJECTS[0])
    await flushPromises()
    expect(body.find('.confirm-btn').attributes('disabled')).toBeUndefined()

    await wrapper.setProps({ visible: false })
    await flushPromises()
    await wrapper.setProps({ visible: true })
    await flushPromises()

    expect(mockPageBuildProject).toHaveBeenLastCalledWith({
      registrant: '',
      keyword: '',
      pageNo: 1,
      pageSize: 5,
      flag: 2
    })
    expect(body.find('.confirm-btn').attributes('disabled')).toBeDefined()
  })

  it('传入 selectedProjectId 时列表加载后自动回填选中对象，无需重选即可确定；防 Jackson 空串', async () => {
    const wrapper = mount(OaBuildProjectSelectDialog, {
      props: {
        visible: true,
        selectedProjectId: '202'
      },
      global: { plugins: [ElementPlus] }
    })
    activeWrapper = wrapper
    await flushPromises()

    const body = new DOMWrapper(document.body)
    const confirmBtn = body.find('.confirm-btn')
    expect(confirmBtn.attributes('disabled')).toBeUndefined()

    await confirmBtn.trigger('click')
    expect(wrapper.emitted('confirm')).toEqual([[SAMPLE_PROJECTS[1]]])
    expect(wrapper.emitted('update:visible')).toEqual([[false]])
    expect(wrapper.emitted('cancel')).toBeFalsy()

    // 传入 Jackson "" 空串不应误选中任何行
    await wrapper.setProps({ visible: false, selectedProjectId: '' })
    await flushPromises()
    await wrapper.setProps({ visible: true, selectedProjectId: '' })
    await flushPromises()
    expect(body.find('.confirm-btn').attributes('disabled')).toBeDefined()
  })

  it('取消按钮与弹窗关闭图标均同步派发 update:visible(false) 与 cancel', async () => {
    const wrapper = mount(OaBuildProjectSelectDialog, {
      props: { visible: true },
      global: { plugins: [ElementPlus] }
    })
    activeWrapper = wrapper
    await flushPromises()

    const body = new DOMWrapper(document.body)
    await body.find('.cancel-btn').trigger('click')
    expect(wrapper.emitted('update:visible')).toEqual([[false]])
    expect(wrapper.emitted('cancel')).toHaveLength(1)

    const dialog = wrapper.findComponent({ name: 'ElDialog' })
    dialog.vm.$emit('update:modelValue', false)
    await flushPromises()
    expect(wrapper.emitted('update:visible')).toEqual([[false], [false]])
    expect(wrapper.emitted('cancel')).toHaveLength(2)
  })

  it('接口异常时安全降级为空列表且翻页透传最新页码', async () => {
    mockPageBuildProject.mockRejectedValueOnce(new Error('network error'))
    const wrapper = mount(OaBuildProjectSelectDialog, {
      props: { visible: true },
      global: { plugins: [ElementPlus] }
    })
    activeWrapper = wrapper
    await flushPromises()

    const body = new DOMWrapper(document.body)
    expect(body.find('.confirm-btn').attributes('disabled')).toBeDefined()

    mockPageBuildProject.mockResolvedValueOnce(makePageResult(SAMPLE_PROJECTS, 12))
    const pagination = wrapper.findComponent({ name: 'ElPagination' })
    pagination.vm.$emit('current-change', 2)
    await flushPromises()
    expect(mockPageBuildProject).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 2, pageSize: 5 })
    )
  })
})
