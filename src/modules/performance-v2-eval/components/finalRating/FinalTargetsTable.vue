<template>
  <div class="targets-container">
    <div class="list-toolbar">
      <span class="toolbar-title">目标部门列表 (共 {{ targets.length }} 个部门)</span>
      <el-button
        size="small"
        :disabled="targetsLoading || !!unknownCommand"
        @click="emit('refresh')"
        >刷新列表</el-button
      >
    </div>

    <el-table :data="targets" size="small" border class="targets-table">
      <el-table-column prop="orgName" label="目标部门" min-width="180">
        <template #default="scope">
          <strong>{{ scope.row.orgName }}</strong>
        </template>
      </el-table-column>
      <el-table-column label="互评阶段" width="140">
        <template #default="scope">
          <el-tag size="small" type="info">{{ scope.row.stageState || 'MUTUAL_CLOSED' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="评定状态" width="140">
        <template #default="scope">
          <el-tag :type="targetStatusTagType(scope.row)" size="small">
            {{ targetStatusLabel(scope.row) }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="当前草稿" min-width="180">
        <template #default="scope">
          <div v-if="scope.row.draftRoot && scope.row.draftRoot.exists && scope.row.currentDraft">
            <span>版本: {{ scope.row.currentDraft.draftVersion }}</span>
            <el-tag
              v-if="isDraftComplete(scope.row.currentDraft)"
              size="small"
              type="success"
              class="tag-gap"
              >完整</el-tag
            >
            <el-tag v-else size="small" type="warning" class="tag-gap">未完整</el-tag>
          </div>
          <span v-else class="text-muted">无草稿</span>
        </template>
      </el-table-column>
      <el-table-column label="正式结果" min-width="180">
        <template #default="scope">
          <div v-if="scope.row.officialResult && scope.row.officialResult.exists">
            <el-tag size="small" type="success">正式生效</el-tag>
            <span v-if="scope.row.officialResult.levelCode" class="tag-gap"
              >等级: {{ scope.row.officialResult.levelCode }}</span
            >
            <span v-if="scope.row.officialResult.deptResultVersion" class="tag-gap text-muted">
              (v{{ scope.row.officialResult.deptResultVersion }})
            </span>
          </div>
          <span v-else class="text-muted">未生效</span>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="140" fixed="right">
        <template #default="scope">
          <el-button
            size="small"
            :type="isTargetOfficial(scope.row) ? 'info' : 'primary'"
            :plain="isTargetOfficial(scope.row)"
            :disabled="!!unknownCommand"
            @click="openRow(scope.row)"
          >
            {{ isTargetOfficial(scope.row) ? '查看详情' : '评定' }}
          </el-button>
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<script setup lang="ts">
/**
 * 部门最终评定 —— 目标部门列表（T-0039）
 *
 * 对照旧 `FinalRating.vue:107-167` 模板块等价改写：列定义（目标部门/互评
 * 阶段/评定状态/当前草稿/正式结果/操作）与行状态标签全部走 finalRatingGates
 * 纯函数。适配差异：旧 Element UI size=mini → Element Plus size=small。
 */
import {
  isDraftComplete,
  isTargetOfficial,
  targetStatusLabel,
  targetStatusTagType
} from '../../composables/finalRatingGates'
import type { FinalTargetItem } from '../../composables/finalRatingModel'
import type { FinalUnknownCommand } from '../../composables/finalRatingPageState'

defineProps<{
  /** 目标行全量队列（已由 useFinalRating 防陈旧过滤） */
  targets: FinalTargetItem[]
  /** 刷新按钮禁用（列表加载中） */
  targetsLoading: boolean
  /** 未知结果冻结命令（存在时冻结全部行操作与刷新） */
  unknownCommand: FinalUnknownCommand | null
}>()

const emit = defineEmits<{
  /** 刷新列表 */
  (e: 'refresh'): void
  /** 打开目标详情抽屉 */
  (e: 'open', row: FinalTargetItem): void
}>()

// el-table 作用域插槽的 row 为宽类型（DefaultRow）；按行契约断言后上抛
// （写法同 EvaluatorScoreAssignmentsPanel 的目录项收敛口径）。
function openRow(row: unknown): void {
  emit('open', row as FinalTargetItem)
}
</script>

<style scoped lang="scss">
.targets-container {
  background: var(--card);
  padding: 15px;
  border-radius: 4px;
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

.targets-table {
  width: 100%;
}

.tag-gap {
  margin-left: 5px;
}

.text-muted {
  color: var(--perf-neutral-text);
}
</style>
