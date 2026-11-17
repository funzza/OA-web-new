<template>
  <div v-if="logs.length > 0" id="section-logs" class="fin-expense-task-log">
    <div class="task-log-title">流程审批记录</div>
    <div v-for="(log, idx) in logs" :key="idx" class="task-log-item">
      <span><strong>审批节点：</strong>{{ log.actName }}</span>
      <span><strong>审批人：</strong>{{ log.dealUserName }}</span>
      <span><strong>审批状态：</strong>{{ log.actionName }}</span>
      <span><strong>审批时间：</strong>{{ log.dealTime }}</span>
      <span class="w-full"><strong>审批意见：</strong>{{ log.suggest || '-' }}</span>
    </div>
  </div>
  <div v-else id="section-logs" />
</template>

<script setup lang="ts">
/**
 * 财务费用类流程表单 · 审批记录展示区（共享组件，T-0052）
 * 对照旧前端：ReimburseApply.vue 中"流程审批记录"区块（新仓
 * src/modules/flow/reimburse/views/ReimburseApplyView.vue:154-163 同构实现）。
 * 旧 fin_reimbursement 下 8 个表单的流程日志由 flow-log 页签承载，
 * 打印态下按报销表单既有做法在表单页附审批记录，保持新旧一致。
 */

import type { FlowTaskLogItem } from '@/api/flow/inst'

withDefaults(
  defineProps<{
    logs: FlowTaskLogItem[]
  }>(),
  {
    logs: () => []
  }
)
</script>

<style scoped lang="scss">
.fin-expense-task-log {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  margin-top: 14px;

  .task-log-title {
    font-size: var(--font-size-base);
    font-weight: bold;
    color: var(--blue);
    border-bottom: 1px solid var(--line);
    padding-bottom: 6px;
  }

  .task-log-item {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 16px;
    font-size: var(--font-size-small);
    color: var(--text);
    padding: 6px 0;
    border-bottom: 1px dashed var(--line);

    .w-full {
      width: 100%;
    }
  }
}
</style>
