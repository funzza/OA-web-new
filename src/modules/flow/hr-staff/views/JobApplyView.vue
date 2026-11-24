<script setup lang="ts">
/**
 * 求职申请流程视图组件（T-0048 分片 A）
 * 对照旧前端：src/views/flow/form/human_resource/JobApply.vue（929 行）
 * 依据：AGENTS.md §6、D15（单份 schema 驱动 6 状态多态）、D18（单文件 ≤ 400 行）
 *
 * 说明：FlowFieldGrid 采用单向 :model-value 绑定 + @change 回写，
 * 避免框架 emit 的浅拷贝整体替换响应式 form 对象（保持 composable 内引用不变）。
 */

import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import ProjectSelectDialog from '../components/ProjectSelectDialog.vue'
import JobWorkExperienceSection from '../components/job-recruit/JobWorkExperienceSection.vue'
import { formatDisplayWfTitle } from '../composables/hrStaffProgress'
import { useJobApplyForm } from '../composables/useJobApplyForm'

const {
  route,
  form,
  attachs,
  projectDialogVisible,
  defaultWfTitle,
  opinion,
  switchType,
  baseFields,
  candidateFields,
  projectFields,
  suggestFields,
  sections,
  sectionStatus,
  saveHint,
  flowState,
  isFormEdit,
  shellActions,
  actionController,
  openProjectDialog,
  handleProjectConfirm,
  handleProjectCancel,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useJobApplyForm()

function onFieldChange(key: string, value: unknown) {
  if (key in form) {
    Reflect.set(form, key, value)
  }
}

defineExpose({ form, actionController, handleProjectConfirm })
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    title="求职申请"
    eyebrow="HUMAN RESOURCES"
    :state="flowState"
    :actions="shellActions"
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
    @print="handlePrint"
  >
    <!-- 区块 01: 流程基础信息 -->
    <FlowSection
      id="section-base"
      number="01"
      title="流程基础信息"
      subtitle="流程标题与紧急程度"
      :status="sectionStatus['section-base']"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="baseFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      >
        <template #field-wfTitle-readonly>
          <span>{{ formatDisplayWfTitle(form.wfTitle || defaultWfTitle) }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 02: 求职者基本信息 -->
    <FlowSection
      id="section-candidate"
      number="02"
      title="求职者基本信息"
      subtitle="求职者信息与应聘岗位"
      :status="sectionStatus['section-candidate']"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="candidateFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      />
    </FlowSection>

    <!-- 区块 03: 项目关联（isProject 为 1 时才展示关联项目名称） -->
    <FlowSection
      id="section-project"
      number="03"
      title="项目关联"
      subtitle="是否与项目相关及关联项目"
      :status="sectionStatus['section-project']"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="projectFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      >
        <template #field-projectName>
          <div class="project-select-trigger" @click="openProjectDialog">
            <el-input :model-value="form.projectName" readonly placeholder="点击选择项目" />
          </div>
        </template>
        <template #field-projectName-readonly>
          <span>{{ form.projectName || '—' }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 04: 工作经历 -->
    <FlowSection
      id="section-experience"
      number="04"
      title="工作经历"
      subtitle="两段工作经历信息"
      :status="sectionStatus['section-experience']"
    >
      <JobWorkExperienceSection :form="form" :is-form-edit="isFormEdit" @change="onFieldChange" />
    </FlowSection>

    <!-- 区块 05: 申请人意见 -->
    <FlowSection
      id="section-suggest"
      number="05"
      title="申请人意见"
      :status="sectionStatus['section-suggest']"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="suggestFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      />
    </FlowSection>

    <!-- 区块 06: 附件区域 -->
    <FlowSection
      id="section-attach"
      number="06"
      title="附件区域"
      subtitle="相关附件上传与查看"
      :status="sectionStatus['section-attach']"
    >
      <OaAttachmentUpload v-model="attachs" :readonly="!isFormEdit" />
    </FlowSection>
  </FlowShell>

  <!-- 选择关联项目弹窗 -->
  <ProjectSelectDialog
    v-model:visible="projectDialogVisible"
    :project-id="form.projectId"
    @confirm="handleProjectConfirm"
    @cancel="handleProjectCancel"
  />
</template>

<style scoped lang="scss">
.project-select-trigger {
  width: 100%;
  cursor: pointer;
}
</style>
