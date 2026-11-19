<script setup lang="ts">
/**
 * 台账通用分页表（T-0032）
 * 用于保证金 / 项目资金 / 发票 / 物资结算单等简单列台账（旧 Detail.vue:707-876）。
 */
import type { ProjectTableColumn } from '../../types'
import type { ProjectLedgerSimpleRow } from '../../composables/useProjectDetail'

const props = withDefaults(
  defineProps<{
    columns?: ProjectTableColumn[]
    rows?: ProjectLedgerSimpleRow[]
    loading?: boolean
    total?: number
    pageNo?: number
    pageSize?: number
  }>(),
  { columns: () => [], rows: () => [], loading: false, total: 0, pageNo: 1, pageSize: 10 }
)
const emit = defineEmits<{ (e: 'page-change', pageNo: number): void }>()
</script>

<template>
  <div class="project-simple-table">
    <el-table v-loading="props.loading" :data="props.rows" border stripe empty-text="没有数据">
      <el-table-column
        v-for="column in props.columns"
        :key="column.key"
        :prop="column.key"
        :label="column.label"
        :width="column.width"
        show-overflow-tooltip
      />
    </el-table>
    <div class="simple-table-pagination">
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
.project-simple-table {
  padding: 8px 0;
}
.simple-table-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
