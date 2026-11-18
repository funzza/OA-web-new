/**
 * T-0038 G2 部门方案详情抽屉挂载测试
 *
 * 对照旧 src/views/performance/v2/schemes/DepartmentSchemeDetail.vue（只读
 * 参照 76d3468 基准）：
 * - 详情读取契约（旧 :118-133）：GET 携带 periodType/periodKey，显式选择
 *   历史版本时附加 query.version
 * - 历史版本一律只读（旧 :92-99：viewVersion !== null 判定）
 * - 可查看版本集合去重倒序（旧 :103-114：active + draft + 历史轨迹）
 * - 操作按钮按状态与历史只读显隐（旧 :67-73；部门侧无「编辑新版本」按钮）
 * - 普通读失败保留可重试通用态（旧 :127-132）
 * 全部经 vi.mock 注入，不依赖真实后端（D19）。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import DepartmentSchemeDetailDrawer from '@/modules/performance-v2-settings/components/schemes/DepartmentSchemeDetailDrawer.vue'
import { getDepartmentScheme } from '@/api/performance-v2-settings'
import type { PeriodRef, SchemeRecord } from '@/api/performance-v2-settings'

vi.mock('@/api/performance-v2-settings', () => ({
  getDepartmentScheme: vi.fn(),
  discoverPeriods: vi.fn(),
  listDepartmentSchemes: vi.fn()
}))

const getMock = vi.mocked(getDepartmentScheme)

const PERIOD: PeriodRef = { periodType: 'MONTHLY', periodKey: '2026-10' }

/** 详情 mock：DRAFT + 启用 v2 + 草稿 v3 + 历史轨迹（targetVersion 2/1 去重） */
const DRAFT_DETAIL: SchemeRecord = {
  id: 5,
  schemeId: 5,
  name: '部门方案A',
  status: 'DRAFT',
  version: 3,
  rootVersion: 1,
  activeVersion: 2,
  currentDraftVersion: 3,
  threshold: 3,
  associatedCount: 4,
  effectiveFromPeriod: { periodType: 'MONTHLY', periodKey: '2026-10' },
  levels: [
    { code: 'A1', name: '优秀', coefficient: '1.5', category: 'REWARD', description: 'x', sort: 1 },
    {
      code: 'N1',
      name: '中性',
      coefficient: '1.0000',
      category: 'NEUTRAL',
      description: '',
      sort: 2
    }
  ],
  lifecycleHistory: [
    { sequenceNo: 2, command: 'UPDATE', targetVersion: 3, createdAtUtc: '2026-09-02T08:00:00Z' },
    {
      sequenceNo: 1,
      command: 'CREATE',
      targetVersion: 1,
      createdAtUtc: '2026-09-01T00:00:00Z',
      effectiveFromPeriod: { periodType: 'MONTHLY', periodKey: '2026-10' }
    }
  ]
}

const ENABLED_DETAIL: SchemeRecord = {
  ...DRAFT_DETAIL,
  status: 'ENABLED',
  currentDraftVersion: null
}

/** 挂载并打开抽屉 */
async function mountAndOpen(props: {
  schemeId?: string | number | null
  canWrite?: boolean
}): Promise<VueWrapper> {
  const wrapper = mount(DepartmentSchemeDetailDrawer, {
    props: {
      visible: false,
      schemeId: props.schemeId ?? 5,
      period: PERIOD,
      canWrite: props.canWrite ?? true
    },
    // el-drawer 的 focus-trap（@vueuse/core）与 teleport stub 不兼容
    // （对替身容器调 addEventListener 报错）；本测试的对象是详情内容逻辑
    // 而非抽屉外壳，故以透传插槽替身渲染外壳；el-select 在 jsdom 下
    // 挂载即触发递归更新（80+ unhandled errors），同样以替身渲染
    global: {
      plugins: [ElementPlus],
      stubs: {
        teleport: true,
        'el-drawer': {
          props: ['modelValue', 'title', 'size', 'destroyOnClose'],
          template: '<div class="drawer-stub"><slot /></div>'
        },
        'el-select': {
          props: ['modelValue'],
          template: '<div class="select-stub"><slot /></div>'
        },
        // el-option 缺少 select 上下文时 setup 会直接 throw 并中断兄弟
        // 组件挂载，随之以 li 替身渲染（保留 label 文案供聚合断言）
        'el-option': {
          props: ['value', 'label'],
          template: '<li class="el-select-dropdown__item"><slot>{{ label }}</slot></li>'
        }
      }
    }
  })
  await wrapper.setProps({ visible: true })
  await flushPromises()
  return wrapper
}

/** 按文案查找按钮 */
function findButton(wrapper: VueWrapper, text: string) {
  return wrapper.findAll('button').find(function (item) {
    return item.text().trim() === text
  })
}

beforeEach(function () {
  vi.clearAllMocks()
})

describe('T-0038 DepartmentSchemeDetailDrawer：详情读取契约与渲染（旧 DepartmentSchemeDetail.vue）', function () {
  it('打开抽屉加载详情：GET 携带 periodType/periodKey 且不带 version（旧 :118-124）', async function () {
    getMock.mockResolvedValue(DRAFT_DETAIL)
    await mountAndOpen({})
    expect(getMock).toHaveBeenCalledTimes(1)
    expect(getMock).toHaveBeenCalledWith(5, { periodType: 'MONTHLY', periodKey: '2026-10' })
  })

  it('渲染基本信息与等级配置表（名称/根版本/阈值/关联部门/两行等级）', async function () {
    getMock.mockResolvedValue(DRAFT_DETAIL)
    const wrapper = await mountAndOpen({})
    const text = wrapper.text()
    expect(text).toContain('部门方案A')
    expect(text).toContain('根版本')
    expect(text).toContain('3 个月')
    expect(text).toContain('4 个')
    expect(wrapper.findAll('.el-table__row').length).toBe(2)
  })

  it('存在中性等级时渲染中性说明（旧 :46-48）', async function () {
    getMock.mockResolvedValue(DRAFT_DETAIL)
    const wrapper = await mountAndOpen({})
    expect(wrapper.text()).toContain('中性等级会重置连续链，但中性系数不必等于 1。')
  })

  it('渲染生命周期历史（命令中文 + 目标版本）（旧 :50-65）', async function () {
    getMock.mockResolvedValue(DRAFT_DETAIL)
    const wrapper = await mountAndOpen({})
    const text = wrapper.text()
    expect(text).toContain('生命周期历史')
    expect(text).toContain('创建')
    expect(text).toContain('更新')
    expect(text).toContain('v3')
  })

  it('普通读失败保留可重试通用态，重试再次发起请求（旧 :127-132）', async function () {
    getMock.mockRejectedValueOnce(new Error('boom'))
    const wrapper = await mountAndOpen({})
    expect(wrapper.text()).toContain('部门方案详情加载失败，请重试')
    const retry = findButton(wrapper, '重试')
    expect(retry).toBeTruthy()
    getMock.mockResolvedValueOnce(DRAFT_DETAIL)
    await retry!.trigger('click')
    await flushPromises()
    expect(getMock).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain('部门方案A')
  })
})

describe('T-0038 DepartmentSchemeDetailDrawer：版本选择器（旧 :23-30/:103-114）', function () {
  it('版本选择器恒显（LI-134：readOnlyVersion prop 恒 null 已移除，与旧 !null 等效）', async function () {
    getMock.mockResolvedValue(DRAFT_DETAIL)
    const wrapper = await mountAndOpen({})
    const selector = wrapper.find('.version-selector')
    expect(selector.exists()).toBe(true)
    expect(selector.text()).toContain('查看版本')
  })

  it('版本下拉聚合 active + draft + 历史轨迹并去重倒序（2,3,1,2 → 3,2,1）', async function () {
    getMock.mockResolvedValue(DRAFT_DETAIL)
    const wrapper = await mountAndOpen({})
    const options = wrapper.findAll('.el-select-dropdown__item')
    // 「当前版本」+ v3 + v2 + v1（targetVersion 2 与 activeVersion 去重）
    expect(
      options.map(function (item) {
        return item.text().trim()
      })
    ).toEqual(['当前版本', 'v3', 'v2', 'v1'])
  })

  it('选择历史版本后附加 query.version 并显示只读标记、隐藏操作按钮（旧 :67-73/:92-99）', async function () {
    getMock.mockResolvedValue(DRAFT_DETAIL)
    const wrapper = await mountAndOpen({})
    // jsdom 下 Element Plus 下拉交互触发 ElSelect 递归更新，故经组件
    // 暴露的 viewVersion/loadDetail（defineExpose 测试面）注入历史版本
    // 场景（真实交互由 el-select @change 触发 loadDetail）
    const vm = wrapper.vm as InstanceType<typeof DepartmentSchemeDetailDrawer> & {
      viewVersion: number
      loadDetail: () => void
    }
    vm.viewVersion = 1
    vm.loadDetail()
    await flushPromises()
    expect(getMock).toHaveBeenLastCalledWith(5, {
      periodType: 'MONTHLY',
      periodKey: '2026-10',
      version: 1
    })
    expect(wrapper.text()).toContain('历史版本（只读）')
    expect(findButton(wrapper, '编辑')).toBeUndefined()
    expect(findButton(wrapper, '复制为新方案')).toBeUndefined()
  })
})

describe('T-0038 DepartmentSchemeDetailDrawer：操作按钮显隐与事件（旧 :67-73）', function () {
  it('DRAFT + 可写：编辑/复制为新方案/启用/删除草稿可见并 emit 正确事件', async function () {
    getMock.mockResolvedValue(DRAFT_DETAIL)
    const wrapper = await mountAndOpen({})
    expect(findButton(wrapper, '编辑')).toBeTruthy()
    expect(findButton(wrapper, '复制为新方案')).toBeTruthy()
    expect(findButton(wrapper, '启用')).toBeTruthy()
    expect(findButton(wrapper, '删除草稿')).toBeTruthy()
    expect(findButton(wrapper, '停用')).toBeUndefined()

    await findButton(wrapper, '编辑')!.trigger('click')
    await findButton(wrapper, '复制为新方案')!.trigger('click')
    await findButton(wrapper, '启用')!.trigger('click')
    await findButton(wrapper, '删除草稿')!.trigger('click')
    const emitted = wrapper.emitted()
    expect(emitted['edit']).toEqual([[5]])
    expect(emitted['copy']).toEqual([[5]])
    expect(emitted['lifecycle']).toEqual([
      [{ action: 'enable', record: DRAFT_DETAIL }],
      [{ action: 'delete', record: DRAFT_DETAIL }]
    ])
  })

  it('ENABLED + 可写：仅复制为新方案/停用可见', async function () {
    getMock.mockResolvedValue(ENABLED_DETAIL)
    const wrapper = await mountAndOpen({})
    expect(findButton(wrapper, '停用')).toBeTruthy()
    expect(findButton(wrapper, '编辑')).toBeUndefined()
    expect(findButton(wrapper, '启用')).toBeUndefined()
    expect(findButton(wrapper, '删除草稿')).toBeUndefined()
  })

  it('Jackson null -> "" 防御：rootVersion/threshold/sequenceNo 为空串时不显示"个月"并兜底 "-"', async function () {
    const wireDetail: SchemeRecord = JSON.parse(
      JSON.stringify({
        ...DRAFT_DETAIL,
        rootVersion: '',
        threshold: '',
        lifecycleHistory: [
          {
            sequenceNo: '',
            command: 'UPDATE',
            targetVersion: 3,
            createdAtUtc: '2026-09-02T08:00:00Z'
          },
          {
            sequenceNo: '',
            command: 'CREATE',
            targetVersion: 1,
            createdAtUtc: '2026-09-01T00:00:00Z'
          }
        ]
      })
    )
    getMock.mockResolvedValue(wireDetail)
    const wrapper = await mountAndOpen({})
    const text = wrapper.text()
    expect(text).not.toContain(' 个月')
    expect(text).toContain('连续月阈值-')
    expect(text).toContain('根版本-')
    expect(wrapper.findAll('.el-timeline-item').length).toBe(2)
    expect(text).toContain('创建')
    expect(text).toContain('更新')
  })

  it('只读权限：不渲染任何操作按钮', async function () {
    getMock.mockResolvedValue(DRAFT_DETAIL)
    const wrapper = await mountAndOpen({ canWrite: false })
    expect(findButton(wrapper, '编辑')).toBeUndefined()
    expect(findButton(wrapper, '复制为新方案')).toBeUndefined()
    expect(findButton(wrapper, '启用')).toBeUndefined()
  })
})
