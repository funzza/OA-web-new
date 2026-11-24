<script setup lang="ts">
/**
 * 外出申请流程视图组件
 * 对照旧前端：OutApply.vue（基准 76d34685，990 行，含 #137 冬令时下午作息）
 * 依据：T-0047 §2.2 Subagent B、LI-059、D15、D18
 * 单份定义驱动 6 状态编辑/只读多态；工时按冬令时作息自动计算
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import type { FlowFieldSchema } from '@/flow/types'
import { useOutApplyForm, formatOutDate } from '../composables/useOutApplyForm'

const route = useRoute()
const {
  form,
  attachs,
  opinion,
  switchType,
  hourOptions,
  defaultWfTitle,
  sections,
  sectionStatus,
  outPendingCount,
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
} = useOutApplyForm()

// 申请日期只读展示：详情态为后端原始值（毫秒/字符串），需格式化为 yyyy-MM-dd（旧 :534）
const applyDateDisplay = computed(() => formatOutDate(form.applyDate))

const baseFields = computed<FlowFieldSchema[]>(() => [
  // 流程标题旧模板始终只读并展示 defWfTitle（旧 :41）
  { key: 'wfTitle', label: '流程标题', readonly: true, span: 2, slotName: 'field-wfTitle' }
])

const outFields = computed<FlowFieldSchema[]>(() => [
  { key: 'applyManName', label: '申请人', readonly: true },
  { key: 'orgName', label: '申请部门', readonly: true },
  { key: 'applyDate', label: '申请日期', readonly: true, slotName: 'field-applyDate' },
  { key: 'totalHours', label: '总共', unit: '小时', required: true, slotName: 'field-totalHours' },
  { key: 'outTime', label: '外出时间', required: true, span: 2, slotName: 'field-outTime' },
  {
    key: 'outReason',
    label: '外出事由',
    required: true,
    span: 2,
    maxlength: 256,
    slotName: 'field-outReason'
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

defineExpose({ form, switchType })
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    title="外出申请"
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
      subtitle="流程标题自动生成，随表单内容实时更新"
      :status="sectionStatus['section-base']"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="baseFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      >
        <template #field-wfTitle-readonly>
          <span>{{ defaultWfTitle }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 02: 外出申请信息 -->
    <FlowSection
      id="section-out"
      number="02"
      title="外出申请信息"
      subtitle="外出起止时间、有效工时与外出事由"
      :status="sectionStatus['section-out']"
      :status-text="outPendingCount > 0 ? `待填 ${outPendingCount} 项` : '已完成'"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="outFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      >
        <template #field-applyDate-readonly>
          <span>{{ applyDateDisplay || '—' }}</span>
        </template>

        <!-- 总共小时：自动计算可手改，编辑态补齐小时单位后缀并附默认计算说明（旧 :112-123） -->
        <template #field-totalHours>
          <div class="total-hours-box">
            <el-input v-model="form.totalHours" type="number" placeholder="自动计算">
              <template #append>小时</template>
            </el-input>
            <span class="total-hours-tip">（默认计算扣除周末及节假日，特殊情况请自行填写）</span>
          </div>
        </template>

        <!-- 外出时间：日期与时刻分离（旧 :85-110） -->
        <template #field-outTime>
          <div class="time-picker-group">
            <el-date-picker
              v-model="form.beginDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="开始日期"
              class="date-picker-input"
            />
            <el-select
              v-model="form.beginHour"
              placeholder="时刻"
              clearable
              class="hour-select-input"
            >
              <el-option v-for="h in hourOptions" :key="h" :label="h" :value="h" />
            </el-select>
            <span class="time-separator">至</span>
            <el-date-picker
              v-model="form.endDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="结束日期"
              class="date-picker-input"
            />
            <el-select
              v-model="form.endHour"
              placeholder="时刻"
              clearable
              class="hour-select-input"
            >
              <el-option v-for="h in hourOptions" :key="h" :label="h" :value="h" />
            </el-select>
          </div>
        </template>
        <template #field-outTime-readonly>
          <span>{{
            form.beginDate || form.endDate ? `${form.beginDate} 至 ${form.endDate}` : '—'
          }}</span>
        </template>

        <!-- 外出事由（旧 :129） -->
        <template #field-outReason>
          <el-input
            v-model="form.outReason"
            type="textarea"
            :rows="3"
            maxlength="256"
            placeholder="请输入外出事由.."
          />
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 03: 附件区域 -->
    <FlowSection
      id="section-attach"
      number="03"
      title="附件区域"
      subtitle="外出相关材料上传与查看"
      :status="sectionStatus['section-attach']"
    >
      <OaAttachmentUpload v-model="attachs" :readonly="!isFormEdit" />
    </FlowSection>

    <!-- 侧栏填表说明 -->
    <template #instructions>
      <div class="out-instructions">
        <h4>填表说明：</h4>
        <ol>
          <li>外出工时按冬令时作息（08:30-12:00 / 13:00-17:00）计算，扣除午休，仅统计工作日。</li>
          <li>补办上月考勤流程需在本月 2 个工作日内提交，外出结束时间不允许早于上一个工作日。</li>
        </ol>
      </div>
    </template>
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
    min-width: 140px;
  }

  .hour-select-input {
    flex: 0 0 116px;
    width: 116px;
  }

  .time-separator {
    flex-shrink: 0;
    padding: 0 2px;
    font-size: var(--font-size-small);
    color: var(--muted);
  }
}

.total-hours-box {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;

  .total-hours-tip {
    font-size: var(--font-size-mini);
    color: var(--muted);
    line-height: 1.4;
  }
}

.out-instructions {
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

@media (max-width: 760px) {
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
