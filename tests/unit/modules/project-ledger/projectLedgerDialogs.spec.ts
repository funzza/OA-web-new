/**
 * 工程六大台账单元测试 · 分片四：弹窗重开全字段重置与在途竞态
 * （任务卡 T-0033 迁移 / T-0068 返工由 projectLedgerViews.spec.ts 拆出）
 *
 * 覆盖：
 * 1. 原 projectLedgerViews.spec.ts 第十一、十二节 5 个既有用例（逐字恢复）：
 *    - 设备租赁编辑弹窗 / 设备明细子弹窗重开不残留上一条 seqId/明细；
 *    - 物资采购结算单「先保存再确认提交」3 例（缺陷 LI-116 核对表 B4）；
 * 2. T-0068 外部审查 [FAIL] 缺陷 5：选项目/选合同/附件弹窗重开状态复位、
 *    AccountEditDialog 与 LegalEditDialog 详情慢响应 detailToken 守卫竞态。
 *
 * 全部接口经 axios adapter 拦截 mock，不依赖真实后端（D19）
 */

import { describe, it, expect } from 'vitest'
import { mount, flushPromises, DOMWrapper } from '@vue/test-utils'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { ElSelect } from 'element-plus'
import { httpClient } from '@/core/http'
import LedgerProjectPickerDialog from '@/modules/project-ledger/components/LedgerProjectPickerDialog.vue'
import LedgerContractPickerDialog from '@/modules/project-ledger/components/LedgerContractPickerDialog.vue'
import LedgerAttachDialog from '@/modules/project-ledger/components/LedgerAttachDialog.vue'
import AccountEditDialog from '@/modules/project-ledger/components/account/AccountEditDialog.vue'
import EquipmentRentalEditDialog from '@/modules/project-ledger/components/equipment-rental/EquipmentRentalEditDialog.vue'
import EquipmentItemDialog from '@/modules/project-ledger/components/equipment-rental/EquipmentItemDialog.vue'
import LegalEditDialog from '@/modules/project-ledger/components/legal/LegalEditDialog.vue'
import MaterialPurchaseEditDialog from '@/modules/project-ledger/components/material-purchase/MaterialPurchaseEditDialog.vue'
import {
  ACCOUNT_ROW,
  DEFAULT_ROUTES,
  EQUIPMENT_ROW,
  GOODS_PUR_ROW,
  LEGAL_ROW,
  bodyDialogInputs,
  captured,
  findBodyButton,
  mountOptions,
  ok,
  registerLedgerTestHooks
} from './ledgerTestSupport'

registerLedgerTestHooks()

/* ------------------------------------------------------------------ 本地工具 */

interface PageRequestBody {
  keyword?: string
  contractName?: string
  registrant?: string | number
  pageNo?: number
}

/** 可控 deferred（模拟详情慢响应） */
interface Deferred {
  promise: Promise<void>
  resolve: () => void
}

function createDeferred(): Deferred {
  let resolve: () => void = () => undefined
  const promise = new Promise<void>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

/** 自定义 adapter：命中 slowUrl 时挂起等待 gate，其余 URL 仍走默认路由表 */
function installSlowAdapter(slowUrl: string, gate: Promise<void>, payload: unknown) {
  httpClient.defaults.adapter = async (
    config: InternalAxiosRequestConfig
  ): Promise<AxiosResponse> => {
    const url = config.url ?? ''
    const raw = config.data
    let body: unknown = raw
    if (typeof raw === 'string') {
      try {
        body = JSON.parse(raw)
      } catch {
        body = raw
      }
    }
    captured.push({
      url,
      method: String(config.method ?? '').toUpperCase(),
      params: config.params,
      body
    })
    if (url.includes(slowUrl)) {
      await gate
      return { data: payload, status: 200, statusText: 'OK', headers: {}, config }
    }
    const key = Object.keys(DEFAULT_ROUTES).find((item) => url.includes(item))
    const data = key ? DEFAULT_ROUTES[key](config) : { code: 0, data: {} }
    return { data, status: 200, statusText: 'OK', headers: {}, config }
  }
}

function pageRequestBody(url: string): PageRequestBody | undefined {
  return captured.find((item) => item.url === url)?.body as PageRequestBody | undefined
}

/** 按文本查找弹窗内容区按钮（搜索/新增/添加等非 footer 按钮） */
function findAnyButtonByText(text: string): HTMLButtonElement | undefined {
  return Array.from(document.body.querySelectorAll<HTMLButtonElement>('button')).find(
    (item) => item.textContent?.trim() === text
  )
}

/* ================================================================== 十一、弹窗重开全字段重置（铁律五，T-0068） */

describe('弹窗重开与明细切换全字段重置（铁律五，T-0068）', () => {
  it('设备租赁编辑弹窗：编辑态回填后切新增态重开，不残留上一条 seqId/明细行', async () => {
    const wrapper = mount(EquipmentRentalEditDialog, {
      props: { modelValue: false, equipment: EQUIPMENT_ROW },
      ...mountOptions()
    })
    // 经 false->true 跳变触发打开 watch（弹窗打开即重置/回填）
    await wrapper.setProps({ modelValue: true })
    await flushPromises()
    // 编辑态：标题含“修改”，明细行 E001 经 getEquById 加载
    expect(document.body.textContent).toContain('设备租赁费结算单修改')
    expect(document.body.textContent).toContain('E001')

    // 关闭后以新增态重开（equipment 置空）
    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ modelValue: true, equipment: null })
    await flushPromises()

    // 新增态：标题回落登记态（seqId 已重置）、明细行清空、无 E001 残留
    expect(document.body.textContent).toContain('设备租赁费结算单')
    expect(document.body.textContent).not.toContain('设备租赁费结算单修改')
    expect(document.body.textContent).not.toContain('E001')
    wrapper.unmount()
  })

  it('设备明细子弹窗：编辑回填后切新增态重开，不残留上一条明细 equipmentNo', async () => {
    const wrapper = mount(EquipmentItemDialog, {
      props: {
        modelValue: false,
        editIndex: 0,
        item: { equipmentNo: 'E001', equipmentName: '1', account: '100' }
      },
      ...mountOptions()
    })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()
    expect(bodyDialogInputs().some((input) => input.value === 'E001')).toBe(true)

    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ modelValue: true, editIndex: null, item: null })
    await flushPromises()

    // 新增态：上一条明细 equipmentNo 不再残留于任何输入框
    expect(bodyDialogInputs().some((input) => input.value === 'E001')).toBe(false)
    wrapper.unmount()
  })
})

/* ================================================================== 十二、物资采购「先保存再确认提交」（LI-116 核对表 B4） */

describe('物资采购结算单「先保存再确认提交」（修复旧 if(this.onSave()) 恒不执行）', () => {
  it('编辑态点提交：记录已保存（seqId 存在），直接提交 controllerSubmit、不重复保存', async () => {
    const wrapper = mount(MaterialPurchaseEditDialog, {
      props: { modelValue: false, goodsPur: GOODS_PUR_ROW },
      ...mountOptions()
    })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()
    captured.length = 0
    const submitBtn = findBodyButton('提交')
    expect(submitBtn).toBeTruthy()
    submitBtn?.click()
    await flushPromises()
    const calls = captured.map((item) => `${item.method} ${item.url}`)
    // 旧代码 if(this.onSave()) 恒不执行致提交为空操作；新仓提交必然落 controllerSubmit
    expect(calls).toContain('POST /project/goosPur/controllerSubmit')
    expect(calls).not.toContain('POST /project/goosPur/modmodGoosPur')
    wrapper.unmount()
  })

  it('新增态点提交：先经项目选择回填，再走「先保存(addGoosPur)再提交(controllerSubmit)」', async () => {
    const wrapper = mount(MaterialPurchaseEditDialog, {
      props: { modelValue: false, goodsPur: null },
      ...mountOptions()
    })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    // 打开项目选择弹窗并选中首个项目（回填 projectName 使校验通过）
    const projectInput = document.body.querySelector(
      'input[placeholder="点击选择项目"]'
    ) as HTMLInputElement | null
    expect(projectInput).toBeTruthy()
    projectInput?.click()
    await flushPromises()
    const radio = document.body.querySelector('.el-radio__original') as HTMLInputElement | null
    radio?.click()
    await flushPromises()
    Array.from(document.body.querySelectorAll<HTMLButtonElement>('.el-dialog__footer button'))
      .find((item) => item.textContent?.trim() === '确定')
      ?.click()
    await flushPromises()

    // 选中项目后点提交：新增态先保存(addGoosPur)拿到 seqId，再提交(controllerSubmit)
    captured.length = 0
    findBodyButton('提交')?.click()
    await flushPromises()
    const calls = captured.map((item) => `${item.method} ${item.url}`)
    expect(calls).toContain('POST /project/goosPur/addGoosPur')
    expect(calls).toContain('POST /project/goosPur/controllerSubmit')
    expect(calls.indexOf('POST /project/goosPur/addGoosPur')).toBeLessThan(
      calls.indexOf('POST /project/goosPur/controllerSubmit')
    )
    wrapper.unmount()
  })

  it('新增态项目未选时提交被校验拦截，不触发任何 goosPur 保存/提交', async () => {
    const wrapper = mount(MaterialPurchaseEditDialog, {
      props: { modelValue: false, goodsPur: null },
      ...mountOptions()
    })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()
    captured.length = 0
    findBodyButton('提交')?.click()
    await flushPromises()
    const calls = captured.map((item) => `${item.method} ${item.url}`)
    expect(calls.some((item) => item.includes('/project/goosPur/'))).toBe(false)
    wrapper.unmount()
  })
})

/* ================================================================== 十三、缺陷 5：选择/附件弹窗重开复位 */

describe('选择类弹窗重开状态复位（缺陷 5）', () => {
  it('选项目弹窗：关闭重开后 keyword 清空、pageNo 复位 1', async () => {
    const wrapper = mount(LedgerProjectPickerDialog, {
      props: { modelValue: true },
      ...mountOptions()
    })
    await flushPromises()
    const keywordInput = document.body.querySelector<HTMLInputElement>(
      'input[placeholder="项目名称/编号"]'
    )
    expect(keywordInput).toBeTruthy()
    await new DOMWrapper(keywordInput as HTMLInputElement).setValue('残留关键字')
    wrapper.findComponent(ElSelect).vm.$emit('update:modelValue', 1)
    await flushPromises()
    captured.length = 0
    findAnyButtonByText('搜索')?.click()
    await flushPromises()
    expect(pageRequestBody('/project/build/page')?.keyword).toBe('残留关键字')
    expect(pageRequestBody('/project/build/page')?.registrant).toBe(1)

    await wrapper.setProps({ modelValue: false })
    captured.length = 0
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    const body = pageRequestBody('/project/build/page')
    expect(body?.keyword).toBe('')
    expect(body?.registrant).toBe('')
    expect(body?.pageNo).toBe(1)
    expect(
      document.body.querySelector<HTMLInputElement>('input[placeholder="项目名称/编号"]')?.value
    ).toBe('')
    wrapper.unmount()
  })

  it('选合同弹窗：关闭重开后合同名称清空、pageNo 复位 1', async () => {
    const wrapper = mount(LedgerContractPickerDialog, {
      props: { modelValue: true },
      ...mountOptions()
    })
    await flushPromises()
    const nameInput = document.body.querySelector<HTMLInputElement>(
      'input[placeholder="请输入合同名称"]'
    )
    expect(nameInput).toBeTruthy()
    await new DOMWrapper(nameInput as HTMLInputElement).setValue('残留合同')
    captured.length = 0
    findAnyButtonByText('搜索')?.click()
    await flushPromises()
    expect(pageRequestBody('/project/contract/getContractWindow')?.contractName).toBe('残留合同')

    await wrapper.setProps({ modelValue: false })
    captured.length = 0
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    const body = pageRequestBody('/project/contract/getContractWindow')
    expect(body?.contractName).toBe('')
    expect(body?.pageNo).toBe(1)
    expect(
      document.body.querySelector<HTMLInputElement>('input[placeholder="请输入合同名称"]')?.value
    ).toBe('')
    wrapper.unmount()
  })

  it('附件弹窗：加载 2 条附件后关闭，以空 rowId 重开不残留旧附件', async () => {
    const wrapper = mount(LedgerAttachDialog, {
      props: {
        modelValue: true,
        rowId: 9002,
        loadAttachs: async () => [
          { fileId: 11, fileName: '旧附件A.pdf' },
          { fileId: 12, fileName: '旧附件B.pdf' }
        ]
      },
      ...mountOptions()
    })
    await flushPromises()
    expect(document.body.textContent).toContain('旧附件A.pdf')
    expect(document.body.textContent).toContain('旧附件B.pdf')

    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ modelValue: true, rowId: '' })
    await flushPromises()
    expect(document.body.textContent).not.toContain('旧附件A.pdf')
    expect(document.body.textContent).not.toContain('旧附件B.pdf')
    wrapper.unmount()
  })
})

/* ================================================================== 十四、缺陷 5：详情慢响应在途竞态 */

describe('详情慢响应在途竞态（缺陷 5：detailToken 丢弃过期响应）', () => {
  it('AccountEditDialog：编辑态慢附件响应不得写入重开后的新增表单', async () => {
    const gate = createDeferred()
    installSlowAdapter(
      '/project/finance/getAccountAttachs',
      gate.promise,
      ok([{ fileId: 11, fileName: '资金附件.pdf' }])
    )
    const wrapper = mount(AccountEditDialog, {
      props: { modelValue: false, account: ACCOUNT_ROW },
      ...mountOptions()
    })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()
    expect(bodyDialogInputs().some((input) => input.value === '测试项目')).toBe(true)

    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ modelValue: true, account: null })
    await flushPromises()
    gate.resolve()
    await flushPromises()

    expect(document.body.textContent).not.toContain('资金附件.pdf')
    expect(bodyDialogInputs().some((input) => input.value === '9002')).toBe(false)
    expect(bodyDialogInputs().some((input) => input.value === '测试项目')).toBe(false)
    wrapper.unmount()
  })

  it('LegalEditDialog：编辑态慢附件响应不得写入重开后的新增表单', async () => {
    const gate = createDeferred()
    installSlowAdapter(
      '/project/legal/getLegalById',
      gate.promise,
      ok({ ...LEGAL_ROW, attach: [{ fileId: 51, fileName: '法务附件.pdf' }] })
    )
    const wrapper = mount(LegalEditDialog, {
      props: { modelValue: false, legal: LEGAL_ROW },
      ...mountOptions()
    })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()
    expect(bodyDialogInputs().some((input) => input.value === '（2026）民初001号')).toBe(true)

    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ modelValue: true, legal: null })
    await flushPromises()
    gate.resolve()
    await flushPromises()

    expect(document.body.textContent).not.toContain('法务附件.pdf')
    expect(bodyDialogInputs().some((input) => input.value === '（2026）民初001号')).toBe(false)
    wrapper.unmount()
  })
})
