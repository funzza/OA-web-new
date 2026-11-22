<template>
  <div class="hotel-expense-info">
    <el-row :gutter="16" class="info-row">
      <!-- 关联项目：编辑态点击弹窗选择（附搜索图标 + 轻量化选择按钮）；只读态纯文本回显；未选时只读隐藏 -->
      <el-col v-if="isFormEdit || form.projectId !== ''" :xs="24" :sm="12">
        <div class="field-cell">
          <label class="field-label">关联项目</label>
          <div v-if="isFormEdit" class="project-cell">
            <el-input
              :model-value="form.projectName"
              readonly
              placeholder="如与项目相关请选择相应项目"
              class="project-input is-clickable"
              @click="emit('select-project')"
            >
              <template #suffix>
                <el-icon class="project-search-icon"><Search /></el-icon>
              </template>
            </el-input>
            <el-button type="primary" plain size="small" @click="emit('select-project')">
              选择
            </el-button>
            <el-button
              v-if="form.projectId !== ''"
              type="primary"
              plain
              size="small"
              @click="emit('clear-project')"
            >
              清空
            </el-button>
          </div>
          <div v-else class="ro-val" :class="{ 'is-empty': !form.projectName }">
            {{ form.projectName || '—' }}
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
          <label class="field-label required">需用房间</label>
          <el-input v-model="roomsNumModel" :readonly="!isFormEdit" />
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="info-row">
      <el-col :xs="24" :sm="12">
        <div class="field-cell">
          <label class="field-label required">入住时间</label>
          <el-date-picker
            v-model="checkInDateModel"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder=""
            :disabled="!isFormEdit"
            style="width: 100%"
            class="full-width"
          />
        </div>
      </el-col>
      <el-col :xs="24" :sm="12">
        <div class="field-cell">
          <label class="field-label required">离开时间</label>
          <el-date-picker
            v-model="leftDateModel"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder=""
            :disabled="!isFormEdit"
            style="width: 100%"
            class="full-width"
          />
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="info-row">
      <el-col :xs="24" :sm="12">
        <div class="field-cell">
          <label class="field-label">入住天数</label>
          <div class="ro-val" :class="{ 'is-empty': !daysDisplay }">
            {{ daysDisplay || (isFormEdit ? '根据入住时间与离开时间自动计算' : '—') }}
          </div>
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
 * 招待费-住宿费月结审批 · 住宿招待信息区（T-0052 分片 B / W3-04 升级）
 * 对照旧前端 HotelExpense.vue:77-165 的关联项目、招待人员、需用房间、
 * 入住/离开时间、入住天数、预计费用、费用归属与招待事由字段。
 * 按 flowState.isFormEdit 单份模板切换编辑/只读（AGENTS.md §6）。
 */

import { computed } from 'vue'
import { Search } from '@element-plus/icons-vue'
import type { HotelExpenseFormModel } from '../../types'

const props = defineProps<{
  /** 表单模型（父组件响应式对象，只读使用） */
  form: HotelExpenseFormModel
  /** 是否编辑态 */
  isFormEdit: boolean
  /** 入住天数只读展示值（由组合式函数计算） */
  daysDisplay: string
}>()

const emit = defineEmits<{
  <K extends keyof HotelExpenseFormModel>(
    e: 'update:field',
    field: K,
    value: HotelExpenseFormModel[K]
  ): void
  (e: 'select-project'): void
  (e: 'clear-project'): void
}>()

/** 生成字段双向绑定代理：读 props.form，写时上报父组件，避免直接修改 prop */
function createFieldProxy<
  K extends 'guest' | 'roomsNum' | 'checkInDate' | 'leftDate' | 'expense' | 'costOrg' | 'reason'
>(field: K) {
  return computed<string>({
    get: () => String(props.form[field] ?? ''),
    set: (val: string) => emit('update:field', field, val)
  })
}

const guestModel = createFieldProxy('guest')
const roomsNumModel = createFieldProxy('roomsNum')
const checkInDateModel = createFieldProxy('checkInDate')
const leftDateModel = createFieldProxy('leftDate')
const expenseModel = createFieldProxy('expense')
const costOrgModel = createFieldProxy('costOrg')
const reasonModel = createFieldProxy('reason')
</script>

<style scoped lang="scss">
.hotel-expense-info {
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

    &.is-clickable :deep(.el-input__wrapper),
    &.is-clickable :deep(.el-input__inner) {
      cursor: pointer;
    }
  }

  .project-search-icon {
    color: var(--muted);
  }
}

.ro-val {
  min-height: 36px;
  display: flex;
  align-items: center;
  padding: 6px 12px;
  border-radius: var(--radius-input);
  background: var(--surface-2);
  font-size: var(--font-size-small);
  line-height: 1.5;
  color: var(--readonly-text);
  word-break: break-word;

  &.is-empty {
    color: var(--muted);
  }
}

.full-width,
:deep(.el-date-editor.el-input) {
  width: 100%;
}
</style>
