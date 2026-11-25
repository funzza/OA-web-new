<template>
  <el-dialog
    :model-value="visible"
    :title="modalTitle"
    :width="dialogWidth"
    append-to-body
    :close-on-click-modal="false"
    :destroy-on-close="true"
    @update:model-value="handleVisibleChange"
  >
    <div v-loading="loading">
      <el-form :model="form" :rules="rules" label-width="160px" size="small">
        <el-form-item label="方案名称" prop="name">
          <el-input
            v-model="form.name"
            placeholder="请输入方案名称"
            maxlength="100"
            show-word-limit
            class="editor-field-md"
          ></el-input>
        </el-form-item>

        <el-form-item label="生效周期">
          <el-input
            :model-value="formatPeriodLabel(period)"
            disabled
            class="editor-field-md"
          ></el-input>
        </el-form-item>

        <el-form-item label="全员生效连续月阈值" prop="threshold">
          <el-input-number
            v-model="form.threshold"
            :min="1"
            :precision="0"
            placeholder="正整数"
            class="editor-field-sm"
          ></el-input-number>
        </el-form-item>

        <el-form-item label="等级配置">
          <div class="level-editor">
            <div class="editor-usage-notes">
              <div class="editor-usage-notes-title">使用说明</div>
              <ul>
                <li v-for="(note, idx) in usageNotes" :key="'department-note-' + idx">
                  {{ note }}
                </li>
              </ul>
            </div>
            <el-table :data="form.items" border size="small">
              <el-table-column :label="columnLabels.name" :width="columnWidths.name">
                <template #default="scope">
                  <el-input v-model="scope.row.name" placeholder="等级名称" size="small"></el-input>
                </template>
              </el-table-column>
              <el-table-column :label="columnLabels.code" :width="columnWidths.code">
                <template #default="scope">
                  <el-input v-model="scope.row.code" placeholder="编码" size="small"></el-input>
                </template>
              </el-table-column>
              <el-table-column :label="columnLabels.category" :width="columnWidths.category">
                <template #default="scope">
                  <el-select v-model="scope.row.category" size="small" class="oa-w-full">
                    <el-option label="奖励" value="REWARD"></el-option>
                    <el-option label="中性" value="NEUTRAL"></el-option>
                    <el-option label="惩罚" value="PENALTY"></el-option>
                  </el-select>
                </template>
              </el-table-column>
              <el-table-column :label="columnLabels.coefficient" :width="columnWidths.coefficient">
                <template #default="scope">
                  <el-input
                    v-model="scope.row.coefficient"
                    placeholder="0~9.9999"
                    size="small"
                  ></el-input>
                </template>
              </el-table-column>
              <el-table-column :label="columnLabels.description" :width="columnWidths.description">
                <template #default="scope">
                  <el-input
                    v-model="scope.row.description"
                    placeholder="说明（可选）"
                    size="small"
                  ></el-input>
                </template>
              </el-table-column>
              <el-table-column :label="columnLabels.sort" :width="columnWidths.sort">
                <template #default="scope">
                  <el-input-number
                    v-model="scope.row.sort"
                    :min="1"
                    size="small"
                    controls-position="right"
                    class="level-sort-input"
                  ></el-input-number>
                </template>
              </el-table-column>
              <el-table-column :label="columnLabels.delete" :width="columnWidths.delete">
                <template #default="scope">
                  <el-button
                    type="danger"
                    link
                    size="small"
                    :disabled="form.items.length <= 1"
                    @click="removeItem(scope.$index)"
                  >
                    <el-icon><delete /></el-icon>
                  </el-button>
                </template>
              </el-table-column>
            </el-table>
            <el-button size="small" class="add-level-button" @click="addItem">
              <el-icon><plus /></el-icon>
              添加等级
            </el-button>
          </div>
        </el-form-item>

        <el-alert
          v-if="validationErrors.length > 0"
          type="error"
          :closable="false"
          show-icon
          class="error-alert"
        >
          <template #title>请修正以下错误</template>
          <ul class="error-list">
            <li v-for="(err, idx) in validationErrors" :key="idx">{{ err.message }}</li>
          </ul>
        </el-alert>
      </el-form>
    </div>

    <template #footer>
      <el-button @click="handleClose">取消</el-button>
      <el-button
        type="primary"
        :loading="submitting"
        :disabled="invalidSource"
        @click="handleSubmit"
      >
        {{ isEdit ? '保存' : '创建' }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 部门考核系数方案编辑弹窗（表单状态与提交编排委托 composables/useDepartmentSchemeEditor）
 */
import { Delete, Plus } from '@element-plus/icons-vue'
import type { PeriodRef } from '@/api/performance-v2-settings'
import {
  SCHEME_EDITOR_DIALOG_WIDTH,
  DEPARTMENT_SCHEME_COLUMN_WIDTHS,
  DEPARTMENT_SCHEME_COLUMN_LABELS,
  DEPARTMENT_SCHEME_USAGE_NOTES
} from '../../models/scheme-editor-layout'
import { formatPeriodLabel } from '../../composables/useDepartmentSchemes'
import { useDepartmentSchemeEditor } from '../../composables/useDepartmentSchemeEditor'

const props = defineProps<{
  /** 弹窗可见性（v-model:visible） */
  visible: boolean
  /** 编辑目标方案根 id（新建为 null） */
  schemeId: string | number | null
  /** 复制来源方案根 id（非复制为 null） */
  copyFromId: string | number | null
  /** 当前考核周期（periodType + periodKey） */
  period: PeriodRef
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'saved'): void
}>()

const dialogWidth = SCHEME_EDITOR_DIALOG_WIDTH
const columnWidths = DEPARTMENT_SCHEME_COLUMN_WIDTHS
const columnLabels = DEPARTMENT_SCHEME_COLUMN_LABELS
const usageNotes = DEPARTMENT_SCHEME_USAGE_NOTES

const {
  loading,
  submitting,
  validationErrors,
  form,
  rules,
  isEdit,
  invalidSource,
  modalTitle,
  addItem,
  removeItem,
  handleSubmit
} = useDepartmentSchemeEditor(props, () => emit('saved'))

function handleClose(): void {
  emit('update:visible', false)
}

function handleVisibleChange(value: boolean): void {
  if (!value) handleClose()
}
</script>

<style scoped>
.editor-field-md {
  width: 400px;
  max-width: 100%;
}
.editor-field-sm {
  width: 200px;
  max-width: 100%;
}
.level-editor {
  border: 1px solid var(--line);
  padding: 12px;
  border-radius: var(--radius-input);
}

.editor-usage-notes {
  color: var(--muted);
  font-size: var(--font-size-mini);
  line-height: 1.6;
  margin-bottom: 10px;
}

.editor-usage-notes-title {
  font-weight: 600;
  margin-bottom: 4px;
}

.editor-usage-notes ul {
  margin: 0;
  padding-left: 18px;
}

.level-sort-input {
  width: 100%;
}

.add-level-button {
  margin-top: 8px;
  width: 100%;
}

.error-alert {
  margin-bottom: 16px;
}

.error-list {
  margin: 8px 0;
  padding-left: 20px;
}
</style>
