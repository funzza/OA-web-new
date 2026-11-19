<script setup lang="ts">
/**
 * 合同登记项目表格（任务卡 T-0034）
 * 旧 ContractRegister.vue:148-218：项目名称/登记人/登记日期/操作（查看合同、编辑合同）。
 */
import OaTable from '@/components/table/OaTable.vue'
import type { BuildProjectItem } from '@/api/project/build'
import { REGISTER_PROJECT_COLUMNS } from '../types'
import { formatDateYmd } from '../composables/useProjectContractPure'

/**
 * 合同登记项目本地行类型：build.ts 的 BuildProjectItem 未声明 regDate
 * （后端 StmProjectBase.java:388-389 reg_date 为 Date，经 application.yml date-format
 * 序列化为 "yyyy-MM-dd HH:mm:ss" 字符串），本表「登记日期」列需读取该字段；
 * 因 build.ts 属并行卡 T-0067 禁改区，故在本文件内扩展，严禁越界修改 build.ts。
 */
interface RegisterProjectItem extends BuildProjectItem {
  regDate?: string
}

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
  (e: 'view-contract', row: BuildProjectItem): void
  (e: 'edit-contract', row: BuildProjectItem): void
}>()

// el-table 作用域插槽的 row 为宽类型（DefaultRow，Record<PropertyKey, any>，缺 BuildProjectItem 必填主键）；
// 按行契约收敛后上抛（写法同 performance-v2-eval/finalRating/FinalTargetsTable.vue:111-115）
function emitOpenProject(row: unknown) {
  emit('open-project', row as BuildProjectItem)
}

function emitViewContract(row: unknown) {
  emit('view-contract', row as BuildProjectItem)
}

function emitEditContract(row: unknown) {
  emit('edit-contract', row as BuildProjectItem)
}

/** 单元格文本：T-0068 将 row 收敛为本地 RegisterProjectItem；登记日期按 yyyy-MM-dd 展示 */
function cellText(prop: string, row: unknown): string {
  // el-table 作用域插槽的 row 为宽类型（DefaultRow，Record<PropertyKey, any>，缺 RegisterProjectItem 必填主键）；
  // 收敛为本地行契约后安全取值（写法同 performance-v2-eval/finalRating/FinalTargetsTable.vue:111-115）
  const item = row as RegisterProjectItem
  if (prop === 'regDate') return formatDateYmd(item.regDate)
  const value = item[prop]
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
      v-for="col in REGISTER_PROJECT_COLUMNS"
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
    <el-table-column label="操作" width="210" fixed="right">
      <template #default="{ row }">
        <el-button type="success" size="small" @click="emitViewContract(row)">查看合同</el-button>
        <el-button type="primary" size="small" @click="emitEditContract(row)">编辑合同</el-button>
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
