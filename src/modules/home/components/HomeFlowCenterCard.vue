<template>
  <el-card class="flow-center-card" shadow="never">
    <template #header>
      <div class="card-header-row">
        <div class="segmented-tabs">
          <button
            type="button"
            class="seg-btn"
            :class="{ active: activeType === 1 }"
            @click="handleSwitch(1)"
          >
            待办事宜
          </button>
          <button
            type="button"
            class="seg-btn"
            :class="{ active: activeType === 2 }"
            @click="handleSwitch(2)"
          >
            已办事宜
          </button>
        </div>

        <el-button link type="primary" class="more-link" @click="handleMore"> 更多 &gt; </el-button>
      </div>
    </template>

    <div v-loading="loading" class="flow-list-container">
      <div v-if="tasks.length === 0" class="flow-empty-state">
        <div class="empty-icon-wrap">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            class="check-svg"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </div>
        <strong>{{ activeType === 1 ? '暂无待办事宜' : '暂无已办事宜' }}</strong>
      </div>

      <ul v-else class="flow-task-list">
        <li
          v-for="(task, idx) in tasks"
          :key="String(task.taskId || task.wfInstId || idx)"
          class="flow-task-item"
          @click="emit('select', task)"
        >
          <span class="task-title">
            <span class="task-idx">{{ idx + 1 }}.</span>
            {{ task.wfTitle || '无标题流程' }}
          </span>
          <span class="task-creator">{{ task.createMan || '' }}</span>
          <time class="task-date">{{ formatDate(task.createTime) }}</time>
        </li>
      </ul>
    </div>
  </el-card>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import type { FlowTaskItem } from '@/api'

const props = withDefaults(
  defineProps<{
    activeType?: number
    tasks?: FlowTaskItem[]
    loading?: boolean
  }>(),
  {
    activeType: 1,
    tasks: () => [],
    loading: false
  }
)

const emit = defineEmits<{
  (e: 'switch', type: number): void
  (e: 'select', item: FlowTaskItem): void
}>()

const router = useRouter()

function formatDate(dateStr?: string): string {
  if (!dateStr) return ''
  return dateStr.slice(0, 10)
}

function handleSwitch(type: number): void {
  if (type !== props.activeType) {
    emit('switch', type)
  }
}

function handleMore(): void {
  const target = props.activeType === 1 ? '/flow/waitdeal' : '/flow/dealed'
  void router.push(target)
}
</script>

<style scoped lang="scss">
.flow-center-card {
  border-radius: var(--radius-card);
  border: 1px solid var(--line);
  background-color: var(--card);
}

.card-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.segmented-tabs {
  display: flex;
  background-color: var(--bg);
  border-radius: var(--radius-button);
  padding: 3px;
  gap: 2px;
}

.seg-btn {
  font-size: var(--font-size-small);
  background: transparent;
  color: var(--muted);
  border: none;
  padding: 4px 12px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.16s;

  &.active {
    background-color: var(--card);
    color: var(--blue);
    font-weight: 600;
    box-shadow: var(--segmented-active-shadow);
  }
}

.more-link {
  font-size: var(--font-size-mini);
  color: var(--muted);

  &:hover {
    color: var(--blue);
  }
}

.flow-list-container {
  min-height: 220px;
}

.flow-task-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.flow-task-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 4px;
  border-bottom: 1px solid var(--divider-color);
  cursor: pointer;
  font-size: var(--font-size-small);

  &:hover {
    color: var(--blue);

    .task-title {
      color: var(--blue);
    }
  }

  &:last-child {
    border-bottom: none;
  }
}

.task-title {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--text);
}

.task-idx {
  margin-right: 4px;
  color: var(--muted);
}

.task-creator {
  width: 90px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--muted);
  font-size: var(--font-size-mini);
}

.task-date {
  color: var(--muted);
  font-size: var(--font-size-mini);
  flex-shrink: 0;
}

.flow-empty-state {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 48px 0;
  color: var(--muted);

  strong {
    font-size: var(--font-size-small);
    font-weight: 500;
  }
}

.empty-icon-wrap {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background-color: var(--empty-icon-bg);
  color: var(--empty-icon-color);
  display: flex;
  align-items: center;
  justify-content: center;
}

.check-svg {
  width: 18px;
  height: 18px;
}
</style>
