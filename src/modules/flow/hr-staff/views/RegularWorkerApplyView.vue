<script setup lang="ts">
/**
 * 员工转正申请流程视图组件
 * 对照旧前端：RegularWorkerApply.vue（906 行，基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 任务卡：docs/tasks/T-0048.md §2.2 分片 C
 * 单份定义驱动 6 状态多态，桌面端与手机 H5 自适应
 */

import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import type { FlowFieldSchema } from '@/flow/types'
import ProjectSelectDialog from '../components/ProjectSelectDialog.vue'
import RelevanceFlowSection from '../components/regular-social/RelevanceFlowSection.vue'
import { HR_STAFF_IMPORTANCE_OPTIONS, formatDisplayWfTitle } from '../composables/hrStaffProgress'
import { useRegularWorkerForm } from '../composables/useRegularWorkerForm'

const route = useRoute()
const {
  form,
  attachs,
  relevanceFlowList,
  projectDialogVisible,
  opinion,
  switchType,
  flowState,
  shellActions,
  actionController,
  isFormEdit,
  sectionStatus,
  saveHint,
  isHRProcessTache,
  defWfTitle,
  openProjectDialog,
  closeProjectDialog,
  handleProjectConfirm,
  handleProjectClear,
  handleRelationFlowChange,
  saveRelevanceFlow,
  showLinkedFlow,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useRegularWorkerForm()

/** 分节导航（右侧填写导航与分节容器） */
const sections = [
  { id: 'section-base', number: '01', title: '流程基础信息', subtitle: '流程标题与紧急程度' },
  {
    id: 'section-apply',
    number: '02',
    title: '转正申请信息',
    subtitle: '入职记录关联、所在项目与试用期信息'
  },
  {
    id: 'section-attach',
    number: '03',
    title: '附件区域',
    subtitle: '试用期总结等证明材料上传与查看'
  }
]

const baseFields = computed<FlowFieldSchema[]>(() => [
  {
    key: 'wfTitle',
    label: '流程标题',
    type: 'text',
    span: 2,
    readonly: true,
    placeholder: defWfTitle.value
  },
  {
    key: 'importance',
    label: '紧急程度',
    type: 'select',
    options: HR_STAFF_IMPORTANCE_OPTIONS
  }
])

const applyFields = computed<FlowFieldSchema[]>(() => {
  const fields: FlowFieldSchema[] = [
    { key: 'applyManName', label: '申请人', readonly: true },
    { key: 'orgName', label: '所在部门', readonly: true }
  ]

  // 所在项目：旧 RegularWorkerApply.vue:99 的 v-if="isFormEdit || form.projectId.value != ''"
  if (isFormEdit.value || String(form.projectId ?? '') !== '') {
    fields.push({
      key: 'projectName',
      label: '所在项目',
      slotName: 'field-projectName',
      readonly: !isFormEdit.value
    })
  }

  fields.push(
    { key: 'applyDate', label: '申请日期', readonly: true },
    { key: 'postName', label: '岗位名称', required: true, placeholder: '请输入岗位名称' },
    { key: 'superior', label: '直属上级', required: true, placeholder: '请输入直属上级' },
    {
      key: 'principal',
      label: '中心/部门负责人',
      required: true,
      placeholder: '请输入中心/部门负责人'
    },
    { key: 'hireDate', label: '入职日期', type: 'date', required: true },
    { key: 'probationPeriodEndDate', label: '试用期结束日期', type: 'date', required: true },
    {
      key: 'probationPeriodSummary',
      label: '试用期个人总结',
      type: 'textarea',
      span: 2,
      required: true,
      rows: 5,
      placeholder: '请输入试用期个人总结..'
    }
  )
  return fields
})

/** FlowFieldGrid 编辑回写：原地写入同一响应式表单，保持对象身份不变 */
function onFieldChange(key: string, value: unknown) {
  if (key in form) {
    Reflect.set(form, key, value)
  }
}

defineExpose({ form, attachs, relevanceFlowList, projectDialogVisible })
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    title="员工转正申请"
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
      subtitle="包含流程标题与紧急程度"
      :status="sectionStatus['section-base']"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="baseFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      >
        <!-- 流程标题恒为只读，展示 defWfTitle（旧 44 行绑定 defWfTitle） -->
        <template #field-wfTitle-readonly>
          <span>{{ formatDisplayWfTitle(form.wfTitle || defWfTitle) }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 02: 转正申请信息 -->
    <FlowSection
      id="section-apply"
      number="02"
      title="转正申请信息"
      subtitle="入职记录关联、所在项目与试用期信息"
      :status="sectionStatus['section-apply']"
    >
      <!-- 员工入职记录（关联求职申请）：旧 63-97 行，仅非编辑态展示 -->
      <RelevanceFlowSection
        v-if="!isFormEdit"
        :relevance-flow-list="relevanceFlowList"
        :relation-job-apply-wf-inst-id="form.relationJobApplyWfInstId"
        :job-apply-wf-inst-id-name="form.jobApplyWfInstIdName"
        :is-h-r-process-tache="isHRProcessTache"
        @change="handleRelationFlowChange"
        @save="saveRelevanceFlow"
        @show-flow="showLinkedFlow"
      />

      <FlowFieldGrid
        :model-value="form"
        :fields="applyFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      >
        <!-- 所在项目：点击弹出项目选择（旧 104-107 行） -->
        <template #field-projectName>
          <div class="project-picker">
            <el-input
              :model-value="form.projectName"
              readonly
              placeholder="项目上人员请点击选择项目，非项目人员勿选"
              class="project-input"
              @click="openProjectDialog"
            />
            <el-button
              v-if="String(form.projectId ?? '') !== ''"
              type="success"
              size="small"
              @click="handleProjectClear"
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

    <!-- 区块 03: 附件区域 -->
    <FlowSection
      id="section-attach"
      number="03"
      title="附件区域"
      subtitle="相关证明材料上传与查看"
      :status="sectionStatus['section-attach']"
    >
      <OaAttachmentUpload v-model="attachs" :readonly="!isFormEdit" />
    </FlowSection>

    <!-- 选择关联项目（旧 226 行 project-list） -->
    <ProjectSelectDialog
      :visible="projectDialogVisible"
      :project-id="form.projectId"
      @update:visible="
        (val) => {
          if (!val) closeProjectDialog()
        }
      "
      @confirm="handleProjectConfirm"
      @cancel="closeProjectDialog"
    />
  </FlowShell>
</template>

<style scoped lang="scss">
.project-picker {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;

  .project-input {
    flex: 1;
    min-width: 0;

    :deep(.el-input__wrapper) {
      cursor: pointer;
    }
  }
}
</style>
