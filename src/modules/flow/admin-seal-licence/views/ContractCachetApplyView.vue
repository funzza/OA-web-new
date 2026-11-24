<script setup lang="ts">
/**
 * 合同用章申报审批备案流程视图（任务卡 T-0049 · Subagent B 分片）
 * 对照旧前端：ContractCachetApply.vue（789 行）
 * - :30-36 双行大标题（企业名 + 备案表名+范本后缀）、:79-158 表单内容
 * - :163-172 用表说明 5 条、:186-188 万元提示弹框、:189 BuildModal flag=1 选单
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import type { FlowFieldSchema } from '@/flow/types'
import type { PccRecordFormData } from '../types'
import BuildProjectSelectDialog from '../components/seal-common/BuildProjectSelectDialog.vue'
import PickerTriggerInput from '../components/seal-common/PickerTriggerInput.vue'
import {
  CONTRACT_CACHET_INSTRUCTIONS,
  useContractCachetForm
} from '../composables/useContractCachetForm'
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
  contractPendingCount,
  saveHint,
  formEyebrow,
  formTitle,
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
} = useContractCachetForm()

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

// 申报基础信息：是否与项目关联 + 合同价(万元)（旧 :58-78）
const applyFields = computed<FlowFieldSchema[]>(() => [
  {
    key: 'isProject',
    label: '是否与项目关联',
    type: 'select',
    required: true,
    options: [
      { label: '是', value: '1' },
      { label: '否', value: '0' }
    ]
  },
  {
    key: 'projectPrice',
    label: '合同价(万元)',
    type: 'number',
    required: true,
    unit: '万元',
    placeholder: '请输入合同价'
  }
])

// 项目与合同信息：项目名称两行仅 isProject==1 时渲染（旧 :79-89）
const contractFields = computed<FlowFieldSchema[]>(() => {
  const fields: FlowFieldSchema[] = []
  if (String(form.isProject) === '1') {
    fields.push({
      key: 'projectName',
      label: '项目名称',
      span: 2,
      slotName: 'field-projectName',
      placeholder: '点击选择项目'
    })
  }
  fields.push(
    { key: 'contractNum', label: '申报合同编号', maxlength: 30 },
    {
      key: 'projectDesc',
      label: '项目主要概况',
      type: 'textarea',
      span: 2,
      rows: 5,
      placeholder: '请输入项目主要概况..'
    },
    {
      key: 'recReason',
      label: '项目经理部合同用章申报理由(须附后：完整定稿合同)',
      type: 'textarea',
      span: 2,
      rows: 5,
      placeholder: '请输入申报理由..'
    },
    { key: 'contractor', label: '承包人', required: true, maxlength: 30 },
    { key: 'recDate', label: '日期', readonly: true },
    { key: 'signatory', label: '合同签约方', required: true, maxlength: 30 }
  )
  return fields
})

/** FlowFieldGrid 回写：合并到响应式表单对象 */
function handleFormUpdate(next: Partial<PccRecordFormData>) {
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
    :title="formTitle"
    :eyebrow="formEyebrow"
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

    <!-- 区块 02: 申报基础信息 -->
    <FlowSection
      id="section-apply"
      number="02"
      title="申报基础信息"
      subtitle="项目关联与合同价"
      :status="sectionStatus['section-apply']"
      :status-text="applyPendingCount > 0 ? `待填 ${applyPendingCount} 项` : '已完成'"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="applyFields"
        :is-form-edit="isFormEdit"
        @update:model-value="handleFormUpdate"
      >
        <!-- 是否与项目关联只读态展示「是/否」（旧 :63 isProjectName） -->
        <template #field-isProject-readonly>
          <span>{{ form.isProjectName || '—' }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 03: 项目与合同信息 -->
    <FlowSection
      id="section-contract"
      number="03"
      title="项目与合同信息"
      subtitle="项目名称、编号与签约信息"
      :status="sectionStatus['section-contract']"
      :status-text="contractPendingCount > 0 ? `待填 ${contractPendingCount} 项` : '已完成'"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="contractFields"
        :is-form-edit="isFormEdit"
        @update:model-value="handleFormUpdate"
      >
        <!-- 项目名称可编辑态：统一 flex 选择器（旧 :84-86 sel-input） -->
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

    <!-- 用表说明（旧 :164-172 五条固定文案） -->
    <template #instructions>
      <div class="cachet-instructions">
        <h4>用表说明：</h4>
        <ol>
          <li v-for="(item, index) in CONTRACT_CACHET_INSTRUCTIONS" :key="index">
            {{ item }}
          </li>
        </ol>
      </div>
    </template>
  </FlowShell>

  <!-- 在建项目选单（旧 BuildModal flag=1） -->
  <BuildProjectSelectDialog
    v-model:visible="showProjectModal"
    :flag="1"
    @confirm="handleProjectSelected"
    @cancel="showProjectModal = false"
  />
</template>

<style scoped lang="scss">
.cachet-instructions {
  font-size: var(--font-size-small);
  color: var(--form-instructions-text);
  line-height: 1.8;

  h4 {
    margin: 0 0 6px 0;
    font-size: var(--font-size-base);
    color: var(--form-instructions-title);
    font-weight: 600;
  }

  ol {
    margin: 0;
    padding-left: 18px;

    li {
      margin-bottom: 4px;
    }
  }
}
</style>
