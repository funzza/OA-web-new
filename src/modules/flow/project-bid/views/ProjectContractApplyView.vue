<script setup lang="ts">
/**
 * 项目合同担保申请流程视图组件
 * 单份字段定义驱动 6 状态多态（D15）；担保方式/类型取静态字典，日期统一时间戳提交
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import BuildProjectSelectModal from '../components/shared/BuildProjectSelectModal.vue'
import WanAmountTipDialog from '../components/shared/WanAmountTipDialog.vue'
import ProjectPickerField from '../components/project-funds/ProjectPickerField.vue'
import type { FlowFieldSchema } from '@/flow/types'
import { formatDateText, setFormField } from '../utils/projectBidPure'
import { useProjectContractApplyForm } from '../composables/useProjectContractApplyForm'
import {
  computeProjectContractProgress,
  formatDisplayWfTitle
} from '../composables/fundsCertProgress'

const route = useRoute()
const {
  form,
  attachs,
  guaranteeWayList,
  guaranteeTypeList,
  guaranteeWayLabel,
  guaranteeTypeLabel,
  opinion,
  switchType,
  sections,
  flowState,
  isFormEdit,
  flowActions,
  actionController,
  wanPrompt,
  defaultWfTitle,
  showProjectModal,
  openProjectModal,
  handleProjectConfirm,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useProjectContractApplyForm()

const { visible: wanAmountVisible, confirm: confirmWanAmount } = wanPrompt

const progress = computed(() =>
  computeProjectContractProgress({
    form,
    attachCount: attachs.value.length,
    state: flowState.value
  })
)
const sectionStatus = computed(() => progress.value.sectionStatus)
const saveHint = computed(() => progress.value.saveHint)

/** FlowFieldGrid 字段变更：直接写回响应式表单（旧 formatField 的 field.value = value） */
function handleFieldChange(key: string, value: unknown) {
  setFormField(form, key, value)
}

const baseFields = computed<FlowFieldSchema[]>(() => [
  { key: 'wfTitle', label: '流程标题', readonly: true, span: 2, slotName: 'field-wfTitle' },
  { key: 'applyManName', label: '申请人', readonly: true },
  { key: 'applyDate', label: '申请日期', readonly: true }
])

const projectFields = computed<FlowFieldSchema[]>(() => [
  { key: 'projectName', label: '项目名称', required: true, slotName: 'field-projectName' },
  { key: 'projectAddress', label: '项目地点', readonly: true },
  { key: 'openDate', label: '开标时间', required: true, slotName: 'field-openDate' },
  { key: 'successfulBiddert', label: '中标人', required: true },
  { key: 'successfulDate', label: '中标日期', readonly: true, slotName: 'field-successfulDate' },
  { key: 'successfulPrice', label: '中标价(万元)', readonly: true },
  { key: 'bidWinningPeriod', label: '合同工期', readonly: true },
  {
    key: 'biddingFile',
    label: '招标文件（中标通知书）规定的担保要求、格式和期限',
    type: 'textarea',
    span: 2,
    required: true,
    rows: 1
  }
])

const guaranteeFields = computed<FlowFieldSchema[]>(() => [
  {
    key: 'insuranceGuarantee',
    label: '投保担保方式',
    type: 'textarea',
    span: 2,
    required: true,
    rows: 1
  },
  { key: 'tenderBondPaid', label: '已缴投标担保金(万元)', type: 'number', required: true },
  { key: 'tenderSecurityPayer', label: '投标保证金交款方', required: true },
  { key: 'guaranteeWay', label: '担保方式', required: true, slotName: 'field-guaranteeWay' },
  { key: 'guaranteeType', label: '担保类型', required: true, slotName: 'field-guaranteeType' },
  { key: 'guaranteeMoney', label: '担保金额(万元)', type: 'number', required: true },
  { key: 'guaranteePeriod', label: '担保期限', required: true },
  {
    key: 'guaranteeFee',
    label: '担保费用明细（担保押金、保函手续费、交通费等）',
    type: 'textarea',
    span: 2,
    required: true,
    rows: 1
  },
  { key: 'guaranteePayer', label: '担保交款方', required: true },
  { key: 'pidAmount', label: '实交金额(万元)', type: 'number', required: true },
  { key: 'paymentDate', label: '交款日期', slotName: 'field-paymentDate' }
])

const outAccountFields = computed<FlowFieldSchema[]>(() => [
  { key: 'outName', label: '转出账号名称', required: true, maxlength: 30 },
  {
    key: 'outAccount',
    label: '转出账号',
    required: true,
    maxlength: 30,
    sensitiveType: 'bankCard'
  },
  { key: 'transferDate', label: '转款日期', slotName: 'field-transferDate' },
  { key: 'outBank', label: '转出开户行', required: true, maxlength: 30 },
  { key: 'outMoney', label: '转款金额（万元）', type: 'number', required: true }
])

const inAccountFields = computed<FlowFieldSchema[]>(() => [
  { key: 'inName', label: '转入账户名称', required: true, maxlength: 30 },
  {
    key: 'inAccount',
    label: '转入账号',
    required: true,
    maxlength: 30,
    sensitiveType: 'bankCard'
  },
  { key: 'inBank', label: '转入开户行', required: true, maxlength: 30 }
])

defineExpose({ form })
</script>

<template>
  <div class="project-contract-apply-view">
    <FlowShell
      v-model:opinion="opinion"
      v-model:switch-type="switchType"
      title="项目合同担保申请"
      eyebrow="CONTRACT GUARANTEE"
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
        subtitle="流程标题与申请人信息"
        :status="sectionStatus['section-base']"
      >
        <FlowFieldGrid
          :model-value="form"
          :fields="baseFields"
          :is-form-edit="isFormEdit"
          @change="handleFieldChange"
        >
          <template #field-wfTitle-readonly>
            <span>{{ formatDisplayWfTitle(form.wfTitle || defaultWfTitle) }}</span>
          </template>
        </FlowFieldGrid>
      </FlowSection>

      <!-- 区块 02: 项目与中标信息 -->
      <FlowSection
        id="section-project"
        number="02"
        title="项目与中标信息"
        subtitle="选择项目并填写开标与中标信息"
        :status="sectionStatus['section-project']"
      >
        <FlowFieldGrid
          :model-value="form"
          :fields="projectFields"
          :is-form-edit="isFormEdit"
          @change="handleFieldChange"
        >
          <template #field-projectName>
            <ProjectPickerField
              :model-value="form.projectName"
              placeholder="点击选择项目"
              @pick="openProjectModal"
            />
          </template>
          <template #field-projectName-readonly>
            <span>{{ form.projectName || '—' }}</span>
          </template>
          <template #field-openDate>
            <el-date-picker
              v-model="form.openDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="请选择开标日期"
              class="oa-w-full"
            />
          </template>
          <template #field-successfulDate-readonly>
            <span>{{ formatDateText(form.successfulDate) || '—' }}</span>
          </template>
        </FlowFieldGrid>
      </FlowSection>

      <!-- 区块 03: 投保与担保信息 -->
      <FlowSection
        id="section-guarantee"
        number="03"
        title="投保与担保信息"
        subtitle="担保方式、金额、期限与费用明细"
        :status="sectionStatus['section-guarantee']"
      >
        <FlowFieldGrid
          :model-value="form"
          :fields="guaranteeFields"
          :is-form-edit="isFormEdit"
          @change="handleFieldChange"
        >
          <!-- 担保方式：编辑态字典下拉，只读态字典回显 -->
          <template #field-guaranteeWay>
            <el-select
              v-model="form.guaranteeWay"
              placeholder="请选择担保方式"
              clearable
              class="oa-w-full"
            >
              <el-option
                v-for="(item, idx) in guaranteeWayList"
                :key="idx"
                :label="item.valueName"
                :value="item.keyValue ?? ''"
              />
            </el-select>
          </template>
          <template #field-guaranteeWay-readonly>
            <span>{{ guaranteeWayLabel || '—' }}</span>
          </template>
          <template #field-guaranteeType>
            <el-select
              v-model="form.guaranteeType"
              placeholder="请选择担保类型"
              clearable
              class="oa-w-full"
            >
              <el-option
                v-for="(item, idx) in guaranteeTypeList"
                :key="idx"
                :label="item.valueName"
                :value="item.keyValue ?? ''"
              />
            </el-select>
          </template>
          <template #field-guaranteeType-readonly>
            <span>{{ guaranteeTypeLabel || '—' }}</span>
          </template>
          <template #field-paymentDate>
            <el-date-picker
              v-model="form.paymentDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="请选择交款日期"
              class="oa-w-full"
            />
          </template>
          <template #field-paymentDate-readonly>
            <span>{{ formatDateText(form.paymentDate) || '—' }}</span>
          </template>
        </FlowFieldGrid>
      </FlowSection>

      <!-- 区块 04: 转出账户信息 -->
      <FlowSection
        id="section-out-account"
        number="04"
        title="转出账户信息"
        subtitle="转出账号与转款信息"
        :status="sectionStatus['section-out-account']"
      >
        <FlowFieldGrid
          :model-value="form"
          :fields="outAccountFields"
          :is-form-edit="isFormEdit"
          @change="handleFieldChange"
        >
          <template #field-transferDate>
            <el-date-picker
              v-model="form.transferDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="请选择转账日期"
              class="oa-w-full"
            />
          </template>
          <template #field-transferDate-readonly>
            <span>{{ formatDateText(form.transferDate) || '—' }}</span>
          </template>
        </FlowFieldGrid>
      </FlowSection>

      <!-- 区块 05: 转入账户信息 -->
      <FlowSection
        id="section-in-account"
        number="05"
        title="转入账户信息"
        subtitle="转入账号与开户行信息"
        :status="sectionStatus['section-in-account']"
      >
        <FlowFieldGrid
          :model-value="form"
          :fields="inAccountFields"
          :is-form-edit="isFormEdit"
          @change="handleFieldChange"
        />
      </FlowSection>

      <!-- 区块 06: 附件区域 -->
      <FlowSection
        id="section-attach"
        number="06"
        title="附件区域"
        subtitle="相关担保材料上传与查看"
        :status="sectionStatus['section-attach']"
      >
        <OaAttachmentUpload v-model="attachs" :readonly="!isFormEdit" />
      </FlowSection>
    </FlowShell>

    <!-- 在建项目选择弹窗（旧 BuildModal，flag=2） -->
    <BuildProjectSelectModal
      v-model:visible="showProjectModal"
      :flag="2"
      @confirm="handleProjectConfirm"
    />

    <!-- 万元单位金额五位数提示弹窗（共 5 处，按字段各自提示一次） -->
    <WanAmountTipDialog
      :visible="wanAmountVisible"
      unit="万元"
      @update:visible="(val) => (wanPrompt.visible.value = val)"
      @confirm="confirmWanAmount"
    />
  </div>
</template>

<style scoped lang="scss">
:deep(.oa-w-full.el-date-editor) {
  --el-date-editor-width: 100%;
}
</style>
