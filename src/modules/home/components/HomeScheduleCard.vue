<template>
  <section class="schedule-card" aria-label="工作日程">
    <header class="card-header-row">
      <HomeCardTitle :icon="Calendar">工作日程</HomeCardTitle>
      <div class="header-actions">
        <button type="button" class="add-btn" @click="dialogVisible = true">+ 新建</button>
        <button type="button" class="card-more-link" @click="handleMore">更多 &gt;</button>
      </div>
    </header>

    <!-- 7 日横向周条 -->
    <div class="week-strip" role="tablist" aria-label="选择日程日期">
      <button
        v-for="cell in weekCells"
        :key="cell.dateStr"
        type="button"
        role="tab"
        class="day-cell"
        :class="{ 'is-selected': cell.isSelected, 'is-today': cell.isToday }"
        :aria-selected="cell.isSelected"
        @click="handleSelectDay(cell.dateStr)"
      >
        <span class="day-week">{{ cell.weekLabel }}</span>
        <b class="day-num oa-num">{{ cell.dayNum }}</b>
        <i
          class="day-dot"
          :class="{ 'has-event': cell.isSelected && schedules.length > 0 }"
          aria-hidden="true"
        />
      </button>
    </div>

    <!-- 任意日期跳转控件 -->
    <div class="schedule-date-row">
      <el-date-picker
        :model-value="selectedDay"
        type="date"
        placeholder="跳转指定日期"
        format="YYYY-MM-DD"
        value-format="YYYY-MM-DD"
        size="small"
        class="date-picker-input"
        @update:model-value="handlePickerChange"
      />
      <el-button size="small" :loading="loading" @click="emit('query')">刷新</el-button>
    </div>

    <!-- 时间轴日程列表 -->
    <div v-loading="loading" class="schedule-list-container">
      <div v-if="schedules.length === 0" class="empty-tip">当日暂无日程安排</div>
      <ul v-else :key="selectedDay" class="schedule-timeline">
        <li
          v-for="(item, idx) in schedules"
          :key="String(item.schId || item.startTime || idx)"
          class="timeline-item"
        >
          <time class="timeline-time oa-num">
            <span>{{ formatClock(item.startTime) }}</span>
            <small>{{ formatClock(item.endTime) }}</small>
          </time>
          <span
            class="timeline-bar"
            :class="`bar-${resolvePriorityLevel(item.importance)}`"
            aria-hidden="true"
          />
          <div class="timeline-body">
            <strong class="schedule-title" :title="item.schTitle || item.schTypeName">
              {{ item.schTitle || item.schTypeName || '未命名日程' }}
            </strong>
            <div class="schedule-meta">
              <span v-if="item.schTypeName" class="type-pill">{{ item.schTypeName }}</span>
              <span v-if="item.schRecord" class="record-text">{{ item.schRecord }}</span>
            </div>
          </div>
        </li>
      </ul>
    </div>

    <ScheduleCreateDialog v-model:visible="dialogVisible" @success="handleScheduleCreated" />
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Calendar } from '@element-plus/icons-vue'
import type { ScheduleItem } from '@/api'
import {
  buildWeekStrip,
  formatScheduleClock,
  resolvePriorityLevel
} from '../composables/homePresentation'
import HomeCardTitle from './HomeCardTitle.vue'
import ScheduleCreateDialog from './ScheduleCreateDialog.vue'

const props = withDefaults(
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

const weekCells = computed(() => buildWeekStrip(props.selectedDay))

function formatClock(val?: number | string): string {
  return formatScheduleClock(val)
}

function handleSelectDay(dateStr: string): void {
  if (dateStr !== props.selectedDay) {
    emit('update:selectedDay', dateStr)
  }
  emit('query')
}

function handlePickerChange(val: string | null): void {
  const nextVal = val || ''
  emit('update:selectedDay', nextVal)
  if (nextVal) {
    emit('query')
  }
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
  background: var(--card);
  box-shadow: var(--shadow-base);
  overflow: hidden;
}

.card-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 15px 18px 10px;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.add-btn {
  border: 0;
  background: var(--blue-pale);
  color: var(--blue);
  font-size: var(--font-size-mini);
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 6px;
  cursor: pointer;
  transition:
    background-color var(--motion-fast) var(--ease-standard),
    color var(--motion-fast) var(--ease-standard);

  &:hover {
    background: var(--blue);
    color: var(--on-primary);
  }
}

.card-more-link {
  border: 0;
  background: transparent;
  padding: 4px 6px;
  border-radius: 6px;
  font-size: var(--font-size-mini);
  color: var(--muted);
  cursor: pointer;

  &:hover {
    color: var(--blue);
    background: var(--blue-pale);
  }
}

.week-strip {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 4px;
  padding: 4px 14px 12px;
}

.day-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 7px 2px;
  border: 0;
  border-radius: var(--radius-button);
  background: transparent;
  color: var(--muted);
  cursor: pointer;
  transition:
    background-color var(--motion-fast) var(--ease-standard),
    color var(--motion-fast) var(--ease-standard),
    transform var(--motion-fast) var(--ease-out);

  &:hover {
    background: var(--surface-2);
    color: var(--text);
  }

  &.is-today:not(.is-selected) .day-num {
    color: var(--blue);
  }

  &.is-selected {
    background: var(--primary-gradient);
    color: var(--hero-muted);
    box-shadow: var(--shadow-primary);

    .day-num {
      color: var(--on-primary);
    }

    .day-dot.has-event {
      background: var(--on-primary);
    }
  }
}

.day-week {
  font-size: var(--font-size-mini);
  line-height: 1.2;
}

.day-num {
  font-size: var(--font-size-base);
  line-height: 1.3;
  font-weight: 600;
  color: var(--text);
}

.day-dot {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: transparent;

  &.has-event {
    background: var(--blue);
  }
}

.schedule-date-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 18px 12px;
}

.date-picker-input {
  flex: 1;
}

.schedule-list-container {
  min-height: 120px;
  padding: 0 18px 16px;
}

.schedule-timeline {
  list-style: none;
  padding: 0;
  margin: 0;
  animation: oa-rise-sm var(--motion-slow) var(--ease-out) both;
}

.timeline-item {
  display: grid;
  grid-template-columns: 56px 3px minmax(0, 1fr);
  gap: 12px;
  padding: 9px 0;
  border-top: 1px solid var(--line-soft);

  &:first-child {
    border-top: 0;
  }
}

.timeline-time {
  font-size: var(--font-size-caption);
  font-weight: 600;
  line-height: 1.35;
  color: var(--text-2);

  small {
    display: block;
    font-size: var(--font-size-mini);
    font-weight: 400;
    color: var(--muted);
  }
}

.timeline-bar {
  border-radius: 2px;
  background: var(--blue);

  &.bar-urgent {
    background: var(--red);
  }

  &.bar-high {
    background: var(--warn);
  }
}

.timeline-body {
  min-width: 0;
}

.schedule-title {
  display: block;
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.schedule-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 3px;
  font-size: var(--font-size-mini);
  color: var(--muted);
  min-width: 0;
}

.type-pill {
  flex-shrink: 0;
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--surface-2);
  color: var(--text-2);
  font-size: var(--font-size-mini);
}

.record-text {
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.empty-tip {
  padding: 28px 0;
  text-align: center;
  color: var(--muted);
  font-size: var(--font-size-mini);
}
</style>
