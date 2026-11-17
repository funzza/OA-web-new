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
    <div class="exchange-group-title">证书交接情况</div>
    <ExchangeFieldInput
      v-for="field in certFields"
      :key="field.key"
      :label="field.label"
      :value="getFieldValue(certForm, field.key)"
      disabled
    />

    <el-divider class="exchange-divider" />

    <div class="exchange-group-title">费用结算情况</div>
    <ExchangeFieldInput
      v-for="field in feeFields"
      :key="field.key"
      :label="field.label"
      :value="getFieldValue(form, field.key)"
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
 * 资质部证书费用交接弹窗（tacheCode = CertFeeExchange）
 * 对照旧前端 ResignApply.vue:446-506：上部 3 个证书字段由 getCertExchange 预填且只读
 * （旧代码绑定 certExchangeForm），下部 5 个费用字段由本环节填写
 */

import ExchangeFieldInput from './ExchangeFieldInput.vue'
import { getHandoverGroupFields } from '../../composables/resignPure'
import type { CertExchangeForm, CertFeeExchangeForm } from '@/api/flow/hr-staff'

withDefaults(
  defineProps<{
    visible: boolean
    title: string
    form: CertFeeExchangeForm
    certForm: CertExchangeForm
  }>(),
  {}
)

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'change', key: string, value: string): void
  (e: 'confirm'): void
  (e: 'cancel'): void
}>()

const certFields = getHandoverGroupFields('certExchangeForm')
const feeFields = getHandoverGroupFields('certFeeExchangeForm')

function getFieldValue(target: object, key: string): string {
  const val = Reflect.get(target, key)
  return val === undefined || val === null ? '' : String(val)
}
</script>

<style scoped lang="scss">
.exchange-group-title {
  font-size: var(--font-size-small);
  color: var(--muted);
  margin-bottom: 10px;
}

.exchange-divider {
  margin: 14px 0;
}
</style>
