/**
 * T-0036 印章证照组单测 ①：公章/项目章使用统计（/stat/sealuse、/stat/projectsealuse）
 *
 * 对照旧① views/stat/projectSealUse/Index.vue、旧② views/stat/sealUse/Index.vue
 * （两页 diff 实测仅 wfCode 差异）：
 * - 纯函数：param 构造（含 startTime/endTime 空值丢键语义、statType 链路改写）、
 *   导出参数全键保留、起止倒置双侧文案、走势/饼图装配（LI-118④ 不注入颜色）、
 *   dateFormat 过滤器等价格式化
 * - 视图 mount 冒烟：查询链路串行四连发（pageSealUse → statTrend → statTimes×2）、
 *   pageNo 回写 pageNum、表格列格式化、两视图 wfCode 区分、导出按钮权限显隐
 * src/api/stat 以 vi.mock 替换，不依赖真实后端（D19）
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { mockElMessage } from '../../../helpers'
import {
  buildSealUseExportParams,
  buildSealUseOrgPieOption,
  buildSealUseQuery,
  buildSealUseSealPieOption,
  buildSealUseTrendOption,
  checkStatDateSide,
  formatStatCellDate
} from '@/modules/stat/composables/useSealUseStat'
import StatSealUseView from '@/modules/stat/views/StatSealUseView.vue'
import StatProjectSealUseView from '@/modules/stat/views/StatProjectSealUseView.vue'

/* ---------------- src/api/stat mock（本页涉及函数） ---------------- */

const apiMocks = vi.hoisted(() => ({
  pageSealUseApi: vi.fn(),
  sealStatTrendApi: vi.fn(),
  sealStatTimesApi: vi.fn(),
  exportSealUseApi: vi.fn(),
  getSmDictValByKeyCodeApi: vi.fn(),
  getCustomDictValByKeyCodeApi: vi.fn()
}))

vi.mock('@/api/stat', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/stat')>()),
  ...apiMocks
}))

/* ---------------- OaChart 组件 stub ----------------
 * jsdom 无 canvas 实现，echarts canvas 渲染会抛 "Cannot set properties of null"；
 * 公共件 OaChart 本身已有 tests/unit/components/charts/oa-chart.spec.ts 覆盖
 * （该文件以 renderer:'svg' 实测），此处以轻量 stub 断言挂载与空态，不重复测渲染。
 */
vi.mock('@/components/charts/OaChart.vue', async () => {
  const { defineComponent, h } = await import('vue')
  return {
    default: defineComponent({
      name: 'OaChart',
      props: {
        option: { type: Object, default: undefined },
        empty: { type: Boolean, default: false },
        height: { type: String, default: '320px' },
        loading: { type: Boolean, default: false }
      },
      setup(props: { empty?: boolean }) {
        return () => h('div', { class: 'oa-chart-stub' }, props.empty ? '暂无数据' : '图表')
      }
    })
  }
})

/** 明细分页 fixture（字段对齐旧① fields） */
const PAGE_ROW = {
  applyManName: '张三',
  orgName: '工程部',
  sealName: '公章A',
  practiceSeal: '执业印鉴A',
  isProject: 1,
  projectName: '某某项目',
  useDesc: '投标文件盖章',
  applyDate: '2026-01-02 10:00:00'
}

function mockFullChain() {
  apiMocks.pageSealUseApi.mockResolvedValue({
    list: [PAGE_ROW],
    total: 21,
    pages: 3,
    pageNum: 2,
    pageSize: 10
  })
  apiMocks.sealStatTrendApi.mockResolvedValue([
    { xAxis: '2026-01', yAxis: 3 },
    { xAxis: '2026-02', yAxis: 5 }
  ])
  apiMocks.sealStatTimesApi.mockResolvedValue({
    list: [
      { orgName: '工程部', sealName: '公章A', times: 7 },
      { orgName: '', sealName: '', times: 2 }
    ],
    total: 2,
    pages: 1
  })
  apiMocks.getSmDictValByKeyCodeApi.mockResolvedValue([{ keyValue: '30', valueName: '本月' }])
  apiMocks.getCustomDictValByKeyCodeApi.mockResolvedValue([
    { keyValue: '公章A', valueName: '公章A' }
  ])
  apiMocks.exportSealUseApi.mockResolvedValue({ filename: '公章使用统计.xlsx' })
}

/** jsdom 无 ResizeObserver，图表页签挂载前打桩 */
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  vi.clearAllMocks()
  mockFullChain()
  vi.stubGlobal('ResizeObserver', ResizeObserverStub)
  mockElMessage()
})

afterEach(() => {
  vi.unstubAllGlobals()
  document.querySelectorAll('.el-overlay, .el-popper').forEach((node) => node.remove())
})

/* ==================== 一、纯函数：param 构造 ==================== */

describe('buildSealUseQuery 查询链路请求体（旧①:152-164,317-319）', () => {
  const emptyRange = { dateMod: '', someYear: '', startTime: '', endTime: '' }
  const emptyFilter = { sealDesc: '', orgName: '', isProject: '' }

  it('默认形态：全键在位、statType 恒空串、起止时间空值为 undefined（JSON 丢键语义，G-04）', () => {
    const body = buildSealUseQuery(emptyFilter, emptyRange, { pageNo: 1, pageSize: 10 }, 'sealUse')
    expect(body).toMatchObject({
      isProject: '',
      dateMod: '',
      someYear: '',
      orgName: '',
      statType: '',
      sealDesc: '',
      pageNo: 1,
      pageSize: 10,
      wfCode: 'sealUse'
    })
    expect(body.startTime).toBeUndefined()
    expect(body.endTime).toBeUndefined()
  })

  it('带筛选：起止时间转 yyyy-MM-dd 字符串（旧 util.formatTime 实际输出）', () => {
    const body = buildSealUseQuery(
      { sealDesc: '公章A', orgName: '工程部', isProject: '1' },
      { dateMod: 365, someYear: 2018, startTime: '2026-01-01', endTime: '2026-01-31' },
      { pageNo: 3, pageSize: 10 },
      'projectSealUse'
    )
    expect(body).toMatchObject({
      sealDesc: '公章A',
      orgName: '工程部',
      isProject: '1',
      dateMod: 365,
      someYear: 2018,
      startTime: '2026-01-01',
      endTime: '2026-01-31',
      pageNo: 3,
      wfCode: 'projectSealUse'
    })
  })

  it('statType 链路改写：占比两次调用分别为 1（按部门）/2（按公章）（旧①:334,342）', () => {
    const filter = emptyFilter
    const range = emptyRange
    expect(
      buildSealUseQuery(filter, range, { pageNo: 1, pageSize: 10 }, 'sealUse', 1).statType
    ).toBe(1)
    expect(
      buildSealUseQuery(filter, range, { pageNo: 1, pageSize: 10 }, 'sealUse', 2).statType
    ).toBe(2)
  })
})

describe('buildSealUseExportParams 导出参数（旧①:377-387 全键拼接）', () => {
  it('空值键原样保留（含 statType:""），起止空值回空串而非丢键（键集与旧一致）', () => {
    const params = buildSealUseExportParams(
      { sealDesc: '', orgName: '', isProject: '' },
      { dateMod: '', someYear: '', startTime: '', endTime: '' },
      { pageNo: 1, pageSize: 10 },
      'sealUse'
    )
    expect(params).toEqual({
      isProject: '',
      dateMod: '',
      someYear: '',
      startTime: '',
      endTime: '',
      orgName: '',
      statType: '',
      sealDesc: '',
      pageNo: 1,
      pageSize: 10,
      wfCode: 'sealUse'
    })
  })

  it('wfCode 随页区分：projectSealUse（两页共用端点仅靠 wfCode 区分，g1·G-19）', () => {
    const params = buildSealUseExportParams(
      { sealDesc: '', orgName: '', isProject: '' },
      { dateMod: '', someYear: '', startTime: '2026-01-01', endTime: '' },
      { pageNo: 2, pageSize: 10 },
      'projectSealUse'
    )
    expect(params.wfCode).toBe('projectSealUse')
    expect(params.startTime).toBe('2026-01-01')
    expect(params.endTime).toBe('')
  })
})

/* ==================== 二、纯函数：起止倒置与格式化 ==================== */

describe('checkStatDateSide 起止倒置双侧（旧①:247-261 双 watch）', () => {
  it('开始晚于结束：清开始侧，提示「开始时间不能晚于结束时间」', () => {
    expect(checkStatDateSide('startTime', '2026-02-01', '2026-01-01')).toEqual({
      violated: true,
      clearValue: '',
      message: '开始时间不能晚于结束时间'
    })
  })

  it('结束早于开始：清结束侧，提示「结束时间不能早于开始时间」（与骨架单侧文案不同）', () => {
    expect(checkStatDateSide('endTime', '2026-02-01', '2026-01-01')).toEqual({
      violated: true,
      clearValue: '',
      message: '结束时间不能早于开始时间'
    })
  })

  it('另一侧为空不校验；同日不视为倒置', () => {
    expect(checkStatDateSide('startTime', '2026-02-01', '').violated).toBe(false)
    expect(checkStatDateSide('endTime', '', '2026-01-01').violated).toBe(false)
    expect(checkStatDateSide('startTime', '2026-01-01', '2026-01-01').violated).toBe(false)
  })
})

describe('formatStatCellDate 表格日期列（旧 dateFormat 过滤器等价）', () => {
  it("带时分秒字符串 → yyyy-MM-dd（'-'→'/' 本地解析语义）", () => {
    expect(formatStatCellDate('2026-01-02 10:00:00')).toBe('2026-01-02')
  })

  it('空值回空串；毫秒时间戳按本地时区解析；非法值回空串', () => {
    expect(formatStatCellDate('')).toBe('')
    expect(formatStatCellDate(undefined)).toBe('')
    expect(formatStatCellDate(new Date(2026, 0, 2).getTime())).toBe('2026-01-02')
    expect(formatStatCellDate('not-a-date')).toBe('')
  })
})

/* ==================== 三、纯函数：图表装配（LI-118④） ==================== */

describe('buildSealUseTrendOption 走势柱图（旧①:123-125,328-332）', () => {
  it('labels=xAxis、单序列「公章使用次数(次)」、bar 类型', () => {
    const option = buildSealUseTrendOption([
      { xAxis: '2026-01', yAxis: 3 },
      { xAxis: '2026-02', yAxis: 5 }
    ])
    expect((option.xAxis as { data?: string[] }).data).toEqual(['2026-01', '2026-02'])
    expect(option.series).toEqual([{ name: '公章使用次数(次)', type: 'bar', data: [3, 5] }])
  })

  it('不注入颜色（色盘由 OaChart 按令牌统一注入）', () => {
    expect('color' in buildSealUseTrendOption([{ xAxis: 'x', yAxis: 1 }])).toBe(false)
  })

  it('空数据 → 空轴空序列（空图不渲染由 OaChart empty 态承接）', () => {
    const option = buildSealUseTrendOption([])
    expect((option.xAxis as { data?: string[] }).data).toEqual([])
    expect(option.series).toEqual([{ name: '公章使用次数(次)', type: 'bar', data: [] }])
  })
})

describe('buildSealUseOrgPieOption / buildSealUseSealPieOption 占比饼图（旧①:336-348）', () => {
  const rows = [
    { orgName: '工程部', sealName: '公章A', times: 7 },
    { orgName: '', sealName: '', times: 2 }
  ]

  it('部门饼：labels 取 orgName||未知、数值取 times，且启用防裁切滚动图例与防重叠标签', () => {
    const option = buildSealUseOrgPieOption(rows)
    expect(option.legend).toMatchObject({
      type: 'scroll',
      top: 4,
      left: 16,
      right: 16
    })
    // series 为单序列形态，断言数组后取首项
    const series = (
      option.series as Array<{
        data?: Array<{ name: string; value: number }>
        labelLayout?: { hideOverlap?: boolean }
      }>
    )[0]
    expect(series.data).toEqual([
      { name: '工程部', value: 7 },
      { name: '未知', value: 2 }
    ])
    expect(series.labelLayout).toEqual({ hideOverlap: true })
    expect('color' in option).toBe(false)
  })

  it('公章饼：labels 取 sealName||未知、数值取 times，且启用防裁切滚动图例与防重叠标签', () => {
    const option = buildSealUseSealPieOption(rows)
    expect(option.legend).toMatchObject({
      type: 'scroll',
      top: 4,
      left: 16,
      right: 16
    })
    const series = (
      option.series as Array<{
        data?: Array<{ name: string; value: number }>
        labelLayout?: { hideOverlap?: boolean }
      }>
    )[0]
    expect(series.data).toEqual([
      { name: '公章A', value: 7 },
      { name: '未知', value: 2 }
    ])
    expect(series.labelLayout).toEqual({ hideOverlap: true })
  })
})

/* ==================== 四、视图 mount 冒烟 ==================== */

describe('StatSealUseView 公章使用统计 mount 冒烟', () => {
  it('挂载即串行四连发（明细→走势→占比×2），pageNo 回写 pageNum（旧①:312-354）', async () => {
    const wrapper = mount(StatSealUseView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(apiMocks.pageSealUseApi).toHaveBeenCalledTimes(1)
    expect(apiMocks.pageSealUseApi.mock.calls[0][0]).toMatchObject({
      wfCode: 'sealUse',
      statType: '',
      pageNo: 1,
      pageSize: 10
    })
    expect(apiMocks.pageSealUseApi.mock.calls[0][0].startTime).toBeUndefined()
    expect(apiMocks.sealStatTrendApi).toHaveBeenCalledTimes(1)
    // 占比一鱼两吃：statType 1 → 2（旧①:334,342）
    expect(apiMocks.sealStatTimesApi.mock.calls[0][0]).toMatchObject({ statType: 1 })
    expect(apiMocks.sealStatTimesApi.mock.calls[1][0]).toMatchObject({ statType: 2 })

    // 表格列渲染与格式化（旧①:165-174 fields）
    const text = wrapper.text()
    expect(text).toContain('申请人')
    expect(text).toContain('公章申请部门')
    expect(text).toContain('张三')
    expect(text).toContain('某某项目')
    expect(text).toContain('2026-01-02')
    wrapper.unmount()
  })

  it('两份字典加载：dateMod 系统字典 + sealDesc 用户字典（旧①:265-270）', async () => {
    const wrapper = mount(StatSealUseView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    expect(apiMocks.getSmDictValByKeyCodeApi).toHaveBeenCalledWith('dateMod')
    expect(apiMocks.getCustomDictValByKeyCodeApi).toHaveBeenCalledWith('sealDesc')
    wrapper.unmount()
  })

  it('未持权限码时导出按钮隐藏（旧 isDownLoad=false；rpt:sealUse:export）', async () => {
    const wrapper = mount(StatSealUseView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    expect(wrapper.text()).not.toContain('导出')
    wrapper.unmount()
  })

  it('查询回第 1 页并重发整链（旧①:365-369 onSearch）', async () => {
    const wrapper = mount(StatSealUseView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    // 首查响应 pageNum=2，pageNo 已被回写为 2（旧①:323）
    expect(apiMocks.pageSealUseApi.mock.calls[0][0].pageNo).toBe(1)
    const searchButton = wrapper.findAll('button').find((item) => item.text().trim() === '查询')
    expect(searchButton).toBeTruthy()
    apiMocks.pageSealUseApi.mockClear()
    await searchButton?.trigger('click')
    await flushPromises()
    expect(apiMocks.pageSealUseApi.mock.calls[0][0]).toMatchObject({ pageNo: 1 })
    wrapper.unmount()
  })

  it('切换统计图表页签渲染三张图（OaChart，旧①:120-138；仅本地切换不重发请求）', async () => {
    const wrapper = mount(StatSealUseView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    const radios = wrapper.findAll('.el-radio-button__original-radio')
    expect(radios.length).toBe(2)
    apiMocks.pageSealUseApi.mockClear()
    await radios[1].setValue()
    await flushPromises()
    const text = wrapper.text()
    expect(text).toContain('用章申请走势图')
    expect(text).toContain('部门用章占比图(次)')
    expect(text).toContain('公章占比图(次)')
    expect(wrapper.findComponent({ name: 'OaChart' }).exists()).toBe(true)
    // 切换不发请求（旧①:356-358 handleType 仅本地切换）
    expect(apiMocks.pageSealUseApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})

describe('StatProjectSealUseView 项目章使用统计 mount 冒烟（唯一实质差异 wfCode）', () => {
  it('同一查询链路以 wfCode=projectSealUse 发起（旧①:163）', async () => {
    const wrapper = mount(StatProjectSealUseView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    expect(apiMocks.pageSealUseApi.mock.calls[0][0]).toMatchObject({
      wfCode: 'projectSealUse',
      statType: '',
      pageNo: 1,
      pageSize: 10
    })
    // 同一面板结构：筛选项与明细列照常渲染
    expect(wrapper.text()).toContain('公章名称')
    expect(wrapper.text()).toContain('执业印鉴名称')
    wrapper.unmount()
  })
})
