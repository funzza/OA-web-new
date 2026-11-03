<template>
  <el-card class="schedule-card" shadow="never">
    <template #header>
      <div class="card-header-row">
        <HomeCardTitle :icon="Calendar">工作日程</HomeCardTitle>
        <el-button link type="primary" class="more-link" @click="handleMore"> 更多 &gt; </el-button>
      </div>
    </template>

    <div class="schedule-filter-row">
      <el-date-picker
        :model-value="selectedDay"
        type="date"
        placeholder="选择日期"
        format="YYYY-MM-DD"
        value-format="YYYY-MM-DD"
        size="small"
        class="date-picker-input"
        @update:model-value="emit('update:selectedDay', $event)"
      />
      <el-button type="primary" size="small" :loading="loading" @click="emit('query')">
        查询
      </el-button>
    </div>

    <div class="schedule-list-container">
      <div v-if="schedules.length === 0" class="empty-tip">当日暂无日程安排</div>
      <ul v-else class="schedule-list">
        <li
          v-for="item in schedules"
          :key="String(item.schId || item.startTime)"
          class="schedule-item"
        >
          <div class="schedule-time">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              class="cal-svg"
            >
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
            <span>{{ formatRange(item.startTime, item.endTime) }}</span>
          </div>
          <span class="schedule-title" :title="item.schTitle || item.schTypeName">
            {{ item.schTitle || item.schTypeName || '未命名日程' }}
          </span>
        </li>
      </ul>
    </div>

    <div class="schedule-action-bar">
      <el-button link type="primary" class="add-schedule-btn" @click="dialogVisible = true">
        + 新增日程
      </el-button>
    </div>

    <ScheduleCreateDialog v-model:visible="dialogVisible" @success="handleScheduleCreated" />
  </el-card>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import type { ScheduleItem } from '@/api'
import { Calendar } from '@element-plus/icons-vue'
import HomeCardTitle from './HomeCardTitle.vue'
import ScheduleCreateDialog from './ScheduleCreateDialog.vue'

withDefaults(
  defineProps<{
    selectedDay?: string
    schedules?: ScheduleItem[]
    loading?: boolean
  }>(),
  {
    selectedDay: '',
    schedules: () => [],
    loading: false
  }
)

const emit = defineEmits<{
  (e: 'update:selectedDay', val: string): void
  (e: 'query'): void
}>()

const router = useRouter()
const dialogVisible = ref<boolean>(false)

function formatTime(val?: number | string): string {
  if (!val) return ''
  const d = new Date(val)
  if (isNaN(d.getTime())) return String(val)
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const h = String(d.getHours()).padStart(2, '0')
  const min = String(d.getMinutes()).padStart(2, '0')
  return `${m}-${day} ${h}:${min}`
}

function formatRange(start?: number | string, end?: number | string): string {
  return `${formatTime(start)} ~ ${formatTime(end)}`
}

function handleMore(): void {
  void router.push('/personal/index')
}

function handleScheduleCreated(): void {
  emit('query')
}
</script>

<style scoped lang="scss">
.schedule-card {
  border-radius: var(--radius-card);
  border: 1px solid var(--line);
  background-color: var(--card);
}

.card-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.more-link {
  font-size: var(--font-size-mini);
  color: var(--muted);

  &:hover {
    color: var(--blue);
  }
}

.schedule-filter-row {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.date-picker-input {
  flex: 1;
}

.schedule-list-container {
  min-height: 120px;
}

.schedule-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.schedule-item {
  padding: 8px 2px;
  border-bottom: 1px solid var(--divider-color);
  font-size: var(--font-size-small);

  &:last-child {
    border-bottom: none;
  }
}

.schedule-time {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--blue);
  font-size: var(--font-size-mini);
  margin-bottom: 2px;
}

.cal-svg {
  width: 13px;
  height: 13px;
}

.schedule-title {
  display: block;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.empty-tip {
  padding: 24px 0;
  text-align: center;
  color: var(--muted);
  font-size: var(--font-size-mini);
}

.schedule-action-bar {
  padding-top: 10px;
  margin-top: 8px;
  border-top: 1px solid var(--line);
  text-align: center;
}

.add-schedule-btn {
  font-size: var(--font-size-small);
  font-weight: 500;
}
</style>
