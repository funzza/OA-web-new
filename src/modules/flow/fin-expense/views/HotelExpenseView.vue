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
      <!-- 区块 01: 申请人与住宿地点 -->
      <FlowSection
        id="section-base"
        :number="sectionNumberOf('section-base')"
        title="申请人信息"
        subtitle="申请人、所在部门与住宿地点"
        :status="progress.sectionStatus['section-base']"
      >
        <FinExpenseBaseInfoSection :form="form" org-label="所在部门">
          <el-col :xs="24" :sm="12">
            <div class="field-cell">
              <label class="field-label required">住宿地点</label>
              <el-input v-if="flowState.isFormEdit" v-model="form.location" />
              <div v-else class="ro-val" :class="{ 'is-empty': !form.location }">
                {{ form.location || '—' }}
              </div>
            </div>
          </el-col>
        </FinExpenseBaseInfoSection>
      </FlowSection>

      <!-- 区块 02: 住宿招待信息 -->
      <FlowSection
        id="section-info"
        :number="sectionNumberOf('section-info')"
        title="住宿招待信息"
        subtitle="关联项目、住宿安排与费用预估"
        :status="progress.sectionStatus['section-info']"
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

      <!-- 区块 03: 附件区域 -->
      <FlowSection
        id="section-attaches"
        :number="sectionNumberOf('section-attaches')"
        title="附件区域"
        subtitle="住宿凭证或补充单据"
        :status="progress.sectionStatus['section-attaches']"
      >
        <OaAttachmentUpload
          v-model="attaches"
          :readonly="!flowState.isFormEdit"
          class="hotel-attaches"
        />
      </FlowSection>

      <!-- 流程审批记录 -->
      <FinExpenseTaskLogSection :logs="taskLogList" :number="sectionNumberOf('section-logs')" />

      <!-- 填表说明（统一走 FlowShell #instructions 插槽） -->
      <template v-if="flowState.isFormEdit" #instructions>
        <ol class="instructions-list no-print">
          <li v-for="(item, idx) in instructions" :key="idx">{{ item }}</li>
        </ol>
      </template>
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
import { computed, onMounted, watch } from 'vue'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import FinExpenseBaseInfoSection from '../components/shared/FinExpenseBaseInfoSection.vue'
import FinExpenseProjectSelectDialog from '../components/shared/FinExpenseProjectSelectDialog.vue'
import FinExpenseTaskLogSection from '../components/shared/FinExpenseTaskLogSection.vue'
import HotelExpenseInfoSection from '../components/hotel-expense/HotelExpenseInfoSection.vue'
import {
  buildFinExpenseSections,
  computeHotelExpenseProgress,
  getSectionNumber
} from '../composables/finExpenseProgress'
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

const BASE_SECTIONS = [
  { id: 'section-base', title: '申请人信息' },
  { id: 'section-info', title: '住宿招待信息' },
  { id: 'section-attaches', title: '附件区域' }
]

const sections = computed(() =>
  buildFinExpenseSections(BASE_SECTIONS, taskLogList.value.length > 0)
)
const sectionNumberOf = (id: string) => getSectionNumber(sections.value, id)

const progress = computed(() =>
  computeHotelExpenseProgress({
    form,
    attachCount: attaches.value.length,
    state: flowState.value
  })
)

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

defineExpose({ form, daysDisplay })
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

.ro-val {
  min-height: 36px;
  display: flex;
  align-items: center;
  padding: 6px 12px;
  border-radius: var(--radius-input);
  background: var(--surface-2);
  font-size: var(--font-size-small);
  line-height: 1.5;
  color: var(--readonly-text);
  word-break: break-word;

  &.is-empty {
    color: var(--muted);
  }
}

.hotel-attaches {
  width: 100%;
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
