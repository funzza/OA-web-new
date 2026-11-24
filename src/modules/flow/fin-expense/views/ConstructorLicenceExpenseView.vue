<template>
  <div class="constructor-licence-expense-view">
    <FlowShell
      v-model:opinion="opinion"
      v-model:switch-type="switchType"
      v-model:show-back-dialog="actionController.backDirectVisible.value"
      v-model:show-sel-deal-man-dialog="actionController.selDealManVisible.value"
      v-model:show-rela-proc-dialog="actionController.relaProcVisible.value"
      title="建造师证照费用审批"
      eyebrow="FINANCE & CONSTRUCTOR LICENCE"
      :state="flowState"
      :actions="shellActions"
      :sections="sections"
      :section-status="progress.sectionStatus"
      :save-hint="progress.saveHint"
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
      <!-- 区块 01: 申请信息 -->
      <FlowSection
        id="section-base"
        :number="sectionNumberOf('section-base')"
        title="申请信息"
        subtitle="申请人及所在部门基本信息"
        :status="progress.sectionStatus['section-base']"
      >
        <FinExpenseBaseInfoSection :form="form" />
      </FlowSection>

      <!-- 区块 02: 证照持有人与费用汇总 -->
      <FlowSection
        id="section-owner"
        :number="sectionNumberOf('section-owner')"
        title="证照持有人信息"
        subtitle="持有人、所属部门与证照费用总计"
        :status="progress.sectionStatus['section-owner']"
      >
        <el-row :gutter="16" class="form-row">
          <el-col :xs="24" :sm="12">
            <div class="field-cell">
              <label class="field-label required">姓名</label>
              <el-input v-model="form.ownerName" :readonly="!flowState.isFormEdit || autoFill" />
            </div>
          </el-col>
          <el-col :xs="24" :sm="12">
            <div class="field-cell">
              <label class="field-label required">身份证号</label>
              <el-input v-model="form.idCard" :readonly="!flowState.isFormEdit || autoFill" />
            </div>
          </el-col>
          <el-col :xs="24" :sm="12">
            <div class="field-cell">
              <label class="field-label">所属部门</label>
              <el-input
                v-model="form.constructorOrg"
                :readonly="!flowState.isFormEdit || autoFill"
              />
            </div>
          </el-col>
          <el-col :xs="24" :sm="12">
            <div class="field-cell">
              <label class="field-label">费用总计</label>
              <el-input
                v-model="form.totalAmount"
                :readonly="!flowState.isFormEdit || autoFill"
                class="total-amount-input"
              />
            </div>
          </el-col>
        </el-row>
      </FlowSection>

      <!-- 区块 03: 证照费用明细 -->
      <FlowSection
        id="section-records"
        :number="sectionNumberOf('section-records')"
        title="证照费用明细如下"
        subtitle="证照计费周期、标准与实际金额"
        :status="progress.sectionStatus['section-records']"
      >
        <ConstructorLicenceRecordsTable
          :records="licenceRecords"
          :is-form-edit="flowState.isFormEdit"
          :auto-fill="autoFill"
          :date-end-text="getDateEndDisplay"
        />
      </FlowSection>

      <!-- 区块 04: 收款账户与备注 -->
      <FlowSection
        id="section-account"
        :number="sectionNumberOf('section-account')"
        title="收款账户与备注"
        subtitle="开户银行、银行账号与补充说明"
        :status="progress.sectionStatus['section-account']"
      >
        <el-row :gutter="16" class="form-row">
          <el-col :xs="24" :sm="12">
            <div class="field-cell">
              <label class="field-label">开户银行</label>
              <el-input v-model="form.bank" :readonly="!flowState.isFormEdit" />
            </div>
          </el-col>
          <el-col :xs="24" :sm="12">
            <div class="field-cell">
              <label class="field-label">银行账号</label>
              <el-input v-model="form.bankAccount" :readonly="!flowState.isFormEdit" />
            </div>
          </el-col>
        </el-row>
        <el-row :gutter="16" class="form-row">
          <el-col :xs="24">
            <div class="field-cell">
              <label class="field-label">备注</label>
              <el-input
                v-model="form.remark"
                type="textarea"
                :rows="5"
                :readonly="!flowState.isFormEdit"
              />
            </div>
          </el-col>
        </el-row>
      </FlowSection>

      <!-- 区块 05: 附件 -->
      <FlowSection
        id="section-attaches"
        :number="sectionNumberOf('section-attaches')"
        title="附件区域"
        subtitle="项目凭证或补充单据"
        :status="progress.sectionStatus['section-attaches']"
      >
        <OaAttachmentUpload
          v-model="attaches"
          :readonly="!flowState.isFormEdit"
          class="licence-attaches"
        />
      </FlowSection>

      <!-- 流程审批记录 -->
      <FinExpenseTaskLogSection :logs="taskLogList" :number="sectionNumberOf('section-logs')" />

      <!-- 填表说明（统一走 FlowShell #instructions 插槽） -->
      <template v-if="flowState.isFormEdit" #instructions>
        <ol class="instructions-list no-print">
          <li>证照计费明细由证照台账带出，请核对各行标准金额、计费周期与实际金额。</li>
          <li>费用总计由各行「实际金额」自动汇总，无需手工填写。</li>
          <li>计费结束时间按「计费周期 + 计费起始时间」自动推导，仅起始时间可修改。</li>
          <li>开户银行与银行账号需成对填写；只填其中一项时提交会被拦截。</li>
        </ol>
      </template>
    </FlowShell>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import FinExpenseBaseInfoSection from '../components/shared/FinExpenseBaseInfoSection.vue'
import FinExpenseTaskLogSection from '../components/shared/FinExpenseTaskLogSection.vue'
import ConstructorLicenceRecordsTable from '../components/constructor-licence-expense/ConstructorLicenceRecordsTable.vue'
import {
  buildFinExpenseSections,
  computeConstructorLicenceProgress,
  getSectionNumber
} from '../composables/finExpenseProgress'
import { useConstructorLicenceExpenseForm } from '../composables/useConstructorLicenceExpenseForm'

const {
  form,
  licenceRecords,
  attaches,
  autoFill,
  route,
  flowState,
  shellActions,
  actionController,
  opinion,
  switchType,
  taskLogList,
  getDateEndDisplay,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint,
  init
} = useConstructorLicenceExpenseForm()

const BASE_SECTIONS = [
  { id: 'section-base', title: '申请信息' },
  { id: 'section-owner', title: '持有人信息' },
  { id: 'section-records', title: '证照费用明细' },
  { id: 'section-account', title: '收款账户与备注' },
  { id: 'section-attaches', title: '附件区域' }
]

const sections = computed(() =>
  buildFinExpenseSections(BASE_SECTIONS, taskLogList.value.length > 0)
)
const sectionNumberOf = (id: string) => getSectionNumber(sections.value, id)

const progress = computed(() =>
  computeConstructorLicenceProgress({
    form,
    records: licenceRecords.value,
    attachCount: attaches.value.length,
    state: flowState.value
  })
)

onMounted(() => {
  init()
})

watch(
  () => [
    route.query.wfInstId,
    route.query.wfId,
    route.query.isH,
    route.query.taskId,
    route.query.licenceId,
    route.query.idCard
  ],
  () => {
    void init()
  }
)

defineExpose({ form, licenceRecords, autoFill, flowState, attaches, init })
</script>

<style scoped lang="scss">
.constructor-licence-expense-view {
  width: 100%;
}

.form-row {
  margin-bottom: 8px;
}

.field-cell {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 12px;

  .field-label {
    font-size: var(--font-size-small);
    color: var(--text);
    font-weight: 500;

    &.required::before {
      content: '*';
      color: var(--red);
      margin-right: 4px;
    }
  }
}

/* 费用总计：对齐旧模板 style="font-size: large; color: red"（改设计令牌） */
.total-amount-input :deep(.el-input__wrapper) {
  background-color: var(--red-light-9);
}

.total-amount-input :deep(.el-input__inner) {
  font-size: var(--font-size-medium);
  font-weight: bold;
  color: var(--red);
}

.licence-attaches {
  margin-top: 4px;
}

.instructions-list {
  margin: 0;
  padding-left: 20px;
  line-height: 1.8;
}

@media print {
  @page {
    size: A4 landscape;
    margin: 10mm;
  }

  :deep(.no-print),
  :deep(.print-none) {
    display: none !important;
  }
}
</style>
