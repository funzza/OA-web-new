<template>
  <div class="performance-of-contract-view">
    <FlowShell
      v-model:opinion="opinion"
      v-model:switch-type="switchType"
      v-model:show-back-dialog="actionController.backDirectVisible.value"
      v-model:show-sel-deal-man-dialog="actionController.selDealManVisible.value"
      v-model:show-rela-proc-dialog="actionController.relaProcVisible.value"
      title="履约出场审批"
      eyebrow="FINANCE & EXPENSE"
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
      <!-- 额外「提交」按钮：旧 :19 `v-if='editable && isOprate'`，先落库再调度 -->
      <template #action-extra>
        <el-button
          v-if="canDoUpdate"
          type="primary"
          size="small"
          class="btn-do-update"
          @click="handleDoUpdate"
        >
          提交
        </el-button>
      </template>

      <!-- 区块 01: 申请人与部门信息 -->
      <FlowSection
        id="section-base"
        :number="sectionNumberOf('section-base')"
        title="申请信息"
        subtitle="申请人及所在部门基本信息"
        :status="progress.sectionStatus['section-base']"
      >
        <FinExpenseBaseInfoSection :form="baseInfoForm" org-label="所在部门" />
      </FlowSection>

      <!-- 区块 02: 履约信息 -->
      <FlowSection
        id="section-performance"
        :number="sectionNumberOf('section-performance')"
        title="履约信息"
        subtitle="履约事由、履约时间与关联项目"
        :status="progress.sectionStatus['section-performance']"
      >
        <el-row :gutter="16" class="form-row">
          <el-col :xs="24" :sm="12">
            <div class="field-cell">
              <label class="field-label required">履约事由</label>
              <el-select
                v-if="flowState.isFormEdit"
                v-model="form.cause"
                placeholder="请选择..."
                class="full-width"
              >
                <el-option
                  v-for="opt in causeOptions"
                  :key="opt.value"
                  :label="opt.text"
                  :value="opt.value"
                />
              </el-select>
              <el-input v-else :model-value="causeName(form.cause) || '-'" readonly />
            </div>
          </el-col>
          <el-col :xs="24" :sm="12">
            <div class="field-cell">
              <label class="field-label required">履约时间</label>
              <!-- 旧 :99 为自由文本输入、后端 flow_date 为 String，故保持文本输入 -->
              <el-input
                v-model="form.flowDate"
                :readonly="!flowState.isFormEdit"
                class="full-width"
              />
            </div>
          </el-col>
        </el-row>

        <el-row v-if="flowState.isFormEdit || !isProjectEmpty" :gutter="16" class="form-row">
          <el-col :span="24">
            <div class="field-cell">
              <label class="field-label">关联项目</label>
              <div v-if="flowState.isFormEdit" class="sel-project-box">
                <el-input
                  :model-value="form.projectName"
                  placeholder="请选择履约相应项目"
                  readonly
                  class="clickable-input"
                  @click="showProjectModal = true"
                >
                  <template #suffix>
                    <el-icon class="project-search-icon"><Search /></el-icon>
                  </template>
                </el-input>
                <el-button type="primary" plain size="small" @click="showProjectModal = true">
                  选择
                </el-button>
                <el-button
                  v-if="!isProjectEmpty"
                  link
                  type="danger"
                  size="small"
                  @click="clearProject"
                >
                  清空
                </el-button>
              </div>
              <div v-else class="ro-val" :class="{ 'is-empty': !form.projectName }">
                {{ form.projectName || '—' }}
              </div>
            </div>
          </el-col>
        </el-row>

        <el-row :gutter="16" class="form-row">
          <el-col :span="24">
            <div class="field-cell">
              <label class="field-label required">费用总计</label>
              <el-input
                v-model="form.totalCost"
                :readonly="totalCostReadonly"
                class="total-cost-input"
              />
            </div>
          </el-col>
        </el-row>
      </FlowSection>

      <!-- 区块 03: 出场人员及费用明细（添加按钮迁入 #extra，消除子表重复小标题） -->
      <FlowSection
        id="section-details"
        :number="sectionNumberOf('section-details')"
        title="出场人员及费用明细"
        subtitle="录入出场人员与各项费用，小计与总计自动汇总"
        :status="progress.sectionStatus['section-details']"
      >
        <template #extra>
          <el-button
            v-if="detailBasicEditable"
            type="primary"
            plain
            size="small"
            class="no-print btn-add-detail"
            @click="addDetailItem"
          >
            <el-icon><Plus /></el-icon> 添加
          </el-button>
        </template>
        <PerformanceDetailTable
          :items="items"
          :basic-editable="detailBasicEditable"
          :fee-editable="detailFeeEditable"
          @add-item="addDetailItem"
          @remove-item="deleteDetailItem"
          @recalc-row="recalcRow"
        />
      </FlowSection>

      <!-- 区块 04: 附件区域 -->
      <FlowSection
        id="section-attaches"
        :number="sectionNumberOf('section-attaches')"
        title="附件区域"
        subtitle="行程票据或补充单据"
        :status="progress.sectionStatus['section-attaches']"
      >
        <OaAttachmentUpload
          v-model="attaches"
          :readonly="!flowState.isFormEdit"
          class="performance-attaches"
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
import { Plus, Search } from '@element-plus/icons-vue'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import FinExpenseBaseInfoSection from '../components/shared/FinExpenseBaseInfoSection.vue'
import FinExpenseTaskLogSection from '../components/shared/FinExpenseTaskLogSection.vue'
import FinExpenseProjectSelectDialog from '../components/shared/FinExpenseProjectSelectDialog.vue'
import PerformanceDetailTable from '../components/performance-of-contract/PerformanceDetailTable.vue'
import type { FinExpenseFormBase } from '../types'
import { isRequiredEmpty } from '../utils/finExpensePure'
import {
  buildFinExpenseSections,
  computePerformanceOfContractProgress,
  getSectionNumber
} from '../composables/finExpenseProgress'
import { usePerformanceOfContractForm } from '../composables/usePerformanceOfContractForm'

const {
  form,
  items,
  attaches,
  showProjectModal,
  defWfTitle,
  causeOptions,
  detailBasicEditable,
  detailFeeEditable,
  totalCostReadonly,
  canDoUpdate,
  route,
  opinion,
  switchType,
  taskLogList,
  actionController,
  flowState,
  shellActions,
  init,
  recalcRow,
  addDetailItem,
  deleteDetailItem,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleDoUpdate,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint,
  handleSelectProject,
  clearProject
} = usePerformanceOfContractForm()

const isProjectEmpty = computed(() => isRequiredEmpty(form.projectId))

const baseInfoForm = computed<FinExpenseFormBase>(() => ({
  ...form,
  wfTitle:
    !route.query.wfInstId || flowState.value.isFormEdit
      ? defWfTitle.value || form.wfTitle
      : form.wfTitle || defWfTitle.value
}))

function causeName(value: string | number): string {
  const opt = causeOptions.find((item) => item.value === value)
  return opt?.text || ''
}

const BASE_SECTIONS = [
  { id: 'section-base', title: '申请信息' },
  { id: 'section-performance', title: '履约信息' },
  { id: 'section-details', title: '出场人员及费用明细' },
  { id: 'section-attaches', title: '附件区域' }
]

const sections = computed(() =>
  buildFinExpenseSections(BASE_SECTIONS, taskLogList.value.length > 0)
)
const sectionNumberOf = (id: string) => getSectionNumber(sections.value, id)

const progress = computed(() =>
  computePerformanceOfContractProgress({
    form,
    itemCount: items.value.length,
    attachCount: attaches.value.length,
    canDoUpdate: canDoUpdate.value,
    state: flowState.value
  })
)

const instructions = [
  '请按顺序填写表单：选择履约事由与履约时间，如与项目相关请选择相应项目。',
  '点击“添加”录入出场人员，逐项填写费用标准与各项费用，小计与费用总计自动汇总。',
  '各项费用请据实填写票据金额，未发生的费用项可留空。',
  '附件请上传行程票据、住宿发票等凭证材料。',
  '审批通过前如需调整明细，审批人可在“出场人员及费用明细”中修改后提交调度。',
  '其他未作说明的事项，一律以公司现行履约管理制度为准。'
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

defineExpose({ form })
</script>

<style scoped lang="scss">
.performance-of-contract-view {
  width: 100%;
}

.form-row {
  margin-bottom: 4px;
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

.full-width {
  width: 100%;
}

.total-cost-input :deep(.el-input__wrapper) {
  background-color: var(--bg);
}

.sel-project-box {
  display: flex;
  align-items: center;
  gap: 8px;

  .clickable-input {
    flex: 1;
    min-width: 0;

    :deep(.el-input__wrapper),
    :deep(.el-input__inner) {
      cursor: pointer;
    }
  }

  .project-search-icon {
    color: var(--muted);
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

  :deep(.print-none) {
    display: none !important;
  }
}
</style>
