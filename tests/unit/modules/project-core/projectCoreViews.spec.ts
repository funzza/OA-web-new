/**
 * T-0032 在建项目核心视图单元测试（T-0067 补强）
 * 覆盖：7 条路由、主要视图挂载、同路由 ?projectId= 切换全量重置、Jackson2Object 空串防御
 * （'' 不被算作 0）、修改记录/主材弹窗重开全字段重置、LI-024/LI-111 回归与文件行数门禁。
 * 全部接口经 mock，不依赖真实后端（D19）。
 * 纯接口契约用例已迁至 projectCoreGates.spec.ts（满足单文件 ≤400 行门禁）。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { httpClient } from '@/core/http'
import { permissionDirective } from '@/core/permission'
import { useAuthStore } from '@/stores/auth'
import * as buildApi from '@/api/project/build'
import * as projectCoreApi from '@/api/project/core'
import * as dictApi from '@/api/sys/dict'
import * as areaApi from '@/api/system/entConfig'
import { projectCoreRoutes } from '@/modules/project-core/routes'
import ProjectListView from '@/modules/project-core/views/ProjectListView.vue'
import ProjectEditView from '@/modules/project-core/views/ProjectEditView.vue'
import ProjectDetailView from '@/modules/project-core/views/ProjectDetailView.vue'
import ProjectDetailIndexView from '@/modules/project-core/views/ProjectDetailIndexView.vue'
import ProjectSubItemManageView from '@/modules/project-core/views/ProjectSubItemManageView.vue'
import ProjectDetailRecordDialog from '@/modules/project-core/components/detail/ProjectDetailRecordDialog.vue'
import MaterialsWindowDialog from '@/modules/project-core/components/detail/MaterialsWindowDialog.vue'
import SubItemBasicInfo from '@/modules/project-core/components/subitem/SubItemBasicInfo.vue'
import SubItemBillOfMaterials from '@/modules/project-core/components/subitem/SubItemBillOfMaterials.vue'
import SubItemContract from '@/modules/project-core/components/subitem/SubItemContract.vue'
import SubItemCostWorkTable from '@/modules/project-core/components/subitem/SubItemCostWorkTable.vue'
import type { PageResult } from '@/types/api'
import type { ProjectBaseModel, ProjectDetailData } from '@/api/project/coreTypes'

function ok<T>(data: T) {
  return { code: 0, data }
}
/** 统一 mock 适配器：所有接口返回空分页结构，视图不发起真实请求（D19） */
function installAdapter(): void {
  httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const empty = { list: [], total: 0, pageNo: 1, pageSize: 10, pages: 0 }
    const response = {
      data: ok({ ...empty, pageInfo: empty }),
      status: 200,
      statusText: 'OK',
      headers: {},
      config
    }
    return response as AxiosResponse
  }
}

beforeEach(() => {
  setActivePinia(createPinia())
  installAdapter()
})
afterEach(() => {
  vi.restoreAllMocks()
})

describe('T-0067 路由注册', () => {
  it('7 条路由路径/名称/标题/重定向逐条对齐', () => {
    expect(projectCoreRoutes).toHaveLength(7)
    const expected: Array<[string, string, string]> = [
      ['/project', 'project', '项目管理'],
      ['/project/index', 'projectindex', '项目查询'],
      ['/project/maintain', 'projectMaintain', '项目维护'],
      ['/project/edit', 'projectEdit', '项目登记'],
      ['/project/detail', 'projectDetail', '项目详情'],
      ['/project/detailIndex', 'detailIndex', '项目详情首页'],
      ['/project/detailProjectEdit', 'detailProjectEdit', '项目详情']
    ]
    expected.forEach(([routePath, name, title]) => {
      const route = projectCoreRoutes.find((item) => item.path === routePath)
      expect(route, `缺少路由 ${routePath}`).toBeTruthy()
      expect(route?.name).toBe(name)
      expect(route?.meta?.title).toBe(title)
    })
    expect(projectCoreRoutes.find((item) => item.path === '/project')?.redirect).toBe(
      '/project/index'
    )
  })
  it('详情三路由命中旧 ignoreAuthPage 白名单（skipMenuAuth）', () => {
    for (const routePath of [
      '/project/detail',
      '/project/detailIndex',
      '/project/detailProjectEdit'
    ]) {
      expect(
        projectCoreRoutes.find((item) => item.path === routePath)?.meta?.skipMenuAuth,
        `${routePath} 未标记`
      ).toBe(true)
    }
  })
  it('6 个业务组件均为懒加载（/project 重定向除外）', () => {
    expect(projectCoreRoutes.filter((route) => typeof route.component === 'function')).toHaveLength(
      6
    )
  })
})

function createTestRouter(initial: string): Router {
  const router = createRouter({ history: createMemoryHistory(), routes: projectCoreRoutes })
  router.push(initial)
  return router
}
function mountOptions(router: Router) {
  return {
    global: { plugins: [ElementPlus, router], directives: { permission: permissionDirective } }
  }
}
/** 构造真实分页夹具（契约类型 PageResult<T>，杜绝索引签名与强转） */
function page<T>(list: T[]): PageResult<T> {
  return { list, total: list.length, pageNo: 1, pageSize: 10, pages: 1 }
}
/** mock 项目详情基础数据（含子表空数组，避免视图渲染缺字段） */
function mockProjectBase(base: ProjectBaseModel): void {
  const detail: ProjectDetailData = {
    projectBase: base,
    projectManagePersons: [],
    projectPriceChanges: [],
    outputLists: [],
    materialCostLists: [],
    atts: []
  }
  vi.spyOn(projectCoreApi, 'getProjectApi').mockResolvedValue(detail)
}

describe('T-0067 视图挂载', () => {
  beforeEach(() => {
    vi.spyOn(dictApi, 'getCustomDictValByKeyCodeApi').mockResolvedValue([])
    vi.spyOn(areaApi, 'listProvinceApi').mockResolvedValue([{ areaId: 330000, areaName: '浙江省' }])
    vi.spyOn(areaApi, 'listSubAreaApi').mockResolvedValue([{ areaId: 330100, areaName: '杭州市' }])
  })

  it('项目查询列表：渲染行数据与合计', async () => {
    vi.spyOn(buildApi, 'pageBuildProjectApi').mockResolvedValue({
      pageInfo: page([
        {
          projectId: 1001,
          projectName: '杭绍台高速项目',
          provinceName: '浙江省',
          cityName: '杭州市',
          contractor: '张承包',
          projectState: 1,
          registrantName: '李登记',
          regDate: '2024-01-01'
        }
      ]),
      sumBidPrice: '12345'
    })
    const router = createTestRouter('/project/index')
    await router.isReady()
    const wrapper = mount(ProjectListView, mountOptions(router))
    await flushPromises()
    expect(wrapper.text()).toContain('杭绍台高速项目')
    expect(wrapper.text()).toContain('中标金额合计')
    expect(wrapper.text()).toContain('12,345.00')
    wrapper.unmount()
  })

  it('项目维护：有权限时显示新增/批量删除', async () => {
    vi.spyOn(buildApi, 'pageBuildProjectApi').mockResolvedValue({
      pageInfo: page([]),
      sumBidPrice: 0
    })
    const router = createTestRouter('/project/maintain')
    await router.isReady()
    const authStore = useAuthStore()
    authStore.permissions = ['project:build:remove', 'project:build:save']
    const wrapper = mount(ProjectListView, mountOptions(router))
    await flushPromises()
    expect(wrapper.text()).toContain('新增')
    expect(wrapper.text()).toContain('批量删除')
    wrapper.unmount()
  })

  it('项目详情首页：渲染列表与新增项目', async () => {
    vi.spyOn(buildApi, 'pageBuildProjectApi').mockResolvedValue({
      pageInfo: page([
        {
          projectId: 1001,
          projectName: '详情首页项目',
          registrantName: '李登记',
          regDate: '2024-01-01'
        }
      ])
    })
    const router = createTestRouter('/project/detailIndex')
    await router.isReady()
    const wrapper = mount(ProjectDetailIndexView, mountOptions(router))
    await flushPromises()
    expect(wrapper.text()).toContain('详情首页项目')
    expect(wrapper.text()).toContain('新增项目')
    wrapper.unmount()
  })

  it('项目详情：只读渲染项目名与 6 个页签', async () => {
    mockProjectBase({
      projectId: 1001,
      projectName: '详情项目',
      province: 330000,
      city: 330100,
      provinceName: '浙江省',
      cityName: '杭州市',
      projectState: 1,
      bidPrice: '1000'
    })
    vi.spyOn(projectCoreApi, 'getProjectFrozenDataApi').mockResolvedValue({
      frozenNum: 1,
      frozenAccount: 100
    })
    vi.spyOn(projectCoreApi, 'getProjectOutputStatApi').mockResolvedValue({
      output: 100,
      metering: 80,
      realrojectfunds: 70
    })
    const router = createTestRouter('/project/detail?projectId=1001&isScan=1')
    await router.isReady()
    const wrapper = mount(ProjectDetailView, mountOptions(router))
    await flushPromises()
    expect(wrapper.text()).toContain('详情项目')
    expect(wrapper.text()).toContain('项目台账')
    expect(wrapper.text()).toContain('项目资金台账查询')
    wrapper.unmount()
  })

  it('项目登记：无 projectId 时渲染空白表单与保存按钮', async () => {
    const router = createTestRouter('/project/edit')
    await router.isReady()
    const wrapper = mount(ProjectEditView, mountOptions(router))
    await flushPromises()
    expect(wrapper.text()).toContain('项目登记')
    expect(wrapper.text()).toContain('保存')
    wrapper.unmount()
  })

  it('分项管理：7 个页签与基本信息默认页', async () => {
    vi.spyOn(projectCoreApi, 'getProjectFormInfoApi').mockResolvedValue({
      projectId: '1001',
      projectName: '分项项目'
    })
    const router = createTestRouter('/project/detailProjectEdit?projectId=1001&readMode=0')
    await router.isReady()
    const wrapper = mount(ProjectSubItemManageView, mountOptions(router))
    await flushPromises()
    expect(wrapper.text()).toContain('基本信息')
    expect(wrapper.text()).toContain('成本/工作量清单')
    expect(wrapper.text()).toContain('法务详情')
    wrapper.unmount()
  })
})

describe('T-0067 重置与空串防御', () => {
  beforeEach(() => {
    vi.spyOn(areaApi, 'listProvinceApi').mockResolvedValue([])
    vi.spyOn(areaApi, 'listSubAreaApi').mockResolvedValue([])
  })

  it('同路由切换 projectId 全量重置表单/汇总并重载（铁律 5）', async () => {
    mockProjectBase({ projectId: '1001', projectName: '切换前项目' })
    const frozenSpy = vi
      .spyOn(projectCoreApi, 'getProjectFrozenDataApi')
      .mockResolvedValue({ frozenNum: 1, frozenAccount: 2 })
    const router = createTestRouter('/project/detail?projectId=1001')
    await router.isReady()
    const wrapper = mount(ProjectDetailView, mountOptions(router))
    await flushPromises()
    expect(wrapper.text()).toContain('切换前项目')
    mockProjectBase({ projectId: '1002', projectName: '切换后项目' })
    await router.replace('/project/detail?projectId=1002')
    await flushPromises()
    await flushPromises()
    expect(frozenSpy).toHaveBeenCalledWith('1002')
    const text = wrapper.text()
    expect(text).toContain('切换后项目')
    expect(text).not.toContain('切换前项目')
    wrapper.unmount()
  })

  it('产值/冻结空串防御：空串不误算 0，比例不错显 0.00%', async () => {
    mockProjectBase({ projectId: '1001', projectName: '空串项目' })
    vi.spyOn(projectCoreApi, 'getProjectOutputStatApi').mockResolvedValue({
      output: '',
      metering: '',
      realrojectfunds: ''
    })
    vi.spyOn(projectCoreApi, 'getProjectFrozenDataApi').mockResolvedValue({
      frozenNum: 2,
      frozenAccount: ''
    })
    const router = createTestRouter('/project/detail?projectId=1001')
    await router.isReady()
    const wrapper = mount(ProjectDetailView, mountOptions(router))
    await flushPromises()
    const text = wrapper.text()
    expect(text).toContain('开累完成产值(元)：--')
    expect(text).toContain('开累完成比例：--')
    expect(text).not.toContain('0.00%')
    expect(text).not.toContain('NaN')
    expect(text).toContain('冻结金额：--')
    expect(text).not.toContain('冻结金额：0')
    wrapper.unmount()
  })

  it('修改记录弹窗每次打开全量重置记录与快照', async () => {
    const listSpy = vi.spyOn(projectCoreApi, 'listProjectRecApi').mockResolvedValue([])
    const wrapper = mount(ProjectDetailRecordDialog, {
      props: { modelValue: false, projectId: '1001' },
      attachTo: document.body,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(listSpy).not.toHaveBeenCalled()
    await wrapper.setProps({ modelValue: true })
    await flushPromises()
    expect(listSpy).toHaveBeenCalledTimes(1)
    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()
    expect(listSpy).toHaveBeenCalledTimes(2)
    expect(document.body.textContent).toContain('暂无修改记录')
    wrapper.unmount()
  })

  it('主材弹窗每次打开重置查询条件并重载', async () => {
    const windowSpy = vi
      .spyOn(projectCoreApi, 'getProjectMaterialWindowApi')
      .mockResolvedValue({ pageInfo: page([]) })
    const wrapper = mount(MaterialsWindowDialog, {
      props: { modelValue: false, projectId: '1001' },
      attachTo: document.body,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(windowSpy).not.toHaveBeenCalled()
    await wrapper.setProps({ modelValue: true })
    await flushPromises()
    expect(windowSpy).toHaveBeenCalledTimes(1)
    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()
    expect(windowSpy).toHaveBeenCalledTimes(2)
    expect(windowSpy.mock.calls[1][0]).toMatchObject({ projectId: '1001', typeName: '' })
    expect(document.body.textContent).toContain('主材应耗实耗对比')
    wrapper.unmount()
  })

  it('子项面板切换 projectId 全量重置并重载（铁律 5）', async () => {
    const formSpy = vi
      .spyOn(projectCoreApi, 'getProjectFormInfoApi')
      .mockImplementation((id) =>
        Promise.resolve({ projectId: id, projectName: id === '1001' ? '分项甲' : '分项乙' })
      )
    const basic = mount(SubItemBasicInfo, {
      props: { projectId: '1001', readonly: false },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(formSpy).toHaveBeenCalledTimes(1)
    await basic.setProps({ projectId: '1002' })
    await flushPromises()
    expect(formSpy).toHaveBeenCalledTimes(2)
    // 以 DOM 输入值断言回填结果，不窥探组件内部 form 状态
    const nameInput = basic
      .findAll('.el-form-item')
      .find((item) => item.text().includes('项目名称'))
      ?.find('input')
    expect((nameInput?.element as HTMLInputElement).value).toBe('分项乙')
    basic.unmount()

    const costSpy = vi
      .spyOn(projectCoreApi, 'pageProjectCostWorkApi')
      .mockResolvedValue({ list: [], total: 0, pageNo: 1, pageSize: 10, pages: 1 })
    const cost = mount(SubItemCostWorkTable, {
      props: { projectId: '1001', readonly: false },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(costSpy).toHaveBeenCalledTimes(1)
    await cost.setProps({ projectId: '1002' })
    await flushPromises()
    expect(costSpy).toHaveBeenCalledTimes(2)
    expect(costSpy.mock.calls[1][0]).toMatchObject({
      projectId: '1002',
      chapterCategory: '',
      subItemDescription: ''
    })
    cost.unmount()

    const materialSpy = vi
      .spyOn(projectCoreApi, 'pageProjectBillMaterialApi')
      .mockResolvedValue({ list: [], total: 0, pageNo: 1, pageSize: 10, pages: 1 })
    const material = mount(SubItemBillOfMaterials, {
      props: { projectId: '1001', readonly: false },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(materialSpy).toHaveBeenCalledTimes(1)
    await material.setProps({ projectId: '1002' })
    await flushPromises()
    expect(materialSpy).toHaveBeenCalledTimes(2)
    material.unmount()

    const contractSpy = vi
      .spyOn(projectCoreApi, 'pageProjectSubItemContractApi')
      .mockResolvedValue({ list: [], total: 0, pageNo: 1, pageSize: 10, pages: 1 })
    const contract = mount(SubItemContract, {
      props: { projectId: '1001', readonly: false },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(contractSpy).toHaveBeenCalledTimes(1)
    await contract.setProps({ projectId: '1002' })
    await flushPromises()
    expect(contractSpy).toHaveBeenCalledTimes(2)
    contract.unmount()
  })
})
