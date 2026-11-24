<script setup lang="ts">
/**
 * 保证金返还申请流程视图组件
 * 对照旧前端 BailBackApply.vue（636 行，基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 单份字段定义驱动 6 状态多态（D15），桌面端与手机 H5 自适应
 * 布局分区：流程基础信息 / 保证金返还信息（旧表单无附件区域，行为原样承接）
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import BidProjectSelectModal from '../components/shared/BidProjectSelectModal.vue'
import WanAmountTipDialog from '../components/shared/WanAmountTipDialog.vue'
import BidSelectTrigger from '../components/bail-guarantee/BidSelectTrigger.vue'
import type { FlowFieldSchema } from '@/flow/types'
import { formatDateText } from '../utils/projectBidPure'
import { useBailBackForm } from '../composables/useBailBackForm'
import { computeBailBackProgress, formatDisplayWfTitle } from '../composables/bidBailProgress'

const route = useRoute()
const {
  form,
  opinion,
  switchType,
  depositTypeList,
  sections,
  flowState,
  isFormEdit,
  flowActions,
  actionController,
  wanPrompt,
  resolvedWfTitle,
  showProjectModal,
  openProjectModal,
  handleProjectConfirm,
  mergeFormUpdate,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useBailBackForm()

const baseFields = computed<FlowFieldSchema[]>(() => [
  { key: 'wfTitle', label: '流程标题', readonly: true, span: 2 }
])

const bailBackFields = computed<FlowFieldSchema[]>(() => [
  { key: 'bidName', label: '项目名称', required: true, slotName: 'field-bidName' },
  { key: 'projectCode', label: '项目编号', readonly: true },
  { key: 'projectCateName', label: '项目类别', readonly: true },
  {
    key: 'depositType',
    label: '保证金类型',
    required: true,
    slotName: 'field-depositType',
    displayKey: 'depositTypeName'
  },
  { key: 'backAmount', label: '返还金额(万元)', type: 'number', required: true },
  { key: 'backDate', label: '返还日期', required: true, slotName: 'field-backDate' },
  { key: 'remark', label: '备注', type: 'textarea', span: 2, maxlength: 256 }
])

const progress = computed(() =>
  computeBailBackProgress({
    form,
    resolvedWfTitle: resolvedWfTitle.value,
    state: flowState.value
  })
)

defineExpose({ form })
</script>

<template>
  <div class="bail-back-apply-view">
    <FlowShell
      v-model:opinion="opinion"
      v-model:switch-type="switchType"
      title="保证金返还申请"
      eyebrow="PROJECT DEPOSIT"
      :state="flowState"
      :actions="flowActions"
      :sections="sections"
      :section-status="progress.sectionStatus"
      :save-hint="progress.saveHint"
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
      <FlowSection id="section-base" number="01" title="流程基础信息" subtitle="流程标题">
        <FlowFieldGrid
          :model-value="form"
          :fields="baseFields"
          :is-form-edit="isFormEdit"
          @update:model-value="mergeFormUpdate"
        >
          <template #field-wfTitle-readonly>
            <span>{{ formatDisplayWfTitle(resolvedWfTitle) }}</span>
          </template>
        </FlowFieldGrid>
      </FlowSection>

      <!-- 区块 02: 保证金返还信息 -->
      <FlowSection
        id="section-bail-back"
        number="02"
        title="保证金返还信息"
        subtitle="选择投标项目并填写返还金额与返还日期"
      >
        <FlowFieldGrid
          :model-value="form"
          :fields="bailBackFields"
          :is-form-edit="isFormEdit"
          @update:model-value="mergeFormUpdate"
        >
          <!-- 项目名称：编辑态点击弹出投标项目选单（旧 doSelectProject/onProjectOk） -->
          <template #field-bidName>
            <BidSelectTrigger
              :model-value="form.bidName"
              placeholder="点击选择项目"
              button-text="选择项目"
              @pick="openProjectModal"
            />
          </template>
          <template #field-bidName-readonly>
            <span>{{ form.bidName || '—' }}</span>
          </template>

          <!-- 保证金类型：字典下拉（旧 depositTypeList） -->
          <template #field-depositType>
            <el-select
              v-model="form.depositType"
              placeholder="请选择保证金类型"
              clearable
              style="width: 100%"
            >
              <el-option
                v-for="item in depositTypeList"
                :key="String(item.keyValue)"
                :label="String(item.valueName)"
                :value="item.keyValue ?? ''"
              />
            </el-select>
          </template>

          <!-- 返还日期：编辑态 Date 绑定（旧 vue-datepicker-local），只读态格式化文本 -->
          <template #field-backDate>
            <el-date-picker
              v-model="form.backDate"
              type="date"
              placeholder="请选择返还日期"
              style="width: 100%"
            />
          </template>
          <template #field-backDate-readonly>
            <span>{{ form.backDate ? formatDateText(form.backDate) : '—' }}</span>
          </template>
        </FlowFieldGrid>
      </FlowSection>
    </FlowShell>

    <!-- 投标项目选择弹窗（旧 ProjectModal flag=3，旧组件中 flag 已注释不参与请求） -->
    <BidProjectSelectModal
      v-model:visible="showProjectModal"
      @confirm="handleProjectConfirm"
      @cancel="showProjectModal = false"
    />

    <!-- 万元单位金额五位数提示弹窗（旧 :127-129，仅 backAmount 一处） -->
    <WanAmountTipDialog
      :visible="wanPrompt.visible.value"
      unit="万元"
      @update:visible="(val) => (wanPrompt.visible.value = val)"
      @confirm="wanPrompt.confirm"
    />
  </div>
</template>
