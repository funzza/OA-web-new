<script setup lang="ts">
/**
 * 银行账户新增/编辑弹窗（T-0024，银行账户信息管理页）
 * 对照旧前端：src/views/financialManagement/BankAccounts.vue:125-202,352-416
 * LI-092 落实：
 * - 仅表单校验通过且保存/修改接口成功后才关闭弹窗（旧 :353 在校验前即置 dialogVisible=false）；
 * - 选人弹窗取消时保留原 accountOwner/accountByUserId 不清空（旧 :312-316 取消置 null）；
 * - 银行账号按账户类型区分校验：对私 12~19 位数字 + Luhn 模 10，对公 8~32 位数字
 *   （化解旧 form 正则 16~32 位与 Luhn 12~19 位互相冲突的问题）
 * 弹窗约定：弹窗经 OaDialog 默认挂载至 document.body（不再内联挂载，防 SPA 切路由卸载时
 * Element Plus parentNode 空指针锁死 router-view），校验采用纯函数 + ElMessage.warning
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaStaffPickerDialog from '@/components/staff/OaStaffPickerDialog.vue'
import type { BankAccountItem } from '@/api/financial'
import { saveBankAccountApi, updateBankAccountApi } from '@/api/financial'
import { validateBankAccountForm } from '../composables/financialPure'
import { BANK_ACCOUNT_FORM_DEFAULTS, type BankAccountFormModel } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 编辑的行数据；为空表示新增 */
    account?: BankAccountItem | null
  }>(),
  {
    account: null
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

/** 是否编辑态（凭主键 accountId 判断） */
const isEdit = computed(() => Boolean(props.account?.accountId))

const dialogTitle = computed(() => (isEdit.value ? '编辑银行账户信息' : '新增银行账户信息'))

/** 表单模型（编辑态整行浅拷贝，新增态用默认值） */
const form = reactive<BankAccountFormModel>({ ...BANK_ACCOUNT_FORM_DEFAULTS })

/**
 * 构造弹窗初始表单（铁律 5：重开全量重置，严禁 Object.assign(form, partial) 局部覆盖）
 * 编辑态整行回填，新增态复用默认值；accountId 空串归一为 null（防 Jackson2Object null -> ""）
 */
function createInitialForm(account: BankAccountItem | null): BankAccountFormModel {
  if (!account) return { ...BANK_ACCOUNT_FORM_DEFAULTS }
  return {
    accountId:
      account.accountId === '' || account.accountId === null || account.accountId === undefined
        ? null
        : account.accountId,
    isCorporateAccount:
      account.isCorporateAccount !== '' &&
      account.isCorporateAccount != null &&
      Number(account.isCorporateAccount) === 1
        ? 1
        : 0,
    accountByUserId: account.accountByUserId ?? '',
    accountOwner: account.accountOwner ?? '',
    accountNumber: account.accountNumber ?? '',
    depositBank: account.depositBank ?? ''
  }
}

/** 选人弹窗显隐 */
const staffPickerVisible = ref(false)

/** 保存中（按钮 loading） */
const saving = ref(false)

watch(
  () => [props.modelValue, props.account],
  () => {
    if (!props.modelValue) return
    // 重开时必须重置选人弹窗与全字段，避免残留上一条记录状态
    staffPickerVisible.value = false
    Object.assign(form, createInitialForm(props.account ?? null))
  },
  { immediate: true }
)

/** 对公开关切换（对齐旧 BankAccounts.vue:138-147 的 switch 行为） */
function handleCorporateChange(value: boolean | string | number) {
  form.isCorporateAccount = value ? 1 : 0
}

/** 打开选人弹窗 */
function handleOpenStaffPicker() {
  staffPickerVisible.value = true
}

/** 选人确认：回填账号持有人与 userId（对齐旧 BankAccounts.vue:308-311 的 rowClicked 回填） */
function handleStaffConfirm(selection: unknown) {
  const staff = selection as { staffName?: string; userId?: number | string } | null
  if (staff) {
    form.accountOwner = staff.staffName ?? ''
    form.accountByUserId = staff.userId ?? ''
  }
  staffPickerVisible.value = false
}

/**
 * 提交：纯函数校验通过 → save/update → 成功后才关闭弹窗并刷新列表（LI-092）
 * 对照旧 BankAccounts.vue:352-387（旧在校验前即关窗）
 */
async function handleSubmit() {
  const check = validateBankAccountForm(form)
  if (!check.valid) {
    ElMessage.warning(check.message)
    return
  }
  const payload = {
    accountId: form.accountId,
    isCorporateAccount: form.isCorporateAccount,
    accountByUserId: form.accountByUserId,
    accountOwner: form.accountOwner,
    accountNumber: form.accountNumber,
    depositBank: form.depositBank
  }
  saving.value = true
  try {
    if (isEdit.value) {
      await updateBankAccountApi(payload)
      ElMessage.success('修改成功')
    } else {
      await saveBankAccountApi(payload)
      ElMessage.success('新增成功')
    }
    emit('saved')
    visible.value = false
  } catch {
    // 失败时保持弹窗打开，错误提示由 http 统一拦截器弹出
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <OaDialog
    v-model="visible"
    :title="dialogTitle"
    width="550px"
    :confirm-loading="saving"
    @confirm="handleSubmit"
  >
    <el-form :model="form" label-width="120px">
      <el-form-item label="是否为对公账户：">
        <el-switch :model-value="form.isCorporateAccount === 1" @change="handleCorporateChange" />
      </el-form-item>
      <el-form-item v-if="form.isCorporateAccount === 1" label="账号持有人：" required>
        <el-input v-model.trim="form.accountOwner" placeholder="请输入公司名称" />
      </el-form-item>
      <el-form-item v-else label="账号持有人：" required>
        <div class="owner-picker">
          <el-input v-model="form.accountOwner" placeholder="请选择账号持有人" readonly />
          <el-button type="primary" @click="handleOpenStaffPicker">选择员工</el-button>
        </div>
      </el-form-item>
      <el-form-item label="银行账号：" required>
        <el-input v-model.trim="form.accountNumber" placeholder="请输入银行账号" />
      </el-form-item>
      <el-form-item label="开户行：" required>
        <el-input v-model.trim="form.depositBank" placeholder="请输入开户行" />
      </el-form-item>
    </el-form>

    <OaStaffPickerDialog
      v-model="staffPickerVisible"
      title="选择账户所有人"
      width="600px"
      :show-org-tree="false"
      @confirm="handleStaffConfirm"
    />
  </OaDialog>
</template>

<style scoped lang="scss">
.owner-picker {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;

  :deep(.el-input) {
    flex: 1;
    min-width: 0;
  }
}
</style>
