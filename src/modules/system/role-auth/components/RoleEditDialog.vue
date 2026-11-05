<script setup lang="ts">
/**
 * 角色新增/编辑弹窗（T-0015）
 * 对照旧前端：src/views/system/role/RoleEdit.vue:1-211（角色编辑表单与校验）
 * 提交体仅 { roleId, roleName, roleDesc, sort, state }（任务卡 §4.1.1），不回灌行全字段
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { addRoleApi, updateRoleApi, type RoleItem } from '@/api/system/roleAuth'
import { validateRoleForm, buildRolePayload, type RoleFormModel } from '../composables/roleAuthPure'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 为空表示新增，否则为编辑 */
    role: RoleItem | null
    /** 弹窗是否挂载到 body（对齐 UserEditDialog 约定，默认 false） */
    appendToBody?: boolean
  }>(),
  {
    role: null,
    appendToBody: false
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

const saving = ref(false)

/** 表单模型：新增默认 sort=10、state=true（对齐旧 RoleEdit 默认值） */
const form = reactive<RoleFormModel>({
  roleName: '',
  roleDesc: '',
  sort: 10,
  state: true
})

/** 排序输入桥接：表单模型 sort 允许字符串，el-input-number 需要 number */
const sortValue = computed<number>({
  get: () => {
    const num = Number(form.sort)
    return Number.isFinite(num) ? num : 0
  },
  set: (val: number | null | undefined) => {
    form.sort = typeof val === 'number' ? val : 0
  }
})

function resetForm() {
  if (props.role) {
    form.roleId = props.role.roleId
    form.roleName = props.role.roleName ?? ''
    form.roleDesc = props.role.roleDesc ?? ''
    form.sort = Number(props.role.sort ?? 0)
    form.state = Number(props.role.state) === 1
  } else {
    form.roleId = undefined
    form.roleName = ''
    form.roleDesc = ''
    form.sort = 10
    form.state = true
  }
}

watch(
  () => props.modelValue,
  (visible) => {
    if (visible) {
      resetForm()
    }
  }
)

watch(
  () => props.role,
  () => {
    if (props.modelValue) {
      resetForm()
    }
  }
)

function handleClose() {
  emit('update:modelValue', false)
}

async function handleConfirm() {
  const check = validateRoleForm(form)
  if (!check.isOk) {
    ElMessage.warning(check.error)
    return
  }
  saving.value = true
  try {
    const payload = buildRolePayload(form)
    if (payload.roleId !== undefined) {
      await updateRoleApi(payload)
      ElMessage.success('修改成功！')
    } else {
      await addRoleApi(payload)
      ElMessage.success('添加成功！')
    }
    emit('saved')
    emit('update:modelValue', false)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <OaDialog
    :model-value="props.modelValue"
    title="角色编辑"
    width="520px"
    :confirm-loading="saving"
    :append-to-body="props.appendToBody"
    @update:model-value="handleClose"
    @confirm="handleConfirm"
  >
    <template #default>
      <el-form label-width="90px" class="role-form">
        <el-form-item label="角色名称：" required>
          <el-input v-model="form.roleName" placeholder="请输入角色名称" maxlength="50" />
        </el-form-item>
        <el-form-item label="角色描述：">
          <el-input
            v-model="form.roleDesc"
            type="textarea"
            :rows="3"
            placeholder="请输入角色描述"
            maxlength="200"
          />
        </el-form-item>
        <el-form-item label="排序：" required>
          <el-input-number v-model="sortValue" :min="0" :precision="0" />
        </el-form-item>
        <el-form-item label="是否启用：">
          <el-switch v-model="form.state" />
        </el-form-item>
      </el-form>
    </template>
  </OaDialog>
</template>

<style scoped lang="scss">
.role-form {
  max-width: 420px;
}
</style>
