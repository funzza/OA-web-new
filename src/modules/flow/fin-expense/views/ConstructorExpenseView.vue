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
      <!-- 区块 01: 申请信息（旧 :37-68；部门标签旧代码为「所在部门」，故传 org-label） -->
      <FlowSection
        id="section-base"
        number="01"
        title="申请信息"
        subtitle="申请人及所在部门基本信息"
      >
        <FinExpenseBaseInfoSection :form="form" org-label="所在部门" />
      </FlowSection>

      <!-- 区块 02: 建造师费用信息（旧 :69-117：姓名 / 专业 / 聘用时间 / 开户银行 / 银行账号 / 备注） -->
      <FlowSection
        id="section-constructor"
        number="02"
        title="建造师费用信息"
        subtitle="建造师聘用信息与收款账户"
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

      <!-- 区块 03: 附件（旧 :119-137 标签「附件区域」） -->
      <FlowSection id="section-attaches" number="03" title="附件区域" subtitle="项目凭证或补充单据">
        <OaAttachmentUpload
          v-model="attaches"
          :readonly="!flowState.isFormEdit"
          class="constructor-attaches"
        />
      </FlowSection>

      <!-- 流程审批记录（打印态一并输出） -->
      <FinExpenseTaskLogSection :logs="taskLogList" />

      <!-- 填表说明 -->
      <FlowInstructions v-if="flowState.isFormEdit" class="no-print instructions-wrap">
        <ol class="instructions-list">
          <li>请依次填写建造师姓名、专业类别、聘用时间与收款银行账户信息。</li>
          <li>银行账号须为 19 位数字，提交前将进行账号合法性校验。</li>
          <li>需要补充凭证时，请在「单据附件」区域上传；附件预览与下载不受流程状态限制。</li>
        </ol>
      </FlowInstructions>
    </FlowShell>
  </div>
</template>

<script setup lang="ts">
/**
 * 建造师费用审批视图（T-0052 分片 D）
 * 对照旧前端：src/views/flow/form/fin_reimbursement/ConstructorExpense.vue
 * 单份模板驱动多态：按 flowState.isFormEdit 切换编辑 / 只读（D15）
 * 标签逐字对齐旧模板：流程标题 / 申请人 / 所在部门 / 申请日期 / 姓名 / 专业 /
 * 聘用时间 / 开户银行 / 银行账号 / 备注 / 附件区域。
 * 说明 1：旧页面注册了 ProjectList 但模板从未使用，data.form 亦未声明
 * projectId / projectName（getDetail 读取属未注册响应式属性的旧缺陷），
 * 故不渲染项目选择 UI，仅保留详情回填与载荷透传。
 * 说明 2：旧银行账号用 type="number"（无法输入前导零），新实现改文本输入。
 */

import { computed, onMounted, watch } from 'vue'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowInstructions from '@/flow/components/FlowInstructions.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import type { FlowSectionItem } from '@/flow/types'
import FinExpenseBaseInfoSection from '../components/shared/FinExpenseBaseInfoSection.vue'
import FinExpenseTaskLogSection from '../components/shared/FinExpenseTaskLogSection.vue'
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

const sections = computed<FlowSectionItem[]>(() => [
  { id: 'section-base', title: '申请信息', number: '01' },
  { id: 'section-constructor', title: '建造师费用信息', number: '02' },
  { id: 'section-attaches', title: '附件区域', number: '03' },
  { id: 'section-logs', title: '审批记录', number: '04' }
])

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

.full-width {
  width: 100%;
}

.constructor-attaches {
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
