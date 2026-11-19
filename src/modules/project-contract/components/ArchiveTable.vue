<script setup lang="ts">
/**
 * 合同归档表格（任务卡 T-0034）
 * 旧 ContractArchive.vue:14-40：10 列、相关流程链接跳 /flow/contractCachetApplyNew?wfInstId=、分页。
 */
import OaTable from '@/components/table/OaTable.vue'
import type { ContractArchiveItem } from '@/api/project/contract'
import { ARCHIVE_COLUMNS } from '../types'

const props = withDefaults(
  defineProps<{
    list: ContractArchiveItem[]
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
  (e: 'open-flow', row: ContractArchiveItem): void
}>()

function emitOpenFlow(row: ContractArchiveItem) {
  emit('open-flow', row)
}

/** 单元格文本：T-0068 将 row 收敛为 ContractArchiveItem，按 keyof 安全取值；null/undefined 回落空串 */
function cellText(prop: keyof ContractArchiveItem, row: ContractArchiveItem): string {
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
    row-key="wfInstId"
    @update:page-no="emit('update:pageNo', $event)"
    @update:page-size="emit('update:pageSize', $event)"
  >
    <el-table-column
      v-for="col in ARCHIVE_COLUMNS"
      :key="col.prop"
      :prop="col.prop"
      :label="col.label"
      :width="col.width"
      :min-width="col.minWidth"
    >
      <template #default="{ row }">
        <span v-if="col.prop === 'wfTitle'" class="link-text" @click="emitOpenFlow(row)">
          {{ row.wfTitle }}
        </span>
        <span v-else>{{ cellText(col.prop, row) }}</span>
      </template>
    </el-table-column>
  </OaTable>
</template>

<style scoped lang="scss">
.link-text {
  color: var(--green);
  cursor: pointer;
}
</style>
