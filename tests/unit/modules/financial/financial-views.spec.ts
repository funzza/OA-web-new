/**
 * 财务管理模块视图单元测试（任务卡 T-0024 / T-0070）
 * 覆盖 5 个视图全链路：发票上传与查验详情（LI-091）、公司税号增删改查、
 * 费用类别树增删改（LI-092 编辑态判定）、报销付款单笔/批量付款与全选过滤及置为无效（LI-092）、
 * 银行账户增删改与选人取消保留（LI-092）
 * 全部接口经 vi.spyOn mock，不依赖真实后端（D19）
 * 弹窗交互说明（T-0070 铁律②）：本模块弹窗经 OaDialog 默认挂载至 document.body（已移除
 * 内联 append-to-body=false），故弹窗内输入框/按钮统一面向 document.body 查询；
 * 每个 describe 的 afterEach 通过 teardownActiveWrapper() 兜底 unmount 当前活动实例并清理残留挂载节点
 * （用例中途断言失败也不残留），用例内仍保留显式 wrapper.unmount()。
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createWebHashHistory } from 'vue-router'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import * as financialApi from '@/api/financial'
import * as staffApi from '@/api/staff'
import { useAuthStore } from '@/stores/auth'
import InvoiceVerificationView from '@/modules/financial/views/InvoiceVerificationView.vue'
import InvoiceDetailDialog from '@/modules/financial/components/InvoiceDetailDialog.vue'
import EnterpriseTaxNumberView from '@/modules/financial/views/EnterpriseTaxNumberView.vue'
import ExpenseCategoriesView from '@/modules/financial/views/ExpenseCategoriesView.vue'
import ReimbursementPaymentView from '@/modules/financial/views/ReimbursementPaymentView.vue'
import BankAccountsView from '@/modules/financial/views/BankAccountsView.vue'

/** 分页结果构造（对齐 PageResult 契约 list/total/pageNo/pageSize/pages） */
function page<T>(list: T[], total = list.length) {
  return { list, total, pageNo: 1, pageSize: 10, pages: 1 }
}

/** 标准挂载选项 */
function mountOptions(extra: Record<string, unknown> = {}) {
  return { global: { plugins: [ElementPlus] }, ...extra }
}

/** 挂载到 document.body 的弹窗宿主节点清理（防跨用例残留） */
function cleanupTeleportedDialogs() {
  document.body
    .querySelectorAll('.el-overlay, .el-dialog, .el-message-box__wrapper')
    .forEach((node) => node.remove())
}

/**
 * 当前用例活动挂载实例（P1-2 兜底）：用例中途断言失败时，afterEach 仍能兜底 unmount 防残留。
 * 每个 describe 通过 trackMount 记录，afterEach 统一解挂。
 */
let activeWrapper: ReturnType<typeof mount> | null = null

/** 挂载并登记为当前活动实例（供 afterEach 兜底 unmount） */
function trackMount(
  component: Parameters<typeof mount>[0],
  options?: Parameters<typeof mount>[1]
): ReturnType<typeof mount> {
  const wrapper = mount(component, options)
  activeWrapper = wrapper
  return wrapper
}

/** afterEach 兜底：解挂活动实例并清理挂载节点 */
function teardownActiveWrapper() {
  activeWrapper?.unmount()
  activeWrapper = null
  cleanupTeleportedDialogs()
}

/** 按文案查找视图内按钮 */
function findButtonByText(wrapper: ReturnType<typeof mount>, text: string) {
  return wrapper.findAll('button').find((item) => item.text() === text)
}

/** 点击查询栏「查询」 */
async function clickSearch(wrapper: ReturnType<typeof mount>) {
  await wrapper.find('.search-actions button.el-button--primary').trigger('click')
  await flushPromises()
}

/** 在 document.body 中按选择器查找弹窗元素 */
function queryBody<T extends Element = HTMLElement>(selector: string): T | null {
  return document.body.querySelector(selector) as T | null
}

/** 设置挂载到 document.body 的弹窗输入框值（触发原生 input 事件并派发 Vue 更新） */
async function setDialogInput(
  _wrapper: ReturnType<typeof mount>,
  placeholder: string,
  value: string
) {
  const input = queryBody<HTMLInputElement>(`.el-dialog input[placeholder="${placeholder}"]`)
  if (!input) throw new Error(`未找到弹窗输入框: ${placeholder}`)
  input.value = value
  input.dispatchEvent(new Event('input'))
  await flushPromises()
}

/** 点击挂载到 document.body 的弹窗 footer 按钮 */
async function clickDialogButton(_wrapper: ReturnType<typeof mount>, text: string) {
  const buttons = Array.from(document.body.querySelectorAll('.el-dialog__footer button'))
  const btn = buttons.find((item) => item.textContent?.trim() === text) as
    HTMLButtonElement | undefined
  if (!btn) throw new Error(`未找到弹窗按钮: ${text}`)
  btn.click()
  await flushPromises()
}

/* ------------------------------------------------------------------ */
/* 一、发票查验（LI-091）                                               */
/* ------------------------------------------------------------------ */

describe('T-0024 视图单测：发票查验（InvoiceVerificationView，LI-091）', () => {
  const uploadMock = vi.fn()
  const validateMock = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    uploadMock.mockResolvedValue([{ fileId: 501, fileName: '发票A.pdf' }])
    validateMock.mockResolvedValue({
      fileId: 501,
      invoiceNumber: '12345678',
      invoiceName: '增值税电子发票',
      consumptionType: '餐饮服务',
      buyerName: '甲公司',
      buyerTaxId: '91310000MA1K2ABCDE',
      sellerName: '乙公司',
      sellerTaxId: '91310000MA1K2ABCDF',
      issueDate: '2026-01-05',
      taxAmount: 30,
      amountTotal: 230,
      verificationResult: '核验正确'
    })
    vi.spyOn(financialApi, 'uploadInvoiceFileApi').mockImplementation(uploadMock)
    vi.spyOn(financialApi, 'validateInvoiceApi').mockImplementation(validateMock)
    vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    teardownActiveWrapper()
  })

  /** 经上传面板 emit 模拟选择文件 */
  async function addFile(wrapper: ReturnType<typeof mount>, file: { name: string; size: number }) {
    wrapper.findComponent({ name: 'InvoiceUploadPanel' }).vm.$emit('add-files', { raw: file })
    await vi.advanceTimersByTimeAsync(0)
  }

  /** 上传一个合法文件并入队 */
  async function enqueueFile(wrapper: ReturnType<typeof mount>, name = '发票A.pdf') {
    await addFile(wrapper, { name, size: 1024 })
  }

  it('格式不支持的文件被拦截并分组提示，不上传', async () => {
    const wrapper = trackMount(InvoiceVerificationView, mountOptions())
    await vi.advanceTimersByTimeAsync(0)

    await addFile(wrapper, { name: '说明.doc', size: 1024 })
    expect(uploadMock).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(300)
    expect(ElMessage.warning).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('格式不支持') })
    )
    wrapper.unmount()
  })

  it('重名文件按小写比较被拦截（防重名优先于格式与大小）', async () => {
    const wrapper = trackMount(InvoiceVerificationView, mountOptions())
    await vi.advanceTimersByTimeAsync(0)

    await enqueueFile(wrapper, '发票A.pdf')
    expect(wrapper.text()).toContain('发票A.pdf')

    await addFile(wrapper, { name: '发票a.PDF', size: 1024 })
    await vi.advanceTimersByTimeAsync(300)
    expect(uploadMock).toHaveBeenCalledTimes(1)
    expect(ElMessage.warning).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('存在同名文件') })
    )
    wrapper.unmount()
  })

  it('超过 4MB 的文件被拦截', async () => {
    const wrapper = trackMount(InvoiceVerificationView, mountOptions())
    await vi.advanceTimersByTimeAsync(0)

    await addFile(wrapper, { name: '大文件.pdf', size: 4 * 1024 * 1024 + 1 })
    expect(uploadMock).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('开始处理后按旧契约调用 validateInvoice（仅 fileId）并渲染结果', async () => {
    const wrapper = trackMount(InvoiceVerificationView, mountOptions())
    await vi.advanceTimersByTimeAsync(0)

    await enqueueFile(wrapper)
    await findButtonByText(wrapper, '开始处理')!.trigger('click')
    await vi.advanceTimersByTimeAsync(3000)
    await flushPromises()

    expect(validateMock).toHaveBeenCalledWith({ fileId: 501 })
    expect(wrapper.text()).toContain('核验正确')
    // LI-091：摘要列购方识别号改绑 buyerTaxId
    expect(wrapper.text()).toContain('购方识别号：91310000MA1K2ABCDE')
    // LI-091：金额经纯函数格式化（保留两位小数）
    expect(wrapper.text()).toContain('合计：¥230.00')
    expect(wrapper.text()).toContain('税额：¥30.00')
    wrapper.unmount()
  })

  it('LI-091：购方识别号三级回退 buyerTaxId || buyerName || "-"', async () => {
    const wrapper = trackMount(InvoiceVerificationView, mountOptions())
    await vi.advanceTimersByTimeAsync(0)

    // 仅有 buyerName
    validateMock.mockResolvedValue({
      fileId: 501,
      invoiceNumber: '1',
      buyerName: '甲公司',
      taxAmount: 0,
      amountTotal: 0,
      verificationResult: '查无此票'
    })
    await enqueueFile(wrapper)
    await findButtonByText(wrapper, '开始处理')!.trigger('click')
    await vi.advanceTimersByTimeAsync(3000)
    await flushPromises()
    expect(wrapper.text()).toContain('购方识别号：甲公司')
    wrapper.unmount()

    // 两者均无：显示 '-'，金额列显示 '/'
    validateMock.mockResolvedValue({ fileId: 501, verificationResult: '查无此票' })
    const wrapper2 = trackMount(InvoiceVerificationView, mountOptions())
    await vi.advanceTimersByTimeAsync(0)
    await enqueueFile(wrapper2, '发票B.pdf')
    await findButtonByText(wrapper2, '开始处理')!.trigger('click')
    await vi.advanceTimersByTimeAsync(3000)
    await flushPromises()
    expect(wrapper2.text()).toContain('购方识别号：-')
    expect(wrapper2.text()).toContain('/')
    wrapper2.unmount()
  })

  it('LI-091：核验结果列点击打开详情弹窗，日期与金额经纯函数格式化', async () => {
    const wrapper = trackMount(InvoiceVerificationView, mountOptions())
    await vi.advanceTimersByTimeAsync(0)
    await enqueueFile(wrapper)
    await findButtonByText(wrapper, '开始处理')!.trigger('click')
    await vi.advanceTimersByTimeAsync(3000)
    await flushPromises()

    // 核验结果列点击打开唯一详情弹窗（旧内外层重复绑定已修复）
    await wrapper.find('.result-tag').trigger('click')
    await flushPromises()
    const dialog = wrapper.findComponent(InvoiceDetailDialog)
    expect(dialog.props('modelValue')).toBe(true)
    expect(dialog.props('detail')).toEqual(
      expect.objectContaining({ buyerTaxId: '91310000MA1K2ABCDE' })
    )
    // 弹窗内容经纯函数格式化（旧过滤器多传参失灵的修复）；弹窗挂载至 body
    expect(document.body.textContent).toContain('2026年01月05日')
    expect(document.body.textContent).toContain('¥230.00')
    wrapper.unmount()
  })

  it('LI-091：查验失败态弹窗标签使用合法 type="danger"', async () => {
    validateMock.mockResolvedValue({ fileId: 501, verificationResult: '查无此票' })
    const wrapper = trackMount(InvoiceVerificationView, mountOptions())
    await vi.advanceTimersByTimeAsync(0)
    await enqueueFile(wrapper)
    await findButtonByText(wrapper, '开始处理')!.trigger('click')
    await vi.advanceTimersByTimeAsync(3000)
    await flushPromises()

    await wrapper.find('.result-tag').trigger('click')
    await flushPromises()
    // 弹窗挂载至 document.body，面向 body 查询标签
    const tag = queryBody('.el-dialog .el-tag')
    expect(tag).not.toBeNull()
    expect(tag!.classList).toContain('el-tag--danger')
    expect(tag!.textContent).toBe('查无此票')
    wrapper.unmount()
  })

  it('批量查验逐项容错：单文件失败不中断其余结果（行为改进，核对表已记录）', async () => {
    uploadMock.mockImplementation((file: File) =>
      Promise.resolve([{ fileId: file.name === '坏票.pdf' ? 502 : 501, fileName: file.name }])
    )
    validateMock.mockImplementation((payload: { fileId: number }) =>
      payload.fileId === 502
        ? Promise.reject(new Error('network'))
        : Promise.resolve({
            fileId: 501,
            verificationResult: '核验正确',
            buyerTaxId: '91310000MA1K2ABCDE',
            taxAmount: 30,
            amountTotal: 230
          })
    )
    const wrapper = trackMount(InvoiceVerificationView, mountOptions())
    await vi.advanceTimersByTimeAsync(0)
    await enqueueFile(wrapper, '好票.pdf')
    await enqueueFile(wrapper, '坏票.pdf')
    await findButtonByText(wrapper, '开始处理')!.trigger('click')
    await vi.advanceTimersByTimeAsync(3000)
    await flushPromises()

    expect(wrapper.text()).toContain('核验正确')
    expect(wrapper.text()).toContain('核验失败')
    wrapper.unmount()
  })

  it('清空队列重置文件、结果与不支持清单（LI-091：unSupportFileList 重置为 []）', async () => {
    const wrapper = trackMount(InvoiceVerificationView, mountOptions())
    await vi.advanceTimersByTimeAsync(0)
    await enqueueFile(wrapper)
    await addFile(wrapper, { name: '坏.doc', size: 10 })
    await vi.advanceTimersByTimeAsync(300)
    await flushPromises()

    await findButtonByText(wrapper, '清空队列')!.trigger('click')
    await flushPromises()
    expect(wrapper.text()).not.toContain('发票A.pdf')
    expect(uploadMock).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('Carbon #207：处理模拟期间组件卸载后立即清理定时器并中断后续核验调用', async () => {
    const wrapper = trackMount(InvoiceVerificationView, mountOptions())
    await vi.advanceTimersByTimeAsync(0)
    await enqueueFile(wrapper)
    await findButtonByText(wrapper, '开始处理')!.trigger('click')

    // 推进到上传模拟阶段中途后卸载组件
    await vi.advanceTimersByTimeAsync(150)
    wrapper.unmount()

    // 推进足够长的时间，确认残留定时器已清空且不再触发 validateInvoiceApi
    await vi.advanceTimersByTimeAsync(5000)
    await flushPromises()
    expect(vi.getTimerCount()).toBe(0)
    expect(validateMock).not.toHaveBeenCalled()
  })
})

/* ------------------------------------------------------------------ */
/* 二、公司税号管理                                                     */
/* ------------------------------------------------------------------ */

describe('T-0024 视图单测：公司税号管理（EnterpriseTaxNumberView，LI-092 页码重置）', () => {
  const rows = [
    { identificationId: 11, companyName: '甲公司', taxNumber: '123456789012345' },
    { identificationId: 12, companyName: '乙公司', taxNumber: '123456789012346' }
  ]

  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(financialApi, 'pageTaxpayerApi').mockResolvedValue(page(rows))
    vi.spyOn(financialApi, 'addTaxpayerApi').mockResolvedValue({})
    vi.spyOn(financialApi, 'updateTaxpayerApi').mockResolvedValue({})
    vi.spyOn(financialApi, 'deleteTaxpayerApi').mockResolvedValue({})
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
  })

  afterEach(() => {
    teardownActiveWrapper()
  })

  it('初始加载按旧契约传参（pageNo=1, pageSize=8, query=""）', async () => {
    const wrapper = trackMount(EnterpriseTaxNumberView, mountOptions())
    await flushPromises()
    expect(financialApi.pageTaxpayerApi).toHaveBeenCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 8, query: '' })
    )
    expect(wrapper.text()).toContain('甲公司')
    wrapper.unmount()
  })

  it('LI-092：翻页后点击查询 pageNo 重置为 1', async () => {
    const wrapper = trackMount(EnterpriseTaxNumberView, mountOptions())
    await flushPromises()

    wrapper
      .findComponent({ name: 'OaTable' })
      .vm.$emit('pagination-change', { pageNo: 3, pageSize: 8 })
    await flushPromises()
    expect(financialApi.pageTaxpayerApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 3 })
    )

    await wrapper.find('input[placeholder="输入公司名称/税号搜索"]').setValue('甲公司')
    await clickSearch(wrapper)
    expect(financialApi.pageTaxpayerApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 1, query: '甲公司' })
    )
    wrapper.unmount()
  })

  it('新增：校验通过后按旧请求体提交 { identificationId: null, companyName, taxNumber }', async () => {
    const wrapper = trackMount(EnterpriseTaxNumberView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '新增')!.trigger('click')
    await flushPromises()
    expect(document.body.textContent).toContain('新增企业税号信息')

    await setDialogInput(wrapper, '请输入公司名称', '丙公司')
    await setDialogInput(wrapper, '请输入纳税人识别号', '123456789012345')
    await clickDialogButton(wrapper, '确定')

    expect(financialApi.addTaxpayerApi).toHaveBeenCalledWith({
      identificationId: null,
      companyName: '丙公司',
      taxNumber: '123456789012345'
    })
    expect(ElMessage.success).toHaveBeenCalledWith('新增成功')
    wrapper.unmount()
  })

  it('新增：税号格式不合法被纯函数校验拦截，不提交', async () => {
    const wrapper = trackMount(EnterpriseTaxNumberView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '新增')!.trigger('click')
    await flushPromises()
    await setDialogInput(wrapper, '请输入公司名称', '丙公司')
    await setDialogInput(wrapper, '请输入纳税人识别号', '123')
    await clickDialogButton(wrapper, '确定')

    expect(financialApi.addTaxpayerApi).not.toHaveBeenCalled()
    expect(ElMessage.warning).toHaveBeenCalledWith('纳税人识别号格式不正确')
    wrapper.unmount()
  })

  it('新增：公司名称为空被拦截', async () => {
    const wrapper = trackMount(EnterpriseTaxNumberView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '新增')!.trigger('click')
    await flushPromises()
    await setDialogInput(wrapper, '请输入纳税人识别号', '123456789012345')
    await clickDialogButton(wrapper, '确定')

    expect(financialApi.addTaxpayerApi).not.toHaveBeenCalled()
    expect(ElMessage.warning).toHaveBeenCalledWith('公司名称不能为空')
    wrapper.unmount()
  })

  it('编辑：凭 identificationId 走 update 并回填表单', async () => {
    const wrapper = trackMount(EnterpriseTaxNumberView, mountOptions())
    await flushPromises()

    const editBtn = wrapper.findAll('.row-actions button').find((item) => item.text() === '编辑')!
    await editBtn.trigger('click')
    await flushPromises()
    expect(document.body.textContent).toContain('编辑企业税号信息')

    await setDialogInput(wrapper, '请输入公司名称', '甲公司改名')
    await clickDialogButton(wrapper, '确定')

    expect(financialApi.updateTaxpayerApi).toHaveBeenCalledWith({
      identificationId: 11,
      companyName: '甲公司改名',
      taxNumber: '123456789012345'
    })
    expect(ElMessage.success).toHaveBeenCalledWith('修改成功')
    wrapper.unmount()
  })

  it('删除：确认后传整行对象', async () => {
    const wrapper = trackMount(EnterpriseTaxNumberView, mountOptions())
    await flushPromises()

    const deleteBtn = wrapper.findAll('.row-actions button').find((item) => item.text() === '删除')!
    await deleteBtn.trigger('click')
    await flushPromises()

    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '确定要删除该公司信息吗？',
      '提示',
      expect.anything()
    )
    expect(financialApi.deleteTaxpayerApi).toHaveBeenCalledWith(rows[0])
    expect(ElMessage.success).toHaveBeenCalledWith('删除成功')
    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ */
/* 三、费用类别管理（LI-092 编辑态判定）                                */
/* ------------------------------------------------------------------ */

describe('T-0024 视图单测：费用类别管理（ExpenseCategoriesView，LI-092）', () => {
  const flatList = [
    { id: 1, code: '6602', parentCode: '', name: '办公费', childrenSize: 1 },
    { id: 2, code: '6602.01', parentCode: '6602', name: '办公费-甲' },
    { id: 3, code: '6603', parentCode: '', name: '差旅费' }
  ]

  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(financialApi, 'fetchAllExpenseCategoriesApi').mockResolvedValue(flatList)
    vi.spyOn(financialApi, 'addExpenseCategoryApi').mockResolvedValue({})
    vi.spyOn(financialApi, 'updateExpenseCategoryApi').mockResolvedValue({})
    vi.spyOn(financialApi, 'deleteExpenseCategoryApi').mockResolvedValue({})
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
  })

  afterEach(() => {
    teardownActiveWrapper()
  })

  it('平铺数据按点分编码组装为树形表格', async () => {
    const wrapper = trackMount(ExpenseCategoriesView, mountOptions())
    await flushPromises()
    expect(wrapper.text()).toContain('6602')
    expect(wrapper.text()).toContain('6602.01')
    expect(wrapper.text()).toContain('办公费-甲')
    wrapper.unmount()
  })

  it('LI-092：新增子级标题为“新增科目”且占位提示为 `例如：6602.01`', async () => {
    const wrapper = trackMount(ExpenseCategoriesView, mountOptions())
    await flushPromises()

    const addChildBtn = wrapper.findAll('button').find((item) => item.text() === '新增子级')!
    await addChildBtn.trigger('click')
    await flushPromises()

    expect(document.body.textContent).toContain('新增科目')
    const codeInput = queryBody<HTMLInputElement>('.el-dialog input[placeholder="例如：6602.01"]')
    expect(codeInput).not.toBeNull()
    // 预设 code = parentCode + '.'（编辑态仍凭 id 判断，不误判为编辑）
    expect(codeInput!.value).toBe('6602.')
    wrapper.unmount()
  })

  it('LI-092：新增子级重码被唯一性校验拦截（旧代码跳过该校验）', async () => {
    const wrapper = trackMount(ExpenseCategoriesView, mountOptions())
    await flushPromises()

    await wrapper
      .findAll('button')
      .find((item) => item.text() === '新增子级')!
      .trigger('click')
    await flushPromises()
    await setDialogInput(wrapper, '例如：6602.01', '6602.01')
    await setDialogInput(wrapper, '请输入科目名称', '重码科目')
    await clickDialogButton(wrapper, '确定')

    expect(financialApi.addExpenseCategoryApi).not.toHaveBeenCalled()
    expect(ElMessage.warning).toHaveBeenCalledWith('编码已存在')
    wrapper.unmount()
  })

  it('新增子级：合法编码按 { code, name, parentCode } 提交且不带 id', async () => {
    const wrapper = trackMount(ExpenseCategoriesView, mountOptions())
    await flushPromises()

    await wrapper
      .findAll('button')
      .find((item) => item.text() === '新增子级')!
      .trigger('click')
    await flushPromises()
    await setDialogInput(wrapper, '例如：6602.01', '6602.99')
    await setDialogInput(wrapper, '请输入科目名称', '办公费-新')
    await clickDialogButton(wrapper, '确定')

    expect(financialApi.addExpenseCategoryApi).toHaveBeenCalledWith({
      code: '6602.99',
      name: '办公费-新',
      parentCode: '6602'
    })
    expect(ElMessage.success).toHaveBeenCalledWith('新增成功')
    wrapper.unmount()
  })

  it('新增根科目：提交不带 parentCode', async () => {
    const wrapper = trackMount(ExpenseCategoriesView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '新增根科目')!.trigger('click')
    await flushPromises()
    await setDialogInput(wrapper, '请输入4位数字编码，如：6602', '6699')
    await setDialogInput(wrapper, '请输入科目名称', '新根科目')
    await clickDialogButton(wrapper, '确定')

    expect(financialApi.addExpenseCategoryApi).toHaveBeenCalledWith({
      code: '6699',
      name: '新根科目',
      parentCode: undefined
    })
    wrapper.unmount()
  })

  it('新增：编码格式不合法被拦截', async () => {
    const wrapper = trackMount(ExpenseCategoriesView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '新增根科目')!.trigger('click')
    await flushPromises()
    await setDialogInput(wrapper, '请输入4位数字编码，如：6602', '66')
    await setDialogInput(wrapper, '请输入科目名称', '坏编码')
    await clickDialogButton(wrapper, '确定')

    expect(financialApi.addExpenseCategoryApi).not.toHaveBeenCalled()
    expect(ElMessage.warning).toHaveBeenCalledWith('编码格式不正确。4位/以及每层两位数字，用点分隔')
    wrapper.unmount()
  })

  it('编辑：凭 id 走 update，请求体 { id, code, name, parentCode }', async () => {
    const wrapper = trackMount(ExpenseCategoriesView, mountOptions())
    await flushPromises()

    // 树表第二行为子科目 6602.01（第一行为根科目 6602）
    const editBtn = wrapper
      .findAll('tbody tr')[1]
      .findAll('button')
      .find((item) => item.text() === '编辑')!
    await editBtn.trigger('click')
    await flushPromises()
    expect(document.body.textContent).toContain('编辑科目')

    await setDialogInput(wrapper, '请输入科目名称', '办公费-改名')
    await clickDialogButton(wrapper, '确定')

    expect(financialApi.updateExpenseCategoryApi).toHaveBeenCalledWith({
      id: 2,
      code: '6602.01',
      name: '办公费-改名',
      parentCode: '6602'
    })
    expect(ElMessage.success).toHaveBeenCalledWith('修改成功')
    wrapper.unmount()
  })

  it('删除：含子科目与叶子科目分别使用不同确认文案，请求体仅三项', async () => {
    const wrapper = trackMount(ExpenseCategoriesView, mountOptions())
    await flushPromises()

    // 父科目（6602 含子科目）
    const deleteBtns = wrapper
      .findAll('.row-actions button')
      .filter((item) => item.text() === '删除')
    await deleteBtns[0].trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenLastCalledWith(
      '含有子科目，确定要删除当前科目及其子科目？',
      '提示',
      expect.anything()
    )
    expect(financialApi.deleteExpenseCategoryApi).toHaveBeenCalledWith({
      id: 1,
      code: '6602',
      parentCode: ''
    })

    // 叶子科目（6603）
    await deleteBtns[2].trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenLastCalledWith(
      '确定要删除当前科目？',
      '提示',
      expect.anything()
    )
    expect(financialApi.deleteExpenseCategoryApi).toHaveBeenLastCalledWith({
      id: 3,
      code: '6603',
      parentCode: ''
    })
    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ */
/* 四、报销费用付款（LI-092 全选过滤 / submitTime 排序）                */
/* ------------------------------------------------------------------ */

describe('T-0024 视图单测：报销费用付款（ReimbursementPaymentView，LI-092）', () => {
  const payableRow = {
    wfInstId: 100,
    procInstId: 900,
    tacheCode: 'T01',
    wfTitle: '报销流程-张三',
    applyManName: '张三',
    applyTime: '2026-01-01 09:00:00',
    submitTime: '2026-01-02 10:00:00',
    finishTime: '',
    totalAmount: 230,
    accountOwner: '张三',
    accountNumber: '4111111111111111',
    depositBank: '某银行',
    taskId: 'T100',
    finishState: 0,
    invalid: 0,
    cashier: 42,
    accountId: 7
  }
  const paidRow = {
    ...payableRow,
    wfInstId: 101,
    taskId: 'T101',
    wfTitle: '报销流程-李四',
    applyManName: '李四',
    submitTime: '2026-01-01 09:00:00',
    finishState: 1,
    cashier: 42
  }
  const otherCashierRow = {
    ...payableRow,
    wfInstId: 102,
    taskId: 'T102',
    wfTitle: '报销流程-王五',
    applyManName: '王五',
    cashier: 43
  }
  const invalidRow = {
    ...payableRow,
    wfInstId: 103,
    taskId: 'T103',
    wfTitle: '报销流程-赵六',
    applyManName: '赵六',
    invalid: 1
  }

  const routerPushMock = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    const authStore = useAuthStore()
    authStore.userInfo = { userId: 42, userName: '出纳', loginCode: 'cashier' } as never
    vi.spyOn(financialApi, 'getReimbursementPaymentApi').mockResolvedValue(
      page([payableRow, paidRow, otherCashierRow, invalidRow])
    )
    vi.spyOn(financialApi, 'finishPaymentTaskApi').mockResolvedValue({})
    vi.spyOn(financialApi, 'finishPaymentTaskBatchApi').mockResolvedValue({})
    vi.spyOn(financialApi, 'setBankAccountInvalidApi').mockResolvedValue({})
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
  })

  afterEach(() => {
    teardownActiveWrapper()
  })

  /** 挂载（注入真实 router 以便断言 push） */
  function mountView() {
    const router = createRouter({
      history: createWebHashHistory(),
      routes: [{ path: '/', name: 'Root', component: { template: '<div />' } }]
    })
    routerPushMock.mockClear()
    vi.spyOn(router, 'push').mockImplementation((target) => {
      routerPushMock(target as never)
      return Promise.resolve() as never
    })
    const wrapper = trackMount(ReimbursementPaymentView, {
      global: { plugins: [ElementPlus, router] }
    })
    return { wrapper, router }
  }

  it('初始加载按旧契约传参（pageNo=1, pageSize=10, query="", finishState=""）', async () => {
    const { wrapper } = mountView()
    await flushPromises()
    expect(financialApi.getReimbursementPaymentApi).toHaveBeenCalledWith(
      expect.objectContaining({ pageNo: 1, pageSize: 10, query: '', finishState: '' })
    )
    expect(wrapper.text()).toContain('待付款')
    expect(wrapper.text()).toContain('已付款')
    wrapper.unmount()
  })

  it('LI-092：表头全选仅可付款行进入批量载荷（过滤已付款/非出纳/收款信息有误并去重）', async () => {
    const { wrapper } = mountView()
    await flushPromises()

    // 模拟表头全选：el-table 将整页 4 行（含重复行）抛给 selection-change
    wrapper
      .findComponent({ name: 'ElTable' })
      .vm.$emit('selection-change', [payableRow, paidRow, otherCashierRow, invalidRow, payableRow])
    await flushPromises()

    const batchBtn = findButtonByText(wrapper, '批量付款')!
    expect(batchBtn.attributes('disabled')).toBeUndefined()
    await batchBtn.trigger('click')
    await flushPromises()

    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '确认已批量完成付款吗？（确认后流程会同步完结）',
      '提示',
      expect.anything()
    )
    expect(financialApi.finishPaymentTaskBatchApi).toHaveBeenCalledWith([
      { note: '已完成付款', taskId: 'T100', wfInstId: 100 }
    ])
    expect(ElMessage.success).toHaveBeenCalledWith('批量付款成功')
    wrapper.unmount()
  })

  it('LI-092：选中行全部不可付款时批量付款按钮禁用', async () => {
    const { wrapper } = mountView()
    await flushPromises()

    wrapper
      .findComponent({ name: 'ElTable' })
      .vm.$emit('selection-change', [paidRow, otherCashierRow, invalidRow])
    await flushPromises()

    expect(findButtonByText(wrapper, '批量付款')!.attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('LI-092：翻页清空选中行', async () => {
    const { wrapper } = mountView()
    await flushPromises()

    wrapper.findComponent({ name: 'ElTable' }).vm.$emit('selection-change', [payableRow])
    await flushPromises()
    expect(findButtonByText(wrapper, '批量付款')!.attributes('disabled')).toBeUndefined()

    wrapper.findComponent({ name: 'ElPagination' }).vm.$emit('current-change', 2)
    await flushPromises()
    expect(financialApi.getReimbursementPaymentApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 2 })
    )
    expect(findButtonByText(wrapper, '批量付款')!.attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('单笔付款：确认后按旧请求体提交 finishTask', async () => {
    const { wrapper } = mountView()
    await flushPromises()

    const payBtn = wrapper.findAll('button').find((item) => item.text() === '付款')!
    await payBtn.trigger('click')
    await flushPromises()
    // 打开待付款信息弹窗
    expect(document.body.textContent).toContain('待付款信息')
    expect(document.body.textContent).toContain('某银行')

    await clickDialogButton(wrapper, '已完成付款')
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '确认已完成付款吗？（确认后流程会同步完结）',
      '提示',
      expect.anything()
    )
    expect(financialApi.finishPaymentTaskApi).toHaveBeenCalledWith({
      note: '已完成付款',
      taskId: 'T100',
      wfInstId: 100
    })
    expect(ElMessage.success).toHaveBeenCalledWith('付款成功')
    wrapper.unmount()
  })

  it('标记收款信息有误：确认后调 setInvalid 并提示发起人', async () => {
    const { wrapper } = mountView()
    await flushPromises()

    await wrapper
      .findAll('button')
      .find((item) => item.text() === '付款')!
      .trigger('click')
    await flushPromises()
    await clickDialogButton(wrapper, '收款信息有误')

    expect(financialApi.setBankAccountInvalidApi).toHaveBeenCalledWith(7)
    expect(ElMessage.success).toHaveBeenCalledWith(
      '已标记该账号信息有误，请通知流程发起人:(张三)及时更正'
    )
    wrapper.unmount()
  })

  it('确认框取消时不产生调用（旧版无 catch 产生 unhandled rejection）', async () => {
    vi.spyOn(ElMessageBox, 'confirm').mockRejectedValueOnce('cancel' as never)
    const { wrapper } = mountView()
    await flushPromises()

    await wrapper
      .findAll('button')
      .find((item) => item.text() === '付款')!
      .trigger('click')
    await flushPromises()
    await clickDialogButton(wrapper, '已完成付款')

    expect(financialApi.finishPaymentTaskApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('LI-092：submitTime 排序生效（旧代码漏该分支）', async () => {
    const { wrapper } = mountView()
    await flushPromises()

    wrapper.findComponent({ name: 'ElTable' }).vm.$emit('sort-change', {
      prop: 'submitTime',
      order: 'ascending'
    })
    await flushPromises()

    const firstRowText = wrapper.findAll('tbody tr')[0].text()
    // 李四 submitTime 2026-01-01 早于张三 2026-01-02，升序后李四在前
    expect(firstRowText).toContain('李四')
    wrapper.unmount()
  })

  it('点击流程标题按旧 URL 拼接跳转报销流程', async () => {
    const { wrapper } = mountView()
    await flushPromises()

    await wrapper.find('.flow-link').trigger('click')
    await flushPromises()
    expect(routerPushMock).toHaveBeenCalledWith(
      '/flow/ReimburseApply?wfInstId=100&procInstId=900&tacheCode=T01&isH=1'
    )
    wrapper.unmount()
  })
})

/* ------------------------------------------------------------------ */
/* 五、银行账户信息管理（LI-092 关窗时序/选人保留/对公对私校验）         */
/* ------------------------------------------------------------------ */

describe('T-0024 视图单测：银行账户信息管理（BankAccountsView，LI-092）', () => {
  const manualRow = {
    accountId: 21,
    isCorporateAccount: 0,
    accountByUserId: 7,
    accountOwner: '张三',
    accountNumber: '4111111111111111',
    depositBank: '某银行',
    isRecordManually: 1,
    valid: 0,
    invalid: 0
  }
  const autoRow = { ...manualRow, accountId: 22, accountOwner: '李四', isRecordManually: 0 }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(financialApi, 'pageBankAccountsApi').mockResolvedValue(page([manualRow, autoRow]))
    vi.spyOn(financialApi, 'saveBankAccountApi').mockResolvedValue({})
    vi.spyOn(financialApi, 'updateBankAccountApi').mockResolvedValue({})
    vi.spyOn(financialApi, 'deleteBankAccountApi').mockResolvedValue({})
    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue(page([]))
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
  })

  afterEach(() => {
    teardownActiveWrapper()
  })

  it('初始加载同时携带 pageNo 与 pageNum（任务卡 §4.1.5）', async () => {
    const wrapper = trackMount(BankAccountsView, mountOptions())
    await flushPromises()
    expect(financialApi.pageBankAccountsApi).toHaveBeenCalledWith(
      expect.objectContaining({ pageNo: 1, pageNum: 1, pageSize: 8, isCorporateAccount: null })
    )
    expect(wrapper.text()).toContain('张三')
    wrapper.unmount()
  })

  it('LI-092：翻页后点击查询 pageNo 重置为 1', async () => {
    const wrapper = trackMount(BankAccountsView, mountOptions())
    await flushPromises()

    wrapper
      .findComponent({ name: 'OaTable' })
      .vm.$emit('pagination-change', { pageNo: 2, pageSize: 8 })
    await flushPromises()
    await clickSearch(wrapper)
    expect(financialApi.pageBankAccountsApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNo: 1, pageNum: 1 })
    )
    wrapper.unmount()
  })

  it('筛选“是否对公账户”映射为 0/1 参与查询', async () => {
    const wrapper = trackMount(BankAccountsView, mountOptions())
    await flushPromises()

    const select = wrapper
      .findAllComponents({ name: 'ElSelect' })
      .find((item) => item.props('placeholder') === '请选择')!
    ;(select.vm as unknown as { $emit: (e: string, ...args: unknown[]) => void }).$emit(
      'update:modelValue',
      true
    )
    await flushPromises()
    await clickSearch(wrapper)
    expect(financialApi.pageBankAccountsApi).toHaveBeenLastCalledWith(
      expect.objectContaining({ isCorporateAccount: '1' })
    )
    wrapper.unmount()
  })

  it('新增对私账户：Luhn 校验失败时不关窗且不提交（LI-092）', async () => {
    const wrapper = trackMount(BankAccountsView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '新增')!.trigger('click')
    await flushPromises()
    const dialog = wrapper.findComponent({ name: 'BankAccountDialog' })
    expect(dialog.props('modelValue')).toBe(true)

    // 对私：经选人回填持有人，输入 16 位但 Luhn 不通过的账号
    const picker = wrapper.findComponent({ name: 'OaStaffPickerDialog' })
    ;(picker.vm as unknown as { $emit: (e: string, ...args: unknown[]) => void }).$emit('confirm', {
      staffName: '张三',
      userId: 7
    })
    await flushPromises()

    await setDialogInput(wrapper, '请输入银行账号', '4111111111111112')
    await setDialogInput(wrapper, '请输入开户行', '某银行')
    await clickDialogButton(wrapper, '确定')

    expect(financialApi.saveBankAccountApi).not.toHaveBeenCalled()
    expect(ElMessage.warning).toHaveBeenCalledWith('银行账号格式不正确')
    // 弹窗保持打开（旧代码在校验前即关窗）
    expect(dialog.props('modelValue')).toBe(true)
    wrapper.unmount()
  })

  it('新增对私账户：Luhn 通过后保存成功才关窗（LI-092）', async () => {
    const wrapper = trackMount(BankAccountsView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '新增')!.trigger('click')
    await flushPromises()
    const dialog = wrapper.findComponent({ name: 'BankAccountDialog' })
    const picker = wrapper.findComponent({ name: 'OaStaffPickerDialog' })
    ;(picker.vm as unknown as { $emit: (e: string, ...args: unknown[]) => void }).$emit('confirm', {
      staffName: '张三',
      userId: 7
    })
    await flushPromises()
    await setDialogInput(wrapper, '请输入银行账号', '4111111111111111')
    await setDialogInput(wrapper, '请输入开户行', '某银行')
    await clickDialogButton(wrapper, '确定')

    expect(financialApi.saveBankAccountApi).toHaveBeenCalledWith({
      accountId: null,
      isCorporateAccount: 0,
      accountByUserId: 7,
      accountOwner: '张三',
      accountNumber: '4111111111111111',
      depositBank: '某银行'
    })
    expect(ElMessage.success).toHaveBeenCalledWith('新增成功')
    expect(dialog.props('modelValue')).toBe(false)
    wrapper.unmount()
  })

  it('新增对公账户：8 位数字放行（旧代码对公强制 Luhn 导致无法保存）', async () => {
    const wrapper = trackMount(BankAccountsView, mountOptions())
    await flushPromises()

    await findButtonByText(wrapper, '新增')!.trigger('click')
    await flushPromises()
    // 切换为对公账户（el-switch 触发 change；弹窗 teleport 至 body，经组件实例触发更稳）
    const switchComp = wrapper
      .findComponent({ name: 'BankAccountDialog' })
      .findComponent({ name: 'ElSwitch' })
    switchComp.vm.$emit('change', true)
    await flushPromises()

    await setDialogInput(wrapper, '请输入公司名称', '甲公司')
    await setDialogInput(wrapper, '请输入银行账号', '12345678')
    await setDialogInput(wrapper, '请输入开户行', '某银行')
    await clickDialogButton(wrapper, '确定')

    expect(financialApi.saveBankAccountApi).toHaveBeenCalledWith(
      expect.objectContaining({
        isCorporateAccount: 1,
        accountOwner: '甲公司',
        accountNumber: '12345678'
      })
    )
    wrapper.unmount()
  })

  it('LI-092：选人弹窗取消时保留原 accountOwner/accountByUserId', async () => {
    const wrapper = trackMount(BankAccountsView, mountOptions())
    await flushPromises()

    // 编辑已有账户（持有人张三）
    const editBtn = wrapper.findAll('.row-actions button').find((item) => item.text() === '编辑')!
    await editBtn.trigger('click')
    await flushPromises()
    const ownerInput = queryBody<HTMLInputElement>(
      '.el-dialog input[placeholder="请选择账号持有人"]'
    )
    expect(ownerInput).not.toBeNull()
    expect(ownerInput!.value).toBe('张三')

    // 打开选人弹窗后取消（按钮在 teleport 至 body 的弹窗内）
    const pickerBtn = Array.from(document.body.querySelectorAll('.el-dialog button')).find(
      (item) => item.textContent?.trim() === '选择员工'
    ) as HTMLButtonElement | undefined
    expect(pickerBtn).toBeDefined()
    pickerBtn!.click()
    await flushPromises()
    const picker = wrapper.findComponent({ name: 'OaStaffPickerDialog' })
    expect(picker.props('modelValue')).toBe(true)
    ;(picker.vm as unknown as { $emit: (e: string, ...args: unknown[]) => void }).$emit('cancel')
    await flushPromises()

    // 原值保留（旧代码取消置 null）
    const ownerInputAfter = queryBody<HTMLInputElement>(
      '.el-dialog input[placeholder="请选择账号持有人"]'
    )
    expect(ownerInputAfter).not.toBeNull()
    expect(ownerInputAfter!.value).toBe('张三')
    wrapper.unmount()
  })

  it('编辑：凭 accountId 走 update 请求体', async () => {
    const wrapper = trackMount(BankAccountsView, mountOptions())
    await flushPromises()

    await wrapper
      .findAll('.row-actions button')
      .find((item) => item.text() === '编辑')!
      .trigger('click')
    await flushPromises()
    await setDialogInput(wrapper, '请输入银行账号', '4111111111111111')
    await setDialogInput(wrapper, '请输入开户行', '某银行')
    await clickDialogButton(wrapper, '确定')

    expect(financialApi.updateBankAccountApi).toHaveBeenCalledWith(
      expect.objectContaining({
        accountId: 21,
        accountOwner: '张三',
        accountNumber: '4111111111111111'
      })
    )
    expect(ElMessage.success).toHaveBeenCalledWith('修改成功')
    wrapper.unmount()
  })

  it('删除：确认后传整行对象；自动记录行禁用编辑/删除', async () => {
    const wrapper = trackMount(BankAccountsView, mountOptions())
    await flushPromises()

    const deleteBtn = wrapper.findAll('.row-actions button').find((item) => item.text() === '删除')!
    await deleteBtn.trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '确定要删除该银行账户吗？',
      '提示',
      expect.anything()
    )
    expect(financialApi.deleteBankAccountApi).toHaveBeenCalledWith(manualRow)

    // 第二行 isRecordManually=0：编辑/删除禁用
    const secondRowButtons = wrapper.findAll('tbody tr')[1].findAll('.row-actions button')
    expect(secondRowButtons[0].attributes('disabled')).toBeDefined()
    expect(secondRowButtons[1].attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })
})
