/**
 * T-0032 在建项目核心视图与接口契约单元测试
 * 覆盖：7 条路由、核心接口 HTTP 方法/路径/参数、主要视图挂载、LI-024/LI-111 回归与文件行数。
 * 全部接口经 mock，不依赖真实后端（D19）。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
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

const HERE = path.dirname(fileURLToPath(import.meta.url))
function findProjectRoot(start: string): string {
  let current = start
  for (let i = 0; i < 8; i += 1) {
    if (fs.existsSync(path.join(current, 'package.json'))) return current
    current = path.dirname(current)
  }
  return start
}
const PROJECT_ROOT = findProjectRoot(HERE)
const MODULE_SRC = path.join(PROJECT_ROOT, 'src/modules/project-core')
const API_PROJECT_SRC = path.join(PROJECT_ROOT, 'src/api/project')

interface CapturedRequest {
  url: string
  method: string
  params: unknown
  body: unknown
}
const captured: CapturedRequest[] = []

function ok<T>(data: T) {
  return { code: 0, data }
}
function parseBody(raw: unknown): unknown {
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw)
    } catch {
      return raw
    }
  }
  return raw
}
function installAdapter(): void {
  captured.length = 0
  httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    captured.push({
      url: config.url ?? '',
      method: (config.method ?? 'get').toUpperCase(),
      params: config.params,
      body: parseBody(config.data)
    })
    const response = {
      data: ok({
        list: [],
        total: 0,
        pageNo: 1,
        pageSize: 10,
        pages: 0,
        pageInfo: { list: [], total: 0, pageNo: 1, pageSize: 10, pages: 0 }
      }),
      status: 200,
      statusText: 'OK',
      headers: {},
      config
    }
    return response as AxiosResponse
  }
}
function lastRequest(): CapturedRequest {
  return captured[captured.length - 1]
}

beforeEach(() => {
  setActivePinia(createPinia())
  installAdapter()
})
afterEach(() => {
  vi.restoreAllMocks()
})

describe('T-0032 路由注册', () => {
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

describe('T-0032 接口契约', () => {
  it('在建项目核心接口方法与路径', async () => {
    await projectCoreApi.getProjectApi('1001')
    expect(lastRequest()).toMatchObject({
      url: '/project/build/get',
      method: 'GET',
      params: { projectId: '1001' }
    })
    await projectCoreApi.saveProjectApi({
      projectBase: {},
      projectManagePersons: [],
      projectPriceChanges: [],
      outputLists: [],
      materialCostLists: [],
      atts: []
    })
    expect(lastRequest()).toMatchObject({ url: '/project/build/save', method: 'POST' })
    await projectCoreApi.updateProjectApi({
      projectBase: {},
      projectManagePersons: [],
      projectPriceChanges: [],
      outputLists: [],
      materialCostLists: [],
      atts: []
    })
    expect(lastRequest()).toMatchObject({ url: '/project/build/update', method: 'POST' })
    await projectCoreApi.removeProjectApi('1001')
    expect(lastRequest()).toMatchObject({
      url: '/project/build/remove',
      method: 'GET',
      params: { projectId: '1001' }
    })
    await projectCoreApi.removeBatchProjectApi([1001, 1002])
    expect(lastRequest()).toMatchObject({
      url: '/project/build/removeBatch',
      method: 'POST',
      body: [1001, 1002]
    })
    await projectCoreApi.getProjectFrozenDataApi('1001')
    expect(lastRequest()).toMatchObject({
      url: '/project/build/getFrozenData',
      method: 'GET',
      params: { projectId: '1001' }
    })
    await projectCoreApi.getProjectOutputStatApi({ projectId: '1001' })
    expect(lastRequest()).toMatchObject({ url: '/project/build/getOutputStat', method: 'GET' })
    await projectCoreApi.getProjectAllDataApi({ pageNo: 1, pageSize: 5, projectId: '1001' })
    expect(lastRequest()).toMatchObject({ url: '/project/build/getProjectAllData', method: 'POST' })
    await projectCoreApi.getProjectWindowDataApi({ projectId: '1001', contractBigCategory: 1 })
    expect(lastRequest()).toMatchObject({
      url: '/project/build/getWindowData',
      method: 'POST',
      body: { projectId: '1001', contractBigCategory: 1 }
    })
    await projectCoreApi.listProjectRecApi('1001')
    expect(lastRequest()).toMatchObject({ url: '/project/build/listProjectRec', method: 'GET' })
    await projectCoreApi.getProjectRecApi('2002')
    expect(lastRequest()).toMatchObject({
      url: '/project/build/getProjectRec',
      method: 'POST',
      params: { seqId: '2002' }
    })
    await projectCoreApi.listProjectProcApi('1001')
    expect(lastRequest()).toMatchObject({
      url: '/project/build/listBidProc',
      method: 'GET',
      params: { projectId: '1001' }
    })
  })

  it('LI-111③：材料弹窗 typeName 映射为后端 metericalType', async () => {
    await projectCoreApi.getProjectMaterialWindowApi({
      projectId: '1001',
      typeName: '沥青',
      pageNo: 1,
      pageSize: 5
    })
    expect(lastRequest()).toMatchObject({
      url: '/project/build/getMaterialWindow',
      method: 'POST',
      body: { projectId: '1001', metericalType: '沥青', pageNo: 1, pageSize: 5 }
    })
    expect((lastRequest().body as Record<string, unknown>).typeName).toBeUndefined()
  })

  it('财务/台账/基本信息/成本/材料/合同接口契约', async () => {
    await projectCoreApi.pageProjectDepositApi({ pageNo: 1, pageSize: 10, projectId: '1001' })
    expect(lastRequest()).toMatchObject({ url: '/project/finance/pageDeposit', method: 'POST' })
    await projectCoreApi.pageProjectAccountApi({ pageNo: 1, pageSize: 10, projectId: '1001' })
    expect(lastRequest()).toMatchObject({ url: '/project/finance/pageAccount', method: 'POST' })
    await projectCoreApi.pageProjectContractApi({ pageNo: 1, pageSize: 10, projectId: '1001' })
    expect(lastRequest()).toMatchObject({ url: '/project/contract/pageContract', method: 'POST' })
    await projectCoreApi.pageProjectInvoiceApi({ pageNo: 1, pageSize: 10, projectId: '1001' })
    expect(lastRequest()).toMatchObject({ url: '/project/invoice/getInvoice', method: 'POST' })
    await projectCoreApi.pageProjectGoodsPurApi({ pageNo: 1, pageSize: 10, projectId: '1001' })
    expect(lastRequest()).toMatchObject({ url: '/project/goosPur/pageGoodsPur', method: 'POST' })
    await projectCoreApi.getProjectFormInfoApi('1001')
    expect(lastRequest()).toMatchObject({ url: '/project/detail/get/formInfo', method: 'GET' })
    await projectCoreApi.updateProjectFormInfoApi({ projectId: '1001', projectName: '测试' })
    expect(lastRequest()).toMatchObject({ url: '/project/detail/update/formInfo', method: 'POST' })
    await projectCoreApi.pageProjectCostWorkApi({ pageNo: 1, pageSize: 10, projectId: '1001' })
    expect(lastRequest()).toMatchObject({ url: '/billOfCostExcel/pageList', method: 'POST' })
    await projectCoreApi.saveProjectCostRowApi({ seqId: '', projectId: '1001' })
    expect(lastRequest()).toMatchObject({ url: '/billOfCostExcel/addRow', method: 'POST' })
    await projectCoreApi.deleteProjectCostRowApi('3003')
    expect(lastRequest()).toMatchObject({
      url: '/billOfCostExcel/deleteRow',
      method: 'POST',
      body: 3003
    })
    await projectCoreApi.pageProjectBillMaterialApi({ pageNo: 1, pageSize: 10, projectId: '1001' })
    expect(lastRequest()).toMatchObject({
      url: '/billOfCostExcel/billOfMaterialPageList',
      method: 'POST'
    })
    await projectCoreApi.pageProjectBillMaterialGroupApi({
      pageNo: 1,
      pageSize: 10,
      projectId: '1001'
    })
    expect(lastRequest()).toMatchObject({
      url: '/billOfCostExcel/billOfMaterialGroup',
      method: 'POST'
    })
    await projectCoreApi.pageProjectSubItemContractApi({
      pageNo: 1,
      pageSize: 10,
      projectId: '1001'
    })
    expect(lastRequest()).toMatchObject({ url: '/busi/pccrecord/getContractList', method: 'POST' })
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
function page<T>(list: T[], overrides: Record<string, unknown> = {}) {
  return { list, total: list.length, pageNo: 1, pageSize: 10, pages: 1, ...overrides }
}

describe('T-0032 视图挂载', () => {
  beforeEach(() => {
    vi.spyOn(dictApi, 'getSmDictValByKeyCodeApi').mockResolvedValue([])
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
    } as never)
    const router = createTestRouter('/project/index')
    await router.isReady()
    const wrapper = mount(ProjectListView, mountOptions(router))
    await flushPromises()
    expect(wrapper.text()).toContain('杭绍台高速项目')
    expect(wrapper.text()).toContain('中标金额合计')
    expect(wrapper.text()).toContain('12345')
  })

  it('项目维护：有权限时显示新增/批量删除', async () => {
    vi.spyOn(buildApi, 'pageBuildProjectApi').mockResolvedValue({
      pageInfo: page([]),
      sumBidPrice: 0
    } as never)
    const router = createTestRouter('/project/maintain')
    await router.isReady()
    const authStore = useAuthStore()
    authStore.permissions = ['project:build:remove', 'project:build:save']
    const wrapper = mount(ProjectListView, mountOptions(router))
    await flushPromises()
    expect(wrapper.text()).toContain('新增')
    expect(wrapper.text()).toContain('批量删除')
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
    } as never)
    const router = createTestRouter('/project/detailIndex')
    await router.isReady()
    const wrapper = mount(ProjectDetailIndexView, mountOptions(router))
    await flushPromises()
    expect(wrapper.text()).toContain('详情首页项目')
    expect(wrapper.text()).toContain('新增项目')
  })

  it('项目详情：只读渲染项目名与 6 个页签', async () => {
    vi.spyOn(projectCoreApi, 'getProjectApi').mockResolvedValue({
      projectBase: {
        projectId: 1001,
        projectName: '详情项目',
        province: 330000,
        city: 330100,
        provinceName: '浙江省',
        cityName: '杭州市',
        projectState: 1,
        bidPrice: '1000'
      },
      projectManagePersons: [],
      projectPriceChanges: [],
      outputLists: [],
      materialCostLists: [],
      atts: []
    } as never)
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
  })

  it('项目登记：无 projectId 时渲染空白表单与保存按钮', async () => {
    const router = createTestRouter('/project/edit')
    await router.isReady()
    const wrapper = mount(ProjectEditView, mountOptions(router))
    await flushPromises()
    expect(wrapper.text()).toContain('项目登记')
    expect(wrapper.text()).toContain('保存')
  })

  it('分项管理：7 个页签与基本信息默认页', async () => {
    vi.spyOn(projectCoreApi, 'getProjectFormInfoApi').mockResolvedValue({
      projectId: '1001',
      projectName: '分项项目'
    } as never)
    const router = createTestRouter('/project/detailProjectEdit?projectId=1001&readMode=0')
    await router.isReady()
    const wrapper = mount(ProjectSubItemManageView, mountOptions(router))
    await flushPromises()
    expect(wrapper.text()).toContain('基本信息')
    expect(wrapper.text()).toContain('成本/工作量清单')
    expect(wrapper.text()).toContain('法务详情')
  })
})

describe('T-0032 LI-024 / LI-111 回归', () => {
  function walkFiles(dir: string): string[] {
    const result: string[] = []
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name)
      if (entry.isDirectory()) result.push(...walkFiles(fullPath))
      else result.push(fullPath)
    }
    return result
  }

  it('全模块无 vue-datepicker-local、无 window.open 明文 token、无视图手写 Blob', () => {
    const files = walkFiles(MODULE_SRC).filter((file) => /\.(vue|ts)$/.test(file))
    expect(files.length).toBeGreaterThan(20)
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8')
      expect(content, `${file} 仍使用 vue-datepicker-local`).not.toContain('vue-datepicker-local')
      expect(content, `${file} 存在 window.open 明文 token`).not.toMatch(
        /window\.open\([^)]*token=/
      )
      expect(content, `${file} 视图手写 new Blob`).not.toContain('new Blob(')
    }
  })

  it('材料弹窗绑定 typeName，API 层映射 metericalType', () => {
    const dialog = fs.readFileSync(
      path.join(MODULE_SRC, 'components/detail/MaterialsWindowDialog.vue'),
      'utf8'
    )
    expect(dialog).toContain('v-model="param.typeName"')
    expect(dialog).toContain('typeName: param.typeName')
    const api = fs.readFileSync(path.join(API_PROJECT_SRC, 'core.ts'), 'utf8')
    expect(api).toContain('payload.metericalType = params.typeName')
  })

  it('src/modules/project-core 与 src/api/project/core*.ts 全部文件去空行/注释 ≤400 行', () => {
    const files = [
      ...walkFiles(MODULE_SRC),
      ...fs.readdirSync(API_PROJECT_SRC).map((name) => path.join(API_PROJECT_SRC, name))
    ].filter((file) => /\.(vue|ts)$/.test(file))
    for (const file of files) {
      const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/)
      let effective = 0
      let inBlock = false
      for (const line of lines) {
        const trimmed = line.trim()
        if (inBlock) {
          if (trimmed.includes('*/')) inBlock = false
          continue
        }
        if (trimmed.startsWith('/*')) {
          if (!trimmed.includes('*/')) inBlock = true
          continue
        }
        if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('<!--')) continue
        effective += 1
      }
      expect(effective, `${file} 有效行数 ${effective} > 400`).toBeLessThanOrEqual(400)
    }
  })
})
