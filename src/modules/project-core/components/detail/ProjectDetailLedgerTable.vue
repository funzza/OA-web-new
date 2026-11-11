<script setup lang="ts">
/**
 * 项目总台账表格（T-0032）
 * 对照旧 Detail.vue:1049-1103。
 */
import { PROJECT_LEDGER_COLUMNS } from '../../constants'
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

function formatDate(value: unknown): string {
  const text = value == null ? '' : String(value)
  return text.length >= 10 ? text.slice(0, 10) : text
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
          <template v-else>{{ row[column.key] }}</template>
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
