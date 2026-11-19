<script setup lang="ts">
/**
 * 合同台账表格（T-0032）
 * 对照旧 Detail.vue:767-814。
 */
import { PROJECT_CONTRACT_COLUMNS } from '../../constants'
import type { ProjectContractRow } from '@/api/project/coreTypes'

const props = withDefaults(
  defineProps<{
    rows?: ProjectContractRow[]
    loading?: boolean
    total?: number
    pageNo?: number
    pageSize?: number
  }>(),
  { rows: () => [], loading: false, total: 0, pageNo: 1, pageSize: 10 }
)
const emit = defineEmits<{ (e: 'page-change', pageNo: number): void }>()

function speciesList(row: ProjectContractRow) {
  return Array.isArray(row.species) ? row.species : []
}

/** 按列配置取单元格文本（列 key 与 ProjectContractRow 同源，收敛为 keyof 保证类型安全） */
function cellText(row: ProjectContractRow, key: string): string {
  const value = row[key as keyof ProjectContractRow]
  return value === null || value === undefined ? '' : String(value)
}
</script>

<template>
  <div class="project-contract-table">
    <el-table v-loading="props.loading" :data="props.rows" border stripe empty-text="没有数据">
      <el-table-column
        v-for="column in PROJECT_CONTRACT_COLUMNS"
        :key="column.key"
        :label="column.label"
        :width="column.width"
        show-overflow-tooltip
      >
        <template #default="{ row }">
          <template v-if="column.key === 'speciesName'"
            ><div v-for="(item, index) in speciesList(row)" :key="index">
              {{ item.species }}
            </div></template
          >
          <template v-else-if="column.key === 'num'"
            ><div v-for="(item, index) in speciesList(row)" :key="index">
              {{ item.num }}
            </div></template
          >
          <template v-else-if="column.key === 'unitPrice'"
            ><div v-for="(item, index) in speciesList(row)" :key="index">
              {{ item.unitPrice }}
            </div></template
          >
          <template v-else>{{ cellText(row, column.key) }}</template>
        </template>
      </el-table-column>
    </el-table>
    <div class="contract-pagination">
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
.contract-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
