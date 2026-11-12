/**
 * T-0036 印章证照组单测 ②：证照返还统计（/stat/licenceback）
 *
 * 对照旧③ views/stat/licenceBack/Index.vue（500 行）：
 * - 纯函数：类型树「全部」根包装与 treeSel 落值（cateId 动态键，g1·G-09）、
 *   param 构造（无 statType/wfCode；startTime/endTime 空值丢键）、导出参数全键保留、
 *   行点击跳转 query 构造（isH 恒 '1'，g1·G-07）
 * - 视图 mount 冒烟：分页响应取 res.data.pageInfo、行点击整行跳 /flow/useLicenceApply/、
 *   导出按钮权限显隐（rpt:licenceBack:export）、死代码不承接（无图表页签/无走势请求）
 * src/api/stat 以 vi.mock 替换，不依赖真实后端（D19）
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus, { ElMessage } from 'element-plus'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { configurePermissionAccessor } from '@/core/permission'
import LicenceBackCateTreeSelect from '@/modules/stat/components/LicenceBackCateTreeSelect.vue'
import {
  buildLicenceBackCateTreeOptions,
  buildLicenceBackExportParams,
  buildLicenceBackQuery,
  buildLicenceBackRowRoute,
  resolveLicenceBackCateSelect
} from '@/modules/stat/composables/useLicenceBackStat'
import StatLicenceBackView from '@/modules/stat/views/StatLicenceBackView.vue'

/* ---------------- src/api/stat mock（本页涉及函数） ---------------- */

const apiMocks = vi.hoisted(() => ({
  pageLicenceBackApi: vi.fn(),
  exportLicenceBackApi: vi.fn(),
  getSmDictValByKeyCodeApi: vi.fn(),
  getLicenceCateTreeApi: vi.fn()
}))

vi.mock('@/api/stat', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/stat')>()),
  ...apiMocks
}))

/** 明细 fixture（字段对齐旧③ fields，含行点击跳转所需流程键） */
const PAGE_ROW = {
  seqId: 9,
  applyManName: '张三',
  applyDate: '2026-01-02 09:00:00',
  ownerName: '张某',
  cateName: '注册类',
  professionalName: '建造师',
  useDesc: '投标借证',
  useTime: '2026-01-03 00:00:00',
  backTime: '2026-01-06 00:00:00',
  dayFee: 100,
  useDay: 3,
  totalFee: 300,
  finishTime: '2026-01-06 18:00:00',
  wfInstId: 9001,
  procInstId: 82,
  tacheCode: 'T001',
  taskId: 501,
  userId: 7
}

function mockPage() {
  apiMocks.pageLicenceBackApi.mockResolvedValue({
    pageInfo: { list: [PAGE_ROW], total: 11, pages: 2, pageNum: 1, pageSize: 10 },
    sumTimes: 11
  })
  apiMocks.getSmDictValByKeyCodeApi.mockResolvedValue([{ keyValue: '30', valueName: '本月' }])
  apiMocks.getLicenceCateTreeApi.mockResolvedValue({
    cateId: 0,
    cateName: 'root',
    subCates: [
      { cateId: 11, cateName: '注册类', subCates: [{ cateId: 111, cateName: '一级建造师' }] }
    ]
  })
  apiMocks.exportLicenceBackApi.mockResolvedValue({ filename: '证照返还统计.xlsx' })
}

function createTestRouter(): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/flow/useLicenceApply/', component: { render: () => null } },
      { path: '/:pathMatch(.*)*', component: { render: () => null } }
    ]
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  mockPage()
  vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
})

afterEach(() => {
  // 还原权限访问器，避免污染兄弟用例
  configurePermissionAccessor({ getPermissions: () => [], getMenuList: () => [] })
  document.querySelectorAll('.el-overlay, .el-popper').forEach((node) => node.remove())
})

/* ==================== 一、纯函数 ==================== */

describe('buildLicenceBackCateTreeOptions 类型树（旧③:283-288,333-338）', () => {
  it("返回体根 subCates 挂到手工「全部」根节点（cateId='0'）下", () => {
    const subCates = [{ cateId: 11, cateName: '注册类', subCates: [] }]
    const options = buildLicenceBackCateTreeOptions(subCates)
    expect(options).toHaveLength(1)
    expect(options[0]).toMatchObject({ cateId: '0', cateName: '全部' })
    expect(options[0].subCates).toEqual(subCates)
  })

  it('subCates 空缺时兜底空数组', () => {
    const options = buildLicenceBackCateTreeOptions(undefined)
    expect(options[0].subCates).toEqual([])
  })
})

describe('resolveLicenceBackCateSelect treeSel 落值（旧③:339-343）', () => {
  it('普通节点：cateName/cateId 原样', () => {
    expect(resolveLicenceBackCateSelect({ cateId: 11, cateName: '注册类' })).toEqual({
      cateName: '注册类',
      cateId: 11
    })
  })

  it("「全部」根节点：cateId='0' 照带上送（g1·G-09），cateName 置空（旧根节点无 cateName）", () => {
    expect(resolveLicenceBackCateSelect({ cateId: '0', cateName: '全部' })).toEqual({
      cateName: '',
      cateId: '0'
    })
  })
})

describe('buildLicenceBackQuery 明细请求体（旧③:179-190,377-384）', () => {
  const emptyFilter = { ownerName: '', cateName: '', professionalName: '', cateId: undefined }
  const emptyRange = { dateMod: '', someYear: '', startTime: '', endTime: '' }

  it('默认形态：无 statType/wfCode 键；cateId 未选不存在；起止空值 undefined（丢键）', () => {
    const body = buildLicenceBackQuery(emptyFilter, emptyRange, { pageNo: 1, pageSize: 10 })
    expect(body).toEqual({
      dateMod: '',
      someYear: '',
      startTime: undefined,
      endTime: undefined,
      ownerName: '',
      cateName: '',
      professionalName: '',
      pageNo: 1,
      pageSize: 10
    })
    expect('statType' in body).toBe(false)
    expect('wfCode' in body).toBe(false)
    expect('cateId' in body).toBe(false)
  })

  it("选中类型后动态携带 cateId（含「全部」根 '0'）；起止转 yyyy-MM-dd", () => {
    const body = buildLicenceBackQuery(
      { ownerName: '张某', cateName: '', professionalName: '建造师', cateId: '0' },
      { dateMod: 365, someYear: 2018, startTime: '2026-01-01', endTime: '2026-01-31' },
      { pageNo: 2, pageSize: 10 }
    )
    expect(body).toMatchObject({
      ownerName: '张某',
      professionalName: '建造师',
      cateId: '0',
      dateMod: 365,
      someYear: 2018,
      startTime: '2026-01-01',
      endTime: '2026-01-31'
    })
  })
})

describe('buildLicenceBackExportParams 导出参数（旧③:452-460）', () => {
  it('全键保留（空值键原样），选中类型时含动态 cateId', () => {
    const params = buildLicenceBackExportParams(
      { ownerName: '', cateName: '', professionalName: '', cateId: 11 },
      { dateMod: '', someYear: '', startTime: '', endTime: '' },
      { pageNo: 1, pageSize: 10 }
    )
    expect(params).toEqual({
      dateMod: '',
      someYear: '',
      startTime: '',
      endTime: '',
      ownerName: '',
      cateName: '',
      professionalName: '',
      pageNo: 1,
      pageSize: 10,
      cateId: 11
    })
  })
})

describe('buildLicenceBackRowRoute 行点击跳转（旧③:461-473）', () => {
  it('跳 /flow/useLicenceApply/，六键 query 且 isH 恒 1（g1·G-07），空值兜底空串', () => {
    expect(buildLicenceBackRowRoute(PAGE_ROW)).toEqual({
      path: '/flow/useLicenceApply/',
      query: {
        wfInstId: '9001',
        procInstId: '82',
        tacheCode: 'T001',
        taskId: '501',
        isH: '1',
        userId: '7'
      }
    })
    expect(buildLicenceBackRowRoute({})).toEqual({
      path: '/flow/useLicenceApply/',
      query: {
        wfInstId: '',
        procInstId: '',
        tacheCode: '',
        taskId: '',
        isH: '1',
        userId: ''
      }
    })
  })
})

/* ==================== 二、视图 mount 冒烟 ==================== */

describe('StatLicenceBackView 证照返还统计 mount 冒烟', () => {
  it('挂载即查明细：响应取 res.data.pageInfo；不发起走势请求（死代码不承接，g1·G-06）', async () => {
    const wrapper = mount(StatLicenceBackView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(apiMocks.pageLicenceBackApi).toHaveBeenCalledTimes(1)
    expect(apiMocks.pageLicenceBackApi.mock.calls[0][0]).toMatchObject({
      pageNo: 1,
      pageSize: 10,
      ownerName: '',
      cateName: '',
      professionalName: ''
    })
    expect(apiMocks.pageLicenceBackApi.mock.calls[0][0].startTime).toBeUndefined()

    // 明细 12 列渲染与日期格式化（旧③:191-204）
    const text = wrapper.text()
    expect(text).toContain('证照类型')
    expect(text).toContain('预计还证时间')
    expect(text).toContain('张某')
    expect(text).toContain('注册类')
    expect(text).toContain('2026-01-03')
    expect(text).toContain('300')
    wrapper.unmount()
  })

  it('类型树与时间段字典加载（旧③:307-317 传 licenceType:null；axios 默认不上送 null 键，等价无参调用）', async () => {
    const wrapper = mount(StatLicenceBackView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    expect(apiMocks.getLicenceCateTreeApi).toHaveBeenCalledWith()
    expect(apiMocks.getSmDictValByKeyCodeApi).toHaveBeenCalledWith('dateMod')
    // 树选挂载且已装载「全部」根节点（cateId='0'，旧③:283-288 手工根）
    const cateSelect = wrapper.findComponent(LicenceBackCateTreeSelect)
    expect(cateSelect.exists()).toBe(true)
    expect(cateSelect.props('options')).toMatchObject([{ cateId: '0', cateName: '全部' }])
    wrapper.unmount()
  })

  it('行点击整行跳 /flow/useLicenceApply/（旧③:461-473）', async () => {
    const router = createTestRouter()
    await router.push('/')
    const wrapper = mount(StatLicenceBackView, {
      global: { plugins: [ElementPlus, router] }
    })
    await flushPromises()
    const row = wrapper.find('.el-table__row')
    expect(row.exists()).toBe(true)
    await row.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/flow/useLicenceApply/')
    expect(router.currentRoute.value.query).toMatchObject({
      wfInstId: '9001',
      isH: '1',
      userId: '7'
    })
    wrapper.unmount()
  })

  it('持 rpt:licenceBack:export 权限时导出按钮可见并走 Blob 下载（type 恒 0 等效仅权限判断）', async () => {
    configurePermissionAccessor({
      getPermissions: () => ['rpt:licenceBack:export'],
      getMenuList: () => []
    })
    const wrapper = mount(StatLicenceBackView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    const exportButton = wrapper.findAll('button').find((item) => item.text().trim() === '导出')
    expect(exportButton).toBeTruthy()
    await exportButton?.trigger('click')
    await flushPromises()
    expect(apiMocks.exportLicenceBackApi).toHaveBeenCalledTimes(1)
    expect(apiMocks.exportLicenceBackApi.mock.calls[0][0]).toMatchObject({
      pageNo: 1,
      pageSize: 10,
      cateName: ''
    })
    expect('cateId' in apiMocks.exportLicenceBackApi.mock.calls[0][0]).toBe(false)
    wrapper.unmount()
  })

  it('无权限码时导出按钮隐藏（旧③:247-249）', async () => {
    const wrapper = mount(StatLicenceBackView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    expect(wrapper.text()).not.toContain('导出')
    wrapper.unmount()
  })
})
