<script setup lang="ts">
/**
 * 字典 KEY 左侧面板（T-0014）
 * 对照旧前端：src/views/system/dict/sm/key/DictKeyGrid.vue、src/views/system/dict/user/key/DictKeyGrid.vue
 * 工具栏「添加 / 刷新」+ 搜索框「字典名称」；列：勾选指示/字典名称/字典编码/排序/操作
 * LI-069：补齐「刷新」按钮（旧 sm/key/DictKeyGrid.vue:122 默认 toolbar 漏写 'refresh'）
 * showActions=false 时隐藏添加与操作列（自定义字典非管理员，旧 user/key/DictKeyGrid.vue:10,34,190-194）
 */
import { computed } from 'vue'
import { Plus, Refresh, Search } from '@element-plus/icons-vue'
import OaTable from '@/components/table/OaTable.vue'
import type { DictKeyItem } from '@/api/sys/dict'

const props = withDefaults(
  defineProps<{
    loading?: boolean
    list?: DictKeyItem[]
    total?: number
    pageNo?: number
    pageSize?: number
    /** 搜索关键字（受控，由视图持有） */
    keyName?: string
    /** 当前选中的字典 KEY */
    selectedKeyId?: number | string | null
    /** 是否显示增删改操作 */
    showActions?: boolean
  }>(),
  {
    loading: false,
    list: () => [],
    total: 0,
    pageNo: 1,
    pageSize: 10,
    keyName: '',
    selectedKeyId: null,
    showActions: true
  }
)

const emit = defineEmits<{
  (e: 'row-click', row: DictKeyItem): void
  (e: 'add'): void
  (e: 'edit', row: DictKeyItem): void
  (e: 'delete', row: DictKeyItem): void
  (e: 'refresh'): void
  (e: 'search'): void
  (e: 'update:keyName', val: string): void
  (e: 'pagination-change', params: { pageNo: number; pageSize: number }): void
}>()

const keyword = computed<string>({
  get: () => props.keyName,
  set: (val: string) => emit('update:keyName', val)
})

/** 勾选指示：仅当前选中行勾选且禁用（旧 DictKeyGrid.vue:28-33,281-288 单选语义） */
function isSelected(row: { keyId?: number | string }): boolean {
  return String(row.keyId) === String(props.selectedKeyId)
}

function onRowClick(row: unknown) {
  emit('row-click', row as DictKeyItem)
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
    row-key="keyId"
    @row-click="onRowClick"
    @pagination-change="onPaginationChange"
  >
    <template #toolbar-left>
      <div class="panel-toolbar">
        <el-button v-if="showActions" type="primary" :icon="Plus" @click="emit('add')"
          >添加</el-button
        >
        <el-button type="success" :icon="Refresh" @click="emit('refresh')">刷新</el-button>
      </div>
    </template>
    <template #toolbar-right>
      <div class="panel-search">
        <el-input
          v-model="keyword"
          placeholder="字典名称"
          clearable
          @keyup.enter="emit('search')"
        />
        <el-button type="primary" :icon="Search" @click="emit('search')">搜索</el-button>
      </div>
    </template>

    <el-table-column label="勾选" width="60" align="center">
      <template #default="{ row }">
        <el-checkbox :model-value="isSelected(row)" disabled />
      </template>
    </el-table-column>
    <el-table-column prop="keyName" label="字典名称" min-width="120" show-overflow-tooltip />
    <el-table-column prop="keyCode" label="字典编码" min-width="120" show-overflow-tooltip />
    <el-table-column prop="sort" label="排序" width="80" />
    <el-table-column v-if="showActions" label="操作" width="140" fixed="right">
      <template #default="{ row }">
        <div class="row-actions">
          <el-button link type="primary" @click="emit('edit', row as DictKeyItem)">编辑</el-button>
          <el-button link type="danger" @click="emit('delete', row as DictKeyItem)">删除</el-button>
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

.panel-search {
  display: flex;
  align-items: center;
  gap: 8px;

  .el-input {
    width: 160px;
  }
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
</style>
