/**
 * T-0086 Slice B 专项单测（management · SEC-036）：
 * - ParkingFeeStatSection：只读表格 ContactsPhone 列经 <OaSensitiveText type="phone"> 脱敏，
 *   编辑弹窗内输入框保持原值直绑（B 栏绝对隔离）。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import * as managementApi from '@/api/management'
import ParkingFeeStatSection from '@/modules/management/components/ParkingFeeStatSection.vue'

describe('T-0086 management 停车费统计只读联系电话脱敏与编辑态隔离', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    document.querySelectorAll('.el-overlay, .el-dialog').forEach((node) => node.remove())
  })

  afterEach(() => {
    vi.restoreAllMocks()
    document.querySelectorAll('.el-overlay, .el-dialog').forEach((node) => node.remove())
  })

  it('表格列脱敏展示 ContactsPhone，编辑弹窗输入框保持原始手机号', async () => {
    vi.spyOn(managementApi, 'selectParkingFeeStatApi').mockResolvedValue({
      data: [
        {
          serialNumber: '1',
          UnitName: '甲公司',
          ContactsPhone: '13912345678'
        }
      ],
      total: 1,
      pages: 1
    })

    const wrapper = mount(ParkingFeeStatSection, {
      props: { projectId: 'P-1001', isScan: false },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(wrapper.text()).toContain('139****5678')
    expect(wrapper.text()).not.toContain('13912345678')

    const editBtn = wrapper
      .findAll('.el-table__row button')
      .find((btn) => btn.text().trim() === '编辑')
    expect(editBtn).toBeTruthy()
    await editBtn?.trigger('click')
    await flushPromises()

    const bodyInputValues = Array.from(
      document.body.querySelectorAll<HTMLInputElement>('input')
    ).map((el) => el.value)
    expect(bodyInputValues).toContain('13912345678')
    wrapper.unmount()
  })
})
