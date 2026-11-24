<script setup lang="ts">
/**
 * 出差申请流程视图组件
 * 对照旧前端：WorkTravelApply.vue（基准 76d34685，1381 行）
 * 依据：T-0047 §2.2 Subagent B、LI-059、D15、D18
 * 单份定义驱动 6 状态编辑/只读多态；同行人员选人复用 OaStaffPickerDialog 多选模式
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import OaStaffPickerDialog from '@/components/staff/OaStaffPickerDialog.vue'
import type { FlowFieldSchema } from '@/flow/types'
import { useWorkTravelForm, formatTravelDate } from '../composables/useWorkTravelForm'

const route = useRoute()
const {
  form,
  attachs,
  opinion,
  switchType,
  hourOptions,
  vehicleOptions,
  togethers,
  staffPickerVisible,
  defaultWfTitle,
  sections,
  sectionStatus,
  travelPendingCount,
  saveHint,
  flowState,
  isFormEdit,
  flowActions,
  actionController,
  openStaffPicker,
  confirmTogether,
  removeTogether,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useWorkTravelForm()

// 申请日期只读展示：详情态为后端原始值（毫秒/字符串），需格式化（旧 getWorkApply 未格式化 applyDate）
const applyDateDisplay = computed(() => formatTravelDate(form.applyDate))

// 同行人员只读展示：有已选人员展示姓名，否则展示 together 串（旧 :189-198 文本域分支）
const togetherDisplay = computed(() =>
  togethers.value.length > 0
    ? togethers.value.map((item) => item.staffName).join(';')
    : form.together || '—'
)

const baseFields = computed<FlowFieldSchema[]>(() => [
  // 流程标题旧模板始终只读并展示 defWfTitle（旧 :42）
  { key: 'wfTitle', label: '流程标题', readonly: true, span: 2, slotName: 'field-wfTitle' }
])

const travelFields = computed<FlowFieldSchema[]>(() => [
  { key: 'applyManName', label: '申请人', readonly: true },
  { key: 'orgName', label: '申请部门', readonly: true },
  { key: 'applyDate', label: '申请日期', readonly: true, slotName: 'field-applyDate' },
  { key: 'dest', label: '目的地', required: true, maxlength: 30, slotName: 'field-dest' },
  { key: 'vehicle', label: '交通工具', required: true, slotName: 'field-vehicle' },
  { key: 'totalDays', label: '总共', unit: '天', slotName: 'field-totalDays' },
  { key: 'travelTime', label: '出差时间', required: true, span: 2, slotName: 'field-travelTime' },
  {
    key: 'tripReason',
    label: '出差事由',
    required: true,
    span: 2,
    maxlength: 256,
    slotName: 'field-tripReason'
  },
  { key: 'together', label: '同行人员', span: 2, slotName: 'field-together' }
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

defineExpose({ form, switchType, confirmTogether })
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    title="出差申请"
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

    <!-- 区块 02: 出差申请信息 -->
    <FlowSection
      id="section-travel"
      number="02"
      title="出差申请信息"
      subtitle="出差目的地、交通工具、起止时间与同行人员"
      :status="sectionStatus['section-travel']"
      :status-text="travelPendingCount > 0 ? `待填 ${travelPendingCount} 项` : '已完成'"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="travelFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      >
        <template #field-applyDate-readonly>
          <span>{{ applyDateDisplay || '—' }}</span>
        </template>

        <!-- 目的地（旧 :70-72，maxlength 30） -->
        <template #field-dest>
          <el-input v-model="form.dest" maxlength="30" placeholder="请输入目的地.." clearable />
        </template>

        <!-- 交通工具（旧 :80-82，字典 vehicle；只读态展示 vehicleName，旧 :79） -->
        <template #field-vehicle>
          <el-select
            v-model="form.vehicle"
            placeholder="请选择交通工具.."
            clearable
            style="width: 100%"
          >
            <el-option
              v-for="opt in vehicleOptions"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </el-select>
        </template>
        <template #field-vehicle-readonly>
          <span>{{ form.vehicleName || '—' }}</span>
        </template>

        <!-- 总共天数：自动计算，编辑态可手改（旧 :259 :readonly='!isFormEdit'），补齐单位后缀 -->
        <template #field-totalDays>
          <el-input v-model="form.totalDays" type="number" placeholder="自动计算">
            <template #append>天</template>
          </el-input>
        </template>

        <!-- 出差时间：日期与时刻分离（旧 :223-248） -->
        <template #field-travelTime>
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
        <template #field-travelTime-readonly>
          <span>{{
            form.beginDate || form.endDate ? `${form.beginDate} 至 ${form.endDate}` : '—'
          }}</span>
        </template>

        <!-- 出差事由（旧 :289） -->
        <template #field-tripReason>
          <el-input
            v-model="form.tripReason"
            type="textarea"
            :rows="3"
            maxlength="256"
            placeholder="请输入出差事由.."
          />
        </template>

        <!-- 同行人员：编辑态选人面板 + 已选可删除；非编辑态展示姓名（旧 :88-198） -->
        <template #field-together>
          <div class="together-box">
            <el-tag
              v-for="(item, index) in togethers"
              :key="String(item.staffId ?? index)"
              closable
              class="staff-tag"
              @close="removeTogether(index)"
            >
              {{ item.staffName }}
            </el-tag>
            <el-button type="primary" size="small" @click="openStaffPicker">
              选择同行人员
            </el-button>
          </div>
        </template>
        <template #field-together-readonly>
          <span>{{ togetherDisplay }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 03: 附件区域 -->
    <FlowSection
      id="section-attach"
      number="03"
      title="附件区域"
      subtitle="出差相关材料上传与查看"
      :status="sectionStatus['section-attach']"
    >
      <OaAttachmentUpload v-model="attachs" :readonly="!isFormEdit" />
    </FlowSection>

    <!-- 侧栏填表说明 -->
    <template #instructions>
      <div class="travel-instructions">
        <h4>填表说明：</h4>
        <ol>
          <li>
            出差天数按日历天折算：出发日上午（12:00 前）计 1 天、下午计 0.5 天；返回日上午计 0.5
            天、下午计 1 天，不扣除周末与节假日。
          </li>
          <li>同行人员支持按机构树筛选，可按姓名或岗位查询，提交时以所选人员为准。</li>
        </ol>
      </div>
    </template>
  </FlowShell>

  <!--
    同行人员多选弹窗（旧 :88-198 机构树 + 员工多选）
    说明：旧代码一次性加载 pageSize=200000，新组件默认分页参数不同，
    属同一 /staff/base/page 接口的参数差异，已在核对表登记
  -->
  <OaStaffPickerDialog
    v-model="staffPickerVisible"
    title="选择同行人员"
    multiple
    :selected="togethers"
    width="920px"
    @confirm="confirmTogether"
  />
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

.together-box {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  width: 100%;

  .staff-tag {
    background-color: var(--card);
    color: var(--blue);
    border-color: var(--blue-light-7);
  }
}

.travel-instructions {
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
