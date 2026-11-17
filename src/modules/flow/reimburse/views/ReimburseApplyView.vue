<template>
  <div class="reimburse-apply-view">
    <FlowShell
      v-model:opinion="opinion"
      v-model:switch-type="switchType"
      v-model:show-back-dialog="actionController.backDirectVisible.value"
      v-model:show-sel-deal-man-dialog="actionController.selDealManVisible.value"
      v-model:show-rela-proc-dialog="actionController.relaProcVisible.value"
      title="费用报销审批"
      eyebrow="FINANCE & REIMBURSEMENT"
      :state="flowState"
      :actions="shellActions"
      :sections="sections"
      :wf-inst-id="form.wfInstId"
      :wf-id="form.wfId"
      :proc-inst-id="route.query.procInstId as string"
      :task-id="route.query.taskId as string"
      :submitting="actionController.submitting.value"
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
      <template #action-extra>
        <el-button
          v-if="canUpdateAccount"
          type="danger"
          size="small"
          class="btn-update-account"
          @click="handleUpdateAccount"
        >
          更正账户信息
        </el-button>
      </template>

      <!-- 人工核验告警条 -->
      <div v-if="invoicesHook.manualVerificationRequired.value" class="manual-alert-banner">
        <span
          >当前报销单中含有
          {{ invoicesHook.manualVerificationInvoiceCount.value }}
          张需要人工核验的发票，请审批人重点核查！</span
        >
      </div>

      <!-- 流程标题与申请人信息 -->
      <FlowSection
        id="section-base"
        number="01"
        title="报销申请人信息"
        subtitle="申请人及所在部门基本信息"
      >
        <el-row :gutter="16" class="base-info-row">
          <el-col :xs="24" :sm="12">
            <div class="field-cell">
              <label class="field-label">流程标题</label>
              <el-input :model-value="defWfTitle || form.wfTitle" readonly />
            </div>
          </el-col>
          <el-col :xs="24" :sm="6">
            <div class="field-cell">
              <label class="field-label">申请人</label>
              <el-input :model-value="form.applyManName" readonly />
            </div>
          </el-col>
          <el-col :xs="24" :sm="6">
            <div class="field-cell">
              <label class="field-label">所在部门</label>
              <el-input :model-value="form.orgName" readonly />
            </div>
          </el-col>
        </el-row>
      </FlowSection>

      <!-- 区块 02: 收款与报销信息 -->
      <FlowSection
        id="section-payment"
        number="02"
        title="收款与报销基础信息"
        subtitle="归属单位、收款账户与项目关联"
      >
        <PaymentInfoSection
          :form="form"
          :tax-numbers="taxNumbers"
          :bank-accounts="bankAccounts"
          :is-form-edit="flowState.isFormEdit"
          :can-update-account="canUpdateAccount"
          :is-cashier="isCashier"
          :is-submit-paper-documents="isSubmitPaperDocuments"
          :disable-on-select-taxpayer="invoicesHook.invoices.value.length > 0"
          :total-amount="calculateTotalAmount"
          @update-field="handleUpdateField"
          @select-project="showProjectModal = true"
          @select-bank-account="handleSelectBankAccount"
        />
      </FlowSection>

      <!-- 区块 03: 发票核验（仅编辑态） -->
      <FlowSection
        v-if="flowState.isFormEdit"
        id="section-invoices"
        number="03"
        title="发票上传与核验"
        subtitle="上传电子发票并进行实时 OCR 核验"
      >
        <InvoiceUploadSection
          :invoices="invoicesHook.invoices.value"
          :stats="invoicesHook.invoiceUploadStats.value"
          :is-form-edit="flowState.isFormEdit"
          @add-file="handleUploadInvoiceFile"
          @remove-invalid="invoicesHook.removeValidationFailureFil"
          @clear-all="invoicesHook.clearAllInvoices"
          @show-detail="invoicesHook.showDetail"
        />
      </FlowSection>

      <!-- 区块 04: 报销明细行 -->
      <FlowSection
        id="section-items"
        number="04"
        title="报销费用明细"
        subtitle="添加报销明细并关联已核验发票"
      >
        <ReimbursementItemsTable
          :items="reimbursementItems"
          :expense-categories="expenseCategories"
          :can-operate-trip-flow-list="canOperateTripFlowList"
          :is-form-edit="flowState.isFormEdit"
          @add-item="addItem"
          @remove-item="deleteRow"
          @open-invoice-modal="invoicesHook.openInvoiceModal"
          @delete-invoice="invoicesHook.deleteInvoice"
          @clear-row-invoices="invoicesHook.clearRowInvoices"
          @preview-file="handlePreviewFile"
          @show-detail="invoicesHook.showDetail"
          @show-flow="handleShowTripFlow"
        />
      </FlowSection>

      <!-- 区块 05: 附件 -->
      <FlowSection id="section-attaches" number="05" title="单据附件" subtitle="项目凭证或补充单据">
        <OaAttachmentUpload
          v-model="attaches"
          :readonly="!flowState.isFormEdit"
          class="reimburse-attaches"
        />
      </FlowSection>

      <!-- 流程审批记录（打印区域与审核记录） -->
      <div v-if="taskLogList.length > 0" id="section-logs" class="task-log-section">
        <div class="task-log-title">流程审批记录</div>
        <div v-for="(log, lIdx) in taskLogList" :key="lIdx" class="task-log-item">
          <span><strong>审批节点：</strong>{{ log.actName }}</span>
          <span><strong>审批人：</strong>{{ log.dealUserName }}</span>
          <span><strong>审批状态：</strong>{{ log.actionName }}</span>
          <span><strong>审批时间：</strong>{{ log.dealTime }}</span>
          <span class="w-full"><strong>审批意见：</strong>{{ log.suggest || '-' }}</span>
        </div>
      </div>
      <div v-else id="section-logs" />

      <!-- 填表说明 -->
      <FlowInstructions v-if="flowState.isFormEdit" class="no-print print-none instructions-wrap">
        <ol class="instructions-list">
          <li v-for="(item, idx) in instructions" :key="idx">{{ item }}</li>
        </ol>
      </FlowInstructions>
    </FlowShell>

    <!-- 选择发票弹窗 -->
    <InvoiceSelectDialog
      v-model:visible="invoicesHook.dialogVisible.value"
      :invoices="invoicesHook.currentInvoices.value"
      :selected-file-ids="invoicesHook.selectedInvoices.value"
      :select-all-checked="invoicesHook.selectAllInvoice.value"
      :is-indeterminate="invoicesHook.isIndeterminate.value"
      :temp-allocations="invoicesHook.tempAllocations.value"
      :row-residue="invoicesHook.currentRowResidue.value"
      :selected-amount-total="invoicesHook.selectedAmountTotal.value"
      :selectable-invoice-amount-total="invoicesHook.selectableInvoiceAmountTotal.value"
      @invoice-check="invoicesHook.invoiceCheck"
      @select-all="invoicesHook.handleSelectAllInvoice"
      @confirm="() => invoicesHook.confirmInvoices(handleUpdateRow)"
      @cancel="invoicesHook.invoiceBindCancel"
    />

    <!-- 发票详情弹窗 -->
    <InvoiceDetailDialog
      v-model:visible="invoicesHook.detailVisible.value"
      :invoice="invoicesHook.currentDetail.value"
      @close="invoicesHook.detailVisible.value = false"
    />

    <!-- 在建项目选择弹窗 -->
    <ProjectSelectDialog
      v-model:visible="showProjectModal"
      :flag="6"
      @confirm="handleSelectProject"
      @cancel="showProjectModal = false"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { buildOnlinePreviewUrl } from '@/api/file'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowInstructions from '@/flow/components/FlowInstructions.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import type { FlowSectionItem } from '@/flow/types'
import PaymentInfoSection from '../components/PaymentInfoSection.vue'
import InvoiceUploadSection from '../components/InvoiceUploadSection.vue'
import ReimbursementItemsTable from '../components/ReimbursementItemsTable.vue'
import InvoiceSelectDialog from '../components/InvoiceSelectDialog.vue'
import InvoiceDetailDialog from '../components/InvoiceDetailDialog.vue'
import ProjectSelectDialog from '../components/ProjectSelectDialog.vue'
import type { ReimburseFormModel } from '../types'
import { REIMBURSE_INSTRUCTIONS } from '../utils/reimburseTableHelpers'
import { useReimburseForm } from '../composables/useReimburseForm'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

const {
  form,
  reimbursementItems,
  attaches,
  taskLogList,
  taxNumbers,
  bankAccounts,
  expenseCategories,
  canOperateTripFlowList,
  showProjectModal,
  opinion,
  switchType,
  actionController,
  isCashier,
  isSubmitPaperDocuments,
  canUpdateAccount,
  shellActions,
  flowState,
  calculateTotalAmount,
  defWfTitle,
  invoicesHook,
  init,
  addItem,
  deleteRow,
  handleUpdateRow,
  handleSelectProject,
  handleSelectBankAccount,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint,
  handleUpdateAccount
} = useReimburseForm()

const sections = computed<FlowSectionItem[]>(() => {
  const raw = [
    { id: 'section-base', title: '申请人信息' },
    { id: 'section-payment', title: '收款信息' },
    ...(flowState.value.isFormEdit ? [{ id: 'section-invoices', title: '发票管理' }] : []),
    { id: 'section-items', title: '费用明细' },
    { id: 'section-attaches', title: '单据附件' },
    { id: 'section-logs', title: '审批记录' }
  ]
  return raw.map((sec, idx) => ({
    ...sec,
    number: String(idx + 1).padStart(2, '0')
  }))
})

const instructions = REIMBURSE_INSTRUCTIONS

let flushScheduled = false
function handleUploadInvoiceFile(file: File) {
  invoicesHook.handleAddInvoiceFile(file).then(() => {
    if (!flushScheduled) {
      flushScheduled = true
      Promise.resolve().then(() => {
        flushScheduled = false
        invoicesHook.flushFilterErrors()
      })
    }
  })
}

function handlePreviewFile(fileId: number | string) {
  const url = buildOnlinePreviewUrl({
    fileId,
    token: authStore.token,
    staffId: authStore.userInfo?.staffId,
    entId: authStore.userInfo?.entId
  })
  if (typeof window !== 'undefined') {
    window.open(url, '_blank')
  }
}

function handleShowTripFlow(wfInstId: string | number | null | undefined) {
  if (wfInstId) {
    router.push(`/flow/worktravel?wfInstId=${wfInstId}`)
  }
}

function handleUpdateField<K extends keyof ReimburseFormModel>(
  field: K,
  val: ReimburseFormModel[K]
) {
  form[field] = val
}

onMounted(() => {
  init()
})

watch(
  () => [route.query.wfInstId, route.query.wfId, route.query.isH, route.query.taskId],
  () => {
    void init()
  }
)
</script>

<style scoped lang="scss">
.reimburse-apply-view {
  width: 100%;
}

.base-info-row {
  margin-bottom: 8px;
}

.field-cell {
  display: flex;
  flex-direction: column;
  gap: 6px;

  .field-label {
    font-size: var(--font-size-small);
    color: var(--text);
    font-weight: 500;
  }
}

.manual-alert-banner {
  padding: 10px 14px;
  background-color: var(--icon-amber-bg);
  border: 1px solid var(--icon-amber-text);
  border-radius: var(--radius-card);
  color: var(--icon-amber-text);
  font-weight: bold;
  font-size: var(--font-size-small);
  margin-bottom: 12px;
}

.task-log-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  margin-top: 14px;

  .task-log-title {
    font-size: var(--font-size-base);
    font-weight: bold;
    color: var(--blue);
    border-bottom: 1px solid var(--line);
    padding-bottom: 6px;
  }

  .task-log-item {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 16px;
    font-size: var(--font-size-small);
    color: var(--text);
    padding: 6px 0;
    border-bottom: 1px dashed var(--line);

    .w-full {
      width: 100%;
    }
  }
}

.instructions-wrap {
  margin-top: 16px;

  .instructions-list {
    margin: 0;
    padding-left: 20px;
    line-height: 1.8;
  }
}

:deep(.print-area) {
  display: none !important;
}

@media print {
  @page {
    size: A4 landscape;
    margin: 10mm;
  }

  :deep(.print-none) {
    display: none !important;
  }

  :deep(.print-area) {
    display: block !important;
    visibility: visible !important;
  }

  :deep(.print-detail-wrap) {
    padding: 8px 0;
    display: flex !important;
    flex-direction: column;
    gap: 6px;
  }
}
</style>
