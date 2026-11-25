<script setup lang="ts">
/**
 * 车辆调配申请流程视图组件
 * 对照旧前端：CarSpotting.vue（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 依据：T-0050 分片 A、src/flow/ 流程表单公共框架（单份字段定义驱动编辑/只读多态）
 * 说明：importance/isHide 旧代码不在 UI 展示，仅随载荷下发；所在地为分公司/项目部时
 * 联动展示子公司下拉/项目选择；无填表说明。
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { Search } from '@element-plus/icons-vue'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import ProjectSelectDialog from '../components/ProjectSelectDialog.vue'
import type { FlowFieldSchema } from '@/flow/types'
import { CAR_LOCATION_OPTIONS, type CarSpottingFormModel } from '../types'
import { formatWfTitleDisplay, resolveCarLocationName } from '../utils/adminGeneralPure'
import { useCarSpottingForm } from '../composables/useCarSpottingForm'

const route = useRoute()
const {
  form,
  defWfTitle,
  attaches,
  subCompanyOptions,
  originalProjectDialogVisible,
  destinationProjectDialogVisible,
  isOriginalCompany,
  isOriginalProject,
  isDestinationCompany,
  isDestinationProject,
  openOriginalProjectDialog,
  openDestinationProjectDialog,
  handleOriginalProjectConfirm,
  handleDestinationProjectConfirm,
  opinion,
  switchType,
  sections,
  sectionStatus,
  spottingPendingCount,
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
} = useCarSpottingForm()

const displayWfTitle = computed(() => formatWfTitleDisplay(defWfTitle.value))

/** 流程基础信息 */
const baseFields = computed<FlowFieldSchema[]>(() => [
  { key: 'wfTitle', label: '流程标题', type: 'text', span: 2, readonly: true },
  { key: 'applyManName', label: '申请人', readonly: true },
  { key: 'orgName', label: '所在部门', readonly: true },
  { key: 'applyDate', label: '申请日期', readonly: true }
])

/** 车辆调配信息（旧 CarSpotting.vue:76-199，含所在地/目的地条件行） */
const spottingFields = computed<FlowFieldSchema[]>(() => {
  const fields: FlowFieldSchema[] = [
    { key: 'borrower', label: '借用人', required: true },
    { key: 'recipient', label: '接收人', required: true },
    { key: 'original', label: '车辆原所在地', required: true, slotName: 'field-original' }
  ]
  if (isOriginalCompany.value) {
    fields.push({
      key: 'originalCompany',
      label: '车辆所在分公司',
      required: true,
      slotName: 'field-originalCompany'
    })
  }
  if (isOriginalProject.value) {
    fields.push({
      key: 'originalProject',
      label: '车辆所在项目部',
      required: true,
      slotName: 'field-originalProject'
    })
  }
  fields.push(
    { key: 'destination', label: '调配目的地', required: true, slotName: 'field-destination' },
    { key: 'handoverTime', label: '交接时间', required: true, slotName: 'field-handoverTime' }
  )
  if (isDestinationCompany.value) {
    fields.push({
      key: 'destinationCompany',
      label: '调配分公司',
      required: true,
      slotName: 'field-destinationCompany'
    })
  }
  if (isDestinationProject.value) {
    fields.push({
      key: 'destinationProject',
      label: '调配项目部',
      required: true,
      slotName: 'field-destinationProject'
    })
  }
  fields.push(
    { key: 'licensePlate', label: '车牌号', required: true },
    {
      key: 'annualInspectionTime',
      label: '年检时间',
      required: true,
      slotName: 'field-annualInspectionTime'
    },
    {
      key: 'durationInsurance',
      label: '保险到期时间',
      required: true,
      slotName: 'field-durationInsurance'
    },
    { key: 'violationNumber', label: '调配前违章数量' },
    { key: 'remark', label: '借调事由', type: 'textarea', span: 2, required: true, rows: 5 }
  )
  return fields
})

/** FlowFieldGrid 回传整份表单副本，合并回响应式 form（保持原对象引用不更换） */
function handleFieldUpdate(next: Partial<CarSpottingFormModel>) {
  Object.assign(form, next)
}

defineExpose({ form, attaches, defWfTitle, subCompanyOptions, actionController })
</script>

<template>
  <div class="car-spotting-view">
    <FlowShell
      v-model:opinion="opinion"
      v-model:switch-type="switchType"
      v-model:show-back-dialog="actionController.backDirectVisible.value"
      v-model:show-sel-deal-man-dialog="actionController.selDealManVisible.value"
      v-model:show-rela-proc-dialog="actionController.relaProcVisible.value"
      title="车辆调配申请"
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
        subtitle="流程标题与申请信息"
        :status="sectionStatus['section-base']"
      >
        <FlowFieldGrid
          :fields="baseFields"
          :model-value="form"
          :is-form-edit="isFormEdit"
          @update:model-value="handleFieldUpdate"
        >
          <!-- 流程标题只读展示生成式（旧 defWfTitle，取申请人姓名） -->
          <template #field-wfTitle-readonly>
            <span>{{ displayWfTitle }}</span>
          </template>
        </FlowFieldGrid>
      </FlowSection>

      <!-- 区块 02: 车辆调配信息 -->
      <FlowSection
        id="section-spotting"
        number="02"
        title="车辆调配信息"
        subtitle="借调双方、路线与交接安排"
        :status="sectionStatus['section-spotting']"
        :status-text="spottingPendingCount > 0 ? `待填 ${spottingPendingCount} 项` : '已完成'"
      >
        <FlowFieldGrid
          :fields="spottingFields"
          :model-value="form"
          :is-form-edit="isFormEdit"
          @update:model-value="handleFieldUpdate"
        >
          <!-- 车辆原所在地 -->
          <template #field-original>
            <el-select
              v-model="form.original"
              placeholder="请选择车辆原所在地"
              clearable
              class="oa-w-full"
            >
              <el-option
                v-for="item in CAR_LOCATION_OPTIONS"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </template>
          <template #field-original-readonly>
            <span>{{ resolveCarLocationName(form.original) || '—' }}</span>
          </template>

          <!-- 车辆原所在分公司（original=2 时联动展示） -->
          <template #field-originalCompany>
            <el-select
              v-model="form.originalCompany"
              placeholder="请选择车辆原所在分公司"
              clearable
              class="oa-w-full"
            >
              <el-option
                v-for="item in subCompanyOptions"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </template>

          <!-- 车辆原所在项目部（original=3 时联动展示，点击打开项目选择弹窗） -->
          <template #field-originalProject>
            <el-input
              :model-value="form.originalProject"
              readonly
              placeholder="点击选择车辆原所在项目部"
              class="project-trigger-input"
              @click="openOriginalProjectDialog"
            >
              <template #suffix>
                <el-icon><Search /></el-icon>
              </template>
            </el-input>
          </template>

          <!-- 调配目的地 -->
          <template #field-destination>
            <el-select
              v-model="form.destination"
              placeholder="请选择调配目的地"
              clearable
              class="oa-w-full"
            >
              <el-option
                v-for="item in CAR_LOCATION_OPTIONS"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </template>
          <template #field-destination-readonly>
            <span>{{ resolveCarLocationName(form.destination) || '—' }}</span>
          </template>

          <!-- 调配分公司（destination=2 时联动展示） -->
          <template #field-destinationCompany>
            <el-select
              v-model="form.destinationCompany"
              placeholder="请选择调配分公司"
              clearable
              class="oa-w-full"
            >
              <el-option
                v-for="item in subCompanyOptions"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </template>

          <!-- 调配项目部（destination=3 时联动展示，点击打开项目选择弹窗） -->
          <template #field-destinationProject>
            <el-input
              :model-value="form.destinationProject"
              readonly
              placeholder="点击选择调配项目部"
              class="project-trigger-input"
              @click="openDestinationProjectDialog"
            >
              <template #suffix>
                <el-icon><Search /></el-icon>
              </template>
            </el-input>
          </template>

          <!-- 交接时间 -->
          <template #field-handoverTime>
            <el-date-picker
              v-model="form.handoverTime"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="请选择交接时间"
              class="oa-w-full"
            />
          </template>

          <!-- 年检时间 -->
          <template #field-annualInspectionTime>
            <el-date-picker
              v-model="form.annualInspectionTime"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="请选择年检时间"
              class="oa-w-full"
            />
          </template>

          <!-- 保险到期时间 -->
          <template #field-durationInsurance>
            <el-date-picker
              v-model="form.durationInsurance"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="请选择保险到期时间"
              class="oa-w-full"
            />
          </template>
        </FlowFieldGrid>
      </FlowSection>

      <!-- 区块 03: 附件区域（旧 CarSpotting.vue:201-219 上传/预览/下载/删除） -->
      <FlowSection
        id="section-attach"
        number="03"
        title="附件区域"
        subtitle="相关证明材料上传与查看"
        :status="sectionStatus['section-attach']"
      >
        <OaAttachmentUpload v-model="attaches" :readonly="!isFormEdit" />
      </FlowSection>
    </FlowShell>

    <!-- 项目选择弹窗（ProjectList 形态，不传 flag；仅回填项目名） -->
    <ProjectSelectDialog
      v-model:visible="originalProjectDialogVisible"
      @confirm="handleOriginalProjectConfirm"
      @cancel="originalProjectDialogVisible = false"
    />
    <ProjectSelectDialog
      v-model:visible="destinationProjectDialogVisible"
      @confirm="handleDestinationProjectConfirm"
      @cancel="destinationProjectDialogVisible = false"
    />
  </div>
</template>

<style scoped lang="scss">
.project-trigger-input {
  cursor: pointer;

  :deep(.el-input__inner) {
    cursor: pointer;
  }
}

:deep(.oa-w-full.el-date-editor) {
  --el-date-editor-width: 100%;
}
</style>
