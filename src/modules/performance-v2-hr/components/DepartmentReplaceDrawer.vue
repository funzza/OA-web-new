<template>
  <el-drawer
    :title="title"
    :model-value="visible"
    size="560px"
    direction="rtl"
    append-to-body
    class="department-replace-drawer"
    @update:model-value="emitVisible"
  >
    <div v-if="candidate" class="drawer-content">
      <!-- 候选详情卡（旧 :178-196） -->
      <div class="detail-header-card">
        <div class="header-main-row">
          <h5 class="target-name">{{ candidate.evaluatingOrgName }}</h5>
          <span class="batch-state-text">{{ candidate.batchState }}</span>
        </div>
        <div class="header-meta-row">
          <span class="meta-item">orgId：{{ candidate.evaluatingOrgId }}</span>
          <span class="meta-item meta-gap"
            >考评人：{{ candidate.evaluatorName }} ({{ candidate.evaluatorId }})</span
          >
        </div>
        <div class="header-meta-row">
          <span class="meta-item"
            >batchId：{{ candidate.batchId }} / v{{ candidate.batchVersion }}</span
          >
          <span class="meta-item meta-gap"
            >assignmentVersion：{{ candidate.assignmentVersion }}</span
          >
        </div>
        <div class="header-meta-row">
          <span class="meta-item"
            >deptPeriod：{{ candidate.deptPeriod.id }} / v{{ candidate.deptPeriod.version }}</span
          >
          <span class="meta-item meta-gap">stageState：{{ candidate.stageState }}</span>
          <span class="meta-item meta-gap">成员数：{{ candidate.memberCount }}</span>
        </div>
      </div>

      <div class="section-card">
        <div class="section-card-title">替换确认</div>
        <el-form label-position="top" size="small">
          <el-row :gutter="12">
            <el-col :span="12">
              <el-form-item label="新考评人（toEvaluatorId，人员搜索）" required>
                <el-autocomplete
                  :model-value="toQuery"
                  size="small"
                  class="to-input"
                  :fetch-suggestions="fetchSuggestions"
                  placeholder="输入姓名搜索新考评人"
                  :disabled="inputFrozen"
                  value-key="staffName"
                  @update:model-value="emitToQuery"
                  @select="emitSelect"
                >
                  <template #default="props">
                    <span>{{ props.item.staffName }}</span>
                    <span class="cell-sub">（{{ props.item.staffId }}）</span>
                  </template>
                </el-autocomplete>
                <span v-if="toEvaluatorId" class="cell-sub selected-hint">
                  已选 toEvaluatorId: {{ toEvaluatorId
                  }}{{ toEvaluatorName ? ' / ' + toEvaluatorName : '' }}
                </span>
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="替换原因" required>
                <el-input
                  :model-value="formReason"
                  type="textarea"
                  :rows="3"
                  placeholder="请填写替换原因（必填）"
                  :disabled="inputFrozen"
                  @update:model-value="emitFormReason"
                  @input="emitReasonInput"
                />
              </el-form-item>
            </el-col>
          </el-row>
        </el-form>

        <!-- 预览结果卡（旧 :237-268） -->
        <div v-if="preview" class="preview-card section-gap">
          <div class="section-card-title">预览结果</div>
          <el-tag :type="preview.executable ? 'success' : 'danger'" size="small">
            {{ preview.executable ? '可执行' : '不可执行' }}
          </el-tag>
          <span v-if="preview.reasonCode" class="reason-code">{{ preview.reasonCode }}</span>
          <div class="summary-row section-gap">
            <span class="label">评价部门：</span>
            <span class="val">{{ previewView.sourceName }}</span>
          </div>
          <div class="summary-row">
            <span class="label">被替换考评人：</span>
            <span class="val">{{ previewView.fromName }}</span>
          </div>
          <div class="summary-row">
            <span class="label">新考评人：</span>
            <span class="val">{{ previewView.toName }}</span>
          </div>
          <div class="summary-row">
            <span class="label">影响范围：</span>
            <span class="val impact-summary">{{
              previewView.impactSummary || missingImpactSummary
            }}</span>
          </div>
          <div v-if="previewView.affectedLabels.length" class="preview-items section-gap">
            <h6 class="items-title">受影响部门</h6>
            <ul class="affected-label-list">
              <li v-for="(label, index) in previewView.affectedLabels" :key="'affected-' + index">
                {{ label }}
              </li>
            </ul>
          </div>
          <div class="preview-hint">
            预览仅为安全校验投影，不展示互评正文；执行前请确认影响范围。
          </div>
        </div>
      </div>
    </div>

    <!-- 操作行（旧 :275-294；EP 抽屉 footer 插槽） -->
    <template #footer>
      <div v-if="candidate" class="drawer-footer">
        <el-button size="small" :disabled="previewing || executing" @click="emitVisible(false)"
          >关闭</el-button
        >
        <el-button
          v-if="canPreview"
          size="small"
          type="primary"
          plain
          :loading="previewing"
          :disabled="executing || frozen"
          @click="emit('preview')"
          >预览替换</el-button
        >
        <el-button
          v-if="canExecute"
          size="small"
          type="success"
          :loading="executing"
          :disabled="previewing || frozen"
          @click="emit('execute')"
          >确认执行</el-button
        >
      </div>
    </template>
  </el-drawer>
</template>

<script setup lang="ts">
/**
 * 部门考评人替换抽屉（T-0040 移植）
 *
 * 迁移自旧 DepartmentReplace.vue 的 el-drawer 段（只读参照 :170-295）：
 * 候选详情卡 + 替换确认表单（新考评人联想 + 必填原因）+ 预览结果卡 +
 * 操作行；冻结期（unknownCommand/reviewRequired）输入与动作禁用。
 */
import type {
  DepartmentReplaceTarget,
  DepartmentReplacePreview
} from '../composables/departmentReplaceModel'
import type { DepartmentReplacePreviewView } from '../composables/departmentReplacePreview'
import type { DeptStaffSuggestItem } from '../composables/useDepartmentReplace'

defineProps<{
  visible: boolean
  title: string
  candidate: DepartmentReplaceTarget | null
  preview: DepartmentReplacePreview | null
  previewView: DepartmentReplacePreviewView
  toQuery: string
  toEvaluatorId: number | null
  toEvaluatorName: string
  formReason: string
  /** 输入冻结（unknownCommand/reviewRequired，旧 :210,229 口径） */
  inputFrozen: boolean
  /** 动作冻结（旧 :283,291 的 !!unknownCommand || reviewRequired） */
  frozen: boolean
  previewing: boolean
  executing: boolean
  canPreview: boolean
  canExecute: boolean
  missingImpactSummary: string
  fetchSuggestions: (queryString: string, cb: (items: DeptStaffSuggestItem[]) => void) => void
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'update:toQuery', value: string): void
  (e: 'update:formReason', value: string): void
  (e: 'select-staff', item: DeptStaffSuggestItem | null): void
  (e: 'reason-input'): void
  (e: 'preview'): void
  (e: 'execute'): void
}>()

function emitVisible(value: boolean): void {
  emit('update:visible', value)
}

function emitToQuery(value: string | number): void {
  emit('update:toQuery', value as string)
}

function emitFormReason(value: string): void {
  emit('update:formReason', value)
}

function emitSelect(item: unknown): void {
  emit('select-staff', item as DeptStaffSuggestItem)
}

function emitReasonInput(): void {
  emit('reason-input')
}
</script>

<style scoped lang="scss">
.drawer-content {
  padding: 4px 0 12px;
}

.drawer-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.detail-header-card {
  background: var(--bg);
  padding: 15px;
  border-radius: 4px;
  margin-bottom: 15px;
}

.header-main-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.target-name {
  margin: 0;
  font-size: var(--font-size-medium);
  color: var(--text);
}

.batch-state-text {
  font-size: var(--font-size-caption);
  color: var(--text);
}

.header-meta-row {
  margin-top: 8px;
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
}

.meta-item {
  margin-right: 4px;
}

.meta-gap {
  margin-left: 15px;
}

.section-card {
  border: 1px solid var(--line);
  border-radius: 4px;
  padding: 15px;
}

.section-card-title {
  font-size: var(--font-size-small);
  color: var(--text);
  margin-bottom: 12px;
}

.section-gap {
  margin-top: 15px;
}

.to-input {
  width: 100%;
}

.selected-hint {
  display: block;
  margin-top: 4px;
  line-height: 1.5;
}

.preview-card {
  background: var(--bg);
  padding: 15px;
  border-radius: 4px;
}

.reason-code {
  margin-left: 5px;
}

.summary-row {
  margin-bottom: 8px;
  font-size: var(--font-size-caption);
}

.summary-row .label {
  color: var(--perf-muted-title);
  width: 150px;
  display: inline-block;
}

.summary-row .val {
  color: var(--text);
}

.impact-summary {
  font-weight: 600;
}

.items-title {
  margin: 0 0 8px;
  font-size: var(--font-size-caption);
  color: var(--text);
}

.affected-label-list {
  margin: 0;
  padding-left: 20px;
  font-size: var(--font-size-caption);
  color: var(--text);
}

.cell-sub {
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
}

.preview-hint {
  margin-top: 10px;
  font-size: var(--font-size-mini);
  color: var(--perf-neutral-text);
}
</style>
