<script setup lang="ts">
/**
 * 招聘申请流程视图组件（T-0048 分片 A）
 * 对照旧前端：src/views/flow/form/human_resource/RecruitApply.vue（1003 行）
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
import { formatDisplayWfTitle } from '../composables/hrStaffProgress'
import { RECRUIT_APPLY_INSTRUCTIONS, useRecruitApplyForm } from '../composables/useRecruitApplyForm'

const {
  route,
  form,
  attaches,
  projectDialogVisible,
  defaultWfTitle,
  opinion,
  switchType,
  baseFields,
  applicantFields,
  requirementFields,
  projectFields,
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
  handleClearProject,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useRecruitApplyForm()

function onFieldChange(key: string, value: unknown) {
  if (key in form) {
    Reflect.set(form, key, value)
  }
}

defineExpose({ form })
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    title="招聘申请"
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

    <!-- 区块 02: 招聘申请基本信息 -->
    <FlowSection
      id="section-applicant"
      number="02"
      title="招聘申请基本信息"
      subtitle="招聘岗位与期望到岗时间"
      :status="sectionStatus['section-applicant']"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="applicantFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      />
    </FlowSection>

    <!-- 区块 03: 招聘要求 -->
    <FlowSection
      id="section-requirement"
      number="03"
      title="招聘要求"
      subtitle="性别、年龄、学历与岗位职责等要求"
      :status="sectionStatus['section-requirement']"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="requirementFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      >
        <!-- 年龄上下限（requireAge 为 1 时展示） -->
        <template #field-requireAgeRange>
          <div class="age-range-group">
            <el-input
              :model-value="form.requireAgeMin"
              placeholder="xx岁"
              @update:model-value="(val) => onFieldChange('requireAgeMin', val)"
            />
            <span class="age-range-sep">至</span>
            <el-input
              :model-value="form.requireAgeMax"
              placeholder="xx岁"
              @update:model-value="(val) => onFieldChange('requireAgeMax', val)"
            />
          </div>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 04: 项目关联 -->
    <FlowSection
      v-if="projectFields.length > 0"
      id="section-project"
      number="04"
      title="项目关联"
      subtitle="与项目相关时选择相应项目"
      :status="sectionStatus['section-project']"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="projectFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      >
        <template #field-projectName>
          <div class="project-select-trigger">
            <span class="project-select-area" @click="openProjectDialog">
              <el-input
                :model-value="form.projectName"
                readonly
                placeholder="如与项目相关请选择相应项目"
              />
            </span>
            <el-button
              v-if="form.projectId !== ''"
              class="btn-clear-project"
              size="small"
              @click="handleClearProject"
            >
              清空
            </el-button>
          </div>
        </template>
        <template #field-projectName-readonly>
          <span>{{ form.projectName || '—' }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 05: 附件区域 -->
    <FlowSection
      id="section-attach"
      number="05"
      title="附件区域"
      subtitle="相关附件上传与查看"
      :status="sectionStatus['section-attach']"
    >
      <OaAttachmentUpload v-model="attaches" :readonly="!isFormEdit" />
    </FlowSection>

    <!-- 用表说明（旧 RecruitApply.vue:244-256） -->
    <template #instructions>
      <div class="recruit-instructions">
        <h4>用表说明：</h4>
        <p v-for="(item, idx) in RECRUIT_APPLY_INSTRUCTIONS" :key="idx">{{ item }}</p>
      </div>
    </template>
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
.age-range-group {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}

.age-range-sep {
  flex-shrink: 0;
  font-size: var(--font-size-small);
  color: var(--muted);
}

.project-select-trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}

.project-select-area {
  flex: 1;
  min-width: 0;
  cursor: pointer;
}

.btn-clear-project {
  flex-shrink: 0;
}

.recruit-instructions {
  font-size: var(--font-size-small);
  color: var(--muted);
  line-height: 1.8;

  h4 {
    margin: 0 0 6px;
    font-size: var(--font-size-base);
    color: var(--text);
    font-weight: 600;
  }

  p {
    margin: 0;
  }
}
</style>
