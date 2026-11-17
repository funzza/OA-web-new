<template>
  <div class="expense-approval-view">
    <FlowShell
      v-model:opinion="opinion"
      v-model:switch-type="switchType"
      v-model:show-back-dialog="actionController.backDirectVisible.value"
      v-model:show-sel-deal-man-dialog="actionController.selDealManVisible.value"
      v-model:show-rela-proc-dialog="actionController.relaProcVisible.value"
      title="费用审批单（不用于费用报销）"
      eyebrow="FINANCE & EXPENSE"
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
      <!-- 区块 01: 申请人信息与项目关联开关 -->
      <FlowSection
        id="section-base"
        number="01"
        title="申请人信息"
        subtitle="申请人、部门与项目关联"
      >
        <FinExpenseBaseInfoSection :form="form" :show-org="true" />
        <el-row :gutter="16" class="form-row">
          <el-col :xs="24" :sm="12">
            <div class="field-group">
              <label class="field-label required">是否与项目关联</label>
              <el-select
                v-model="form.isProject"
                :disabled="!flowState.isFormEdit"
                @change="handleIsProjectChange"
              >
                <el-option value="1" label="是" />
                <el-option value="0" label="否" />
              </el-select>
            </div>
          </el-col>
        </el-row>
      </FlowSection>

      <!-- 区块 02: 关联项目与付款信息 -->
      <FlowSection
        id="section-payment"
        number="02"
        title="项目与付款信息"
        subtitle="关联项目、付款类型与金额"
      >
        <template v-if="Number(form.isProject) === 1">
          <el-row :gutter="16" class="form-row">
            <el-col :span="24">
              <div class="field-group">
                <label class="field-label required">关联项目名称</label>
                <el-input
                  :model-value="form.projectName"
                  readonly
                  :placeholder="flowState.isFormEdit ? '点击选择项目' : ''"
                  class="project-select-input"
                  :class="{ 'is-clickable': flowState.isFormEdit }"
                  @click="doSelectProject"
                />
              </div>
            </el-col>
          </el-row>
          <el-row :gutter="16" class="form-row">
            <el-col :span="24">
              <div class="field-group">
                <label class="field-label">关联项目编号</label>
                <el-input :model-value="form.projectCode" readonly />
              </div>
            </el-col>
          </el-row>
        </template>

        <div class="field-group checkbox-field">
          <label class="field-label required">付款类型</label>
          <el-checkbox-group
            v-model="form.payTypes"
            :disabled="!flowState.isFormEdit"
            @change="handlePayTypeChange"
          >
            <el-checkbox v-for="opt in payTypeOptions" :key="String(opt.value)" :value="opt.value">
              {{ opt.label }}
            </el-checkbox>
          </el-checkbox-group>
        </div>

        <div class="field-group checkbox-field">
          <label class="field-label required">付款单位</label>
          <el-checkbox-group v-model="form.payCompanys" :disabled="!flowState.isFormEdit">
            <el-checkbox
              v-for="opt in payCompanyOptions"
              :key="String(opt.value)"
              :value="opt.value"
            >
              {{ opt.label }}
            </el-checkbox>
          </el-checkbox-group>
        </div>

        <el-row :gutter="16" class="form-row">
          <el-col :xs="24" :sm="12">
            <div class="field-group">
              <label class="field-label required">付款金额(元)</label>
              <el-input v-model="form.payMoney" type="number" :readonly="!flowState.isFormEdit" />
            </div>
          </el-col>
          <el-col :xs="24" :sm="12">
            <div class="field-group">
              <label class="field-label required">付款所属月份</label>
              <el-date-picker
                v-model="form.payMonth"
                type="month"
                value-format="YYYY-MM"
                :disabled="!flowState.isFormEdit"
                :placeholder="flowState.isFormEdit ? '请选择付款所属月份' : ''"
                class="full-width"
              />
            </div>
          </el-col>
        </el-row>
      </FlowSection>

      <!-- 区块 03: 收款信息 -->
      <FlowSection id="section-recipient" number="03" title="收款信息" subtitle="收款单位账户信息">
        <el-row :gutter="16" class="form-row">
          <el-col :span="24">
            <div class="field-group">
              <label class="field-label required">收款单位</label>
              <el-input v-model="form.outName" :readonly="!flowState.isFormEdit" maxlength="30" />
            </div>
          </el-col>
        </el-row>
        <el-row :gutter="16" class="form-row">
          <el-col :xs="24" :sm="12">
            <div class="field-group">
              <label class="field-label required">收款单位账号</label>
              <el-input
                v-model="form.outAccount"
                :readonly="!flowState.isFormEdit"
                maxlength="30"
              />
            </div>
          </el-col>
          <el-col :xs="24" :sm="12">
            <div class="field-group">
              <label class="field-label required">收款单位开户行</label>
              <el-input v-model="form.outBank" :readonly="!flowState.isFormEdit" maxlength="30" />
            </div>
          </el-col>
        </el-row>
      </FlowSection>

      <!-- 区块 04: 备注 -->
      <FlowSection id="section-remark" number="04" title="备注" subtitle="补充说明">
        <el-row :gutter="16" class="form-row">
          <el-col :span="24">
            <div class="field-group">
              <label class="field-label required">备注</label>
              <el-input
                v-model="form.remark"
                type="textarea"
                :rows="3"
                :readonly="!flowState.isFormEdit"
              />
            </div>
          </el-col>
        </el-row>
      </FlowSection>

      <!-- 区块 05: 附件 -->
      <FlowSection
        id="section-attaches"
        number="05"
        title="附件区域"
        subtitle="缴费通知单、扣费凭证等"
      >
        <OaAttachmentUpload
          v-model="attaches"
          :readonly="!flowState.isFormEdit"
          class="expense-attaches"
        />
      </FlowSection>

      <!-- 流程审批记录 -->
      <FinExpenseTaskLogSection :logs="taskLogList" />

      <!-- 填表说明 -->
      <FlowInstructions v-if="flowState.isFormEdit" class="no-print instructions-wrap">
        <ol class="instructions-list">
          <li v-for="(item, idx) in instructions" :key="idx">{{ item }}</li>
        </ol>
      </FlowInstructions>
    </FlowShell>

    <!-- 关联项目（含标段）选择弹窗 -->
    <FinExpenseBidProjectSelectDialog
      v-model:visible="showProjectModal"
      @confirm="handleProjectConfirm"
      @cancel="handleProjectCancel"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowInstructions from '@/flow/components/FlowInstructions.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import type { FlowSectionItem } from '@/flow/types'
import FinExpenseBaseInfoSection from '../components/shared/FinExpenseBaseInfoSection.vue'
import FinExpenseTaskLogSection from '../components/shared/FinExpenseTaskLogSection.vue'
import FinExpenseBidProjectSelectDialog from '../components/shared/FinExpenseBidProjectSelectDialog.vue'
import { useExpenseApprovalForm } from '../composables/useExpenseApprovalForm'

const {
  form,
  attaches,
  taskLogList,
  payTypeOptions,
  payCompanyOptions,
  showProjectModal,
  opinion,
  switchType,
  actionController,
  flowState,
  shellActions,
  route,
  handleIsProjectChange,
  handlePayTypeChange,
  doSelectProject,
  handleProjectConfirm,
  handleProjectCancel,
  init,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useExpenseApprovalForm()

const sections = computed<FlowSectionItem[]>(() => [
  { id: 'section-base', title: '申请人信息', number: '01' },
  { id: 'section-payment', title: '项目与付款信息', number: '02' },
  { id: 'section-recipient', title: '收款信息', number: '03' },
  { id: 'section-remark', title: '备注', number: '04' },
  { id: 'section-attaches', title: '附件区域', number: '05' },
  { id: 'section-logs', title: '审批记录', number: '06' }
])

// 填表说明（旧 ExpenseApproval.vue:203-210 原样迁移）
const instructions = [
  '社保——>各个公司；',
  '水电——>上传缴费通知单;',
  '有项目费用的请关联项目;',
  '银行扣费上传银行扣费凭证：',
  '税金款上传未结清税款截图。'
]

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
.expense-approval-view {
  width: 100%;
}

.form-row {
  margin-bottom: 4px;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;

  .field-label {
    font-size: var(--font-size-small);
    color: var(--text);
    font-weight: 500;

    &.required::before {
      content: '* ';
      color: var(--red);
    }
  }
}

.checkbox-field {
  margin-bottom: 12px;
}

.full-width {
  width: 100%;
}

.project-select-input {
  &.is-clickable :deep(.el-input__inner) {
    cursor: pointer;
  }
}

.expense-attaches {
  margin-top: 4px;
}

.instructions-wrap {
  margin-top: 16px;

  .instructions-list {
    margin: 0;
    padding-left: 20px;
    line-height: 1.8;
  }
}

@media print {
  @page {
    size: A4 portrait;
    margin: 10mm;
  }

  :deep(.no-print),
  :deep(.print-none) {
    display: none !important;
  }
}
</style>
