<script setup lang="ts">
/**
 * 字典 KEY 新增/编辑弹窗（T-0014）
 * 对照旧前端：src/views/system/dict/sm/key/DictKeyEdit.vue、src/views/system/dict/user/key/DictKeyEdit.vue
 * 字段：字典名称 / 字典编码 / 排序（系统字典默认 10、自定义字典默认 9）
 * LI-069：修改失败统一提示「修改失败！」（旧 SmDict.vue:116 / UserDict.vue:116 误写「添加失败！」）
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import {
  addSmDictKeyApi,
  updateSmDictKeyApi,
  addUserDictKeyApi,
  updateUserDictKeyApi,
  type DictKeyItem
} from '@/api/sys/dict'
import {
  buildDictKeyPayload,
  createDictKeyForm,
  validateDictKeyForm,
  type DictKeyFormModel
} from '../composables/dictPure'
import type { DictModuleMode } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** sm 系统字典 / custom 自定义字典（决定接口与默认排序） */
    mode?: DictModuleMode
    /** 为空表示新增，否则为编辑回填 */
    keyRow?: DictKeyItem | null
    /** 弹窗是否挂载到 body（对齐 UserEditDialog / RoleEditDialog 约定，默认 false 行内渲染） */
    appendToBody?: boolean
  }>(),
  { mode: 'sm', keyRow: null, appendToBody: false }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

const saving = ref(false)
const form = reactive<DictKeyFormModel>(createDictKeyForm(props.mode))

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
  Object.assign(form, createDictKeyForm(props.mode, props.keyRow))
}

watch(
  () => props.modelValue,
  (visible) => {
    if (visible) resetForm()
  }
)

watch(
  () => props.keyRow,
  () => {
    if (props.modelValue) resetForm()
  }
)

function handleClose() {
  emit('update:modelValue', false)
}

async function handleConfirm() {
  const check = validateDictKeyForm(form)
  if (!check.isOk) {
    ElMessage.warning(check.error)
    return
  }
  const payload = buildDictKeyPayload(form)
  const isEdit = payload.keyId !== undefined
  saving.value = true
  try {
    if (props.mode === 'custom') {
      if (isEdit) {
        await updateUserDictKeyApi(payload)
      } else {
        await addUserDictKeyApi(payload)
      }
    } else if (isEdit) {
      await updateSmDictKeyApi(payload)
    } else {
      await addSmDictKeyApi(payload)
    }
    ElMessage.success(isEdit ? '修改成功！' : '添加成功！')
    emit('saved')
    emit('update:modelValue', false)
  } catch {
    // LI-069：修改失败不再误提示「添加失败！」
    ElMessage.error(isEdit ? '修改失败！' : '添加失败！')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <OaDialog
    :model-value="props.modelValue"
    title="字典编辑"
    width="520px"
    :confirm-loading="saving"
    :append-to-body="props.appendToBody"
    @update:model-value="handleClose"
    @confirm="handleConfirm"
  >
    <el-form label-width="90px" class="dict-key-form">
      <el-form-item label="字典名称：" required>
        <el-input v-model="form.keyName" placeholder="请输入字典名称" maxlength="50" />
      </el-form-item>
      <el-form-item label="字典编码：" required>
        <el-input v-model="form.keyCode" placeholder="请输入字典编码" maxlength="50" />
      </el-form-item>
      <el-form-item label="排序：" required>
        <el-input-number v-model="sortValue" :min="0" :precision="0" />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.dict-key-form {
  max-width: 420px;
}
</style>
