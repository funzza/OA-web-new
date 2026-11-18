/**
 * T-0064 [FAIL] 返工分片 R2：合同/职务/岗位侧缺陷回归（Slice-R2）
 * 覆盖：
 * ① P1-① StaffContractEditDialog：contractType 编辑回填归一为数字，下拉选中文本为
 *    「劳动合同」而非裸编码，提交载荷 contractType 为数字 1，新增态下拉为空；
 * ② P1-② ContractCateEditDialog：isJoin 新增默认选中「是」、编辑回填 0 选中「否」、
 *    提交 isJoin 恒为数字 1/0；
 * ③ 同构失配 ContractTplEditDialog：tplType 编辑回填与字典选项两侧归一为数字后命中；
 * ④ P1-⑤② ContractTplPanel / PostCatePanel：行内按钮不冒泡触发 @row-click（含反证）；
 * ⑤ P1-⑤④ CrmStaffContractView：附件异步竞态守卫（慢响应负对照 + 不关闭正对照）。
 * 一律离线 mock，严禁依赖后端或网络。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus, { ElMessage } from 'element-plus'
import * as hrApi from '@/api/crm/hr'
import type { PageResult } from '@/types/api'
import type { StaffContractAttachItem, StaffContractItem } from '@/api/crm/hr'
import StaffContractEditDialog from '@/modules/crm-hr/components/StaffContractEditDialog.vue'
import ContractCateEditDialog from '@/modules/crm-hr/components/ContractCateEditDialog.vue'
import ContractTplEditDialog from '@/modules/crm-hr/components/ContractTplEditDialog.vue'
import ContractTplPanel from '@/modules/crm-hr/components/ContractTplPanel.vue'
import PostCatePanel from '@/modules/crm-hr/components/PostCatePanel.vue'
import CrmStaffContractView from '@/modules/crm-hr/views/CrmStaffContractView.vue'

/** 分页响应桩（对齐 PageResult 契约：list/total/pageSize/pages/pageNo） */
function pageStub<T>(list: T[]): PageResult<T> {
  return { list, total: list.length, pages: 1, pageSize: 10, pageNo: 1 }
}

/** 点击标准弹窗确定按钮并冲刷微任务（OaDialog 挂 document.body，故查 body） */
async function clickConfirm() {
  const btn = document.body.querySelector('.confirm-btn') as HTMLButtonElement | null
  expect(btn).not.toBeNull()
  btn?.click()
  await flushPromises()
}

/** 等待弹窗离场过渡结束（destroyOnClose 后旧节点才移除，避免新旧弹窗节点串台） */
async function waitDialogLeave() {
  await flushPromises()
  await new Promise((resolve) => setTimeout(resolve, 60))
}

/** 原生输入框赋值并派发 input 事件（走 el-input 的 @input 链路） */
async function setBodyInput(selector: string, value: string) {
  const input = document.body.querySelector(selector) as HTMLInputElement | null
  expect(input).not.toBeNull()
  if (input) {
    input.value = value
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }
  await flushPromises()
}

/**
 * 展开弹窗内唯一下拉并读取选中态文本
 * el-select 选项挂弹出层：未展开时选项不注册、selectedLabel 回落为原始值（旧缺陷形态），
 * 故必须先点击 wrapper 展开下拉，再读占位元素文本
 */
async function readSelectLabel(): Promise<string> {
  const trigger = document.body.querySelector(
    '.el-dialog__body .el-select__wrapper'
  ) as HTMLElement | null
  expect(trigger).not.toBeNull()
  trigger?.click()
  await flushPromises()
  const label = document.body.querySelector('.el-dialog__body .el-select__placeholder')
  return (label?.textContent ?? '').trim()
}

/** 合同 A（后端 StmStaffContract 行；contractType 列为 VARCHAR） */
const contractA: StaffContractItem = {
  staffContractId: 12,
  staffId: 7,
  staffName: '张三',
  orgId: 3,
  orgName: '研发部',
  contractType: 1,
  startDate: '2024-01-01',
  endDate: '2025-01-01',
  remark: ''
}

describe('P1-① 员工合同弹窗：contractType 归一为数字后下拉命中中文标签', () => {
  let container: HTMLDivElement

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    vi.restoreAllMocks()
    vi.spyOn(ElMessage, 'warning')
  })

  afterEach(() => {
    container.remove()
    // 清掉 teleport 到 body 的弹窗残留，杜绝用例间相互命中
    document.body.innerHTML = ''
  })

  it('编辑回填 contractType "1" → 选中「劳动合同」；提交 contractType 为数字 1', async () => {
    const wrapper = mount(StaffContractEditDialog, {
      props: { modelValue: true, editingRow: { ...contractA, contractType: '1' } },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 后端 VARCHAR 列返回 "1"（StmStaffContract.java:45），选项值为数字 1；
    // 归一前 el-select 按 === 失配、回落显裸编码，归一后命中「劳动合同」
    const label = await readSelectLabel()
    expect(label).toBe('劳动合同')

    await clickConfirm()
    expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({
      staffContractId: 12,
      contractType: 1
    })
    wrapper.unmount()
  })

  it('新增态下拉为空（显示占位符「请选择合同类型」）', async () => {
    const wrapper = mount(StaffContractEditDialog, {
      props: { modelValue: true, editingRow: null },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(await readSelectLabel()).toBe('请选择合同类型')
    wrapper.unmount()
  })
})

describe('P1-② 合同种类弹窗：isJoin 新增默认「是」、编辑回填数字命中「否」', () => {
  let container: HTMLDivElement

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    vi.restoreAllMocks()
    vi.spyOn(ElMessage, 'warning')
  })

  afterEach(() => {
    container.remove()
    document.body.innerHTML = ''
  })

  it('新增态默认选中「是」并提交数字 1；编辑回填 isJoin 0 选中「否」并提交数字 0', async () => {
    const wrapper = mount(ContractCateEditDialog, {
      props: { modelValue: true, editingRow: null, selectedTplId: '' },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(await readSelectLabel()).toBe('是')

    // 补齐种类名称后提交：新增态 isJoin 为数字 1
    await setBodyInput('.el-dialog__body input', '入职合同甲')
    await clickConfirm()
    expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({ isJoin: 1, contractCateId: '' })

    // 编辑态：后端 is_join 为 Integer 列（DefStaffContractCate.java:37），回灌数字 0
    await wrapper.setProps({ modelValue: false })
    await waitDialogLeave()
    await wrapper.setProps({
      modelValue: true,
      editingRow: {
        contractCateId: 9,
        tplId: 5,
        cateName: '返聘协议',
        isJoin: 0,
        remindDay: 3
      }
    })
    await flushPromises()
    expect(await readSelectLabel()).toBe('否')
    await clickConfirm()
    expect(wrapper.emitted('submit')?.[1]?.[0]).toMatchObject({
      contractCateId: 9,
      isJoin: 0
    })
    wrapper.unmount()
  })
})

describe('同构失配：合同模板弹窗 tplType 回填与字典选项两侧归一为数字', () => {
  let container: HTMLDivElement

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    vi.restoreAllMocks()
    vi.spyOn(ElMessage, 'warning')
  })

  afterEach(() => {
    container.remove()
    document.body.innerHTML = ''
  })

  it('编辑回填 tplType "2" + 字典选项 value "2" → 选中「类型乙」；提交 tplType 为数字 2', async () => {
    const wrapper = mount(ContractTplEditDialog, {
      props: {
        modelValue: true,
        editingRow: {
          tplId: 3,
          tplName: '模板甲',
          tplType: '2',
          tplFileId: 8,
          fileName: '模板甲.pdf',
          filePath: 'tpl/3.pdf',
          state: 1
        },
        tplTypeOptions: [{ value: '2', label: '类型乙' }]
      },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 后端 tpl_type 为 Integer（DefStaffContractTpl.java:31），字典 keyValue 可能为字符串
    // （旧 Contract.vue:95 裸用 item.keyValue）；仅一侧归一仍失配，两侧统一为数字 2 才命中
    expect(await readSelectLabel()).toBe('类型乙')

    await clickConfirm()
    expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({ tplId: 3, tplType: 2 })

    // 重开新增态：下拉为空
    await wrapper.setProps({ modelValue: false })
    await waitDialogLeave()
    await wrapper.setProps({ modelValue: true, editingRow: null })
    await flushPromises()
    expect(await readSelectLabel()).toBe('请选择模板类型')
    wrapper.unmount()
  })
})

describe('P1-⑤② 合同模板/职务类型面板：行内按钮不冒泡触发 row-click', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('ContractTplPanel：编辑/删除/停用/启用仅触发自身 emit，行区域仍触发 row-click', async () => {
    const wrapper = mount(ContractTplPanel, {
      props: {
        loading: false,
        list: [
          {
            tplId: 1,
            tplName: '模板甲',
            tplTypeName: '类型甲',
            state: 1,
            filePath: '',
            fileName: ''
          },
          {
            tplId: 2,
            tplName: '模板乙',
            tplTypeName: '类型乙',
            state: '0',
            filePath: '',
            fileName: ''
          }
        ],
        total: 2,
        pageNo: 1,
        pageSize: 10,
        selectedTplId: 1,
        selectedRows: []
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 行内共 6 个按钮：行1 编辑/删除/停用，行2 编辑/删除/启用
    const buttons = wrapper.findAll('.el-table__row .el-button')
    expect(buttons).toHaveLength(6)
    await buttons[0].trigger('click')
    await buttons[1].trigger('click')
    await buttons[2].trigger('click')
    await buttons[5].trigger('click')
    await flushPromises()

    expect(wrapper.emitted('edit')?.[0]?.[0]).toMatchObject({ tplId: 1 })
    expect(wrapper.emitted('delete')?.[0]?.[0]).toMatchObject({ tplId: 1 })
    expect(wrapper.emitted('disable')?.[0]?.[0]).toMatchObject({ tplId: 1 })
    expect(wrapper.emitted('enable')?.[0]?.[0]).toMatchObject({ tplId: 2 })
    // @click.stop 阻断冒泡：表格 @row-click 未被触发
    expect(wrapper.emitted('row-click')).toBeUndefined()

    // 反证：点击行内非按钮单元格仍冒泡触发 row-click（证明接线未被删掉了事）
    await wrapper.findAll('.el-table__row td')[1].trigger('click')
    await flushPromises()
    expect(wrapper.emitted('row-click')).toHaveLength(1)
    wrapper.unmount()
  })

  it('PostCatePanel：编辑/删除仅触发自身 emit，行区域仍触发 row-click', async () => {
    const wrapper = mount(PostCatePanel, {
      props: {
        loading: false,
        list: [{ postCateId: 5, shortName: '甲', fullName: '甲类', sort: 1 }],
        total: 1,
        pageNo: 1,
        pageSize: 10,
        selectedCateId: 5,
        selectedRows: []
      },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const buttons = wrapper.findAll('.el-table__row .el-button')
    expect(buttons).toHaveLength(2)
    await buttons[0].trigger('click')
    await buttons[1].trigger('click')
    await flushPromises()
    expect(wrapper.emitted('edit')?.[0]?.[0]).toMatchObject({ postCateId: 5 })
    expect(wrapper.emitted('delete')?.[0]?.[0]).toMatchObject({ postCateId: 5 })
    expect(wrapper.emitted('row-click')).toBeUndefined()

    // 反证：点击行内非按钮单元格仍冒泡触发 row-click
    await wrapper.findAll('.el-table__row td')[1].trigger('click')
    await flushPromises()
    expect(wrapper.emitted('row-click')).toHaveLength(1)
    wrapper.unmount()
  })
})

describe('P1-⑤④ 员工合同页：附件异步竞态守卫', () => {
  let container: HTMLDivElement
  let pendingAttach: { resolve: (items: StaffContractAttachItem[]) => void } | null = null

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    vi.restoreAllMocks()
    vi.spyOn(ElMessage, 'success')
    vi.spyOn(ElMessage, 'warning')
    vi.spyOn(hrApi, 'pageStaffContractApi').mockResolvedValue(pageStub([contractA]))
    vi.spyOn(hrApi, 'getStaffContractAttachApi').mockImplementation(
      () =>
        new Promise<StaffContractAttachItem[]>((resolve) => {
          pendingAttach = { resolve }
        })
    )
  })

  afterEach(() => {
    container.remove()
    document.body.innerHTML = ''
  })

  it('慢响应返回前已关闭并改新增态重开：旧附件不得灌入；不关闭则正常装载', async () => {
    const wrapper = mount(CrmStaffContractView, {
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 触发编辑合同 A：弹窗打开并发出 load-attachments（附件请求挂起未 resolve）
    await wrapper.findAll('.el-table__row .el-button')[0].trigger('click')
    await flushPromises()
    const dialog = wrapper.findComponent(StaffContractEditDialog)
    expect(dialog.emitted('load-attachments')?.[0]?.[0]).toBe(12)
    expect(pendingAttach).not.toBeNull()

    // 在 deferred resolve 之前关闭弹窗，并以新增态重开
    ;(document.body.querySelector('.cancel-btn') as HTMLButtonElement).click()
    await waitDialogLeave()
    const addBtn = wrapper.findAll('.el-button').find((btn) => btn.text() === '添加')
    expect(addBtn).toBeTruthy()
    await addBtn?.trigger('click')
    await flushPromises()

    // 慢响应返回：竞态守卫拦截（editingRow 已置空），旧合同附件不得出现
    pendingAttach?.resolve([{ fileId: 9, fileName: '合同A.pdf', filePath: 'a.pdf' }])
    await flushPromises()
    expect(document.body.textContent).not.toContain('合同A.pdf')

    // 正对照：关闭后重新编辑合同 A，未关闭时 resolve → 附件正常装载进弹窗
    ;(document.body.querySelector('.cancel-btn') as HTMLButtonElement).click()
    await waitDialogLeave()
    await wrapper.findAll('.el-table__row .el-button')[0].trigger('click')
    await flushPromises()
    expect(
      wrapper.findComponent(StaffContractEditDialog).emitted('load-attachments')?.[0]?.[0]
    ).toBe(12)
    pendingAttach?.resolve([{ fileId: 9, fileName: '合同A.pdf', filePath: 'a.pdf' }])
    await flushPromises()
    expect(document.body.textContent).toContain('合同A.pdf')
    wrapper.unmount()
  })
})
