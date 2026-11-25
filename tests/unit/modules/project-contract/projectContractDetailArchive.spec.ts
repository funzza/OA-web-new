/**
 * T-0068 Slice B —— 合同归档 / 开票 / 收款 / 合同登记 视图与表格单元测试（上篇：视图与表格）
 * 覆盖：归档视图与状态页签切换、归档/开票/付款表格关键列与日期渲染、空串金额不变 0、
 * 登记项目表格登记日期列渲染、登记视图挂载。弹窗重置与路由导航见同目录
 * projectContractDetailArchive.dialogs.spec.ts。全部接口经 vi.spyOn mock，不依赖真实后端（D19）。
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createRouter, createMemoryHistory, type Router } from 'vue-router'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import { sessionTempStorage } from '@/core/platform'
import { resetPlatformAdaptersForTest } from '../../../helpers/platformStubs'
import * as contractApi from '@/api/project/contract'
import * as buildApi from '@/api/project/build'
import { projectContractRoutes } from '@/modules/project-contract/routes'
import ProjectContractArchiveView from '@/modules/project-contract/views/ProjectContractArchiveView.vue'
import ProjectContractRegisterView from '@/modules/project-contract/views/ProjectContractRegisterView.vue'
import ArchiveTable from '@/modules/project-contract/components/ArchiveTable.vue'
import ContractAttachDialog from '@/modules/project-contract/components/ContractAttachDialog.vue'
import InvoiceTable from '@/modules/project-contract/components/InvoiceTable.vue'
import TakeTable from '@/modules/project-contract/components/TakeTable.vue'
import RegisterProjectTable from '@/modules/project-contract/components/RegisterProjectTable.vue'
import ArchiveStateTabs from '@/modules/project-contract/components/ArchiveStateTabs.vue'
import type { ContractFileInfo } from '@/api/project/contract'

let router: Router

function page<T>(list: T[], total = list.length) {
  return { list, total, pageNo: 1, pageSize: 10, pages: 1 }
}

async function mountView(component: Parameters<typeof mount>[0], path: string) {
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

/** 表头文本 → 列下标，用于隔离断言某一列单元格文本 */
function columnIndexOf<T>(wrapper: VueWrapper<T>, headerText: string): number {
  return wrapper
    .findAll('thead th')
    .findIndex((th) =>
      (th.find('.cell').exists() ? th.find('.cell').text() : '').includes(headerText)
    )
}

beforeEach(() => {
  vi.clearAllMocks()
  sessionTempStorage.removeItem('state')
  vi.spyOn(buildApi, 'pageBuildProjectApi').mockResolvedValue({
    pageInfo: page([
      {
        projectId: 9,
        projectName: '测试项目',
        registrantName: '张三',
        regDate: '2024-01-15 00:00:00'
      }
    ]),
    sumBidPrice: '100'
  })
})

afterEach(() => {
  resetPlatformAdaptersForTest()
})

/* ===================== 合同归档：视图 + 状态页签 + 表格列 ===================== */

describe('合同归档视图与状态页签', () => {
  beforeEach(() => {
    vi.spyOn(contractApi, 'pageContractArchiveApi').mockResolvedValue(
      // isArchive/wfState 为后端 ContractArchiveDto.java:24-25 真实字段（当前列表列未展示，按契约入夹具）
      page([
        {
          wfInstId: 100,
          wfTitle: '合同用章流程',
          contractNum: 'HT-1',
          contractName: '合同C',
          isArchive: '1',
          wfState: '2'
        }
      ])
    )
  })

  it('ArchiveStateTabs 渲染 4 个状态页签并派发切换值', async () => {
    const wrapper = mount(ArchiveStateTabs, {
      props: { modelValue: 0 },
      global: { plugins: [ElementPlus] }
    })
    const tabs = wrapper.findAll('button')
    expect(tabs.map((t) => t.text().trim())).toEqual(['已备案', '未备案', '已取消', '未提交'])
    await tabs[2].trigger('click')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([2])
    wrapper.unmount()
  })

  it('归档视图默认加载、渲染关键列，切换页签重查并写 sessionTempStorage', async () => {
    const wrapper = await mountView(ProjectContractArchiveView, '/project/ContractArchive')
    expect(contractApi.pageContractArchiveApi).toHaveBeenCalledWith({
      state: 0,
      pageNo: 1,
      pageSize: 10
    })
    expect(wrapper.text()).toContain('相关流程')
    expect(wrapper.text()).toContain('合同用章流程')
    const spy = vi.mocked(contractApi.pageContractArchiveApi)
    spy.mockClear()
    await findButton(wrapper, '未备案')?.trigger('click')
    await flushPromises()
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ state: 1, pageNo: 1 }))
    expect(sessionTempStorage.getItem('state')).toBe('1')
    wrapper.unmount()
  })
})

describe('合同归档表格：列渲染 / 流程跳转 / 空串合同价不变 0', () => {
  it('渲染列、点击相关流程派发 open-flow，空串合同价不显示 0', async () => {
    const wrapper = mount(ArchiveTable, {
      props: {
        list: [
          {
            wfInstId: 100,
            wfTitle: '流程A',
            contractNum: 'HT-1',
            contractPrice: '',
            contractName: '合同C',
            isArchive: '0',
            wfState: '1'
          }
        ],
        total: 1
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(wrapper.text()).toContain('合同编号')
    expect(wrapper.text()).toContain('流程A')
    const priceCell = wrapper.find('tbody .el-table__row').findAll('.el-table__cell')[
      columnIndexOf(wrapper, '合同价')
    ]
    expect(priceCell.text().trim()).toBe('')
    await wrapper.find('.link-text').trigger('click')
    expect(wrapper.emitted('open-flow')?.[0]?.[0]).toMatchObject({ wfInstId: 100 })
    wrapper.unmount()
  })
})

/* ===================== 付款 / 开票表格：列 + 日期 + 空串金额 ===================== */

describe('付款信息表格：列 + 日期 + 空串金额防御', () => {
  it('付款时间按 yyyy-MM-dd 展示（剥离时分秒）', async () => {
    const wrapper = mount(TakeTable, {
      props: { list: [{ takeId: 1, payDate: '2024-03-15 08:30:00', payee: '甲公司' }], total: 1 },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(wrapper.text()).toContain('付款时间')
    expect(wrapper.text()).toContain('2024-03-15')
    expect(wrapper.text()).not.toContain('08:30')
    wrapper.unmount()
  })

  it('空串付款金额（Jackson null -> ""）单元格不显示 0', async () => {
    const wrapper = mount(TakeTable, {
      props: { list: [{ takeId: 1, payAmount: '', payee: '甲公司' }], total: 1 },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const amountCell = wrapper.find('tbody .el-table__row').findAll('.el-table__cell')[
      columnIndexOf(wrapper, '付款金额')
    ]
    expect(amountCell.text().trim()).toBe('')
    wrapper.unmount()
  })

  it('T-0086 SEC-035：付款账号列默认脱敏展示，点击显隐键可切换明文', async () => {
    const wrapper = mount(TakeTable, {
      props: {
        list: [{ takeId: 1, payAccount: '6222021234567890123', payee: '甲公司' }],
        total: 1
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const accountCell = wrapper.find('tbody .el-table__row').findAll('.el-table__cell')[
      columnIndexOf(wrapper, '付款账号')
    ]
    expect(accountCell.text()).toContain('6222***********0123')
    expect(accountCell.text()).not.toContain('6222021234567890123')
    await accountCell.find('.oa-sensitive-toggle').trigger('click')
    expect(accountCell.text()).toContain('6222021234567890123')
    wrapper.unmount()
  })
})

describe('开票信息表格：列 + 日期渲染', () => {
  it('开票时间按 yyyy-MM-dd 展示（剥离时分秒）', async () => {
    const wrapper = mount(InvoiceTable, {
      props: {
        list: [
          {
            invoiceId: 1,
            projectName: '项目X',
            invoiceDate: '2024-05-20 09:00:00',
            invoiceAmount: 100
          }
        ],
        total: 1
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(wrapper.text()).toContain('开票时间')
    expect(wrapper.text()).toContain('2024-05-20')
    expect(wrapper.text()).not.toContain('09:00:00')
    wrapper.unmount()
  })
})

/* ===================== 合同登记：项目表格登记日期列 + 视图 ===================== */

describe('合同登记项目表格：登记日期列渲染', () => {
  it('登记日期按 yyyy-MM-dd 渲染，空值回落空串', async () => {
    const wrapper = mount(RegisterProjectTable, {
      props: {
        list: [
          {
            projectId: 1,
            projectName: '项目甲',
            registrantName: '张三',
            regDate: '2024-01-15 00:00:00'
          },
          { projectId: 2, projectName: '项目乙', registrantName: '李四', regDate: '' }
        ],
        total: 2
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const rows = wrapper.findAll('tbody .el-table__row')
    expect(rows[0].text()).toContain('张三')
    expect(rows[0].text()).toContain('2024-01-15')
    expect(rows[0].text()).not.toContain('00:00:00')
    expect(rows[1].text()).toContain('项目乙')
    const emptyDateCell = rows[1].findAll('.el-table__cell')[columnIndexOf(wrapper, '登记日期')]
    expect(emptyDateCell.text().trim()).toBe('')
    wrapper.unmount()
  })

  it('点击项目名称派发 open-project', async () => {
    const wrapper = mount(RegisterProjectTable, {
      props: { list: [{ projectId: 1, projectName: '项目甲' }], total: 1 },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await wrapper.find('.link-text').trigger('click')
    expect(wrapper.emitted('open-project')?.[0]?.[0]).toMatchObject({ projectId: 1 })
    wrapper.unmount()
  })
})

describe('合同登记视图：项目列表与登记日期列', () => {
  it('加载项目列表并渲染登记日期列与格式化日期', async () => {
    const wrapper = await mountView(ProjectContractRegisterView, '/project/contractRegister')
    expect(buildApi.pageBuildProjectApi).toHaveBeenCalled()
    expect(wrapper.text()).toContain('登记日期')
    expect(wrapper.text()).toContain('2024-01-15')
    expect(wrapper.text()).not.toContain('00:00:00')
    wrapper.unmount()
  })
})

/* ===================== T-0068 缺陷 5.2：V2 附件弹窗打开即同步清空 ===================== */

describe('T-0068 缺陷 5.2：合同台账附件弹窗打开即同步清空', () => {
  it('重开后新请求未返回前不残留上一单附件，返回后仅展示本单附件', async () => {
    // 延迟解析：确保「打开瞬间」的同步清空可被确定性地观测
    const releasers: Array<(list: ContractFileInfo[]) => void> = []
    vi.spyOn(contractApi, 'getContractAttachApi').mockImplementation(
      () =>
        new Promise<ContractFileInfo[]>((resolve) => {
          releasers.push(resolve)
        })
    )
    const wrapper = mount(ContractAttachDialog, {
      props: { modelValue: false, contractId: '1' },
      global: { plugins: [ElementPlus] }
    })
    await wrapper.setProps({ modelValue: true, contractId: '1' })
    await flushPromises()
    // 弹窗打开后再取表格组件（el-dialog 内容经 teleport 渲染）
    const table = wrapper.findComponent({ name: 'ElTable' })
    releasers[0]([{ fileId: 3, fileName: '甲附件.pdf' }])
    await flushPromises()
    expect(table.props('data')).toHaveLength(1)

    // 关闭后换单重开：请求未完成前必须已清空（严禁残留上一单附件）
    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ contractId: '2', modelValue: true })
    expect(table.props('data')).toHaveLength(0)

    releasers[1]([{ fileId: 4, fileName: '乙附件.pdf' }])
    await flushPromises()
    expect(table.props('data')).toHaveLength(1)
    expect((table.props('data') as ContractFileInfo[])[0].fileName).toBe('乙附件.pdf')
    wrapper.unmount()
  })
})
