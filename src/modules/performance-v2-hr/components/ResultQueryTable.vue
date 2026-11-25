<template>
  <el-table :data="rows" border size="small" empty-text="当前筛选条件下暂无员工考核结果">
    <el-table-column label="员工" min-width="110">
      <template #default="scope">{{ staffNameDisplay(scope.row) }}</template>
    </el-table-column>
    <el-table-column label="部门" min-width="120">
      <template #default="scope">{{ displayOrDash(scope.row.orgName) }}</template>
    </el-table-column>
    <el-table-column label="KPI分" width="100">
      <template #default="scope">{{ displayOrDash(scope.row.weightedKpiScore) }}</template>
    </el-table-column>
    <el-table-column width="110">
      <template #header>
        <el-tooltip
          effect="dark"
          placement="top"
          content="加减分是按每份评分表零分下限折算后，实际计入总分的加减分金额；未生效的超出扣减不在其中。"
        >
          <span>加减分</span>
        </el-tooltip>
      </template>
      <template #default="scope">{{ displayOrDash(scope.row.weightedAppliedAdjustment) }}</template>
    </el-table-column>
    <el-table-column label="总分" width="110">
      <template #default="scope">{{ displayOrDash(scope.row.weightedRawScore) }}</template>
    </el-table-column>
    <el-table-column label="个人系数" width="100">
      <template #default="scope">{{ absentDisplay(scope.row.personalCoefficient) }}</template>
    </el-table-column>
    <el-table-column label="等级" width="90">
      <template #default="scope">{{ displayOrDash(scope.row.personalGrade) }}</template>
    </el-table-column>
    <el-table-column width="140">
      <template #header>
        <el-tooltip
          effect="dark"
          placement="top"
          content="待发布的结果尚未对员工展示。部门联动或结果更正生成新版本时，结果回到“已计算待发布”，需要重新发布；重新发布前不显示为已发布。"
        >
          <span>状态</span>
        </el-tooltip>
      </template>
      <template #default="scope">
        <el-tag :type="resultQueryStatusTagType(scope.row.status)" size="small">
          {{ resultQueryStatusLabel(scope.row.status) }}
        </el-tag>
      </template>
    </el-table-column>
    <el-table-column label="操作" width="100">
      <template #default="scope">
        <el-button link type="primary" size="small" @click="onOpenDetail(scope.$index)"
          >查看详情</el-button
        >
      </template>
    </el-table-column>
  </el-table>
  <div v-if="total > 0" class="pager-bar">
    <el-pagination
      layout="total, prev, pager, next"
      :total="total"
      :page-size="pageSize"
      :current-page="currentPage"
      :disabled="loading"
      @current-change="(page: number) => emit('page-change', page)"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * 员工考核结果查询表格与分页子组件
 */
import {
  absentDisplay,
  displayOrDash,
  resultQueryStatusLabel,
  resultQueryStatusTagType,
  staffNameDisplay,
  type ResultRowDisplay
} from '../composables/resultQueryModel'

const props = defineProps<{
  rows: ResultRowDisplay[]
  total: number
  pageSize: number
  currentPage: number
  loading: boolean
}>()

const emit = defineEmits<{
  (e: 'open-detail', row: ResultRowDisplay): void
  (e: 'page-change', page: number): void
}>()

function onOpenDetail(index: number): void {
  const row = props.rows[index]
  if (row) emit('open-detail', row)
}
</script>

<style scoped lang="scss">
.pager-bar {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
