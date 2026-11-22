/**
 * W3-07A 分片 C（证照台账 licence 模块）专项回归测试
 * 覆盖：
 * 1. Carbon #173 阻断级安全修复：单条空主键/空串绝不误触发批量删除哨兵 0、绝不以 [""] 调用删除接口；
 *    批量删除过滤空串/空主键，空列表早退不调接口；
 * 2. P1-4 按钮层级澄空统一：绿/橙杂色清零、LicenceTypeSettingView 顶栏 7 实心蓝降噪；
 * 3. P2-4 LicenceManageMaintainView 常规列宽收敛校验。
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory, type Router } from 'vue-router'
import ElementPlus, { ElMessage, ElMessageBox, type MessageBoxData } from 'element-plus'
import * as licenceApi from '@/api/licence'
import { useLicenceMaintain } from '@/modules/licence/composables/useLicenceMaintain'
import LicenceManageMaintainView from '@/modules/licence/views/LicenceManageMaintainView.vue'
import LicenceManageSearchView from '@/modules/licence/views/LicenceManageSearchView.vue'
import LicenceManageEditView from '@/modules/licence/views/LicenceManageEditView.vue'
import LicenceTypeSettingView from '@/modules/licence/views/LicenceTypeSettingView.vue'
import LicenceBackWarnSetView from '@/modules/licence/views/LicenceBackWarnSetView.vue'
import LicenceAccountView from '@/modules/licence/views/LicenceAccountView.vue'
import LicenceBillView from '@/modules/licence/views/LicenceBillView.vue'
import LicenceStaticEditView from '@/modules/licence/views/LicenceStaticEditView.vue'
import LicenceStaticSearchView from '@/modules/licence/views/LicenceStaticSearchView.vue'
import LicenceHolderCards from '@/modules/licence/components/LicenceHolderCards.vue'

let router: Router

function page<T>(list: T[], total = list.length) {
  return { list, total, pageNo: 1, pageSize: 10, pages: 1 }
}

function findButton(wrapper: ReturnType<typeof mount>, text: string) {
  return wrapper.findAll('button').find((item) => item.text().trim() === text)
}

function mountOptions() {
  return {
    global: {
      plugins: [ElementPlus, router]
    }
  }
}

const CONFIRMED_BOX = { value: '', action: 'confirm' } as MessageBoxData

beforeEach(() => {
  vi.clearAllMocks()
  router = createRouter({ history: createMemoryHistory(), routes: [] })
  vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))
  vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({ close: vi.fn() }))
  vi.spyOn(ElMessage, 'error').mockImplementation(() => ({ close: vi.fn() }))
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue(CONFIRMED_BOX)
  vi.spyOn(licenceApi, 'getLicenceCateTreeApi').mockResolvedValue({
    cateId: 0,
    cateName: '证照类别',
    subCates: [{ cateId: 10, cateName: '建造师', licenceType: 1, isLeaf: 1, subCates: [] }]
  })
  vi.spyOn(licenceApi, 'getLicenceCateByCompanyApi').mockResolvedValue({
    cateId: 0,
    subCates: []
  })
  vi.spyOn(licenceApi, 'getHolderByCompanyListApi').mockResolvedValue([])
  vi.spyOn(licenceApi, 'listAttachsApi').mockResolvedValue([])
  vi.spyOn(licenceApi, 'pageCateCostApi').mockResolvedValue(page([]))
  vi.spyOn(licenceApi, 'pageLicenceInfoApi').mockResolvedValue(page([]))
  vi.spyOn(licenceApi, 'getLicenceByHolderApi').mockResolvedValue([])
  vi.spyOn(licenceApi, 'pageLicenceAccountApi').mockResolvedValue(page([]))
  vi.spyOn(licenceApi, 'pageLicenceBillApi').mockResolvedValue(page([]))
  vi.spyOn(licenceApi, 'getLicenceWarnInfoApi').mockResolvedValue({
    seqId: 1,
    inDays: 10,
    outDays: 20,
    days: 30
  })
})

describe('W3-07A Carbon #173：防空主键误触发批量删除与 [""] 空删回归', () => {
  it('单条删除传入 undefined / null / "" / 纯空格时早退告警，绝不误删已勾选记录且绝不调用删除接口', async () => {
    const deleteMock = vi.spyOn(licenceApi, 'deleteLicenceInfoApi').mockResolvedValue(undefined)
    const maintain = useLicenceMaintain()
    maintain.handleSelectionChange([{ licenceId: 101 }, { licenceId: 102 }])
    expect(maintain.selectedLicenceIds.value).toEqual([101, 102])

    for (const invalidId of [undefined, null, '', '   ']) {
      await maintain.handleDelete(invalidId)
    }
    // 持有人卡片单条删除空主键/空串同样绝不走 0 哨兵误删已勾选项
    maintain.handleCertificateDelete({ licenceId: undefined })
    maintain.handleCertificateDelete({ licenceId: '' })
    await flushPromises()

    expect(ElMessageBox.confirm).not.toHaveBeenCalled()
    expect(deleteMock).not.toHaveBeenCalled()
    expect(ElMessage.warning).toHaveBeenCalledWith(
      expect.objectContaining({ message: '缺少证照主键，无法删除' })
    )
    expect(maintain.selectedLicenceIds.value).toEqual([101, 102])
  })

  it('批量删除自动过滤空主键/空串，全空时早退不弹确认框；混合勾选仅提交有效主键', async () => {
    const deleteMock = vi.spyOn(licenceApi, 'deleteLicenceInfoApi').mockResolvedValue(undefined)
    const maintain = useLicenceMaintain()

    // 勾选全是空主键/Jackson null->"" 行
    maintain.handleSelectionChange([{ licenceId: undefined }, { licenceId: '' }])
    expect(maintain.selectedLicenceIds.value).toEqual([])
    // 即使状态被直接注入空串，批量删除仍会过滤并早退
    maintain.selectedLicenceIds.value = ['', '   ']
    await maintain.handleDelete(0)
    expect(ElMessageBox.confirm).not.toHaveBeenCalled()
    expect(deleteMock).not.toHaveBeenCalled()

    // 混合有效与空串主键时仅删除有效主键
    maintain.selectedLicenceIds.value = ['', 202, '   ', '303']
    await maintain.handleDelete(0)
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认要删除选中的数据?',
      '提示',
      expect.any(Object)
    )
    expect(deleteMock).toHaveBeenCalledTimes(1)
    expect(deleteMock).toHaveBeenCalledWith([202, '303'])
  })

  it('视图端回归：勾选有效行后点击无主键行/空串行「删除」绝不误删已勾选记录', async () => {
    vi.spyOn(licenceApi, 'pageLicenceInfoApi').mockResolvedValue(
      page([
        { licenceId: 101, professionalName: '正常证照', cateName: '建造师', licenceNo: 'N101' },
        { licenceId: undefined, professionalName: '缺失主键证照', cateName: '建造师' },
        { licenceId: '', professionalName: '空串主键证照', cateName: '建造师' }
      ])
    )
    const deleteMock = vi.spyOn(licenceApi, 'deleteLicenceInfoApi').mockResolvedValue(undefined)
    const wrapper = mount(LicenceManageMaintainView, mountOptions())
    await flushPromises()

    // 勾选第 1 行（licenceId=101）
    const checkboxes = wrapper.findAll('.el-table__body .el-checkbox__original')
    await checkboxes[0].trigger('change')
    await flushPromises()

    // 分别点击第 2 行（undefined）与第 3 行（""）的「删除」按钮
    const rowDeleteBtns = wrapper
      .findAll('.el-table__body button')
      .filter((btn) => btn.text().trim() === '删除')
    expect(rowDeleteBtns).toHaveLength(3)

    await rowDeleteBtns[1].trigger('click')
    await rowDeleteBtns[2].trigger('click')
    await flushPromises()

    expect(ElMessageBox.confirm).not.toHaveBeenCalled()
    expect(deleteMock).not.toHaveBeenCalled()
    expect(ElMessage.warning).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })
})

describe('W3-07A P1-4 & P2-4：证照模块按钮层级澄空统一与列宽收敛', () => {
  it('LicenceTypeSettingView 顶栏仅「添加顶级」为 primary、「删除」为 danger，其余 5 钮降级为默认次按钮', async () => {
    const wrapper = mount(LicenceTypeSettingView, mountOptions())
    await flushPromises()

    const toolbar = wrapper.find('.toolbar-actions')
    const btnOf = (label: string) =>
      toolbar.findAll('button').find((b) => b.text().trim() === label)!

    expect(btnOf('添加顶级').classes()).toContain('el-button--primary')
    expect(btnOf('删除').classes()).toContain('el-button--danger')
    for (const label of ['添加子级', '编辑', '全部展开', '全部折叠', '刷新']) {
      expect(btnOf(label).classes(), `${label} 不应再使用实心蓝 primary`).not.toContain(
        'el-button--primary'
      )
    }
    wrapper.unmount()
  })

  it('各业务视图与卡片清除杂色绿/橙按钮，行内附件与发起流程审批统一为 primary link', async () => {
    vi.spyOn(licenceApi, 'pageLicenceInfoApi').mockResolvedValue(
      page([{ licenceId: 1, professionalName: '营业执照', cateName: '营业执照', remark: '正常' }])
    )
    vi.spyOn(licenceApi, 'pageLicenceAccountApi').mockResolvedValue(
      page([{ licenceId: 1, cateName: '建造师', ownerName: '张三', isFree: 0, payMode: 0 }])
    )
    vi.spyOn(licenceApi, 'pageLicenceBillApi').mockResolvedValue(
      page([{ idCard: '11010519491231002X', ownerName: '张三', totalAmount: 100 }])
    )

    const maintain = mount(LicenceManageMaintainView, mountOptions())
    const search = mount(LicenceManageSearchView, mountOptions())
    const backWarn = mount(LicenceBackWarnSetView, mountOptions())
    const edit = mount(LicenceManageEditView, mountOptions())
    const account = mount(LicenceAccountView, mountOptions())
    const bill = mount(LicenceBillView, mountOptions())
    const staticEdit = mount(LicenceStaticEditView, mountOptions())
    const staticSearch = mount(LicenceStaticSearchView, mountOptions())
    const holderCards = mount(LicenceHolderCards, {
      ...mountOptions(),
      props: {
        holderInfo: {
          idCard: '11010519491231002X',
          ownerName: '张三',
          sex: '男',
          companyName: '甲公司',
          licenceNum: 1
        },
        licenceList: [{ licenceId: 1, cateName: '建造师' }]
      }
    })
    await flushPromises()

    for (const w of [
      maintain,
      search,
      backWarn,
      edit,
      account,
      bill,
      staticEdit,
      staticSearch,
      holderCards
    ]) {
      expect(w.findAll('button.el-button--success')).toHaveLength(0)
      expect(w.findAll('button.el-button--warning')).toHaveLength(0)
    }

    // 主操作为 primary
    expect(findButton(backWarn, '保存')!.classes()).toContain('el-button--primary')
    expect(findButton(maintain, '添加')!.classes()).toContain('el-button--primary')
    expect(findButton(edit, '添加')!.classes()).toContain('el-button--primary')
    expect(findButton(staticEdit, '添加')!.classes()).toContain('el-button--primary')
    expect(findButton(holderCards, '添加')!.classes()).toContain('el-button--primary')

    // 行内链接为 primary link
    const searchAttach = findButton(search, '附件')!
    expect(searchAttach.classes()).toContain('is-link')
    expect(searchAttach.classes()).toContain('el-button--primary')

    const maintainAttach = findButton(maintain, '附件')!
    expect(maintainAttach.classes()).toContain('is-link')
    expect(maintainAttach.classes()).toContain('el-button--primary')

    for (const w of [account, bill]) {
      const launchBtn = findButton(w, '发起流程审批')!
      expect(launchBtn.classes()).toContain('is-link')
      expect(launchBtn.classes()).toContain('el-button--primary')
    }

    // P2-4：公司证照维护表列宽收敛（oprate=148，isLend/dayFee/issuing/remark 紧凑不裁切备注列）
    const cols = maintain.findAllComponents({ name: 'ElTableColumn' })
    const byProp = (prop: string) => cols.find((c) => c.props('prop') === prop)
    expect(byProp('isLend')?.props('minWidth')).toBe(86)
    expect(byProp('dayFee')?.props('minWidth')).toBe(98)
    expect(byProp('issuing')?.props('minWidth')).toBe(105)
    expect(byProp('remark')?.props('minWidth')).toBe(88)
    expect(byProp('oprate')?.props('width')).toBe(148)

    for (const w of [
      maintain,
      search,
      backWarn,
      edit,
      account,
      bill,
      staticEdit,
      staticSearch,
      holderCards
    ]) {
      w.unmount()
    }
  })
})
