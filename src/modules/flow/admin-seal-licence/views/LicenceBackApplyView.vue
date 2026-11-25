<template>
  <div class="licence-back-apply-view">
    <FlowShell
      v-model:opinion="opinion"
      v-model:switch-type="switchType"
      v-model:show-back-dialog="actionController.backDirectVisible.value"
      v-model:show-sel-deal-man-dialog="actionController.selDealManVisible.value"
      v-model:show-rela-proc-dialog="actionController.relaProcVisible.value"
      title="证照返还申请单"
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
            <span>{{ formatDisplayWfTitle(defWfTitle) }}</span>
          </template>
        </FlowFieldGrid>
      </FlowSection>

      <!-- 区块 02: 证照申请单 -->
      <FlowSection
        id="section-usewf"
        number="02"
        title="证照申请单"
        subtitle="选择待归还的证照申请单"
        :status="sectionStatus['section-usewf']"
        :status-text="useWfPendingCount > 0 ? '待选申请单' : '已完成'"
      >
        <FlowFieldGrid
          :model-value="form"
          :fields="useWfFields"
          :is-form-edit="isFormEdit"
          @update:model-value="handleFormUpdate"
        >
          <!-- 证照申请单：编辑态点击选单（统一 flex 选择器） -->
          <template #field-useWfTitle>
            <PickerTriggerInput
              :model-value="form.useWfTitle"
              placeholder="点击选择证照申请单"
              button-text="选择申请单"
              @pick="showApplyModal = true"
            />
          </template>
          <template #field-useWfTitle-readonly>
            <span>{{ form.useWfTitle || '—' }}</span>
          </template>
        </FlowFieldGrid>
      </FlowSection>

      <!-- 区块 03: 申请信息 -->
      <FlowSection
        id="section-apply"
        number="03"
        title="申请信息"
        subtitle="申请人、部门与返还日期"
        :status="sectionStatus['section-apply']"
        :status-text="applyPendingCount > 0 ? '待填返还日期' : '已完成'"
      >
        <FlowFieldGrid
          :model-value="form"
          :fields="applyFields"
          :is-form-edit="isFormEdit"
          @update:model-value="handleFormUpdate"
        >
          <template #field-backDate>
            <el-date-picker
              v-model="form.backDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="请选择返还日期"
              class="oa-w-full"
            />
          </template>
          <template #field-backDate-readonly>
            <span>{{ formatDateDisplay(form.backDate) || '—' }}</span>
          </template>
        </FlowFieldGrid>
      </FlowSection>

      <!-- 区块 04: 证照清单 -->
      <FlowSection
        id="section-licences"
        number="04"
        title="证照清单"
        subtitle="按申请单拉取的待归还证照"
        :status="sectionStatus['section-licences']"
      >
        <LicenceBackRowsTable
          :rows="selLicences"
          :is-form-edit="isFormEdit"
          @edit="openReasonEdit"
        />
      </FlowSection>
    </FlowShell>

    <!-- 证照申请单选弹窗 -->
    <LicenceApplyGrid
      v-model:visible="showApplyModal"
      @ok="onApplySelected"
      @cancel="showApplyModal = false"
    />

    <!-- 未归还原因编辑弹窗 -->
    <LicenceBackReasonDialog
      v-model:visible="showReasonModal"
      :not-back-reason="currentReasonRow?.notBackReason ?? ''"
      :remark="currentReasonRow?.remark ?? ''"
      :reason-options="reasonList"
      @confirm="onReasonConfirm"
      @cancel="showReasonModal = false"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * 证照返还申请流程视图（任务卡 T-0049 流程 2）
 * 对照旧前端 LicenceBackApply.vue（752 行）
 * 旧页面标题为「证照返还申请单」；打印按钮旧为注释态（不显示打印）；
 * 保存不做表单校验（旧校验代码被注释，保持原状）
 */

import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import type { FlowFieldSchema } from '@/flow/types'
import type { LicenceBackFormData } from '../types'
import LicenceBackRowsTable from '../components/licence/LicenceBackRowsTable.vue'
import LicenceApplyGrid from '../components/licence/LicenceApplyGrid.vue'
import LicenceBackReasonDialog from '../components/licence/LicenceBackReasonDialog.vue'
import PickerTriggerInput from '../components/seal-common/PickerTriggerInput.vue'
import { useLicenceBackForm } from '../composables/useLicenceBackForm'
import { formatDisplayWfTitle } from '../composables/formProgress'
import { formatDateDisplay } from '../utils/date'

const route = useRoute()
const {
  form,
  selLicences,
  reasonList,
  showApplyModal,
  showReasonModal,
  currentReasonRow,
  opinion,
  switchType,
  sections,
  sectionStatus,
  useWfPendingCount,
  applyPendingCount,
  saveHint,
  flowState,
  isFormEdit,
  flowActions,
  actionController,
  defWfTitle,
  onApplySelected,
  openReasonEdit,
  onReasonConfirm,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useLicenceBackForm()

/** FlowFieldGrid 回写：合并到响应式表单对象 */
function handleFormUpdate(next: Partial<LicenceBackFormData>) {
  Object.assign(form, next)
}

const baseFields = computed<FlowFieldSchema[]>(() => [
  { key: 'wfTitle', label: '流程标题', type: 'text', span: 2, readonly: true }
])

const useWfFields = computed<FlowFieldSchema[]>(() => [
  { key: 'useWfTitle', label: '证照申请单', span: 2, slotName: 'field-useWfTitle' }
])

const applyFields = computed<FlowFieldSchema[]>(() => [
  { key: 'applyManName', label: '申请人', readonly: true },
  { key: 'orgName', label: '申请部门', readonly: true },
  { key: 'applyDate', label: '申请日期', readonly: true },
  { key: 'backDate', label: '返还日期', required: true, slotName: 'field-backDate' },
  {
    key: 'remark',
    label: '备注',
    type: 'textarea',
    span: 2,
    maxlength: 256,
    rows: 3,
    placeholder: '请输入备注..'
  }
])
</script>

<style scoped lang="scss">
.licence-back-apply-view {
  width: 100%;
}

:deep(.oa-w-full.el-date-editor) {
  --el-date-editor-width: 100%;
}
</style>
