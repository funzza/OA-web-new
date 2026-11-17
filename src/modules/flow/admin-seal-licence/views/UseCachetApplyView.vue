<script setup lang="ts">
/**
 * 公章使用申请流程视图（任务卡 T-0049 · Subagent B 分片）
 * 对照旧前端：UseCachetApply.vue（796 行）
 * - :30-145 表单页签内容、:146-148 意见框、:150-157 流程图 / 日志页签
 * - :162 BuildModal flag=6 项目选单、:454-472 打印
 * 框架：FlowShell 三页签 + FlowSection 分节 + FlowFieldGrid 单份定义多态
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import type { FlowFieldSchema } from '@/flow/types'
import type { SealUseFormData } from '../types'
import BuildProjectSelectDialog from '../components/seal-common/BuildProjectSelectDialog.vue'
import { useUseCachetForm } from '../composables/useUseCachetForm'

const route = useRoute()
const {
  form,
  attachs,
  opinion,
  switchType,
  sealDescList,
  showProjectModal,
  sections,
  formTitle,
  defaultWfTitle,
  showProjectArea,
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
} = useUseCachetForm()

const baseFields = computed<FlowFieldSchema[]>(() => [
  {
    key: 'wfTitle',
    label: '流程标题',
    type: 'textarea',
    span: 2,
    readonly: true,
    rows: 1,
    placeholder: defaultWfTitle.value
  },
  { key: 'isHide', label: '隐私程度', slotName: 'field-isHide' }
])

// 申请信息区：关联项目两行仅在项目类分支或已回填项目编号时渲染（旧 :80、:92）
const applyFields = computed<FlowFieldSchema[]>(() => {
  const fields: FlowFieldSchema[] = [
    { key: 'applyManName', label: '申请人', readonly: true },
    { key: 'orgName', label: '申请部门', readonly: true },
    { key: 'applyDate', label: '申请日期', readonly: true }
  ]
  if (showProjectArea.value) {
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
  { key: 'sealDescs', label: '公章名称', span: 2, required: true, slotName: 'field-sealDescs' },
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

/** 公章名称只读展示：keyValue 映射字典 valueName */
const sealDescsText = computed(() => {
  const selected = form.sealDescs || []
  return selected
    .map((value) => {
      const match = sealDescList.value.find((item) => String(item.keyValue) === String(value))
      return match?.valueName || String(value)
    })
    .join('、')
})

/** FlowFieldGrid 回写：合并到响应式表单对象 */
function handleFormUpdate(next: Partial<SealUseFormData>) {
  Object.assign(form, next)
}

/** 隐私程度回写（EP 载荷为宽类型，收敛为字符串） */
function onIsHideChange(val: unknown) {
  form.isHide = (val ?? '') as string | number
}

/** 公章名称多选回写（EP 载荷为 (string | number)[]） */
function onSealDescsChange(val: unknown) {
  form.sealDescs = Array.isArray(val) ? (val as (string | number)[]) : []
}
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    v-model:show-back-dialog="actionController.backDirectVisible.value"
    v-model:show-sel-deal-man-dialog="actionController.selDealManVisible.value"
    v-model:show-rela-proc-dialog="actionController.relaProcVisible.value"
    :title="formTitle"
    eyebrow="ADMIN SEAL & LICENCE"
    :state="flowState"
    :actions="flowActions"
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
    <!-- 区块 01: 流程基础信息 -->
    <FlowSection id="section-base" number="01" title="流程基础信息" subtitle="流程标题与隐私程度">
      <FlowFieldGrid
        :model-value="form"
        :fields="baseFields"
        :is-form-edit="isFormEdit"
        @update:model-value="handleFormUpdate"
      >
        <template #field-wfTitle-readonly>
          <span>{{ form.wfTitle || defaultWfTitle }}</span>
        </template>
        <!-- 隐私程度可编辑态（旧 :45-55 radio 公开/隐私） -->
        <template #field-isHide>
          <el-radio-group :model-value="form.isHide" @update:model-value="onIsHideChange">
            <el-radio value="0">公开</el-radio>
            <el-radio value="1">隐私</el-radio>
          </el-radio-group>
        </template>
        <template #field-isHide-readonly>
          <span>{{ form.isHide === '1' ? '隐私' : '公开' }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 02: 申请信息 -->
    <FlowSection id="section-apply" number="02" title="申请信息" subtitle="申请人、部门与关联项目">
      <FlowFieldGrid
        :model-value="form"
        :fields="applyFields"
        :is-form-edit="isFormEdit"
        @update:model-value="handleFormUpdate"
      >
        <!-- 关联项目名称可编辑态：点击打开选单（旧 :85-87 sel-input） -->
        <template #field-projectName>
          <div class="sel-input" @click="openProjectModal">
            <el-input :model-value="form.projectName" placeholder="点击选择项目" readonly />
          </div>
        </template>
        <template #field-projectName-readonly>
          <span>{{ form.projectName || '—' }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 03: 用印信息 -->
    <FlowSection id="section-seal" number="03" title="用印信息" subtitle="公章名称与用途说明">
      <FlowFieldGrid
        :model-value="form"
        :fields="sealFields"
        :is-form-edit="isFormEdit"
        @update:model-value="handleFormUpdate"
      >
        <!-- 公章名称多选（旧 :100-107 checkbox，字典 sealDesc） -->
        <template #field-sealDescs>
          <el-checkbox-group :model-value="form.sealDescs" @update:model-value="onSealDescsChange">
            <el-checkbox v-for="(item, index) in sealDescList" :key="index" :value="item.keyValue">
              {{ item.valueName }}
            </el-checkbox>
          </el-checkbox-group>
        </template>
        <template #field-sealDescs-readonly>
          <span>{{ sealDescsText || '—' }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 04: 附件区域 -->
    <FlowSection id="section-attach" number="04" title="附件区域" subtitle="相关附件上传与查看">
      <OaAttachmentUpload v-model="attachs" :readonly="!isFormEdit" />
    </FlowSection>
  </FlowShell>

  <!-- 在建项目选单（旧 BuildModal flag=6） -->
  <BuildProjectSelectDialog
    v-model:visible="showProjectModal"
    :flag="6"
    @confirm="handleProjectSelected"
    @cancel="showProjectModal = false"
  />
</template>

<style scoped lang="scss">
.sel-input {
  width: 100%;
  cursor: pointer;

  :deep(.el-input__wrapper) {
    cursor: pointer;
  }
}
</style>
