<script setup lang="ts">
/**
 * 项目章使用申请流程视图（任务卡 T-0049 · Subagent B 分片）
 * 对照旧前端：ProjectSealUse.vue（765 行）
 * - :30-156 表单页签内容（公章名称行旧模板整块注释，保持不渲染）
 * - :172 CachetProjectModal 项目选单（/project/build/pageProjectAndBid）
 * 与公章使用视图的差异：isProject 下拉联动项目区、无隐私程度、无打印按钮
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import type { FlowFieldSchema } from '@/flow/types'
import type { SealUseFormData } from '../types'
import CachetProjectSelectDialog from '../components/seal-common/CachetProjectSelectDialog.vue'
import PickerTriggerInput from '../components/seal-common/PickerTriggerInput.vue'
import { useProjectSealUseForm } from '../composables/useProjectSealUseForm'
import { formatDisplayWfTitle } from '../composables/formProgress'

const route = useRoute()
const {
  form,
  attachs,
  opinion,
  switchType,
  showProjectModal,
  sections,
  sectionStatus,
  applyPendingCount,
  sealPendingCount,
  saveHint,
  defaultWfTitle,
  flowState,
  isFormEdit,
  flowActions,
  actionController,
  openProjectModal,
  handleProjectSelected,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useProjectSealUseForm()

const baseFields = computed<FlowFieldSchema[]>(() => [
  {
    key: 'wfTitle',
    label: '流程标题',
    type: 'textarea',
    span: 2,
    readonly: true,
    rows: 1,
    placeholder: formatDisplayWfTitle(defaultWfTitle.value)
  }
])

// 申请信息区：是否与项目关联为下拉，项目两行仅 isProject==1 时渲染（旧 :91、:103）
const applyFields = computed<FlowFieldSchema[]>(() => {
  const fields: FlowFieldSchema[] = [
    { key: 'applyManName', label: '申请人', readonly: true },
    { key: 'orgName', label: '申请部门', readonly: true },
    { key: 'applyDate', label: '申请日期', readonly: true },
    {
      key: 'isProject',
      label: '是否与项目关联',
      type: 'select',
      required: true,
      options: [
        { label: '是', value: '1' },
        { label: '否', value: '0' }
      ]
    }
  ]
  if (String(form.isProject) === '1') {
    fields.push(
      {
        key: 'projectName',
        label: '关联项目名称',
        span: 2,
        slotName: 'field-projectName',
        placeholder: '点击选择项目'
      },
      { key: 'projectCode', label: '关联项目编号', span: 2, readonly: true }
    )
  }
  return fields
})

const sealFields = computed<FlowFieldSchema[]>(() => [
  {
    key: 'useDesc',
    label: '用途说明',
    type: 'textarea',
    span: 2,
    required: true,
    rows: 3,
    placeholder: '请输入用途说明..'
  },
  { key: 'practiceSeal', label: '执业印鉴名称', maxlength: 30 }
])

/** FlowFieldGrid 回写：合并到响应式表单对象 */
function handleFormUpdate(next: Partial<SealUseFormData>) {
  Object.assign(form, next)
}

defineExpose({ form })
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    v-model:show-back-dialog="actionController.backDirectVisible.value"
    v-model:show-sel-deal-man-dialog="actionController.selDealManVisible.value"
    v-model:show-rela-proc-dialog="actionController.relaProcVisible.value"
    title="项目章使用申请单"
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
    <!-- 区块 01: 流程基础信息 -->
    <FlowSection
      id="section-base"
      number="01"
      title="流程基础信息"
      subtitle="流程标题"
      :status="sectionStatus['section-base']"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="baseFields"
        :is-form-edit="isFormEdit"
        @update:model-value="handleFormUpdate"
      >
        <template #field-wfTitle-readonly>
          <span>{{ formatDisplayWfTitle(form.wfTitle || defaultWfTitle) }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 02: 申请信息 -->
    <FlowSection
      id="section-apply"
      number="02"
      title="申请信息"
      subtitle="申请人、部门与项目关联"
      :status="sectionStatus['section-apply']"
      :status-text="applyPendingCount > 0 ? '待选项目' : '已完成'"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="applyFields"
        :is-form-edit="isFormEdit"
        @update:model-value="handleFormUpdate"
      >
        <!-- 是否与项目关联只读态展示「是/否」（旧 :82 isProjectName） -->
        <template #field-isProject-readonly>
          <span>{{ form.isProjectName || '—' }}</span>
        </template>
        <!-- 关联项目名称可编辑态：统一 flex 选择器（旧 :96-98 sel-input） -->
        <template #field-projectName>
          <PickerTriggerInput
            :model-value="form.projectName"
            placeholder="点击选择项目"
            button-text="选择项目"
            @pick="openProjectModal"
          />
        </template>
        <template #field-projectName-readonly>
          <span>{{ form.projectName || '—' }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 03: 用印信息（公章名称行旧模板注释，保持不渲染） -->
    <FlowSection
      id="section-seal"
      number="03"
      title="用印信息"
      subtitle="用途说明与执业印鉴"
      :status="sectionStatus['section-seal']"
      :status-text="sealPendingCount > 0 ? `待填 ${sealPendingCount} 项` : '已完成'"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="sealFields"
        :is-form-edit="isFormEdit"
        @update:model-value="handleFormUpdate"
      />
    </FlowSection>

    <!-- 区块 04: 附件区域 -->
    <FlowSection
      id="section-attach"
      number="04"
      title="附件区域"
      subtitle="相关附件上传与查看"
      :status="sectionStatus['section-attach']"
    >
      <OaAttachmentUpload v-model="attachs" :readonly="!isFormEdit" />
    </FlowSection>
  </FlowShell>

  <!-- 项目与投标联查选单（旧 CachetProjectModal） -->
  <CachetProjectSelectDialog
    v-model:visible="showProjectModal"
    @confirm="handleProjectSelected"
    @cancel="showProjectModal = false"
  />
</template>
