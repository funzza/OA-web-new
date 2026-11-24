<template>
  <div class="private-car-use-view">
    <FlowShell
      v-model:opinion="opinion"
      v-model:switch-type="switchType"
      v-model:show-back-dialog="actionController.backDirectVisible.value"
      v-model:show-sel-deal-man-dialog="actionController.selDealManVisible.value"
      v-model:show-rela-proc-dialog="actionController.relaProcVisible.value"
      title="私车公用费用审批"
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

      <!-- 区块 02: 用车与费用信息 -->
      <FlowSection
        id="section-car-use"
        :number="sectionNumberOf('section-car-use')"
        title="用车与费用信息"
        subtitle="用车时间、车辆类型、起止地点与费用预估"
        :status="progress.sectionStatus['section-car-use']"
      >
        <el-row :gutter="16" class="form-row">
          <el-col :xs="24" :sm="12">
            <div class="field-cell">
              <label class="field-label required">用车时间</label>
              <el-date-picker
                v-if="flowState.isFormEdit"
                v-model="form.useDate"
                type="date"
                value-format="YYYY-MM-DD"
                placeholder=""
                style="width: 100%"
                class="full-width"
              />
              <el-input v-else :model-value="form.useDate || '-'" readonly />
            </div>
          </el-col>
          <el-col :xs="24" :sm="12">
            <div class="field-cell">
              <label class="field-label required">车辆类型</label>
              <el-select v-if="flowState.isFormEdit" v-model="form.carType" class="full-width">
                <!-- 旧 carTypeOptions :485 首项为空值占位选项，原样保留 -->
                <el-option label="请选择车辆类型" value="" />
                <el-option
                  v-for="opt in carTypeOptions"
                  :key="opt.value"
                  :label="opt.text"
                  :value="opt.value"
                />
              </el-select>
              <el-input v-else :model-value="form.carTypeName || '-'" readonly />
            </div>
          </el-col>
        </el-row>

        <el-row :gutter="16" class="form-row">
          <el-col :xs="24" :sm="12">
            <div class="field-cell">
              <label class="field-label required">起始地</label>
              <el-input v-model="form.beginLocation" :readonly="!flowState.isFormEdit" />
            </div>
          </el-col>
          <el-col :xs="24" :sm="12">
            <div class="field-cell">
              <label class="field-label required">目的地</label>
              <el-input v-model="form.endLocation" :readonly="!flowState.isFormEdit" />
            </div>
          </el-col>
        </el-row>

        <el-row :gutter="16" class="form-row">
          <el-col :xs="24" :sm="12">
            <div class="field-cell">
              <label class="field-label required">往返公里数</label>
              <el-input v-model="form.miles" :readonly="!flowState.isFormEdit" />
            </div>
          </el-col>
          <el-col :xs="24" :sm="12">
            <div class="field-cell">
              <label class="field-label required">随行人员及人数</label>
              <el-input v-model="form.colleague" :readonly="!flowState.isFormEdit" />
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
                  placeholder="如与项目相关请选择相应项目"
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
          <el-col :xs="24" :sm="12">
            <div class="field-cell">
              <label class="field-label required">是否有公共交通</label>
              <el-radio-group v-if="flowState.isFormEdit" v-model="form.havePublicTransport">
                <el-radio
                  v-for="opt in publicTransportOptions"
                  :key="opt.value"
                  :value="opt.value"
                  >{{ opt.text }}</el-radio
                >
              </el-radio-group>
              <el-input v-else :model-value="form.havePublicTransportName || '-'" readonly />
            </div>
          </el-col>
          <el-col :xs="24" :sm="12">
            <div class="field-cell">
              <label class="field-label required">费用归属</label>
              <el-input
                v-model="form.costOrg"
                :readonly="!flowState.isFormEdit"
                :placeholder="flowState.isFormEdit ? '（中心、部门/项目）' : ''"
              />
            </div>
          </el-col>
        </el-row>

        <el-row :gutter="16" class="form-row">
          <el-col :span="24">
            <div class="field-cell">
              <label class="field-label required">预计费用（不含过路过桥费）</label>
              <el-input v-model="form.expense" :readonly="!flowState.isFormEdit" />
            </div>
          </el-col>
        </el-row>

        <el-row :gutter="16" class="form-row">
          <el-col :span="24">
            <div class="field-cell">
              <label class="field-label required">用车事由</label>
              <el-input
                v-model="form.reason"
                type="textarea"
                :rows="5"
                :readonly="!flowState.isFormEdit"
              />
            </div>
          </el-col>
        </el-row>
      </FlowSection>

      <!-- 区块 03: 报销标准说明 -->
      <FlowSection
        id="section-fee-standard"
        :number="sectionNumberOf('section-fee-standard')"
        title="费用说明"
        subtitle="私车公用报销计算标准"
      >
        <PrivateCarFeeStandardTable />
      </FlowSection>

      <!-- 区块 04: 附件区域 -->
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
          class="private-car-attaches"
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
import { Search } from '@element-plus/icons-vue'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import FinExpenseBaseInfoSection from '../components/shared/FinExpenseBaseInfoSection.vue'
import FinExpenseTaskLogSection from '../components/shared/FinExpenseTaskLogSection.vue'
import FinExpenseProjectSelectDialog from '../components/shared/FinExpenseProjectSelectDialog.vue'
import PrivateCarFeeStandardTable from '../components/private-car-use/PrivateCarFeeStandardTable.vue'
import type { FinExpenseFormBase } from '../types'
import { isRequiredEmpty } from '../utils/finExpensePure'
import {
  buildFinExpenseSections,
  computePrivateCarUseProgress,
  getSectionNumber
} from '../composables/finExpenseProgress'
import { usePrivateCarUseForm } from '../composables/usePrivateCarUseForm'

const {
  form,
  attaches,
  showProjectModal,
  defWfTitle,
  carTypeOptions,
  publicTransportOptions,
  route,
  opinion,
  switchType,
  taskLogList,
  actionController,
  flowState,
  shellActions,
  init,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint,
  handleSelectProject,
  clearProject
} = usePrivateCarUseForm()

const isProjectEmpty = computed(() => isRequiredEmpty(form.projectId))

const baseInfoForm = computed<FinExpenseFormBase>(() => ({
  ...form,
  wfTitle:
    !route.query.wfInstId || flowState.value.isFormEdit
      ? defWfTitle.value || form.wfTitle
      : form.wfTitle || defWfTitle.value
}))

const BASE_SECTIONS = [
  { id: 'section-base', title: '申请信息' },
  { id: 'section-car-use', title: '用车与费用信息' },
  { id: 'section-fee-standard', title: '费用说明' },
  { id: 'section-attaches', title: '附件区域' }
]

const sections = computed(() =>
  buildFinExpenseSections(BASE_SECTIONS, taskLogList.value.length > 0)
)
const sectionNumberOf = (id: string) => getSectionNumber(sections.value, id)

const progress = computed(() =>
  computePrivateCarUseProgress({
    form,
    attachCount: attaches.value.length,
    state: flowState.value
  })
)

const instructions = [
  '请按顺序填写表单：选择用车时间与车辆类型，填写起止地点、往返公里数与随行人员。',
  '如与项目相关，请在“关联项目”中选择相应项目；无需关联时可留空。',
  '“预计费用”按下方费用说明标准计算，不含过路过桥费。',
  '请据实填写用车事由，涉及接待、差旅等事项的应一并说明。',
  '附件请上传行程单据、票据扫描件等凭证材料。',
  '在“递交纸质单据”节点，流程发起人应点击表单右上角“打印”按钮打印表单，与纸质单一并交至财务部门。',
  '其他未作说明的事项，一律以公司现行财务制度为准。'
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

defineExpose({ form, carTypeOptions, publicTransportOptions })
</script>

<style scoped lang="scss">
.private-car-use-view {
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

.full-width,
:deep(.el-date-editor.el-input) {
  width: 100%;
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
    size: A4 portrait;
    margin: 10mm;
  }

  :deep(.print-none) {
    display: none !important;
  }
}
</style>
