<template>
  <div class="inter-transfer-apply-view">
    <FlowShell
      v-model:opinion="opinion"
      v-model:switch-type="switchType"
      v-model:show-back-dialog="actionController.backDirectVisible.value"
      v-model:show-sel-deal-man-dialog="actionController.selDealManVisible.value"
      v-model:show-rela-proc-dialog="actionController.relaProcVisible.value"
      title="内转资金申请"
      eyebrow="FINANCE & TRANSFER"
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
      <!-- 区块 01: 申请人信息 -->
      <FlowSection id="section-base" number="01" title="申请人信息" subtitle="申请人及申请日期">
        <FinExpenseBaseInfoSection :form="form" :show-org="false" />
      </FlowSection>

      <!-- 区块 02: 汇出信息 -->
      <FlowSection id="section-out" number="02" title="汇出" subtitle="转出方账户与金额">
        <el-row :gutter="16" class="form-row">
          <el-col :xs="24" :sm="12">
            <div class="field-group">
              <label class="field-label required">开户单位名称</label>
              <el-input
                v-model="form.openAccountName"
                :readonly="!flowState.isFormEdit"
                maxlength="30"
              />
            </div>
          </el-col>
          <el-col :xs="24" :sm="12">
            <div class="field-group">
              <label class="field-label required">转出银行名称</label>
              <el-input
                v-model="form.outBankName"
                :readonly="!flowState.isFormEdit"
                maxlength="30"
              />
            </div>
          </el-col>
        </el-row>
        <el-row :gutter="16" class="form-row">
          <el-col :xs="24" :sm="12">
            <div class="field-group">
              <label class="field-label required">账号</label>
              <el-input
                v-model="form.outAccount"
                :readonly="!flowState.isFormEdit"
                maxlength="30"
              />
            </div>
          </el-col>
          <el-col :xs="24" :sm="12">
            <div class="field-group">
              <label class="field-label required">金额（元）</label>
              <el-input v-model="form.outMoney" type="number" :readonly="!flowState.isFormEdit" />
            </div>
          </el-col>
        </el-row>
      </FlowSection>

      <!-- 区块 03: 汇入信息 -->
      <FlowSection id="section-in" number="03" title="汇入" subtitle="转入方账户与金额">
        <el-row :gutter="16" class="form-row">
          <el-col :xs="24" :sm="12">
            <div class="field-group">
              <label class="field-label required">开户单位名称</label>
              <el-input
                v-model="form.inOpenAccountName"
                :readonly="!flowState.isFormEdit"
                maxlength="30"
              />
            </div>
          </el-col>
          <el-col :xs="24" :sm="12">
            <div class="field-group">
              <label class="field-label required">转入银行名称</label>
              <el-input
                v-model="form.inBankName"
                :readonly="!flowState.isFormEdit"
                maxlength="30"
              />
            </div>
          </el-col>
        </el-row>
        <el-row :gutter="16" class="form-row">
          <el-col :xs="24" :sm="12">
            <div class="field-group">
              <label class="field-label required">账号</label>
              <el-input v-model="form.inAccount" :readonly="!flowState.isFormEdit" maxlength="30" />
            </div>
          </el-col>
          <el-col :xs="24" :sm="12">
            <div class="field-group">
              <label class="field-label required">金额（元）</label>
              <el-input v-model="form.inMoney" type="number" :readonly="!flowState.isFormEdit" />
            </div>
          </el-col>
        </el-row>
      </FlowSection>

      <!-- 区块 04: 用途与备注 -->
      <FlowSection id="section-purpose" number="04" title="用途与备注" subtitle="资金内转用途说明">
        <el-row :gutter="16" class="form-row">
          <el-col :span="24">
            <div class="field-group">
              <label class="field-label required">用途</label>
              <el-input v-model="form.purpose" :readonly="!flowState.isFormEdit" />
            </div>
          </el-col>
        </el-row>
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
      <FlowSection id="section-attaches" number="05" title="附件区域" subtitle="内转凭证或补充单据">
        <OaAttachmentUpload
          v-model="attaches"
          :readonly="!flowState.isFormEdit"
          class="transfer-attaches"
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
import { useInterTransferForm } from '../composables/useInterTransferForm'

const {
  form,
  attaches,
  taskLogList,
  opinion,
  switchType,
  actionController,
  flowState,
  shellActions,
  route,
  init,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useInterTransferForm()

const sections = computed<FlowSectionItem[]>(() => [
  { id: 'section-base', title: '申请人信息', number: '01' },
  { id: 'section-out', title: '汇出', number: '02' },
  { id: 'section-in', title: '汇入', number: '03' },
  { id: 'section-purpose', title: '用途与备注', number: '04' },
  { id: 'section-attaches', title: '附件区域', number: '05' },
  { id: 'section-logs', title: '审批记录', number: '06' }
])

const instructions = [
  '汇出与汇入的金额必须为有效数字，请如实填写。',
  '请完整填写转出与转入双方的开户单位名称、银行名称与账号。',
  '请在“用途”中说明资金内转原因，必要时在“备注”中补充说明。'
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
.inter-transfer-apply-view {
  width: 100%;
}

.form-row {
  margin-bottom: 4px;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 6px;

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

.transfer-attaches {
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
