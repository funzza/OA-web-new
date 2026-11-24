<script setup lang="ts">
/**
 * 自营项目月底资金使用计划申请流程视图组件
 * 对照旧前端 FinMonthPlan.vue（826 行，基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 单份字段定义驱动 6 状态多态（D15）；申请月度为 yyyy-MM 月份选择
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
import { useFinMonthPlanForm } from '../composables/useFinMonthPlanForm'
import { computeFinMonthPlanProgress, formatDisplayWfTitle } from '../composables/fundsCertProgress'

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
} = useFinMonthPlanForm()

const { visible: wanAmountVisible, confirm: confirmWanAmount } = wanPrompt

const progress = computed(() =>
  computeFinMonthPlanProgress({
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
  { key: 'applyManName', label: '申请人', readonly: true },
  { key: 'applyMonth', label: '申请月度', required: true, slotName: 'field-applyMonth' }
])

const projectFields = computed<FlowFieldSchema[]>(() => [
  { key: 'projectName', label: '项目名称', required: true, slotName: 'field-projectName' },
  { key: 'proContractPrice', label: '项目合同价(万元)', type: 'number', required: true },
  { key: 'proRealPrice', label: '项目实际完成产值(万元)', type: 'number', required: true },
  { key: 'meaOutput', label: '已计量产值(万元)', type: 'number', required: true }
])

const fundsFields = computed<FlowFieldSchema[]>(() => [
  {
    key: 'receivedMoney',
    label: '已收业主拔款（含除质保金以外的各类扣款，万元）',
    type: 'number',
    required: true
  },
  { key: 'monthPreValue', label: '本月预计产值(万元)', type: 'number', required: true },
  { key: 'monthPlanPay', label: '本月计划支出金额（万元)', type: 'number', required: true }
])

const reasonFields = computed<FlowFieldSchema[]>(() => [
  {
    key: 'deductMoney',
    label: '扣款金额（如有说明原因，没有可填无）',
    type: 'textarea',
    span: 2,
    required: true,
    rows: 1
  },
  {
    key: 'overContractPay',
    label: '超合同比例付款（如有“说明原因”，没有可填“无”）',
    type: 'textarea',
    span: 2,
    required: true,
    rows: 1
  },
  {
    key: 'lowContractPay',
    label: '低合同比例付款（如有“说明原因”，没有可填“无”）',
    type: 'textarea',
    span: 2,
    required: true,
    rows: 1
  },
  {
    key: 'otherReason',
    label: '其他需说明的（如代开发票的税金或费用等）',
    type: 'textarea',
    span: 2,
    required: true,
    rows: 3
  }
])

defineExpose({ form })
</script>

<template>
  <div class="fin-month-plan-view">
    <FlowShell
      v-model:opinion="opinion"
      v-model:switch-type="switchType"
      title="自营项目月底资金使用计划申请表"
      eyebrow="MONTHLY FUNDS PLAN"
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
        subtitle="流程标题、申请人与申请月度"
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
          <!-- 申请月度：编辑态月份选择器，只读态纯文本（旧 vue-datepicker-local） -->
          <template #field-applyMonth>
            <el-date-picker
              v-model="form.applyMonth"
              type="month"
              value-format="YYYY-MM"
              placeholder="请选择申请月度"
              style="width: 100%"
            />
          </template>
          <template #field-applyMonth-readonly>
            <span>{{ form.applyMonth || '—' }}</span>
          </template>
        </FlowFieldGrid>
      </FlowSection>

      <!-- 区块 02: 项目信息 -->
      <FlowSection
        id="section-project"
        number="02"
        title="项目信息"
        subtitle="选择项目并填写合同与产值信息"
        :status="sectionStatus['section-project']"
      >
        <FlowFieldGrid
          :model-value="form"
          :fields="projectFields"
          :is-form-edit="isFormEdit"
          @change="handleFieldChange"
        >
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

      <!-- 区块 03: 资金与产值 -->
      <FlowSection
        id="section-funds"
        number="03"
        title="资金与产值"
        subtitle="已收拔款、本月预计产值与计划支出"
        :status="sectionStatus['section-funds']"
      >
        <FlowFieldGrid
          :model-value="form"
          :fields="fundsFields"
          :is-form-edit="isFormEdit"
          @change="handleFieldChange"
        />
      </FlowSection>

      <!-- 区块 04: 扣款与比例说明 -->
      <FlowSection
        id="section-reason"
        number="04"
        title="扣款与比例说明"
        subtitle="扣款金额与超低合同比例付款说明"
        :status="sectionStatus['section-reason']"
      >
        <FlowFieldGrid
          :model-value="form"
          :fields="reasonFields"
          :is-form-edit="isFormEdit"
          @change="handleFieldChange"
        />
      </FlowSection>

      <!-- 区块 05: 附件区域 -->
      <FlowSection
        id="section-attach"
        number="05"
        title="附件区域"
        subtitle="应包含以前月度已报的资金计划表（工作表）"
        :status="sectionStatus['section-attach']"
      >
        <OaAttachmentUpload v-model="attachs" :readonly="!isFormEdit" />
      </FlowSection>
    </FlowShell>

    <!-- 在建项目选择弹窗（旧 BuildModal，flag=2） -->
    <BuildProjectSelectModal
      v-model:visible="showProjectModal"
      :flag="2"
      @confirm="handleProjectConfirm"
    />

    <!-- 万元单位金额五位数提示弹窗（旧 :187-204 共 6 处，按字段各自提示一次） -->
    <WanAmountTipDialog
      :visible="wanAmountVisible"
      unit="万元"
      @update:visible="(val) => (wanPrompt.visible.value = val)"
      @confirm="confirmWanAmount"
    />
  </div>
</template>
