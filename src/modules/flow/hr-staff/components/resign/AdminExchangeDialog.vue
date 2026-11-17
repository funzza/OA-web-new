<template>
  <el-dialog
    :model-value="visible"
    :title="title"
    width="600px"
    destroy-on-close
    align-center
    class="resign-exchange-dialog"
    @update:model-value="(val) => emit('update:visible', val)"
  >
    <ExchangeFieldInput
      v-for="field in fields"
      :key="field.key"
      :label="field.label"
      :value="getFieldValue(form, field.key)"
      :disabled="readonlyFields.includes(field.key)"
      @update:value="(val) => emit('change', field.key, val)"
    />

    <template #footer>
      <el-button @click="emit('cancel')">取消</el-button>
      <el-button type="primary" @click="emit('confirm')">确定</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 行政部交接弹窗（tacheCode = AdminExchange）
 * 对照旧前端 ResignApply.vue:508-558
 */

import ExchangeFieldInput from './ExchangeFieldInput.vue'
import { getHandoverGroupFields } from '../../composables/resignPure'
import type { AdminExchangeForm } from '@/api/flow/hr-staff'

withDefaults(
  defineProps<{
    visible: boolean
    title: string
    form: AdminExchangeForm
    readonlyFields?: string[]
  }>(),
  { readonlyFields: () => [] }
)

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'change', key: string, value: string): void
  (e: 'confirm'): void
  (e: 'cancel'): void
}>()

const fields = getHandoverGroupFields('adminExchangeForm')

function getFieldValue(target: object, key: string): string {
  const val = Reflect.get(target, key)
  return val === undefined || val === null ? '' : String(val)
}
</script>
