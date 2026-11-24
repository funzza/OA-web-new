<script setup lang="ts">
/**
 * 工程项目请款申请流程视图组件
 * 对照旧前端 ProjectFundsApply.vue（1037 行，基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 单份字段定义驱动 6 状态多态（D15）；附件按 attachType 字典分组上传
 */
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { Plus } from '@element-plus/icons-vue'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import ProjectFundsAttachPanel from '../components/project-funds/ProjectFundsAttachPanel.vue'
import ProjectPickerField from '../components/project-funds/ProjectPickerField.vue'
import BuildProjectSelectModal from '../components/shared/BuildProjectSelectModal.vue'
import WanAmountTipDialog from '../components/shared/WanAmountTipDialog.vue'
import type { FlowFieldSchema } from '@/flow/types'
import { formatDateText, setFormField } from '../utils/projectBidPure'
import { useProjectFundsForm } from '../composables/useProjectFundsForm'
import { computeProjectFundsProgress, formatDisplayWfTitle } from '../composables/fundsCertProgress'

const route = useRoute()
const {
  form,
  attachs,
  attachTypeList,
  selAttaList,
  opinion,
  switchType,
  entName,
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
} = useProjectFundsForm()

const { visible: wanAmountVisible, confirm: confirmWanAmount } = wanPrompt
const attachPanelRef = ref<InstanceType<typeof ProjectFundsAttachPanel> | null>(null)

const progress = computed(() =>
  computeProjectFundsProgress({
    form,
    attachCount: attachs.value.length,
    state: flowState.value
  })
)
const sectionStatus = computed(() => progress.value.sectionStatus)
const saveHint = computed(() => progress.value.saveHint)

function openAttachTypeDialog() {
  attachPanelRef.value?.openTypeDialog()
}

/** FlowFieldGrid 字段变更：直接写回响应式表单（旧 formatField 的 field.value = value） */
function handleFieldChange(key: string, value: unknown) {
  setFormField(form, key, value)
}

const baseFields = computed<FlowFieldSchema[]>(() => [
  { key: 'wfTitle', label: '流程标题', readonly: true, span: 2, slotName: 'field-wfTitle' },
  { key: 'applyManName', label: '申请人', readonly: true },
  { key: 'applyDate', label: '请款日期', readonly: true }
])

const projectFields = computed<FlowFieldSchema[]>(() => [
  { key: 'projectName', label: '项目名称', required: true, slotName: 'field-projectName' },
  { key: 'bidDate', label: '中标日期', readonly: true, slotName: 'field-bidDate' },
  { key: 'contractPeriod', label: '合同工期', required: true },
  { key: 'fundManName', label: '请款人', required: true, maxlength: 30 }
])

const paymentFields = computed<FlowFieldSchema[]>(() => [
  { key: 'oldPrice', label: '原合同价格(万元)', type: 'number', required: true },
  { key: 'newPrice', label: '现变更后总价(万元)', type: 'number', required: true },
  { key: 'fundName', label: '本次业主支付款项名称', required: true, maxlength: 30 },
  { key: 'currPay', label: '本次业主支付金额(万元)', type: 'number', required: true }
])

const manFeeFields = computed<FlowFieldSchema[]>(() => [
  { key: 'totalCurrPay', label: '本次末累计支付额(万元)', type: 'number', required: true },
  {
    key: 'lastTotalPay',
    label: '上次末公司审批后累计支付额(万元)',
    type: 'number',
    required: true
  },
  { key: 'rate', label: '公司费率', type: 'number', required: true },
  { key: 'manFee', label: '暂定管理费总额(万元)', type: 'number', required: true },
  { key: 'totalManFee', label: '累计已收管理费(万元)', type: 'number', required: true }
])

const accountFields = computed<FlowFieldSchema[]>(() => [
  { key: 'accountName', label: '项目账户名称', required: true, maxlength: 30 },
  { key: 'relaPhone', label: '联系电话', required: true, maxlength: 11 },
  { key: 'bankAddr', label: '开户银行地址', required: true, maxlength: 30 },
  { key: 'bankAccount', label: '银行账号', required: true, maxlength: 30 },
  {
    key: 'feePayMethod',
    label: '管理费缴纳方式规定',
    type: 'textarea',
    span: 2,
    required: true,
    rows: 3
  },
  {
    key: 'useDesc',
    label: '本次款项用途说明',
    type: 'textarea',
    span: 2,
    required: true,
    maxlength: 256
  }
])

defineExpose({ form, attachs })
</script>

<template>
  <div class="project-funds-apply-view">
    <FlowShell
      v-model:opinion="opinion"
      v-model:switch-type="switchType"
      :title="entName ? `${entName} 工程项目请款申请` : '工程项目请款申请'"
      eyebrow="PROJECT FUNDS"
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

      <!-- 区块 02: 项目信息 -->
      <FlowSection
        id="section-project"
        number="02"
        title="项目信息"
        subtitle="选择项目并填写中标与合同信息"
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
          <!-- 中标日期：选单回填原值，展示侧规范化为 yyyy-MM-dd（载荷仍发原值） -->
          <template #field-bidDate-readonly>
            <span>{{ formatDateText(form.bidDate) || '—' }}</span>
          </template>
        </FlowFieldGrid>
      </FlowSection>

      <!-- 区块 03: 合同与本次款项 -->
      <FlowSection
        id="section-payment"
        number="03"
        title="合同与本次款项"
        subtitle="合同价格与本次业主支付款项"
        :status="sectionStatus['section-payment']"
      >
        <FlowFieldGrid
          :model-value="form"
          :fields="paymentFields"
          :is-form-edit="isFormEdit"
          @change="handleFieldChange"
        />
      </FlowSection>

      <!-- 区块 04: 累计与管理费 -->
      <FlowSection
        id="section-manfee"
        number="04"
        title="累计与管理费"
        subtitle="累计支付额、公司费率与管理费"
        :status="sectionStatus['section-manfee']"
      >
        <FlowFieldGrid
          :model-value="form"
          :fields="manFeeFields"
          :is-form-edit="isFormEdit"
          @change="handleFieldChange"
        />
      </FlowSection>

      <!-- 区块 05: 账户与说明 -->
      <FlowSection
        id="section-account"
        number="05"
        title="账户与说明"
        subtitle="项目账户、缴纳方式与款项用途"
        :status="sectionStatus['section-account']"
      >
        <FlowFieldGrid
          :model-value="form"
          :fields="accountFields"
          :is-form-edit="isFormEdit"
          @change="handleFieldChange"
        />
      </FlowSection>

      <!-- 区块 06: 项目附件（按附件类型分组，旧 selAttaList 模式） -->
      <FlowSection
        id="section-attach"
        number="06"
        title="项目附件"
        subtitle="按附件类型分组上传与查看"
        :status="sectionStatus['section-attach']"
      >
        <template v-if="isFormEdit" #extra>
          <el-button
            type="primary"
            plain
            size="small"
            class="no-print"
            @click="openAttachTypeDialog"
          >
            <el-icon><Plus /></el-icon>
            <span>新增类型</span>
          </el-button>
        </template>
        <ProjectFundsAttachPanel
          ref="attachPanelRef"
          v-model="attachs"
          v-model:selected-types="selAttaList"
          :type-list="attachTypeList"
          :is-form-edit="isFormEdit"
        />
      </FlowSection>
    </FlowShell>

    <!-- 在建项目选择弹窗（旧 BuildModal，flag=4 工程请款） -->
    <BuildProjectSelectModal
      v-model:visible="showProjectModal"
      :flag="4"
      @confirm="handleProjectConfirm"
    />

    <!-- 万元单位金额五位数提示弹窗（旧 :261-283 共 6 处，按字段各自提示一次） -->
    <WanAmountTipDialog
      :visible="wanAmountVisible"
      unit="万元"
      @update:visible="(val) => (wanPrompt.visible.value = val)"
      @confirm="confirmWanAmount"
    />
  </div>
</template>
