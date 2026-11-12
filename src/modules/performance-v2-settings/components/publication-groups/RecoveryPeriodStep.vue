<template>
  <el-form label-width="90px" size="small">
    <el-form-item label="恢复目标期">
      <el-select
        :model-value="modelValue"
        class="recovery-period-select"
        placeholder="请选择系统中已有的考核期"
        :disabled="disabled"
        :loading="loading"
        @change="onChange"
      >
        <el-option
          v-for="period in periods"
          :key="'rp-' + period.periodType + '|' + period.periodKey"
          :label="formatPeriodLabel(period)"
          :value="period.periodType + '|' + period.periodKey"
        ></el-option>
      </el-select>
      <div class="period-hint">
        恢复只调整目标考核期里尚未发布的发布组。能否恢复，以预览结果为准。
      </div>
    </el-form-item>
  </el-form>
</template>

<script setup lang="ts">
/**
 * 恢复第一步：目标期选择（T-0038 G7 移植）。
 *
 * 对照旧 `src/views/performance/v2/publicationGroups/PublicationGroups.vue`
 * （只读参照 76d3468 基准）:525-545：HISTORY 发现的目标期下拉（disabled=
 * recoveryBusy、loading=recoveryPeriodLoading、change=handleRecoveryPeriodChange）
 * 与固定提示文案。目标期发现项永不预选（预览是服务端写，旧 :921-923 注释口径）。
 */
import { formatPeriodLabel } from '../../models/publication-group-core'
import type { RecoveryPeriodOption } from '../../composables/useRecoveryFlow'

defineProps<{
  /** 选中值 periodType|periodKey（空串=未选） */
  modelValue: string
  /** HISTORY 发现项（已过滤非法项） */
  periods: RecoveryPeriodOption[]
  /** 发现加载中 */
  loading: boolean
  /** recoveryBusy 冻结 */
  disabled: boolean
}>()

const emit = defineEmits<{
  /** 选择变化（携带 periodType|periodKey；调用方走 handleRecoveryPeriodChange） */
  (e: 'update:modelValue', value: string): void
  (e: 'change', value: string): void
}>()

function onChange(value: string): void {
  emit('update:modelValue', value)
  emit('change', value)
}
</script>

<style scoped>
.recovery-period-select {
  width: 260px;
}

.period-hint {
  color: var(--perf-neutral-text);
  font-size: var(--font-size-mini);
}
</style>
