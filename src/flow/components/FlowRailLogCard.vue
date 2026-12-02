<script setup lang="ts">
/**
 * 流程表单右栏内嵌紧凑审批日志卡（T-0112 / D29 #7）
 * 挂载于页签 1 右侧粘性栏 FlowNavRail 正下方（仅有效 procInstId 流程渲染）；
 * 直接消费 FlowShell 共享日志源，零重复请求；内部自带自适应轻滚动并支持一键跳转完整日志页签。
 */

import { computed } from 'vue'
import type { FlowTaskLogItem } from '@/api/flow/inst'
import {
  classifyLogNodeVariant,
  formatCompactLogTime,
  normalizeLogSuggest,
  resolveLogStatusText,
  sortLogsChronologically,
  type TimelineNodeVariant
} from '../utils/flowLogPure'

const props = withDefaults(
  defineProps<{
    logs: readonly FlowTaskLogItem[]
    loading?: boolean
    total?: number
  }>(),
  {
    loading: false,
    total: 0
  }
)

const emit = defineEmits<{
  (e: 'openFullLogs'): void
}>()

interface RailLogViewItem {
  key: string
  variant: TimelineNodeVariant
  actName: string
  statusText: string
  userName: string
  compactTime: string
  suggestText: string | null
}

const displayItems = computed<RailLogViewItem[]>(() =>
  sortLogsChronologically(props.logs).map((item, idx) => {
    const variant = classifyLogNodeVariant(item)
    const rawTime = String(item.dealTime ?? '').trim() || String(item.createTime ?? '').trim()
    return {
      key: String(item.id ?? item.taskId ?? `rail-log-${idx}`),
      variant,
      actName: String(item.actName ?? '').trim() || '审批节点',
      statusText: resolveLogStatusText(item, variant),
      userName: String(item.dealUserName ?? '').trim() || '系统',
      compactTime: formatCompactLogTime(rawTime),
      suggestText: normalizeLogSuggest(item.suggest)
    }
  })
)

const displayCount = computed(() => (props.total > 0 ? props.total : displayItems.value.length))

const hasMoreHidden = computed(
  () => props.total > displayItems.value.length && displayItems.value.length > 0
)
</script>

<template>
  <section class="card rail-log-card no-print" aria-label="审批日志">
    <header class="rail-log-header">
      <div class="rail-log-title-wrap">
        <h3 class="rail-log-title">审批日志</h3>
        <span v-if="displayCount > 0" class="rail-log-count oa-num">{{ displayCount }}</span>
      </div>
      <button type="button" class="rail-log-more-btn" @click="emit('openFullLogs')">
        完整日志 ↗
      </button>
    </header>

    <div v-if="props.loading && displayItems.length === 0" class="rail-log-state">
      正在加载审批日志...
    </div>

    <div v-else-if="displayItems.length === 0" class="rail-log-state">暂无审批记录</div>

    <ol v-else class="rail-log-list" aria-label="紧凑审批时间轴">
      <li
        v-for="(item, index) in displayItems"
        :key="item.key"
        class="rail-log-item"
        :class="`is-${item.variant}`"
      >
        <div class="rail-log-axis" aria-hidden="true">
          <span class="rail-log-dot" :class="`is-${item.variant}`" />
          <span v-if="index < displayItems.length - 1" class="rail-log-line" />
        </div>

        <div class="rail-log-body">
          <div class="rail-log-top">
            <strong class="rail-log-node" :title="item.actName">{{ item.actName }}</strong>
            <span class="rail-log-status" :class="`is-${item.variant}`">
              {{ item.statusText }}
            </span>
          </div>
          <div class="rail-log-meta">
            <span class="rail-log-user">{{ item.userName }}</span>
            <span class="rail-log-sep" aria-hidden="true">·</span>
            <time class="rail-log-time oa-num">{{ item.compactTime }}</time>
          </div>
          <p v-if="item.suggestText" class="rail-log-suggest">
            {{ item.suggestText }}
          </p>
        </div>
      </li>
    </ol>

    <div v-if="hasMoreHidden" class="rail-log-footnote">
      仅展示前 {{ displayItems.length }} 条，点击「完整日志」查看全部
    </div>
  </section>
</template>

<style scoped lang="scss">
.rail-log-card {
  padding: 12px 12px 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  background: var(--card);
  box-shadow: var(--shadow-base);
  min-width: 0;
}

.rail-log-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 0 2px 10px;
  margin-bottom: 10px;
  border-bottom: 1px solid var(--line-soft);
}

.rail-log-title-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.rail-log-title {
  margin: 0;
  font-family: var(--font-family-head);
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--form-index-title);
}

.rail-log-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  min-height: 20px;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--blue-pale);
  color: var(--blue);
  font-size: var(--font-size-mini);
  font-weight: 600;
  line-height: 1.2;
}

.rail-log-more-btn {
  border: 0;
  background: transparent;
  padding: 2px 4px;
  border-radius: 6px;
  font-size: var(--font-size-mini);
  font-weight: 500;
  color: var(--blue);
  cursor: pointer;
  white-space: nowrap;
  transition:
    background var(--motion-fast) var(--ease-standard),
    color var(--motion-fast) var(--ease-standard);

  &:hover {
    background: var(--blue-pale);
    color: var(--blue-hover);
  }
}

.rail-log-state {
  padding: 18px 8px;
  text-align: center;
  font-size: var(--font-size-mini);
  color: var(--muted);
}

.rail-log-list {
  list-style: none;
  margin: 0;
  padding: 2px 4px 2px 2px;
  max-height: clamp(220px, calc(100vh - 380px), 460px);
  overflow-y: auto;
  scrollbar-width: thin;
}

.rail-log-item {
  display: grid;
  grid-template-columns: 14px minmax(0, 1fr);
  gap: 8px;
  padding-bottom: 10px;

  &:last-child {
    padding-bottom: 0;
  }
}

.rail-log-axis {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.rail-log-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  margin-top: 5px;
  flex-shrink: 0;

  &.is-completed {
    background: var(--green);
  }

  &.is-returned {
    background: var(--red);
  }

  &.is-recalled {
    background: var(--muted);
  }

  &.is-pending {
    background: var(--card);
    border: 2px solid var(--blue);
    box-shadow: 0 0 0 2px var(--blue-pale);
  }
}

.rail-log-line {
  width: 1.5px;
  flex: 1;
  min-height: 12px;
  margin-top: 4px;
  background: var(--line);
}

.rail-log-body {
  min-width: 0;
}

.rail-log-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.rail-log-node {
  font-size: var(--font-size-mini);
  font-weight: 600;
  color: var(--text);
  line-height: 1.4;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.rail-log-status {
  display: inline-flex;
  align-items: center;
  min-height: 20px;
  padding: 1px 7px;
  border-radius: 999px;
  font-size: var(--font-size-mini);
  font-weight: 600;
  line-height: 1.25;
  white-space: nowrap;
  flex-shrink: 0;

  &.is-completed {
    color: var(--green);
    background: var(--green-soft);
  }

  &.is-returned {
    color: var(--red);
    background: var(--red-soft);
  }

  &.is-recalled {
    color: var(--muted);
    background: var(--surface-2);
  }

  &.is-pending {
    color: var(--blue);
    background: var(--blue-pale);
  }
}

.rail-log-meta {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 2px;
  font-size: var(--font-size-mini);
  color: var(--muted);
  line-height: 1.4;
}

.rail-log-user {
  color: var(--text-2);
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 84px;
}

.rail-log-sep {
  color: var(--line-strong);
  flex-shrink: 0;
}

.rail-log-time {
  white-space: nowrap;
  flex-shrink: 0;
}

.rail-log-suggest {
  margin: 5px 0 0;
  padding: 5px 8px;
  border-radius: 6px;
  background: var(--surface-2);
  border: 1px solid var(--line-soft);
  font-size: var(--font-size-mini);
  line-height: 1.45;
  color: var(--text-2);
  word-break: break-word;
  white-space: pre-wrap;
}

.rail-log-footnote {
  margin-top: 8px;
  padding-top: 6px;
  border-top: 1px solid var(--line-soft);
  font-size: var(--font-size-mini);
  color: var(--muted);
  text-align: center;
}
</style>
