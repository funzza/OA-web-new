<script setup lang="ts">
/**
 * 字典值右侧面板（T-0014）
 * 对照旧前端：src/views/system/dict/sm/value/DictValGrid.vue、src/views/system/dict/user/value/DictValGrid.vue
 * 工具栏「添加 / 刷新」（selectedKeyId<=0 禁用，旧 sm/value/DictValGrid.vue:8-9）
 * 自定义字典（selectable）支持多选勾选与「批量删除」（旧 user/value/DictValGrid.vue:10,16-22,285-320）
 * 列：[勾选]/字典值/字典值名称/状态徽标/排序/操作
 */
import { computed, ref, watch } from 'vue'
import { Plus, Refresh, Delete } from '@element-plus/icons-vue'
import OaTable from '@/components/table/OaTable.vue'
import type { DictValItem } from '@/api/sys/dict'

const props = withDefaults(
  defineProps<{
    loading?: boolean
    list?: DictValItem[]
    total?: number
    pageNo?: number
    pageSize?: number
    /** 当前选中的字典 KEY（<=0 表示未选，禁用操作） */
    selectedKeyId?: number | string | null
    /** 是否支持多选与批量删除（自定义字典） */
    selectable?: boolean
  }>(),
  {
    loading: false,
    list: () => [],
    total: 0,
    pageNo: 1,
    pageSize: 10,
    selectedKeyId: null,
    selectable: false
  }
)

const emit = defineEmits<{
  (e: 'add'): void
  (e: 'refresh'): void
  (e: 'edit', row: DictValItem): void
  (e: 'delete', row: DictValItem): void
  (e: 'batch-delete'): void
  (e: 'selection-change', rows: DictValItem[]): void
  (e: 'pagination-change', params: { pageNo: number; pageSize: number }): void
}>()

/** 未选中字典 KEY 时禁用添加/刷新（LI-069） */
const keyDisabled = computed<boolean>(() => Number(props.selectedKeyId ?? 0) <= 0)

/**
 * 状态列判据归一（铁律四：后端 Jackson null -> ""）
 * 空形态（""/null/undefined）与非有限值 → null；有限数字 → number
 * 避免裸 Number("") === 0 把空值误判为「无效」；按「各模块 pure 各自导出、
 * 避免跨模块 import」原则在组件内定义（dictPure 不属本次返工写范围）
 */
function toStateFlag(value: unknown): number | null {
  if (value === '' || value === null || value === undefined) return null
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

/** 已勾选的字典值行数：未勾选时禁用「批量删除」（任务卡 §4.2(1)2，对齐旧 user/value/DictValGrid.vue:10） */
const selectedCount = ref(0)

/** 列表重新加载后勾选即失效（对齐旧 user/value/DictValGrid.vue:215 每次加载清空 selectLists） */
watch(
  () => props.list,
  () => {
    selectedCount.value = 0
  }
)

function onSelectionChange(rows: unknown[]) {
  selectedCount.value = rows.length
  emit('selection-change', rows as DictValItem[])
}

function onPaginationChange(params: { pageNo: number; pageSize: number }) {
  emit('pagination-change', params)
}
</script>

<template>
  <OaTable
    :list="list"
    :total="total"
    :loading="loading"
    :page-no="pageNo"
    :page-size="pageSize"
    row-key="valueId"
    @selection-change="onSelectionChange"
    @pagination-change="onPaginationChange"
  >
    <template #toolbar-left>
      <div class="panel-toolbar">
        <el-button type="primary" :icon="Plus" :disabled="keyDisabled" @click="emit('add')">
          添加
        </el-button>
        <el-button type="success" :icon="Refresh" :disabled="keyDisabled" @click="emit('refresh')">
          刷新
        </el-button>
        <el-button
          v-if="selectable"
          type="danger"
          :icon="Delete"
          :disabled="keyDisabled || selectedCount === 0"
          @click="emit('batch-delete')"
        >
          批量删除
        </el-button>
      </div>
    </template>

    <el-table-column v-if="selectable" type="selection" width="50" align="center" />
    <el-table-column prop="keyValue" label="字典值" min-width="110" show-overflow-tooltip />
    <el-table-column prop="valueName" label="字典值名称" min-width="120" show-overflow-tooltip />
    <el-table-column prop="state" label="状态" width="90">
      <template #default="{ row }">
        <el-tag v-if="toStateFlag(row.state) === 1" type="success">有效</el-tag>
        <el-tag v-else-if="toStateFlag(row.state) === 0" type="danger">无效</el-tag>
        <span v-else>-</span>
      </template>
    </el-table-column>
    <el-table-column prop="sort" label="排序" width="80" />
    <el-table-column label="操作" width="140" fixed="right">
      <template #default="{ row }">
        <div class="row-actions">
          <el-button link type="primary" @click="emit('edit', row as DictValItem)">编辑</el-button>
          <el-button link type="danger" @click="emit('delete', row as DictValItem)">删除</el-button>
        </div>
      </template>
    </el-table-column>
  </OaTable>
</template>

<style scoped lang="scss">
.panel-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
</style>
