<template>
  <div class="board-expense-info">
    <el-row :gutter="16" class="info-row">
      <!-- 关联项目：编辑态点击弹窗选择；未编辑且已选项目时只读展示；未编辑且未选项目时整行隐藏 -->
      <el-col v-if="isFormEdit || form.projectId !== ''" :xs="24" :sm="12">
        <div class="field-cell">
          <label class="field-label">关联项目</label>
          <div class="project-cell">
            <el-input
              :model-value="form.projectName"
              readonly
              :placeholder="isFormEdit ? '如与项目相关请选择相应项目' : ''"
              class="project-input"
              @click="isFormEdit && emit('select-project')"
            />
            <el-button
              v-if="isFormEdit && form.projectId !== ''"
              type="success"
              size="small"
              @click="emit('clear-project')"
            >
              清空
            </el-button>
          </div>
        </div>
      </el-col>
      <el-col :xs="24" :sm="12">
        <div class="field-cell">
          <label class="field-label required">招待人员</label>
          <el-input v-model="guestModel" :readonly="!isFormEdit" />
        </div>
      </el-col>
      <el-col :xs="24" :sm="12">
        <div class="field-cell">
          <label class="field-label required">招待人数</label>
          <el-input v-model="guestNumModel" :readonly="!isFormEdit" />
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="info-row">
      <el-col :xs="24" :sm="12">
        <div class="field-cell">
          <label class="field-label required">用餐时间</label>
          <el-date-picker
            v-model="mealDateModel"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder=""
            :disabled="!isFormEdit"
            class="full-width"
          />
        </div>
      </el-col>
      <el-col :xs="24" :sm="12">
        <div class="field-cell">
          <label class="field-label required">预计费用</label>
          <el-input
            v-model="expenseModel"
            :readonly="!isFormEdit"
            :placeholder="isFormEdit ? '请填写费用明细及金额' : ''"
          />
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="info-row">
      <el-col :xs="24">
        <div class="field-cell">
          <label class="field-label required">费用归属</label>
          <el-input
            v-model="costOrgModel"
            :readonly="!isFormEdit"
            :placeholder="isFormEdit ? '（中心、部门/项目）' : ''"
          />
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="info-row">
      <el-col :xs="24">
        <div class="field-cell">
          <label class="field-label required">招待事由</label>
          <el-input v-model="reasonModel" type="textarea" :rows="5" :readonly="!isFormEdit" />
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
/**
 * 招待费-酒店签单审批 · 签单信息区（T-0052 分片 B 专属子组件）
 * 对照旧前端 BoardExpense.vue:77-146 的关联项目、招待人员、招待人数、
 * 用餐时间、预计费用、费用归属与招待事由字段。
 * 按 flowState.isFormEdit 单份模板切换编辑/只读（AGENTS.md §6）。
 */

import { computed } from 'vue'
import type { BoardExpenseFormModel } from '../../types'

const props = defineProps<{
  /** 表单模型（父组件响应式对象，只读使用） */
  form: BoardExpenseFormModel
  /** 是否编辑态 */
  isFormEdit: boolean
}>()

const emit = defineEmits<{
  <K extends keyof BoardExpenseFormModel>(
    e: 'update:field',
    field: K,
    value: BoardExpenseFormModel[K]
  ): void
  (e: 'select-project'): void
  (e: 'clear-project'): void
}>()

/** 生成字段双向绑定代理：读 props.form，写时上报父组件，避免直接修改 prop */
function createFieldProxy<
  K extends 'guest' | 'guestNum' | 'mealDate' | 'expense' | 'costOrg' | 'reason'
>(field: K) {
  return computed<string>({
    get: () => String(props.form[field] ?? ''),
    set: (val: string) => emit('update:field', field, val)
  })
}

const guestModel = createFieldProxy('guest')
const guestNumModel = createFieldProxy('guestNum')
const mealDateModel = createFieldProxy('mealDate')
const expenseModel = createFieldProxy('expense')
const costOrgModel = createFieldProxy('costOrg')
const reasonModel = createFieldProxy('reason')
</script>

<style scoped lang="scss">
.board-expense-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.info-row {
  margin-bottom: 8px;
}

.field-cell {
  display: flex;
  flex-direction: column;
  gap: 6px;

  .field-label {
    font-size: var(--font-size-small);
    color: var(--text);
    font-weight: 500;

    &.required::before {
      content: '*';
      color: var(--red);
      margin-right: 4px;
    }
  }
}

.project-cell {
  display: flex;
  align-items: center;
  gap: 8px;

  .project-input {
    flex: 1;
    min-width: 0;
    cursor: pointer;
  }
}

.full-width {
  width: 100%;
}
</style>
