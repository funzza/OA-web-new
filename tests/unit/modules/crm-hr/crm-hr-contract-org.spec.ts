/**
 * T-0064 Slice B 定向单测：合同模板/种类、员工合同、职务、岗位、员工状态
 * 覆盖：左右栏联动与批量勾选校验（enable/disable/delete 语义）、员工合同起止日期
 * 校验与 toTimestamp 空串行为、编辑弹窗 createInitialForm() 全字段重置（含上一条
 * 记录主键不残留与 Jackson2Object 空串防御）、LI-099 员工状态 state 透传。
 * 一律离线 mock，严禁依赖后端或网络。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus, { ElMessage, ElMessageBox, type MessageBoxData } from 'element-plus'
import * as hrApi from '@/api/crm/hr'
import * as sysDictApi from '@/api/sys/dict'
import type { PageResult } from '@/types/api'
import { useContractTemplate } from '@/modules/crm-hr/composables/useContractTemplate'
import { useStaffContract } from '@/modules/crm-hr/composables/useStaffContract'
import { useDutyManage } from '@/modules/crm-hr/composables/useDutyManage'
import { useStationManage } from '@/modules/crm-hr/composables/useStationManage'
import { useStaffState } from '@/modules/crm-hr/composables/useStaffState'
import { toTimestamp, validateDateRange } from '@/modules/crm-hr/composables/crmHrPure'
import PostCateEditDialog from '@/modules/crm-hr/components/PostCateEditDialog.vue'
import PostEditDialog from '@/modules/crm-hr/components/PostEditDialog.vue'
import StationEditDialog from '@/modules/crm-hr/components/StationEditDialog.vue'
import StaffStateEditDialog from '@/modules/crm-hr/components/StaffStateEditDialog.vue'

/**
 * 模拟用户点击确认
 * 说明：element-plus 的 MessageBoxData 为对象与字符串字面量的交集类型（无字面量可直配），
 * 此处按“目标类型可赋值给源类型”的方向做单步断言，零 unknown/never 中转
 */
const CONFIRMED_BOX = { value: '', action: 'confirm' } as MessageBoxData

/** 分页响应桩（对齐 PageResult 契约：list/total/pageSize/pages/pageNo） */
function pageStub<T>(list: T[]): PageResult<T> {
  return { list, total: list.length, pages: 1, pageSize: 10, pageNo: 1 }
}

/**
 * 点击标准弹窗确定按钮并冲刷微任务
 * OaDialog 默认 append-to-body，弹窗 DOM 挂载在 document.body（attachTo 仅挂载组件根节点）
 */
async function clickConfirm() {
  const btn = document.body.querySelector('.confirm-btn') as HTMLButtonElement | null
  expect(btn).not.toBeNull()
  btn?.click()
  await flushPromises()
}

describe('T-0064 Slice B：合同模板/种类左右栏联动与批量勾选校验', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(ElMessage, 'warning')
    vi.spyOn(ElMessage, 'success')
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue(CONFIRMED_BOX)
    vi.spyOn(sysDictApi, 'getCustomDictValByKeyCodeApi').mockResolvedValue([])
    vi.spyOn(hrApi, 'pageContractTplApi').mockResolvedValue(pageStub([]))
    vi.spyOn(hrApi, 'listContractCateApi').mockResolvedValue([])
  })

  it('init 拉取左栏模板；未选中模板时右栏按空 tplId 查询', async () => {
    const cate = useContractTemplate()
    await cate.init()
    expect(hrApi.pageContractTplApi).toHaveBeenCalledTimes(1)
    expect(hrApi.listContractCateApi).toHaveBeenCalledWith({ tplId: '' })
  })

  it('左栏行点击设选中模板并联动右栏种类（LI-094：判空基于真实 tplId）', async () => {
    const cate = useContractTemplate()
    await cate.handleTplRowClick({ tplId: 77, tplName: '模板甲' })
    expect(cate.selectedTpl.value?.tplId).toBe(77)
    expect(hrApi.listContractCateApi).toHaveBeenCalledWith({ tplId: 77 })

    // 重复点击同一行不重复拉取
    await cate.handleTplRowClick({ tplId: 77, tplName: '模板甲' })
    expect(hrApi.listContractCateApi).toHaveBeenCalledTimes(1)
  })

  it('未选模板时添加种类被拦截（按钮禁用 + 文案双重保护）', () => {
    const cate = useContractTemplate()
    cate.handleCateAdd()
    expect(cate.cateDialogVisible.value).toBe(false)
    expect(ElMessage.warning).toHaveBeenCalledWith('请选择合同模板！')
  })

  it('模板批量：启用要求 state==0、停用要求 state==1、删除不校验 state', async () => {
    vi.spyOn(hrApi, 'enableContractTplBatchApi').mockResolvedValue(undefined)
    vi.spyOn(hrApi, 'disableContractTplBatchApi').mockResolvedValue(undefined)
    vi.spyOn(hrApi, 'deleteContractTplBatchApi').mockResolvedValue(undefined)
    const cate = useContractTemplate()
    cate.selectedTplRows.value = [
      { tplId: 1, state: 1 },
      { tplId: 2, state: 1 }
    ]
    await cate.handleTplBatch('enable')
    expect(ElMessage.warning).toHaveBeenCalledWith('不能启用已经启用的信息！')
    expect(hrApi.enableContractTplBatchApi).not.toHaveBeenCalled()

    await cate.handleTplBatch('disable')
    expect(hrApi.disableContractTplBatchApi).toHaveBeenCalledWith([1, 2])
    expect(cate.selectedTplRows.value).toEqual([])

    cate.selectedTplRows.value = [
      { tplId: 3, state: 1 },
      { tplId: 4, state: 0 }
    ]
    await cate.handleTplBatch('delete')
    expect(hrApi.deleteContractTplBatchApi).toHaveBeenCalledWith([3, 4])
  })

  it('种类批量删除：空选拦截；选中后按 contractCateId 提交并清空勾选', async () => {
    const batchSpy = vi.spyOn(hrApi, 'deleteContractCateBatchApi').mockResolvedValue(undefined)
    const cate = useContractTemplate()
    cate.selectedCateRows.value = []
    await cate.handleCateBatchDelete()
    expect(ElMessage.warning).toHaveBeenCalledWith('请选择需要操作的信息！')
    expect(batchSpy).not.toHaveBeenCalled()

    cate.selectedCateRows.value = [{ contractCateId: 9 }, { contractCateId: '' }]
    await cate.handleCateBatchDelete()
    expect(batchSpy).toHaveBeenCalledWith([9])
    expect(cate.selectedCateRows.value).toEqual([])
  })
})

describe('T-0064 Slice B：员工合同起止日期校验与时间戳转换', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(ElMessage, 'success')
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue(CONFIRMED_BOX)
  })

  it('toTimestamp 对空串/null/undefined 返回空串而非 0（Jackson2Object 防御）', () => {
    expect(toTimestamp('')).toBe('')
    expect(toTimestamp(null)).toBe('')
    expect(toTimestamp(undefined)).toBe('')
    expect(toTimestamp('2024-01-02')).toBe(new Date('2024/01/02').getTime())
    expect(toTimestamp(1717171200000)).toBe(1717171200000)
  })

  it('起止日期先后校验：开始晚于结束时报旧文案；任一侧为空不校验', () => {
    expect(validateDateRange('2024-05-01', '2024-04-01')).toEqual({
      isOk: false,
      error: '开始日期不能大于结束日期！'
    })
    expect(validateDateRange('2024-04-01', '2024-05-01').isOk).toBe(true)
    expect(validateDateRange('', '2024-05-01').isOk).toBe(true)
    expect(validateDateRange('2024-04-01', '').isOk).toBe(true)
  })

  it('保存按主键空判定走新增/修改；删除显式传行主键（LI-094 + staffContactId 拼写保真）', async () => {
    const saveSpy = vi.spyOn(hrApi, 'saveStaffContractApi').mockResolvedValue(undefined)
    const updateSpy = vi.spyOn(hrApi, 'updateStaffContractApi').mockResolvedValue(undefined)
    const deleteSpy = vi.spyOn(hrApi, 'deleteStaffContractApi').mockResolvedValue(undefined)
    const attachSpy = vi
      .spyOn(hrApi, 'getStaffContractAttachApi')
      .mockResolvedValue([{ fileId: 5, fileName: '合同.pdf', filePath: 'a/b.pdf' }])
    vi.spyOn(hrApi, 'pageStaffContractApi').mockResolvedValue(pageStub([]))
    const c = useStaffContract()

    await c.handleSubmit({ staffContractId: '', staffName: '张三' })
    expect(saveSpy).toHaveBeenCalledTimes(1)
    expect(updateSpy).not.toHaveBeenCalled()

    await c.handleSubmit({ staffContractId: 12, staffName: '张三' })
    expect(updateSpy).toHaveBeenCalledTimes(1)

    const attachs = await c.loadAttachments(12)
    expect(attachSpy).toHaveBeenCalledWith({ staffContractId: 12 })
    expect(attachs).toEqual([{ fileId: 5, fileName: '合同.pdf', filePath: 'a/b.pdf' }])

    await c.handleDelete({ staffContractId: 12 })
    expect(deleteSpy).toHaveBeenCalledWith(12)
  })
})

describe('T-0064 Slice B：职务/岗位/员工状态 composable 批量语义', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(ElMessage, 'warning')
    vi.spyOn(ElMessage, 'success')
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue(CONFIRMED_BOX)
  })

  it('职务左栏行点击驱动右栏查询与新增归属；批量删除刷新双栏', async () => {
    vi.spyOn(hrApi, 'pagePostCateApi').mockResolvedValue(pageStub([]))
    vi.spyOn(hrApi, 'pagePostApi').mockResolvedValue(pageStub([]))
    vi.spyOn(hrApi, 'deletePostCateBatchApi').mockResolvedValue(undefined)
    vi.spyOn(hrApi, 'addPostApi').mockResolvedValue(undefined)
    const d = useDutyManage()
    await d.init()

    await d.handleCateRowClick({ postCateId: 66 })
    expect(d.postQuery.postCateId).toBe(66)

    d.selectedCateRows.value = [{ postCateId: 66 }]
    await d.handleCateBatchDelete()
    expect(hrApi.deletePostCateBatchApi).toHaveBeenCalledWith([66])

    d.selectedCate.value = { postCateId: 66 }
    await d.handlePostSubmit({ postId: '', shortName: '职务甲', fullName: '甲', sort: 1 })
    expect(hrApi.addPostApi).toHaveBeenCalledWith(
      expect.objectContaining({ postCateId: 66, shortName: '职务甲' })
    )
  })

  it('职务右栏批量删除保真旧文案「您确认删除用户吗？」并按 postId 提交（LI-099）', async () => {
    vi.spyOn(hrApi, 'pagePostApi').mockResolvedValue(pageStub([]))
    const deleteSpy = vi.spyOn(hrApi, 'deletePostApi').mockResolvedValue(undefined)
    const d = useDutyManage()
    d.selectedPostRows.value = [
      { postId: 1, state: 0 },
      { postId: 2, state: 1 }
    ]
    await d.handlePostBatchDelete()
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认删除用户吗？',
      '提示',
      expect.anything()
    )
    expect(deleteSpy).toHaveBeenCalledWith([1, 2])
  })

  it('岗位批量：stationId 空选拦截、启用/停用 state 语义与删除保持当前页', async () => {
    vi.spyOn(hrApi, 'pageStationApi').mockResolvedValue(pageStub([]))
    vi.spyOn(hrApi, 'pagePostApi').mockResolvedValue(pageStub([{ postId: 8, shortName: '职务甲' }]))
    vi.spyOn(hrApi, 'deleteStationBatchApi').mockResolvedValue(undefined)
    vi.spyOn(hrApi, 'enableStationBatchApi').mockResolvedValue(undefined)
    const s = useStationManage()
    await s.init()
    expect(s.dutyList.value).toEqual([{ value: 8, label: '职务甲' }])

    s.query.pageNo = 3
    s.selectedRows.value = []
    await s.handleBatch('delete')
    expect(ElMessage.warning).toHaveBeenCalledWith('请选择需要操作的信息！')

    s.selectedRows.value = [
      { stationId: 21, state: 0 },
      { stationId: 22, state: 0 }
    ]
    await s.handleBatch('enable')
    expect(hrApi.enableStationBatchApi).toHaveBeenCalledWith([21, 22])

    s.selectedRows.value = [{ stationId: 23, state: 1 }]
    await s.handleBatch('delete')
    expect(hrApi.deleteStationBatchApi).toHaveBeenCalledWith([23])
    // 旧 Post.vue:357-361 批量删除不重置 pageNo
    expect(s.query.pageNo).toBe(3)
  })

  it('员工状态批量：stateId 提取、启用语义与保存主键判定', async () => {
    vi.spyOn(hrApi, 'pageStaffStateApi').mockResolvedValue(pageStub([]))
    vi.spyOn(hrApi, 'enableStaffStateBatchApi').mockResolvedValue(undefined)
    vi.spyOn(hrApi, 'addStaffStateApi').mockResolvedValue(undefined)
    const c = useStaffState()
    await c.loadData()

    c.selectedRows.value = [
      { stateId: 31, state: 0 },
      { stateId: '', state: 0 }
    ]
    await c.handleBatch('enable')
    expect(hrApi.enableStaffStateBatchApi).toHaveBeenCalledWith([31])

    await c.handleSubmit({ stateId: '', stateName: '试用', state: 1, isDisable: 0, sort: 0 })
    expect(hrApi.addStaffStateApi).toHaveBeenCalledTimes(1)
  })
})

describe('T-0064 Slice B：编辑弹窗 createInitialForm() 全字段重置（LI-094 / 铁律5）', () => {
  let container: HTMLDivElement

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    vi.restoreAllMocks()
    vi.spyOn(ElMessage, 'warning')
  })

  afterEach(() => {
    container.remove()
  })

  it('职务类型弹窗：编辑回填后重开新增不再残留上一条主键，且 sort 空串不变 0', async () => {
    const wrapper = mount(PostCateEditDialog, {
      props: {
        modelValue: true,
        editingRow: { postCateId: 111, shortName: '甲', fullName: '甲类', sort: 5 }
      },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await clickConfirm()
    expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({ postCateId: 111, sort: 5 })

    // 关闭后以新增态重开：全量重置 → 必填缺失 → 不提交（主键/名称/排序均不残留）
    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ modelValue: true, editingRow: null })
    await flushPromises()
    await clickConfirm()
    expect(wrapper.emitted('submit')?.length).toBe(1)
    expect(ElMessage.warning).toHaveBeenCalledWith('请完整填写必填项')

    // Jackson2Object 空串防御：后端 null 序列化为 '' 时 sort 回落默认 10 而非 0
    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({
      modelValue: true,
      editingRow: { postCateId: 222, shortName: '乙', fullName: '乙类', sort: '' }
    })
    await flushPromises()
    await clickConfirm()
    expect(wrapper.emitted('submit')?.[1]?.[0]).toMatchObject({ postCateId: 222, sort: 10 })
    wrapper.unmount()
  })

  it('职务弹窗：重开编辑切换记录时主键与排序整体切换无串台', async () => {
    const wrapper = mount(PostEditDialog, {
      props: {
        modelValue: true,
        editingRow: { postId: 501, shortName: '甲', fullName: '甲职', sort: 3 }
      },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await clickConfirm()
    expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({ postId: 501, sort: 3 })

    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({
      modelValue: true,
      editingRow: { postId: 502, shortName: '乙', fullName: '乙职', sort: '' }
    })
    await flushPromises()
    await clickConfirm()
    expect(wrapper.emitted('submit')?.[1]?.[0]).toMatchObject({ postId: 502, sort: 10 })
    wrapper.unmount()
  })

  it('岗位弹窗：新增重开全字段重置（职务/主键/类别不残留），编辑回填 type 原样', async () => {
    const wrapper = mount(StationEditDialog, {
      props: {
        modelValue: true,
        dutyList: [{ value: 9, label: '职务甲' }],
        editingRow: {
          stationId: 701,
          postId: 9,
          shortName: '甲岗',
          fullName: '甲岗位',
          sort: 2,
          type: 1,
          stationDuty: '职责',
          qualifications: '资格',
          remark: '备注'
        }
      },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await clickConfirm()
    expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({
      stationId: 701,
      postId: 9,
      type: 1,
      sort: 2
    })

    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ modelValue: true, editingRow: null })
    await flushPromises()
    await clickConfirm()
    expect(wrapper.emitted('submit')?.length).toBe(1)
    expect(ElMessage.warning).toHaveBeenCalledWith('请完整填写必填项（职务必须选择）')
    wrapper.unmount()
  })

  it('员工状态弹窗：LI-099 保存 state/isDisable 布尔转 1/0 原样透传，sort 空串回落 0', async () => {
    const wrapper = mount(StaffStateEditDialog, {
      props: {
        modelValue: true,
        editingRow: {
          stateId: 801,
          stateName: '在职',
          sort: '4',
          remark: '备注',
          state: 1,
          isDisable: 0
        }
      },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await clickConfirm()
    expect(wrapper.emitted('submit')?.[0]?.[0]).toEqual({
      stateId: 801,
      entId: '',
      stateName: '在职',
      state: 1,
      isDisable: 0,
      remark: '备注',
      sort: 4
    })

    // 重开新增：开关回落默认（state 开、isDisable 关）且主键不残留 → 必填缺失不提交
    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ modelValue: true, editingRow: null })
    await flushPromises()
    await clickConfirm()
    expect(wrapper.emitted('submit')?.length).toBe(1)
    expect(ElMessage.warning).toHaveBeenCalledWith('请完整填写必填项')

    // 停用态记录回填：state 0→false、isDisable 1→true；sort 空串→0（Number('') 防护）
    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({
      modelValue: true,
      editingRow: { stateId: 802, stateName: '离职', sort: '', remark: '', state: 0, isDisable: 1 }
    })
    await flushPromises()
    await clickConfirm()
    expect(wrapper.emitted('submit')?.[1]?.[0]).toMatchObject({
      stateId: 802,
      state: 0,
      isDisable: 1,
      sort: 0
    })
    wrapper.unmount()
  })
})
