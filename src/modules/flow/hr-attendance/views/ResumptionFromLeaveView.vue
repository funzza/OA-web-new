<script setup lang="ts">
/**
 * 销假流程视图组件
 * 对照旧前端：ResumptionFromLeave.vue（878 行；旧前端基准 commit 76d34685）
 * 依据：T-0047 §2.2 Subagent C、D15（单份定义驱动 6 状态多态）、D18
 * 字段显隐对照：销假类别下拉恒禁用（旧 :73）；关联流程编辑态下拉、非编辑态“查看”按钮（旧 :84-87）。
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import type { FlowFieldSchema } from '@/flow/types'
import { useResumptionFromLeaveForm } from '../composables/useResumptionFromLeaveForm'

const route = useRoute()
const {
  form,
  attachs,
  opinion,
  switchType,
  hourOptions,
  relevanceFlowOptions,
  holidayTypeOptions,
  defaultWfTitle,
  sections,
  sectionStatus,
  resumptionPendingCount,
  saveHint,
  flowState,
  isFormEdit,
  flowActions,
  actionController,
  showOriginalFlow,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useResumptionFromLeaveForm()

/**
 * FlowFieldGrid 内置控件（数字框/文本域）会整表回传更新；
 * 此处合并回响应式表单对象，保持 composable 内同一引用不被整体替换。
 */
function onFieldChange(key: string, value: unknown) {
  if (key in form) {
    Reflect.set(form, key, value)
  }
}

const baseFields = computed<FlowFieldSchema[]>(() => [
  { key: 'wfTitle', label: '流程标题', readonly: true, span: 2 }
])

const resumptionFields = computed<FlowFieldSchema[]>(() => [
  { key: 'applyManName', label: '申请人', readonly: true },
  { key: 'applyDate', label: '申请日期', readonly: true },
  { key: 'orgName', label: '所在部门', readonly: true },
  { key: 'type', label: '销假类别', slotName: 'field-type' },
  {
    key: 'relevanceFlow',
    label: '关联休假流程',
    required: true,
    span: 2,
    slotName: 'field-relevanceFlow'
  },
  { key: 'beginTime', label: '销假开始时间', required: true, slotName: 'field-beginTime' },
  { key: 'endTime', label: '销假结束时间', required: true, slotName: 'field-endTime' },
  { key: 'totalDays', label: '总销假时间', type: 'number', required: true, unit: '天' },
  {
    key: 'reason',
    label: '销假说明',
    type: 'textarea',
    span: 2,
    required: true,
    maxlength: 256,
    placeholder: '请输入销假说明..'
  }
])

defineExpose({ form, hourOptions, switchType })
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    title="销假申请"
    eyebrow="HUMAN RESOURCES"
    :state="flowState"
    :actions="flowActions"
    :sections="sections"
    :section-status="sectionStatus"
    :save-hint="saveHint"
    :wf-inst-id="form.wfInstId"
    :wf-id="form.wfId"
    :proc-inst-id="route.query.procInstId as string"
    :task-id="route.query.taskId as string"
    :submitting="actionController.submitting.value"
    :show-back-dialog="actionController.backDirectVisible.value"
    :show-sel-deal-man-dialog="actionController.selDealManVisible.value"
    :show-rela-proc-dialog="actionController.relaProcVisible.value"
    @update:show-back-dialog="(val) => (actionController.backDirectVisible.value = val)"
    @update:show-sel-deal-man-dialog="(val) => (actionController.selDealManVisible.value = val)"
    @update:show-rela-proc-dialog="(val) => (actionController.relaProcVisible.value = val)"
    @confirm-deal-man="actionController.handleStaffConfirmed"
    @cancel-deal-man="actionController.handleStaffCancelled"
    @save="handleSave"
    @submit="handleSubmit"
    @finish-proc="handleFinishProc"
    @back-direct="handleBackDirect"
    @recall="handleRecall"
    @cancel="handleCancel"
    @print="handlePrint"
  >
    <!-- 区块 01: 流程基础信息 -->
    <FlowSection
      id="section-base"
      number="01"
      title="流程基础信息"
      subtitle="流程标题由系统生成"
      :status="sectionStatus['section-base']"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="baseFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      >
        <template #field-wfTitle-readonly>
          <span>{{ defaultWfTitle || '—' }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 02: 销假信息 -->
    <FlowSection
      id="section-resumption"
      number="02"
      title="销假信息"
      subtitle="关联原休假单并填写销假时间"
      :status="sectionStatus['section-resumption']"
      :status-text="resumptionPendingCount > 0 ? `待填 ${resumptionPendingCount} 项` : '已完成'"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="resumptionFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      >
        <!-- 销假类别：旧代码下拉恒禁用（旧 :73），编辑态渲染禁用下拉，只读态渲染文本 -->
        <template #field-type>
          <el-select
            :model-value="form.type === null ? '' : String(form.type)"
            placeholder="请选择..."
            disabled
            style="width: 100%"
          >
            <el-option
              v-for="item in holidayTypeOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </template>
        <template #field-type-readonly>
          <span>{{ form.typeName || '—' }}</span>
        </template>

        <!-- 关联休假流程：编辑态下拉（旧 :85-87），无记录时补充明确业务空态引导 -->
        <template #field-relevanceFlow>
          <el-select
            v-model="form.relevanceFlow"
            placeholder="请选择..."
            no-data-text="暂无可关联的已审批休假流程"
            clearable
            style="width: 100%"
          >
            <el-option
              v-for="item in relevanceFlowOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </template>
        <!-- 非编辑态“查看”按钮跳原休假流程（旧 :84、showFlow:840-845） -->
        <template #field-relevanceFlow-readonly>
          <el-button type="success" size="small" @click="showOriginalFlow">查看</el-button>
        </template>

        <!-- 销假开始时间：日期选择器 + 时刻下拉（旧 :97-103） -->
        <template #field-beginTime>
          <div class="time-picker-group">
            <el-date-picker
              v-model="form.beginDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="开始日期"
              class="date-picker-input"
            />
            <el-select
              v-model="form.beginHour"
              placeholder="时刻"
              clearable
              class="hour-select-input"
            >
              <el-option v-for="h in hourOptions" :key="h" :label="h" :value="h" />
            </el-select>
          </div>
        </template>
        <template #field-beginTime-readonly>
          <span>{{
            form.beginDate ? `${form.beginDate} ${form.beginHour || ''}`.trim() : '—'
          }}</span>
        </template>

        <!-- 销假结束时间：日期选择器 + 时刻下拉（旧 :110-116） -->
        <template #field-endTime>
          <div class="time-picker-group">
            <el-date-picker
              v-model="form.endDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="结束日期"
              class="date-picker-input"
            />
            <el-select
              v-model="form.endHour"
              placeholder="时刻"
              clearable
              class="hour-select-input"
            >
              <el-option v-for="h in hourOptions" :key="h" :label="h" :value="h" />
            </el-select>
          </div>
        </template>
        <template #field-endTime-readonly>
          <span>{{ form.endDate ? `${form.endDate} ${form.endHour || ''}`.trim() : '—' }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 03: 附件区域 -->
    <FlowSection
      id="section-attach"
      number="03"
      title="附件区域"
      subtitle="销假相关证明材料上传与查看"
      :status="sectionStatus['section-attach']"
    >
      <OaAttachmentUpload v-model="attachs" :readonly="!isFormEdit" />
    </FlowSection>
  </FlowShell>
</template>

<style scoped lang="scss">
.time-picker-group {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;

  :deep(.date-picker-input.el-date-editor) {
    flex: 1 1 0;
    width: auto;
    min-width: 0;
  }

  .hour-select-input {
    width: 116px;
    flex-shrink: 0;
  }
}

@media (max-width: 768px) {
  .time-picker-group {
    flex-direction: column;
    align-items: stretch;

    :deep(.date-picker-input.el-date-editor),
    .hour-select-input {
      flex: none;
      width: 100%;
    }
  }
}
</style>
