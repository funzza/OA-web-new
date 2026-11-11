<script setup lang="ts">
/**
 * V1 合同台账表格（任务卡 T-0034）
 * 旧 Contract.vue:319-448：勾选列、19 列数据、项目名称/开票金额/付款金额链接、操作列、分页。
 */
import OaTable from '@/components/table/OaTable.vue'
import type { ConbookItem } from '@/api/project/contract'
import { CONBOOK_COLUMNS } from '../types'

const props = withDefaults(
  defineProps<{
    list: ConbookItem[]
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
  (e: 'selection-change', rows: ConbookItem[]): void
  (e: 'open-project', row: ConbookItem): void
  (e: 'open-invoice', row: ConbookItem): void
  (e: 'open-ticket', row: ConbookItem): void
  (e: 'edit', row: ConbookItem): void
  (e: 'delete', row: ConbookItem): void
}>()

function emitOpenProject(row: unknown) {
  emit('open-project', row as ConbookItem)
}

function emitOpenInvoice(row: unknown) {
  emit('open-invoice', row as ConbookItem)
}

function emitOpenTicket(row: unknown) {
  emit('open-ticket', row as ConbookItem)
}

function emitEdit(row: unknown) {
  emit('edit', row as ConbookItem)
}

function emitDelete(row: unknown) {
  emit('delete', row as ConbookItem)
}

function cellText(prop: string, row: Record<string, unknown>): string {
  const value = row[prop]
  return value === null || value === undefined ? '' : String(value)
}
</script>

<template>
  <OaTable
    :list="props.list"
    :total="props.total"
    :page-no="props.pageNo"
    :page-size="props.pageSize"
    :loading="props.loading"
    row-key="conbookId"
    @update:page-no="emit('update:pageNo', $event)"
    @update:page-size="emit('update:pageSize', $event)"
    @selection-change="emit('selection-change', $event as ConbookItem[])"
  >
    <el-table-column type="selection" width="46" />
    <el-table-column
      v-for="col in CONBOOK_COLUMNS"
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
        <span
          v-else-if="col.prop === 'invoiceAmount'"
          class="link-text"
          @click="emitOpenInvoice(row)"
        >
          {{ row.invoiceAmount || 0 }}
        </span>
        <span v-else-if="col.prop === 'payAmount'" class="link-text" @click="emitOpenTicket(row)">
          {{ row.payAmount || 0 }}
        </span>
        <span v-else>{{ cellText(col.prop, row) }}</span>
      </template>
    </el-table-column>
    <el-table-column label="操作" width="150" fixed="right">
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
