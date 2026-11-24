<script setup lang="ts">
/**
 * 【外出/出差】提前返岗流程视图组件
 * 对照旧前端：ReturnToWorkEarlyApply.vue（942 行；旧前端基准 commit 76d34685）
 * 依据：T-0047 §2.2 Subagent C、D15（单份定义驱动 6 状态多态）、D18
 * 字段显隐对照：关联流程类别下拉编辑态可用（旧 :74）；关联流程编辑态下拉且列表为空时禁用
 * （旧 :86），非编辑态点击标题跳转（旧 :85、showFlow:680-692）。
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import type { FlowFieldSchema, FlowSectionItem } from '@/flow/types'
import {
  RETURN_EARLY_FLOW_TYPE_OPTIONS,
  buildReturnEarlyWfTitle,
  useReturnToWorkEarlyForm
} from '../composables/useReturnToWorkEarlyForm'
import { buildReturnEarlyHourOptions } from '../composables/useAttendanceFlowShared'
import {
  buildReturnEarlyProgress,
  resolveAttendanceSaveHint
} from '../composables/attendanceProgress'

const route = useRoute()
const {
  form,
  attachs,
  opinion,
  switchType,
  selectOperateFlowList,
  flowState,
  flowActions,
  actionController,
  handleRelevanceFlowTypeChange,
  handleRelevanceFlowChange,
  handleReturnDateChange,
  handleReturnHourChange,
  showOriginalFlow,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useReturnToWorkEarlyForm()

/**
 * FlowFieldGrid 内置控件（数字框/文本域）会整表回传更新；
 * 此处合并回响应式表单对象，保持 composable 内同一引用不被整体替换。
 */
function onFieldChange(key: string, value: unknown) {
  if (key in form) {
    Reflect.set(form, key, value)
  }
}

/** 时刻下拉 08:00–17:30 去掉 08:00 与 12:30 共 18 项（旧 getClockTime:758-784） */
const hourOptions = buildReturnEarlyHourOptions()
const flowTypeOptions = RETURN_EARLY_FLOW_TYPE_OPTIONS
const isFormEdit = computed(() => flowState.value.isFormEdit)
const defaultWfTitle = computed(() => buildReturnEarlyWfTitle(form.reason))
/** 关联流程下拉在列表为空时禁用（旧 :86） */
const relevanceFlowDisabled = computed(() => selectOperateFlowList.value.length <= 0)
/** 关联流程下拉空态提示占位符 */
const relevanceFlowPlaceholder = computed(() => {
  if (form.relevanceFlowType === null || form.relevanceFlowType === '') {
    return '请先选择关联流程类别'
  }
  if (selectOperateFlowList.value.length === 0) {
    return '暂无可关联流程'
  }
  return '请选择...'
})
/** 只读态关联流程标题：详情 relevanceFlowTitle 优先，编辑选中项回退 */
const relevanceFlowDisplayTitle = computed(() => {
  if (form.relevanceFlowTitle) return form.relevanceFlowTitle
  if (form.relevanceFlow !== null && typeof form.relevanceFlow === 'object') {
    return form.relevanceFlow.wfTitle ?? ''
  }
  return ''
})

const sections: FlowSectionItem[] = [
  { id: 'section-base', number: '01', title: '流程基础信息', subtitle: '流程标题由系统生成' },
  {
    id: 'section-return',
    number: '02',
    title: '提前返岗信息',
    subtitle: '关联原外出/出差流程并填写返岗时间'
  },
  { id: 'section-attach', number: '03', title: '附件区域', subtitle: '相关证明材料上传与查看' }
]

const progress = computed(() => buildReturnEarlyProgress(form, attachs.value.length))
const sectionStatus = computed(() => progress.value.sectionStatus)
const returnPendingCount = computed(() => progress.value.pendingCount)
const saveHint = computed(() =>
  resolveAttendanceSaveHint(flowState.value, progress.value.missingLabels)
)

const baseFields = computed<FlowFieldSchema[]>(() => [
  { key: 'wfTitle', label: '流程标题', readonly: true, span: 2 }
])

const returnFields = computed<FlowFieldSchema[]>(() => [
  { key: 'applyManName', label: '申请人', readonly: true },
  { key: 'applyDate', label: '申请日期', readonly: true },
  { key: 'orgName', label: '所在部门', readonly: true },
  {
    key: 'relevanceFlowType',
    label: '关联流程类别',
    type: 'select',
    options: flowTypeOptions,
    required: true,
    slotName: 'field-relevanceFlowType'
  },
  {
    key: 'relevanceFlow',
    label: '关联流程',
    required: true,
    span: 2,
    slotName: 'field-relevanceFlow'
  },
  { key: 'returnTime', label: '返岗时间', required: true, slotName: 'field-returnTime' },
  { key: 'actualTimeOnOutOrTrip', label: '实际出差/外出时间', type: 'number', unit: '小时' },
  {
    key: 'reason',
    label: '备注说明',
    type: 'textarea',
    span: 2,
    required: true,
    maxlength: 256,
    placeholder: '请输入备注说明..'
  }
])

defineExpose({ form, hourOptions, selectOperateFlowList, switchType })
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    title="【外出/出差】提前返岗申请"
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
      subtitle="流程标题由系统生成"
      :status="sectionStatus['section-base']"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="baseFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      >
        <template #field-wfTitle-readonly>
          <span>{{ defaultWfTitle || '—' }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 02: 提前返岗信息 -->
    <FlowSection
      id="section-return"
      number="02"
      title="提前返岗信息"
      subtitle="关联原外出/出差流程并填写返岗时间"
      :status="sectionStatus['section-return']"
      :status-text="returnPendingCount > 0 ? `待填 ${returnPendingCount} 项` : '已完成'"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="returnFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      >
        <!-- 关联流程类别：编辑态下拉（旧 :74）；只读态由 FlowFieldGrid 按 options 匹配类别名 -->
        <template #field-relevanceFlowType>
          <el-select
            v-model="form.relevanceFlowType"
            placeholder="请选择..."
            style="width: 100%"
            @change="handleRelevanceFlowTypeChange"
          >
            <el-option
              v-for="item in flowTypeOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </template>

        <!-- 关联流程：编辑态下拉（选项为流程对象、展示 wfTitle，旧 :86-88），列表为空时禁用并补充空态引导 -->
        <template #field-relevanceFlow>
          <el-select
            :model-value="form.relevanceFlow"
            :placeholder="relevanceFlowPlaceholder"
            no-data-text="请先选择类别或暂无可关联流程"
            :disabled="relevanceFlowDisabled"
            style="width: 100%"
            @update:model-value="handleRelevanceFlowChange"
          >
            <el-option
              v-for="(item, index) in selectOperateFlowList"
              :key="index"
              :label="item.wfTitle"
              :value="item"
            />
          </el-select>
        </template>
        <!-- 非编辑态点击标题跳转原流程（旧 :85） -->
        <template #field-relevanceFlow-readonly>
          <span class="link-title" @click="showOriginalFlow">{{
            relevanceFlowDisplayTitle || '—'
          }}</span>
        </template>

        <!-- 返岗时间：日期选择器 + 时刻下拉（旧 :98-104） -->
        <template #field-returnTime>
          <div class="time-picker-group">
            <el-date-picker
              v-model="form.returnToWorkEarlyDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="返岗日期"
              class="date-picker-input"
              @change="handleReturnDateChange"
            />
            <el-select
              v-model="form.returnToWorkEarlyHour"
              placeholder="时刻"
              class="hour-select-input"
              @change="handleReturnHourChange"
            >
              <el-option v-for="h in hourOptions" :key="h" :label="h" :value="h" />
            </el-select>
          </div>
        </template>
        <template #field-returnTime-readonly>
          <span>{{
            form.returnToWorkEarlyDate
              ? `${form.returnToWorkEarlyDate} ${form.returnToWorkEarlyHour || ''}`.trim()
              : '—'
          }}</span>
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
    >
      <OaAttachmentUpload v-model="attachs" :readonly="!isFormEdit" />
    </FlowSection>
  </FlowShell>
</template>

<style scoped lang="scss">
.time-picker-group {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;

  :deep(.date-picker-input.el-date-editor) {
    flex: 1 1 0;
    width: auto;
    min-width: 0;
  }

  .hour-select-input {
    width: 116px;
    flex-shrink: 0;
  }
}

/* 非编辑态关联流程标题可点击跳转（旧 :85 span.blue.link.underline） */
.link-title {
  color: var(--blue);
  text-decoration: underline;
  cursor: pointer;
}

@media (max-width: 768px) {
  .time-picker-group {
    flex-direction: column;
    align-items: stretch;

    :deep(.date-picker-input.el-date-editor),
    .hour-select-input {
      flex: none;
      width: 100%;
    }
  }
}
</style>
