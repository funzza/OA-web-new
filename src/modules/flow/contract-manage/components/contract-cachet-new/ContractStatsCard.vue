<script setup lang="ts">
/**
 * 项目已审 / 待审合同统计展示条（/flow/contractcachetapplynew）
 * 对照旧前端：ContractCachetApplyNew.vue:32-61, 1668-1715
 * 后端：ProjectContractController.java:240-245 -> StmPccRecordServiceImpl.summarizedContractStats
 */
import type { ContractStatsSummaryView } from '../../types'
import { formatSafeNumericText } from '../../utils/contractManagePure'

const props = withDefaults(
  defineProps<{
    stats: ContractStatsSummaryView
    projectPrice?: string | number | null
    loading?: boolean
    canOpenMaterial?: boolean
  }>(),
  {
    projectPrice: '',
    loading: false,
    canOpenMaterial: false
  }
)

const emit = defineEmits<{
  (e: 'open-material-dialog'): void
}>()
</script>

<template>
  <section v-loading="props.loading" class="contract-stats-card">
    <div class="stats-header">
      <div class="stats-bid-line">
        <span class="stats-title">项目合同统计汇总</span>
        <span class="bid-chip">
          工程造价/中标价：
          <strong class="oa-num">{{ formatSafeNumericText(props.projectPrice, '--') }}</strong>
          万元
        </span>
      </div>
      <el-button
        v-if="props.canOpenMaterial"
        type="primary"
        plain
        size="small"
        class="print-none"
        @click="emit('open-material-dialog')"
      >
        查看材料清单归总
      </el-button>
    </div>

    <div class="stats-grid">
      <div class="stats-panel stats-panel--valid">
        <div class="panel-summary">
          <span>已通过审核签订合同</span>
          <strong class="amount oa-num">{{ props.stats.validContractsCount }}</strong>
          <span>份，金额(含税)</span>
          <strong class="amount oa-num">{{ props.stats.validContractsTotalAmount }}</strong>
          <span>万元，占中标价</span>
          <strong class="amount oa-num"
            >{{ props.stats.validContractsTotalAmountPercentage }}%</strong
          >
        </div>
        <div class="panel-breakdown">
          <span>
            材料费(含税)：<strong class="oa-num">{{
              props.stats.validContractTotalAmountMaterial
            }}</strong>
            万元
          </span>
          <span>
            人工费(含税)：<strong class="oa-num">{{
              props.stats.validContractTotalAmountLabor
            }}</strong>
            万元
          </span>
          <span>
            机械费(含税)：<strong class="oa-num">{{
              props.stats.validContractTotalAmountMachine
            }}</strong>
            万元
          </span>
          <span>
            其他(含税)：<strong class="oa-num">{{
              props.stats.validContractTotalAmountOther
            }}</strong>
            万元
          </span>
        </div>
      </div>

      <div class="stats-panel stats-panel--pending">
        <div class="panel-summary">
          <span>待审核签订合同</span>
          <strong class="amount oa-num">{{ props.stats.pendingApprovalContractsCount }}</strong>
          <span>份，金额(含税)</span>
          <strong class="amount oa-num">{{
            props.stats.pendingApprovalContractsTotalAmount
          }}</strong>
          <span>万元，占中标价</span>
          <strong class="amount oa-num">
            {{ props.stats.pendingApprovalContractsTotalAmountPercentage }}%
          </strong>
        </div>
        <div class="panel-breakdown">
          <span>
            材料费(含税)：<strong class="oa-num">{{
              props.stats.pendingApprovalContractTotalAmountMaterial
            }}</strong>
            万元
          </span>
          <span>
            人工费(含税)：<strong class="oa-num">{{
              props.stats.pendingApprovalContractTotalAmountLabor
            }}</strong>
            万元
          </span>
          <span>
            机械费(含税)：<strong class="oa-num">{{
              props.stats.pendingApprovalContractTotalAmountMachine
            }}</strong>
            万元
          </span>
          <span>
            其他(含税)：<strong class="oa-num">{{
              props.stats.pendingApprovalContractTotalAmountOther
            }}</strong>
            万元
          </span>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped lang="scss">
.contract-stats-card {
  margin-bottom: 18px;
  padding: 14px 16px;
  border-radius: var(--radius-tile);
  border: 1px solid var(--line);
  background: var(--surface-2);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.stats-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.stats-bid-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

.stats-title {
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--text);
}

.bid-chip {
  font-size: var(--font-size-small);
  color: var(--text-2);

  strong {
    color: var(--blue);
    margin: 0 2px;
  }
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.stats-panel {
  padding: 12px 14px;
  border-radius: var(--radius-input);
  background: var(--card);
  border: 1px solid var(--line-soft);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.panel-summary {
  font-size: var(--font-size-small);
  color: var(--text);
  line-height: 1.7;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px;

  .amount {
    font-size: var(--font-size-medium);
    font-weight: 700;
    color: var(--red);
  }
}

.panel-breakdown {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px 12px;
  font-size: var(--font-size-caption);
  color: var(--text-2);

  strong {
    color: var(--text);
    font-weight: 600;
  }
}

@media (max-width: 900px) {
  .stats-grid {
    grid-template-columns: 1fr;
  }
}

@media print {
  .print-none {
    display: none !important;
  }
}
</style>
