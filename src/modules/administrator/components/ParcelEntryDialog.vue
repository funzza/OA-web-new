<script setup lang="ts">
/**
 * 行政收件录入 / 行政寄件录入弹窗（T-0026）
 * 对照旧前端：src/views/adminitstrator/Receive.vue:158-203,541-606 与
 * src/views/adminitstrator/Express.vue:153-198,506-570
 * 两个旧页面表单同构，仅「费用归属」显隐条件相反（收件 payType===1 到付时显示，
 * 寄件 payType===0 寄付时显示），故以 kind 属性二态合一：
 * - kind='receive' → POST /express/transceiver/admin/entering
 * - kind='express' → POST /express/transceiver/admin/post
 *
 * 说明：
 * - 旧版用 b-tabs 双页签（快递包裹信息 / 选择员工）内嵌 ValidStaffSelector 网格，
 *   新实现按仓库统一模式改为 OaStaffPickerDialog 选人弹窗（validOnly 单选，不显示机构树，
 *   先例见 BankAccountDialog.vue:162-168），回填 owner=userId、department=orgId；
 * - 旧版 validateForm 因字段无 rules 恒为 true（validator.js:486-488）实际零校验，
 *   新实现改用纯函数 validateParcelEntryForm，文案逐字对齐后端 DefParcelInfoDto.java:17-26。
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaStaffPickerDialog from '@/components/staff/OaStaffPickerDialog.vue'
import { adminEnterParcelApi, adminPostParcelApi } from '@/api/administrator'
import {
  buildParcelEnteringPayload,
  buildParcelPostPayload,
  validateParcelEntryForm
} from '../composables/administratorPure'
import {
  PARCEL_ENTRY_FORM_DEFAULTS,
  PARCEL_TYPE_OPTIONS,
  PAY_TYPE_OPTIONS,
  type ParcelEntryFormModel
} from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 'receive' 行政收件录入 / 'express' 行政寄件录入 */
    kind?: 'receive' | 'express'
  }>(),
  {
    kind: 'receive'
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

const dialogTitle = '添加快递包裹信息'

/** 表单模型 */
const form = reactive<ParcelEntryFormModel>({ ...PARCEL_ENTRY_FORM_DEFAULTS })

/** 选人弹窗显隐 */
const staffPickerVisible = ref(false)

/** 保存中（按钮 loading） */
const saving = ref(false)

/**
 * 「费用归属」显隐条件（对齐旧 Receive.vue:189 与 Express.vue:184）：
 * 收件到付（payType===1）时显示；寄件寄付（payType===0）时显示
 */
const showPayer = computed(() =>
  props.kind === 'receive' ? form.payType === 1 : form.payType === 0
)

watch(
  () => props.modelValue,
  (val) => {
    if (val) Object.assign(form, PARCEL_ENTRY_FORM_DEFAULTS)
  }
)

/** 打开选人弹窗（对齐旧 Receive.vue:545-547 的 onStaffInputSelect） */
function handleOpenStaffPicker() {
  staffPickerVisible.value = true
}

/**
 * 选人确认回填：owner=userId、ownerName=staffName、department=orgId、departmentName=orgName
 * 对齐旧 Receive.vue:551-568 与 Express.vue:516-532 的 onUserRowClick
 */
function handleStaffConfirm(selection: unknown) {
  const staff = selection as {
    staffName?: string
    userId?: number | string
    orgId?: number | string
    orgName?: string
  } | null
  if (staff) {
    form.owner = staff.userId ?? ''
    form.ownerName = staff.staffName ?? ''
    form.department = staff.orgId ?? ''
    form.departmentName = staff.orgName ?? ''
  }
  staffPickerVisible.value = false
}

/**
 * 提交：纯函数校验通过 → 按 kind 走 admin/entering 或 admin/post → 成功后才关窗并刷新
 * 对照旧 Receive.vue:581-606 与 Express.vue:545-570
 */
async function handleSubmit() {
  const check = validateParcelEntryForm(form)
  if (!check.valid) {
    ElMessage.warning(check.message)
    return
  }
  const payload =
    props.kind === 'receive' ? buildParcelEnteringPayload(form) : buildParcelPostPayload(form)
  saving.value = true
  try {
    if (props.kind === 'receive') {
      await adminEnterParcelApi(payload)
    } else {
      await adminPostParcelApi(payload)
    }
    ElMessage.success('保存成功！')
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
    width="620px"
    :confirm-loading="saving"
    :append-to-body="false"
    @confirm="handleSubmit"
  >
    <el-form :model="form" label-width="130px">
      <el-form-item label="选择员工：" required>
        <div class="staff-picker">
          <el-input v-model="form.ownerName" placeholder="请选择员工" readonly />
          <el-button type="primary" @click="handleOpenStaffPicker">选择员工</el-button>
        </div>
      </el-form-item>
      <el-form-item label="所属部门：" required>
        <el-input v-model="form.departmentName" placeholder="请选择员工" readonly />
      </el-form-item>
      <el-form-item label="快递单号：" required>
        <el-input v-model.trim="form.expressNumber" placeholder="请输入快递单号" maxlength="50" />
      </el-form-item>
      <el-form-item label="包裹类型：" required>
        <el-select v-model="form.type" placeholder="请选择包裹类型..." class="full-width">
          <el-option
            v-for="item in PARCEL_TYPE_OPTIONS"
            :key="String(item.value)"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="付费模式：">
        <el-select v-model="form.payType" placeholder="寄付/到付..." class="full-width">
          <el-option
            v-for="item in PAY_TYPE_OPTIONS"
            :key="String(item.value)"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item v-if="showPayer" label="费用归属：">
        <el-input v-model.trim="form.payer" placeholder="请输入费用归属" maxlength="50" />
      </el-form-item>
      <el-form-item label="备注（寄件方地址）：">
        <el-input v-model.trim="form.remark" placeholder="请输入备注" maxlength="200" />
      </el-form-item>
    </el-form>

    <OaStaffPickerDialog
      v-model="staffPickerVisible"
      title="选择员工"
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
