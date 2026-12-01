<script setup lang="ts">
/**
 * 合同用章申报审批备案新版视图（/flow/contractcachetapplynew）
 * 承接新建流程“合同管理”下全部 8 类自营/合作合同流程，兼容驼峰路由 /flow/contractCachetApplyNew
 *
 * 对照旧前端：D:\hf-project\oa\frontend\src\views\flow\form\contract_manage\ContractCachetApplyNew.vue（1,728 行）
 * 对照后端：PccRecordController.java、StmPccRecordServiceImpl.java、ProjectContractController.java:240-245
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import type { FlowMetaStripItem } from '@/flow/types'
import { formatDisplayWfTitle } from '@/flow/utils/flowProgress'
import OaBuildProjectSelectDialog from '@/components/project/OaBuildProjectSelectDialog.vue'
import { ContractFlowSessionGuard, ContractSignAttachmentSection } from '../components/shared'
import ContractStatsCard from '../components/contract-cachet-new/ContractStatsCard.vue'
import ContractMaterialGroupDialog from '../components/contract-cachet-new/ContractMaterialGroupDialog.vue'
import ContractCachetNewFormBody from '../components/contract-cachet-new/ContractCachetNewFormBody.vue'
import { CONTRACT_CACHET_NEW_INSTRUCTIONS } from '../components/contract-cachet-new/contractCachetNewFormPure'
import { useContractCachetApplyNewForm } from '../composables/useContractCachetApplyNewForm'
import { hasNonEmptyValue } from '../utils/contractManagePure'

const route = useRoute()
const {
  form,
  attachs,
  signedAttachs,
  settingEnableStatus,
  opinion,
  switchType,
  showProjectModal,
  showMaterialDialog,
  showProjectContractStats,
  statsLoading,
  statsSummary,
  materielList,
  contractTypeOptions,
  showMaterialSelect,
  formEyebrow,
  formTitle,
  defaultWfTitle,
  flowState,
  isFormEdit,
  flowActions,
  flowIsFinishState,
  formSessionKey,
  actionController,
  canShowSignFlow,
  canShowFlowSignDetail,
  sections,
  sectionStatus,
  sectionPendingCounts,
  filledRequired,
  totalRequired,
  saveHint,
  handleFormUpdate,
  openProjectModal,
  handleProjectSelected,
  openMaterialDialog,
  handleMaterialPicked,
  handleOpenRelatedFlow,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleAcknowledge,
  handleConfirmDealMan,
  handleCancelDealMan,
  handleSelDealManVisibleChange,
  handleBackDialogVisibleChange,
  handleRelaProcDialogVisibleChange,
  handleBackDirect,
  handleBackDirectSuccess,
  handleRecall,
  handleCancel,
  handlePrint
} = useContractCachetApplyNewForm()

const procInstIdProp = computed(() =>
  typeof route.query.procInstId === 'string' ? route.query.procInstId : ''
)
const taskIdProp = computed(() =>
  typeof route.query.taskId === 'string' ? route.query.taskId : ''
)

const metaItems = computed<FlowMetaStripItem[]>(() => [
  {
    label: '流程标题',
    value: formatDisplayWfTitle(
      isFormEdit.value ? defaultWfTitle.value : form.wfTitle || defaultWfTitle.value,
      ''
    )
  },
  { label: '所属单位', value: form.entName },
  { label: '报审日期', value: form.recDate }
])

defineExpose({
  form,
  attachs,
  signedAttachs,
  statsSummary,
  settingEnableStatus,
  formSessionKey,
  flowState,
  flowActions,
  flowIsFinishState,
  actionController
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
      :title="formTitle"
      :eyebrow="formEyebrow"
      :meta-items="metaItems"
      :state="flowState"
      :actions="flowActions"
      :sections="sections"
      :section-status="sectionStatus"
      :section-pending-counts="sectionPendingCounts"
      :filled-required="filledRequired"
      :total-required="totalRequired"
      :save-hint="saveHint"
      :wf-inst-id="form.wfInstId"
      :wf-id="form.wfId"
      :project-id="form.projectId"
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
      <!-- 已审/待审合同统计展示条（选中关联项目后加载展示） -->
      <ContractStatsCard
        v-if="showProjectContractStats && String(form.isProject) === '1'"
        :stats="statsSummary"
        :project-price="form.projectPrice"
        :loading="statsLoading"
        :can-open-material="hasNonEmptyValue(form.projectId)"
        @open-material-dialog="openMaterialDialog"
      />

      <!-- 区块 01～03：单份定义驱动编辑/只读/打印多态 -->
      <ContractCachetNewFormBody
        :form="form"
        :is-form-edit="isFormEdit"
        :default-wf-title="defaultWfTitle"
        :section-status="sectionStatus"
        :section-pending-counts="sectionPendingCounts"
        :contract-type-options="contractTypeOptions"
        :show-material-select="showMaterialSelect"
        :materiel-list="materielList"
        @update-form="handleFormUpdate"
        @pick-project="openProjectModal"
        @open-material-dialog="openMaterialDialog"
      />

      <!-- 区块 04：附件与电子签章区域（消费 Slice A 共享组件） -->
      <FlowSection
        id="section-attach"
        number="04"
        title="附件与电子签章"
        subtitle="上传、我方用印与签章进度"
        :status="sectionStatus['section-attach']"
        :pending-count="sectionPendingCounts['section-attach']"
      >
        <ContractSignAttachmentSection
          v-model="attachs"
          :session-key="formSessionKey"
          :is-form-edit="isFormEdit"
          :setting-enable-status="settingEnableStatus"
          :signatory="form.signatory"
          :can-show-sign-flow="canShowSignFlow"
          :can-show-flow-sign-detail="canShowFlowSignDetail"
          :wf-inst-id="form.wfInstId"
          :signed-attachs="signedAttachs"
          :show-signed-section="true"
          signed-section-title="已签章附件"
          @open-flow="handleOpenRelatedFlow"
        />
      </FlowSection>

      <!-- 审批态快捷「知晓」按钮（旧 ContractCachetApplyNew.vue:22 onFinishProc(1)） -->
      <template #action-extra>
        <el-button
          v-if="!flowState.isH && flowState.isOprate"
          class="action-btn-acknowledge"
          :disabled="actionController.submitting.value"
          @click="handleAcknowledge"
        >
          知晓
        </el-button>
      </template>

      <!-- 用表说明（旧 ContractCachetApplyNew.vue:469-473 五条固定文案） -->
      <template #instructions>
        <div class="cachet-new-instructions">
          <h4>用表说明：</h4>
          <ol>
            <li v-for="(item, index) in CONTRACT_CACHET_NEW_INSTRUCTIONS" :key="index">
              {{ item }}
            </li>
          </ol>
        </div>
      </template>
    </FlowShell>
  </ContractFlowSessionGuard>

  <!-- 工程项目选择弹窗（复用平台公共底座，对应旧 BuildModal flag=1） -->
  <OaBuildProjectSelectDialog
    v-model:visible="showProjectModal"
    :flag="1"
    :selected-project-id="form.projectId"
    @confirm="handleProjectSelected"
    @cancel="showProjectModal = false"
  />

  <!-- 材料清单归总弹窗（/billOfCostExcel/billOfMaterialGroup） -->
  <ContractMaterialGroupDialog
    v-model:visible="showMaterialDialog"
    :project-id="form.projectId"
    :selectable="isFormEdit && showMaterialSelect"
    @select="handleMaterialPicked"
  />
</template>

<style scoped lang="scss">
.cachet-new-instructions {
  font-size: var(--font-size-small);
  color: var(--form-instructions-text);
  line-height: 1.8;

  h4 {
    margin: 0 0 6px;
    font-size: var(--font-size-base);
    color: var(--form-instructions-title);
    font-weight: 600;
  }

  ol {
    margin: 0;
    padding-left: 18px;

    li {
      margin-bottom: 4px;
    }
  }
}
</style>
