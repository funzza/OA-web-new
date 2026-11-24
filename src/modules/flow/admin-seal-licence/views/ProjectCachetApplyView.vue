<script setup lang="ts">
/**
 * 实验室项目合同用章申报审批流程视图
 * 对照旧前端：admin_office/ProjectCachetApply.vue（879 行，基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 依据：T-0049、D15（6 状态量原样承接）、D18（单文件 ≤400 行、样式走令牌）
 * 旧模板仅「流程表单/流程图」两个页签按钮、打印按钮注释态，按框架统一三页签与无打印承接
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import type { FlowFieldSchema } from '@/flow/types'
import type { LabCcFormData } from '../types'
import { useLabProjectCachetForm } from '../composables/useLabProjectCachetForm'
import { mergeFormUpdate } from '../composables/sealSpecial'
import { formatDisplayWfTitle } from '../composables/formProgress'
import LabServiceTypeCheckboxGroup from '../components/seal-special/LabServiceTypeCheckboxGroup.vue'

const route = useRoute()
const {
  form,
  attachs,
  itemService,
  opinion,
  switchType,
  entName,
  sections,
  sectionStatus,
  basePendingCount,
  contractPendingCount,
  servicePendingCount,
  attachPendingCount,
  saveHint,
  defaultWfTitle,
  contractTypeText,
  flowState,
  isFormEdit,
  flowActions,
  actionController,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel
} = useLabProjectCachetForm()

/** 合同类别下拉（旧 :125-129：合同 0 / 委托单 1，数值型取值） */
const contractTypeOptions = [
  { label: '合同', value: 0 },
  { label: '委托单', value: 1 }
]

function onFormUpdate(next: Partial<LabCcFormData>) {
  mergeFormUpdate(form, next)
}

const baseFields = computed<FlowFieldSchema[]>(() => [
  { key: 'wfTitle', label: '流程标题', type: 'text', span: 2, readonly: true },
  { key: 'applyManName', label: '申请人', readonly: true },
  { key: 'applyDate', label: '申请日期', readonly: true },
  { key: 'orgName', label: '申请部门', readonly: true },
  { key: 'projectLeader', label: '项目负责人', required: true, placeholder: '请输入项目负责人' }
])

const contractFields = computed<FlowFieldSchema[]>(() => [
  {
    key: 'projectName',
    label: '项目名称',
    type: 'text',
    span: 2,
    required: true,
    placeholder: '请输入项目名称'
  },
  { key: 'totalServiceFee', label: '检测服务费总额(元)', type: 'number', required: true },
  { key: 'payType', label: '支付方式', required: true, placeholder: '请输入支付方式' },
  { key: 'projectAddr', label: '项目地址', required: true, placeholder: '请输入项目地址' },
  { key: 'dateContract', label: '合同签订日期', type: 'date', required: true },
  { key: 'contractType', label: '合同类别', required: true, slotName: 'field-contractType' }
])

const serviceFields = computed<FlowFieldSchema[]>(() => [
  { key: 'itemService', label: '检测服务项目类别', span: 2, slotName: 'field-itemService' },
  {
    key: 'projectContents',
    label: '备注',
    type: 'textarea',
    span: 2,
    required: true,
    rows: 3,
    maxlength: 256,
    placeholder: '请输入备注'
  }
])

defineExpose({ form, switchType })
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    title="试验室项目合同用章申报审批"
    eyebrow="ADMIN SEAL & LICENCE"
    :state="flowState"
    :actions="flowActions"
    :sections="sections"
    :section-status="sectionStatus"
    :save-hint="saveHint"
    :wf-inst-id="form.wfInstId"
    :wf-id="form.wfId"
    :proc-inst-id="route.query.procInstId as string"
    :task-id="route.query.taskId as string"
    :submitting="actionController.submitting.value"
    :show-back-dialog="actionController.backDirectVisible.value"
    :show-sel-deal-man-dialog="actionController.selDealManVisible.value"
    :show-rela-proc-dialog="actionController.relaProcVisible.value"
    @update:show-back-dialog="(val) => (actionController.backDirectVisible.value = val)"
    @update:show-sel-deal-man-dialog="(val) => (actionController.selDealManVisible.value = val)"
    @update:show-rela-proc-dialog="(val) => (actionController.relaProcVisible.value = val)"
    @confirm-deal-man="actionController.handleStaffConfirmed"
    @cancel-deal-man="actionController.handleStaffCancelled"
    @save="handleSave"
    @submit="handleSubmit"
    @finish-proc="handleFinishProc"
    @back-direct="handleBackDirect"
    @recall="handleRecall"
    @cancel="handleCancel"
  >
    <!-- 页头右侧展示单位名称（旧 :33-34 标题区 entName） -->
    <template #header-extra>
      <span v-if="entName" class="form-ent-name">{{ entName }}</span>
    </template>

    <!-- 区块 01: 申报基础信息 -->
    <FlowSection
      id="section-base"
      number="01"
      title="申报基础信息"
      subtitle="流程标题、申请人与项目负责人"
      :status="sectionStatus['section-base']"
      :status-text="basePendingCount > 0 ? `待填 ${basePendingCount} 项` : '已完成'"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="baseFields"
        :is-form-edit="isFormEdit"
        @update:model-value="onFormUpdate"
      >
        <template #field-wfTitle-readonly>
          <span>{{
            formatDisplayWfTitle(isFormEdit ? defaultWfTitle : form.wfTitle || defaultWfTitle)
          }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 02: 合同与项目信息 -->
    <FlowSection
      id="section-contract"
      number="02"
      title="合同与项目信息"
      subtitle="项目名称、费用、签订日期与合同类别"
      :status="sectionStatus['section-contract']"
      :status-text="contractPendingCount > 0 ? `待填 ${contractPendingCount} 项` : '已完成'"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="contractFields"
        :is-form-edit="isFormEdit"
        @update:model-value="onFormUpdate"
      >
        <!-- 合同类别可编辑态 -->
        <template #field-contractType>
          <el-select
            :model-value="form.contractType"
            placeholder="请选择合同类别"
            style="width: 100%"
            @update:model-value="(val) => (form.contractType = val as string | number)"
          >
            <el-option
              v-for="opt in contractTypeOptions"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </el-select>
        </template>
        <!-- 合同类别只读态（旧 :124 展示「合同/委托单」） -->
        <template #field-contractType-readonly>
          <span>{{ contractTypeText }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 03: 检测服务项目类别与备注 -->
    <FlowSection
      id="section-service"
      number="03"
      title="检测服务项目类别"
      subtitle="勾选本次合同涉及的检测服务类别并填写备注"
      :status="sectionStatus['section-service']"
      :status-text="servicePendingCount > 0 ? `待填 ${servicePendingCount} 项` : '已完成'"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="serviceFields"
        :is-form-edit="isFormEdit"
        @update:model-value="onFormUpdate"
      >
        <template #field-itemService>
          <LabServiceTypeCheckboxGroup v-model="itemService" :disabled="!isFormEdit" />
        </template>
        <template #field-itemService-readonly>
          <LabServiceTypeCheckboxGroup :model-value="itemService" disabled />
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 04: 附件区域 -->
    <FlowSection
      id="section-attach"
      number="04"
      title="附件区域"
      subtitle="合同及相关材料上传与查看"
      :status="sectionStatus['section-attach']"
      :status-text="attachPendingCount > 0 ? '待传附件' : '已完成'"
    >
      <OaAttachmentUpload v-model="attachs" :readonly="!isFormEdit" />
    </FlowSection>
  </FlowShell>
</template>

<style scoped lang="scss">
.form-ent-name {
  font-size: var(--font-size-small);
  color: var(--muted);
}
</style>
