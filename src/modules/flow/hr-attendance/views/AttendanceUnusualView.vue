<script setup lang="ts">
/**
 * 考勤异常申诉流程视图组件
 * 依据：T-0047 §2.2、LI-059、D15、D18
 * 单份定义驱动 6 状态多态，桌面端与手机 H5 自适应由框架负责
 */

import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import type { FlowFieldSchema } from '@/flow/types'
import {
  useAttendanceUnusualForm,
  formatClockDateDisplay
} from '../composables/useAttendanceUnusualForm'

const route = useRoute()
const {
  form,
  attachs,
  opinion,
  switchType,
  clockTypeOptions,
  defaultWfTitle,
  sections,
  sectionStatus,
  unusualPendingCount,
  saveHint,
  flowState,
  isFormEdit,
  flowActions,
  actionController,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useAttendanceUnusualForm()

/** 区块 01 流程基础信息（旧模板 :37-44：流程标题自动生成只读） */
const baseFields = computed<FlowFieldSchema[]>(() => [
  {
    key: 'wfTitle',
    label: '流程标题',
    type: 'text',
    span: 2,
    readonly: true,
    placeholder: defaultWfTitle.value
  }
])

/** 区块 02 考勤异常信息（旧模板 :45-97，字段顺序保持一致） */
const unusualFields = computed<FlowFieldSchema[]>(() => [
  { key: 'applyManName', label: '申请人', readonly: true },
  { key: 'orgName', label: '申请部门', readonly: true },
  { key: 'applyDate', label: '申请日期', readonly: true },
  { key: 'clockDate', label: '未打卡日期', required: true, slotName: 'field-clockDate' },
  {
    key: 'clockType',
    label: '未打卡类别',
    required: true,
    type: 'select',
    options: clockTypeOptions,
    displayKey: 'clockTypeName',
    slotName: 'field-clockType'
  },
  {
    key: 'clockReason',
    label: '未打卡原因',
    type: 'textarea',
    span: 2,
    rows: 3,
    placeholder: '请输入未打卡原因..',
    slotName: 'field-clockReason'
  }
])

/**
 * FlowFieldGrid 内置控件单键原地写回（T-0053）
 * 保持同一 reactive form 实例引用不变；自定义插槽字段由插槽自行 v-model="form.xxx" 绑定，
 * 不经过本回调。严禁改回无参 v-model="form"（见 FlowFieldGrid.vue 组件契约注释）。
 */
function onFieldChange(key: string, value: unknown) {
  if (key in form) {
    Reflect.set(form, key, value)
  }
}

defineExpose({ form, attachs, actionController, switchType })
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    title="考勤异常情况说明表"
    eyebrow="HUMAN RESOURCES"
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
      subtitle="流程标题由系统自动生成"
      :status="sectionStatus['section-base']"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="baseFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      >
        <!-- 流程标题只读态：旧模板 :42 直接绑定 defWfTitle（自动生成） -->
        <template #field-wfTitle-readonly>
          <span>{{ defaultWfTitle }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 02: 考勤异常信息 -->
    <FlowSection
      id="section-unusual"
      number="02"
      title="考勤异常信息"
      subtitle="未打卡日期、类别与原因"
      :status="sectionStatus['section-unusual']"
      :status-text="unusualPendingCount > 0 ? `待填 ${unusualPendingCount} 项` : '已完成'"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="unusualFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      >
        <!-- 未打卡日期可编辑态：旧 :72 vue-datepicker-local，编辑态回填 Date 对象 -->
        <template #field-clockDate>
          <el-date-picker
            v-model="form.clockDate"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择未打卡日期"
            class="oa-w-full"
          />
        </template>
        <!-- 未打卡日期只读态：回填为 yyyy-MM-dd 字符串 -->
        <template #field-clockDate-readonly>
          <span>{{ formatClockDateDisplay(form.clockDate) }}</span>
        </template>

        <!-- 未打卡类别可编辑态（上班卡 1 / 下班卡 2） -->
        <template #field-clockType>
          <el-select v-model="form.clockType" placeholder="请选择..." clearable class="oa-w-full">
            <el-option
              v-for="item in clockTypeOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </template>

        <!-- 未打卡原因可编辑态：旧 :94 b-form-textarea，选填 -->
        <template #field-clockReason>
          <el-input
            v-model="form.clockReason"
            type="textarea"
            :rows="3"
            placeholder="请输入未打卡原因.."
          />
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 03: 附件区域 -->
    <FlowSection
      id="section-attach"
      number="03"
      title="附件区域"
      subtitle="工作时间、地点监控图片上传"
      :status="sectionStatus['section-attach']"
      :status-text="attachs.length > 0 ? '已完成' : '待上传附件'"
    >
      <OaAttachmentUpload v-model="attachs" :readonly="!isFormEdit" />
    </FlowSection>
  </FlowShell>
</template>

<style scoped lang="scss">
:deep(.oa-w-full.el-date-editor) {
  --el-date-editor-width: 100%;
}
</style>
