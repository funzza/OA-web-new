<script setup lang="ts">
/**
 * 付款信息表格（任务卡 T-0034）
 * 旧 TicketDetail.vue:223-312：勾选、10 列数据（项目名称链接）、操作列、分页。
 */
import OaTable from '@/components/table/OaTable.vue'
import type { ConbookTakeItem } from '@/api/project/contract'
import { TAKE_COLUMNS } from '../types'
import { formatDateYmd } from '../composables/useProjectContractPure'

const props = withDefaults(
  defineProps<{
    list: ConbookTakeItem[]
    total?: number
    pageNo?: number
    pageSize?: number
    loading?: boolean
  }>(),
  { total: 0, pageNo: 1, pageSize: 10, loading: false }
)

const emit = defineEmits<{
  (e: 'update:pageNo', value: number): void
  (e: 'update:pageSize', value: number): void
  (e: 'selection-change', rows: ConbookTakeItem[]): void
  (e: 'open-project', row: ConbookTakeItem): void
  (e: 'edit', row: ConbookTakeItem): void
  (e: 'delete', row: ConbookTakeItem): void
}>()

function emitOpenProject(row: unknown) {
  emit('open-project', row as ConbookTakeItem)
}

function emitEdit(row: unknown) {
  emit('edit', row as ConbookTakeItem)
}

function emitDelete(row: unknown) {
  emit('delete', row as ConbookTakeItem)
}

function cellText(prop: string, row: Record<string, unknown>): string {
  const value = row[prop]
  if (value === null || value === undefined) return ''
  if (prop === 'payDate') return formatDateYmd(value as string)
  return String(value)
}
</script>

<template>
  <OaTable
    :list="props.list"
    :total="props.total"
    :page-no="props.pageNo"
    :page-size="props.pageSize"
    :loading="props.loading"
    row-key="takeId"
    @update:page-no="emit('update:pageNo', $event)"
    @update:page-size="emit('update:pageSize', $event)"
    @selection-change="emit('selection-change', $event as ConbookTakeItem[])"
  >
    <el-table-column type="selection" width="46" />
    <el-table-column
      v-for="col in TAKE_COLUMNS"
      :key="col.prop"
      :prop="col.prop"
      :label="col.label"
      :width="col.width"
      :min-width="col.minWidth"
    >
      <template #default="{ row }">
        <span v-if="col.prop === 'projectName'" class="link-text" @click="emitOpenProject(row)">
          {{ row.projectName }}
        </span>
        <span v-else>{{ cellText(col.prop, row) }}</span>
      </template>
    </el-table-column>
    <el-table-column label="操作" width="140" fixed="right">
      <template #default="{ row }">
        <el-button link type="primary" @click="emitEdit(row)">修改</el-button>
        <el-button link type="danger" @click="emitDelete(row)">删除</el-button>
      </template>
    </el-table-column>
  </OaTable>
</template>

<style scoped lang="scss">
.link-text {
  color: var(--blue);
  cursor: pointer;
}
</style>
