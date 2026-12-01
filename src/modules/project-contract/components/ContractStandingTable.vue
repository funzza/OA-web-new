<script setup lang="ts">
/**
 * V2 合同台账表格（任务卡 T-0034）
 * 旧 ContractTest.vue:617-733：勾选、23 列数据、操作（修改/删除/附件）、分页。
 * 附件按钮仅当 row.attach.length>0 显示（旧 :727-730）。
 */
import OaTable from '@/components/table/OaTable.vue'
import type { ContractRowItem } from '@/api/project/contract'
import { CONTRACT_STANDING_COLUMNS } from '../types'
import { formatDateYmd } from '../composables/useProjectContractPure'

const props = withDefaults(
  defineProps<{
    list: ContractRowItem[]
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
  (e: 'selection-change', rows: ContractRowItem[]): void
  (e: 'open-project', row: ContractRowItem): void
  (e: 'edit', row: ContractRowItem): void
  (e: 'detail', row: ContractRowItem): void
  (e: 'delete', row: ContractRowItem): void
  (e: 'open-attach', row: ContractRowItem): void
  (e: 'open-invoice', row: ContractRowItem): void
  (e: 'open-ticket', row: ContractRowItem): void
  (e: 'retry'): void
}>()

// el-table 作用域插槽的 row 为宽类型（DefaultRow，Record<PropertyKey, any>，缺 ContractRowItem 必填主键）；
// 按行契约收敛后上抛（写法同 performance-v2-eval/finalRating/FinalTargetsTable.vue:111-115）。
function emitOpenProject(row: unknown) {
  emit('open-project', row as ContractRowItem)
}

function emitEdit(row: unknown) {
  emit('edit', row as ContractRowItem)
}

function emitDetail(row: unknown) {
  emit('detail', row as ContractRowItem)
}

function emitDelete(row: unknown) {
  emit('delete', row as ContractRowItem)
}

function emitOpenAttach(row: unknown) {
  emit('open-attach', row as ContractRowItem)
}

function emitOpenInvoice(row: unknown) {
  emit('open-invoice', row as ContractRowItem)
}

function emitOpenTicket(row: unknown) {
  emit('open-ticket', row as ContractRowItem)
}

/** 单元格文本：插槽 row 为宽类型，按 ContractRowItem 列契约取值；签约/生效日期按 yyyy-MM-dd 展示，其余原样转字符串 */
function cellText(prop: keyof ContractRowItem, row: unknown): string {
  if (prop === 'contractSingnDate' || prop === 'contractOperantDate') {
    return formatDateYmd((row as ContractRowItem)[prop])
  }
  const value = (row as ContractRowItem)[prop]
  if (value === null || value === undefined) return ''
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
    :error="props.error"
    row-key="contractId"
    @update:page-no="emit('update:pageNo', $event)"
    @update:page-size="emit('update:pageSize', $event)"
    @selection-change="emit('selection-change', $event as ContractRowItem[])"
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
      v-for="col in CONTRACT_STANDING_COLUMNS"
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
        <span v-else-if="col.prop === 'contractName'" class="link-text" @click="emitDetail(row)">
          {{ row.contractName }}
        </span>
        <span v-else>{{ cellText(col.prop, row) }}</span>
      </template>
    </el-table-column>
    <el-table-column label="操作" width="240" fixed="right" align="center">
      <template #default="{ row }">
        <el-button link type="primary" @click="emitEdit(row)">修改</el-button>
        <el-button link type="danger" @click="emitDelete(row)">删除</el-button>
        <el-button
          v-if="(row.attach?.length ?? 0) > 0"
          link
          type="primary"
          @click="emitOpenAttach(row)"
        >
          附件
        </el-button>
        <el-button link type="primary" @click="emitOpenInvoice(row)">开票</el-button>
        <el-button link type="primary" @click="emitOpenTicket(row)">付款</el-button>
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
