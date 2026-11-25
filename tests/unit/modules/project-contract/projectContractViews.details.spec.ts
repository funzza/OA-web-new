/**
 * T-0034 项目合同台账 —— 视图单元测试（下篇：付款/开票/登记/归档详情视图）
 * 覆盖付款信息、开票信息、合同登记、合同归档四个详情视图的加载/返回导航/
 * 下载模板/导出/状态页签切换，全部接口经 vi.spyOn mock，不依赖真实后端（D19）。
 * 路由注册与台账主视图见同目录 projectContractViews.spec.ts，
 * 台账编辑弹窗重开全字段重置见同目录 projectContractViews.dialogs.spec.ts。
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory, type Router } from 'vue-router'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import type { MessageBoxData, MessageHandler } from 'element-plus'
import { sessionTempStorage } from '@/core/platform'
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
import ProjectTicketDetailView from '@/modules/project-contract/views/ProjectTicketDetailView.vue'
import ProjectInvoiceDetailView from '@/modules/project-contract/views/ProjectInvoiceDetailView.vue'
import ProjectContractRegisterView from '@/modules/project-contract/views/ProjectContractRegisterView.vue'
import ProjectContractArchiveView from '@/modules/project-contract/views/ProjectContractArchiveView.vue'
import { clearDictCache } from '@/components/dict/useDict'
// 懒加载路由目标预热（对齐原文件顶层静态 import 覆盖全部 7 个视图的模块缓存副作用）：
// 拆分后本文件不再直接挂载 V1/V2 台账视图，若其缓存冷启动，「返回来源页/兜底」用例的
// 点击导航将跨宏任务、flushPromises 等待不足而失败（routes.ts:23,29 懒加载声明；
// 同机制见 tests/unit/modules/stat/statRoutes.spec.ts:17-24）。无绑定导入仅作预热，
// 不新增用例、不改动任何断言。
import '@/modules/project-contract/views/ProjectConbookView.vue'
import '@/modules/project-contract/views/ProjectContractStandingView.vue'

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
  sessionTempStorage.removeItem('state')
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

  it('下载模板走 Blob API 而非打开外链', async () => {
    const wrapper = await mountView(ProjectTicketDetailView, '/project/ticket?conbookId=5')
    await findButton(wrapper, '下载模板')?.trigger('click')
    await flushPromises()
    expect(contractApi.downloadTakeTemplateApi).toHaveBeenCalled()
    expect(platformSpies.navigation.openExternalUrl).not.toHaveBeenCalled()
    expect(window.open).not.toHaveBeenCalled()
  })

  it('分页 total 非有限脏数据经 toNumber 收敛为 0 而非 NaN（T-0068 缺陷 4）', async () => {
    vi.spyOn(contractApi, 'pageTakeApi').mockResolvedValue(page([], NaN))
    const wrapper = await mountView(ProjectTicketDetailView, '/project/ticket?conbookId=5')
    // 裸 Number(NaN) 会得到 NaN 透传分页器，toNumber 统一收敛为 0
    expect(wrapper.findComponent({ name: 'OaTable' }).props('total')).toBe(0)
    wrapper.unmount()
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

  it('下载模板走 Blob API 而非打开外链', async () => {
    const wrapper = await mountView(ProjectInvoiceDetailView, '/project/invoice?conbookId=6')
    await findButton(wrapper, '下载模板')?.trigger('click')
    await flushPromises()
    expect(contractApi.downloadInvoiceTemplateApi).toHaveBeenCalled()
    expect(platformSpies.navigation.openExternalUrl).not.toHaveBeenCalled()
    expect(window.open).not.toHaveBeenCalled()
  })

  it('分页 total 非有限脏数据经 toNumber 收敛为 0 而非 NaN（T-0068 缺陷 4）', async () => {
    vi.spyOn(contractApi, 'pageInvoiceApi').mockResolvedValue(page([], NaN))
    const wrapper = await mountView(ProjectInvoiceDetailView, '/project/invoice?conbookId=6')
    expect(wrapper.findComponent({ name: 'OaTable' }).props('total')).toBe(0)
    wrapper.unmount()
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

  it('分页 total 非有限脏数据经 toNumber 收敛为 0 而非 NaN（T-0068 缺陷 4）', async () => {
    vi.spyOn(buildApi, 'pageBuildProjectApi').mockResolvedValue({
      pageInfo: page([], NaN),
      sumBidPrice: '100'
    })
    const wrapper = await mountView(ProjectContractRegisterView, '/project/contractRegister')
    expect(wrapper.findComponent({ name: 'OaTable' }).props('total')).toBe(0)
    wrapper.unmount()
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

  it('默认读取 sessionTempStorage state 并加载对应状态', async () => {
    sessionTempStorage.setItem('state', '2')
    await mountView(ProjectContractArchiveView, '/project/ContractArchive')
    expect(contractApi.pageContractArchiveApi).toHaveBeenCalledWith({
      state: 2,
      pageNo: 1,
      pageSize: 10
    })
    sessionTempStorage.removeItem('state')
  })

  it('切换页签写回 sessionTempStorage 并重新查询', async () => {
    const wrapper = await mountView(ProjectContractArchiveView, '/project/ContractArchive')
    const record = vi.mocked(contractApi.pageContractArchiveApi)
    record.mockClear()
    const tab = findButton(wrapper, '未备案')
    expect(tab).toBeTruthy()
    await tab!.trigger('click')
    await flushPromises()
    expect(record).toHaveBeenCalledWith(expect.objectContaining({ state: 1, pageNo: 1 }))
    expect(sessionTempStorage.getItem('state')).toBe('1')
  })

  it('导出走 Blob API 而非打开外链', async () => {
    const wrapper = await mountView(ProjectContractArchiveView, '/project/ContractArchive')
    await findButton(wrapper, '导出所有数据')?.trigger('click')
    await flushPromises()
    expect(contractApi.exportContractArchiveApi).toHaveBeenCalled()
    expect(platformSpies.navigation.openExternalUrl).not.toHaveBeenCalled()
    expect(window.open).not.toHaveBeenCalled()
  })

  it('分页 total 非有限脏数据经 toNumber 收敛为 0 而非 NaN（T-0068 缺陷 4）', async () => {
    vi.spyOn(contractApi, 'pageContractArchiveApi').mockResolvedValue(page([], NaN))
    const wrapper = await mountView(ProjectContractArchiveView, '/project/ContractArchive')
    expect(wrapper.findComponent({ name: 'OaTable' }).props('total')).toBe(0)
    wrapper.unmount()
  })
})
