<script setup lang="ts">
/**
 * 通用附件上传按钮（任务卡 T-0034，合同登记上传合同扫描件用）
 * 选择即上传到 POST /upload，上传结果交给父组件绑定合同附件。
 */
import { ref } from 'vue'
import { Upload } from '@element-plus/icons-vue'

const props = withDefaults(
  defineProps<{
    loading?: boolean
    buttonText?: string
    disabled?: boolean
    multiple?: boolean
  }>(),
  { loading: false, buttonText: '上传附件', disabled: false, multiple: true }
)
const emit = defineEmits<{ (e: 'select', files: File[]): void }>()
const inputRef = ref<HTMLInputElement | null>(null)

function openPicker() {
  if (props.disabled || props.loading) return
  inputRef.value?.click()
}

function onChange(event: Event) {
  const target = event.target as HTMLInputElement
  const files = target.files ? Array.from(target.files) : []
  if (files.length > 0) emit('select', files)
  target.value = ''
}
</script>

<template>
  <el-button
    type="success"
    size="small"
    :loading="props.loading"
    :disabled="props.disabled"
    @click="openPicker"
  >
    <el-icon><Upload /></el-icon>
    <span>{{ props.buttonText }}</span>
  </el-button>
  <input
    ref="inputRef"
    type="file"
    :multiple="props.multiple"
    class="file-upload-input"
    @change="onChange"
  />
</template>

<style scoped lang="scss">
.file-upload-input {
  display: none;
}
</style>
