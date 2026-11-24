<script setup lang="ts">
/**
 * 工程款支付申请流程视图组件
 * 对照旧前端 ProjectPayApply.vue（932 行，基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 单份字段定义驱动 6 状态多态（D15），桌面端与手机 H5 自适应
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import BuildProjectSelectModal from '../components/shared/BuildProjectSelectModal.vue'
import WanAmountTipDialog from '../components/shared/WanAmountTipDialog.vue'
import ProjectPickerField from '../components/project-funds/ProjectPickerField.vue'
import type { FlowFieldSchema } from '@/flow/types'
import { setFormField } from '../utils/projectBidPure'
import { useProjectPayForm } from '../composables/useProjectPayForm'
import { computeProjectPayProgress, formatDisplayWfTitle } from '../composables/fundsCertProgress'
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
  defaultWfTitle,
  showProjectModal,
  openProjectModal,
  handleProjectConfirm,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useProjectPayForm()

// 模板中直接使用解构出的顶层 ref（自动解包）
const { visible: wanAmountVisible, confirm: confirmWanAmount } = wanPrompt

const progress = computed(() =>
  computeProjectPayProgress({
    form,
    attachCount: attachs.value.length,
    state: flowState.value
  })
)
const sectionStatus = computed(() => progress.value.sectionStatus)
const saveHint = computed(() => progress.value.saveHint)

/** FlowFieldGrid 字段变更：直接写回响应式表单（旧 formatField 的 field.value = value） */
function handleFieldChange(key: string, value: unknown) {
  setFormField(form, key, value)
}

const baseFields = computed<FlowFieldSchema[]>(() => [
  { key: 'wfTitle', label: '流程标题', readonly: true, span: 2, slotName: 'field-wfTitle' },
  { key: 'applyManName', label: '请款人', readonly: true },
  { key: 'applyDate', label: '请款日期', readonly: true }
])

const projectFields = computed<FlowFieldSchema[]>(() => [
  { key: 'projectName', label: '项目名称', required: true, slotName: 'field-projectName' },
  { key: 'projectCode', label: '项目编号', readonly: true },
  { key: 'oldPrice', label: '原合同价格(万元)', type: 'number', required: true },
  { key: 'newPrice', label: '现变更后总价(万元)', type: 'number', required: true },
  { key: 'nature', label: '本期来款性质', required: true, maxlength: 30 },
  { key: 'currRec', label: '本期到款金额(万元)', type: 'number', required: true },
  { key: 'currPay', label: '本期支付金额(万元)', type: 'number', required: true }
])

const summaryFields = computed<FlowFieldSchema[]>(() => [
  { key: 'totalPreRec', label: '上期末累计到款额(万元)', type: 'number' },
  { key: 'totalPrePay', label: '上期末累计支付额(万元)', type: 'number' },
  { key: 'totalCurrRec', label: '本期末累计到款额(万元)', type: 'number' },
  { key: 'totalCurrPay', label: '本期末累计支付额(万元)', type: 'number' },
  {
    key: 'useDesc',
    label: '本期来款用途明细',
    type: 'textarea',
    span: 2,
    required: true,
    maxlength: 1024,
    rows: 3
  }
])

const accountFields = computed<FlowFieldSchema[]>(() => [
  { key: 'accountName', label: '项目账户名称', required: true, maxlength: 30 },
  { key: 'relaPhone', label: '联系电话', maxlength: 11 },
  { key: 'bankAddr', label: '开户银行地址', required: true, maxlength: 30 },
  { key: 'bankAccount', label: '银行账号', required: true, maxlength: 30 }
])

defineExpose({ form })
</script>

<template>
  <div class="project-pay-apply-view">
    <FlowShell
      v-model:opinion="opinion"
      v-model:switch-type="switchType"
      title="工程款支付申请"
      eyebrow="PROJECT PAYMENT"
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
        subtitle="流程标题与请款人信息"
        :status="sectionStatus['section-base']"
      >
        <FlowFieldGrid
          :model-value="form"
          :fields="baseFields"
          :is-form-edit="isFormEdit"
          @change="handleFieldChange"
        >
          <template #field-wfTitle-readonly>
            <span>{{ formatDisplayWfTitle(form.wfTitle || defaultWfTitle) }}</span>
          </template>
        </FlowFieldGrid>
      </FlowSection>

      <!-- 区块 02: 项目与本期款项 -->
      <FlowSection
        id="section-project"
        number="02"
        title="项目与本期款项"
        subtitle="选择项目并填写本期到款与支付金额"
        :status="sectionStatus['section-project']"
      >
        <FlowFieldGrid
          :model-value="form"
          :fields="projectFields"
          :is-form-edit="isFormEdit"
          @change="handleFieldChange"
        >
          <!-- 项目名称：编辑态点击弹出在建项目选单（旧 doSelectProject） -->
          <template #field-projectName>
            <ProjectPickerField
              :model-value="form.projectName"
              placeholder="点击选择项目"
              @pick="openProjectModal"
            />
          </template>
          <template #field-projectName-readonly>
            <span>{{ form.projectName || '—' }}</span>
          </template>
        </FlowFieldGrid>
      </FlowSection>

      <!-- 区块 03: 累计与用途 -->
      <FlowSection
        id="section-summary"
        number="03"
        title="累计与用途"
        subtitle="上期末与本期末累计额、来款用途明细"
        :status="sectionStatus['section-summary']"
      >
        <FlowFieldGrid
          :model-value="form"
          :fields="summaryFields"
          :is-form-edit="isFormEdit"
          @change="handleFieldChange"
        />
      </FlowSection>

      <!-- 区块 04: 收款账户 -->
      <FlowSection
        id="section-account"
        number="04"
        title="收款账户"
        subtitle="项目账户名称与银行账号信息"
        :status="sectionStatus['section-account']"
      >
        <FlowFieldGrid
          :model-value="form"
          :fields="accountFields"
          :is-form-edit="isFormEdit"
          @change="handleFieldChange"
        />
      </FlowSection>

      <!-- 区块 05: 附件区域 -->
      <FlowSection
        id="section-attach"
        number="05"
        title="附件区域"
        subtitle="相关证明材料上传与查看"
        :status="sectionStatus['section-attach']"
      >
        <OaAttachmentUpload v-model="attachs" :readonly="!isFormEdit" />
      </FlowSection>
    </FlowShell>

    <!-- 在建项目选择弹窗（旧 BuildModal，flag=2 工程款支付） -->
    <BuildProjectSelectModal
      v-model:visible="showProjectModal"
      :flag="2"
      @confirm="handleProjectConfirm"
    />

    <!-- 万元单位金额五位数提示弹窗（旧 :228-258 共 8 处，按字段各自提示一次） -->
    <WanAmountTipDialog
      :visible="wanAmountVisible"
      unit="万元"
      @update:visible="(val) => (wanPrompt.visible.value = val)"
      @confirm="confirmWanAmount"
    />
  </div>
</template>
