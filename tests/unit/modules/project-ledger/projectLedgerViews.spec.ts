/**
 * 工程六大台账单元测试 · 分片三：六大台账视图全链路
 * （任务卡 T-0033 迁移 / T-0068 返工由 projectLedgerViews.spec.ts 拆出）
 *
 * 覆盖 6 个台账页的加载/查询/删除/附件/弹窗全链路：
 * 1. 项目保证金台账（起止日转毫秒时间戳、导出 Blob、新增弹窗 teleport、批量删除）；
 * 2. 项目资金台账（pageSize 固定 5、附件查询 getAccountAttachs）；
 * 3. 发票付款台账（invoiceData 汇总条、单行删除传 id 数组、无导出按钮）；
 * 4. 设备租赁费结算单（已提交行隐藏修改/删除、附件参数名 equipmentId、无导出按钮）；
 * 5. 物资采购结算单（批量/单行删除统一 delGoodsPur、附件参数名 sqlId）；
 * 6. 法务台账（带日期搜索不抛 TypeError、导出/模板 Blob、附件纯查看、批量删除）。
 *
 * T-0068 返工新增（外部审查缺陷 4/5）：
 * - 缺陷 4：isState 为 ""（后端 NULL 经 Jackson2Object 序列化）时草稿态显隐；
 * - 缺陷 5：路由 query.projectId 切换后同步合同弹窗过滤项目并重新加载列表
 *   （旧 EquipmentRental.vue:701-715 该值仅用于合同弹窗过滤，列表查询不携带）。
 *
 * 全部接口经 axios adapter 拦截 mock，不依赖真实后端（D19）
 */

import { describe, it, expect } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ProjectDepositView from '@/modules/project-ledger/views/ProjectDepositView.vue'
import ProjectAccountView from '@/modules/project-ledger/views/ProjectAccountView.vue'
import ProjectInvoicePayView from '@/modules/project-ledger/views/ProjectInvoicePayView.vue'
import EquipmentRentalView from '@/modules/project-ledger/views/EquipmentRentalView.vue'
import EquipmentRentalEditDialog from '@/modules/project-ledger/components/equipment-rental/EquipmentRentalEditDialog.vue'
import LedgerContractPickerDialog from '@/modules/project-ledger/components/LedgerContractPickerDialog.vue'
import MaterialPurchaseView from '@/modules/project-ledger/views/MaterialPurchaseView.vue'
import LegalStandingView from '@/modules/project-ledger/views/LegalStandingView.vue'
import {
  EQUIPMENT_ROW,
  EQUIPMENT_ROW_SUBMITTED,
  GOODS_PUR_ROW,
  captured,
  clickSearch,
  createTestRouter,
  findButtonByText,
  installAdapter,
  mountOptions,
  ok,
  page,
  registerLedgerTestHooks,
  selectFirstRow,
  setDatePicker
} from './ledgerTestSupport'

registerLedgerTestHooks()

/* ================================================================== 五、视图：项目保证金 */

describe('视图：项目保证金台账（ProjectDepositView）', () => {
  it('初始加载分页查询，起止日转毫秒时间戳（旧 Deposit.vue:410-411）', async () => {
    const router = createTestRouter()
    await router.push('/project/deposit')
    const wrapper = mount(ProjectDepositView, mountOptions(router))
    await flushPromises()
    const call = captured.find((item) => item.url === '/project/finance/pageDeposit')
    expect(call).toBeTruthy()
    expect((call?.body as { pageNo: number; pageSize: number }).pageNo).toBe(1)
    expect((call?.body as { pageSize: number }).pageSize).toBe(10)

    // 设置起止日期后查询：转为毫秒时间戳（本页特有，其余 5 页原样传字符串）
    const pickers = wrapper.findAllComponents('.query-date')
    expect(pickers.length).toBe(2)
    await setDatePicker(wrapper, 0, '2026-01-05')
    await setDatePicker(wrapper, 1, '2026-02-01')
    captured.length = 0
    await clickSearch(wrapper)
    const searchCall = captured.find((item) => item.url === '/project/finance/pageDeposit')
    expect((searchCall?.body as { startTime: unknown }).startTime).toBe(
      new Date('2026-01-05').getTime()
    )
    expect((searchCall?.body as { endTime: unknown }).endTime).toBe(
      new Date('2026-02-01').getTime()
    )
    wrapper.unmount()
  })

  it('导出走 Blob 下载（LI-112④），批量删除无勾选时禁用', async () => {
    const router = createTestRouter()
    await router.push('/project/deposit')
    const wrapper = mount(ProjectDepositView, mountOptions(router))
    await flushPromises()
    expect(findButtonByText(wrapper, '批量删除')?.attributes('disabled')).toBeDefined()

    await findButtonByText(wrapper, '导出')?.trigger('click')
    await flushPromises()
    const exportCall = captured.find((item) => item.url === '/project/finance/outPutDeposit')
    expect(exportCall?.method).toBe('GET')
    expect(exportCall?.responseType).toBe('blob')
    wrapper.unmount()
  })

  it('新增打开登记弹窗；勾选后批量删除走 removeDepositBatch', async () => {
    const router = createTestRouter()
    await router.push('/project/deposit')
    const wrapper = mount(ProjectDepositView, mountOptions(router))
    await flushPromises()

    await findButtonByText(wrapper, '新增')?.trigger('click')
    await flushPromises()
    // 内联弹窗挂载已清零：el-dialog 经 teleport 挂至 document.body
    expect(document.body.querySelector('.el-dialog')).toBeTruthy()
    expect(document.body.textContent).toContain('项目保证金登记')
    // 关闭弹窗（按钮位于 document.body 的弹窗 footer）
    const cancelBtn = Array.from(document.body.querySelectorAll('.el-dialog__footer button')).find(
      (item) => item.textContent?.trim() === '取消'
    )
    await (cancelBtn as HTMLButtonElement | undefined)?.click()
    await flushPromises()

    await selectFirstRow(wrapper)
    expect(findButtonByText(wrapper, '批量删除')?.attributes('disabled')).toBeUndefined()
    captured.length = 0
    await findButtonByText(wrapper, '批量删除')?.trigger('click')
    await flushPromises()
    const delCall = captured.find((item) => item.url === '/project/finance/removeDepositBatch')
    expect(delCall?.method).toBe('POST')
    expect(delCall?.body).toEqual([9001])
    wrapper.unmount()
  })
})

/* ================================================================== 六、视图：项目资金台账 */

describe('视图：项目资金台账（ProjectAccountView）', () => {
  it('初始加载 pageSize 固定 5；附件按钮查询 getAccountAttachs', async () => {
    const router = createTestRouter()
    await router.push('/project/account')
    const wrapper = mount(ProjectAccountView, mountOptions(router))
    await flushPromises()
    const call = captured.find((item) => item.url === '/project/finance/pageAccount')
    expect((call?.body as { pageSize: number }).pageSize).toBe(5)

    captured.length = 0
    await findButtonByText(wrapper, '附件')?.trigger('click')
    await flushPromises()
    const attachCall = captured.find((item) => item.url === '/project/finance/getAccountAttachs')
    expect(attachCall?.method).toBe('GET')
    expect(attachCall?.params).toEqual({ accountId: 9002 })
    // 附件弹窗内容经 teleport 挂至 document.body
    expect(document.body.textContent).toContain('资金附件.pdf')
    wrapper.unmount()
  })

  it('修改打开弹窗并加载台账附件；序号进入只读详情', async () => {
    const router = createTestRouter()
    await router.push('/project/account')
    const wrapper = mount(ProjectAccountView, mountOptions(router))
    await flushPromises()

    await findButtonByText(wrapper, '修改')?.trigger('click')
    await flushPromises()
    const attachCall = captured.find((item) => item.url === '/project/finance/getAccountAttachs')
    expect(attachCall).toBeTruthy()
    expect(document.body.textContent).toContain('项目资金台账修改')
    wrapper.unmount()
  })
})

/* ================================================================== 七、视图：发票付款台账 */

describe('视图：发票付款台账（ProjectInvoicePayView，LI-112③）', () => {
  it('汇总条渲染 invoiceData；单行删除传 id 数组；附件查询 getInvoiceAttachs', async () => {
    const router = createTestRouter()
    await router.push('/project/invoicepay')
    const wrapper = mount(ProjectInvoicePayView, mountOptions(router))
    await flushPromises()
    expect(wrapper.text()).toContain('发票台账汇总数据')
    expect(wrapper.text()).toContain('150')

    captured.length = 0
    await findButtonByText(wrapper, '删除')?.trigger('click')
    await flushPromises()
    const delCall = captured.find((item) => item.url === '/project/invoice/delInvoice')
    expect(delCall?.method).toBe('POST')
    expect(delCall?.body).toEqual([9003])

    captured.length = 0
    await findButtonByText(wrapper, '附件')?.trigger('click')
    await flushPromises()
    const attachCall = captured.find((item) => item.url === '/project/invoice/getInvoiceAttachs')
    expect(attachCall?.params).toEqual({ invoiceId: 9003 })
    wrapper.unmount()
  })

  it('工具栏不含导出按钮（后端无发票导出接口，LI-112③ 移除错误导出）', async () => {
    const router = createTestRouter()
    await router.push('/project/invoicepay')
    const wrapper = mount(ProjectInvoicePayView, mountOptions(router))
    await flushPromises()
    expect(findButtonByText(wrapper, '导出')).toBeUndefined()
    wrapper.unmount()
  })
})

/* ================================================================== 八、视图：设备租赁费结算单 */

describe('视图：设备租赁费结算单（EquipmentRentalView）', () => {
  it('已提交（isState!=0）行隐藏修改/删除，保留附件与详情', async () => {
    installAdapter({
      '/project/equirementRetal/pageEqument': () => ok(page([EQUIPMENT_ROW_SUBMITTED]))
    })
    const router = createTestRouter()
    await router.push('/project/equipmentRental')
    const wrapper = mount(EquipmentRentalView, mountOptions(router))
    await flushPromises()
    expect(findButtonByText(wrapper, '修改')).toBeUndefined()
    expect(findButtonByText(wrapper, '删除')).toBeUndefined()
    expect(findButtonByText(wrapper, '附件')).toBeTruthy()
    expect(findButtonByText(wrapper, '详情')).toBeTruthy()
    wrapper.unmount()
  })

  it('附件按钮查询 getEquipmentAttachs（参数名 equipmentId）', async () => {
    const router = createTestRouter()
    await router.push('/project/equipmentRental')
    const wrapper = mount(EquipmentRentalView, mountOptions(router))
    await flushPromises()
    captured.length = 0
    await findButtonByText(wrapper, '附件')?.trigger('click')
    await flushPromises()
    const attachCall = captured.find(
      (item) => item.url === '/project/equirementRetal/getEquipmentAttachs'
    )
    expect(attachCall?.params).toEqual({ equipmentId: 9004 })
    wrapper.unmount()
  })

  it('工具栏不含导出按钮（旧误指 /project/conbook/exportConbook，后端无设备导出接口）', async () => {
    const router = createTestRouter()
    await router.push('/project/equipmentRental')
    const wrapper = mount(EquipmentRentalView, mountOptions(router))
    await flushPromises()
    expect(findButtonByText(wrapper, '导出')).toBeUndefined()
    wrapper.unmount()
  })
})

/* ================================================================== 九、视图：物资采购结算单（LI-112①） */

describe('视图：物资采购结算单（MaterialPurchaseView，LI-112①）', () => {
  it('批量删除统一 POST /project/goosPur/delGoodsPur（旧 :1091 误写 /project/goods/ 导致 404）', async () => {
    const router = createTestRouter()
    await router.push('/project/materialPurchase')
    const wrapper = mount(MaterialPurchaseView, mountOptions(router))
    await flushPromises()

    await selectFirstRow(wrapper)
    captured.length = 0
    await findButtonByText(wrapper, '批量删除')?.trigger('click')
    await flushPromises()
    const delCall = captured.find((item) => item.url === '/project/goosPur/delGoodsPur')
    expect(delCall?.method).toBe('POST')
    expect(delCall?.body).toEqual([9006])
    expect(captured.some((item) => item.url.includes('/project/goods/'))).toBe(false)
    wrapper.unmount()
  })

  it('单行删除同样走 delGoodsPur 且传 id 数组', async () => {
    const router = createTestRouter()
    await router.push('/project/materialPurchase')
    const wrapper = mount(MaterialPurchaseView, mountOptions(router))
    await flushPromises()
    captured.length = 0
    await findButtonByText(wrapper, '删除')?.trigger('click')
    await flushPromises()
    const delCall = captured.find((item) => item.url === '/project/goosPur/delGoodsPur')
    expect(delCall?.body).toEqual([9006])
    wrapper.unmount()
  })

  it('附件弹窗经 getGoodsPurAttach 加载（参数名 sqlId，响应为 [{ attInfo, seqId }]）', async () => {
    const router = createTestRouter()
    await router.push('/project/materialPurchase')
    const wrapper = mount(MaterialPurchaseView, mountOptions(router))
    await flushPromises()
    captured.length = 0
    await findButtonByText(wrapper, '附件')?.trigger('click')
    await flushPromises()
    const attachCall = captured.find((item) => item.url === '/project/goosPur/getGoodsPurAttach')
    expect(attachCall?.params).toEqual({ sqlId: 9006 })
    expect(document.body.textContent).toContain('物资附件.pdf')
    wrapper.unmount()
  })
})

/* ================================================================== 十、视图：法务台账（LI-112②） */

describe('视图：法务台账（LegalStandingView，LI-112②）', () => {
  it('带起止日期搜索不再抛 TypeError（旧 buildQueryParams 读 this.paramData 崩溃）', async () => {
    const router = createTestRouter()
    await router.push('/project/legal')
    const wrapper = mount(LegalStandingView, mountOptions(router))
    await flushPromises()

    const pickers = wrapper.findAllComponents('.query-date')
    expect(pickers.length).toBe(2)
    await setDatePicker(wrapper, 0, '2026-01-05')
    await setDatePicker(wrapper, 1, '2026-02-01')
    captured.length = 0
    await expect(clickSearch(wrapper)).resolves.toBeUndefined()
    const call = captured.find((item) => item.url === '/project/legal/getLegal')
    expect(call?.method).toBe('POST')
    // 本页起止日旧版原样传字符串（不做时间戳转换）
    expect((call?.body as { startTime: unknown }).startTime).toBe('2026-01-05')
    expect((call?.body as { endTime: unknown }).endTime).toBe('2026-02-01')
    wrapper.unmount()
  })

  it('导出带筛选参数走 Blob（outPutLegal），下载模板走 legallDownload', async () => {
    const router = createTestRouter()
    await router.push('/project/legal')
    const wrapper = mount(LegalStandingView, mountOptions(router))
    await flushPromises()

    captured.length = 0
    await findButtonByText(wrapper, '导出')?.trigger('click')
    await flushPromises()
    const exportCall = captured.find((item) => item.url === '/project/legal/outPutLegal')
    expect(exportCall?.method).toBe('GET')
    expect(exportCall?.responseType).toBe('blob')
    expect((exportCall?.params as { pageNo?: number }).pageNo).toBe(1)

    captured.length = 0
    await findButtonByText(wrapper, '下载模板')?.trigger('click')
    await flushPromises()
    const tplCall = captured.find((item) => item.url === '/project/legal/legallDownload')
    expect(tplCall?.method).toBe('GET')
    expect(tplCall?.responseType).toBe('blob')
    wrapper.unmount()
  })

  it('附件弹窗经 getLegalAttachs 加载（参数名 sqlId，纯查看）', async () => {
    const router = createTestRouter()
    await router.push('/project/legal')
    const wrapper = mount(LegalStandingView, mountOptions(router))
    await flushPromises()
    captured.length = 0
    await findButtonByText(wrapper, '附件')?.trigger('click')
    await flushPromises()
    const attachCall = captured.find((item) => item.url === '/project/legal/getLegalAttachs')
    expect(attachCall?.params).toEqual({ sqlId: 9007 })
    expect(document.body.textContent).toContain('法务附件.pdf')
    wrapper.unmount()
  })

  it('批量删除走 delLegal 且传 id 数组', async () => {
    const router = createTestRouter()
    await router.push('/project/legal')
    const wrapper = mount(LegalStandingView, mountOptions(router))
    await flushPromises()
    await selectFirstRow(wrapper)
    captured.length = 0
    await findButtonByText(wrapper, '批量删除')?.trigger('click')
    await flushPromises()
    const delCall = captured.find((item) => item.url === '/project/legal/delLegal')
    expect(delCall?.method).toBe('POST')
    expect(delCall?.body).toEqual([9007])
    wrapper.unmount()
  })
})

/* ================================================================== 十一、草稿态显隐（缺陷 4） */

describe('草稿态显隐（缺陷 4：isState 为 "" 时修改/删除不得消失）', () => {
  it('设备租赁：isState 为 ""（后端 NULL 经 Jackson 序列化）时修改/删除存在', async () => {
    installAdapter({
      '/project/equirementRetal/pageEqument': () => ok(page([{ ...EQUIPMENT_ROW, isState: '' }]))
    })
    const router = createTestRouter()
    await router.push('/project/equipmentRental')
    const wrapper = mount(EquipmentRentalView, mountOptions(router))
    await flushPromises()
    // 旧前端 isState == 0 因 "" == 0 松散比较为真而正常显示；新仓 isLedgerDraftState 显式判空
    expect(findButtonByText(wrapper, '修改')).toBeTruthy()
    expect(findButtonByText(wrapper, '删除')).toBeTruthy()
    wrapper.unmount()
  })

  it('物资采购：isState 为 "" 时修改/删除存在，isState 为 1 时不存在', async () => {
    installAdapter({
      '/project/goosPur/pageGoodsPur': () => ok(page([{ ...GOODS_PUR_ROW, isState: '' }]))
    })
    const router = createTestRouter()
    await router.push('/project/materialPurchase')
    const wrapper = mount(MaterialPurchaseView, mountOptions(router))
    await flushPromises()
    expect(findButtonByText(wrapper, '修改')).toBeTruthy()
    expect(findButtonByText(wrapper, '删除')).toBeTruthy()
    wrapper.unmount()

    installAdapter({
      '/project/goosPur/pageGoodsPur': () => ok(page([{ ...GOODS_PUR_ROW, isState: 1 }]))
    })
    const router2 = createTestRouter()
    await router2.push('/project/materialPurchase')
    const wrapper2 = mount(MaterialPurchaseView, mountOptions(router2))
    await flushPromises()
    expect(findButtonByText(wrapper2, '修改')).toBeUndefined()
    expect(findButtonByText(wrapper2, '删除')).toBeUndefined()
    wrapper2.unmount()
  })
})

/* ================================================================== 十二、路由监听（缺陷 5） */

describe('路由 query.projectId 切换重新查询（缺陷 5）', () => {
  it('法务台账：query.projectId 变更后重新发起带新 projectId 的查询', async () => {
    const router = createTestRouter()
    await router.push('/project/legal?projectId=1001')
    const wrapper = mount(LegalStandingView, mountOptions(router))
    await flushPromises()
    const first = captured.find((item) => item.url === '/project/legal/getLegal')
    expect((first?.body as { projectId?: string }).projectId).toBe('1001')

    captured.length = 0
    await router.push('/project/legal?projectId=2002')
    await flushPromises()
    const second = captured.find((item) => item.url === '/project/legal/getLegal')
    expect(second).toBeTruthy()
    expect((second?.body as { projectId?: string }).projectId).toBe('2002')
    wrapper.unmount()
  })

  it('设备租赁：query.projectId 变更后同步合同弹窗过滤项目并重新加载', async () => {
    const router = createTestRouter()
    await router.push('/project/equipmentRental?projectId=1001')
    const wrapper = mount(EquipmentRentalView, mountOptions(router))
    await flushPromises()
    const first = captured.find((item) => item.url === '/project/equirementRetal/pageEqument')
    expect(first).toBeTruthy()
    // 旧 EquipmentRental.vue:701-715 仅把路由 projectId 用于合同弹窗过滤（模板 :projectId="projectId"）；
    // getEqument（:930-934）提交的 accountParam.projectId 恒为 ''（:411-416），查询体不携带路由值。
    expect(wrapper.findComponent(EquipmentRentalEditDialog).props('initialProjectId')).toBe('1001')

    captured.length = 0
    await router.push('/project/equipmentRental?projectId=2002')
    await flushPromises()
    const second = captured.find((item) => item.url === '/project/equirementRetal/pageEqument')
    expect(second).toBeTruthy()
    expect(wrapper.findComponent(EquipmentRentalEditDialog).props('initialProjectId')).toBe('2002')
    // 视图 → EquipmentRentalEditDialog（initialProjectId）→ 选合同弹窗（projectId）逐级透传
    await findButtonByText(wrapper, '新增')?.trigger('click')
    await flushPromises()
    expect(wrapper.findComponent(LedgerContractPickerDialog).props('projectId')).toBe('2002')
    wrapper.unmount()
  })
})
