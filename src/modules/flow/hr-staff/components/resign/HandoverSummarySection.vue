<template>
  <div class="handover-summary">
    <p class="summary-tip">以下为各部门交接结果汇总（只读）：</p>
    <div v-for="group in groups" :key="group.formKey" class="summary-group">
      <h4 class="group-title">{{ group.title }}</h4>
      <div class="group-body">
        <div v-for="field in group.fields" :key="field.key" class="summary-field">
          <span class="field-label">{{ field.label }}</span>
          <span class="field-value">{{ displayValue(group.formKey, field.key) }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 交接汇总区块（旧第 4 个页签「交接表」）
 * 对照旧前端 ResignApply.vue:239-417（25 个字段只读展示）、:1661-1693（回填）；
 * 旧页签显隐条件被硬编码为 v-if="true"（:13），新实现以表单区内区块呈现，见汇报
 */

import { HANDOVER_SUMMARY_GROUPS } from '../../composables/resignPure'
import type { ResignExchangeFormKey, ResignExchangeForms } from '../../composables/resignPure'

const props = defineProps<{
  forms: ResignExchangeForms
}>()

const groups = HANDOVER_SUMMARY_GROUPS

function displayValue(formKey: ResignExchangeFormKey, key: string): string {
  const form = props.forms[formKey]
  const value = form ? Reflect.get(form, key) : undefined
  return value === undefined || value === null || value === '' ? '—' : String(value)
}
</script>

<style scoped lang="scss">
.handover-summary {
  width: 100%;
}

.summary-tip {
  margin: 0 0 14px;
  font-size: var(--font-size-small);
  color: var(--muted);
}

.summary-group {
  margin-bottom: 18px;

  .group-title {
    margin: 0 0 8px;
    font-size: var(--font-size-base);
    font-weight: 600;
    color: var(--text);
  }

  .group-body {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px 21px;
  }
}

.summary-field {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
  font-size: var(--font-size-small);

  .field-label {
    color: var(--readonly-label);
    flex: none;
    max-width: 60%;
  }

  .field-value {
    color: var(--readonly-text);
    word-break: break-all;
  }
}

@media (max-width: 760px) {
  .summary-group .group-body {
    grid-template-columns: 1fr;
  }
}
</style>
