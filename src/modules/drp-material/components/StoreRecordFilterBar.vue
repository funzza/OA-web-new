<script setup lang="ts">
/**
 * 物资出入库记录查询栏（T-0027）
 * 对照旧前端 src/views/drp/StoreRecord.vue:3-48（模式切换 + 查询条件 + 导出按钮）
 *
 * LI-102 修复②：旧 :167 导入 VueDatepickerLocal 未在 components 中注册，
 * 起止日期控件无法渲染；新仓统一使用 <el-date-picker value-format="YYYY-MM-DD">。
 * LI-102 修复③：导出按钮仅派发事件，实际下载由视图层经 Blob 鉴权下载完成。
 *
 * 输入框以 computed 受控于父级 param（只读派生 + update:field 回传），
 * 不直接修改 prop 对象；起止日期另派发 start/end-time-change 交由父级做联动校验。
 *
 * T-0066：update:field 的键收敛为 StoreRecordFilterField 白名单（与旧 paramData
 * 字符串键一一对应），不再使用 string + unknown 敞口类型。
 */
import { computed } from 'vue'
import type { StoreRecordFilterField } from '../composables/useStoreRecord'
import type { StoreRecordMode, StoreRecordPageParams } from '../types'

const props = withDefaults(
  defineProps<{
    /** 1 入库记录 / 2 出库记录 */
    mode: StoreRecordMode
    param: StoreRecordPageParams
  }>(),
  {
    mode: 1,
    param: () => ({})
  }
)

const emit = defineEmits<{
  (e: 'update:mode', value: StoreRecordMode): void
  (e: 'update:field', key: StoreRecordFilterField, value: string): void
  (e: 'search'): void
  (e: 'reset'): void
  (e: 'start-time-change', value: string): void
  (e: 'end-time-change', value: string): void
  (e: 'export-in'): void
  (e: 'export-out'): void
  (e: 'export-dept'): void
}>()

function field(key: StoreRecordFilterField) {
  return computed({
    get: () => props.param[key] ?? '',
    set: (value: string) => emit('update:field', key, value)
  })
}

const goodsName = field('goodsName')
const userName = field('userName')
const receiverDept = field('receiverDept')
const startTime = field('startTime')
const endTime = field('endTime')

function onStartTimeChange(value: string) {
  startTime.value = value
  emit('start-time-change', value)
}

function onEndTimeChange(value: string) {
  endTime.value = value
  emit('end-time-change', value)
}

function switchMode(value: StoreRecordMode) {
  emit('update:mode', value)
}
</script>

<template>
  <div class="store-record-filter">
    <div class="mode-bar" role="tablist" aria-label="记录类型切换">
      <button
        type="button"
        role="tab"
        :aria-selected="mode === 1"
        class="mode-seg-btn"
        :class="{ 'is-active': mode === 1 }"
        @click="switchMode(1)"
      >
        入库记录
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="mode === 2"
        class="mode-seg-btn"
        :class="{ 'is-active': mode === 2 }"
        @click="switchMode(2)"
      >
        出库记录
      </button>
    </div>

    <div class="filter-row">
      <div class="filter-item">
        <span class="filter-label">物资名称</span>
        <el-input v-model="goodsName" class="filter-input" @keyup.enter="emit('search')" />
      </div>
      <div class="filter-item">
        <span class="filter-label">入库人/出库人</span>
        <el-input v-model="userName" class="filter-input" @keyup.enter="emit('search')" />
      </div>
      <template v-if="mode === 2">
        <div class="filter-item">
          <span class="filter-label">领用部门</span>
          <el-input v-model="receiverDept" class="filter-input-sm" @keyup.enter="emit('search')" />
        </div>
        <div class="filter-item">
          <span class="filter-label">起</span>
          <el-date-picker
            v-model="startTime"
            type="date"
            value-format="YYYY-MM-DD"
            class="filter-date"
            @change="onStartTimeChange"
          />
        </div>
        <div class="filter-item">
          <span class="filter-label">止</span>
          <el-date-picker
            v-model="endTime"
            type="date"
            value-format="YYYY-MM-DD"
            class="filter-date"
            @change="onEndTimeChange"
          />
        </div>
      </template>
      <div class="filter-actions">
        <el-button type="primary" @click="emit('search')">查询</el-button>
        <el-button @click="emit('reset')">重置</el-button>
        <el-button v-if="mode === 1" @click="emit('export-in')">入库导出</el-button>
        <template v-else>
          <el-button @click="emit('export-out')">出库导出</el-button>
          <el-button @click="emit('export-dept')">费用归属情况导出</el-button>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.store-record-filter {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.mode-bar {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  padding: 3px;
  gap: 2px;
  border-radius: var(--radius-button);
  background-color: var(--seg-bg);
  border: 1px solid var(--line-soft);
}

.mode-seg-btn {
  appearance: none;
  border: none;
  background: transparent;
  color: var(--text-2);
  font-size: var(--font-size-small);
  font-weight: 500;
  line-height: 1.4;
  padding: 6px 16px;
  border-radius: calc(var(--radius-button) - 2px);
  cursor: pointer;
  transition:
    background-color var(--motion-fast) var(--ease-standard),
    color var(--motion-fast) var(--ease-standard),
    box-shadow var(--motion-fast) var(--ease-standard);

  &:hover {
    color: var(--blue);
  }

  &.is-active {
    background-color: var(--seg-active);
    color: var(--blue);
    font-weight: 600;
    box-shadow: var(--segmented-active-shadow);
  }
}

.filter-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 14px;
}

.filter-item {
  display: flex;
  align-items: center;
  gap: 6px;
}

.filter-label {
  font-size: var(--font-size-small);
  color: var(--text);
  white-space: nowrap;
}

.filter-input {
  width: 160px;
  max-width: 100%;
}

.filter-input-sm {
  width: 140px;
  max-width: 100%;
}

.filter-date {
  width: 150px;
  max-width: 100%;
}

.filter-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
