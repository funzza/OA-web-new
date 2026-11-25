/**
 * T-0086 Slice B 专项单测（licence）：
 * - useLicenceFileActions：preview / download 统一收口至 openProtectedFilePreview（无 window.open / 无 token）；
 * - SEC-034 只读身份证号脱敏：LicenceHolderCards（仅非编辑态）、LicenceHolderSelectDialog、
 *   LicenceAccountView、LicenceBillView（保留搜索框 B 栏原值）；
 * - licenceWarnPure：保留 isNonNegativeIntegerInput 字符串兼容语义与既有别名导出。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import ElementPlus from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import * as licenceApi from '@/api/licence'
import { useLicenceFileActions } from '@/modules/licence/composables/useLicenceFileActions'
import {
  isNonNegativeInteger,
  isNonNegativeIntegerInput
} from '@/modules/licence/composables/licenceWarnPure'
import LicenceHolderCards from '@/modules/licence/components/LicenceHolderCards.vue'
import LicenceHolderSelectDialog from '@/modules/licence/components/LicenceHolderSelectDialog.vue'
import LicenceAccountView from '@/modules/licence/views/LicenceAccountView.vue'
import LicenceBillView from '@/modules/licence/views/LicenceBillView.vue'
import LicenceManageMaintainView from '@/modules/licence/views/LicenceManageMaintainView.vue'
import LicenceManageSearchView from '@/modules/licence/views/LicenceManageSearchView.vue'
import {
  setupPlatformTestSpies,
  resetPlatformAdaptersForTest
} from '../../../helpers/platformStubs'

describe('T-0086 licence 平台收口、只读 PII 脱敏与守卫语义', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.restoreAllMocks()
  })

  afterEach(() => {
    resetPlatformAdaptersForTest()
    vi.restoreAllMocks()
    document.querySelectorAll('.el-overlay, .el-dialog').forEach((node) => node.remove())
  })

  it('useLicenceFileActions：preview 与 download 均走 openProtectedFilePreview 且不携带 token', async () => {
    const spies = setupPlatformTestSpies()
    const { preview, download } = useLicenceFileActions()

    preview(101)
    await download(202)

    expect(spies.file.openProtectedFilePreview).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ fileId: 101, mode: 'preview' })
    )
    expect(spies.file.openProtectedFilePreview).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ fileId: 202, mode: 'download' })
    )
    const firstArg = spies.file.openProtectedFilePreview.mock.calls[0]?.[0]
    expect(firstArg && 'token' in firstArg).toBe(false)
  })

  it('LicenceHolderCards：非编辑态脱敏展示 idCard，编辑态输入框保持 B 栏原值直绑', async () => {
    const holderInfo = {
      idCard: '430102199001011234',
      ownerName: '张三',
      sex: '男',
      companyName: '甲公司',
      licenceNum: 1
    }
    const licenceList = [{ licenceId: 1, cateName: '建造师', licenceNo: 'A001' }]

    const readonlyWrapper = mount(LicenceHolderCards, {
      props: { holderInfo, licenceList, holderInfoEdit: false },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(readonlyWrapper.text()).toContain('430102********1234')
    expect(readonlyWrapper.text()).not.toContain('430102199001011234')
    readonlyWrapper.unmount()

    const editWrapper = mount(LicenceHolderCards, {
      props: { holderInfo, licenceList, holderInfoEdit: true },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const inputValues = editWrapper
      .findAll('input')
      .map((el) => (el.element as HTMLInputElement).value)
    expect(inputValues).toContain('430102199001011234')
    editWrapper.unmount()
  })

  it('LicenceHolderSelectDialog：弹窗内持证人身份证号默认脱敏', async () => {
    const wrapper = mount(LicenceHolderSelectDialog, {
      props: {
        modelValue: true,
        holders: [
          {
            idCard: '430102199001011234',
            ownerName: '张三',
            companyName: '甲公司',
            list: []
          }
        ]
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(document.body.textContent).toContain('430102********1234')
    expect(document.body.textContent).not.toContain('430102199001011234')
    wrapper.unmount()
  })

  it('LicenceAccountView & LicenceBillView：列表身份证号默认脱敏，账单搜索框 B 栏原值不受影响', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [] })
    vi.spyOn(licenceApi, 'pageLicenceAccountApi').mockResolvedValue({
      list: [{ licenceId: 1, ownerName: '张三', idCard: '430102199001011234' }],
      total: 1,
      pageNo: 1,
      pageSize: 10,
      pages: 1
    })
    vi.spyOn(licenceApi, 'pageLicenceBillApi').mockResolvedValue({
      list: [{ idCard: '430102199001011234', ownerName: '张三', totalAmount: 100 }],
      total: 1,
      pageNo: 1,
      pageSize: 10,
      pages: 1
    })

    const accWrapper = mount(LicenceAccountView, {
      global: { plugins: [ElementPlus, router] }
    })
    await flushPromises()
    expect(accWrapper.text()).toContain('430102********1234')
    expect(accWrapper.text()).not.toContain('430102199001011234')
    accWrapper.unmount()

    const billWrapper = mount(LicenceBillView, {
      global: { plugins: [ElementPlus, router] }
    })
    await flushPromises()
    expect(billWrapper.text()).toContain('430102********1234')
    expect(billWrapper.text()).not.toContain('430102199001011234')
    const idSearchInput = billWrapper.find('input[placeholder="身份证号"]')
    await idSearchInput.setValue('430102199001011234')
    expect((idSearchInput.element as HTMLInputElement).value).toBe('430102199001011234')
    billWrapper.unmount()
  })

  it('LicenceManageMaintainView & LicenceManageSearchView：个人证照列表展开详细信息后身份证号默认脱敏', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [] })
    vi.spyOn(licenceApi, 'getLicenceCateTreeApi').mockResolvedValue({
      cateId: 0,
      cateName: '全部',
      subCates: []
    })
    vi.spyOn(licenceApi, 'getLicenceCateByCompanyApi').mockResolvedValue({
      cateId: 0,
      cateName: '全部',
      subCates: []
    })
    vi.spyOn(licenceApi, 'getHolderByCompanyListApi').mockResolvedValue([])
    vi.spyOn(licenceApi, 'pageLicenceInfoApi').mockResolvedValue({
      list: [
        {
          licenceId: 11,
          ownerName: '张三',
          cateName: '建造师',
          idCard: '430102199001011234'
        }
      ],
      total: 1,
      pageNo: 1,
      pageSize: 10,
      pages: 1
    })

    for (const ViewComp of [LicenceManageMaintainView, LicenceManageSearchView]) {
      const wrapper = mount(ViewComp, { global: { plugins: [ElementPlus, router] } })
      await flushPromises()
      wrapper.findComponent({ name: 'ElRadioGroup' }).vm.$emit('change', 2)
      await flushPromises()
      const switchBtn = wrapper.findAll('button').find((b) => b.text().trim() === '切换视图')
      expect(switchBtn).toBeTruthy()
      await switchBtn?.trigger('click')
      await flushPromises()
      const detailBtn = wrapper.findAll('button').find((b) => b.text().trim() === '显示详细信息')
      expect(detailBtn).toBeTruthy()
      await detailBtn?.trigger('click')
      await flushPromises()

      expect(wrapper.text()).toContain('430102********1234')
      expect(wrapper.text()).not.toContain('430102199001011234')
      wrapper.unmount()
    }
  })

  it('licenceWarnPure：保留 isNonNegativeIntegerInput 字符串兼容语义与既有导出别名', () => {
    expect(isNonNegativeInteger).toBe(isNonNegativeIntegerInput)
    expect(isNonNegativeIntegerInput('0')).toBe(true)
    expect(isNonNegativeIntegerInput('30')).toBe(true)
    expect(isNonNegativeIntegerInput(0)).toBe(true)
    expect(isNonNegativeIntegerInput('')).toBe(false)
    expect(isNonNegativeIntegerInput('-1')).toBe(false)
  })
})
