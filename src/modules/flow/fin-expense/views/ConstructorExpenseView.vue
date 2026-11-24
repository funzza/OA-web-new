<template>
  <div class="constructor-expense-view">
    <FlowShell
      v-model:opinion="opinion"
      v-model:switch-type="switchType"
      v-model:show-back-dialog="actionController.backDirectVisible.value"
      v-model:show-sel-deal-man-dialog="actionController.selDealManVisible.value"
      v-model:show-rela-proc-dialog="actionController.relaProcVisible.value"
      title="建造师费用审批"
      eyebrow="FINANCE & CONSTRUCTOR"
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
        <FinExpenseBaseInfoSection :form="form" org-label="所在部门" />
      </FlowSection>

      <!-- 区块 02: 建造师费用信息 -->
      <FlowSection
        id="section-constructor"
        :number="sectionNumberOf('section-constructor')"
        title="建造师费用信息"
        subtitle="建造师聘用信息与收款账户"
        :status="progress.sectionStatus['section-constructor']"
      >
        <el-row :gutter="16" class="form-row">
          <el-col :xs="24" :sm="12">
            <div class="field-cell">
              <label class="field-label required">姓名</label>
              <el-input v-model="form.contractor" :readonly="!flowState.isFormEdit" />
            </div>
          </el-col>
          <el-col :xs="24" :sm="12">
            <div class="field-cell">
              <label class="field-label required">专业</label>
              <el-input v-model="form.subject" :readonly="!flowState.isFormEdit" />
            </div>
          </el-col>
          <el-col :xs="24" :sm="12">
            <div class="field-cell">
              <label class="field-label required">聘用时间</label>
              <el-date-picker
                v-if="flowState.isFormEdit"
                v-model="form.hiringDate"
                type="date"
                value-format="YYYY-MM-DD"
                placeholder=""
                style="width: 100%"
                class="full-width"
              />
              <el-input v-else :model-value="form.hiringDate" readonly />
            </div>
          </el-col>
          <el-col :xs="24" :sm="12">
            <div class="field-cell">
              <label class="field-label required">开户银行</label>
              <el-input v-model="form.bank" :readonly="!flowState.isFormEdit" />
            </div>
          </el-col>
          <el-col :xs="24" :sm="12">
            <div class="field-cell">
              <label class="field-label required">银行账号</label>
              <el-input v-model="form.account" :readonly="!flowState.isFormEdit" />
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

      <!-- 区块 03: 附件 -->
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
          class="constructor-attaches"
        />
      </FlowSection>

      <!-- 流程审批记录 -->
      <FinExpenseTaskLogSection :logs="taskLogList" :number="sectionNumberOf('section-logs')" />

      <!-- 填表说明（统一走 FlowShell #instructions 插槽） -->
      <template v-if="flowState.isFormEdit" #instructions>
        <ol class="instructions-list no-print">
          <li>请依次填写建造师姓名、专业类别、聘用时间与收款银行账户信息。</li>
          <li>银行账号须为 19 位数字，提交前将进行账号合法性校验。</li>
          <li>需要补充凭证时，请在「单据附件」区域上传；附件预览与下载不受流程状态限制。</li>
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
import {
  buildFinExpenseSections,
  computeConstructorExpenseProgress,
  getSectionNumber
} from '../composables/finExpenseProgress'
import { useConstructorExpenseForm } from '../composables/useConstructorExpenseForm'

const {
  form,
  attaches,
  route,
  flowState,
  shellActions,
  actionController,
  opinion,
  switchType,
  taskLogList,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint,
  init
} = useConstructorExpenseForm()

const BASE_SECTIONS = [
  { id: 'section-base', title: '申请信息' },
  { id: 'section-constructor', title: '建造师费用信息' },
  { id: 'section-attaches', title: '附件区域' }
]

const sections = computed(() =>
  buildFinExpenseSections(BASE_SECTIONS, taskLogList.value.length > 0)
)
const sectionNumberOf = (id: string) => getSectionNumber(sections.value, id)

const progress = computed(() =>
  computeConstructorExpenseProgress({
    form,
    attachCount: attaches.value.length,
    state: flowState.value
  })
)

onMounted(() => {
  init()
})

watch(
  () => [route.query.wfInstId, route.query.wfId, route.query.isH, route.query.taskId],
  () => {
    void init()
  }
)

defineExpose({ form })
</script>

<style scoped lang="scss">
.constructor-expense-view {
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

.full-width,
:deep(.el-date-editor.el-input) {
  width: 100%;
}

.constructor-attaches {
  margin-top: 4px;
}

.instructions-list {
  margin: 0;
  padding-left: 20px;
  line-height: 1.8;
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
