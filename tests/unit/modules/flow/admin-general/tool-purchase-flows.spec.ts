import { describe, it, expect, vi, beforeEach } from 'vitest'
import { reactive } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage, ElMessageBox, type MessageBoxData } from 'element-plus'
import OfficeToolApplyView from '@/modules/flow/admin-general/views/OfficeToolApplyView.vue'
import PurchaseApplyView from '@/modules/flow/admin-general/views/PurchaseApplyView.vue'
import OfficeToolGoodsSelectDialog from '@/modules/flow/admin-general/views/OfficeToolGoodsSelectDialog.vue'
import PurchaseItemEditDialog from '@/modules/flow/admin-general/views/PurchaseItemEditDialog.vue'
import { useAuthStore } from '@/stores/auth'
import * as adminGeneralApi from '@/api/flow/admin-general'
import * as instApi from '@/api/flow/inst'
import * as buildApi from '@/api/project/build'
import type { OfficeToolFormModel, PurchaseFormModel } from '@/modules/flow/admin-general/types'
import {
  buildOfficeToolPayload,
  buildPurchasePayload,
  checkGoodsList,
  initSelectedGoodsRows,
  mergeDetailIntoForm,
  mergeSelectedGoodsList,
  calcPurchaseTotalMoney,
  resolveIsProjectName,
  validatePurchaseItemAddForm
} from '@/modules/flow/admin-general/composables/toolPurchasePure'
import { buildPurchaseWfTitle } from '@/modules/flow/admin-general/utils/adminGeneralPure'

interface OfficeToolVm {
  form: OfficeToolFormModel
  /** script setup 返回的 ref 经实例代理自动解包，此处直接为数组 */
  saveGoodsList: Array<Record<string, unknown>>
  actionController: {
    selDealManVisible: { value: boolean }
  }
  switchType: number
}

interface PurchaseVm {
  form: PurchaseFormModel
  /** script setup 返回的 ref 经实例代理自动解包，此处直接为数组 */
  osList: Array<Record<string, unknown>>
  actionController: {
    selDealManVisible: { value: boolean }
  }
  switchType: number
  handleItemConfirm: (values: unknown) => boolean
  openItemEditDialog: (index: number) => void
  handleDeleteItem: (index: number) => Promise<void>
}

const routeQuery = reactive<Record<string, string>>({})
const routerBackMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: routerBackMock, push: vi.fn(), replace: vi.fn() })
}))

/** 按文案查找弹窗 footer 按钮（el-dialog 默认 appendToBody=false 内联渲染，经 wrapper 查询驱动） */
function findDialogButton(wrapper: ReturnType<typeof mount>, text: string) {
  return wrapper.findAll('.el-dialog__footer button').find((item) => item.text() === text)
}

describe('行政物资采购类流程表单（tool-purchase-flows）', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]

    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: 101,
      userName: '张三',
      orgId: 10,
      orgName: '技术部',
      userType: 3
    } as never

    vi.spyOn(adminGeneralApi, 'getOsUseInfoApi').mockResolvedValue({})
    vi.spyOn(adminGeneralApi, 'saveOsUseApi').mockResolvedValue(10)
    vi.spyOn(adminGeneralApi, 'submitOsUseApi').mockResolvedValue({ success: true })
    vi.spyOn(adminGeneralApi, 'getPurchaseInfoApi').mockResolvedValue({})
    vi.spyOn(adminGeneralApi, 'savePurchaseApi').mockResolvedValue(20)
    vi.spyOn(adminGeneralApi, 'submitPurchaseApi').mockResolvedValue({ success: true })
    vi.spyOn(adminGeneralApi, 'pageGoodsSelectorApi').mockResolvedValue({
      list: [
        {
          goodsId: 1,
          goodsName: '签字笔',
          price: 3,
          unit: '支',
          entrepotName: '一号仓库',
          allNum: 20,
          checked: false
        },
        {
          goodsId: 2,
          goodsName: '笔记本',
          price: 12,
          unit: '本',
          entrepotName: '二号仓库',
          allNum: 8,
          checked: false
        }
      ],
      total: 2,
      pageNum: 1,
      pageSize: 10,
      pages: 1
    })
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
    vi.spyOn(instApi, 'finishTaskApi').mockResolvedValue({ success: true })
    vi.spyOn(instApi, 'cancelProcessApi').mockResolvedValue({ success: true })
    vi.spyOn(instApi, 'recallProcessApi').mockResolvedValue({ success: true })
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(buildApi, 'listBuildRegistrantApi').mockResolvedValue([])
    vi.spyOn(buildApi, 'pageBuildProjectApi').mockResolvedValue({
      pageInfo: { list: [], total: 0, pageNum: 1, pageSize: 5, pages: 0 }
    })
  })

  /* ---------------------------------------------------------------- */
  /* 一、toolPurchasePure 纯函数                                      */
  /* ---------------------------------------------------------------- */

  describe('toolPurchasePure 纯函数', () => {
    const officeToolForm: OfficeToolFormModel = {
      nextStaffId: null,
      wfInstId: 10,
      wfId: 1,
      wfTitle: '张三_办公用品领用登记',
      importance: '1',
      applyMan: 101,
      applyManName: '张三',
      applyDate: '2026-01-01',
      orgName: '技术部'
    }

    const purchaseForm: PurchaseFormModel = {
      nextStaffId: null,
      projectId: '',
      wfInstId: 20,
      attachs: [],
      wfId: 2,
      wfTitle: '张三_采购申请_采购原因:_扩容',
      isProject: '0',
      isProjectName: '否',
      projectName: '',
      reason: '扩容',
      applyMan: 101,
      applyManName: '张三',
      applyDate: '2026-01-01',
      orgName: '技术部',
      totalMoney: '0.00'
    }

    it('buildOfficeToolPayload：平铺键 + 内嵌 wfBaseMsg + lists，且不含 applyDate', () => {
      const lists = [{ goodsId: 1, goodsName: '签字笔', neckNum: 2 }]
      const payload = buildOfficeToolPayload(officeToolForm, lists)
      expect(Object.keys(payload).sort()).toEqual(
        [
          'applyMan',
          'applyManName',
          'importance',
          'lists',
          'nextStaffId',
          'orgName',
          'wfBaseMsg',
          'wfId',
          'wfInstId',
          'wfTitle'
        ].sort()
      )
      expect('applyDate' in payload).toBe(false)
      // 旧 wfBaseMsg 仅 4 字段且不含 wfInstId（与其它表单不同，原样保留）
      expect(payload.wfBaseMsg).toEqual({
        wfId: 1,
        wfTitle: '张三_办公用品领用登记',
        importance: '1',
        nextStaffId: null
      })
      expect('wfInstId' in payload.wfBaseMsg).toBe(false)
      expect(payload.lists).toBe(lists)
    })

    it('buildOfficeToolPayload：提交选人时 nextStaffId 覆盖平铺键与 wfBaseMsg', () => {
      const payload = buildOfficeToolPayload(officeToolForm, [], 999)
      expect(payload.nextStaffId).toBe(999)
      expect(payload.wfBaseMsg.nextStaffId).toBe(999)
    })

    it('buildPurchasePayload：平铺键（含 attachs）+ 内嵌 wfBaseMsg 三字段 + osList', () => {
      const osList = [{ purchaseName: '服务器', price: '30000', num: 1, account: '30000' }]
      const payload = buildPurchasePayload(purchaseForm, osList)
      expect(Object.keys(payload).sort()).toEqual(
        [
          'applyMan',
          'applyManName',
          'attachs',
          'isProject',
          'isProjectName',
          'nextStaffId',
          'orgName',
          'osList',
          'projectId',
          'projectName',
          'reason',
          'totalMoney',
          'wfBaseMsg',
          'wfId',
          'wfInstId',
          'wfTitle'
        ].sort()
      )
      expect('applyDate' in payload).toBe(false)
      // 旧 wfBaseMsg 仅 3 字段（wfId/wfTitle/nextStaffId），原样保留
      expect(payload.wfBaseMsg).toEqual({
        wfId: 2,
        wfTitle: '张三_采购申请_采购原因:_扩容',
        nextStaffId: null
      })
      expect(payload.osList).toBe(osList)
      expect(payload.attachs).toEqual([])
    })

    it('initSelectedGoodsRows：确定时统一初始化 neckNum=0 与 note 空串', () => {
      const rows = [{ goodsId: 1, goodsName: 'A', neckNum: 5, note: '旧备注' }]
      const result = initSelectedGoodsRows(rows)
      expect(result[0].neckNum).toBe(0)
      expect(result[0].note).toBe('')
    })

    it('mergeSelectedGoodsList：选中条数 > 现有条数时按 goodsId 去重 push', () => {
      const saved = [{ goodsId: 1, goodsName: 'A' }]
      const selected = [
        { goodsId: 1, goodsName: 'A' },
        { goodsId: 2, goodsName: 'B' }
      ]
      const result = mergeSelectedGoodsList(saved, selected)
      expect(result).toHaveLength(2)
      expect(result.map((it) => it.goodsId)).toEqual([1, 2])
    })

    it('mergeSelectedGoodsList：选中条数 <= 现有条数时整体替换', () => {
      const saved = [
        { goodsId: 1, goodsName: 'A' },
        { goodsId: 2, goodsName: 'B' }
      ]
      const selected = [{ goodsId: 3, goodsName: 'C' }]
      const result = mergeSelectedGoodsList(saved, selected)
      expect(result).toHaveLength(1)
      expect(result[0].goodsId).toBe(3)
    })

    it('mergeSelectedGoodsList：现有明细为空时全部 push', () => {
      const saved: Array<{ goodsId: number }> = []
      const selected = [{ goodsId: 5 }, { goodsId: 6 }]
      const result = mergeSelectedGoodsList(saved, selected)
      expect(result.map((it) => it.goodsId)).toEqual([5, 6])
    })

    it('checkGoodsList：neckNum 为 0 / 超库存 / 空值均不通过，合法值通过', () => {
      expect(checkGoodsList([{ goodsId: 1, neckNum: 0, allNum: 10 }])).toBe(false)
      expect(checkGoodsList([{ goodsId: 1, neckNum: 11, allNum: 10 }])).toBe(false)
      expect(checkGoodsList([{ goodsId: 1, neckNum: '', allNum: 10 }])).toBe(false)
      expect(checkGoodsList([{ goodsId: 1, neckNum: 10, allNum: 10 }])).toBe(true)
      expect(checkGoodsList([{ goodsId: 1, neckNum: 5, allNum: 10 }])).toBe(true)
      expect(checkGoodsList([])).toBe(true)
    })

    it('validatePurchaseItemAddForm：必填、长度与正数规则分支及旧文案', () => {
      // 物品名称为空 → 物品名称不能为空（旧 :334-335）
      expect(validatePurchaseItemAddForm({ purchaseName: '', price: '', num: 1, account: 1 })).toBe(
        '物品名称不能为空'
      )
      // 名称超 30 字符 → 名称超出范围
      expect(
        validatePurchaseItemAddForm({
          purchaseName: '物'.repeat(31),
          price: '',
          num: 1,
          account: 1
        })
      ).toBe('名称超出范围')
      // 单价超 30 字符 → 规格文字超出范围
      expect(
        validatePurchaseItemAddForm({
          purchaseName: 'A',
          price: '1'.repeat(31),
          num: 1,
          account: 1
        })
      ).toBe('规格文字超出范围')
      // 数量为空 / 非正数 → 数量必须为有效数字
      expect(
        validatePurchaseItemAddForm({ purchaseName: 'A', price: '', num: '', account: 1 })
      ).toBe('数量必须为有效数字')
      expect(
        validatePurchaseItemAddForm({ purchaseName: 'A', price: '', num: -1, account: 1 })
      ).toBe('数量必须为有效数字')
      // 金额为空 / 非正数 → 金额必须为有效数字
      expect(
        validatePurchaseItemAddForm({ purchaseName: 'A', price: '', num: 1, account: '' })
      ).toBe('金额必须为有效数字')
      expect(
        validatePurchaseItemAddForm({ purchaseName: 'A', price: '', num: 1, account: -2 })
      ).toBe('金额必须为有效数字')
      // 全部合法
      expect(
        validatePurchaseItemAddForm({
          purchaseName: '服务器',
          price: '30000',
          num: 1,
          account: '30000'
        })
      ).toBeNull()
      // 30 字符边界值合法（旧 max_length(30)）
      expect(
        validatePurchaseItemAddForm({
          purchaseName: '物'.repeat(30),
          price: '1'.repeat(30),
          num: 1,
          account: 1
        })
      ).toBeNull()
    })

    it('buildPurchaseWfTitle：关联/不关联项目两种形态', () => {
      expect(
        buildPurchaseWfTitle({
          userName: '张三',
          isProject: '1',
          projectName: '福州项目',
          reason: '扩容'
        })
      ).toBe('张三_福州项目_采购申请_采购原因:_扩容')
      expect(
        buildPurchaseWfTitle({ userName: '张三', isProject: '0', projectName: '', reason: '扩容' })
      ).toBe('张三_采购申请_采购原因:_扩容')
    })

    it('calcPurchaseTotalMoney / resolveIsProjectName：汇总与是否回显', () => {
      expect(calcPurchaseTotalMoney([{ account: '10' }, { account: '5.5' }, { account: '' }])).toBe(
        '15.50'
      )
      expect(calcPurchaseTotalMoney([])).toBe('0.00')
      expect(resolveIsProjectName('1')).toBe('是')
      expect(resolveIsProjectName(1)).toBe('是')
      expect(resolveIsProjectName('0')).toBe('否')
      expect(resolveIsProjectName('')).toBe('否')
    })

    it('mergeDetailIntoForm：先合 wfBaseMsg 再合平铺键，仅写表单已有键', () => {
      const form = { wfTitle: '', importance: '', unknownKey: '' }
      mergeDetailIntoForm(form, {
        wfBaseMsg: { wfTitle: '基础标题', importance: '0', notInForm: 'x' },
        wfTitle: '平铺标题',
        importance: '1',
        extra: 'ignored'
      })
      // 平铺键覆盖 wfBaseMsg 同键（旧 OfficeToolApply.vue:417-426 顺序）
      expect(form.wfTitle).toBe('平铺标题')
      expect(form.importance).toBe('1')
      expect('unknownKey' in form).toBe(true)
      expect((form as Record<string, unknown>).notInForm).toBeUndefined()
      expect((form as Record<string, unknown>).extra).toBeUndefined()
    })
  })

  /* ---------------------------------------------------------------- */
  /* 二、办公用品领取视图                                              */
  /* ---------------------------------------------------------------- */

  describe('办公用品领取视图 (OfficeToolApplyView.vue)', () => {
    it('新建态：渲染标题、徽标、保存/提交按钮与添加按钮', async () => {
      const wrapper = mount(OfficeToolApplyView, {
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()

      expect(wrapper.text()).toContain('办公用品领用登记')
      expect(wrapper.text()).toContain('ADMINISTRATION')
      expect(wrapper.find('.status-badge').text()).toBe('填写中')

      const actionText = wrapper.find('.form-actions').text()
      expect(actionText).toContain('保存')
      expect(actionText).toContain('提交')
      expect(actionText).not.toContain('回退')

      // 添加按钮（编辑态）
      const addBtn = wrapper.findAll('button').find((b) => b.text().includes('添加'))
      expect(addBtn).toBeDefined()

      const vm = wrapper.vm as unknown as OfficeToolVm
      // wfTitle 只读且 init 时生成（旧 :307-310）
      expect(vm.form.wfTitle).toBe('张三_办公用品领用登记')
      expect(vm.form.applyManName).toBe('张三')
      expect(vm.form.orgName).toBe('技术部')
      expect(vm.form.applyDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    })

    it('详情回填：resultList 赋明细并按守卫合并表单值', async () => {
      routeQuery.wfInstId = '10'
      vi.spyOn(adminGeneralApi, 'getOsUseInfoApi').mockResolvedValue({
        wfBaseMsg: {
          wfInstId: 10,
          wfId: 1,
          wfTitle: '张三_办公用品领用登记',
          importance: '0'
        },
        resultList: [
          {
            goodsId: 1,
            goodsName: '签字笔',
            price: 3,
            unit: '支',
            allNum: 20,
            neckNum: 2,
            note: '部门领用'
          }
        ],
        applyMan: 101,
        applyManName: '张三',
        orgName: '技术部',
        applyDate: 1767225600000
      })

      const wrapper = mount(OfficeToolApplyView, {
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()

      const vm = wrapper.vm as unknown as OfficeToolVm
      expect(adminGeneralApi.getOsUseInfoApi).toHaveBeenCalledWith('10')
      expect(vm.saveGoodsList).toHaveLength(1)
      expect(vm.saveGoodsList[0]).toMatchObject({
        goodsId: 1,
        goodsName: '签字笔',
        neckNum: 2
      })
      expect(vm.form.applyManName).toBe('张三')
      expect(vm.form.orgName).toBe('技术部')
      expect(vm.form.importance).toBe('0')
      // applyDate 经 formatDateStr 格式化（旧 :427）
      expect(vm.form.applyDate).toBe('2026-01-01')
    })

    it('提交校验：空明细与数量超库存均 warning 且不调提交接口', async () => {
      const wrapper = mount(OfficeToolApplyView, {
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()

      const warningSpy = vi.spyOn(ElMessage, 'warning')
      const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交'))
      expect(submitBtn).toBeDefined()

      // 空明细
      await submitBtn!.trigger('click')
      await flushPromises()
      expect(warningSpy).toHaveBeenCalledWith('请添加领用明细信息')
      expect(adminGeneralApi.submitOsUseApi).not.toHaveBeenCalled()

      // 数量超库存（旧文案半角逗号逐字保留）
      const vm = wrapper.vm as unknown as OfficeToolVm
      vm.saveGoodsList = [
        { goodsId: 1, goodsName: '签字笔', price: 3, unit: '支', allNum: 5, neckNum: 6, note: '' }
      ]
      await submitBtn!.trigger('click')
      await flushPromises()
      expect(warningSpy).toHaveBeenCalledWith(
        '请正确填写物资领用数量,或检查领用数量是否超过物资余量'
      )
      expect(adminGeneralApi.submitOsUseApi).not.toHaveBeenCalled()
    })

    it('保存成功：载荷形状含 lists 与内嵌 wfBaseMsg，保存不走校验', async () => {
      const wrapper = mount(OfficeToolApplyView, {
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()

      const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))
      expect(saveBtn).toBeDefined()

      // 空明细直接保存成功（旧 onSave 无校验）
      await saveBtn!.trigger('click')
      await flushPromises()

      expect(adminGeneralApi.saveOsUseApi).toHaveBeenCalled()
      const payload = vi.mocked(adminGeneralApi.saveOsUseApi).mock.calls[0][0]
      expect(Object.keys(payload).sort()).toEqual(
        [
          'applyMan',
          'applyManName',
          'importance',
          'lists',
          'nextStaffId',
          'orgName',
          'wfBaseMsg',
          'wfId',
          'wfInstId',
          'wfTitle'
        ].sort()
      )
      expect('applyDate' in payload).toBe(false)
      // wfId 空值按 ?? undefined 收敛为缺省键（对齐 useHolidayForm 范式与旧 wfId 缺省行为）
      expect(payload.wfBaseMsg).toEqual({
        wfId: undefined,
        wfTitle: '张三_办公用品领用登记',
        importance: '1',
        nextStaffId: null
      })
      expect(payload.lists).toEqual([])
    })

    it('提交成功：checkManTaskApi=false 时直提并上报 lists', async () => {
      const wrapper = mount(OfficeToolApplyView, {
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()

      const vm = wrapper.vm as unknown as OfficeToolVm
      vm.saveGoodsList = [
        { goodsId: 1, goodsName: '签字笔', price: 3, unit: '支', allNum: 20, neckNum: 2, note: '' },
        { goodsId: 2, goodsName: '笔记本', price: 12, unit: '本', allNum: 8, neckNum: 1, note: '' }
      ]

      const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交'))
      await submitBtn!.trigger('click')
      await flushPromises()

      expect(instApi.checkManTaskApi).toHaveBeenCalled()
      expect(adminGeneralApi.submitOsUseApi).toHaveBeenCalled()
      const payload = vi.mocked(adminGeneralApi.submitOsUseApi).mock.calls[0][0]
      expect(payload.lists).toHaveLength(2)
      expect(payload.lists[0]).toMatchObject({ goodsId: 1, neckNum: 2 })
      expect(payload.wfBaseMsg).toEqual({
        wfId: undefined,
        wfTitle: '张三_办公用品领用登记',
        importance: '1',
        nextStaffId: null
      })
      expect(routerBackMock).toHaveBeenCalled()
    })
  })

  /* ---------------------------------------------------------------- */
  /* 三、采购申请视图                                                  */
  /* ---------------------------------------------------------------- */

  describe('采购申请视图 (PurchaseApplyView.vue)', () => {
    it('新建态：渲染标题、徽标、保存/提交按钮与添加按钮', async () => {
      const wrapper = mount(PurchaseApplyView, {
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()

      expect(wrapper.text()).toContain('采购申请')
      expect(wrapper.text()).toContain('ADMINISTRATION')
      expect(wrapper.find('.status-badge').text()).toBe('填写中')

      const actionText = wrapper.find('.form-actions').text()
      expect(actionText).toContain('保存')
      expect(actionText).toContain('提交')

      const addBtn = wrapper.findAll('button').find((b) => b.text().includes('添加'))
      expect(addBtn).toBeDefined()

      const vm = wrapper.vm as unknown as PurchaseVm
      expect(vm.form.isProject).toBe('0')
      expect(vm.form.totalMoney).toBe('0.00')
      // 新建态 wfTitle 生成式（旧 :383）
      expect(vm.form.wfTitle).toBe('张三_采购申请_采购原因:_')
    })

    it('isProject 联动：选“否”清空项目并重算 wfTitle，选项目后标题带项目名', async () => {
      const wrapper = mount(PurchaseApplyView, {
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()

      const vm = wrapper.vm as unknown as PurchaseVm
      // 选“是”并回填项目
      vm.form.isProject = '1'
      await flushPromises()
      vm.form.projectId = 'P01'
      vm.form.projectName = '福州项目'
      vm.form.reason = '扩容'
      await flushPromises()
      expect(vm.form.wfTitle).toBe('张三_福州项目_采购申请_采购原因:_扩容')

      // 选“否”清空项目关联并重算标题（旧 :381-383）
      vm.form.isProject = '0'
      await flushPromises()
      expect(vm.form.projectId).toBe('')
      expect(vm.form.projectName).toBe('')
      expect(vm.form.wfTitle).toBe('张三_采购申请_采购原因:_扩容')
    })

    it('明细弹窗：校验拦截与新增/修改/删除', async () => {
      const wrapper = mount(PurchaseApplyView, {
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()

      const vm = wrapper.vm as unknown as PurchaseVm
      const warningSpy = vi.spyOn(ElMessage, 'warning')

      // 新增：校验不过（名称为空）
      vm.handleItemConfirm({ purchaseName: '', price: '', num: '', account: '' })
      await flushPromises()
      expect(warningSpy).toHaveBeenCalledWith('物品名称不能为空')
      expect(vm.osList).toHaveLength(0)

      // 新增合法行
      vm.handleItemConfirm({
        purchaseName: '服务器',
        price: '30000',
        num: 1,
        account: '30000'
      })
      await flushPromises()
      expect(vm.osList).toHaveLength(1)
      expect(vm.form.totalMoney).toBe('30000.00')

      // 修改第 0 行
      vm.openItemEditDialog(0)
      await flushPromises()
      vm.handleItemConfirm({
        purchaseName: '服务器',
        price: '29000',
        num: 2,
        account: '58000'
      })
      await flushPromises()
      expect(vm.osList[0]).toMatchObject({
        purchaseName: '服务器',
        price: '29000',
        num: 2,
        account: '58000'
      })
      expect(vm.form.totalMoney).toBe('58000.00')

      // 删除（确认框确认后 splice）
      vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as unknown as MessageBoxData)
      await vm.handleDeleteItem(0)
      await flushPromises()
      expect(vm.osList).toHaveLength(0)
      expect(vm.form.totalMoney).toBe('0.00')
    })

    it('保存成功：载荷形状含 osList、attachs 与 wfBaseMsg 三字段', async () => {
      const wrapper = mount(PurchaseApplyView, {
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()

      const vm = wrapper.vm as unknown as PurchaseVm
      vm.handleItemConfirm({
        purchaseName: '办公桌椅',
        price: '800',
        num: 2,
        account: '1600'
      })
      await flushPromises()

      const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))
      await saveBtn!.trigger('click')
      await flushPromises()

      expect(adminGeneralApi.savePurchaseApi).toHaveBeenCalled()
      const payload = vi.mocked(adminGeneralApi.savePurchaseApi).mock.calls[0][0]
      expect(Object.keys(payload).sort()).toEqual(
        [
          'applyMan',
          'applyManName',
          'attachs',
          'isProject',
          'isProjectName',
          'nextStaffId',
          'orgName',
          'osList',
          'projectId',
          'projectName',
          'reason',
          'totalMoney',
          'wfBaseMsg',
          'wfId',
          'wfInstId',
          'wfTitle'
        ].sort()
      )
      expect('applyDate' in payload).toBe(false)
      // wfId 空值按 ?? undefined 收敛为缺省键（对齐 useHolidayForm 范式与旧 wfId 缺省行为）
      expect(payload.wfBaseMsg).toEqual({
        wfId: undefined,
        wfTitle: '张三_采购申请_采购原因:_',
        nextStaffId: null
      })
      expect(payload.osList).toHaveLength(1)
      expect(payload.attachs).toEqual([])
      expect(payload.totalMoney).toBe('1600.00')
    })

    it('提交校验：空明细 warning 且不调提交接口；有明细时直提成功', async () => {
      const wrapper = mount(PurchaseApplyView, {
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()

      const vm = wrapper.vm as unknown as PurchaseVm
      const warningSpy = vi.spyOn(ElMessage, 'warning')
      const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交'))

      await submitBtn!.trigger('click')
      await flushPromises()
      expect(warningSpy).toHaveBeenCalledWith('请添加采购明细')
      expect(adminGeneralApi.submitPurchaseApi).not.toHaveBeenCalled()

      vm.handleItemConfirm({
        purchaseName: '办公桌椅',
        price: '800',
        num: 2,
        account: '1600'
      })
      await flushPromises()

      await submitBtn!.trigger('click')
      await flushPromises()
      expect(adminGeneralApi.submitPurchaseApi).toHaveBeenCalled()
      const payload = vi.mocked(adminGeneralApi.submitPurchaseApi).mock.calls[0][0]
      expect(payload.osList).toHaveLength(1)
      expect(routerBackMock).toHaveBeenCalled()
    })

    it('详情回填：osList、isProjectName 回显、attachs 兜底与 applyDate 格式化', async () => {
      routeQuery.wfInstId = '20'
      vi.spyOn(adminGeneralApi, 'getPurchaseInfoApi').mockResolvedValue({
        wfBaseMsg: {
          wfInstId: 20,
          wfId: 2,
          wfTitle: '张三_福州项目_采购申请_采购原因:_扩容',
          nextStaffId: null
        },
        osList: [{ purchaseName: '服务器', price: '30000', num: 1, account: '30000' }],
        isProject: '1',
        projectId: 'P01',
        projectName: '福州项目',
        reason: '扩容',
        totalMoney: '30000.00',
        attachs: [],
        applyMan: 101,
        applyManName: '张三',
        orgName: '技术部',
        applyDate: 1767225600000
      })

      const wrapper = mount(PurchaseApplyView, {
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()

      const vm = wrapper.vm as unknown as PurchaseVm
      expect(adminGeneralApi.getPurchaseInfoApi).toHaveBeenCalledWith('20')
      expect(vm.osList).toHaveLength(1)
      expect(vm.form.isProject).toBe('1')
      expect(vm.form.isProjectName).toBe('是')
      expect(vm.form.projectName).toBe('福州项目')
      expect(vm.form.attachs).toEqual([])
      expect(vm.form.applyDate).toBe('2026-01-01')
    })

    it('项目选择弹窗确认回填 projectId/projectName', async () => {
      const wrapper = mount(PurchaseApplyView, {
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()

      const vm = wrapper.vm as unknown as PurchaseVm
      vm.form.isProject = '1'
      await flushPromises()

      const dialog = wrapper.findComponent({ name: 'ProjectSelectDialog' })
      expect(dialog.exists()).toBe(true)
      expect(dialog.props('flag')).toBe(2)

      dialog.vm.$emit('confirm', { projectId: 'P99', projectName: '漳州跨海大桥' })
      await flushPromises()

      expect(vm.form.projectId).toBe('P99')
      expect(vm.form.projectName).toBe('漳州跨海大桥')
      expect(vm.form.wfTitle).toBe('张三_漳州跨海大桥_采购申请_采购原因:_')
    })

    it('防回归：详情态 isProject 数值归一化为字符串、保留原申请人姓名且跨单切换完整重置明细与字段', async () => {
      routeQuery.wfInstId = '20'
      vi.spyOn(adminGeneralApi, 'getPurchaseInfoApi').mockResolvedValue({
        wfBaseMsg: {
          wfInstId: 20,
          wfId: 2,
          wfTitle: '王五_福州项目_采购申请_采购原因:_扩容',
          nextStaffId: null
        },
        osList: [{ seqId: 11, purchaseName: '服务器', price: '30000', num: 1, account: '30000' }],
        isProject: 1,
        projectId: 'P01',
        projectName: '福州项目',
        reason: '扩容',
        totalMoney: '30000.00',
        attachs: [{ fileId: 'f1', fileName: '报价单.pdf' }],
        applyMan: 303,
        applyManName: '王五',
        orgName: '运维部',
        applyDate: 1767225600000
      })

      const wrapper = mount(PurchaseApplyView, {
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()
      const vm = wrapper.vm as unknown as PurchaseVm

      // 数值 1 归一化为字符串 '1'，且修改 reason 时 wfTitle 保留原申请人“王五”而非当前登录人“张三”
      expect(vm.form.isProject).toBe('1')
      expect(vm.osList[0].seqId).toBe(11)
      vm.form.reason = '二次扩容'
      await flushPromises()
      expect(vm.form.wfTitle).toBe('王五_福州项目_采购申请_采购原因:_二次扩容')

      // 跨单切换到无项目关联、无附件的第 2 张单，确认旧单 projectName / attachs / osList 完整重置
      vi.spyOn(adminGeneralApi, 'getPurchaseInfoApi').mockResolvedValue({
        wfBaseMsg: {
          wfInstId: 21,
          wfId: 2,
          wfTitle: '赵六_采购申请_采购原因:_办公耗材',
          nextStaffId: null
        },
        osList: [],
        isProject: 0,
        reason: '办公耗材',
        totalMoney: '0.00',
        applyMan: 404,
        applyManName: '赵六',
        orgName: '行政部',
        applyDate: 1767225600000
      })
      routeQuery.wfInstId = '21'
      await flushPromises()

      expect(vm.form.isProject).toBe('0')
      expect(vm.form.projectName).toBe('')
      expect(vm.form.projectId).toBe('')
      expect(vm.form.attachs).toEqual([])
      expect(vm.osList).toEqual([])
      expect(vm.form.wfTitle).toBe('赵六_采购申请_采购原因:_办公耗材')
    })
  })

  /* ---------------------------------------------------------------- */
  /* 四、弹窗子组件                                                    */
  /* ---------------------------------------------------------------- */

  describe('物资选择弹窗 (OfficeToolGoodsSelectDialog.vue)', () => {
    it('打开即按旧 paramData 查询，勾选行后确定上报选中物资', async () => {
      const wrapper = mount(OfficeToolGoodsSelectDialog, {
        props: { visible: true },
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()

      // 查询参数与旧 GoodsInfoGrid.vue:54-59 paramData 逐字一致（接口契约零改动）
      expect(adminGeneralApi.pageGoodsSelectorApi).toHaveBeenCalledWith({
        goodsId: '',
        goodsName: '',
        pageNo: 1,
        pageSize: 10
      })

      // 勾选第一行（多选 checkbox，复刻旧 checkedChange :212-228）
      const checkbox = wrapper.findAll('.el-checkbox__original')[0]
      expect(checkbox.exists()).toBe(true)
      await checkbox.trigger('change')
      await flushPromises()

      // 确定上报选中物资
      const okBtn = findDialogButton(wrapper, '确定')
      expect(okBtn).toBeDefined()
      await okBtn!.trigger('click')
      await flushPromises()

      const items = wrapper.emitted('confirm')![0][0] as Array<{ goodsId: number }>
      expect(items).toHaveLength(1)
      expect(items[0].goodsId).toBe(1)

      wrapper.unmount()
    })

    it('按物资名称查询、重置与分页均以正确 pageNo/关键字重新查询', async () => {
      const wrapper = mount(OfficeToolGoodsSelectDialog, {
        props: { visible: true },
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()
      vi.mocked(adminGeneralApi.pageGoodsSelectorApi).mockClear()

      // 按物资名称查询（旧 loadData :178-205）
      await wrapper.find('.filter-input input').setValue('签字笔')
      const searchBtn = wrapper.findAll('button').find((item) => item.text() === '查询')
      await searchBtn!.trigger('click')
      await flushPromises()
      expect(adminGeneralApi.pageGoodsSelectorApi).toHaveBeenCalledWith({
        goodsId: '',
        goodsName: '签字笔',
        pageNo: 1,
        pageSize: 10
      })

      // 重置：关键字清空并回到第 1 页（旧 reloadData :207-210）
      vi.mocked(adminGeneralApi.pageGoodsSelectorApi).mockClear()
      const resetBtn = wrapper.findAll('button').find((item) => item.text() === '重置')
      await resetBtn!.trigger('click')
      await flushPromises()
      expect(adminGeneralApi.pageGoodsSelectorApi).toHaveBeenCalledWith({
        goodsId: '',
        goodsName: '',
        pageNo: 1,
        pageSize: 10
      })

      // 分页切换（旧 changeCurrPage :242-246）
      vi.mocked(adminGeneralApi.pageGoodsSelectorApi).mockClear()
      wrapper.findComponent({ name: 'ElPagination' }).vm.$emit('current-change', 2)
      await flushPromises()
      expect(adminGeneralApi.pageGoodsSelectorApi).toHaveBeenCalledWith({
        goodsId: '',
        goodsName: '',
        pageNo: 2,
        pageSize: 10
      })

      wrapper.unmount()
    })
  })

  describe('采购明细弹窗 (PurchaseItemEditDialog.vue)', () => {
    it('新增态：确定上报空表单值', async () => {
      const wrapper = mount(PurchaseItemEditDialog, {
        props: { visible: true, row: null },
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()

      expect(wrapper.text()).toContain('新增采购物品')
      const okBtn = findDialogButton(wrapper, '确定')
      expect(okBtn).toBeDefined()
      await okBtn!.trigger('click')

      expect(wrapper.emitted('confirm')![0][0]).toEqual({
        purchaseName: '',
        price: '',
        num: '',
        account: ''
      })

      wrapper.unmount()
    })

    it('修改态：回填行数据并以“修改采购物品”为标题', async () => {
      const wrapper = mount(PurchaseItemEditDialog, {
        props: {
          visible: true,
          row: { purchaseName: '服务器', price: '30000', num: 1, account: '30000' }
        },
        global: { plugins: [ElementPlus] }
      })
      await flushPromises()

      expect(wrapper.text()).toContain('修改采购物品')
      // 物品名称输入框回填（旧 onEdit :553-560）
      const nameInput = wrapper.find('input[placeholder="拟采购物品"]')
      expect((nameInput.element as HTMLInputElement).value).toBe('服务器')

      const okBtn = findDialogButton(wrapper, '确定')
      await okBtn!.trigger('click')
      expect(wrapper.emitted('confirm')![0][0]).toEqual({
        purchaseName: '服务器',
        price: '30000',
        num: 1,
        account: '30000'
      })

      wrapper.unmount()
    })
  })
})
