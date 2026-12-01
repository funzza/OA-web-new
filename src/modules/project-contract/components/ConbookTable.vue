<script setup lang="ts">
/**
 * V1 合同台账表格（任务卡 T-0034）
 * 旧 Contract.vue:319-448：勾选列、19 列数据、项目名称/开票金额/付款金额链接、操作列、分页。
 */
import OaTable from '@/components/table/OaTable.vue'
import type { ConbookRowItem } from '@/api/project/contract'
import { CONBOOK_COLUMNS } from '../types'
import { formatDateYmd } from '../composables/useProjectContractPure'

const props = withDefaults(
  defineProps<{
    list: ConbookRowItem[]
    total?: number
    pageNo?: number
    pageSize?: number
    loading?: boolean
    error?: string | boolean
  }>(),
  { total: 0, pageNo: 1, pageSize: 10, loading: false, error: false }
)

const emit = defineEmits<{
  (e: 'update:pageNo', value: number): void
  (e: 'update:pageSize', value: number): void
  (e: 'selection-change', rows: ConbookRowItem[]): void
  (e: 'open-project', row: ConbookRowItem): void
  (e: 'open-invoice', row: ConbookRowItem): void
  (e: 'open-ticket', row: ConbookRowItem): void
  (e: 'edit', row: ConbookRowItem): void
  (e: 'delete', row: ConbookRowItem): void
  (e: 'retry'): void
}>()

// el-table 作用域插槽的 row 为宽类型（DefaultRow，Record<PropertyKey, any>，缺 ConbookRowItem 必填主键）；
// 按行契约收敛后上抛（写法同 performance-v2-eval/finalRating/FinalTargetsTable.vue:111-115）。
function emitOpenProject(row: unknown) {
  emit('open-project', row as ConbookRowItem)
}

function emitOpenInvoice(row: unknown) {
  emit('open-invoice', row as ConbookRowItem)
}

function emitOpenTicket(row: unknown) {
  emit('open-ticket', row as ConbookRowItem)
}

function emitEdit(row: unknown) {
  emit('edit', row as ConbookRowItem)
}

function emitDelete(row: unknown) {
  emit('delete', row as ConbookRowItem)
}

/** 单元格文本：插槽 row 为宽类型，按 ConbookRowItem 列契约取值；合同签订日期按 yyyy-MM-dd 展示，其余原样转字符串 */
function cellText(prop: keyof ConbookRowItem, row: unknown): string {
  const item = row as ConbookRowItem
  if (prop === 'contractDate') return formatDateYmd(item.contractDate)
  const value = item[prop]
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
    :error="props.error"
    row-key="conbookId"
    @update:page-no="emit('update:pageNo', $event)"
    @update:page-size="emit('update:pageSize', $event)"
    @selection-change="emit('selection-change', $event as ConbookRowItem[])"
    @retry="emit('retry')"
  >
    <template v-if="$slots['toolbar-left']" #toolbar-left>
      <slot name="toolbar-left" />
    </template>
    <template v-if="$slots['toolbar-right']" #toolbar-right>
      <slot name="toolbar-right" />
    </template>
    <el-table-column type="selection" width="46" />
    <el-table-column
      v-for="col in CONBOOK_COLUMNS"
      :key="col.prop"
      :prop="col.prop"
      :label="col.label"
      :width="col.width"
      :min-width="col.minWidth"
      show-overflow-tooltip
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
