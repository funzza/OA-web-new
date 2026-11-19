/**
 * BankAccountDialog 弹窗单元测试（T-0070 返工 A-3 补强）
 * 覆盖：createInitialForm 对 accountId 空串归一为 null、弹窗重开（切换 account）全字段重置
 * 与 staffPickerVisible 重置、无上一记录残留。全部接口经 vi.spyOn mock（D19）。
 * 弹窗经 OaDialog 默认挂载至 document.body，弹窗内容面向 document.body 查询/驱动。
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus, { ElMessage } from 'element-plus'
import * as financialApi from '@/api/financial'
import BankAccountDialog from '@/modules/financial/components/BankAccountDialog.vue'

/** 当前用例活动挂载实例（afterEach 兜底 unmount） */
let activeWrapper: ReturnType<typeof mount> | null = null

function trackMount(...args: Parameters<typeof mount>): ReturnType<typeof mount> {
  const wrapper = mount(...args)
  activeWrapper = wrapper
  return wrapper
}

/** 清理挂载到 document.body 的弹窗宿主节点 */
function cleanupTeleportedDialogs() {
  document.body
    .querySelectorAll('.el-overlay, .el-dialog, .el-message-box__wrapper')
    .forEach((node) => node.remove())
}

/** 在 document.body 弹窗内按 placeholder 取输入框原生元素 */
function bodyInput(placeholder: string): HTMLInputElement | null {
  return document.body.querySelector(
    `.el-dialog input[placeholder="${placeholder}"]`
  ) as HTMLInputElement | null
}

/** 点击 document.body 弹窗 footer 按钮 */
async function clickBodyFooterButton(text: string) {
  const btn = Array.from(document.body.querySelectorAll('.el-dialog__footer button')).find(
    (item) => item.textContent?.trim() === text
  ) as HTMLButtonElement | undefined
  if (!btn) throw new Error(`未找到弹窗按钮: ${text}`)
  btn.click()
  await flushPromises()
}

const mountOptions = { global: { plugins: [ElementPlus] } }

describe('T-0070 BankAccountDialog：createInitialForm 空串归一与弹窗重开重置', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(financialApi, 'saveBankAccountApi').mockResolvedValue({})
    vi.spyOn(financialApi, 'updateBankAccountApi').mockResolvedValue({})
    vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
    vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  })

  afterEach(() => {
    activeWrapper?.unmount()
    activeWrapper = null
    cleanupTeleportedDialogs()
  })

  it('createInitialForm：accountId 空串归一为 null，提交走 save 且载荷 accountId=null', async () => {
    // 编辑行主键被后端 Jackson2Object 序列化为空串 '' —— 须归一为 null，否则污染主键判态
    const wrapper = trackMount(BankAccountDialog, {
      ...mountOptions,
      props: {
        modelValue: true,
        account: {
          accountId: '',
          isCorporateAccount: 0,
          accountByUserId: 7,
          accountOwner: '张三',
          accountNumber: '4111111111111111',
          depositBank: '某银行'
        }
      }
    })
    await flushPromises()

    // accountId '' → isEdit=false → 标题为“新增”
    expect(document.body.textContent).toContain('新增银行账户信息')

    await clickBodyFooterButton('确定')
    await flushPromises()

    // 关键：归一后的主键为 null（不是空串 ''），且走 save 分支
    expect(financialApi.saveBankAccountApi).toHaveBeenCalledWith(
      expect.objectContaining({ accountId: null, accountOwner: '张三' })
    )
    expect(financialApi.updateBankAccountApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('弹窗重开切换 account：全字段重置无上一记录残留，staffPickerVisible 复位为 false', async () => {
    const firstAccount = {
      accountId: 21,
      isCorporateAccount: 0,
      accountByUserId: 7,
      accountOwner: '张三',
      accountNumber: '4111111111111111',
      depositBank: '老银行'
    }
    const wrapper = trackMount(BankAccountDialog, {
      ...mountOptions,
      props: { modelValue: true, account: firstAccount }
    })
    await flushPromises()

    // 首条记录回填生效
    expect(bodyInput('请选择账号持有人')?.value).toBe('张三')
    expect(bodyInput('请输入银行账号')?.value).toBe('4111111111111111')
    expect(bodyInput('请输入开户行')?.value).toBe('老银行')

    // 打开选人弹窗，令 staffPickerVisible = true
    const pickerBefore = wrapper.findComponent({ name: 'OaStaffPickerDialog' })
    await pickerBefore.vm.$emit('confirm', { staffName: '张三', userId: 7 })
    await flushPromises()
    const pickerTrigger = Array.from(document.body.querySelectorAll('.el-dialog button')).find(
      (item) => item.textContent?.trim() === '选择员工'
    ) as HTMLButtonElement | undefined
    expect(pickerTrigger).toBeDefined()
    pickerTrigger!.click()
    await flushPromises()
    expect(wrapper.findComponent({ name: 'OaStaffPickerDialog' }).props('modelValue')).toBe(true)

    // 直接切换 account（模拟列表翻到另一条记录后重开），watch 应全字段重置 + 关闭选人弹窗
    await wrapper.setProps({
      account: {
        accountId: 22,
        isCorporateAccount: 1,
        accountByUserId: 8,
        accountOwner: '李四公司',
        accountNumber: '12345678',
        depositBank: '新银行'
      }
    })
    await flushPromises()

    // staffPickerVisible 复位 false（不再是上一条记录遗留的打开态）
    expect(wrapper.findComponent({ name: 'OaStaffPickerDialog' }).props('modelValue')).toBe(false)
    // 全字段为第二条记录，无上一条残留
    expect(bodyInput('请输入公司名称')?.value).toBe('李四公司')
    expect(bodyInput('请输入银行账号')?.value).toBe('12345678')
    expect(bodyInput('请输入开户行')?.value).toBe('新银行')
    expect(document.body.textContent).toContain('编辑银行账户信息')
    // 上一条的对私持有人输入框（请选择账号持有人）已不存在（对公分支）
    expect(bodyInput('请选择账号持有人')).toBeNull()
    wrapper.unmount()
  })
})
