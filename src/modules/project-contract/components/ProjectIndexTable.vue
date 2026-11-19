<script setup lang="ts">
/**
 * 合同台账项目索引表格（任务卡 T-0034）
 * 旧 ContractIndex.vue:130-205：14 列、项目名称点击进入合同台账、项目状态映射、分页。
 */
import OaTable from '@/components/table/OaTable.vue'
import type { BuildProjectItem } from '@/api/project/build'
import { PROJECT_INDEX_COLUMNS, type ProjectIndexRow } from '../types'

const props = withDefaults(
  defineProps<{
    list: BuildProjectItem[]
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
  (e: 'open-project', row: BuildProjectItem): void
}>()

// el-table 作用域插槽的 row 为宽类型（DefaultRow，Record<PropertyKey, any>，缺 BuildProjectItem 必填 projectId/projectName）；
// 按行契约收敛后上抛（写法同 performance-v2-eval/finalRating/FinalTargetsTable.vue:111-115）。
function emitOpenProject(row: unknown) {
  emit('open-project', row as BuildProjectItem)
}

function projectStateText(value: unknown): string {
  const map: Record<string, string> = { '1': '在建', '2': '完工', '3': '竣工' }
  return map[String(value ?? '')] ?? ''
}

/** 单元格文本：插槽 row 为宽类型，按 ProjectIndexRow 列契约取值（null/undefined 回落空串） */
function cellText(prop: keyof ProjectIndexRow, row: unknown): string {
  const value = (row as ProjectIndexRow)[prop]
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
    row-key="projectId"
    @update:page-no="emit('update:pageNo', $event)"
    @update:page-size="emit('update:pageSize', $event)"
  >
    <el-table-column
      v-for="col in PROJECT_INDEX_COLUMNS"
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
        <span v-else-if="col.prop === 'projectState'">{{
          projectStateText(row.projectState)
        }}</span>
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
