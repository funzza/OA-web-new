<template>
  <div class="licence-transfer-apply-view">
    <FlowShell
      v-model:opinion="opinion"
      v-model:switch-type="switchType"
      v-model:show-back-dialog="actionController.backDirectVisible.value"
      v-model:show-sel-deal-man-dialog="actionController.selDealManVisible.value"
      v-model:show-rela-proc-dialog="actionController.relaProcVisible.value"
      title="证照转出、借调、注销申请"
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

      <!-- 区块 02: 申请信息 -->
      <FlowSection
        id="section-apply"
        number="02"
        title="申请信息"
        subtitle="申请人、部门与办理类型"
        :status="sectionStatus['section-apply']"
      >
        <FlowFieldGrid
          :model-value="form"
          :fields="applyFields"
          :is-form-edit="isFormEdit"
          @update:model-value="handleFormUpdate"
        />
      </FlowSection>

      <!-- 区块 03: 接收单位信息 -->
      <FlowSection
        id="section-receiver"
        number="03"
        title="接收单位信息"
        subtitle="接收单位、联系人与备注说明"
        :status="sectionStatus['section-receiver']"
      >
        <FlowFieldGrid
          :model-value="form"
          :fields="receiverFields"
          :is-form-edit="isFormEdit"
          @update:model-value="handleFormUpdate"
        />
      </FlowSection>

      <!-- 区块 04: 证照明细 -->
      <FlowSection
        id="section-licences"
        number="04"
        title="证照明细"
        subtitle="从证照信息库勾选证照"
        :status="sectionStatus['section-licences']"
        :status-text="licencesPendingCount > 0 ? '待选证照' : '已完成'"
      >
        <template #extra>
          <el-button v-if="isFormEdit" type="primary" plain size="small" @click="addLicence">
            添加证照
          </el-button>
        </template>
        <LicenceTransferRowsTable
          :rows="licences"
          :is-form-edit="isFormEdit"
          @delete="onLicenceDelete"
        />
      </FlowSection>

      <!-- 区块 05: 附件区域 -->
      <FlowSection
        id="section-attaches"
        number="05"
        title="附件区域"
        subtitle="相关证明材料上传与查看"
        :status="sectionStatus['section-attaches']"
      >
        <OaAttachmentUpload v-model="attaches" :readonly="!isFormEdit" />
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
  </div>
</template>

<script setup lang="ts">
/**
 * 证照转出、借调、注销申请流程视图（任务卡 T-0049 流程 3）
 * 对照旧前端 LicenceTransferApply.vue（922 行）
 * 旧页面打印按钮启用（canPrint: true）；旧模板仅「流程表单/流程图」两个页签按钮，
 * 按框架统一三页签承接（核对表 §1 已登记）
 */

import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import type { FlowFieldSchema } from '@/flow/types'
import type { LicenceTransferFormData } from '../types'
import LicenceTransferRowsTable from '../components/licence/LicenceTransferRowsTable.vue'
import LicenceSelectDialog from '../components/licence/LicenceSelectDialog.vue'
import { useLicenceTransferForm } from '../composables/useLicenceTransferForm'
import { formatDisplayWfTitle } from '../composables/formProgress'

const route = useRoute()
const {
  form,
  licences,
  attaches,
  delId,
  showLicenceModal,
  gridWfInstId,
  typeOptions,
  opinion,
  switchType,
  sections,
  sectionStatus,
  licencesPendingCount,
  saveHint,
  flowState,
  isFormEdit,
  flowActions,
  actionController,
  defWfTitle,
  addLicence,
  onLicenceConfirm,
  onLicenceDelete,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useLicenceTransferForm()

/** FlowFieldGrid 回写：合并到响应式表单对象 */
function handleFormUpdate(next: Partial<LicenceTransferFormData>) {
  Object.assign(form, next)
}

const baseFields = computed<FlowFieldSchema[]>(() => [
  { key: 'wfTitle', label: '流程标题', type: 'text', span: 2, readonly: true }
])

const applyFields = computed<FlowFieldSchema[]>(() => [
  { key: 'applyManName', label: '申请人', readonly: true },
  { key: 'orgName', label: '所在部门', readonly: true },
  { key: 'applyDate', label: '申请时间', readonly: true },
  {
    key: 'type',
    label: '办理类型',
    type: 'select',
    // 旧 typeOptions 为 { text, value }，FlowFieldSchema.options 需 { label, value }
    options: typeOptions.map((item) => ({ label: item.text, value: item.value }))
  }
])

const receiverFields = computed<FlowFieldSchema[]>(() => [
  { key: 'receiverEnterprise', label: '接收单位' },
  { key: 'linkMan', label: '联系人' },
  { key: 'phone', label: '联系电话', sensitiveType: 'phone' },
  {
    key: 'remark',
    label: '备注说明',
    type: 'textarea',
    span: 2,
    rows: 3,
    placeholder: '请输入备注说明..'
  }
])
</script>

<style scoped lang="scss">
.licence-transfer-apply-view {
  width: 100%;
}
</style>
