<script setup lang="ts">
/**
 * 检测业务报告出具审批流程视图
 * 对照旧前端：admin_office/ProjectCachetSubjectReport.vue（971 行，基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 依据：T-0049、D15、D18；项目名称支持「下拉选择 / 手动输入」双模式（旧 :79-93,944-957）
 * 旧模板仅「流程表单/流程图」两个页签按钮、打印按钮注释态，按框架统一三页签与无打印承接
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import type { FlowFieldSchema } from '@/flow/types'
import type { SubjectReportFormData } from '../types'
import { useSubjectReportFlowForm } from '../composables/useSubjectReportFlowForm'
import { mergeFormUpdate } from '../composables/sealSpecial'
import { formatDisplayWfTitle } from '../composables/formProgress'
import SubjectProjectNameField from '../components/seal-special/SubjectProjectNameField.vue'
import SubjectServiceTypeField from '../components/seal-special/SubjectServiceTypeField.vue'

const route = useRoute()
const {
  form,
  attachs,
  opinion,
  switchType,
  showEdit,
  searchQuery,
  filteredProjectOptions,
  subjectOptions,
  projectPlaceholder,
  sections,
  sectionStatus,
  basePendingCount,
  reportPendingCount,
  attachPendingCount,
  saveHint,
  defaultWfTitle,
  flowState,
  isFormEdit,
  flowActions,
  actionController,
  handleProjectIdChange,
  handleSubjectIdChange,
  toggleManualInput,
  toggleSelectMode,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel
} = useSubjectReportFlowForm()

function onFormUpdate(next: Partial<SubjectReportFormData>) {
  mergeFormUpdate(form, next)
}

const baseFields = computed<FlowFieldSchema[]>(() => [
  { key: 'wfTitle', label: '流程标题', type: 'text', span: 2, readonly: true },
  { key: 'applyManName', label: '申请人', readonly: true },
  { key: 'applyDate', label: '申请日期', readonly: true },
  { key: 'orgName', label: '申请部门', readonly: true },
  { key: 'client', label: '委托单位', required: true, placeholder: '请输入委托单位' }
])

const reportFields = computed<FlowFieldSchema[]>(() => [
  { key: 'projectName', label: '项目名称', span: 2, slotName: 'field-projectName' },
  { key: 'subjectName', label: '服务类别', slotName: 'field-subjectName' },
  { key: 'reportCode', label: '报告编号', required: true, placeholder: '请输入报告编号' },
  { key: 'outputTime', label: '报告出具日期', type: 'date', required: true },
  {
    key: 'remark',
    label: '备注',
    type: 'textarea',
    span: 2,
    rows: 3,
    maxlength: 256,
    placeholder: '请输入备注'
  }
])
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    title="检测公司业务报告出具审批"
    eyebrow="ADMIN SEAL & LICENCE"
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
  >
    <!-- 区块 01: 申报基础信息 -->
    <FlowSection
      id="section-base"
      number="01"
      title="申报基础信息"
      subtitle="流程标题、申请人与委托单位"
      :status="sectionStatus['section-base']"
      :status-text="basePendingCount > 0 ? `待填 ${basePendingCount} 项` : '已完成'"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="baseFields"
        :is-form-edit="isFormEdit"
        @update:model-value="onFormUpdate"
      >
        <template #field-wfTitle-readonly>
          <span>{{
            formatDisplayWfTitle(isFormEdit ? defaultWfTitle : form.wfTitle || defaultWfTitle)
          }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 02: 项目与报告信息 -->
    <FlowSection
      id="section-report"
      number="02"
      title="项目与报告信息"
      subtitle="项目名称、服务类别、报告编号与出具日期"
      :status="sectionStatus['section-report']"
      :status-text="reportPendingCount > 0 ? `待填 ${reportPendingCount} 项` : '已完成'"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="reportFields"
        :is-form-edit="isFormEdit"
        @update:model-value="onFormUpdate"
      >
        <!-- 项目名称：原生可筛选下拉 / 手动输入双模式 -->
        <template #field-projectName>
          <SubjectProjectNameField
            v-model:project-id="form.projectId"
            v-model:project-name="form.projectName"
            v-model:search-query="searchQuery"
            :project-options="filteredProjectOptions"
            :placeholder="projectPlaceholder"
            :is-form-edit="isFormEdit"
            :manual-mode="showEdit"
            @change="handleProjectIdChange"
            @toggle-manual="toggleManualInput"
            @toggle-select="toggleSelectMode"
          />
        </template>
        <template #field-projectName-readonly>
          <span>{{ form.projectName || '—' }}</span>
        </template>

        <!-- 服务类别：下拉选择 / 手动输入双模式 -->
        <template #field-subjectName>
          <SubjectServiceTypeField
            v-model:subject-id="form.subjectId"
            v-model:subject-name="form.subjectName"
            :subject-options="subjectOptions"
            :is-form-edit="isFormEdit"
            :manual-mode="showEdit"
            @change="handleSubjectIdChange"
          />
        </template>
        <template #field-subjectName-readonly>
          <span>{{ form.subjectName || '—' }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 03: 附件区域 -->
    <FlowSection
      id="section-attach"
      number="03"
      title="附件区域"
      subtitle="合同报告上传与查看"
      :status="sectionStatus['section-attach']"
      :status-text="attachPendingCount > 0 ? '待传报告' : '已完成'"
    >
      <OaAttachmentUpload v-model="attachs" :readonly="!isFormEdit" />
    </FlowSection>
  </FlowShell>
</template>
