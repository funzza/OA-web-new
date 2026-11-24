<script setup lang="ts">
/**
 * 项目开销续户申请流程视图组件
 * 对照旧前端：AccountBusi.vue（963 行）
 * 路由：/flow/accountbusi（meta.skipMenuAuth=true，标题「项目开销续户申请」）
 */

import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import BuildProjectSelectModal from '../components/shared/BuildProjectSelectModal.vue'
import WanAmountTipDialog from '../components/shared/WanAmountTipDialog.vue'
import AccountBusiFormFields from '../components/cert-progress/AccountBusiFormFields.vue'
import { useAccountBusiForm } from '../composables/useAccountBusiForm'
import { computeAccountBusiProgress, formatDisplayWfTitle } from '../composables/fundsCertProgress'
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
  accountDatumOptions,
  openTypeOptions,
  accoutTypeOptions,
  wanAmount,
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
} = useAccountBusiForm()

function onFieldUpdate(key: string, value: unknown) {
  setFormField(form, key, value)
}

const progress = computed(() =>
  computeAccountBusiProgress({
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

defineExpose({ form, projectSelectVisible })
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    title="项目开销续户申请"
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
      id="section-busi"
      number="02"
      title="开销续户信息"
      subtitle="选择在建项目并填写开户/销户类型与所需资料"
      :status="sectionStatus['section-busi']"
    >
      <AccountBusiFormFields
        :form="form"
        :is-form-edit="isFormEdit"
        :account-datum-options="accountDatumOptions"
        :open-type-options="openTypeOptions"
        :accout-type-options="accoutTypeOptions"
        @select-project="openProjectSelect"
        @update-field="onFieldUpdate"
      />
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
      :flag="6"
      @confirm="handleProjectConfirm"
      @cancel="handleProjectCancel"
    />

    <WanAmountTipDialog
      :visible="wanAmount.visible.value"
      @update:visible="(val) => (wanAmount.visible.value = val)"
      @confirm="wanAmount.confirm"
    />
  </FlowShell>
</template>
