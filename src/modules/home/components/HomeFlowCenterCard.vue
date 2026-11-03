<template>
  <el-card class="flow-center-card" shadow="never">
    <template #header>
      <div class="card-header-row">
        <div class="card-title-group">
          <HomeCardTitle :icon="Connection">流程中心</HomeCardTitle>
        </div>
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
        <span class="empty-icon-wrap">
          <el-icon><Check /></el-icon>
        </span>
        <strong>{{ activeType === 1 ? '当前暂无待办事宜' : '当前暂无已办事宜' }}</strong>
        <button type="button" class="empty-link" @click="handleCreate">
          新建流程
          <el-icon><Right /></el-icon>
        </button>
      </div>

      <ul v-else class="flow-task-list">
        <li
          v-for="(task, idx) in tasks"
          :key="String(task.taskId || task.wfInstId || idx)"
          class="flow-task-item"
          @click="emit('select', task)"
        >
          <span class="task-title">
            {{ task.wfTitle || '无标题流程' }}
          </span>
          <span class="task-creator">{{ task.createMan || '' }}</span>
          <time class="task-date">{{ formatMonthDay(task.createTime) }}</time>
        </li>
      </ul>
    </div>
  </el-card>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { Check, Connection, Right } from '@element-plus/icons-vue'
import type { FlowTaskItem } from '@/api'
import { formatMonthDay } from '../composables/formatDate'
import HomeCardTitle from './HomeCardTitle.vue'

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

function handleSwitch(type: number): void {
  if (type !== props.activeType) {
    emit('switch', type)
  }
}

function handleCreate(): void {
  void router.push('/flow/new')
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
  gap: 10px;
}

.card-title-group {
  flex: 1;
  min-width: 0;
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
  display: flex;
  align-items: center;
  gap: 10px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--text);

  &::before {
    content: '';
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: var(--dot-color);
    flex: none;
  }
}

.flow-task-item:hover .task-title::before {
  background: var(--blue);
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
  gap: 14px;
  padding: 4px 3px;
  color: var(--muted);

  strong {
    font-size: var(--font-size-small);
    font-weight: 500;
    color: var(--muted);
  }
}

.empty-icon-wrap {
  width: 41px;
  height: 41px;
  border-radius: 50%;
  background-color: var(--empty-icon-bg);
  color: var(--empty-icon-color);
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
  font-size: 21px;
}

.empty-link {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: var(--font-size-small);
  color: var(--blue);
  white-space: nowrap;
  cursor: pointer;
  background: transparent;
  border: none;
  padding: 0;

  &:hover {
    color: var(--blue-hover);
  }
}

@media (max-width: 540px) {
  .flow-empty-state {
    flex-wrap: wrap;
    gap: 11px;
  }
}
</style>
