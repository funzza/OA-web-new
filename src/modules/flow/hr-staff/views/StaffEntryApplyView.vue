<script setup lang="ts">
/**
 * 员工入职流程视图组件
 * 对照旧前端：src/views/flow/form/human_resource/StaffEntryApply.vue（1414 行）
 * 依据：docs/tasks/T-0048.md §2.2 分片 B、LI-022（不实现拖章定位死代码）
 * 单份字段定义驱动 6 状态多态；合同行/附件用印/签章弹窗抽至 components/entry-contract-sign/
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaOrgSelectDialog from '@/components/org/OaOrgSelectDialog.vue'
import OaStaffPickerDialog from '@/components/staff/OaStaffPickerDialog.vue'
import type { FlowFieldSchema, FlowSectionItem } from '@/flow/types'
import { HR_STAFF_STAFF_ENTRY_SEX_OPTIONS, HR_STAFF_JOB_LEVEL_OPTIONS } from '../types'
import { formatDisplayWfTitle } from '../composables/hrStaffProgress'
import { useStaffEntryForm } from '../composables/useStaffEntryForm'
import ContractRowsSection from '../components/entry-contract-sign/ContractRowsSection.vue'
import SealSelectDialog from '../components/entry-contract-sign/SealSelectDialog.vue'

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
  stateList,
  dutyList,
  postList,
  orgDialogVisible,
  staffPickerVisible,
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
  postChange,
  onOrgConfirmed,
  onSuperiorConfirmed,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useStaffEntryForm()

const sections = computed<FlowSectionItem[]>(() => [
  {
    id: 'section-base',
    number: '01',
    title: '流程基础信息',
    subtitle: '流程标题、申请人与员工状态'
  },
  {
    id: 'section-staff',
    number: '02',
    title: '员工基本信息',
    subtitle: '员工档案、机构上级与职务岗位'
  },
  {
    id: 'section-contact',
    number: '03',
    title: '联系与户籍信息',
    subtitle: '联系方式、户籍与证件信息'
  },
  {
    id: 'section-contract',
    number: '04',
    title: '入职签署合同/协议',
    subtitle: '合同有效期、类别与附件用印'
  }
])

const baseFields = computed<FlowFieldSchema[]>(() => [
  { key: 'wfTitle', label: '流程标题', readonly: true, span: 2 },
  { key: 'applyManName', label: '申请人', readonly: true },
  { key: 'createOrgName', label: '申请部门', readonly: true },
  { key: 'applyDate', label: '申请时间', readonly: true },
  { key: 'staffState', label: '员工状态', required: true, slotName: 'field-staffState' }
])

const staffFields = computed<FlowFieldSchema[]>(() => [
  { key: 'staffName', label: '员工姓名', required: true },
  {
    key: 'sex',
    label: '性别',
    required: true,
    type: 'select',
    // 旧 StaffEntryApply.vue:669-678 口径：男 0 / 女 1 / 保密 2（数值，提交载荷取值不可改动）
    options: [...HR_STAFF_STAFF_ENTRY_SEX_OPTIONS]
  },
  { key: 'orgName', label: '员工机构', required: true, slotName: 'field-orgName' },
  { key: 'superior', label: '员工上级', required: true, slotName: 'field-superior' },
  { key: 'postId', label: '职务', required: true, slotName: 'field-postId' },
  { key: 'stationId', label: '岗位', required: true, slotName: 'field-stationId' },
  { key: 'company', label: '所在公司', required: true },
  { key: 'project', label: '所在项目', required: true },
  {
    key: 'jobLevel',
    label: '员工职级',
    required: true,
    type: 'select',
    // 旧 StaffEntryApply.vue:680-686 levelOptions：基层员工 0 / 管理层员工 1
    options: [...HR_STAFF_JOB_LEVEL_OPTIONS]
  },
  { key: 'officeDate', label: '入职日期', required: true, type: 'date' },
  {
    key: 'birthday',
    label: '出生日期',
    required: true,
    type: 'date',
    placeholder: '可通过填写身份证号自动计算填充'
  },
  { key: 'age', label: '年龄', placeholder: '可通过填写身份证号自动计算填充' }
])

const contactFields = computed<FlowFieldSchema[]>(() => [
  { key: 'mobile', label: '移动电话', required: true, sensitiveType: 'phone' },
  { key: 'email', label: '电子邮箱', required: true },
  { key: 'emergency', label: '紧急联系人', required: true },
  { key: 'emergencyPhone', label: '紧急联系人电话', required: true, sensitiveType: 'phone' },
  { key: 'province', label: '户籍省份', required: true },
  { key: 'county', label: '户籍县市', required: true },
  { key: 'idCard', label: '身份证号', required: true, sensitiveType: 'idCard' },
  { key: 'address', label: '现居地', required: true }
])

/** 只读态名称解析（旧模板直接渲染 shortName/stateName 下拉项） */
const staffStateName = computed(
  () =>
    stateList.value.find((item) => String(item.stateId) === String(form.staffState))?.stateName ??
    ''
)
const dutyName = computed(
  () => dutyList.value.find((item) => String(item.postId) === String(form.postId))?.shortName ?? ''
)
const stationName = computed(
  () =>
    postList.value.find((item) => String(item.stationId) === String(form.stationId))?.shortName ??
    ''
)

/**
 * FlowFieldGrid 回写：原地写入响应式 form，
 * 保证 composable 闭包（载荷组装/标题计算）与视图始终同源
 */
function onFieldChange(key: string, value: unknown) {
  if (key in form) {
    Reflect.set(form, key, value)
  }
}

defineExpose({
  form,
  contractInfos,
  stateList,
  dutyList,
  postList,
  settingEnableStatus,
  signedAttachs,
  postChange,
  onToggleSign
})
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    title="员工入职流程"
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
      subtitle="流程标题、申请人与员工状态"
      :status="sectionStatus['section-base']"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="baseFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      >
        <template #field-wfTitle-readonly>
          <span>{{ formatDisplayWfTitle(form.wfTitle || defWfTitle) }}</span>
        </template>
        <template #field-staffState>
          <el-select
            v-model="form.staffState"
            placeholder="请选择员工状态"
            clearable
            class="oa-w-full"
          >
            <el-option
              v-for="item in stateList"
              :key="item.stateId"
              :label="item.stateName"
              :value="item.stateId"
            />
          </el-select>
        </template>
        <template #field-staffState-readonly>
          <span>{{ staffStateName || '—' }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 02: 员工基本信息 -->
    <FlowSection
      id="section-staff"
      number="02"
      title="员工基本信息"
      subtitle="员工档案、机构上级与职务岗位"
      :status="sectionStatus['section-staff']"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="staffFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      >
        <template #field-orgName>
          <div class="picker-group">
            <el-input :model-value="form.orgName" readonly placeholder="请选择机构" />
            <el-button :disabled="!isFormEdit" @click="orgDialogVisible = true">选择机构</el-button>
          </div>
        </template>
        <template #field-superior>
          <div class="picker-group">
            <el-input :model-value="form.superior" readonly placeholder="请选择员工上级" />
            <el-button :disabled="!isFormEdit" @click="staffPickerVisible = true"
              >选择上级</el-button
            >
          </div>
        </template>
        <template #field-postId>
          <el-select
            v-model="form.postId"
            placeholder="请选择职务"
            clearable
            class="oa-w-full"
            @change="postChange"
          >
            <el-option
              v-for="item in dutyList"
              :key="item.postId"
              :label="item.shortName"
              :value="item.postId"
            />
          </el-select>
        </template>
        <template #field-postId-readonly>
          <span>{{ dutyName || '—' }}</span>
        </template>
        <template #field-stationId>
          <el-select v-model="form.stationId" placeholder="请选择岗位" clearable class="oa-w-full">
            <el-option
              v-for="item in postList"
              :key="item.stationId"
              :label="item.shortName"
              :value="item.stationId"
            />
          </el-select>
        </template>
        <template #field-stationId-readonly>
          <span>{{ stationName || '—' }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 03: 联系与户籍信息 -->
    <FlowSection
      id="section-contact"
      number="03"
      title="联系与户籍信息"
      subtitle="联系方式、户籍与证件信息"
      :status="sectionStatus['section-contact']"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="contactFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      />
    </FlowSection>

    <!-- 区块 04: 入职签署合同/协议（含附件用印与已签章附件） -->
    <FlowSection
      id="section-contract"
      number="04"
      title="入职签署合同/协议"
      subtitle="合同有效期、类别与附件用印"
      :status="sectionStatus['section-contract']"
    >
      <ContractRowsSection
        :rows="contractInfos"
        :is-form-edit="isFormEdit"
        :setting-enable-status="settingEnableStatus"
        :show-sign-flow-entry="false"
        :signed-attachs="signedAttachs"
        @add-row="addNewForm"
        @remove-row="deleteContractInfo"
        @upload="onUploadAttach"
        @delete-attach="onDeleteAttach"
        @toggle-sign="onToggleSign"
        @select-seal="onSelectSeal"
        @preview="previewFile"
        @download="downloadFile"
      />
    </FlowSection>
  </FlowShell>

  <!-- 选择机构弹窗（旧 :388-391 org-tree） -->
  <OaOrgSelectDialog v-model="orgDialogVisible" title="选择机构" @confirm="onOrgConfirmed" />

  <!-- 选择直接上级弹窗（旧 :393-395 staff-grid） -->
  <OaStaffPickerDialog
    v-model="staffPickerVisible"
    title="选择直接上级"
    :show-org-tree="true"
    @confirm="onSuperiorConfirmed"
  />

  <!-- 选择用印弹窗（旧 :397-408 seal-setting 嵌入态） -->
  <SealSelectDialog
    v-model="sealDialogVisible"
    @confirm="confirmSealSelection"
    @cancel="cancelSealSelection"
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
