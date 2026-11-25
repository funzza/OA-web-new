/**
 * T-0086 Slice B 专项单测（drp-material · SEC-036）：
 * - MaterialSuppliersView：非编辑态联系电话经 <OaSensitiveText type="phone"> 脱敏，
 *   进入行内编辑态后输入框保持原值直绑（B 栏绝对隔离）。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import * as drpApi from '@/api/drp-material'
import MaterialSuppliersView from '@/modules/drp-material/views/MaterialSuppliersView.vue'

describe('T-0086 drp-material 供应商只读联系电话脱敏与编辑态隔离', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('非编辑态脱敏展示 contractPhone，点编辑后输入框保持原值直绑', async () => {
    vi.spyOn(drpApi, 'pageMaterialSuppliersApi').mockResolvedValue({
      list: [
        {
          id: 1,
          companyName: '测试建材公司',
          contractName: '王经理',
          contractTitle: '经理',
          contractPhone: '13812345678'
        }
      ],
      total: 1,
      pageNum: 1,
      pageSize: 10,
      pages: 1
    })

    const wrapper = mount(MaterialSuppliersView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(wrapper.text()).toContain('138****5678')
    expect(wrapper.text()).not.toContain('13812345678')

    const editBtn = wrapper.findAll('button').find((btn) => btn.text().trim() === '编辑')
    expect(editBtn).toBeTruthy()
    await editBtn?.trigger('click')
    await flushPromises()

    const inputValues = wrapper.findAll('input').map((el) => (el.element as HTMLInputElement).value)
    expect(inputValues).toContain('13812345678')
    wrapper.unmount()
  })
})
