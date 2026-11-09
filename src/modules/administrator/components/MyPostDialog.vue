<script setup lang="ts">
/**
 * 个人寄件发起弹窗（T-0026，个人寄件页）
 * 对照旧前端：src/views/adminitstrator/MyExpress.vue:169-198,424-488
 * 字段：选择员工（userId）、所属部门（orgId）、快递单号、包裹类型
 * 旧版 onAdd/showModal/onOk 全链路无任何 UI 入口（模板无「添加」按钮），属死代码；
 * 任务卡 §4.1.5 明确要求实现 client/post，故本弹窗由视图「发起寄件」按钮驱动
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaStaffPickerDialog from '@/components/staff/OaStaffPickerDialog.vue'
import { clientPostParcelApi } from '@/api/administrator'
import { buildClientPostPayload, validateParcelEntryForm } from '../composables/administratorPure'
import { MY_POST_FORM_DEFAULTS, PARCEL_TYPE_OPTIONS, type MyPostFormModel } from '../types'

const props = defineProps<{
  modelValue: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

const dialogTitle = '发起寄件'

/** 表单模型 */
const form = reactive<MyPostFormModel>({ ...MY_POST_FORM_DEFAULTS })

/** 选人弹窗显隐 */
const staffPickerVisible = ref(false)

/** 保存中（按钮 loading） */
const saving = ref(false)

watch(
  () => props.modelValue,
  (val) => {
    if (val) Object.assign(form, MY_POST_FORM_DEFAULTS)
  }
)

/** 打开选人弹窗（对齐旧 MyExpress.vue:428-430 的 onStaffInputSelect） */
function handleOpenStaffPicker() {
  staffPickerVisible.value = true
}

/**
 * 选人确认回填 owner=userId、department=orgId
 * 对齐旧 MyExpress.vue:434-450 的 onUserRowClick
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
 * 提交：纯函数校验通过 → client/post → 成功后才关窗并刷新
 * 对照旧 MyExpress.vue:463-488（旧版 validateForm 恒真、零校验）
 */
async function handleSubmit() {
  const check = validateParcelEntryForm(form)
  if (!check.valid) {
    ElMessage.warning(check.message)
    return
  }
  saving.value = true
  try {
    await clientPostParcelApi(buildClientPostPayload(form))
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
