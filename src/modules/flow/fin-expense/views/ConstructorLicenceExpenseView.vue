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
      <!-- 区块 01: 申请信息（共享组件：流程标题 / 申请人 / 申请日期 / 申请部门） -->
      <FlowSection
        id="section-base"
        number="01"
        title="申请信息"
        subtitle="申请人及所在部门基本信息"
      >
        <FinExpenseBaseInfoSection :form="form" />
      </FlowSection>

      <!-- 区块 02: 证照持有人与费用汇总（旧 :69-103：姓名 / 所属部门 / 身份证号 / 证照费用明细如下 / 费用总计） -->
      <FlowSection
        id="section-owner"
        number="02"
        title="证照持有人信息"
        subtitle="持有人、所属部门与证照费用总计"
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

      <!-- 区块 03: 证照费用明细（旧 :93-96 标签「证照费用明细如下：」+ 13 列明细表） -->
      <FlowSection
        id="section-records"
        number="03"
        title="证照费用明细如下"
        subtitle="证照计费周期、标准与实际金额"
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
        number="04"
        title="收款账户与备注"
        subtitle="开户银行、银行账号与补充说明"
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

      <!-- 区块 05: 附件（旧 :180-198 标签「附件区域」） -->
      <FlowSection id="section-attaches" number="05" title="附件区域" subtitle="项目凭证或补充单据">
        <OaAttachmentUpload
          v-model="attaches"
          :readonly="!flowState.isFormEdit"
          class="licence-attaches"
        />
      </FlowSection>

      <!-- 流程审批记录（打印态一并输出） -->
      <FinExpenseTaskLogSection :logs="taskLogList" />

      <!-- 填表说明 -->
      <FlowInstructions v-if="flowState.isFormEdit" class="no-print instructions-wrap">
        <ol class="instructions-list">
          <li>证照计费明细由证照台账带出，请核对各行标准金额、计费周期与实际金额。</li>
          <li>费用总计由各行「实际金额」自动汇总，无需手工填写。</li>
          <li>计费结束时间按「计费周期 + 计费起始时间」自动推导，仅起始时间可修改。</li>
          <li>开户银行与银行账号需成对填写；只填其中一项时提交会被拦截。</li>
        </ol>
      </FlowInstructions>
    </FlowShell>
  </div>
</template>

<script setup lang="ts">
/**
 * 建造师证照费用审批视图（T-0052 分片 D）
 * 对照旧前端：src/views/flow/form/fin_reimbursement/ConstructorLicenceExpense.vue
 * 单份模板驱动多态：按 flowState.isFormEdit 切换编辑 / 只读（D15）；
 * 自动带出态（autoFill）下姓名 / 所属部门 / 身份证号 / 费用总计保持只读（旧 :73,83,89,101）。
 * 标签逐字对齐旧模板：流程标题 / 申请人 / 申请部门 / 申请日期 / 姓名 / 所属部门 /
 * 身份证号 / 证照费用明细如下 / 费用总计 / 开户银行 / 银行账号 / 备注 / 附件区域。
 * 说明 1：旧页面同样注册了未使用的 ProjectList（:448），不渲染项目选择 UI。
 * 说明 2：旧银行账号用 type="number"（:166），新实现改文本输入。
 * 说明 3：旧 :107-115 的 isStaff / isFree 两个 slot 在 fields 13 列中不存在，属死代码，不迁移。
 */

import { computed, onMounted, watch } from 'vue'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowInstructions from '@/flow/components/FlowInstructions.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import type { FlowSectionItem } from '@/flow/types'
import FinExpenseBaseInfoSection from '../components/shared/FinExpenseBaseInfoSection.vue'
import FinExpenseTaskLogSection from '../components/shared/FinExpenseTaskLogSection.vue'
import ConstructorLicenceRecordsTable from '../components/constructor-licence-expense/ConstructorLicenceRecordsTable.vue'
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

const sections = computed<FlowSectionItem[]>(() => [
  { id: 'section-base', title: '申请信息', number: '01' },
  { id: 'section-owner', title: '持有人信息', number: '02' },
  { id: 'section-records', title: '证照费用明细', number: '03' },
  { id: 'section-account', title: '收款账户与备注', number: '04' },
  { id: 'section-attaches', title: '附件区域', number: '05' },
  { id: 'section-logs', title: '审批记录', number: '06' }
])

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
    size: A4 landscape;
    margin: 10mm;
  }

  :deep(.no-print),
  :deep(.print-none) {
    display: none !important;
  }
}
</style>
