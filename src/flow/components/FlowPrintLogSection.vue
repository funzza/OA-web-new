<script setup lang="ts">
/**
 * 流程表单底部打印专用审批记录表（T-0112 / D29 #9）
 * 职责：
 * - 屏幕态完全隐藏（display: none），@media print 时在 .leave-form 最底部自动展开；
 * - 直接复用 FlowShell 共享日志源，零重复请求；
 * - 输出紧凑四列公文审批记录表（审批节点 | 办理人 / 状态 | 审批意见 | 办理时间），
 *   与主表单合力稳稳一页 A4 清晰打完。
 */

import { computed } from 'vue'
import type { FlowTaskLogItem } from '@/api/flow/inst'
import {
  classifyLogNodeVariant,
  normalizeLogSuggest,
  resolveLogStatusText,
  sortLogsChronologically
} from '../utils/flowLogPure'

const props = withDefaults(
  defineProps<{
    logs: readonly FlowTaskLogItem[]
  }>(),
  {
    logs: () => []
  }
)

interface PrintLogRow {
  key: string
  actName: string
  operatorAndStatus: string
  suggestText: string
  dealTime: string
}

const rows = computed<PrintLogRow[]>(() =>
  sortLogsChronologically(props.logs).map((item, idx) => {
    const variant = classifyLogNodeVariant(item)
    const statusText = resolveLogStatusText(item, variant)
    const userName = String(item.dealUserName ?? '').trim() || '系统'
    const dealTime =
      String(item.dealTime ?? '').trim() || String(item.createTime ?? '').trim() || '—'
    return {
      key: String(item.id ?? item.taskId ?? `print-log-${idx}`),
      actName: String(item.actName ?? '').trim() || '审批节点',
      operatorAndStatus: `${userName}（${statusText}）`,
      suggestText: normalizeLogSuggest(item.suggest) ?? '—',
      dealTime
    }
  })
)
</script>

<template>
  <section v-if="rows.length > 0" class="flow-print-log-section" aria-label="审批记录">
    <h3 class="print-log-title">审批记录</h3>
    <table class="print-log-table">
      <thead>
        <tr>
          <th class="col-node">审批节点</th>
          <th class="col-operator">办理人 / 状态</th>
          <th class="col-suggest">审批意见</th>
          <th class="col-time">办理时间</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row.key">
          <td class="col-node">{{ row.actName }}</td>
          <td class="col-operator">{{ row.operatorAndStatus }}</td>
          <td class="col-suggest">{{ row.suggestText }}</td>
          <td class="col-time oa-num">{{ row.dealTime }}</td>
        </tr>
      </tbody>
    </table>
  </section>
</template>

<style scoped lang="scss">
.flow-print-log-section {
  display: none;
}

@media print {
  .flow-print-log-section {
    display: block !important;
    margin-top: 8px;
    padding-top: 4px;
  }

  .print-log-title {
    margin: 0 0 4px;
    font-family: var(--font-family-head);
    font-size: 12px;
    font-weight: 700;
    line-height: 1.35;
    color: var(--text);
    break-after: avoid;
    page-break-after: avoid;
  }

  .print-log-table {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
    font-size: 11px;
    line-height: 1.35;
    color: var(--text);

    thead {
      display: table-header-group;
      break-after: avoid;
      page-break-after: avoid;
    }

    tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }

    th,
    td {
      border: 1px solid var(--line-strong);
      padding: 3px 6px;
      text-align: left;
      vertical-align: top;
      word-break: break-word;
    }

    th {
      background: var(--surface-2);
      font-weight: 600;
      color: var(--text);
    }

    td {
      background: var(--card);
      color: var(--text);
    }

    .col-node {
      width: 22%;
    }

    .col-operator {
      width: 22%;
    }

    .col-suggest {
      width: 36%;
      white-space: pre-wrap;
    }

    .col-time {
      width: 20%;
      white-space: nowrap;
    }
  }
}
</style>
