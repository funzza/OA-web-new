<script setup lang="ts">
/**
 * 入退宿申请流程视图组件（任务卡 T-0050 · 分片 C）
 * 对照旧前端：StateOutApply.vue（710 行，基准 commit
 * 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 旧 onSubmit/onSave 的 validateForm 均被整体注释（旧 :547-553、:585-592），
 * 提交与保存都不跑字段校验，UI 标签不带必填星号；
 * 旧 sealDescList 字典（旧 :399-401）拉取后模板未使用，按死代码不迁移。
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import type { FlowFieldSchema } from '@/flow/types'
import { IN_OUT_STAY_OPTIONS, IS_CONTINUE_OPTIONS, STAY_SEX_OPTIONS } from '../types'
import { assignFormField, formatWfTitleDisplay } from '../utils/adminGeneralPure'
import { useStateOutApplyForm } from '../composables/useStateOutApplyForm'

const route = useRoute()

const {
  form,
  attachFiles,
  opinion,
  switchType,
  sections,
  sectionStatus,
  stayStatusText,
  saveHint,
  flowState,
  isFormEdit,
  flowActions,
  actionController,
  handleFieldChange,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useStateOutApplyForm()

const displayWfTitle = computed(() => formatWfTitleDisplay(form.wfTitle))

const baseFields = computed<FlowFieldSchema[]>(() => [
  { key: 'wfTitle', label: '流程标题', readonly: true, span: 2 },
  { key: 'applyManName', label: '申请人', readonly: true },
  { key: 'orgName', label: '申请部门', readonly: true }
])

const stayFields = computed<FlowFieldSchema[]>(() => [
  { key: 'stayPerson', label: '入住人' },
  {
    key: 'sex',
    label: '性别',
    type: 'select',
    options: [...STAY_SEX_OPTIONS],
    displayKey: 'sexName'
  },
  { key: 'stayNumber', label: '宿舍号' },
  {
    key: 'inOutStay',
    label: '入退住',
    type: 'select',
    options: [...IN_OUT_STAY_OPTIONS],
    displayKey: 'inOutStayName'
  },
  { key: 'applyDate', label: '申请日期', readonly: true },
  {
    key: 'isContinue',
    label: '是否长期入住',
    type: 'select',
    options: [...IS_CONTINUE_OPTIONS],
    displayKey: 'isContinueName'
  },
  { key: 'phone', label: '联系方式' },
  { key: 'remark', label: '入退宿说明', type: 'textarea', rows: 3, span: 2 }
])

/**
 * FlowFieldGrid 内置控件单键原地写回（T-0053）
 * 先单键原地写回，再跑既有联动派生 *Name —— 顺序不可颠倒，
 * 否则联动派生值会被整表旧快照反向覆盖。严禁改回无参 v-model="form"。
 */
function onFieldChange(key: string, value: unknown) {
  assignFormField(form, key, value)
  handleFieldChange(key)
}

defineExpose({ form })
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    title="入退宿申请单"
    eyebrow="ADMINISTRATION"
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
      subtitle="流程标题、申请人与申请部门"
      :status="sectionStatus['section-base']"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="baseFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      >
        <template #field-wfTitle-readonly>
          <span>{{ displayWfTitle }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 02: 入退宿信息 -->
    <FlowSection
      id="section-stay"
      number="02"
      title="入退宿信息"
      subtitle="入住人、宿舍与联系方式"
      :status="sectionStatus['section-stay']"
      :status-text="stayStatusText"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="stayFields"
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
      <OaAttachmentUpload v-model="attachFiles" :readonly="!isFormEdit" />
    </FlowSection>

    <!-- 侧栏填表说明（旧 :159-166 逐字） -->
    <template #instructions>
      <div class="stay-instructions">
        <h4>填表说明：</h4>
        <ol>
          <li>宿舍内财产属于公司所有，入住人员只用使用权，不得转借、挪作他用;</li>
          <li>入住后水电费为楼层住户平摊;</li>
          <li>入住者必须是江西宏发路桥建筑工程有限公司的员工;</li>
          <li>入住者必须熟知和遵守公司《宿舍管理规定》。</li>
        </ol>
      </div>
    </template>
  </FlowShell>
</template>

<style scoped lang="scss">
.stay-instructions {
  font-size: var(--font-size-small);
  color: var(--muted);
  line-height: 1.6;

  h4 {
    margin: 0 0 6px 0;
    font-size: var(--font-size-base);
    color: var(--text);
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
