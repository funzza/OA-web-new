<script setup lang="ts">
/**
 * Excel 导入按钮（任务卡 T-0034）
 * 旧页面使用 <b-form-file> / util.uploadFile，选择同一文件后需重置 input value
 * （旧 Contract.vue:716-720、TicketDetail.vue:530-534、InvoiceDetail.vue:569-573）。
 */
import { ref } from 'vue'
import { Upload } from '@element-plus/icons-vue'

const props = withDefaults(
  defineProps<{
    loading?: boolean
    accept?: string
    buttonText?: string
    disabled?: boolean
  }>(),
  {
    loading: false,
    accept: '.xls,.xlsx',
    buttonText: '导入',
    disabled: false
  }
)

const emit = defineEmits<{ (e: 'select', file: File): void }>()

const inputRef = ref<HTMLInputElement | null>(null)

function openPicker() {
  if (props.disabled || props.loading) return
  inputRef.value?.click()
}

function onChange(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (file) emit('select', file)
  target.value = ''
}
</script>

<template>
  <el-button type="success" :loading="props.loading" :disabled="props.disabled" @click="openPicker">
    <el-icon><Upload /></el-icon>
    <span>{{ props.buttonText }}</span>
  </el-button>
  <input
    ref="inputRef"
    type="file"
    :accept="props.accept"
    class="excel-import-input"
    @change="onChange"
  />
</template>

<style scoped lang="scss">
.excel-import-input {
  display: none;
}
</style>
