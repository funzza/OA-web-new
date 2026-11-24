<script setup lang="ts">
/**
 * 项目保函开具申请流程视图组件
 * 对照旧前端 LetterOfGuaranteeApply.vue（1382 行，基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 单份字段定义驱动 6 状态多态（D15），桌面端与手机 H5 自适应
 * 布局分区：流程基础信息 / 项目信息 / 保函开具要素 / 保函费用 / 开具要求与备注 / 附件区域
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import BuildProjectSelectModal from '../components/shared/BuildProjectSelectModal.vue'
import WanAmountTipDialog from '../components/shared/WanAmountTipDialog.vue'
import GuaranteeProjectSection from '../components/bail-guarantee/GuaranteeProjectSection.vue'
import GuaranteeElementsSection from '../components/bail-guarantee/GuaranteeElementsSection.vue'
import GuaranteeFeeSection from '../components/bail-guarantee/GuaranteeFeeSection.vue'
import GuaranteeIssueSection from '../components/bail-guarantee/GuaranteeIssueSection.vue'
import type { FlowFieldSchema } from '@/flow/types'
import { GUARANTEE_INSTRUCTIONS } from '../utils/bailGuaranteePure'
import { useLetterOfGuaranteeForm } from '../composables/useLetterOfGuaranteeForm'
import {
  computeLetterOfGuaranteeProgress,
  formatDisplayWfTitle
} from '../composables/bidBailProgress'

const route = useRoute()
const {
  form,
  attachs,
  opinion,
  switchType,
  sections,
  flowState,
  isFormEdit,
  flowActions,
  actionController,
  wanPrompt,
  resolvedWfTitle,
  showProjectModal,
  openProjectModal,
  handleProjectConfirm,
  mergeFormUpdate,
  handleFieldChange,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useLetterOfGuaranteeForm()

const baseFields = computed<FlowFieldSchema[]>(() => [
  { key: 'wfTitle', label: '流程标题', readonly: true, span: 2 },
  { key: 'applyManName', label: '申请人', readonly: true },
  { key: 'applyDate', label: '申请日期', readonly: true }
])

const progress = computed(() =>
  computeLetterOfGuaranteeProgress({
    form,
    attachCount: attachs.value.length,
    state: flowState.value
  })
)

defineExpose({ form, attachs })
</script>

<template>
  <div class="letter-of-guarantee-apply-view">
    <FlowShell
      v-model:opinion="opinion"
      v-model:switch-type="switchType"
      title="项目保函开具申请"
      eyebrow="PROJECT GUARANTEE"
      :state="flowState"
      :actions="flowActions"
      :sections="sections"
      :section-status="progress.sectionStatus"
      :save-hint="progress.saveHint"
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
        subtitle="流程标题与申请人信息"
      >
        <FlowFieldGrid
          :model-value="form"
          :fields="baseFields"
          :is-form-edit="isFormEdit"
          @update:model-value="mergeFormUpdate"
        >
          <template #field-wfTitle-readonly>
            <span>{{ formatDisplayWfTitle(resolvedWfTitle) }}</span>
          </template>
        </FlowFieldGrid>
      </FlowSection>

      <!-- 区块 02: 项目信息 -->
      <GuaranteeProjectSection
        :form="form"
        :is-form-edit="isFormEdit"
        @update-form="mergeFormUpdate"
        @field-change="handleFieldChange"
        @select-project="openProjectModal"
      />

      <!-- 区块 03: 保函开具要素 -->
      <GuaranteeElementsSection
        :form="form"
        :is-form-edit="isFormEdit"
        @update-form="mergeFormUpdate"
        @field-change="handleFieldChange"
      />

      <!-- 区块 04: 保函费用 -->
      <GuaranteeFeeSection
        :form="form"
        :is-form-edit="isFormEdit"
        @update-form="mergeFormUpdate"
        @field-change="handleFieldChange"
      />

      <!-- 区块 05: 开具要求与备注 -->
      <GuaranteeIssueSection
        :form="form"
        :is-form-edit="isFormEdit"
        @update-form="mergeFormUpdate"
        @field-change="handleFieldChange"
      />

      <!-- 区块 06: 附件区域 -->
      <FlowSection
        id="section-attach"
        number="06"
        title="附件区域"
        subtitle="招标文件等保函开具资料上传与查看"
      >
        <OaAttachmentUpload v-model="attachs" :readonly="!isFormEdit" />
      </FlowSection>

      <!-- 侧栏填表说明（旧 :607-615） -->
      <template #instructions>
        <div class="guarantee-instructions">
          <ol>
            <li v-for="(item, idx) in GUARANTEE_INSTRUCTIONS" :key="idx">{{ item }}</li>
          </ol>
        </div>
      </template>
    </FlowShell>

    <!-- 在建项目选择弹窗（旧 LetterOfGuaranteeApply.vue:643 import BuildModal，模板标签名 project-modal，flag=2） -->
    <BuildProjectSelectModal
      v-model:visible="showProjectModal"
      :flag="2"
      @confirm="handleProjectConfirm"
      @cancel="showProjectModal = false"
    />

    <!-- 金额五位数提示弹窗（旧 :630-632，保函金额单位为元，阈值 1 亿元） -->
    <WanAmountTipDialog
      :visible="wanPrompt.visible.value"
      unit="元"
      @update:visible="(val) => (wanPrompt.visible.value = val)"
      @confirm="wanPrompt.confirm"
    />
  </div>
</template>

<style scoped lang="scss">
.guarantee-instructions {
  font-size: var(--font-size-small);
  color: var(--muted);
  line-height: 1.6;

  ol {
    margin: 0;
    padding-left: 18px;

    li {
      margin-bottom: 4px;
    }
  }
}
</style>
