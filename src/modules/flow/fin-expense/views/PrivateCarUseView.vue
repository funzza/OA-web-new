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
        number="01"
        title="申请信息"
        subtitle="申请人及所在部门基本信息"
      >
        <!-- 旧 :54 部门行内标签为「所在部门：」，经共享组件 orgLabel prop 对齐 -->
        <FinExpenseBaseInfoSection :form="baseInfoForm" org-label="所在部门" />
      </FlowSection>

      <!-- 区块 02: 用车与费用信息 -->
      <FlowSection
        id="section-car-use"
        number="02"
        title="用车与费用信息"
        subtitle="用车时间、车辆类型、起止地点与费用预估"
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
                />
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
              <el-input v-else :model-value="form.projectName || '-'" readonly />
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
        number="03"
        title="费用说明"
        subtitle="私车公用报销计算标准"
      >
        <PrivateCarFeeStandardTable />
      </FlowSection>

      <!-- 区块 04: 附件区域（旧 :193 行内标签「附件区域：」） -->
      <FlowSection id="section-attaches" number="04" title="附件区域" subtitle="项目凭证或补充单据">
        <OaAttachmentUpload
          v-model="attaches"
          :readonly="!flowState.isFormEdit"
          class="private-car-attaches"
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
 * 私车公用费用审批视图（T-0052 分片 C）
 * 对照旧前端：src/views/flow/form/fin_reimbursement/PrivateCarUse.vue
 * 单份模板按 flowState.isFormEdit 切换编辑/只读，附件与打印常驻。
 */

import { computed, onMounted, watch } from 'vue'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowInstructions from '@/flow/components/FlowInstructions.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import type { FlowSectionItem } from '@/flow/types'
import FinExpenseBaseInfoSection from '../components/shared/FinExpenseBaseInfoSection.vue'
import FinExpenseTaskLogSection from '../components/shared/FinExpenseTaskLogSection.vue'
import FinExpenseProjectSelectDialog from '../components/shared/FinExpenseProjectSelectDialog.vue'
import PrivateCarFeeStandardTable from '../components/private-car-use/PrivateCarFeeStandardTable.vue'
import type { FinExpenseFormBase } from '../types'
import { isRequiredEmpty } from '../utils/finExpensePure'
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

/** 关联项目是否未选（旧模板 :134 的 projectId != '' 判定） */
const isProjectEmpty = computed(() => isRequiredEmpty(form.projectId))

/** 申请人基础信息区展示用表单（新建/编辑态标题取计算值；查看/审批/归档态优先保留后端 wfBaseMsg.wfTitle） */
const baseInfoForm = computed<FinExpenseFormBase>(() => ({
  ...form,
  wfTitle:
    !route.query.wfInstId || flowState.value.isFormEdit
      ? defWfTitle.value || form.wfTitle
      : form.wfTitle || defWfTitle.value
}))

const sections = computed<FlowSectionItem[]>(() => [
  { id: 'section-base', title: '申请信息', number: '01' },
  { id: 'section-car-use', title: '用车与费用信息', number: '02' },
  { id: 'section-fee-standard', title: '费用说明', number: '03' },
  { id: 'section-attaches', title: '附件区域', number: '04' },
  { id: 'section-logs', title: '审批记录', number: '05' }
])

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

.full-width {
  width: 100%;
}

.sel-project-box {
  display: flex;
  align-items: center;
  gap: 8px;

  .clickable-input :deep(.el-input__wrapper) {
    cursor: pointer;
  }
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

  :deep(.print-none) {
    display: none !important;
  }
}
</style>
