<script setup lang="ts">
/**
 * 流程模板新增/编辑弹窗
 * 对照旧前端 src/views/flow/manage/mod/ProcModEdit.vue:1-246
 * 表单字段与保存体口径（已核实）：modName / modDesc / modType(默认1) /
 * modListener('') / sort(默认10) / state；FmProcessMod 实体无 isUseRuleGroup / memo，
 * 严禁按任务卡字面提交这两个字段。
 */
import { reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import type { ProcModItem } from '@/api/flow/engineManage'
import {
  createProcModForm,
  submitProcModForm,
  toProcModForm,
  validateProcModForm,
  type ProcModEditForm
} from '../composables/useProcModManage'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 待编辑模板行，为空表示新增 */
    editingMod?: ProcModItem | null
  }>(),
  { editingMod: null }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

const form = reactive<ProcModEditForm>(createProcModForm())
const submitLoading = ref(false)

/** 是否启用选项（对齐旧 ProcModEdit.vue:107-113） */
const stateOptions = [
  { value: 1, label: '启用' },
  { value: 0, label: '停用' }
]

/** 打开时加载数据，关闭时重置表单（对齐旧 loadFormFieldData / resetForm） */
watch(
  () => props.modelValue,
  (visible) => {
    if (visible) {
      Object.assign(form, toProcModForm(props.editingMod))
    } else {
      Object.assign(form, createProcModForm())
    }
  },
  { immediate: true }
)

/** 提交：先校验，再有 modId 走修改、否则新增（对齐旧 onOk:195-234） */
async function handleSubmit() {
  const errMsg = validateProcModForm(form)
  if (errMsg) {
    ElMessage.warning(errMsg)
    return
  }

  submitLoading.value = true
  try {
    await submitProcModForm(form)
    emit('saved')
    emit('update:modelValue', false)
  } finally {
    submitLoading.value = false
  }
}
</script>

<template>
  <OaDialog
    :model-value="props.modelValue"
    title="模板编辑"
    width="620px"
    :confirm-loading="submitLoading"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
    @cancel="emit('update:modelValue', false)"
  >
    <el-form label-width="110px" class="procmod-form">
      <el-form-item label="模板名称：" required>
        <el-input
          v-model="form.modName"
          placeholder="请输入模板名称"
          maxlength="30"
          show-word-limit
          name="modName"
        />
      </el-form-item>

      <el-form-item label="模板描述：">
        <el-input
          v-model="form.modDesc"
          type="textarea"
          :rows="4"
          resize="none"
          placeholder="请输入模板描述"
          maxlength="256"
          show-word-limit
        />
      </el-form-item>

      <el-form-item label="是否启用：" required>
        <el-select v-model="form.state" placeholder="请选择是否启用">
          <el-option
            v-for="item in stateOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>

      <el-form-item label="排序：" required>
        <el-input v-model.number="form.sort" type="number" :min="0" placeholder="请输入排序值" />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.procmod-form {
  padding-top: 12px;
}
</style>
