<script setup lang="ts">
/**
 * 项目总台账表格（T-0032）
 * 对照旧 Detail.vue:1049-1103。
 */
import { PROJECT_LEDGER_COLUMNS } from '../../constants'
import { getContractBigCategoryName } from '../../composables/useProjectCorePure'
import type { ProjectAllDataRow } from '@/api/project/coreTypes'

const props = withDefaults(
  defineProps<{
    rows?: ProjectAllDataRow[]
    loading?: boolean
    total?: number
    pageNo?: number
    pageSize?: number
  }>(),
  { rows: () => [], loading: false, total: 0, pageNo: 1, pageSize: 5 }
)
const emit = defineEmits<{
  (e: 'link-contract'): void
  (e: 'link-tax'): void
  (e: 'link-supply'): void
  (e: 'page-change', pageNo: number): void
}>()

/** 诉讼时间截取日期部分（后端可能返回 null -> ""，显式判空后取前 10 位） */
function formatDate(value: string | number | null | undefined): string {
  const text = value === null || value === undefined ? '' : String(value)
  return text.length >= 10 ? text.slice(0, 10) : text
}

/** 按列配置取单元格文本（列 key 与 ProjectAllDataRow 同源，收敛为 keyof 保证类型安全） */
function cellText(row: ProjectAllDataRow, key: string): string {
  const value = row[key as keyof ProjectAllDataRow]
  return value === null || value === undefined ? '' : String(value)
}
</script>

<template>
  <div class="project-ledger-table">
    <el-table v-loading="props.loading" :data="props.rows" border stripe empty-text="没有数据">
      <el-table-column
        v-for="column in PROJECT_LEDGER_COLUMNS"
        :key="column.key"
        :label="column.label"
        :width="column.width"
        show-overflow-tooltip
      >
        <template #default="{ row }">
          <template v-if="column.key === 'contractName'">
            {{ row.contractName
            }}<el-button type="primary" link @click="emit('link-contract')"
              >({{ row.contractNo }})</el-button
            >
          </template>
          <template v-else-if="column.key === 'taxShopName'"
            ><el-button type="primary" link @click="emit('link-tax')">{{
              row.taxShopName
            }}</el-button></template
          >
          <template v-else-if="column.key === 'totalSupplyMoney'"
            ><el-button type="primary" link @click="emit('link-supply')">{{
              row.totalSupplyMoney
            }}</el-button></template
          >
          <template v-else-if="column.key === 'courtDate'">{{
            formatDate(row.courtDate)
          }}</template>
          <template v-else-if="column.key === 'contractBigCategoryName'">{{
            getContractBigCategoryName(row.contractBigCategory) || row.contractBigCategoryName || ''
          }}</template>
          <template v-else>{{ cellText(row, column.key) }}</template>
        </template>
      </el-table-column>
    </el-table>
    <div class="ledger-pagination">
      <el-pagination
        :current-page="props.pageNo"
        :page-size="props.pageSize"
        :total="props.total"
        layout="prev, pager, next, jumper, total"
        prev-text="上页"
        next-text="下页"
        @current-change="(page: number) => emit('page-change', page)"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.ledger-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
