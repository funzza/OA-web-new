<script setup lang="ts">
/**
 * 员工合同签署流程视图组件
 * 对照旧前端：src/views/flow/form/human_resource/StaffContractSignApply.vue（995 行）
 * 依据：docs/tasks/T-0048.md §2.2 分片 B、LI-022（不实现拖章定位死代码）
 * 单份字段定义驱动 6 状态多态；合同行/附件用印/签章详情弹窗抽至 components/entry-contract-sign/
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaStaffPickerDialog from '@/components/staff/OaStaffPickerDialog.vue'
import type { FlowFieldSchema, FlowSectionItem } from '@/flow/types'
import { formatDisplayWfTitle } from '../composables/hrStaffProgress'
import { useStaffContractSignForm } from '../composables/useStaffContractSignForm'
import ContractRowsSection from '../components/entry-contract-sign/ContractRowsSection.vue'
import SealSelectDialog from '../components/entry-contract-sign/SealSelectDialog.vue'
import SignFlowDetailDialog from '../components/entry-contract-sign/SignFlowDetailDialog.vue'

const route = useRoute()
const {
  form,
  defWfTitle,
  isFormEdit,
  sectionStatus,
  saveHint,
  flowState,
  shellActions,
  actionController,
  opinion,
  switchType,
  staffPickerVisible,
  signFlowDetail,
  signFlowDialogVisible,
  canShowSignFlow,
  contractInfos,
  settingEnableStatus,
  signedAttachs,
  sealDialogVisible,
  addNewForm,
  deleteContractInfo,
  onSelectSeal,
  onToggleSign,
  onDeleteAttach,
  onUploadAttach,
  confirmSealSelection,
  cancelSealSelection,
  previewFile,
  downloadFile,
  onSignStaffConfirmed,
  showSignFlowDetailByFileId,
  showSignFlowDetailByWfInstId,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useStaffContractSignForm()

const sections = computed<FlowSectionItem[]>(() => [
  {
    id: 'section-base',
    number: '01',
    title: '流程基础信息',
    subtitle: '流程标题、申请人与签署对象'
  },
  {
    id: 'section-contract',
    number: '02',
    title: '签署合同/协议',
    subtitle: '合同有效期、类别与附件用印'
  }
])

const baseFields = computed<FlowFieldSchema[]>(() => [
  { key: 'wfTitle', label: '流程标题', readonly: true, span: 2 },
  { key: 'applyManName', label: '申请人', readonly: true },
  { key: 'createOrgName', label: '申请部门', readonly: true },
  { key: 'applyDate', label: '申请时间', readonly: true },
  { key: 'signByStaffName', label: '签署对象', required: true, slotName: 'field-signByStaffName' },
  { key: 'orgName', label: '所在部门', readonly: true },
  { key: 'stationName', label: '岗位', readonly: true },
  { key: 'remark', label: '备注', span: 2, placeholder: '请输入备注' }
])

/**
 * FlowFieldGrid 回写：原地写入响应式 form，
 * 保证 composable 闭包（载荷组装/标题计算）与视图始终同源
 */
function onFieldChange(key: string, value: unknown) {
  if (key in form) {
    Reflect.set(form, key, value)
  }
}

defineExpose({ form, contractInfos, settingEnableStatus, signFlowDialogVisible, canShowSignFlow })
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    title="员工合同签署"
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
    <!-- 区块 01: 流程基础信息（表单级「查看签章详情」入口） -->
    <FlowSection
      id="section-base"
      number="01"
      title="流程基础信息"
      subtitle="流程标题、申请人与签署对象"
      :status="sectionStatus['section-base']"
    >
      <template #extra>
        <el-button
          v-if="canShowSignFlow"
          link
          type="primary"
          size="small"
          @click="showSignFlowDetailByWfInstId"
        >
          查看签章详情
        </el-button>
      </template>
      <FlowFieldGrid
        :model-value="form"
        :fields="baseFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      >
        <template #field-wfTitle-readonly>
          <span>{{ formatDisplayWfTitle(form.wfTitle || defWfTitle) }}</span>
        </template>
        <template #field-signByStaffName>
          <div class="picker-group">
            <el-input :model-value="form.signByStaffName" readonly placeholder="请选择签署对象" />
            <el-button :disabled="!isFormEdit" @click="staffPickerVisible = true"
              >选择员工</el-button
            >
          </div>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 02: 签署合同/协议（含附件用印、签章进度与已签章附件） -->
    <FlowSection
      id="section-contract"
      number="02"
      title="签署合同/协议"
      subtitle="合同有效期、类别与附件用印"
      :status="sectionStatus['section-contract']"
    >
      <ContractRowsSection
        :rows="contractInfos"
        :is-form-edit="isFormEdit"
        :setting-enable-status="settingEnableStatus"
        :show-sign-flow-entry="canShowSignFlow"
        :signed-attachs="signedAttachs"
        @add-row="addNewForm"
        @remove-row="deleteContractInfo"
        @upload="onUploadAttach"
        @delete-attach="onDeleteAttach"
        @toggle-sign="onToggleSign"
        @select-seal="onSelectSeal"
        @preview="previewFile"
        @download="downloadFile"
        @show-sign-flow="showSignFlowDetailByFileId"
      />
    </FlowSection>
  </FlowShell>

  <!-- 选择签署对象弹窗（旧 :260-262 staff-grid） -->
  <OaStaffPickerDialog
    v-model="staffPickerVisible"
    title="选择签署对象"
    :show-org-tree="true"
    @confirm="onSignStaffConfirmed"
  />

  <!-- 选择用印弹窗（旧 :264-275 seal-setting 嵌入态） -->
  <SealSelectDialog
    v-model="sealDialogVisible"
    @confirm="confirmSealSelection"
    @cancel="cancelSealSelection"
  />

  <!-- 签署流程详情弹窗（旧 :216-234 sign-flow-detail-modal，只读展示） -->
  <SignFlowDetailDialog
    v-model="signFlowDialogVisible"
    :detail="signFlowDetail"
    @preview="previewFile"
    @download="downloadFile"
  />
</template>

<style scoped lang="scss">
.picker-group {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}
</style>
