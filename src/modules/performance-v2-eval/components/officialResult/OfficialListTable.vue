<script setup lang="ts">
/**
 * 部门正式结果列表（T-0039）
 * 对照旧 OfficialResult.vue:110-170：工具栏（计数 + 刷新列表）与九列表格。
 * 状态列对未知状态静默回退 EFFECTIVE（旧 :150 按旧样保真）；连续月 null→'-'；
 * 操作列「查看/更正」在未知命令冻结期间禁用。样式走设计令牌。
 */
import type { OfficialItemRow } from '../../composables/officialResultModel'
import type { OfficialResultPage } from '../../composables/useOfficialResultPage'

defineProps<{ page: OfficialResultPage }>()
</script>

<template>
  <div class="officials-container">
    <div class="list-toolbar">
      <span class="toolbar-title">当期正式结果 (共 {{ page.officials.length }} 个部门)</span>
      <el-button
        size="small"
        :disabled="page.officialsLoading || !!page.unknownCommand"
        @click="page.retryLoadOfficials()"
        >刷新列表</el-button
      >
    </div>

    <el-table :data="page.officials" size="small" border style="width: 100%">
      <el-table-column prop="orgName" label="目标部门" min-width="160">
        <template #default="scope">
          <strong>{{ scope.row.orgName }}</strong>
        </template>
      </el-table-column>
      <el-table-column label="等级" min-width="140">
        <template #default="scope">
          <span>{{ scope.row.levelName || scope.row.levelCode || '-' }}</span>
        </template>
      </el-table-column>
      <el-table-column label="系数" width="90">
        <template #default="scope">
          <span>{{ scope.row.rawCoefficient || '-' }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="category" label="类别" width="100">
        <template #default="scope">
          <span>{{ scope.row.category || '-' }}</span>
        </template>
      </el-table-column>
      <el-table-column label="连续月" width="80">
        <template #default="scope">
          <span>{{ scope.row.streakCount != null ? scope.row.streakCount : '-' }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="comment" label="评语" min-width="160">
        <template #default="scope">
          <span>{{ scope.row.comment || '-' }}</span>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="100">
        <template #default="scope">
          <el-tag size="small" type="success">{{ scope.row.status || 'EFFECTIVE' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="结果版本" width="120">
        <template #default="scope">
          <span>{{ scope.row.deptResultVersion }}</span>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="120" fixed="right">
        <template #default="scope">
          <el-button
            size="small"
            type="primary"
            :disabled="!!page.unknownCommand"
            @click="page.openOfficialItem(scope.row as OfficialItemRow)"
            >查看/更正</el-button
          >
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<style scoped lang="scss">
.officials-container {
  background: var(--card);
  padding: 15px;
  border-radius: var(--radius-card);
}
.list-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}
.toolbar-title {
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
}
</style>
