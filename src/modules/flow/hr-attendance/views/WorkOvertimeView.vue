<script setup lang="ts">
/**
 * 加班申请流程视图组件
 * 对照旧前端：WorkOvertime.vue（652 行，基准 76d34685）
 * 依据：T-0047 §2.2、LI-059、D15、D18
 * 单份定义驱动 6 状态多态，桌面端与手机 H5 自适应由框架负责
 * 旧缺陷保留：保存不执行字段校验（旧 :455-464 校验整段被注释，LI-CAND-2）
 */

import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import type { FlowFieldSchema } from '@/flow/types'
import { useWorkOvertimeForm, formatOvertimeTimeDisplay } from '../composables/useWorkOvertimeForm'

const route = useRoute()
const {
  form,
  opinion,
  switchType,
  defaultWfTitle,
  sections,
  sectionStatus,
  overtimePendingCount,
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
} = useWorkOvertimeForm()

/** 是否法定假日加班选项（旧 :70-73） */
const holidayOptions = [
  { label: '是', value: '1' },
  { label: '否', value: '0' }
]

/** 区块 01 流程基础信息（旧模板 :36-43：流程标题自动生成只读） */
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

/** 区块 02 加班申请信息（旧模板 :44-117，字段顺序保持一致） */
const overtimeFields = computed<FlowFieldSchema[]>(() => [
  { key: 'applyManName', label: '申请人', readonly: true },
  { key: 'applyDate', label: '申请日期', readonly: true },
  { key: 'orgName', label: '申请部门', readonly: true },
  {
    key: 'isHoliday',
    label: '是否法定假日加班',
    required: true,
    type: 'select',
    options: holidayOptions,
    displayKey: 'isHolidayName',
    slotName: 'field-isHoliday'
  },
  { key: 'beginTime', label: '加班开始时间', required: true, slotName: 'field-beginTime' },
  { key: 'endTime', label: '加班结束时间', required: true, slotName: 'field-endTime' },
  {
    key: 'workHours',
    label: '加班时长',
    type: 'number',
    required: true,
    unit: '小时',
    placeholder: '请输入加班时长..',
    slotName: 'field-workHours'
  },
  {
    key: 'workReason',
    label: '加班事由',
    type: 'textarea',
    span: 2,
    rows: 3,
    maxlength: 256,
    required: true,
    placeholder: '请输入加班事由..',
    slotName: 'field-workReason'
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

defineExpose({ form, actionController, switchType })
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    title="加班申请"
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
        <!-- 流程标题只读态：旧模板 :41 直接绑定 defWfTitle（自动生成） -->
        <template #field-wfTitle-readonly>
          <span>{{ defaultWfTitle }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 02: 加班申请信息 -->
    <FlowSection
      id="section-overtime"
      number="02"
      title="加班申请信息"
      subtitle="加班起止时间、时长与事由"
      :status="sectionStatus['section-overtime']"
      :status-text="overtimePendingCount > 0 ? `待填 ${overtimePendingCount} 项` : '已完成'"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="overtimeFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      >
        <!-- 是否法定假日加班可编辑态：旧 :70-74 b-form-select（是 1 / 否 0） -->
        <template #field-isHoliday>
          <el-select v-model="form.isHoliday" placeholder="" style="width: 100%">
            <el-option
              v-for="item in holidayOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </template>

        <!-- 加班开始时间可编辑态：旧 :83 vue-datepicker-local，编辑态回填 Date 对象 -->
        <template #field-beginTime>
          <el-date-picker
            v-model="form.beginTime"
            type="datetime"
            value-format="YYYY-MM-DD HH:mm:ss"
            placeholder="请选择加班开始时间"
            style="width: 100%"
          />
        </template>
        <!-- 加班开始时间只读态：旧 :82 文本展示，回填为 yyyy-MM-dd hh:mm 字符串 -->
        <template #field-beginTime-readonly>
          <span>{{ formatOvertimeTimeDisplay(form.beginTime) }}</span>
        </template>

        <!-- 加班结束时间可编辑态：旧 :91 vue-datepicker-local，编辑态回填 Date 对象 -->
        <template #field-endTime>
          <el-date-picker
            v-model="form.endTime"
            type="datetime"
            value-format="YYYY-MM-DD HH:mm:ss"
            placeholder="请选择加班结束时间"
            style="width: 100%"
          />
        </template>
        <!-- 加班结束时间只读态：旧 :90 文本展示，回填为 yyyy-MM-dd hh:mm 字符串 -->
        <template #field-endTime-readonly>
          <span>{{ formatOvertimeTimeDisplay(form.endTime) }}</span>
        </template>

        <!-- 加班时长可编辑态：旧 :102 type=number 输入框，仅新建态自动计算，补齐小时单位后缀 -->
        <template #field-workHours>
          <el-input v-model="form.workHours" type="number" placeholder="请输入加班时长..">
            <template #append>小时</template>
          </el-input>
        </template>

        <!-- 加班事由可编辑态：旧 :114 textarea，maxlength 256 -->
        <template #field-workReason>
          <el-input
            v-model="form.workReason"
            type="textarea"
            :rows="3"
            :maxlength="256"
            placeholder="请输入加班事由.."
          />
        </template>
      </FlowFieldGrid>
    </FlowSection>
  </FlowShell>
</template>
