<template>
  <div class="board-expense-view">
    <FlowShell
      v-model:opinion="opinion"
      v-model:switch-type="switchType"
      v-model:show-back-dialog="actionController.backDirectVisible.value"
      v-model:show-sel-deal-man-dialog="actionController.selDealManVisible.value"
      v-model:show-rela-proc-dialog="actionController.relaProcVisible.value"
      title="招待费-酒店签单审批"
      eyebrow="FINANCE & HOSPITALITY"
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
      <!-- 区块 01: 申请人与用餐地点 -->
      <FlowSection
        id="section-base"
        number="01"
        title="申请人信息"
        subtitle="申请人、所在部门与用餐地点"
      >
        <!-- 旧 :55 部门行内标签为「所在部门：」，经共享组件 orgLabel prop 对齐 -->
        <FinExpenseBaseInfoSection :form="form" org-label="所在部门">
          <el-col :xs="24" :sm="12">
            <div class="field-cell">
              <label class="field-label required">用餐地点</label>
              <el-input v-model="form.location" :readonly="!flowState.isFormEdit" />
            </div>
          </el-col>
        </FinExpenseBaseInfoSection>
      </FlowSection>

      <!-- 区块 02: 签单信息 -->
      <FlowSection
        id="section-info"
        number="02"
        title="签单招待信息"
        subtitle="关联项目、招待安排与费用预估"
      >
        <BoardExpenseInfoSection
          :form="form"
          :is-form-edit="flowState.isFormEdit"
          @update:field="handleUpdateField"
          @select-project="showProjectModal = true"
          @clear-project="clearProject"
        />
      </FlowSection>

      <!-- 区块 03: 附件区域（旧 BoardExpense.vue:150 行内标签「附件区域：」） -->
      <FlowSection id="section-attaches" number="03" title="附件区域" subtitle="用餐凭证或补充单据">
        <OaAttachmentUpload
          v-model="attaches"
          :readonly="!flowState.isFormEdit"
          class="board-attaches"
        />
      </FlowSection>

      <!-- 流程审批记录（打印态随表单展示） -->
      <FinExpenseTaskLogSection :logs="taskLogList" />

      <!-- 填表说明 -->
      <FlowInstructions v-if="flowState.isFormEdit" class="no-print instructions-wrap">
        <ol class="instructions-list">
          <li v-for="(item, idx) in instructions" :key="idx">{{ item }}</li>
        </ol>
      </FlowInstructions>
    </FlowShell>

    <!-- 在建项目选择弹窗 -->
    <FinExpenseProjectSelectDialog
      v-model:visible="showProjectModal"
      :flag="6"
      @confirm="handleSelectProject"
      @cancel="showProjectModal = false"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * 招待费-酒店签单审批视图（T-0052 分片 B）
 * 对照旧前端：src/views/flow/form/fin_reimbursement/BoardExpense.vue
 * 框架用法对齐已验收范本 src/modules/flow/reimburse/views/ReimburseApplyView.vue：
 * FlowShell 三页签外壳 + FlowSection 分节 + 共享基础信息区/项目弹窗/审批记录，
 * 单份模板按 flowState.isFormEdit 切换编辑/只读（AGENTS.md §6）。
 */

import { computed, onMounted, watch } from 'vue'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowInstructions from '@/flow/components/FlowInstructions.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import type { FlowSectionItem } from '@/flow/types'
import FinExpenseBaseInfoSection from '../components/shared/FinExpenseBaseInfoSection.vue'
import FinExpenseProjectSelectDialog from '../components/shared/FinExpenseProjectSelectDialog.vue'
import FinExpenseTaskLogSection from '../components/shared/FinExpenseTaskLogSection.vue'
import BoardExpenseInfoSection from '../components/board-expense/BoardExpenseInfoSection.vue'
import { useBoardExpenseForm } from '../composables/useBoardExpenseForm'

const {
  form,
  attaches,
  taskLogList,
  showProjectModal,
  opinion,
  switchType,
  route,
  actionController,
  flowState,
  shellActions,
  init,
  handleSelectProject,
  clearProject,
  handleUpdateField,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useBoardExpenseForm()

const sections = computed<FlowSectionItem[]>(() => [
  { id: 'section-base', title: '申请人信息', number: '01' },
  { id: 'section-info', title: '签单招待信息', number: '02' },
  { id: 'section-attaches', title: '附件区域', number: '03' },
  { id: 'section-logs', title: '审批记录', number: '04' }
])

const instructions = [
  '请填写用餐地点、招待人员、招待人数与用餐时间，并上传相应的用餐凭证。',
  '如与项目相关，请点击“关联项目”选择相应在建项目，也可点击“清空”取消关联。',
  '请填写预计费用与费用归属（中心、部门/项目），并详细说明招待事由。',
  '同类型附件尽量整理到一个文件中，便于财务部门归档核查。'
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
.board-expense-view {
  width: 100%;
}

.field-cell {
  display: flex;
  flex-direction: column;
  gap: 6px;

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

.board-attaches {
  width: 100%;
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
