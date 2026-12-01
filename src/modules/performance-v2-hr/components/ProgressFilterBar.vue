<template>
  <section class="filter-bar result-panel">
    <span class="filter-label">部门</span>
    <el-select
      :model-value="orgValue"
      size="small"
      class="filter-select"
      placeholder="全部部门"
      clearable
      :disabled="optionsLoading || optionsError != null || listLoading"
      @update:model-value="emit('update:orgValue', $event)"
      @change="emit('changed')"
    >
      <el-option
        v-for="org in orgOptions"
        :key="org.orgId"
        :label="org.orgName || '部门信息未维护'"
        :value="org.orgId"
      ></el-option>
    </el-select>
    <span class="filter-label">考核进度</span>
    <el-select
      :model-value="progressValue"
      size="small"
      class="filter-select"
      placeholder="全部进度"
      clearable
      :disabled="listLoading"
      @update:model-value="emit('update:progressValue', $event)"
      @change="emit('changed')"
    >
      <el-option
        v-for="option in progressFilterOptions"
        :key="option.value"
        :label="option.label"
        :value="option.value"
      >
        <el-tag
          :type="employeeProgressStatusTagType(option.value)"
          :class="employeeProgressStatusTagClass(option.value)"
          :effect="employeeProgressStatusTagEffect(option.value)"
          size="small"
          >{{ option.label }}</el-tag
        >
      </el-option>
    </el-select>
    <span class="filter-label">考核人</span>
    <el-select
      :model-value="evaluatorValue"
      size="small"
      class="filter-select evaluator-filter-select"
      placeholder="全部考核人"
      clearable
      :disabled="optionsLoading || optionsError != null || listLoading"
      @update:model-value="emit('update:evaluatorValue', $event)"
      @change="emit('changed')"
    >
      <el-option
        v-for="evaluator in evaluatorOptions"
        :key="evaluator.value"
        :label="evaluator.label"
        :value="evaluator.value"
      >
        <span class="evaluator-option-row">
          <el-tag
            :type="evaluatorCompletionTagType(evaluator.completion)"
            :class="evaluatorCompletionTagClass(evaluator.completion)"
            :effect="evaluatorCompletionTagEffect(evaluator.completion)"
            size="small"
            >{{ evaluatorCompletionLabel(evaluator.completion) }}</el-tag
          >
          <span>{{ evaluator.label }}</span>
        </span>
      </el-option>
    </el-select>
    <el-button size="small" :disabled="listLoading" @click="emit('reset')">重置</el-button>
    <span class="empty-hint"
      >考核人完成情况按其本期全部有效评分任务（评分任务项）计算，不随部门、进度筛选或分页变化；人工催办范围由系统按待办义务确定。</span
    >
  </section>
</template>

<script setup lang="ts">
/**
 * 员工进度筛选栏（T-0040，旧 Progress.vue:139-210 模板移植）
 *
 * 三筛选“空=全集”哨兵语义在 useProgressList；本组件只做受控展示：
 * 部门选项来自 options 接口（非级联非目录树）、进度下拉项内嵌五枚举 tag
 * 预览、考核人选项含完成情况 tag + 计数文案。
 */
import type { EmployeeProgressStatus } from '@/api/performance-v2-hr/progress'
import {
  employeeProgressStatusOptions,
  employeeProgressStatusTagClass,
  employeeProgressStatusTagEffect,
  employeeProgressStatusTagType,
  evaluatorCompletionLabel,
  evaluatorCompletionTagClass,
  evaluatorCompletionTagEffect,
  evaluatorCompletionTagType
} from '../composables/progressLabels'
import type { EvaluatorOptionItem, OrgOptionItem } from '../composables/useProgressList'

defineProps<{
  orgValue: number | ''
  progressValue: string | ''
  evaluatorValue: number | ''
  orgOptions: OrgOptionItem[]
  evaluatorOptions: EvaluatorOptionItem[]
  optionsLoading: boolean
  optionsError: string | null
  listLoading: boolean
}>()

const emit = defineEmits<{
  (e: 'update:orgValue', value: number | '' | null): void
  (e: 'update:progressValue', value: string | '' | null): void
  (e: 'update:evaluatorValue', value: number | '' | null): void
  (e: 'changed'): void
  (e: 'reset'): void
}>()

/** 五枚举筛选选项（业务文案承载线值，旧 :568-570 computed） */
const progressFilterOptions: { value: EmployeeProgressStatus; label: string }[] =
  employeeProgressStatusOptions()
</script>

<style scoped lang="scss">
.filter-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  padding: 14px 20px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-base);
}
.filter-label {
  color: var(--perf-muted-title);
  font-size: var(--font-size-small);
  white-space: nowrap;
  flex-shrink: 0;
}
.filter-select {
  width: 180px;
}
.evaluator-option-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.empty-hint {
  flex: 1 0 100%;
  margin: 2px 0 0;
  color: var(--perf-neutral-text);
  font-size: var(--font-size-small);
}
</style>
