<template>
  <div class="hotel-expense-view">
    <FlowShell
      v-model:opinion="opinion"
      v-model:switch-type="switchType"
      v-model:show-back-dialog="actionController.backDirectVisible.value"
      v-model:show-sel-deal-man-dialog="actionController.selDealManVisible.value"
      v-model:show-rela-proc-dialog="actionController.relaProcVisible.value"
      title="招待费-住宿费月结审批"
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
      <!-- 区块 01: 申请人与住宿地点 -->
      <FlowSection
        id="section-base"
        number="01"
        title="申请人信息"
        subtitle="申请人、所在部门与住宿地点"
      >
        <!-- 旧 :55 部门行内标签为「所在部门：」，经共享组件 orgLabel prop 对齐 -->
        <FinExpenseBaseInfoSection :form="form" org-label="所在部门">
          <el-col :xs="24" :sm="12">
            <div class="field-cell">
              <label class="field-label required">住宿地点</label>
              <el-input v-model="form.location" :readonly="!flowState.isFormEdit" />
            </div>
          </el-col>
        </FinExpenseBaseInfoSection>
      </FlowSection>

      <!-- 区块 02: 住宿招待信息 -->
      <FlowSection
        id="section-info"
        number="02"
        title="住宿招待信息"
        subtitle="关联项目、住宿安排与费用预估"
      >
        <HotelExpenseInfoSection
          :form="form"
          :is-form-edit="flowState.isFormEdit"
          :days-display="daysDisplay"
          @update:field="handleUpdateField"
          @select-project="showProjectModal = true"
          @clear-project="clearProject"
        />
      </FlowSection>

      <!-- 区块 03: 附件区域（旧 HotelExpense.vue:169 行内标签「附件区域：」） -->
      <FlowSection id="section-attaches" number="03" title="附件区域" subtitle="住宿凭证或补充单据">
        <OaAttachmentUpload
          v-model="attaches"
          :readonly="!flowState.isFormEdit"
          class="hotel-attaches"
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
 * 招待费-住宿费月结审批视图（T-0052 分片 B）
 * 对照旧前端：src/views/flow/form/fin_reimbursement/HotelExpense.vue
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
import HotelExpenseInfoSection from '../components/hotel-expense/HotelExpenseInfoSection.vue'
import { useHotelExpenseForm } from '../composables/useHotelExpenseForm'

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
  daysDisplay,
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
} = useHotelExpenseForm()

const sections = computed<FlowSectionItem[]>(() => [
  { id: 'section-base', title: '申请人信息', number: '01' },
  { id: 'section-info', title: '住宿招待信息', number: '02' },
  { id: 'section-attaches', title: '附件区域', number: '03' },
  { id: 'section-logs', title: '审批记录', number: '04' }
])

const instructions = [
  '请填写住宿地点、招待人员、需用房间与入住/离开时间，入住天数由系统自动计算。',
  '如与项目相关，请点击“关联项目”选择相应在建项目，也可点击“清空”取消关联。',
  '请填写预计费用与费用归属（中心、部门/项目），并详细说明招待事由。',
  '涉及住宿费用月结的，请上传相应的住宿凭证；同类型附件尽量整理到一个文件中。'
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
.hotel-expense-view {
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

.hotel-attaches {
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
