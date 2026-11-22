<script setup lang="ts">
/**
 * 项目查询/维护列表表格与分页（T-0032）
 * 对照旧 Index.vue:185-283。
 */
import type { ProjectListRow } from '@/api/project/coreTypes'
import { getProjectStateName, joinRegionName } from '../../composables/useProjectCorePure'

const props = withDefaults(
  defineProps<{
    list?: ProjectListRow[]
    loading?: boolean
    maintain?: boolean
    canDelete?: boolean
    total?: number
    pageNo?: number
    pageSize?: number
  }>(),
  {
    list: () => [],
    loading: false,
    maintain: false,
    canDelete: true,
    total: 0,
    pageNo: 1,
    pageSize: 10
  }
)
const emit = defineEmits<{
  (e: 'view', projectId: number | string): void
  (e: 'delete', projectId: number | string): void
  (e: 'selection-change', rows: ProjectListRow[]): void
  (e: 'page-change', pageNo: number): void
}>()

function formatDate(value: unknown): string {
  const text = value == null ? '' : String(value)
  return text.length >= 10 ? text.slice(0, 10) : text
}
</script>

<template>
  <div class="project-list-table card">
    <el-table
      v-loading="props.loading"
      :data="props.list"
      border
      stripe
      empty-text="没有数据"
      @selection-change="(rows: ProjectListRow[]) => emit('selection-change', rows)"
    >
      <el-table-column v-if="props.maintain" type="selection" width="48" />
      <el-table-column label="项目名称" min-width="170">
        <template #default="{ row }"
          ><el-button type="primary" link @click="emit('view', row.projectId)">{{
            row.projectName
          }}</el-button></template
        >
      </el-table-column>
      <el-table-column label="项目归属地" min-width="120" show-overflow-tooltip>
        <template #default="{ row }">{{ joinRegionName(row.provinceName, row.cityName) }}</template>
      </el-table-column>
      <el-table-column prop="contractor" label="承包责任人" min-width="100" show-overflow-tooltip />
      <el-table-column prop="bidDate" label="中标日期" width="108" />
      <el-table-column prop="bidPrice" label="中标价(万元)" width="116" />
      <el-table-column prop="period" label="合同工期" width="90" show-overflow-tooltip />
      <el-table-column
        prop="qualityRequireName"
        label="质量要求"
        min-width="90"
        show-overflow-tooltip
      />
      <el-table-column
        prop="projectCateName"
        label="项目性质/技术等级"
        min-width="146"
        show-overflow-tooltip
      />
      <el-table-column prop="manager" label="投标项目经理" min-width="112" show-overflow-tooltip />
      <el-table-column prop="engineer" label="投标项目总工" min-width="112" show-overflow-tooltip />
      <el-table-column label="工程状态" width="90">
        <template #default="{ row }">{{ getProjectStateName(row.projectState) }}</template>
      </el-table-column>
      <el-table-column label="开工日期" width="108">
        <template #default="{ row }">{{ formatDate(row.openDate) }}</template>
      </el-table-column>
      <el-table-column label="竣工日期" width="108">
        <template #default="{ row }">{{ formatDate(row.finishDate) }}</template>
      </el-table-column>
      <el-table-column prop="registrantName" label="登记人" width="86" show-overflow-tooltip />
      <el-table-column label="登记日期" width="108">
        <template #default="{ row }">{{ formatDate(row.regDate) }}</template>
      </el-table-column>
      <el-table-column v-if="props.maintain" label="操作" width="140" fixed="right">
        <template #default="{ row }">
          <el-button type="primary" link size="small" @click="emit('view', row.projectId)"
            >修改</el-button
          >
          <el-button
            v-if="props.canDelete"
            type="danger"
            link
            size="small"
            @click="emit('delete', row.projectId)"
            >删除</el-button
          >
        </template>
      </el-table-column>
    </el-table>
    <div class="project-pagination">
      <el-pagination
        :current-page="props.pageNo"
        :page-size="props.pageSize"
        :total="props.total"
        layout="total, prev, pager, next, jumper"
        @current-change="(page: number) => emit('page-change', page)"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.project-list-table {
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  background-color: var(--card);
}

.project-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
