/**
 * T-0068 必查⑤ —— V1/V2 合同台账编辑弹窗新增/编辑切换全字段重置
 * 覆盖 V2 ContractStandingEditDialog/ContractStandingBaseForm 与 V1 ConbookEditDialog/
 * ConbookSpeciesEditor/OaAttachmentUpload 的编辑态回填、关闭重开全量重置、只读详情弹窗，
 * 全部接口经 vi.spyOn mock，不依赖真实后端（D19）。
 * 路由注册与台账主视图见同目录 projectContractViews.spec.ts，
 * 付款/开票/登记/归档详情视图见同目录 projectContractViews.details.spec.ts。
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import type { MessageBoxData, MessageHandler } from 'element-plus'
import {
  resetPlatformAdaptersForTest,
  setupPlatformTestSpies
} from '../../../helpers/platformStubs'
import * as contractApi from '@/api/project/contract'
import type { ConbookDetail } from '@/api/project/contract'
import * as buildApi from '@/api/project/build'
import * as dictApi from '@/api/sys/dict'
import ConbookEditDialog from '@/modules/project-contract/components/ConbookEditDialog.vue'
import ConbookSpeciesEditor from '@/modules/project-contract/components/ConbookSpeciesEditor.vue'
import ContractStandingEditDialog from '@/modules/project-contract/components/ContractStandingEditDialog.vue'
import ContractStandingBaseForm from '@/modules/project-contract/components/ContractStandingBaseForm.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import { createContractEditForm } from '@/modules/project-contract/composables/contractQueryPure'
import { clearDictCache } from '@/components/dict/useDict'

function page<T>(list: T[], total = list.length) {
  return { list, total, pageNo: 1, pageSize: 10, pages: 1 }
}

/** 弹窗标准挂载容器（铁律②：OaDialog 默认 teleport 至 document.body） */
function dialogContainer(): HTMLElement {
  const container = document.createElement('div')
  document.body.appendChild(container)
  return container
}

function dialogMountOptions() {
  return {
    global: { plugins: [ElementPlus, createPinia()] },
    attachTo: dialogContainer()
  }
}

/** 弹窗内输入框（teleport 后经 document.body 定位） */
function dialogInputByPlaceholder(placeholder: string): HTMLInputElement | null {
  return (
    Array.from(document.body.querySelectorAll<HTMLInputElement>('.el-dialog input')).find(
      (item) => item.placeholder === placeholder
    ) ?? null
  )
}

function dialogButtonByText(text: string): HTMLButtonElement | null {
  return (
    Array.from(document.body.querySelectorAll<HTMLButtonElement>('.el-dialog__footer button')).find(
      (item) => item.textContent?.trim() === text
    ) ?? null
  )
}

function cleanDialogs() {
  document.body.querySelectorAll('.el-dialog, .el-overlay, .v-modal').forEach((el) => el.remove())
}

/** ElMessage 静默桩：返回合法 MessageHandler，不弹真实消息 */
const silentMessageHandler: MessageHandler = { close: () => undefined }

/** ElMessageBox.confirm 桩：模拟用户点击「确认」（element-plus 真实 resolve 形态） */
const confirmedBoxData = { value: '', action: 'confirm' } as MessageBoxData

beforeEach(() => {
  vi.clearAllMocks()
  clearDictCache()
  setupPlatformTestSpies()
  vi.spyOn(ElMessage, 'success').mockReturnValue(silentMessageHandler)
  vi.spyOn(ElMessage, 'warning').mockReturnValue(silentMessageHandler)
  vi.spyOn(ElMessage, 'error').mockReturnValue(silentMessageHandler)
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue(confirmedBoxData)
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

/* ================================================================== 弹窗重开全字段重置（必查⑤） */

describe('T-0068 必查⑤：V2 合同台账弹窗新增/编辑切换全字段重置', () => {
  beforeEach(() => {
    vi.spyOn(contractApi, 'getContractApi').mockResolvedValue({
      contractId: 42,
      projectId: 9,
      projectName: '测试项目',
      contractName: '旧合同',
      contractNo: 'HT-42',
      contractPrice: '100',
      attach: []
    })
  })

  it('编辑态回填后关闭，切新增态重开不得残留主键/项目/金额/结算份数', async () => {
    const wrapper = mount(ContractStandingEditDialog, {
      props: {
        modelValue: false,
        row: null,
        readonly: false,
        categoryDicts: {},
        registerName: ''
      },
      ...dialogMountOptions()
    })
    // 编辑态打开：回填行数据
    await wrapper.setProps({
      modelValue: true,
      row: {
        contractId: 42,
        projectId: 9,
        projectName: '测试项目',
        contractName: '旧合同',
        contractNo: 'HT-42',
        contractPrice: '100',
        receiveCount: '2'
      }
    })
    await flushPromises()
    const filled = wrapper.findComponent(ContractStandingBaseForm).props('modelValue')
    expect(filled.contractId).toBe('42')
    expect(filled.contractName).toBe('旧合同')
    expect(filled.receiveCount).toBe('2')

    // 关闭后切新增态重开：必须全量重置
    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ row: null, modelValue: true })
    await flushPromises()
    const reset = wrapper.findComponent(ContractStandingBaseForm).props('modelValue')
    Object.entries(reset).forEach(([key, value]) => {
      // contractDate 为新增态的备案日期（今天），其余字段必须全部为空
      if (key === 'contractDate') return
      expect(value, `字段 ${key} 应被重置为空串`).toBe('')
    })
    expect(reset.contractDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    wrapper.unmount()
    cleanDialogs()
  })

  it('详情态为只读弹窗且不渲染确定按钮（LI-117）', async () => {
    const wrapper = mount(ContractStandingEditDialog, {
      props: {
        modelValue: true,
        row: { contractId: 1, contractName: '合同A' },
        readonly: true,
        categoryDicts: {}
      },
      ...dialogMountOptions()
    })
    await flushPromises()
    expect(document.body.textContent).toContain('合同台账详情')
    expect(document.body.querySelector('.el-dialog__footer .confirm-btn')).toBeNull()
    expect(dialogButtonByText('取消')).toBeTruthy()
    wrapper.unmount()
    cleanDialogs()
  })
})

describe('T-0068 缺陷 3.4：成本费用归集切换必须清空合同类别', () => {
  it('切换成本费用归集后合同类别被清空（严禁跨大类保留相同字典值的错配子类别）', async () => {
    const form = {
      ...createContractEditForm(),
      contractBigCategory: '1',
      contractCategory: '11'
    }
    const wrapper = mount(ContractStandingBaseForm, {
      props: {
        modelValue: form,
        contractTypeOptions: [{ label: '人工费合同', value: '11' }],
        readonly: false
      },
      global: { plugins: [ElementPlus] }
    })
    // 编辑初始回填不得被误清空（显式 @change 守卫，不用无守卫 watch）
    expect(form.contractCategory).toBe('11')
    const bigCategorySelect = wrapper.findAllComponents({ name: 'ElSelect' })[0]
    bigCategorySelect.vm.$emit('update:modelValue', '2')
    bigCategorySelect.vm.$emit('change', '2')
    await flushPromises()
    expect(form.contractBigCategory).toBe('2')
    expect(form.contractCategory).toBe('')
    wrapper.unmount()
  })
})

describe('T-0068 必查⑤：V1 合同台账弹窗新增/编辑切换全字段重置', () => {
  it('编辑态回填后关闭，切新增态重开不得残留主键/项目/品种明细/附件', async () => {
    vi.spyOn(contractApi, 'getConbookApi').mockResolvedValue({
      conbookId: 5,
      projectId: 9,
      projectName: '测试项目',
      contractName: '旧合同',
      contractNo: 'HT-5',
      contractPrice: '100',
      attach: [{ fileId: 3, fileName: '旧附件.pdf' }],
      species: [{ species: '钢材', unitPrice: '10', num: '1' }]
    })
    const wrapper = mount(ConbookEditDialog, {
      props: { modelValue: false, row: null, routeProjectId: '', routeProjectName: '' },
      ...dialogMountOptions()
    })
    await wrapper.setProps({
      modelValue: true,
      row: {
        conbookId: 5,
        projectId: 9,
        projectName: '测试项目',
        contractName: '旧合同',
        contractNo: 'HT-5',
        contractPrice: '100'
      }
    })
    await flushPromises()
    expect(dialogInputByPlaceholder('请输入合同名称')?.value).toBe('旧合同')
    expect(wrapper.findComponent(ConbookSpeciesEditor).props('items')).toHaveLength(1)

    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ row: null, modelValue: true })
    await flushPromises()
    expect(dialogInputByPlaceholder('请输入合同名称')?.value).toBe('')
    expect(dialogInputByPlaceholder('请输入合同编号')?.value).toBe('')
    expect(dialogInputByPlaceholder('请输入合同价')?.value).toBe('')
    expect(dialogInputByPlaceholder('请输入签约人及联系方式')?.value).toBe('')
    expect(wrapper.findComponent(ConbookSpeciesEditor).props('items')).toHaveLength(0)
    expect(wrapper.findComponent(OaAttachmentUpload).props('modelValue')).toEqual([])
    wrapper.unmount()
    cleanDialogs()
  })

  it('编辑弹窗在途详情响应不得写回重开后的新增表单（T-0068 缺陷 5.1 请求序号守卫）', async () => {
    let releaseDetail: (detail: ConbookDetail) => void = () => {}
    vi.spyOn(contractApi, 'getConbookApi').mockReturnValue(
      new Promise<ConbookDetail>((resolve) => {
        releaseDetail = resolve
      })
    )
    const wrapper = mount(ConbookEditDialog, {
      props: { modelValue: false, row: null, routeProjectId: '', routeProjectName: '' },
      ...dialogMountOptions()
    })
    await wrapper.setProps({
      modelValue: true,
      row: {
        conbookId: 5,
        projectId: 9,
        projectName: '测试项目',
        contractName: '旧合同',
        contractNo: 'HT-5',
        contractPrice: '100'
      }
    })
    await flushPromises()
    // 关闭并切新增态重开（旧单详情请求仍在途）
    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ row: null, modelValue: true })
    // 旧单详情此时才返回：序号已过期，必须整包丢弃
    releaseDetail({
      conbookId: 5,
      attach: [{ fileId: 3, fileName: '旧附件.pdf' }],
      species: [{ species: '钢材', unitPrice: '10', num: '1' }]
    })
    await flushPromises()
    expect(wrapper.findComponent(OaAttachmentUpload).props('modelValue')).toEqual([])
    expect(wrapper.findComponent(ConbookSpeciesEditor).props('items')).toHaveLength(0)
    expect(dialogInputByPlaceholder('请输入合同名称')?.value).toBe('')
    wrapper.unmount()
    cleanDialogs()
  })
})
