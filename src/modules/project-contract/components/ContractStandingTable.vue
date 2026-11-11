<script setup lang="ts">
/**
 * V2 合同台账表格（任务卡 T-0034）
 * 旧 ContractTest.vue:617-733：勾选、23 列数据、操作（修改/删除/附件）、分页。
 * 附件按钮仅当 row.attach.length>0 显示（旧 :727-730）。
 */
import OaTable from '@/components/table/OaTable.vue'
import type { ContractItem } from '@/api/project/contract'
import { CONTRACT_STANDING_COLUMNS } from '../types'
import { formatDateYmd } from '../composables/useProjectContractPure'

const props = withDefaults(
  defineProps<{
    list: ContractItem[]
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
  (e: 'selection-change', rows: ContractItem[]): void
  (e: 'open-project', row: ContractItem): void
  (e: 'edit', row: ContractItem): void
  (e: 'detail', row: ContractItem): void
  (e: 'delete', row: ContractItem): void
  (e: 'open-attach', row: ContractItem): void
  (e: 'open-invoice', row: ContractItem): void
  (e: 'open-ticket', row: ContractItem): void
}>()

function emitOpenProject(row: unknown) {
  emit('open-project', row as ContractItem)
}

function emitEdit(row: unknown) {
  emit('edit', row as ContractItem)
}

function emitDetail(row: unknown) {
  emit('detail', row as ContractItem)
}

function emitDelete(row: unknown) {
  emit('delete', row as ContractItem)
}

function emitOpenAttach(row: unknown) {
  emit('open-attach', row as ContractItem)
}

function emitOpenInvoice(row: unknown) {
  emit('open-invoice', row as ContractItem)
}

function emitOpenTicket(row: unknown) {
  emit('open-ticket', row as ContractItem)
}

function cellText(prop: string, row: Record<string, unknown>): string {
  const value = row[prop]
  if (value === null || value === undefined) return ''
  if (prop === 'contractSingnDate' || prop === 'contractOperantDate') {
    return formatDateYmd(value as string)
  }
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
    row-key="contractId"
    @update:page-no="emit('update:pageNo', $event)"
    @update:page-size="emit('update:pageSize', $event)"
    @selection-change="emit('selection-change', $event as ContractItem[])"
  >
    <el-table-column type="selection" width="46" />
    <el-table-column label="操作" width="300" fixed="left">
      <template #default="{ row }">
        <el-button link type="primary" @click="emitEdit(row)">修改</el-button>
        <el-button link type="danger" @click="emitDelete(row)">删除</el-button>
        <el-button
          v-if="(row.attach?.length ?? 0) > 0"
          link
          type="success"
          @click="emitOpenAttach(row)"
        >
          附件
        </el-button>
        <el-button link type="primary" @click="emitOpenInvoice(row)">开票</el-button>
        <el-button link type="primary" @click="emitOpenTicket(row)">付款</el-button>
      </template>
    </el-table-column>
    <el-table-column
      v-for="col in CONTRACT_STANDING_COLUMNS"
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
        <span v-else-if="col.prop === 'contractName'" class="link-text" @click="emitDetail(row)">
          {{ row.contractName }}
        </span>
        <span v-else>{{ cellText(col.prop, row) }}</span>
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
