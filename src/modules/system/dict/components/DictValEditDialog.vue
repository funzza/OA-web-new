<script setup lang="ts">
/**
 * 字典值新增/编辑弹窗（T-0014）
 * 对照旧前端：src/views/system/dict/sm/value/DictValEdit.vue、src/views/system/dict/user/value/DictValEdit.vue
 * 字段：字典值 / 字典值名称 / 字典值描述（选填）/ 排序（默认 10）/ 是否有效（开关，提交转 1/0）
 * LI-069：修改失败统一提示「修改失败！」（旧 SmDict.vue:196 起 user 版已正确，sm 版键修改误提示）
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import {
  addSmDictValApi,
  updateSmDictValApi,
  addUserDictValApi,
  updateUserDictValApi,
  type DictValItem
} from '@/api/sys/dict'
import {
  buildDictValPayload,
  createDictValForm,
  validateDictValForm,
  type DictValFormModel
} from '../composables/dictPure'
import type { DictModuleMode } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** sm 系统字典 / custom 自定义字典（决定接口） */
    mode?: DictModuleMode
    /** 当前选中的字典 KEY（新增字典值时回填 keyId，旧 SmDict.vue:182-186） */
    selectedKeyId?: number | string | null
    /** 为空表示新增，否则为编辑回填 */
    valRow?: DictValItem | null
    /** 弹窗是否挂载到 body（对齐 UserEditDialog / RoleEditDialog 约定，默认 false 行内渲染） */
    appendToBody?: boolean
  }>(),
  { mode: 'sm', selectedKeyId: null, valRow: null, appendToBody: false }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

const saving = ref(false)
const form = reactive<DictValFormModel>(createDictValForm())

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
  Object.assign(form, createDictValForm(props.valRow))
}

watch(
  () => props.modelValue,
  (visible) => {
    if (visible) resetForm()
  }
)

watch(
  () => props.valRow,
  () => {
    if (props.modelValue) resetForm()
  }
)

function handleClose() {
  emit('update:modelValue', false)
}

async function handleConfirm() {
  const check = validateDictValForm(form)
  if (!check.isOk) {
    ElMessage.warning(check.error)
    return
  }
  const payload = buildDictValPayload(form, props.selectedKeyId)
  const isEdit = payload.valueId !== undefined
  saving.value = true
  try {
    if (props.mode === 'custom') {
      if (isEdit) {
        await updateUserDictValApi(payload)
      } else {
        await addUserDictValApi(payload)
      }
    } else if (isEdit) {
      await updateSmDictValApi(payload)
    } else {
      await addSmDictValApi(payload)
    }
    ElMessage.success(isEdit ? '修改成功！' : '添加成功！')
    emit('saved')
    emit('update:modelValue', false)
  } catch {
    ElMessage.error(isEdit ? '修改失败！' : '添加失败！')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <OaDialog
    :model-value="props.modelValue"
    title="字典值编辑"
    width="520px"
    :confirm-loading="saving"
    :append-to-body="props.appendToBody"
    @update:model-value="handleClose"
    @confirm="handleConfirm"
  >
    <el-form label-width="100px" class="dict-val-form">
      <el-form-item label="字典值：" required>
        <el-input v-model="form.keyValue" placeholder="请输入字典值" maxlength="50" />
      </el-form-item>
      <el-form-item label="字典值名称：" required>
        <el-input v-model="form.valueName" placeholder="请输入字典值名称" maxlength="50" />
      </el-form-item>
      <el-form-item label="字典值描述：">
        <el-input v-model="form.valueDesc" placeholder="请输入字典值描述（选填）" maxlength="200" />
      </el-form-item>
      <el-form-item label="排序：" required>
        <el-input-number v-model="sortValue" :min="0" :precision="0" />
      </el-form-item>
      <el-form-item label="是否有效：">
        <el-switch v-model="form.state" />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.dict-val-form {
  max-width: 420px;
}
</style>
