<template>
  <FlowSection
    v-if="logs.length > 0"
    id="section-logs"
    :number="number"
    title="审批记录"
    subtitle="历史审批流转与处理意见"
  >
    <div class="fin-expense-task-log">
      <div v-for="(log, idx) in logs" :key="idx" class="task-log-item">
        <span><strong>审批节点：</strong>{{ log.actName }}</span>
        <span><strong>审批人：</strong>{{ log.dealUserName }}</span>
        <span><strong>审批状态：</strong>{{ log.actionName }}</span>
        <span><strong>审批时间：</strong>{{ log.dealTime }}</span>
        <span class="w-full"><strong>审批意见：</strong>{{ log.suggest || '—' }}</span>
      </div>
    </div>
  </FlowSection>
</template>

<script setup lang="ts">
/**
 * 财务费用类流程表单 · 审批记录展示区（共享组件，T-0052 / W3-04 P1-2 修复）
 * 仅在存在审批记录时挂载完整 FlowSection（与右侧 FlowNavRail 动态序号 100% 同步），
 * 移除无记录时的空锚点占位，消除新建态幽灵导航与跳号。
 */

import FlowSection from '@/flow/components/FlowSection.vue'
import type { FlowTaskLogItem } from '@/api/flow/inst'

withDefaults(
  defineProps<{
    logs: FlowTaskLogItem[]
    /** 由父视图 sections 动态分配的连续序号 */
    number?: string | number
  }>(),
  {
    logs: () => [],
    number: undefined
  }
)
</script>

<style scoped lang="scss">
.fin-expense-task-log {
  display: flex;
  flex-direction: column;
  gap: 8px;

  .task-log-item {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 16px;
    font-size: var(--font-size-small);
    color: var(--text);
    padding: 8px 0;
    border-bottom: 1px dashed var(--line);

    &:last-child {
      border-bottom: 0;
      padding-bottom: 0;
    }

    .w-full {
      width: 100%;
    }
  }
}
</style>
