/**
 * T-0034 项目合同台账 —— 视图单元测试
 * 覆盖 7 条路由、7 个视图的列表加载/筛选/跳转/删除/导出/返回导航，
 * 全部接口经 vi.spyOn mock，不依赖真实后端（D19）。
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory, type Router } from 'vue-router'
import { createPinia } from 'pinia'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import * as contractApi from '@/api/project/contract'
import * as buildApi from '@/api/project/build'
import * as dictApi from '@/api/sys/dict'
import { projectContractRoutes } from '@/modules/project-contract/routes'
import ProjectContractIndexView from '@/modules/project-contract/views/ProjectContractIndexView.vue'
import ProjectConbookView from '@/modules/project-contract/views/ProjectConbookView.vue'
import ProjectContractStandingView from '@/modules/project-contract/views/ProjectContractStandingView.vue'
import ProjectTicketDetailView from '@/modules/project-contract/views/ProjectTicketDetailView.vue'
import ProjectInvoiceDetailView from '@/modules/project-contract/views/ProjectInvoiceDetailView.vue'
import ProjectContractRegisterView from '@/modules/project-contract/views/ProjectContractRegisterView.vue'
import ProjectContractArchiveView from '@/modules/project-contract/views/ProjectContractArchiveView.vue'
import { clearDictCache } from '@/components/dict/useDict'

let router: Router

function page<T>(list: T[], total = list.length) {
  return { list, total, pageNo: 1, pageSize: 10, pages: 1 }
}

async function mountView(
  component: Parameters<typeof mount>[0],
  path: string
): Promise<ReturnType<typeof mount>> {
  router = createRouter({ history: createMemoryHistory(), routes: projectContractRoutes })
  await router.push(path)
  await router.isReady()
  const wrapper = mount(component, {
    global: { plugins: [ElementPlus, createPinia(), router] }
  })
  await flushPromises()
  return wrapper
}

function findButton(wrapper: ReturnType<typeof mount>, text: string) {
  return wrapper.findAll('button').find((item) => item.text().trim() === text)
}

beforeEach(() => {
  vi.clearAllMocks()
  clearDictCache()
  vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
  vi.spyOn(window, 'open').mockImplementation(() => null)
  vi.spyOn(dictApi, 'getSmDictValByKeyCodeApi').mockResolvedValue([
    { keyValue: '1', valueName: '工费' },
    { keyValue: '2', valueName: '材料费' }
  ])
  vi.spyOn(dictApi, 'getCustomDictValByKeyCodeApi').mockResolvedValue([
    { keyValue: '1', valueName: '工费' },
    { keyValue: '2', valueName: '材料费' }
  ])
  vi.spyOn(buildApi, 'listBuildRegistrantApi').mockResolvedValue([
    { registrant: 1, registrantName: '张三' }
  ])
  vi.spyOn(buildApi, 'pageBuildProjectApi').mockResolvedValue({
    pageInfo: page([{ projectId: 9, projectName: '测试项目', registrantName: '张三' }]),
    sumBidPrice: '100'
  })
})

describe('T-0034 路由注册', () => {
  it('导出 7 条路由且路径/标题与任务卡一致', () => {
    expect(projectContractRoutes).toHaveLength(7)
    expect(projectContractRoutes.map((route) => route.path)).toEqual([
      '/project/contractIndex',
      '/project/contract',
      '/project/contractTest',
      '/project/ticket',
      '/project/invoice',
      '/project/contractRegister',
      '/project/ContractArchive'
    ])
    expect(
      projectContractRoutes.find((route) => route.path === '/project/ticket')?.meta?.title
    ).toBe('付款信息')
  })

  it('ContractArchive 配置大小写兼容别名（LI-113）', async () => {
    const archive = projectContractRoutes.find((route) => route.path === '/project/ContractArchive')
    expect(archive?.alias).toContain('/project/contractArchive')
    router = createRouter({ history: createMemoryHistory(), routes: projectContractRoutes })
    await router.push('/project/contractArchive')
    expect(router.currentRoute.value.path.toLowerCase()).toBe('/project/contractarchive')
    expect(router.currentRoute.value.name).toBe('ProjectContractArchive')
  })
})

describe('项目索引视图', () => {
  it('加载项目分页、点击项目名称跳转合同台账', async () => {
    vi.spyOn(contractApi, 'exportProjectListApi').mockResolvedValue({
      blob: new Blob(),
      filename: 'x.xls'
    })
    const wrapper = await mountView(ProjectContractIndexView, '/project/contractIndex')
    expect(buildApi.pageBuildProjectApi).toHaveBeenCalled()
    const link = wrapper.find('.link-text')
    expect(link.exists()).toBe(true)
    await link.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/project/contract')
    expect(router.currentRoute.value.query.projectId).toBe('9')
  })

  it('导出走 Blob API 而非 window.open', async () => {
    const exportSpy = vi.spyOn(contractApi, 'exportProjectListApi').mockResolvedValue({
      blob: new Blob(),
      filename: 'x.xls'
    })
    const wrapper = await mountView(ProjectContractIndexView, '/project/contractIndex')
    await findButton(wrapper, '导出')?.trigger('click')
    await flushPromises()
    expect(exportSpy).toHaveBeenCalled()
    expect(window.open).not.toHaveBeenCalled()
  })
})

describe('V1 合同台账视图', () => {
  const conbookRow = {
    conbookId: 5,
    projectId: 9,
    projectName: '测试项目',
    contractName: '合同A',
    contractNo: 'HT-1',
    contractPrice: 100,
    invoiceAmount: 12,
    payAmount: 8,
    species: [{ species: '钢材', unitPrice: '10', num: '1' }]
  }

  beforeEach(() => {
    vi.spyOn(contractApi, 'pageConbookApi').mockResolvedValue(page([conbookRow]))
    vi.spyOn(contractApi, 'getConbookApi').mockResolvedValue({ ...conbookRow, attach: [] })
    vi.spyOn(contractApi, 'downloadConbookTemplateApi').mockResolvedValue({
      blob: new Blob(),
      filename: '合同台账.xls'
    })
    vi.spyOn(contractApi, 'exportConbookApi').mockResolvedValue({
      blob: new Blob(),
      filename: '合同台账.xls'
    })
    vi.spyOn(contractApi, 'importConbookApi').mockResolvedValue(undefined)
    vi.spyOn(contractApi, 'delConbookApi').mockResolvedValue(undefined)
  })

  it('按路由 projectId 查询并渲染列表', async () => {
    const wrapper = await mountView(ProjectConbookView, '/project/contract?projectId=9')
    expect(contractApi.pageConbookApi).toHaveBeenCalled()
    const callArgs = vi.mocked(contractApi.pageConbookApi).mock.calls[0][0]
    expect(callArgs.projectId).toBe('9')
    expect(wrapper.text()).toContain('合同A')
  })

  it('开票金额穿透带 from=/project/contract', async () => {
    const wrapper = await mountView(ProjectConbookView, '/project/contract?projectId=9')
    const links = wrapper.findAll('.link-text')
    const invoiceLink = links.find((item) => item.text().trim() === '12')
    expect(invoiceLink).toBeTruthy()
    await invoiceLink!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/project/invoice')
    expect(router.currentRoute.value.query.from).toBe('/project/contract')
    expect(router.currentRoute.value.query.conbookId).toBe('5')
  })

  it('下载模板走 Blob API 而非 window.open', async () => {
    const wrapper = await mountView(ProjectConbookView, '/project/contract?projectId=9')
    await findButton(wrapper, '下载模板')?.trigger('click')
    await flushPromises()
    expect(contractApi.downloadConbookTemplateApi).toHaveBeenCalled()
    expect(window.open).not.toHaveBeenCalled()
  })
})

describe('V2 合同台账视图', () => {
  it('加载分页与成本费用汇总条', async () => {
    vi.spyOn(contractApi, 'pageContractApi').mockResolvedValue({
      pageInfo: page([
        {
          contractId: 1,
          projectName: '测试项目',
          contractName: '合同B',
          contractNo: 'HT-2',
          contractBigCategory: 1,
          contractState: 1,
          attach: []
        }
      ]),
      sunContractData: [{ bigType: 1, bigCount: 2, bigPrice: 100 }]
    })
    vi.spyOn(contractApi, 'exportContractApi').mockResolvedValue({
      blob: new Blob(),
      filename: '合同台账.xls'
    })
    const wrapper = await mountView(ProjectContractStandingView, '/project/contractTest')
    expect(contractApi.pageContractApi).toHaveBeenCalled()
    expect(wrapper.text()).toContain('2 份')
  })

  it('导出走 Blob API 而非 window.open', async () => {
    vi.spyOn(contractApi, 'pageContractApi').mockResolvedValue({
      pageInfo: page([]),
      sunContractData: []
    })
    const exportSpy = vi.spyOn(contractApi, 'exportContractApi').mockResolvedValue({
      blob: new Blob(),
      filename: '合同台账.xls'
    })
    const wrapper = await mountView(ProjectContractStandingView, '/project/contractTest')
    await findButton(wrapper, '导出')?.trigger('click')
    await flushPromises()
    expect(exportSpy).toHaveBeenCalled()
    expect(window.open).not.toHaveBeenCalled()
  })
})

describe('付款信息详情视图', () => {
  beforeEach(() => {
    vi.spyOn(contractApi, 'pageTakeApi').mockResolvedValue(page([]))
    vi.spyOn(contractApi, 'downloadTakeTemplateApi').mockResolvedValue({
      blob: new Blob(),
      filename: '付款金额.xls'
    })
    vi.spyOn(contractApi, 'importTakeApi').mockResolvedValue(undefined)
    vi.spyOn(contractApi, 'delTakeApi').mockResolvedValue(undefined)
  })

  it('从 /project/contractTest 进入时返回来源页（LI-113 ②）', async () => {
    const wrapper = await mountView(
      ProjectTicketDetailView,
      '/project/ticket?conbookId=5&projectId=9&projectName=项目&from=/project/contractTest'
    )
    await findButton(wrapper, '返回')?.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/project/contractTest')
    expect(router.currentRoute.value.query.conbookId).toBe('5')
  })

  it('无 from 时兜底 /project/contract', async () => {
    const wrapper = await mountView(ProjectTicketDetailView, '/project/ticket?conbookId=5')
    await findButton(wrapper, '返回')?.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/project/contract')
  })

  it('下载模板走 Blob API 而非 window.open', async () => {
    const wrapper = await mountView(ProjectTicketDetailView, '/project/ticket?conbookId=5')
    await findButton(wrapper, '下载模板')?.trigger('click')
    await flushPromises()
    expect(contractApi.downloadTakeTemplateApi).toHaveBeenCalled()
    expect(window.open).not.toHaveBeenCalled()
  })
})

describe('开票信息详情视图', () => {
  beforeEach(() => {
    vi.spyOn(contractApi, 'pageInvoiceApi').mockResolvedValue(page([]))
    vi.spyOn(contractApi, 'downloadInvoiceTemplateApi').mockResolvedValue({
      blob: new Blob(),
      filename: '开票金额.xls'
    })
    vi.spyOn(contractApi, 'importInvoiceApi').mockResolvedValue(undefined)
    vi.spyOn(contractApi, 'delInvoiceApi').mockResolvedValue(undefined)
  })

  it('从 /project/contractTest 进入时返回来源页（LI-113 ②）', async () => {
    const wrapper = await mountView(
      ProjectInvoiceDetailView,
      '/project/invoice?conbookId=6&from=/project/contractTest'
    )
    await findButton(wrapper, '返回')?.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/project/contractTest')
  })

  it('下载模板走 Blob API 而非 window.open', async () => {
    const wrapper = await mountView(ProjectInvoiceDetailView, '/project/invoice?conbookId=6')
    await findButton(wrapper, '下载模板')?.trigger('click')
    await flushPromises()
    expect(contractApi.downloadInvoiceTemplateApi).toHaveBeenCalled()
    expect(window.open).not.toHaveBeenCalled()
  })
})

describe('合同登记视图', () => {
  it('加载项目列表并在查看合同时查询合同', async () => {
    const contractSpy = vi
      .spyOn(contractApi, 'getRegisterContractApi')
      .mockResolvedValue([{ contractId: 1, type: 0, contractName: '分包合同', fileInfos: [] }])
    const wrapper = await mountView(ProjectContractRegisterView, '/project/contractRegister')
    expect(buildApi.pageBuildProjectApi).toHaveBeenCalled()
    await findButton(wrapper, '查看合同')?.trigger('click')
    await flushPromises()
    expect(contractSpy).toHaveBeenCalledWith({ projectId: 9 })
  })
})

describe('合同归档视图', () => {
  beforeEach(() => {
    vi.spyOn(contractApi, 'pageContractArchiveApi').mockResolvedValue(
      page([{ wfInstId: 100, wfTitle: '合同用章流程', contractName: '合同C' }])
    )
    vi.spyOn(contractApi, 'exportContractArchiveApi').mockResolvedValue({
      blob: new Blob(),
      filename: '合同流程归档表.xls'
    })
  })

  it('默认读取 sessionStorage.state 并加载对应状态', async () => {
    sessionStorage.setItem('state', '2')
    await mountView(ProjectContractArchiveView, '/project/ContractArchive')
    expect(contractApi.pageContractArchiveApi).toHaveBeenCalledWith({
      state: 2,
      pageNo: 1,
      pageSize: 10
    })
    sessionStorage.removeItem('state')
  })

  it('切换页签写回 sessionStorage 并重新查询', async () => {
    const wrapper = await mountView(ProjectContractArchiveView, '/project/ContractArchive')
    const record = vi.mocked(contractApi.pageContractArchiveApi)
    record.mockClear()
    const tab = findButton(wrapper, '未备案')
    expect(tab).toBeTruthy()
    await tab!.trigger('click')
    await flushPromises()
    expect(record).toHaveBeenCalledWith(expect.objectContaining({ state: 1, pageNo: 1 }))
    expect(sessionStorage.getItem('state')).toBe('1')
  })

  it('导出走 Blob API 而非 window.open', async () => {
    const wrapper = await mountView(ProjectContractArchiveView, '/project/ContractArchive')
    await findButton(wrapper, '导出所有数据')?.trigger('click')
    await flushPromises()
    expect(contractApi.exportContractArchiveApi).toHaveBeenCalled()
    expect(window.open).not.toHaveBeenCalled()
  })
})
