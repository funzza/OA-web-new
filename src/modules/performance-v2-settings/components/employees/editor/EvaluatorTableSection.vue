<template>
  <el-card class="form-section" shadow="never">
    <template #header>
      <strong>考核人配置</strong>
      <!-- 权重合计徽标（旧 :292-297,690-694）：仅数字求和的旧行为保持 -->
      <span
        class="weight-summary"
        :class="weightSum === 100 ? 'valid' : 'invalid'"
        data-test="weight-sum"
      >
        权重合计: {{ weightSum }}%
      </span>
    </template>

    <el-table :data="evaluators" border size="small" class="evaluator-table">
      <el-table-column label="考核人" min-width="200">
        <template #default="scope">
          <el-select
            v-model="scope.row.staffId"
            placeholder="选择考核人"
            filterable
            remote
            :remote-method="search"
            :loading="staffSearchLoading"
            size="small"
            class="full-width"
            @change="handleEvaluatorChange"
          >
            <el-option
              v-for="s in staffOptionsView"
              :key="s.staffId"
              :label="s.staffName || '未记录姓名'"
              :value="s.staffId"
            ></el-option>
          </el-select>
        </template>
      </el-table-column>
      <el-table-column label="权重(%)" width="120" align="center">
        <template #default="scope">
          <el-input-number
            v-model="scope.row.weight"
            :min="1"
            :max="100"
            :step="1"
            size="small"
            controls-position="right"
          ></el-input-number>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="80" align="center">
        <template #default="scope">
          <el-button
            type="danger"
            text
            size="small"
            :disabled="readOnly"
            @click="emit('remove', scope.$index)"
            >删除</el-button
          >
        </template>
      </el-table-column>
    </el-table>

    <el-button
      v-if="!readOnly"
      size="small"
      class="add-btn"
      data-test="add-evaluator"
      @click="emit('add')"
    >
      添加考核人
    </el-button>

    <!-- 校验错误列表（旧 :356-360） -->
    <div v-if="errors.length" class="validation-errors" data-test="evaluator-errors">
      <div v-for="(err, idx) in errors" :key="idx" class="error-item">
        <el-icon><Warning /></el-icon> {{ err.message }}
      </div>
    </div>
  </el-card>
</template>

<script setup lang="ts">
/**
 * 员工考核配置编辑器——考核人配置区（T-0038 G5 移植）
 *
 * 自旧 `src/views/performance/v2/employees/EmployeeConfigEditor.vue`
 * :291-361 的"考核人配置"卡片等价改写（只读参照 76d3468 基准）：权重合计
 * 徽标 + 考核人表格（远程搜索选择考核人 / 权重 1..100 步进 1 / 删除）+
 * 添加考核人 + 行校验错误列表。
 *
 * 远程搜索与已选缓存的管道在 composables/useStaffRemoteSearch.ts（seq
 * 乱序保护、已选行按 staffId 缓存、合并去重视图），本组件只消费其视图；
 * 行校验规则在模型层 validateEvaluators，错误由视图传入展示。
 * 行内 staffId/weight 的 v-model 直接落在响应式行对象上（与旧
 * scope.row 写法一致）；增删行走事件由视图变更数组。
 */
import { Warning } from '@element-plus/icons-vue'
import type { ConfigError } from '../../../models/employee-config-validation'
import type { EvaluatorRow } from '../../../composables/useEmployeeConfigDetail'
import type { StaffOptionRow as SearchOptionRow } from '../../../composables/useStaffRemoteSearch'

defineProps<{
  /** 考核人行数组（旧 form.evaluators，行对象由视图持有） */
  evaluators: EvaluatorRow[]
  /** 权重合计（仅数字求和，旧行为） */
  weightSum: number
  /** 合并去重后的考核人选项（useStaffRemoteSearch.staffOptionsView） */
  staffOptionsView: SearchOptionRow[]
  /** 远程搜索 loading（旧 staffSearchLoading） */
  staffSearchLoading: boolean
  /** 只读（删除按钮禁用；添加按钮隐藏） */
  readOnly: boolean
  /** 行校验错误（旧 evaluatorErrors，空表也含"至少需要一名考核人"） */
  errors: ConfigError[]
}>()

const emit = defineEmits<{
  /** 远程搜索（旧 searchStaff 关键词上抛） */
  (e: 'search', keyword: string): void
  /** 考核人选择提交（旧 handleEvaluatorChange：缓存身份由视图承接） */
  (e: 'evaluator-change', value: unknown): void
  /** 添加考核人（旧 addEvaluator） */
  (e: 'add'): void
  /** 删除考核人（旧 removeEvaluator(index)） */
  (e: 'remove', index: number): void
}>()

/** 远程搜索上抛（el-select remote-method） */
function search(keyword: string): void {
  emit('search', keyword)
}

/** 选择提交上抛（value 为所选 staffId） */
function handleEvaluatorChange(value: unknown): void {
  emit('evaluator-change', value)
}
</script>

<style scoped>
.form-section {
  margin-bottom: 20px;
}

.full-width {
  width: 100%;
}

.weight-summary {
  margin-left: 16px;
  font-size: var(--font-size-small);
}

.weight-summary.valid {
  color: var(--green);
}

.weight-summary.invalid {
  color: var(--red);
}

.evaluator-table {
  margin-bottom: 12px;
}

.add-btn {
  margin-top: 8px;
}

.validation-errors {
  margin-top: 12px;
  padding: 12px;
  background: var(--red-light-9);
  border-radius: 4px;
}

.error-item {
  color: var(--red);
  font-size: var(--font-size-small);
  margin-bottom: 4px;
}
</style>
