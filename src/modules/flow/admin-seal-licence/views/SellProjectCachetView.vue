<script setup lang="ts">
/**
 * 南昌县分公司合同用章申报审批备案流程视图
 * 对照旧前端：sell_manage/ProjectContractCachetApply.vue（883 行，基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 依据：T-0049、D15、D18；路由 query.typeContract（1 工程项目合同 / 2 购销合同）
 * 控制大标题、标签文案与「合同类目」区显隐（旧 :31-32,53-54,73-82,86-87,96-97,112-113,130-131）
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import type { FlowFieldSchema } from '@/flow/types'
import type { ProjectCachetFormData } from '../types'
import { useSellProjectCachetForm } from '../composables/useSellProjectCachetForm'
import { mergeFormUpdate } from '../composables/sealSpecial'
import { formatDisplayWfTitle } from '../composables/formProgress'
import SellWanAmountTipDialog from '../components/seal-special/SellWanAmountTipDialog.vue'

const route = useRoute()
const {
  form,
  attachs,
  opinion,
  switchType,
  contractCategoryOptions,
  contractPriceTipVisible,
  outMoneyTipVisible,
  formTitle,
  isProjectContract,
  typeLabels,
  sections,
  sectionStatus,
  basePendingCount,
  contractPendingCount,
  outAccountPendingCount,
  inAccountPendingCount,
  saveHint,
  defaultWfTitle,
  flowState,
  isFormEdit,
  flowActions,
  actionController,
  handleContractTypeChange,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel
} = useSellProjectCachetForm()

function onFormUpdate(next: Partial<ProjectCachetFormData>) {
  mergeFormUpdate(form, next)
}

const baseFields = computed<FlowFieldSchema[]>(() => {
  const fields: FlowFieldSchema[] = [
    { key: 'wfTitle', label: '流程标题', type: 'text', span: 2, readonly: true },
    { key: 'contractPrice', label: '合同价(万元)', type: 'number' },
    { key: 'contractNum', label: typeLabels.value.contractNum, maxlength: 30 },
    {
      key: 'projectName',
      label: '项目名称',
      type: 'text',
      span: isProjectContract.value ? 2 : 1,
      required: true,
      placeholder: '请输入项目名称'
    }
  ]
  // 合同类目区仅购销合同渲染（旧 :73-82 v-if="typeContract==2"）
  if (!isProjectContract.value) {
    fields.push({ key: 'contractType', label: '合同类目', slotName: 'field-contractType' })
  }
  return fields
})

const contractFields = computed<FlowFieldSchema[]>(() => [
  {
    key: 'projectDesc',
    label: typeLabels.value.projectDesc,
    type: 'textarea',
    span: 2,
    rows: 5,
    placeholder: '请输入'
  },
  {
    key: 'recReason',
    label: typeLabels.value.recReason,
    type: 'textarea',
    span: 2,
    rows: 5,
    placeholder: '请输入'
  },
  { key: 'applyCompany', label: '申请公司', required: true, placeholder: '请输入申请公司' },
  { key: 'signingDate', label: typeLabels.value.signingDate, type: 'date' },
  { key: 'signatory', label: '合同签约方', required: true, placeholder: '请输入合同签约方' },
  { key: 'declarationDate', label: typeLabels.value.declarationDate, type: 'date' }
])

/** 转出账户信息（旧 :144-185） */
const outAccountFields: FlowFieldSchema[] = [
  {
    key: 'outName',
    label: '转出账号名称',
    span: 2,
    required: true,
    maxlength: 30,
    placeholder: '请输入转出账号名称'
  },
  {
    key: 'outAccount',
    label: '转出账号',
    required: true,
    maxlength: 30,
    placeholder: '请输入转出账号'
  },
  { key: 'transferDate', label: '转款日期', type: 'date' },
  {
    key: 'outBank',
    label: '转出开户行',
    required: true,
    maxlength: 30,
    placeholder: '请输入转出开户行'
  },
  { key: 'outMoney', label: '转款金额（万元）', type: 'number', required: true }
]

/** 转入账户信息（旧 :191-215） */
const inAccountFields: FlowFieldSchema[] = [
  {
    key: 'inName',
    label: '转入账户名称',
    span: 2,
    required: true,
    maxlength: 30,
    placeholder: '请输入转入账户名称'
  },
  {
    key: 'inAccount',
    label: '转入账号',
    required: true,
    maxlength: 30,
    placeholder: '请输入转入账号'
  },
  {
    key: 'inBank',
    label: '转入开户行',
    required: true,
    maxlength: 30,
    placeholder: '请输入转入开户行'
  }
]

defineExpose({
  form,
  contractPriceTipVisible,
  isProjectContract,
  formTitle,
  handleContractTypeChange
})
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    :title="formTitle"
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
  >
    <!-- 区块 01: 申报基础信息 -->
    <FlowSection
      id="section-base"
      number="01"
      title="申报基础信息"
      subtitle="流程标题、合同价与项目名称"
      :status="sectionStatus['section-base']"
      :status-text="basePendingCount > 0 ? `待填 ${basePendingCount} 项` : '已完成'"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="baseFields"
        :is-form-edit="isFormEdit"
        @update:model-value="onFormUpdate"
      >
        <template #field-wfTitle-readonly>
          <span>{{
            formatDisplayWfTitle(isFormEdit ? defaultWfTitle : form.wfTitle || defaultWfTitle)
          }}</span>
        </template>
        <!-- 合同类目：编辑态仅渲染字典下拉，消除多余重复文本与孤立 — -->
        <template #field-contractType>
          <el-select
            :model-value="form.contractType"
            placeholder="请选择合同类目"
            clearable
            style="width: 100%"
            @update:model-value="handleContractTypeChange"
          >
            <el-option
              v-for="opt in contractCategoryOptions"
              :key="String(opt.value)"
              :label="opt.label"
              :value="opt.value"
            />
          </el-select>
        </template>
        <template #field-contractType-readonly>
          <span>{{ form.contractTypeName || '—' }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 02: 合同与申报信息 -->
    <FlowSection
      id="section-contract"
      number="02"
      title="合同与申报信息"
      subtitle="合同概况、申报理由与签约信息"
      :status="sectionStatus['section-contract']"
      :status-text="contractPendingCount > 0 ? `待填 ${contractPendingCount} 项` : '已完成'"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="contractFields"
        :is-form-edit="isFormEdit"
        @update:model-value="onFormUpdate"
      />
    </FlowSection>

    <!-- 区块 03: 转出账户信息 -->
    <FlowSection
      id="section-out-account"
      number="03"
      title="转出账户信息"
      subtitle="转出账户、转款日期与转款金额"
      :status="sectionStatus['section-out-account']"
      :status-text="outAccountPendingCount > 0 ? `待填 ${outAccountPendingCount} 项` : '已完成'"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="outAccountFields"
        :is-form-edit="isFormEdit"
        @update:model-value="onFormUpdate"
      />
    </FlowSection>

    <!-- 区块 04: 转入账户信息 -->
    <FlowSection
      id="section-in-account"
      number="04"
      title="转入账户信息"
      subtitle="转入账户名称、账号与开户行"
      :status="sectionStatus['section-in-account']"
      :status-text="inAccountPendingCount > 0 ? `待填 ${inAccountPendingCount} 项` : '已完成'"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="inAccountFields"
        :is-form-edit="isFormEdit"
        @update:model-value="onFormUpdate"
      />
    </FlowSection>

    <!-- 区块 05: 附件区域 -->
    <FlowSection
      id="section-attach"
      number="05"
      title="附件区域"
      subtitle="合同及相关材料上传与查看"
      :status="sectionStatus['section-attach']"
    >
      <OaAttachmentUpload v-model="attachs" :readonly="!isFormEdit" />
    </FlowSection>
  </FlowShell>

  <!-- 万元单位金额一次性提示弹窗（旧 :251-258） -->
  <SellWanAmountTipDialog v-model="contractPriceTipVisible" />
  <SellWanAmountTipDialog v-model="outMoneyTipVisible" />
</template>
