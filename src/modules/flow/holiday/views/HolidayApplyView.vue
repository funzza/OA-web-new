<script setup lang="ts">
/**
 * 请假申请流程视图组件
 * 对照旧前端：HolidayApply.vue（1519 行）
 * 依据：T-0010、LI-059、LI-060、D11、D15、D18
 * 单份定义驱动 6 状态多态，桌面端与手机 H5 自适应
 */

import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import type { FlowFieldSchema } from '@/flow/types'
import { HOLIDAY_IMPORTANCE_OPTIONS } from '../types'
import { useHolidayForm } from '../composables/useHolidayForm'

const route = useRoute()
const {
  form,
  attachs,
  opinion,
  switchType,
  clockTimeOptions,
  filteredHolidayTypes,
  displayWfTitle,
  sections,
  sectionStatus,
  holidayPendingCount,
  attachSectionStatusText,
  saveHint,
  flowState,
  isFormEdit,
  flowActions,
  actionController,
  handleBeginDateChange,
  handleBeginHourChange,
  handleEndDateChange,
  handleEndHourChange,
  handleHolidayTypeChange,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useHolidayForm()

const baseFields = computed<FlowFieldSchema[]>(() => [
  {
    key: 'wfTitle',
    label: '流程标题',
    type: 'text',
    span: 2,
    placeholder: displayWfTitle.value
  },
  {
    key: 'importance',
    label: '紧急程度',
    type: 'select',
    span: 2,
    options: [...HOLIDAY_IMPORTANCE_OPTIONS]
  }
])

const holidayFields = computed<FlowFieldSchema[]>(() => {
  const fields: FlowFieldSchema[] = [
    { key: 'applyManName', label: '申请人', readonly: true },
    { key: 'orgName', label: '申请部门', readonly: true },
    { key: 'holidayType', label: '请假类型', required: true, slotName: 'field-holidayType' },
    { key: 'beginTime', label: '请假开始时间', required: true, slotName: 'field-beginTime' },
    { key: 'endTime', label: '请假结束时间', required: true, slotName: 'field-endTime' }
  ]

  // 岗位类别：仅在 isFormEdit 为 true 时渲染 (复刻 HolidayApply.vue:105)
  if (isFormEdit.value) {
    fields.push({
      key: 'isExpatriate',
      label: '岗位类别',
      required: true,
      slotName: 'field-isExpatriate'
    })
  }

  fields.push(
    { key: 'applyDate', label: '申请时间', readonly: true },
    { key: 'totalDays', label: '请假天数', readonly: true, unit: '天' },
    {
      key: 'tripReason',
      label: '请假事由',
      type: 'textarea',
      span: 2,
      required: true,
      maxlength: 256,
      placeholder: '请输入请假事由..'
    }
  )

  return fields
})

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

defineExpose({ form, attachs, switchType, actionController })
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    title="请假申请"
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
      subtitle="包含流程标题与紧急程度"
      :status="sectionStatus['section-base']"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="baseFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      >
        <template #field-wfTitle-readonly>
          <span>{{ form.wfTitle?.trim() || displayWfTitle }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 02: 休假基本信息 -->
    <FlowSection
      id="section-holiday"
      number="02"
      title="休假基本信息"
      subtitle="休假时间、类型与折算天数"
      :status="sectionStatus['section-holiday']"
      :status-text="holidayPendingCount > 0 ? `待填 ${holidayPendingCount} 项` : '已完成'"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="holidayFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      >
        <!-- 请假类型可编辑态 -->
        <template #field-holidayType>
          <el-select
            v-model="form.holidayType"
            placeholder="请选择请假类型.."
            clearable
            style="width: 100%"
            @change="handleHolidayTypeChange"
          >
            <el-option
              v-for="item in filteredHolidayTypes"
              :key="item.keyValue"
              :label="item.valueName"
              :value="item.keyValue"
            />
          </el-select>
        </template>
        <!-- 请假类型只读态 -->
        <template #field-holidayType-readonly>
          <span>{{ form.holidayTypeName || '—' }}</span>
        </template>

        <!-- 请假开始时间可编辑态 -->
        <template #field-beginTime>
          <div class="time-picker-group">
            <el-date-picker
              v-model="form.beginDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="开始日期"
              class="date-picker-input"
              @change="handleBeginDateChange"
            />
            <el-select
              v-model="form.beginHour"
              placeholder="时刻"
              clearable
              class="hour-select-input"
              @change="handleBeginHourChange"
            >
              <el-option v-for="h in clockTimeOptions" :key="h" :label="h" :value="h" />
            </el-select>
          </div>
        </template>
        <!-- 请假开始时间只读态 -->
        <template #field-beginTime-readonly>
          <span>{{
            form.beginDate ? `${form.beginDate} ${form.beginHour || ''}`.trim() : '—'
          }}</span>
        </template>

        <!-- 请假结束时间可编辑态 -->
        <template #field-endTime>
          <div class="time-picker-group">
            <el-date-picker
              v-model="form.endDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="结束日期"
              class="date-picker-input"
              @change="handleEndDateChange"
            />
            <el-select
              v-model="form.endHour"
              placeholder="时刻"
              clearable
              class="hour-select-input"
              @change="handleEndHourChange"
            >
              <el-option v-for="h in clockTimeOptions" :key="h" :label="h" :value="h" />
            </el-select>
          </div>
        </template>
        <!-- 请假结束时间只读态 -->
        <template #field-endTime-readonly>
          <span>{{ form.endDate ? `${form.endDate} ${form.endHour || ''}`.trim() : '—' }}</span>
        </template>

        <!-- 岗位类别可编辑态 -->
        <template #field-isExpatriate>
          <el-select
            v-model="form.isExpatriate"
            placeholder="请选择岗位类别.."
            clearable
            style="width: 100%"
          >
            <el-option label="本部人员(双休)" :value="1" />
            <el-option label="外派人员(单休/大小周)" :value="0" />
          </el-select>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 03: 附件区域 -->
    <FlowSection
      id="section-attach"
      number="03"
      title="附件区域"
      subtitle="相关证明材料上传与查看"
      :status="sectionStatus['section-attach']"
      :status-text="attachSectionStatusText"
    >
      <OaAttachmentUpload v-model="attachs" :readonly="!isFormEdit" />
    </FlowSection>

    <!-- 侧栏填表说明 -->
    <template #instructions>
      <div class="holiday-instructions">
        <h4>填表说明：</h4>
        <ol>
          <li>
            冬休假：15天内按全额工资核发，15-30天按基本工资核发，超过30天，超过的天数不核发当日日薪；
          </li>
          <li>病假、产假、婚假、冬休假、丧假、路程假必须提供附件。</li>
        </ol>
      </div>
    </template>
  </FlowShell>
</template>

<style scoped lang="scss">
.time-picker-group {
  --el-date-editor-width: 100%;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 128px;
  align-items: center;
  gap: 8px;
  width: 100%;

  :deep(.date-picker-input.el-date-editor.el-input),
  :deep(.date-picker-input.el-date-editor .el-input__wrapper) {
    width: 100%;
    min-width: 0;
  }

  .hour-select-input {
    width: 100%;
    min-width: 0;
  }
}

.holiday-instructions {
  font-size: var(--font-size-small);
  color: var(--muted);
  line-height: 1.6;

  h4 {
    margin: 0 0 6px 0;
    font-size: var(--font-size-small);
    color: var(--form-instructions-title);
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

@media (max-width: 768px) {
  .time-picker-group {
    grid-template-columns: 1fr;
  }
}
</style>
