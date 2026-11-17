<script setup lang="ts">
/**
 * 流程催办弹窗组件
 * 对照旧前端：src/views/flow/Index.vue:167-178
 */

import { reactive, watch } from 'vue'
import type { FlowUrgeTaskModel } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    urgeModel?: FlowUrgeTaskModel
    loading?: boolean
  }>(),
  {
    modelValue: false,
    urgeModel: undefined,
    loading: false
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'confirm', data: { isSendSms: number; content: string }): void
  (e: 'cancel'): void
}>()

const form = reactive({
  isSendSms: 0,
  content: ''
})

function syncFromProps() {
  if (props.urgeModel) {
    form.isSendSms = Number(props.urgeModel.isSendSms) || 0
    form.content = props.urgeModel.content || ''
  } else {
    form.isSendSms = 0
    form.content = ''
  }
}

watch(
  () => [props.modelValue, props.urgeModel],
  () => {
    syncFromProps()
  },
  { immediate: true, deep: true }
)

function onCancel() {
  emit('update:modelValue', false)
  emit('cancel')
}

function onConfirm() {
  emit('confirm', {
    isSendSms: form.isSendSms,
    content: form.content
  })
}
</script>

<template>
  <el-dialog
    :model-value="props.modelValue"
    title="催办流程"
    width="520px"
    destroy-on-close
    :close-on-click-modal="false"
    @update:model-value="(val) => emit('update:modelValue', val)"
    @close="onCancel"
  >
    <el-form label-width="100px" class="urge-form">
      <el-form-item label="是否发短信：">
        <el-radio-group v-model="form.isSendSms">
          <el-radio :value="1">是</el-radio>
          <el-radio :value="0">否</el-radio>
        </el-radio-group>
      </el-form-item>

      <el-form-item label="催办提示：">
        <el-input v-model="form.content" type="textarea" :rows="3" placeholder="催办提示" />
      </el-form-item>
    </el-form>

    <template #footer>
      <div class="dialog-footer">
        <el-button @click="onCancel">取消</el-button>
        <el-button type="primary" :loading="props.loading" @click="onConfirm"> 确定 </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<style scoped lang="scss">
.urge-form {
  padding-top: 8px;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
