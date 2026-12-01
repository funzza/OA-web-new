<script setup lang="ts">
/**
 * 劳务分包合同流程主视图（/flow/LaborSubcontract，任务卡 T-0100）
 * 对照旧前端：D:\hf-project\oa\frontend\src\views\flow\form\contract_generate\LaborSubcontract.vue（3,043 行）
 * 对照后端：LaborSubcontractController.java、ContractLaborsubServiceImpl.java、ContractGenerateController.java
 *
 * 基于 ContractFlowSessionGuard + FlowShell 装配 7 大结构化合同章节子组件、工程项目选单弹窗与 Word 合同安全导出按钮。
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import OaBuildProjectSelectDialog from '@/components/project/OaBuildProjectSelectDialog.vue'
import FlowShell from '@/flow/components/FlowShell.vue'
import { ContractFlowSessionGuard } from '../components/shared'
import {
  LaborSubcontractAttachmentSection,
  LaborSubcontractBaseSection,
  LaborSubcontractManagementSection,
  LaborSubcontractPartiesSection,
  LaborSubcontractPriceSection,
  LaborSubcontractSchedulesSection,
  LaborSubcontractSettlementSection
} from '../components/labor-subcontract'
import { useLaborSubcontractForm } from '../composables/useLaborSubcontractForm'

const route = useRoute()
const {
  form,
  opinion,
  switchType,
  showProjectModal,
  selectedProjectId,
  flowFinishState,
  fieldErrors,
  sections,
  sectionStatus,
  saveHint,
  defaultWfTitle,
  zdhtzjCn,
  lybzjAmount,
  flowState,
  isFormEdit,
  flowActions,
  detailLoadState,
  isDetailConfirmed,
  actionController,
  formSessionKey,
  wordExporting,
  handleFormUpdate,
  handleAttachesUpdate,
  openProjectModal,
  handleProjectModalVisibleChange,
  handleProjectModalCancel,
  handleProjectSelected,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleBackDirectSuccess,
  handleConfirmDealMan,
  handleCancelDealMan,
  handleSelDealManVisibleChange,
  handleBackDialogVisibleChange,
  handleRelaProcDialogVisibleChange,
  handleRecall,
  handleCancel,
  handleExportWord,
  handlePrint
} = useLaborSubcontractForm()

const procInstIdProp = computed(() =>
  typeof route.query.procInstId === 'string' ? route.query.procInstId : ''
)
const taskIdProp = computed(() =>
  typeof route.query.taskId === 'string' ? route.query.taskId : ''
)

defineExpose({
  form,
  opinion,
  flowFinishState,
  detailLoadState,
  isDetailConfirmed,
  fieldErrors,
  formSessionKey,
  wordExporting,
  flowState,
  flowActions,
  actionController,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handleExportWord
})
</script>

<template>
  <ContractFlowSessionGuard
    v-slot="{ boundSession }"
    :key="formSessionKey"
    :session-key="formSessionKey"
  >
    <FlowShell
      v-model:opinion="opinion"
      v-model:switch-type="switchType"
      :show-back-dialog="actionController.backDirectVisible.value"
      :show-sel-deal-man-dialog="actionController.selDealManVisible.value"
      :show-rela-proc-dialog="actionController.relaProcVisible.value"
      title="劳务分包合同"
      eyebrow="CONTRACT MANAGEMENT · 合同编辑"
      :state="flowState"
      :actions="flowActions"
      :sections="sections"
      :section-status="sectionStatus"
      :save-hint="saveHint"
      :wf-inst-id="form.wfInstId"
      :wf-id="form.wfId"
      :project-id="selectedProjectId"
      :proc-inst-id="procInstIdProp"
      :task-id="taskIdProp"
      :submitting="actionController.submitting.value"
      @update:show-back-dialog="(val) => handleBackDialogVisibleChange(val, boundSession)"
      @update:show-sel-deal-man-dialog="(val) => handleSelDealManVisibleChange(val, boundSession)"
      @update:show-rela-proc-dialog="(val) => handleRelaProcDialogVisibleChange(val, boundSession)"
      @back-success="() => handleBackDirectSuccess(boundSession)"
      @confirm-deal-man="(staff) => handleConfirmDealMan(staff, boundSession)"
      @cancel-deal-man="() => handleCancelDealMan(boundSession)"
      @save="handleSave"
      @submit="handleSubmit"
      @finish-proc="handleFinishProc"
      @back-direct="handleBackDirect"
      @recall="handleRecall"
      @cancel="handleCancel"
      @print="handlePrint"
    >
      <template #action-extra-left>
        <el-button
          type="primary"
          plain
          class="action-btn-export-word print-none"
          :loading="wordExporting"
          :disabled="wordExporting || !isDetailConfirmed"
          @click="handleExportWord"
        >
          {{ wordExporting ? '正在生成合同...' : '导出合同 Word' }}
        </el-button>
      </template>

      <!-- 章节 01：合同概况与工程内容 -->
      <LaborSubcontractBaseSection
        :form="form"
        :is-form-edit="isFormEdit"
        :default-wf-title="defaultWfTitle"
        :status="sectionStatus['section-base']"
        :field-errors="fieldErrors"
        @update-form="(patch) => handleFormUpdate(patch, boundSession)"
        @pick-project="() => openProjectModal(boundSession)"
      />

      <!-- 章节 02：工程数量、单价、合同总价与合同工期 -->
      <LaborSubcontractPriceSection
        :form="form"
        :is-form-edit="isFormEdit"
        :zdhtzj-cn="zdhtzjCn"
        :status="sectionStatus['section-price-period']"
        :field-errors="fieldErrors"
        @update-form="(patch) => handleFormUpdate(patch, boundSession)"
      />

      <!-- 章节 03：质量、进度、安全、人员与材料物资机械设备管理 -->
      <LaborSubcontractManagementSection
        :form="form"
        :is-form-edit="isFormEdit"
        :status="sectionStatus['section-management']"
        :field-errors="fieldErrors"
        @update-form="(patch) => handleFormUpdate(patch, boundSession)"
      />

      <!-- 章节 04：保证金、结算与支付及其他事项 -->
      <LaborSubcontractSettlementSection
        :form="form"
        :is-form-edit="isFormEdit"
        :lybzj-amount="lybzjAmount"
        :status="sectionStatus['section-deposit-settlement']"
        :field-errors="fieldErrors"
        @update-form="(patch) => handleFormUpdate(patch, boundSession)"
      />

      <!-- 章节 05：甲乙方法人信息 -->
      <LaborSubcontractPartiesSection
        :form="form"
        :is-form-edit="isFormEdit"
        :status="sectionStatus['section-parties']"
        :field-errors="fieldErrors"
        @update-form="(patch) => handleFormUpdate(patch, boundSession)"
      />

      <!-- 章节 06：合同附表抬头与五项动态业务清单 -->
      <LaborSubcontractSchedulesSection
        :form="form"
        :is-form-edit="isFormEdit"
        :status="sectionStatus['section-schedules']"
        :field-errors="fieldErrors"
        @update-form="(patch) => handleFormUpdate(patch, boundSession)"
      />

      <!-- 章节 07：合同附件（内置代际守卫 + 受保护预览/下载） -->
      <LaborSubcontractAttachmentSection
        :model-value="form.attaches"
        :is-form-edit="isFormEdit"
        :session-key="formSessionKey"
        :status="sectionStatus['section-attachments']"
        @update:model-value="(list) => handleAttachesUpdate(list, boundSession)"
      />
    </FlowShell>

    <!-- 在建项目选单弹窗（复用平台公共底座，严格 append-to-body，纳管会话隔离） -->
    <OaBuildProjectSelectDialog
      :visible="showProjectModal"
      :flag="1"
      :selected-project-id="selectedProjectId"
      @update:visible="(val) => handleProjectModalVisibleChange(val, boundSession)"
      @confirm="(project) => handleProjectSelected(project, boundSession)"
      @cancel="() => handleProjectModalCancel(boundSession)"
    />
  </ContractFlowSessionGuard>
</template>

<style scoped lang="scss">
.action-btn-export-word {
  min-height: var(--nav-item-min-height);
  padding-inline: var(--nav-item-pad-x);
  border-radius: var(--radius-button);
}

@media print {
  .print-none {
    display: none !important;
  }
}
</style>
