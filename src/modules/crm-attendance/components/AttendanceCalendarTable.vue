<script setup lang="ts">
/**
 * 月度考勤日历矩阵表格（任务卡 T-0023，考勤记录管理与我的考勤共用）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - attendanceManage/index.vue:79-98,131-135,289-325（打卡明细 el-table + 动态日列 + 行数据组装）
 * - MyAttendance.vue:28-47,197-233（同构）
 *
 * LI-096 修复：动态列由 buildCalendarDayColumns 生成，空列表/空 checkinDayDataVoList 时
 * 仅渲染固定列（旧 :295/:202 直接读 list[0].checkinDayDataVoList 抛 TypeError）。
 * 表头底色改用设计令牌（旧 :86 硬编码 #f5f7fa/#606266）；单元格状态文字着色对照后端
 * 导出着色规则 AttendanceHandle.java:162-188（异常→红、假→绿、出差外出→蓝）。
 * rows 行类型与 assemblyCalendarRows 共用 AttendanceCalendarRow（modules/crm-attendance/types.ts）。
 */
import { computed } from 'vue'
import OaErrorState from '@/components/error-state/OaErrorState.vue'
import type { CalendarDayColumn } from '../composables/crmAttendancePure'
import { CALENDAR_FIXED_COLUMNS } from '../composables/crmAttendancePure'
import type { AttendanceCalendarRow } from '../types'

const props = withDefaults(
  defineProps<{
    /** 动态日列（key=完整日期串，label=当月日号） */
    dayColumns?: CalendarDayColumn[]
    /** 行数据（assemblyCalendarRows 产出，按日期串取值） */
    rows?: AttendanceCalendarRow[]
    loading?: boolean
    error?: string | boolean
    /** 分页当前页 */
    pageNo?: number
    /** 分页条数 */
    pageSize?: number
    /** 总条数 */
    total?: number
    /** 是否展示底部分页条（个人考勤页无分页，传 false） */
    showPagination?: boolean
    emptyText?: string
  }>(),
  {
    dayColumns: () => [],
    rows: () => [],
    loading: false,
    error: false,
    pageNo: 1,
    pageSize: 10,
    total: 0,
    showPagination: true,
    emptyText: '暂无数据'
  }
)

const emit = defineEmits<{
  (e: 'pagination-change', params: { pageNo: number; pageSize: number }): void
  (e: 'retry'): void
}>()

const hasError = computed(() => Boolean(props.error) && !props.loading)
const errorDescription = computed(() =>
  typeof props.error === 'string' && props.error.trim() !== '' ? props.error.trim() : undefined
)

/** 固定列 + 动态列总数（用于横向滚动提示） */
const totalColumns = computed(() => CALENDAR_FIXED_COLUMNS.length + props.dayColumns.length)

/** 动态日列单元格文本（行数据为扁平日期键结构；空值统一为空串） */
function cellText(row: AttendanceCalendarRow, dateKey: string): string {
  const value = row[dateKey]
  return value === undefined || value === null ? '' : String(value)
}

/** 单元格文字状态分类（对照后端导出着色规则） */
function cellClass(text: string): string {
  if (!text) return ''
  if (/迟到|早退|缺|旷工|异常/.test(text)) return 'calendar-cell-danger'
  if (/假/.test(text)) return 'calendar-cell-success'
  if (/出差|外出/.test(text)) return 'calendar-cell-primary'
  return ''
}

function onCurrentPageChange(page: number) {
  emit('pagination-change', { pageNo: page, pageSize: props.pageSize })
}

function onPageSizeChange(size: number) {
  emit('pagination-change', { pageNo: props.pageNo, pageSize: size })
}
</script>

<template>
  <div class="attendance-calendar">
    <div class="calendar-table-body">
      <OaErrorState
        v-if="hasError"
        variant="error"
        title="考勤明细加载失败"
        :description="errorDescription"
        @retry="emit('retry')"
      />
      <el-table
        v-else
        v-loading="props.loading"
        :data="props.rows"
        row-key="staffName"
        border
        stripe
        size="small"
        :empty-text="props.emptyText"
        class="calendar-el-table"
      >
        <!-- 固定左列：姓名/部门/岗位（旧 :131-135 fixed:'left'） -->
        <el-table-column
          v-for="col in CALENDAR_FIXED_COLUMNS"
          :key="col.key"
          :prop="col.key"
          :label="col.label"
          :width="col.width"
          fixed="left"
          show-overflow-tooltip
        />
        <!-- 动态日列：label=当月日号，prop=完整日期串（旧 :295-304） -->
        <el-table-column
          v-for="col in props.dayColumns"
          :key="col.key"
          :prop="col.key"
          :label="String(col.label)"
          min-width="92"
          align="center"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            <span :class="cellClass(cellText(row, col.key))">{{ cellText(row, col.key) }}</span>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <div v-if="props.showPagination && props.total > 0 && !hasError" class="calendar-pagination">
      <span class="calendar-columns-tip">共 {{ totalColumns }} 列（含当月每日考勤）</span>
      <el-pagination
        :current-page="props.pageNo"
        :page-size="props.pageSize"
        :total="props.total"
        layout="total, sizes, prev, pager, next, jumper"
        background
        @current-change="onCurrentPageChange"
        @size-change="onPageSizeChange"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.calendar-table-body {
  width: 100%;
  overflow-x: auto;
}

.calendar-el-table {
  width: 100%;

  :deep(.el-table__header-wrapper th) {
    background-color: var(--table-header-bg);
    color: var(--text);
    font-weight: 600;
    font-size: var(--font-size-small);
  }

  :deep(.el-table__row) {
    font-size: var(--font-size-small);
    color: var(--text);
  }

  :deep(.el-table__cell) {
    border-bottom: 1px solid var(--table-border);
    border-right: 1px solid var(--table-border);
  }
}

.calendar-pagination {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--table-border);
}

.calendar-columns-tip {
  font-size: var(--font-size-small);
  color: var(--muted);
}

/* 状态文字着色：异常（迟到/早退/缺卡/旷工）→ 红；假期 → 绿；出差/外出 → 蓝 */
.calendar-cell-danger {
  color: var(--red);
  font-weight: 600;
}

.calendar-cell-success {
  color: var(--green);
}

.calendar-cell-primary {
  color: var(--blue);
}
</style>
