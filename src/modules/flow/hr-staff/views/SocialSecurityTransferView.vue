<script setup lang="ts">
/**
 * 社保增、减员申请流程视图组件
 * 对照旧前端：SocialSecurityTransfer.vue（909 行，基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 任务卡：docs/tasks/T-0048.md §2.2 分片 C
 * 单份定义驱动 6 状态多态，桌面端与手机 H5 自适应
 *
 * 社保种类明细表等价实现说明：
 * 旧代码社保种类为 checkbox-group 多选（旧 SocialSecurityTransfer.vue:135），无明细行、
 * 无增删能力，提交时由 selected 直接驱动 6 个 0/1 标志位（旧 :789-821）；本明细表为任务卡
 * §2.2 要求的等价实现（任务卡描述该页「含社保增减员明细表动态增删」），每行一个险种选择、
 * 支持行动态增删，提交载荷与详情回填语义与旧代码逐字一致：
 * - 提交：明细行 → collectSelectedInsuranceKeys 汇总 selected → 6 个 0/1 字段（白名单不变，
 *   含 typeOfInsurance 保留键），见 composables/socialSecurityPure.ts 的 buildSocialSecurityPayload；
 * - 详情回填：6 个险种字段 === 1 → selected → 明细行，与旧 :862-877 一致。
 */

import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import type { FlowFieldSchema } from '@/flow/types'
import SocialSecurityInsuranceTable from '../components/regular-social/SocialSecurityInsuranceTable.vue'
import { HR_STAFF_IMPORTANCE_OPTIONS, formatDisplayWfTitle } from '../composables/hrStaffProgress'
import { useSocialSecurityTransferForm } from '../composables/useSocialSecurityTransferForm'
import { resolveInsuranceLabel } from '../composables/socialSecurityPure'

const route = useRoute()
const {
  form,
  attachs,
  companyOptions,
  insuranceRows,
  selected,
  opinion,
  switchType,
  flowState,
  shellActions,
  actionController,
  isFormEdit,
  sectionStatus,
  saveHint,
  defWfTitle,
  addInsuranceRow,
  removeInsuranceRow,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useSocialSecurityTransferForm()

/** 已办理险种中文名清单（明细行勾选结果的实时汇总展示） */
const selectedInsuranceLabels = computed(() =>
  selected.value.map((key) => resolveInsuranceLabel(key))
)

/** 分节导航（右侧填写导航与分节容器） */
const sections = [
  {
    id: 'section-base',
    number: '01',
    title: '流程基础信息',
    subtitle: '流程标题、申请信息与办理类型'
  },
  {
    id: 'section-social',
    number: '02',
    title: '社保增、减员信息',
    subtitle: '人员社保基数、险种明细与时间'
  },
  { id: 'section-attach', number: '03', title: '附件区域', subtitle: '相关证明材料上传与查看' }
]

/** 办理类型选项（旧 SocialSecurityTransfer.vue:73-77 的下拉选项） */
const typeOptions = [
  { label: '增员', value: '0' },
  { label: '减员', value: '1' }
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
  },
  { key: 'applyManName', label: '申请人', readonly: true },
  { key: 'orgName', label: '申请部门', readonly: true },
  { key: 'applyDate', label: '申请日期', readonly: true },
  {
    key: 'type',
    label: '办理类型',
    type: 'select',
    required: true,
    displayKey: 'typeName',
    options: typeOptions,
    placeholder: '请选择办理类型'
  }
])

/** 社保信息主字段（旧 88-128 行的姓名/部门/基数/单位/个人/合计） */
const socialFields = computed<FlowFieldSchema[]>(() => [
  { key: 'staffName', label: '姓名', required: true, placeholder: '请输入姓名' },
  { key: 'departmentName', label: '部门', required: true, placeholder: '请输入部门' },
  { key: 'base', label: '基数', type: 'number', required: true, placeholder: '请输入基数' },
  {
    key: 'enterprise',
    label: '单位部分',
    type: 'number',
    required: true,
    placeholder: '请输入单位部分'
  },
  {
    key: 'personal',
    label: '个人部分',
    type: 'number',
    required: true,
    placeholder: '请输入个人部分'
  },
  { key: 'amount', label: '总计', type: 'number', required: true, placeholder: '请输入总计' }
])

/** 关联公司与时间备注（旧 139-173 行的关联公司/开始时间/结束时间/备注说明） */
const tailFields = computed<FlowFieldSchema[]>(() => [
  {
    key: 'relatedCompany',
    label: '关联公司',
    type: 'select',
    options: companyOptions.value,
    placeholder: '请选择关联公司'
  },
  { key: 'startDate', label: '开始时间', type: 'date', required: true },
  { key: 'endDate', label: '结束时间', type: 'date', required: true },
  {
    key: 'remark',
    label: '备注说明',
    type: 'textarea',
    span: 2,
    required: true,
    rows: 3,
    maxlength: 256,
    placeholder: '请输入备注说明..'
  }
])

/** FlowFieldGrid 编辑回写：原地写入同一响应式表单，保持对象身份不变 */
function onFieldChange(key: string, value: unknown) {
  if (key in form) {
    Reflect.set(form, key, value)
  }
}

defineExpose({ form, attachs, insuranceRows, selected })
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    title="社保增、减员申请"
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
      subtitle="包含流程标题、申请信息与办理类型"
      :status="sectionStatus['section-base']"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="baseFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      >
        <!-- 流程标题恒为只读，展示 defWfTitle（旧 41 行绑定 defWfTitle） -->
        <template #field-wfTitle-readonly>
          <span>{{ formatDisplayWfTitle(form.wfTitle || defWfTitle) }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 02: 社保增、减员信息 -->
    <FlowSection
      id="section-social"
      number="02"
      title="社保增、减员信息"
      subtitle="包含人员社保基数、险种明细与办理时间"
      :status="sectionStatus['section-social']"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="socialFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      />

      <!-- 社保种类明细（旧 130-137 行多选的等价明细表实现，支持行动态增删） -->
      <SocialSecurityInsuranceTable
        :rows="insuranceRows"
        :is-form-edit="isFormEdit"
        @add-row="addInsuranceRow"
        @remove-row="removeInsuranceRow"
      />

      <p v-if="selected.length > 0" class="insurance-summary">
        已办理险种：{{ selectedInsuranceLabels.join('、') }}
      </p>

      <FlowFieldGrid
        :model-value="form"
        :fields="tailFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      />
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
  </FlowShell>
</template>

<style scoped lang="scss">
.insurance-summary {
  margin: 0 0 17px;
  font-size: var(--font-size-small);
  color: var(--muted);
}
</style>
