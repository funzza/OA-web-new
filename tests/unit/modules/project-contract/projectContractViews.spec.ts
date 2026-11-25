/**
 * T-0034 项目合同台账 —— 视图单元测试（上篇：路由注册与 V1/V2 台账主视图）
 * 覆盖 7 条路由、项目索引视图、V1/V2 合同台账列表的加载/查询/跳转/删除/导出/下载模板，
 * 全部接口经 vi.spyOn mock，不依赖真实后端（D19）。
 * 付款/开票/登记/归档详情视图见同目录 projectContractViews.details.spec.ts，
 * 台账编辑弹窗重开全字段重置见同目录 projectContractViews.dialogs.spec.ts。
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory, type Router } from 'vue-router'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import type { MessageBoxData, MessageHandler } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import {
  resetPlatformAdaptersForTest,
  setupPlatformTestSpies,
  type PlatformTestSpies
} from '../../../helpers/platformStubs'
import * as contractApi from '@/api/project/contract'
import * as buildApi from '@/api/project/build'
import * as dictApi from '@/api/sys/dict'
import { projectContractRoutes } from '@/modules/project-contract/routes'
import ProjectContractIndexView from '@/modules/project-contract/views/ProjectContractIndexView.vue'
import ProjectConbookView from '@/modules/project-contract/views/ProjectConbookView.vue'
import ProjectContractStandingView from '@/modules/project-contract/views/ProjectContractStandingView.vue'
import { clearDictCache } from '@/components/dict/useDict'
// 懒加载路由目标预热（对齐原文件顶层静态 import 覆盖全部 7 个视图的模块缓存副作用）：
// 拆分后本文件不再直接挂载 ProjectInvoiceDetailView，若其缓存冷启动，「开票金额穿透」
// 用例的点击导航将跨宏任务、flushPromises 等待不足而失败（routes.ts:41 懒加载声明；
// 同机制见 tests/unit/modules/stat/statRoutes.spec.ts:17-24）。无绑定导入仅作预热，
// 不新增用例、不改动任何断言。
import '@/modules/project-contract/views/ProjectInvoiceDetailView.vue'

let router: Router

function page<T>(list: T[], total = list.length) {
  return { list, total, pageNo: 1, pageSize: 10, pages: 1 }
}

async function mountView(
  component: Parameters<typeof mount>[0],
  path: string
): Promise<ReturnType<typeof mount>> {
  const pinia = createPinia()
  setActivePinia(pinia)
  useAuthStore().authMenuList = [
    { menuId: 1, menuName: '合同项目台账', menuUrl: '/project/contract', state: 1 }
  ]
  router = createRouter({ history: createMemoryHistory(), routes: projectContractRoutes })
  await router.push(path)
  await router.isReady()
  const wrapper = mount(component, {
    global: { plugins: [ElementPlus, pinia, router] }
  })
  await flushPromises()
  return wrapper
}

function findButton(wrapper: ReturnType<typeof mount>, text: string) {
  return wrapper.findAll('button').find((item) => item.text().trim() === text)
}

/** ElMessage 静默桩：返回合法 MessageHandler，不弹真实消息 */
const silentMessageHandler: MessageHandler = { close: () => undefined }

/** ElMessageBox.confirm 桩：模拟用户点击「确认」（element-plus 真实 resolve 形态） */
const confirmedBoxData = { value: '', action: 'confirm' } as MessageBoxData

let platformSpies: PlatformTestSpies

beforeEach(() => {
  vi.clearAllMocks()
  clearDictCache()
  platformSpies = setupPlatformTestSpies()
  vi.spyOn(ElMessage, 'success').mockReturnValue(silentMessageHandler)
  vi.spyOn(ElMessage, 'warning').mockReturnValue(silentMessageHandler)
  vi.spyOn(ElMessage, 'error').mockReturnValue(silentMessageHandler)
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue(confirmedBoxData)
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

afterEach(() => {
  resetPlatformAdaptersForTest()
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
    expect(platformSpies.navigation.openExternalUrl).not.toHaveBeenCalled()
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
    expect(platformSpies.navigation.openExternalUrl).not.toHaveBeenCalled()
    expect(window.open).not.toHaveBeenCalled()
  })

  it('列表接口异常时稳健空态降级且不重复调用 ElMessage.error（T-0073 / LI-172）', async () => {
    vi.spyOn(contractApi, 'pageConbookApi').mockRejectedValueOnce(new Error('未知错误'))
    const wrapper = await mountView(ProjectConbookView, '/project/contract')
    expect(contractApi.pageConbookApi).toHaveBeenCalled()
    expect(wrapper.find('.conbook-view .toolbar').text()).toContain('新增')
    expect(wrapper.text()).not.toContain('合同A')
    expect(ElMessage.error).not.toHaveBeenCalled()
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

  it('汇总兼容后端 bigInvocie 拼写（LI-117）', async () => {
    vi.spyOn(contractApi, 'pageContractApi').mockResolvedValue({
      pageInfo: page([]),
      sunContractData: [{ bigType: 1, bigCount: 3, bigPrice: 300.5, bigInvocie: 88.25 }]
    })
    const wrapper = await mountView(ProjectContractStandingView, '/project/contractTest')
    expect(wrapper.text()).toContain('3 份')
    expect(wrapper.text()).toContain('300.50 元')
  })

  it('单条删除入参为 [id] 而非 [id,id]（LI-117）', async () => {
    vi.spyOn(contractApi, 'pageContractApi').mockResolvedValue({
      pageInfo: page([
        {
          contractId: 77,
          projectName: '测试项目',
          contractName: '合同B',
          contractNo: 'HT-2',
          contractBigCategory: 1,
          contractState: 1,
          attach: []
        }
      ]),
      sunContractData: []
    })
    const deleteSpy = vi.spyOn(contractApi, 'delContractApi').mockResolvedValue(undefined)
    const wrapper = await mountView(ProjectContractStandingView, '/project/contractTest')
    const deleteButton = wrapper.findAll('button').find((item) => item.text().trim() === '删除')
    expect(deleteButton).toBeTruthy()
    await deleteButton!.trigger('click')
    await flushPromises()
    expect(deleteSpy).toHaveBeenCalledTimes(1)
    expect(deleteSpy.mock.calls[0][0]).toEqual([77])
  })

  it('批量删除入参为勾选 ID 列表', async () => {
    vi.spyOn(contractApi, 'pageContractApi').mockResolvedValue({
      pageInfo: page([
        { contractId: 1, contractName: '合同B', contractNo: 'HT-2', attach: [] },
        { contractId: 2, contractName: '合同C', contractNo: 'HT-3', attach: [] }
      ]),
      sunContractData: []
    })
    const deleteSpy = vi.spyOn(contractApi, 'delContractApi').mockResolvedValue(undefined)
    const wrapper = await mountView(ProjectContractStandingView, '/project/contractTest')
    // jsdom 下 el-table 勾选框不派发原生 change，按仓库既有口径经 OaTable 注入 selection-change
    wrapper
      .findComponent({ name: 'OaTable' })
      .vm.$emit('selection-change', [{ contractId: 1, contractName: '合同B' }])
    await flushPromises()
    await findButton(wrapper, '批量删除')?.trigger('click')
    await flushPromises()
    expect(deleteSpy).toHaveBeenCalledTimes(1)
    expect(deleteSpy.mock.calls[0][0]).toEqual([1])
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
    expect(platformSpies.navigation.openExternalUrl).not.toHaveBeenCalled()
    expect(window.open).not.toHaveBeenCalled()
  })
})
