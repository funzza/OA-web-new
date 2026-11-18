<script setup lang="ts">
/**
 * 员工状态新增/编辑弹窗（T-0022：/crm/staffstate）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/state/StaffState.vue:52-70（弹窗字段）、:80-110（formData）、:387-399（回填）、:426-458（提交）
 */
import { computed, reactive, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import type { StaffStateFormModel } from '../types'
import type { StaffStateItem, StaffStateSavePayload } from '@/api/crm/hr'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    editingRow?: StaffStateItem | null
  }>(),
  {
    editingRow: null
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', payload: StaffStateSavePayload): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

const title = computed(() => (props.editingRow ? '编辑员工状态' : '添加员工状态'))

/** 表单默认值（旧 formData：state 默认开、isDisable 默认关、sort 默认 '0'） */
function createInitialForm(): StaffStateFormModel {
  return {
    stateId: '',
    stateName: '',
    sort: 0,
    remark: '',
    state: true,
    isDisable: false
  }
}

/**
 * Jackson2Object 空串防御：后端全局把 null 序列化为 ''，
 * 严禁裸写 Number('')（会得 0）或仅用 ??（'' 不触发 ??）
 */
function toSortNumber(value: number | string | undefined): number {
  return value !== '' && value != null && Number.isFinite(Number(value)) ? Number(value) : 0
}

const form = reactive<StaffStateFormModel>(createInitialForm())
watch(
  () => props.modelValue,
  (val) => {
    if (!val) {
      return
    }
    // 铁律5：弹窗重开先全量重置，杜绝残留上一条记录主键 ID 与开关态
    Object.assign(form, createInitialForm())
    if (props.editingRow) {
      form.stateId = props.editingRow.stateId ?? ''
      form.stateName = props.editingRow.stateName ?? ''
      form.sort = toSortNumber(props.editingRow.sort)
      form.remark = props.editingRow.remark ?? ''
      // 旧 editState:387-399：state 1→true 否则 false；isDisable 0→false 否则 true
      form.state = String(props.editingRow.state ?? '') === '1'
      form.isDisable = String(props.editingRow.isDisable ?? '0') !== '0'
    }
  },
  { immediate: true }
)

/** 确定按钮可用性（旧 computed ok = validateForm(form)：stateName 与 sort 必填） */
const canSubmit = computed(() => {
  return String(form.stateName ?? '').trim().length > 0 && String(form.sort ?? '').trim().length > 0
})

function handleSubmit() {
  if (!canSubmit.value) {
    ElMessage.warning('请完整填写必填项')
    return
  }
  const payload: StaffStateSavePayload = {
    stateId: form.stateId,
    entId: '',
    stateName: form.stateName,
    state: form.state ? 1 : 0,
    isDisable: form.isDisable ? 1 : 0,
    remark: form.remark,
    sort: form.sort
  }
  emit('submit', payload)
}

function handleCancel() {
  visible.value = false
}
</script>

<template>
  <OaDialog
    v-model="visible"
    :title="title"
    width="520px"
    @confirm="handleSubmit"
    @cancel="handleCancel"
  >
    <el-form label-width="140px" class="staff-state-form">
      <el-form-item label="状态名称：" required>
        <el-input
          v-model="form.stateName"
          maxlength="50"
          placeholder="请填写状态名称"
          show-word-limit
        />
      </el-form-item>
      <el-form-item label="排序：" required>
        <el-input-number v-model="form.sort" class="sort-input" :controls="false" />
      </el-form-item>
      <el-form-item label="备注：">
        <el-input v-model="form.remark" maxlength="50" placeholder="备注，选填" show-word-limit />
      </el-form-item>
      <el-form-item label="启用状态：">
        <el-switch v-model="form.state" />
      </el-form-item>
      <el-form-item label="该状态下是否禁用账号：">
        <el-switch v-model="form.isDisable" />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.staff-state-form {
  :deep(.el-input-number) {
    width: 100%;
  }
}

.sort-input {
  width: 100%;
}
</style>
