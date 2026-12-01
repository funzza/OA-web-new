<script setup lang="ts">
/**
 * 合同变更流程视图（/flow/AlterationOfContract，任务卡 T-0099）
 * 对照旧前端：AlterationOfContract.vue（1,013 行）
 * 基于 src/flow/ 统一三页签外壳与六状态机驱动单份模板多态渲染，
 * 复用 OaBuildProjectSelectDialog、ContractChangeSelectDialog 与共享电子签章附件区。
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import type { FlowMetaStripItem } from '@/flow/types'
import { formatDisplayWfTitle } from '@/flow/utils/flowProgress'
import OaBuildProjectSelectDialog from '@/components/project/OaBuildProjectSelectDialog.vue'
import { getChangeCategoryLabel } from '../utils/contractManagePure'
import {
  ContractFlowSessionGuard,
  ContractReadonlyAttachList,
  ContractSignAttachmentSection
} from '../components/shared'
import AlterationPickerInput from '../components/contract-alteration/AlterationPickerInput.vue'
import ContractChangeSelectDialog from '../components/contract-alteration/ContractChangeSelectDialog.vue'
import {
  CONTRACT_ALTERATION_INSTRUCTIONS,
  buildAlterationBaseFields,
  buildAlterationDetailFields,
  useAlterationOfContractForm,
  type AlterationOfContractFormData
} from '../composables/useAlterationOfContractForm'

const route = useRoute()
const {
  form,
  attachs,
  originalContractFileList,
  signedFileList,
  opinion,
  switchType,
  settingEnableStatus,
  showProjectModal,
  showContractModal,
  formSessionKey,
  sections,
  sectionStatus,
  sectionPendingCounts,
  filledRequired,
  totalRequired,
  basePendingCount,
  detailPendingCount,
  saveHint,
  defaultWfTitle,
  flowState,
  isFormEdit,
  flowActions,
  canShowSignFlow,
  actionController,
  openProjectModal,
  handleProjectSelected,
  openContractModal,
  handleContractSelected,
  handleSignatoryBlurOrInput,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleAcknowledge,
  handleBackDirect,
  handleBackDirectSuccess,
  handleConfirmDealMan,
  handleCancelDealMan,
  handleSelDealManVisibleChange,
  handleBackDialogVisibleChange,
  handleRelaProcDialogVisibleChange,
  handleRecall,
  handleCancel,
  handlePrint,
  handleOpenRelatedFlow
} = useAlterationOfContractForm()

const baseFields = buildAlterationBaseFields()
const detailFields = computed(() => buildAlterationDetailFields(form.changeCategory))

const displayCategoryName = computed(
  () => getChangeCategoryLabel(form.changeCategory) || form.changeCategoryName || '—'
)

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
  { label: '申请人', value: form.applyManName }
])

function handleFormUpdate(next: Partial<AlterationOfContractFormData>) {
  Object.assign(form, next)
}

defineExpose({
  form,
  attachs,
  originalContractFileList,
  signedFileList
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
      title="合同变更"
      eyebrow="合同管理 · 合同变更"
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
      @back-success="handleBackDirectSuccess(boundSession)"
      @confirm-deal-man="(staff) => handleConfirmDealMan(staff, boundSession)"
      @cancel-deal-man="handleCancelDealMan(boundSession)"
      @save="handleSave"
      @submit="handleSubmit"
      @finish-proc="handleFinishProc"
      @back-direct="handleBackDirect"
      @recall="handleRecall"
      @cancel="handleCancel"
      @print="handlePrint"
    >
      <template #action-extra>
        <el-button
          v-if="flowActions.showFinishProc"
          class="ack-btn"
          :disabled="actionController.submitting.value"
          @click="handleAcknowledge"
        >
          知晓
        </el-button>
      </template>

      <!-- 区块 01: 流程与合同信息 -->
      <FlowSection
        id="section-base"
        number="01"
        title="流程与合同信息"
        subtitle="项目、合同与变更类别"
        :status="sectionStatus['section-base']"
        :pending-count="basePendingCount"
      >
        <FlowFieldGrid
          :model-value="form"
          :fields="baseFields"
          :is-form-edit="isFormEdit"
          @update:model-value="handleFormUpdate"
        >
          <template #field-projectName>
            <AlterationPickerInput
              :model-value="form.projectName"
              placeholder="点击选择项目"
              button-text="选择项目"
              @pick="openProjectModal"
            />
          </template>
          <template #field-projectName-readonly>
            <span>{{ form.projectName || '—' }}</span>
          </template>

          <template #field-changeCategory-readonly>
            <span>{{ displayCategoryName }}</span>
          </template>

          <template #field-contractName>
            <AlterationPickerInput
              :model-value="form.contractName"
              placeholder="请先选择项目，再点击选择变更合同"
              button-text="选择合同"
              @pick="openContractModal"
            />
          </template>
          <template #field-contractName-readonly>
            <span>{{ form.contractName || '—' }}</span>
          </template>
        </FlowFieldGrid>
      </FlowSection>

      <!-- 区块 02: 金额与签约方信息 -->
      <FlowSection
        id="section-detail"
        number="02"
        title="金额与签约方信息"
        subtitle="变更金额、签约方及说明"
        :status="sectionStatus['section-detail']"
        :pending-count="detailPendingCount"
      >
        <FlowFieldGrid
          :model-value="form"
          :fields="detailFields"
          :is-form-edit="isFormEdit"
          @update:model-value="handleFormUpdate"
        >
          <template #field-signatory>
            <el-input
              :model-value="form.signatory"
              maxlength="100"
              placeholder="如签章对象为个人，请保持此字段为空"
              @input="handleSignatoryBlurOrInput"
              @change="handleSignatoryBlurOrInput"
            />
          </template>
          <template #field-signatory-readonly>
            <span>{{ form.signatory || '—' }}</span>
          </template>
        </FlowFieldGrid>
      </FlowSection>

      <!-- 区块 03: 原合同附件 -->
      <FlowSection
        id="section-original-files"
        number="03"
        title="原合同附件"
        subtitle="原合同附件与原已签章合同附件"
        :status="sectionStatus['section-original-files']"
      >
        <div class="original-files-group">
          <div class="file-subgroup">
            <div class="subgroup-title">原合同附件</div>
            <ContractReadonlyAttachList
              :files="originalContractFileList"
              empty-text="暂无原合同附件"
            />
          </div>
          <div class="file-subgroup">
            <div class="subgroup-title">原已签章合同附件</div>
            <ContractReadonlyAttachList :files="signedFileList" empty-text="暂无原已签章合同附件" />
          </div>
        </div>
      </FlowSection>

      <!-- 区块 04: 变更附件与电子签章 -->
      <FlowSection
        id="section-attach"
        number="04"
        title="变更附件与用印"
        subtitle="上传变更协议附件及电子签章配置"
        :status="sectionStatus['section-attach']"
      >
        <ContractSignAttachmentSection
          v-model="attachs"
          :is-form-edit="isFormEdit"
          :setting-enable-status="settingEnableStatus"
          :signatory="form.signatory"
          :can-show-sign-flow="canShowSignFlow"
          :wf-inst-id="form.wfInstId"
          :session-key="formSessionKey"
          @open-flow="handleOpenRelatedFlow"
        />
      </FlowSection>

      <!-- 填表说明 -->
      <template #instructions>
        <div class="alteration-instructions">
          <h4>填表说明：</h4>
          <ul>
            <li v-for="(item, index) in CONTRACT_ALTERATION_INSTRUCTIONS" :key="index">
              {{ item }}
            </li>
          </ul>
        </div>
      </template>
    </FlowShell>
  </ContractFlowSessionGuard>

  <!-- 在建项目选单（旧 BuildModal flag=1） -->
  <OaBuildProjectSelectDialog
    v-model:visible="showProjectModal"
    :flag="1"
    query-mode="compact"
    second-column="projectCateName"
    :selected-project-id="form.projectId"
    @confirm="handleProjectSelected"
    @cancel="showProjectModal = false"
  />

  <!-- 变更合同选择分页弹窗（POST /busi/pccrecord/getAllContract） -->
  <ContractChangeSelectDialog
    v-model:visible="showContractModal"
    :project-id="form.projectId"
    :selected-contract-id="form.contractId"
    @confirm="handleContractSelected"
    @cancel="showContractModal = false"
  />
</template>

<style scoped lang="scss">
.original-files-group {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.file-subgroup {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.subgroup-title {
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
}

.alteration-instructions {
  font-size: var(--font-size-small);
  color: var(--form-instructions-text);
  line-height: 1.8;

  h4 {
    margin: 0 0 6px;
    font-size: var(--font-size-base);
    color: var(--form-instructions-title);
    font-weight: 600;
  }

  ul {
    margin: 0;
    padding-left: 18px;

    li {
      margin-bottom: 4px;
    }
  }
}
</style>
