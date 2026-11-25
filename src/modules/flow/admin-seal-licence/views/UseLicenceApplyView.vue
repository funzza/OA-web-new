<template>
  <div class="use-licence-apply-view">
    <FlowShell
      v-model:opinion="opinion"
      v-model:switch-type="switchType"
      v-model:show-back-dialog="actionController.backDirectVisible.value"
      v-model:show-sel-deal-man-dialog="actionController.selDealManVisible.value"
      v-model:show-rela-proc-dialog="actionController.relaProcVisible.value"
      title="证照使用申请单"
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
        subtitle="流程标题自动生成"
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
        subtitle="申请人、部门与关联项目"
        :status="sectionStatus['section-apply']"
        :status-text="applyPendingCount > 0 ? '待选项目' : '已完成'"
      >
        <FlowFieldGrid
          :model-value="form"
          :fields="applyFields"
          :is-form-edit="isFormEdit"
          @update:model-value="handleFormUpdate"
        >
          <!-- 关联项目名称：编辑态统一 flex 选择器（避免渐变主按钮塞入 #append 断层） -->
          <template #field-projectName>
            <PickerTriggerInput
              :model-value="form.projectName"
              placeholder="点击选择项目"
              button-text="选择项目"
              @pick="showProjectModal = true"
            />
          </template>
          <template #field-projectName-readonly>
            <span>{{ form.projectName || '—' }}</span>
          </template>
        </FlowFieldGrid>
      </FlowSection>

      <!-- 区块 03: 用证信息 -->
      <FlowSection
        id="section-usetime"
        number="03"
        title="用证信息"
        subtitle="拿证时间、还证时间与用途说明"
        :status="sectionStatus['section-usetime']"
        :status-text="useTimePendingCount > 0 ? `待填 ${useTimePendingCount} 项` : '已完成'"
      >
        <FlowFieldGrid
          :model-value="form"
          :fields="useTimeFields"
          :is-form-edit="isFormEdit"
          @update:model-value="handleFormUpdate"
        >
          <template #field-useTime>
            <el-date-picker
              v-model="form.useTime"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="请选择用证时间"
              class="oa-w-full"
            />
          </template>
          <template #field-useTime-readonly>
            <span>{{ formatDateDisplay(form.useTime) || '—' }}</span>
          </template>
          <template #field-backTime>
            <el-date-picker
              v-model="form.backTime"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="请选择预计还证时间"
              class="oa-w-full"
            />
          </template>
          <template #field-backTime-readonly>
            <span>{{ formatDateDisplay(form.backTime) || '—' }}</span>
          </template>
        </FlowFieldGrid>
      </FlowSection>

      <!-- 区块 04: 申请证照清单 -->
      <FlowSection
        id="section-licences"
        number="04"
        title="申请证照清单"
        subtitle="从证照信息库勾选用证照"
        :status="sectionStatus['section-licences']"
        :status-text="licencesPendingCount > 0 ? '待选证照' : '已完成'"
      >
        <template #extra>
          <el-button v-if="isFormEdit" type="primary" plain size="small" @click="addLicence">
            添加证照
          </el-button>
        </template>
        <LicenceRowsTable :rows="licences" :is-form-edit="isFormEdit" @delete="onLicenceDelete" />
      </FlowSection>
    </FlowShell>

    <!-- 证照添加弹窗（三页签：证照信息库/流程信息/证照类型） -->
    <LicenceSelectDialog
      v-model:visible="showLicenceModal"
      :wf-inst-id="gridWfInstId"
      :del-id="delId"
      @confirm="onLicenceConfirm"
      @cancel="showLicenceModal = false"
    />

    <!-- 关联项目选单（POST /busi/bid/page） -->
    <LicenceProjectSelectDialog
      v-model:visible="showProjectModal"
      @confirm="onProjectSelected"
      @cancel="showProjectModal = false"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * 证照使用申请流程视图（任务卡 T-0049 流程 1）
 * 对照旧前端 UseLicenceApply.vue（932 行）
 * 紧急程度旧模板整块注释不渲染（保持不渲染）；打印按钮旧为注释态（不显示打印）
 */

import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import type { FlowFieldSchema } from '@/flow/types'
import type { LicenceUseFormData } from '../types'
import LicenceRowsTable from '../components/licence/LicenceRowsTable.vue'
import LicenceSelectDialog from '../components/licence/LicenceSelectDialog.vue'
import LicenceProjectSelectDialog from '../components/licence/LicenceProjectSelectDialog.vue'
import PickerTriggerInput from '../components/seal-common/PickerTriggerInput.vue'
import { useUseLicenceForm } from '../composables/useUseLicenceForm'
import { formatDisplayWfTitle } from '../composables/formProgress'
import { formatDateDisplay } from '../utils/date'

const route = useRoute()
const {
  form,
  licences,
  delId,
  showLicenceModal,
  showProjectModal,
  gridWfInstId,
  opinion,
  switchType,
  sections,
  sectionStatus,
  applyPendingCount,
  useTimePendingCount,
  licencesPendingCount,
  saveHint,
  flowState,
  isFormEdit,
  flowActions,
  actionController,
  defaultWfTitle,
  addLicence,
  onLicenceConfirm,
  onLicenceDelete,
  onProjectSelected,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useUseLicenceForm()

const isProjectSelected = computed(() => String(form.isProject) === '1')

/** FlowFieldGrid 回写：合并到响应式表单对象 */
function handleFormUpdate(next: Partial<LicenceUseFormData>) {
  Object.assign(form, next)
}

const baseFields = computed<FlowFieldSchema[]>(() => [
  { key: 'wfTitle', label: '流程标题', type: 'text', span: 2, readonly: true }
])

const applyFields = computed<FlowFieldSchema[]>(() => {
  const fields: FlowFieldSchema[] = [
    { key: 'applyManName', label: '申请人', readonly: true },
    { key: 'orgName', label: '申请部门', readonly: true },
    { key: 'applyDate', label: '申请日期', readonly: true },
    {
      key: 'isProject',
      label: '是否与项目关联',
      type: 'select',
      options: [
        { label: '是', value: '1' },
        { label: '否', value: '0' }
      ]
    }
  ]
  // 与项目关联时展示项目名称/编号（旧 v-if form.isProject.value==1）
  if (isProjectSelected.value) {
    fields.push(
      { key: 'projectName', label: '关联项目名称', span: 2, slotName: 'field-projectName' },
      { key: 'projectCode', label: '关联项目编号', readonly: true }
    )
  }
  return fields
})

const useTimeFields = computed<FlowFieldSchema[]>(() => [
  { key: 'useTime', label: '拿证时间', required: true, slotName: 'field-useTime' },
  { key: 'backTime', label: '预计还证时间', required: true, slotName: 'field-backTime' },
  { key: 'useDay', label: '借证天数', required: true },
  {
    key: 'useDesc',
    label: '用途说明',
    type: 'textarea',
    span: 2,
    required: true,
    rows: 3,
    placeholder: '请输入用途说明..'
  }
])

defineExpose({ form, licences, delId })
</script>

<style scoped lang="scss">
.use-licence-apply-view {
  width: 100%;
}

:deep(.oa-w-full.el-date-editor) {
  --el-date-editor-width: 100%;
}
</style>
