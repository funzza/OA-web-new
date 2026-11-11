<script setup lang="ts">
/**
 * 项目台账顶部固定汇总卡片（T-0032）
 * 对照旧 Detail.vue:945-1047。
 */
import { computed } from 'vue'
import { useProjectFormContext } from '../../composables/useProjectForm'
import { calcOutputPercent, joinRegionName } from '../../composables/useProjectCorePure'
import type { ProjectFrozenData, ProjectOutputStat } from '@/api/project/coreTypes'

const props = withDefaults(
  defineProps<{ outputStat?: ProjectOutputStat; frozen?: ProjectFrozenData }>(),
  { outputStat: () => ({}), frozen: () => ({}) }
)
const emit = defineEmits<{
  (e: 'show-window', category: number | string): void
  (e: 'open-material'): void
  (e: 'link-legal'): void
}>()
const form = useProjectFormContext()
const percent = computed(() => calcOutputPercent(props.outputStat.output, form.bidPrice))
</script>

<template>
  <div class="project-summary-card card">
    <div class="summary-row">
      <span class="summary-label">项目名称：</span
      ><span class="summary-value">{{ form.projectName }}</span>
      <span class="summary-label">项目所在地：</span
      ><span class="summary-value">{{ joinRegionName(form.provinceName, form.cityName) }}</span>
    </div>
    <div class="summary-row">
      <span class="summary-label">中标时间：</span
      ><span class="summary-value">{{ form.bidDate }}</span>
      <span class="summary-label">中标价(万元)：</span
      ><span class="summary-value">{{ form.bidPrice }}</span>
      <span class="summary-label">决算价(万元)：</span
      ><span class="summary-value">{{ form.finalPrice }}</span>
    </div>
    <div class="summary-row">
      <span class="summary-label">开累完成产值(元)：</span
      ><span class="summary-value">{{ props.outputStat.output }}</span>
      <span class="summary-label">开累完成比例：</span
      ><span class="summary-value">{{ percent }}</span>
      <span class="summary-label">开累批复计量(元)：</span
      ><span class="summary-value">{{ props.outputStat.metering }}</span>
      <span class="summary-label">开累支付(元)：</span
      ><span class="summary-value">{{ props.outputStat.realrojectfunds }}</span>
    </div>
    <div class="summary-row">
      <span class="summary-label">人工费：</span
      ><el-button type="primary" link @click="emit('show-window', 1)">{{
        form.humanContractNum
      }}</el-button>
      <span class="summary-label">材料费：</span
      ><el-button type="primary" link @click="emit('open-material')">{{
        form.materialsContractNum
      }}</el-button>
      <span class="summary-label">机械费：</span
      ><el-button type="primary" link @click="emit('show-window', 3)">{{
        form.machineContractNum
      }}</el-button>
      <span class="summary-label">其他费：</span
      ><el-button type="primary" link @click="emit('show-window', 4)">{{
        form.otherContractNum
      }}</el-button>
    </div>
    <div class="summary-row legal-row">
      <span class="summary-title">法务诉讼情况（针对整个项目）</span>
      <span
        >案件数量：<el-button type="primary" link @click="emit('link-legal')">{{
          props.frozen.frozenNum ?? 0
        }}</el-button>
        个</span
      >
      <span
        >冻结金额：<strong class="frozen-amount">{{ props.frozen.frozenAccount ?? 0 }}</strong>
        元</span
      >
    </div>
  </div>
</template>

<style scoped lang="scss">
.project-summary-card {
  margin-bottom: 12px;
  padding: 16px 20px;
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  background-color: var(--card);
}

.summary-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 40px;
  margin-bottom: 10px;
  font-size: var(--font-size-small);
  color: var(--text);
}

.summary-label {
  color: var(--muted);
}
.summary-value {
  font-weight: 600;
  color: var(--text);
}
.summary-title {
  width: 100%;
  font-weight: 600;
  color: var(--blue);
}
.legal-row {
  gap: 8px 24px;
}
.frozen-amount {
  color: var(--red);
}
</style>
