<script setup lang="ts">
/**
 * 开票信息表格（任务卡 T-0034）
 * 旧 InvoiceDetail.vue:244-333：勾选、11 列数据（项目名称链接）、操作列、分页。
 */
import OaTable from '@/components/table/OaTable.vue'
import type { ConbookInvoiceItem } from '@/api/project/contract'
import { INVOICE_COLUMNS } from '../types'
import { formatDateYmd } from '../composables/useProjectContractPure'

const props = withDefaults(
  defineProps<{
    list: ConbookInvoiceItem[]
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
  (e: 'selection-change', rows: ConbookInvoiceItem[]): void
  (e: 'open-project', row: ConbookInvoiceItem): void
  (e: 'edit', row: ConbookInvoiceItem): void
  (e: 'delete', row: ConbookInvoiceItem): void
}>()

function emitOpenProject(row: unknown) {
  emit('open-project', row as ConbookInvoiceItem)
}

function emitEdit(row: unknown) {
  emit('edit', row as ConbookInvoiceItem)
}

function emitDelete(row: unknown) {
  emit('delete', row as ConbookInvoiceItem)
}

function cellText(prop: string, row: Record<string, unknown>): string {
  const value = row[prop]
  if (value === null || value === undefined) return ''
  if (prop === 'invoiceDate') return formatDateYmd(value as string)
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
    row-key="invoiceId"
    @update:page-no="emit('update:pageNo', $event)"
    @update:page-size="emit('update:pageSize', $event)"
    @selection-change="emit('selection-change', $event as ConbookInvoiceItem[])"
  >
    <el-table-column type="selection" width="46" />
    <el-table-column
      v-for="col in INVOICE_COLUMNS"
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
