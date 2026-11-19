/**
 * 工程六大台账单元测试 · 分片二：接口契约与选项目/选合同弹窗
 * （任务卡 T-0033 迁移 / T-0068 返工由 projectLedgerViews.spec.ts 拆出）
 *
 * 覆盖：
 * 1. 接口契约：/project/finance/*、/project/invoice/*、/project/equirementRetal/*、
 *    /project/goosPur/*、/project/legal/* 及合同选择弹窗的路径/方法/参数逐字对齐
 *    （含 romoveInvoiceAttach、modmodGoosPur、removeAccountAccount、legallDownload
 *    等历史拼写；导出统一 Blob 通道）；
 * 2. 台账选项目/选合同弹窗：懒加载语义、pageSize 固定 5、projectId 带入。
 *
 * 全部接口经 axios adapter 拦截 mock，不依赖真实后端（D19）
 */

import { describe, it, expect } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import LedgerProjectPickerDialog from '@/modules/project-ledger/components/LedgerProjectPickerDialog.vue'
import LedgerContractPickerDialog from '@/modules/project-ledger/components/LedgerContractPickerDialog.vue'
import { captured, mountOptions, registerLedgerTestHooks } from './ledgerTestSupport'

registerLedgerTestHooks()

/* ================================================================== 三、接口契约 */

describe('接口契约：保证金（/project/finance/*Deposit*）', () => {
  it('分页/新增/修改/删除/批量删除/导出路径与方法逐字对齐', async () => {
    const api = await import('@/api/project/ledger')
    captured.length = 0
    await api.pageDepositApi({
      pageNo: 1,
      pageSize: 10,
      projectName: '',
      startTime: '',
      endTime: ''
    })
    await api.saveDepositApi({ projectId: 1, depositType: '1' })
    await api.updateDepositApi({ seqId: 1, depositType: '1' })
    await api.removeDepositApi(9001)
    await api.removeDepositBatchApi([9001, 9002])
    await api.outPutDepositApi()
    const calls = captured.map((item) => `${item.method} ${item.url}`)
    expect(calls).toEqual([
      'POST /project/finance/pageDeposit',
      'POST /project/finance/saveDeposit',
      'POST /project/finance/updateDeposit',
      'GET /project/finance/removeDeposit',
      'POST /project/finance/removeDepositBatch',
      'GET /project/finance/outPutDeposit'
    ])
    expect(captured[3].params).toEqual({ seqId: 9001 })
    expect(captured[4].body).toEqual([9001, 9002])
    // 导出走 Blob 通道
    expect(captured[5].responseType).toBe('blob')
  })
})

describe('接口契约：项目资金台账（/project/finance/*Account*）', () => {
  it('十个接口路径/方法/参数对齐（含 removeAccountAccount 原路径名）', async () => {
    const api = await import('@/api/project/ledger')
    captured.length = 0
    await api.pageAccountApi({ pageNo: 1, pageSize: 5 })
    await api.getBaseAccountApi(1001)
    await api.saveAccountApi({ projectId: 1001 })
    await api.updateAccountApi({ seqId: 9002 })
    await api.removeAccountApi(9002)
    await api.removeAccountBatchApi([9002])
    await api.getAccountAttachsApi(9002)
    await api.removeAccountAttachApi([11])
    await api.outPutAccountApi()
    const calls = captured.map((item) => `${item.method} ${item.url}`)
    expect(calls).toEqual([
      'POST /project/finance/pageAccount',
      'GET /project/finance/getBaseAccount',
      'POST /project/finance/saveAccount',
      'POST /project/finance/updateAccount',
      'GET /project/finance/removeAccount',
      'POST /project/finance/removeAccountBatch',
      'GET /project/finance/getAccountAttachs',
      'POST /project/finance/removeAccountAccount',
      'GET /project/finance/outPutAccount'
    ])
    expect(captured[1].params).toEqual({ projectId: 1001 })
    expect(captured[6].params).toEqual({ accountId: 9002 })
    expect(captured[7].body).toEqual([11])
    expect(captured[8].responseType).toBe('blob')
  })
})

describe('接口契约：发票付款台账（/project/invoice/*）', () => {
  it('八个接口路径/方法/参数对齐（romoveInvoiceAttach 拼写保留）', async () => {
    const api = await import('@/api/project/ledger')
    captured.length = 0
    await api.getInvoiceApi({ pageNo: 1, pageSize: 10 })
    await api.getInvoiceByIdApi(9003)
    await api.saveInvoiceApi({ projectId: 1001 })
    await api.modInvoiceApi({ seqId: 9003 })
    await api.delInvoiceApi([9003])
    await api.getInvoiceAttachsApi(9003)
    await api.removeInvoiceAttachApi([21])
    const calls = captured.map((item) => `${item.method} ${item.url}`)
    expect(calls).toEqual([
      'POST /project/invoice/getInvoice',
      'GET /project/invoice/getInvoiceById',
      'POST /project/invoice/saveInvoice',
      'POST /project/invoice/modInvoice',
      'POST /project/invoice/delInvoice',
      'GET /project/invoice/getInvoiceAttachs',
      'POST /project/invoice/romoveInvoiceAttach'
    ])
    expect(captured[1].params).toEqual({ id: 9003 })
    expect(captured[4].body).toEqual([9003])
    expect(captured[5].params).toEqual({ invoiceId: 9003 })
    expect(captured[6].body).toEqual([21])
  })

  it('分页响应 invoiceData 汇总透传（旧 InvoicePay.vue:1066-1068）', async () => {
    const api = await import('@/api/project/ledger')
    const res = await api.getInvoiceApi({ pageNo: 1, pageSize: 10 })
    expect(res.invoiceData).toEqual({ invoiceAccount: 150, finalAccount: 50, payMoney: 100 })
  })
})

describe('接口契约：设备租赁费结算单（/project/equirementRetal/*）', () => {
  it('九个接口路径/方法/参数对齐（controllerSubmit 为裸 Long 请求体）', async () => {
    const api = await import('@/api/project/ledger')
    captured.length = 0
    await api.pageEqumentApi({ pageNo: 1, pageSize: 10 })
    await api.getEquByIdApi(9004)
    await api.addEquirementRetalApi({ projectId: 1001 })
    await api.modEquirementRetalApi({ seqId: 9004 })
    await api.delEqumentApi([9004])
    await api.submitEquipmentApi(9004)
    await api.getEquipmentAttachsApi(9004)
    await api.removeEquipmentAttachApi([31])
    const calls = captured.map((item) => `${item.method} ${item.url}`)
    expect(calls).toEqual([
      'POST /project/equirementRetal/pageEqument',
      'GET /project/equirementRetal/getEquById',
      'POST /project/equirementRetal/addEquirementRetal',
      'POST /project/equirementRetal/modEquirementRetal',
      'POST /project/equirementRetal/delEqument',
      'POST /project/equirementRetal/controllerSubmit',
      'GET /project/equirementRetal/getEquipmentAttachs',
      'POST /project/equirementRetal/removeEquirementRetalAttach'
    ])
    expect(captured[1].params).toEqual({ id: 9004 })
    expect(captured[5].body).toBe(9004)
    expect(captured[6].params).toEqual({ equipmentId: 9004 })
  })
})

describe('接口契约：物资采购结算单（/project/goosPur/*，LI-112①）', () => {
  it('单行与批量删除统一 delGoodsPurApi → POST /project/goosPur/delGoodsPur', async () => {
    const api = await import('@/api/project/ledger')
    captured.length = 0
    await api.pageGoodsPurApi({ pageNo: 1, pageSize: 10 })
    await api.getGoodsPurApi(9006)
    await api.addGoosPurApi({ projectId: 1001 })
    await api.modmodGoosPurApi({ seqId: 9006 })
    await api.delGoodsPurApi([9006])
    await api.submitGoodsPurApi(9006)
    await api.getGoodsPurAttachApi(9006)
    const calls = captured.map((item) => `${item.method} ${item.url}`)
    expect(calls).toEqual([
      'POST /project/goosPur/pageGoodsPur',
      'GET /project/goosPur/getGoodsPur',
      'POST /project/goosPur/addGoosPur',
      'POST /project/goosPur/modmodGoosPur',
      'POST /project/goosPur/delGoodsPur',
      'POST /project/goosPur/controllerSubmit',
      'GET /project/goosPur/getGoodsPurAttach'
    ])
    expect(captured[4].body).toEqual([9006])
    expect(captured[5].body).toBe(9006)
    expect(captured[6].params).toEqual({ sqlId: 9006 })
    // LI-112①：不得出现旧批量删除错误路径
    expect(calls.some((item) => item.includes('/project/goods/delGoodsPur'))).toBe(false)
  })
})

describe('接口契约：法务台账（/project/legal/*）', () => {
  it('十个接口路径/方法/参数对齐（legallDownload 双 l 拼写保留）', async () => {
    const api = await import('@/api/project/ledger')
    captured.length = 0
    await api.getLegalApi({ pageNo: 1, pageSize: 10 })
    await api.getLegalByIdApi(9007)
    await api.addLegalApi({ legalNo: '1' })
    await api.modLegalApi({ seqId: 9007 })
    await api.delLegalApi([9007])
    await api.outPutLegalApi({ projectName: '测试项目' })
    await api.downloadLegalTemplateApi()
    await api.getLegalAttachsApi(9007)
    const calls = captured.map((item) => `${item.method} ${item.url}`)
    expect(calls).toEqual([
      'POST /project/legal/getLegal',
      'GET /project/legal/getLegalById',
      'POST /project/legal/addLegal',
      'POST /project/legal/modLegal',
      'POST /project/legal/delLegal',
      'GET /project/legal/outPutLegal',
      'GET /project/legal/legallDownload',
      'GET /project/legal/getLegalAttachs'
    ])
    expect(captured[5].params).toEqual({ projectName: '测试项目' })
    expect(captured[5].responseType).toBe('blob')
    expect(captured[6].responseType).toBe('blob')
    expect(captured[7].params).toEqual({ sqlId: 9007 })
  })
})

describe('接口契约：合同选择弹窗（/project/contract/getContractWindow）', () => {
  it('POST 且响应包一层 pageInfo', async () => {
    const api = await import('@/api/project/ledger')
    captured.length = 0
    const res = await api.pageContractWindowApi({ projectId: 1001, pageNo: 1, pageSize: 5 })
    expect(captured[0].method).toBe('POST')
    expect(captured[0].url).toBe('/project/contract/getContractWindow')
    expect(captured[0].body).toEqual({ projectId: 1001, pageNo: 1, pageSize: 5 })
    expect(res.pageInfo.list[0].contractNo).toBe('C001')
  })
})

/* ================================================================== 四、选择弹窗 */

describe('台账选项目/选合同弹窗', () => {
  it('选项目弹窗加载登记人下拉与在建项目分页（pageSize 固定 5）', async () => {
    const wrapper = mount(LedgerProjectPickerDialog, {
      props: { modelValue: true },
      ...mountOptions()
    })
    await flushPromises()
    const buildCall = captured.find((item) => item.url === '/project/build/page')
    expect(buildCall).toBeTruthy()
    expect(buildCall?.method).toBe('POST')
    expect((buildCall?.body as { pageSize?: number }).pageSize).toBe(5)
    expect(captured.some((item) => item.url === '/project/build/listRegistrant')).toBe(true)
    wrapper.unmount()
  })

  it('选合同弹窗懒加载并带入 projectId', async () => {
    const wrapper = mount(LedgerContractPickerDialog, {
      props: { modelValue: false, projectId: 1001 },
      ...mountOptions()
    })
    await flushPromises()
    expect(captured.some((item) => item.url === '/project/contract/getContractWindow')).toBe(false)
    await wrapper.setProps({ modelValue: true })
    await flushPromises()
    const call = captured.find((item) => item.url === '/project/contract/getContractWindow')
    expect(call).toBeTruthy()
    expect((call?.body as { projectId?: number }).projectId).toBe(1001)
    wrapper.unmount()
  })
})
