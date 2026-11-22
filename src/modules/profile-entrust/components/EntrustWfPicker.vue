<script setup lang="ts">
/**
 * 流程委托可委托流程多选面板（W3-01 P1-7）
 * 解决 70+ 流程复选框平铺撑爆视口问题：提供顶部快捷搜索、全选/全选当前、已选计数、
 * 一键清空以及固定限高双列网格滚动容器，保证弹窗在 1280×800 与 1680×1000 视口内完整展示。
 */
import { computed } from 'vue'
import { Search } from '@element-plus/icons-vue'
import type { EntrustWfItem } from '@/api/profile-entrust'
import {
  countSelectedWfInList,
  filterEntrustWfList,
  isAllWfSelected,
  toggleAllWfIds
} from '../composables/profileEntrustPure'

const props = withDefaults(
  defineProps<{
    modelValue: Array<number | string>
    wfList: EntrustWfItem[]
    loading?: boolean
    keyword?: string
  }>(),
  {
    loading: false,
    keyword: ''
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: Array<number | string>): void
  (e: 'update:keyword', val: string): void
}>()

const selectedIds = computed({
  get: () => props.modelValue,
  set: (val: Array<number | string>) => emit('update:modelValue', val)
})

const searchKeyword = computed({
  get: () => props.keyword,
  set: (val: string) => emit('update:keyword', val)
})

const isFiltering = computed(() => searchKeyword.value.trim().length > 0)

const filteredWfList = computed(() => filterEntrustWfList(props.wfList, searchKeyword.value))

const visibleSelectedCount = computed(() =>
  countSelectedWfInList(filteredWfList.value, selectedIds.value)
)

const allVisibleChecked = computed(() => isAllWfSelected(filteredWfList.value, selectedIds.value))

const isIndeterminate = computed(() => visibleSelectedCount.value > 0 && !allVisibleChecked.value)

function handleCheckAll(val: boolean | string | number) {
  selectedIds.value = toggleAllWfIds(filteredWfList.value, selectedIds.value, Boolean(val))
}

function handleClearAll() {
  selectedIds.value = []
}
</script>

<template>
  <div class="wf-picker">
    <div v-if="wfList.length > 0" class="wf-picker-header">
      <div class="wf-picker-controls">
        <el-checkbox
          :model-value="allVisibleChecked"
          :indeterminate="isIndeterminate"
          :disabled="filteredWfList.length === 0"
          class="wf-all"
          @change="handleCheckAll"
        >
          {{ isFiltering ? '全选当前' : '全选' }}
        </el-checkbox>
        <span class="wf-count" :class="{ 'is-active': selectedIds.length > 0 }">
          已选 {{ selectedIds.length }} / {{ wfList.length }} 项
        </span>
        <el-button
          v-if="selectedIds.length > 0"
          link
          type="primary"
          size="small"
          class="wf-clear-btn"
          @click="handleClearAll"
        >
          清空
        </el-button>
      </div>
      <el-input
        v-model="searchKeyword"
        placeholder="搜索流程名称"
        clearable
        size="small"
        :prefix-icon="Search"
        class="wf-search-input"
      />
    </div>

    <div class="wf-scroll-body">
      <span v-if="loading" class="wf-loading">正在加载流程…</span>
      <span v-else-if="wfList.length === 0" class="wf-empty">暂无可委托流程</span>
      <span v-else-if="filteredWfList.length === 0" class="wf-empty">
        未找到匹配「{{ searchKeyword.trim() }}」的流程
      </span>
      <el-checkbox-group v-else v-model="selectedIds" class="wf-group">
        <el-checkbox
          v-for="(item, index) in filteredWfList"
          :key="String(item.wfId ?? index)"
          :value="item.wfId"
          :title="item.wfName"
          class="wf-item"
        >
          <span class="wf-item-label">{{ item.wfName }}</span>
        </el-checkbox>
      </el-checkbox-group>
    </div>
  </div>
</template>

<style scoped lang="scss">
.wf-picker {
  display: flex;
  flex-direction: column;
  width: 100%;
  border: 1px solid var(--line);
  border-radius: var(--radius-button);
  background-color: var(--card);
  overflow: hidden;
}

.wf-picker-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  padding: 8px 12px;
  background-color: var(--surface-2);
  border-bottom: 1px solid var(--line);
}

.wf-picker-controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.wf-all {
  height: auto;
  margin-right: 0;
}

.wf-count {
  font-size: var(--font-size-mini);
  color: var(--muted);
  font-variant-numeric: tabular-nums;

  &.is-active {
    color: var(--blue);
    font-weight: 500;
  }
}

.wf-clear-btn {
  padding: 0 2px;
  font-size: var(--font-size-mini);
}

.wf-search-input {
  width: 210px;
}

.wf-scroll-body {
  max-height: 236px;
  overflow-y: auto;
  padding: 10px 12px;
}

.wf-group {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px 14px;
}

.wf-item {
  display: flex;
  align-items: center;
  min-width: 0;
  height: auto;
  min-height: 28px;
  margin-right: 0;
  padding: 2px 6px;
  border-radius: var(--radius-button);
  transition: background-color var(--motion-fast) var(--ease-standard);

  &:hover {
    background-color: var(--table-hover-bg);
  }

  :deep(.el-checkbox__label) {
    min-width: 0;
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--font-size-caption);
    color: var(--text);
  }
}

.wf-item-label {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.wf-loading,
.wf-empty {
  display: block;
  padding: 20px 0;
  text-align: center;
  font-size: var(--font-size-caption);
  color: var(--muted);
}

@media (max-width: 680px) {
  .wf-group {
    grid-template-columns: 1fr;
  }

  .wf-search-input {
    width: 100%;
  }
}
</style>
