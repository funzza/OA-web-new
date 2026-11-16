<template>
  <!-- 候选列表三态：loading → error(重试) → 空 → 列表（旧 MutualWithdraw.vue:88-166） -->
  <div
    v-if="loading"
    v-loading="true"
    element-loading-text="加载可撤回互评批次..."
    class="state-block"
  ></div>

  <el-alert
    v-else-if="error"
    :title="error"
    type="error"
    :closable="false"
    show-icon
    class="page-alert"
  >
    <el-button size="small" @click="emit('retry')">重试</el-button>
  </el-alert>

  <div v-else-if="!candidates || candidates.length === 0" class="state-block">
    <el-empty description="当前周期没有可撤回的已报送互评批次">
      <p class="empty-hint">
        本页只列出当期已报送且互评阶段仍开启的批次；已撤回、阶段关闭或已锁定的批次不会出现。
      </p>
    </el-empty>
  </div>

  <div v-else class="candidates-container">
    <div class="list-toolbar">
      <span class="toolbar-title">当期可撤回批次 (共 {{ candidates.length }} 个)</span>
      <el-button size="small" :disabled="loading || unknownCommand" @click="emit('refresh')"
        >刷新列表</el-button
      >
    </div>

    <!-- 列为服务端投影原样展示，不做客户端兜底命名（旧 :114-164） -->
    <el-table :data="candidates" size="small" border style="width: 100%">
      <el-table-column prop="evaluatingOrgName" label="评价部门" min-width="160">
        <template #default="scope">
          <strong>{{ scope.row.evaluatingOrgName }}</strong>
          <div class="cell-sub">orgId: {{ scope.row.evaluatingOrgId }}</div>
        </template>
      </el-table-column>
      <el-table-column prop="evaluatorName" label="考评人" min-width="120">
        <template #default="scope">
          <span>{{ scope.row.evaluatorName }}</span>
          <div class="cell-sub">ID: {{ scope.row.evaluatorId }}</div>
        </template>
      </el-table-column>
      <el-table-column label="批次" width="110">
        <template #default="scope">
          <span>{{ scope.row.batchId }}</span>
          <div class="cell-sub">v{{ scope.row.batchVersion }}</div>
        </template>
      </el-table-column>
      <el-table-column label="批次状态" width="110">
        <template #default="scope">
          <span>{{ scope.row.batchState }}</span>
        </template>
      </el-table-column>
      <el-table-column label="部门周期" width="120">
        <template #default="scope">
          <span>{{ scope.row.deptPeriod.id }}</span>
          <div class="cell-sub">v{{ scope.row.deptPeriod.version }}</div>
        </template>
      </el-table-column>
      <el-table-column label="阶段状态" width="120">
        <template #default="scope">
          <span>{{ scope.row.stageState }}</span>
        </template>
      </el-table-column>
      <el-table-column label="成员数" width="80">
        <template #default="scope">
          <span>{{ scope.row.memberCount }}</span>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="110" fixed="right">
        <template #default="scope">
          <el-button
            size="small"
            type="primary"
            :disabled="unknownCommand"
            @click="openRow(scope.row)"
            >撤回</el-button
          >
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<script setup lang="ts">
/**
 * 部门互评撤回 —— 候选列表卡片（任务卡 T-0039）
 *
 * 移植自旧 `src/views/performance/v2/mutualWithdraw/MutualWithdraw.vue`
 * 模板候选区（只读参照 76d3468 基准，:88-166），行为零改动；视图薄化拆分。
 * 旧 el-button size=mini 在 Element Plus 已移除，等价改为 small。
 */
import type { WithdrawalCandidateRow } from '../../composables/mutualWithdrawModel'

defineProps<{
  /** 已装配的撤回候选行（服务端投影） */
  candidates: WithdrawalCandidateRow[]
  /** 候选加载在途 */
  loading: boolean
  /** 候选加载失败文案（含权限覆盖文案） */
  error: string | null
  /** 未知命令冻结（禁用刷新与行内撤回） */
  unknownCommand: boolean
}>()

const emit = defineEmits<{
  /** 候选加载错误重试（旧 loadCandidates） */
  (e: 'retry'): void
  /** 工具栏刷新列表（旧 loadCandidates） */
  (e: 'refresh'): void
  /** 行内撤回：打开候选行抽屉（旧 openCandidate） */
  (e: 'open', row: WithdrawalCandidateRow): void
}>()

// el-table 作用域插槽的 row 为宽类型（DefaultRow）；按行契约断言后上抛
// （写法同 EvaluatorScoreAssignmentsPanel 的目录项收敛口径）。
function openRow(row: unknown): void {
  emit('open', row as WithdrawalCandidateRow)
}
</script>

<style scoped lang="scss">
.state-block {
  padding: 40px 0;
  text-align: center;
}

.page-alert {
  margin-bottom: 15px;
}

.empty-hint {
  margin-top: 5px;
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
}

.candidates-container {
  padding: 15px;
  background: var(--card);
  border-radius: 4px;
}

.list-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.toolbar-title {
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
}

.cell-sub {
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
}
</style>
