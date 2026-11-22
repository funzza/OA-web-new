<script setup lang="ts">
/**
 * 行政代取件弹窗（T-0026，行政收件管理页）
 * 对照旧前端：src/views/adminitstrator/Receive.vue:205-239,548-550,570-574,629-663
 * 旧版用 b-tabs 双页签内嵌 ValidStaffSelector 网格，新实现改为 OaStaffPickerDialog 选人弹窗
 * （validOnly 单选，先例见 BankAccountDialog.vue:162-168）
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { StaffItem } from '@/api/staff'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaStaffPickerDialog from '@/components/staff/OaStaffPickerDialog.vue'
import { adminSignParcelApi, type ParcelReceiveItem } from '@/api/administrator'
import {
  buildAdminSignPayload,
  createParcelTakeOutForm,
  normalizePayType,
  readPickedStaff,
  validateAdminSignForm
} from '../composables/administratorPure'
import { PAY_TYPE_OPTIONS, type ParcelTakeOutFormModel } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 待代取件的行数据（行政收件未取件行，ParcelReceiveVo 契约） */
    row?: ParcelReceiveItem | null
  }>(),
  {
    row: null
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

const dialogTitle = '代取件'

/** 表单模型 */
const form = reactive<ParcelTakeOutFormModel>(createParcelTakeOutForm())

/** 选人弹窗显隐 */
const staffPickerVisible = ref(false)

/** 提交中（按钮 loading） */
const submitting = ref(false)

/**
 * 打开时按行回填（对齐旧 Receive.vue:629-638 的 onTakeOut）：
 * seqId=parcelId、expressNumber、payType、payer、remark、owner（后端 owner 为用户名）
 */
watch(
  () => [props.modelValue, props.row],
  () => {
    if (!props.modelValue) return
    // 铁律⑤：先经全量重置工厂清空全部字段（含 outMan/outManName），再按行回填
    Object.assign(form, createParcelTakeOutForm())
    const row = props.row
    if (row) {
      form.seqId = row.parcelId ?? null
      form.expressNumber = row.expressNumber ?? ''
      form.owner = row.owner ?? ''
      form.payType = normalizePayType(row.payType)
      form.payer = row.payer ?? ''
      form.remark = row.remark ?? ''
    }
  },
  { immediate: true }
)

/** 打开选人弹窗（对齐旧 Receive.vue:548-550 的 onOutManSelect） */
function handleOpenStaffPicker() {
  staffPickerVisible.value = true
}

/** 选人确认回填 outMan=userId、outManName=staffName（对齐旧 Receive.vue:570-574） */
function handleStaffConfirm(selection: StaffItem | StaffItem[]) {
  const staff = readPickedStaff(selection)
  if (staff) {
    form.outMan = staff.userId
    form.outManName = staff.staffName
  }
  staffPickerVisible.value = false
}

/**
 * 提交：取件人校验 → 二次确认 → admin/sign → 成功后才关窗并刷新
 * 确认文案逐字对齐旧 Receive.vue:651
 * （"快递单号:" + expressNumber / "您确认由" + outManName + "收取" + owner + "的这件包裹嘛？"）
 */
async function handleSubmit() {
  const check = validateAdminSignForm(form)
  if (!check.valid) {
    ElMessage.warning(check.message)
    return
  }
  try {
    await ElMessageBox.confirm(
      `您确认由${form.outManName}收取${form.owner}的这件包裹嘛？`,
      `快递单号:${form.expressNumber}`,
      { confirmButtonText: '确认', cancelButtonText: '取消', type: 'warning' }
    )
  } catch {
    // 用户取消确认
    return
  }
  submitting.value = true
  try {
    await adminSignParcelApi(buildAdminSignPayload(form))
    ElMessage.success('取件成功！')
    emit('saved')
    visible.value = false
  } catch {
    // 失败时保持弹窗打开，错误提示由 http 统一拦截器弹出
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <OaDialog
    v-model="visible"
    :title="dialogTitle"
    width="620px"
    :confirm-loading="submitting"
    @confirm="handleSubmit"
  >
    <el-form :model="form" label-width="130px">
      <el-form-item label="选择取件人：" required>
        <div class="staff-picker">
          <el-input v-model="form.outManName" placeholder="请选择取件人" readonly />
          <el-button type="primary" @click="handleOpenStaffPicker">选择取件人</el-button>
        </div>
      </el-form-item>
      <el-form-item label="付费模式：" required>
        <el-select v-model="form.payType" placeholder="寄付/到付..." class="full-width">
          <el-option
            v-for="item in PAY_TYPE_OPTIONS"
            :key="String(item.value)"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="费用归属：">
        <el-input v-model.trim="form.payer" placeholder="请输入费用归属" maxlength="50" />
      </el-form-item>
      <el-form-item label="备注（寄件方地址）：">
        <el-input v-model.trim="form.remark" placeholder="请输入备注" maxlength="200" />
      </el-form-item>
    </el-form>

    <OaStaffPickerDialog
      v-model="staffPickerVisible"
      title="选择取件人"
      width="820px"
      valid-only
      @confirm="handleStaffConfirm"
    />
  </OaDialog>
</template>

<style scoped lang="scss">
.staff-picker {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;

  :deep(.el-input) {
    flex: 1;
    min-width: 0;
  }
}

.full-width {
  width: 100%;
}
</style>
