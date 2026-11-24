<script setup lang="ts">
/**
 * 项目进度登记流程视图组件
 * 对照旧前端：ProjectProgressRegistration.vue（759 行）
 * 路由：/flow/ProjectProgressRegistration（meta.skipMenuAuth=true，标题「项目进度登记」）
 */

import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import BuildProjectSelectModal from '../components/shared/BuildProjectSelectModal.vue'
import ProjectPickerField from '../components/project-funds/ProjectPickerField.vue'
import { useProjectProgressForm } from '../composables/useProjectProgressForm'
import {
  computeProjectProgressStatus,
  formatDisplayWfTitle
} from '../composables/fundsCertProgress'
import { setFormField } from '../utils/projectBidPure'
import type { FlowFieldSchema } from '@/flow/types'

const route = useRoute()
const {
  form,
  attachs,
  opinion,
  switchType,
  defaultWfTitle,
  sections,
  flowState,
  isFormEdit,
  flowActions,
  actionController,
  projectSelectVisible,
  openProjectSelect,
  handleProjectConfirm,
  handleProjectCancel,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useProjectProgressForm()

function onFieldUpdate(key: string, value: unknown) {
  setFormField(form, key, value)
}

function onCompleteProducationChange(val: string | number) {
  form.completeProducation = val
}

const progress = computed(() =>
  computeProjectProgressStatus({
    form,
    attachCount: attachs.value.length,
    state: flowState.value
  })
)
const sectionStatus = computed(() => progress.value.sectionStatus)
const saveHint = computed(() => progress.value.saveHint)

const baseFields = computed<FlowFieldSchema[]>(() => [
  { key: 'wfTitle', label: '流程标题', readonly: true, span: 2 }
])

const progressFields = computed<FlowFieldSchema[]>(() => [
  { key: 'applyManName', label: '登记人', readonly: true },
  { key: 'applyDate', label: '申请登记日期', readonly: true },
  {
    key: 'projectName',
    label: '项目名称',
    required: true,
    span: 2,
    slotName: 'field-projectName'
  },
  {
    key: 'completeProducation',
    label: '上报计量产值(元)',
    type: 'number',
    required: true,
    maxlength: 19,
    slotName: 'field-completeProducation',
    placeholder: '请输入上报计量产值'
  },
  {
    key: 'remark',
    label: '备注说明',
    type: 'textarea',
    span: 2,
    required: true,
    rows: 3,
    placeholder: '请输入备注说明..'
  }
])

defineExpose({ form, projectSelectVisible })
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    title="项目进度登记"
    eyebrow="PROJECT MANAGEMENT"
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
    <FlowSection
      id="section-base"
      number="01"
      title="流程基础信息"
      subtitle="流程标题由系统按规则自动生成"
      :status="sectionStatus['section-base']"
    >
      <FlowFieldGrid :model-value="form" :fields="baseFields" :is-form-edit="isFormEdit">
        <template #field-wfTitle-readonly>
          <span>{{
            formatDisplayWfTitle(isFormEdit ? defaultWfTitle : form.wfTitle || defaultWfTitle)
          }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <FlowSection
      id="section-progress"
      number="02"
      title="进度登记信息"
      subtitle="选择在建项目并填写上报计量产值与进度说明"
      :status="sectionStatus['section-progress']"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="progressFields"
        :is-form-edit="isFormEdit"
        @change="onFieldUpdate"
      >
        <template #field-projectName>
          <ProjectPickerField
            :model-value="form.projectName"
            placeholder="点击选择项目"
            @pick="openProjectSelect"
          />
        </template>
        <template #field-projectName-readonly>
          <span>{{ form.projectName || '—' }}</span>
        </template>

        <template #field-completeProducation>
          <el-input
            :model-value="String(form.completeProducation ?? '')"
            type="number"
            maxlength="19"
            placeholder="请输入上报计量产值"
            @update:model-value="onCompleteProducationChange"
          />
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <FlowSection
      id="section-attach"
      number="03"
      title="附件区域"
      subtitle="相关证明材料上传与查看"
      :status="sectionStatus['section-attach']"
    >
      <OaAttachmentUpload v-model="attachs" :readonly="!isFormEdit" />
    </FlowSection>

    <BuildProjectSelectModal
      v-model:visible="projectSelectVisible"
      :flag="2"
      @confirm="handleProjectConfirm"
      @cancel="handleProjectCancel"
    />
  </FlowShell>
</template>
