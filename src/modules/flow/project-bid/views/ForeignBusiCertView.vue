<script setup lang="ts">
/**
 * 外地经营证明开具申请流程视图组件
 * 对照旧前端：ForeignBusiCert.vue（664 行）
 * 路由：/flow/foreignBusiCert（meta.skipMenuAuth=true，标题「外地经营证明审批申请」）
 */

import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import BuildProjectSelectModal from '../components/shared/BuildProjectSelectModal.vue'
import ForeignOperFormFields from '../components/cert-progress/ForeignOperFormFields.vue'
import { useForeignBusiCertForm } from '../composables/useForeignBusiCertForm'
import { computeForeignOperProgress, formatDisplayWfTitle } from '../composables/fundsCertProgress'
import { setFormField } from '../utils/projectBidPure'
import type { FlowFieldSchema } from '@/flow/types'

const route = useRoute()
const {
  form,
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
} = useForeignBusiCertForm()

function onFieldUpdate(key: string, value: unknown) {
  setFormField(form, key, value)
}

const progress = computed(() => computeForeignOperProgress({ form, state: flowState.value }))
const sectionStatus = computed(() => progress.value.sectionStatus)
const saveHint = computed(() => progress.value.saveHint)

const baseFields = computed<FlowFieldSchema[]>(() => [
  { key: 'wfTitle', label: '流程标题', readonly: true, span: 2 }
])

defineExpose({ form, projectSelectVisible, actionController })
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    title="外地经营证明审批申请"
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
      id="section-project"
      number="02"
      title="项目信息"
      subtitle="点击选择在建项目后自动回填项目基础信息"
      :status="sectionStatus['section-project']"
    >
      <ForeignOperFormFields
        :form="form"
        :is-form-edit="isFormEdit"
        @select-project="openProjectSelect"
        @update-field="onFieldUpdate"
      />
    </FlowSection>

    <BuildProjectSelectModal
      v-model:visible="projectSelectVisible"
      :flag="3"
      @confirm="handleProjectConfirm"
      @cancel="handleProjectCancel"
    />
  </FlowShell>
</template>
