<script setup lang="ts">
/**
 * 系统日历主视图
 * 对照旧前端：src/views/system/calendar/SysCalendar.vue:1-632
 * LI-076：① 废弃旧代码 getHoliday/getWorkDay 直接操作 DOM 上色的写法，
 *            全年 12 个月网格一律由响应式状态 buildCalendarDayState + 设计令牌渲染；
 *         ② 设置日期弹窗补齐取消与取消设置逻辑；
 *         ③ 保存设置分别调用 save/festival 与 save/weekendWorkDay 两个接口
 */
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { ArrowLeft, ArrowRight } from '@element-plus/icons-vue'
import WorkScheduleDialog from '../components/WorkScheduleDialog.vue'
import SystemCalendarDayDialog from '../components/SystemCalendarDayDialog.vue'
import {
  getThisYearFestivalApi,
  getThisYearWeekendWorkDayApi,
  getWorkScheduleTimesApi,
  saveFestivalApi,
  saveWeekendWorkDayApi
} from '@/api/system/entConfig'
import {
  buildCalendarDayState,
  buildYearMonths,
  getSeasonText,
  getWeekdayLabels,
  mergeExceptionDays,
  toDateKey,
  type CalendarDayState,
  type ExceptionDayMaps
} from '../composables/entConfigPure'
import type { CalendarDateType } from '../types'

const year = ref(new Date().getFullYear())
const todayKey = toDateKey(new Date())
const weekdayLabels = getWeekdayLabels()
const months = computed(() => buildYearMonths(year.value))
const seasonText = ref('')
const saving = ref(false)

const workScheduleDialogVisible = ref(false)
const dayDialogVisible = ref(false)
const activeDate = ref('')

/** 工作副本（含本次会话新增）与原快照（已持久化条目），用于变更判断与取消设置 */
const workingMaps = reactive<ExceptionDayMaps>({ festivalMap: {}, weekendWorkMap: {} })
const snapshotMaps = reactive<ExceptionDayMaps>({ festivalMap: {}, weekendWorkMap: {} })

/** 全年每日状态（节假日 > 调休上班 > 普通周末 > 普通工作日） */
const dayStates = computed<Record<string, CalendarDayState>>(() => {
  const result: Record<string, CalendarDayState> = {}
  months.value.forEach((month) => {
    month.weeks.forEach((week) => {
      week.forEach((day) => {
        result[day.date] = buildCalendarDayState(day.date, workingMaps)
      })
    })
  })
  return result
})

/** 有无变更：工作副本与原快照的 JSON 序列化比较 */
const hasChanges = computed(() => JSON.stringify(workingMaps) !== JSON.stringify(snapshotMaps))

/** 当前日期是否为已持久化条目（原快照中存在） */
const activeDayPersisted = computed(() => {
  const date = activeDate.value
  return (
    Object.prototype.hasOwnProperty.call(snapshotMaps.festivalMap, date) ||
    Object.prototype.hasOwnProperty.call(snapshotMaps.weekendWorkMap, date)
  )
})

/** 当前日期是否属于本次会话新增（工作副本有、原快照无），决定取消设置是否可用 */
const activeDayAdded = computed(() => {
  const date = activeDate.value
  const inWorking =
    Object.prototype.hasOwnProperty.call(workingMaps.festivalMap, date) ||
    Object.prototype.hasOwnProperty.call(workingMaps.weekendWorkMap, date)
  return inWorking && !activeDayPersisted.value
})

/** 单日格子类名：状态配色 + 邻月弱化 + 今天高亮 */
function dayClass(date: string, inMonth: boolean): string[] {
  const state = dayStates.value[date]
  const classes = [state ? `kind-${state.kind}` : 'kind-workday']
  if (!inMonth) classes.push('is-outside')
  if (date === todayKey) classes.push('is-today')
  return classes
}

/** 替换响应式映射内容（保持引用不变，确保模板依赖可追踪） */
function replaceMaps(target: ExceptionDayMaps, source: ExceptionDayMaps) {
  target.festivalMap = { ...source.festivalMap }
  target.weekendWorkMap = { ...source.weekendWorkMap }
}

/** 进入页面与切换年份时拉取节假日/调休上班列表，得到工作副本与原快照 */
async function loadExceptionDays() {
  try {
    const [festivalList, weekendWorkList] = await Promise.all([
      getThisYearFestivalApi(),
      getThisYearWeekendWorkDayApi()
    ])
    const maps = mergeExceptionDays(festivalList, weekendWorkList)
    replaceMaps(workingMaps, maps)
    replaceMaps(snapshotMaps, maps)
  } catch {
    ElMessage.warning('节假日数据加载失败')
  }
}

/** 当前工作时间模式（旧 SysCalendar.vue:315-327 传当天日期；防御 BD-001 空表或跨年冬令时返 "" / null） */
async function loadSeasonText() {
  try {
    const info = await getWorkScheduleTimesApi(todayKey)
    seasonText.value = getSeasonText(info && typeof info === 'object' ? info.season : undefined)
  } catch {
    seasonText.value = ''
  }
}

/** 切换年份并重载节假日数据 */
function changeYear(delta: number) {
  year.value += delta
  loadExceptionDays()
}

/** 打开设置日期弹窗 */
function openDayDialog(date: string) {
  activeDate.value = date
  dayDialogVisible.value = true
}

/** 确定：写入工作副本，选节假日则移除调休条目，选调休上班则移除节假日条目 */
function handleDayConfirm(payload: { date: string; type: CalendarDateType; note: string }) {
  const { date, type, note } = payload
  if (type === 0) {
    workingMaps.festivalMap[date] = note
    delete workingMaps.weekendWorkMap[date]
  } else {
    workingMaps.weekendWorkMap[date] = note
    delete workingMaps.festivalMap[date]
  }
  ElMessage.info('已加入待保存清单，请点击「保存设置」生效')
}

/** 取消设置：从工作副本移除该日期（仅本次会话新增条目可点） */
function handleDayCancelSetting() {
  const date = activeDate.value
  delete workingMaps.festivalMap[date]
  delete workingMaps.weekendWorkMap[date]
}

/** 保存设置：分别调用两个接口，全部成功后刷新快照，任一失败中止不刷新 */
async function handleSave() {
  if (!hasChanges.value) return
  saving.value = true
  try {
    for (const [date, note] of Object.entries(workingMaps.festivalMap)) {
      await saveFestivalApi({ year: date.slice(0, 4), date, note })
    }
    for (const [date, note] of Object.entries(workingMaps.weekendWorkMap)) {
      await saveWeekendWorkDayApi({ year: date.slice(0, 4), date, note })
    }
    await loadExceptionDays()
    ElMessage.success('保存成功')
  } catch {
    ElMessage.error('保存失败')
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  loadExceptionDays()
  loadSeasonText()
})
</script>

<template>
  <div class="system-calendar-view">
    <!-- 顶部工具卡 -->
    <div class="calendar-toolbar">
      <el-button @click="workScheduleDialogVisible = true">工作时间设置</el-button>
      <span class="season-text">当前工作时间模式：{{ seasonText }}</span>
      <el-button type="primary" :disabled="!hasChanges" :loading="saving" @click="handleSave">
        保存设置
      </el-button>
      <div class="year-switch">
        <el-button :icon="ArrowLeft" title="上一年" @click="changeYear(-1)" />
        <span class="year-label">{{ year }}年</span>
        <el-button :icon="ArrowRight" title="下一年" @click="changeYear(1)" />
      </div>
    </div>

    <!-- 全年 12 个月日历网格 -->
    <div class="calendar-grid">
      <div v-for="month in months" :key="month.month" class="month-card">
        <div class="month-title">{{ month.month }}月</div>
        <div class="week-row weekday-row">
          <span v-for="label in weekdayLabels" :key="label" class="weekday-cell">{{ label }}</span>
        </div>
        <div v-for="(week, weekIndex) in month.weeks" :key="weekIndex" class="week-row">
          <button
            v-for="day in week"
            :key="day.date"
            type="button"
            class="day-cell"
            :class="dayClass(day.date, day.inMonth)"
            @click="openDayDialog(day.date)"
          >
            <span class="day-number">{{ day.day }}</span>
            <span v-if="dayStates[day.date] && dayStates[day.date].note" class="day-note">
              {{ dayStates[day.date].note }}
            </span>
          </button>
        </div>
      </div>
    </div>

    <!-- 工作时间设置弹窗 -->
    <WorkScheduleDialog v-model="workScheduleDialogVisible" @saved="loadSeasonText" />

    <!-- 设置日期弹窗 -->
    <SystemCalendarDayDialog
      v-model="dayDialogVisible"
      :date="activeDate"
      :maps="workingMaps"
      :is-persisted="activeDayPersisted"
      :can-cancel-setting="activeDayAdded"
      @confirm="handleDayConfirm"
      @cancel-setting="handleDayCancelSetting"
    />
  </div>
</template>

<style scoped lang="scss">
.calendar-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
  padding: 16px 20px;
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  background-color: var(--card);
}

.season-text {
  font-size: var(--font-size-small);
  color: var(--text);
}

.year-switch {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.year-label {
  min-width: 64px;
  text-align: center;
  font-size: var(--font-size-small);
  color: var(--text);
}

.calendar-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 16px;
}

.month-card {
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  background-color: var(--card);
}

.month-title {
  margin-bottom: 8px;
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--text);
}

.week-row {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px;
  margin-bottom: 4px;
}

.weekday-row {
  margin-bottom: 6px;
}

.weekday-cell {
  padding: 2px 0;
  text-align: center;
  font-size: var(--font-size-mini);
  color: var(--muted);
}

.day-cell {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-height: 44px;
  padding: 4px 6px;
  border: 1px solid var(--line);
  border-radius: var(--radius-input);
  background-color: var(--card);
  color: var(--text);
  font-size: var(--font-size-small);
  text-align: left;
  cursor: pointer;

  &.kind-festival {
    background-color: var(--red-light-9);
    color: var(--red);
  }

  &.kind-weekendWork {
    background-color: var(--green-light-9);
    color: var(--green);
  }

  &.kind-weekend {
    color: var(--muted);
  }

  &.is-outside {
    color: var(--muted);
    opacity: 0.55;
  }

  &.is-today {
    box-shadow: inset 0 0 0 2px var(--blue);
    font-weight: 700;
  }
}

.day-number {
  line-height: 1.2;
}

.day-note {
  max-width: 100%;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: var(--font-size-mini);
  line-height: 1.2;
}
</style>
