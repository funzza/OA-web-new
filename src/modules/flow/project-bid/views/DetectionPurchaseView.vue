<script setup lang="ts">
/**
 * 检测采购申请流程视图（/flow/detectionPurchase）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/detection/detectionPurchase.vue:29-129（表单单份定义驱动多态）
 * - :109-116（合计只读行）、:120-128（采购明细表格）、:131-157（新增/修改弹窗）
 * - :90-108（附件区域，旧 onImport 不打 attachType，单列表直传）
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import DetectionPurchaseItemsTable from '../components/bid-detection/DetectionPurchaseItemsTable.vue'
import type { FlowFieldSchema, FlowSectionItem } from '@/flow/types'
import { useDetectionPurchaseForm } from '../composables/useDetectionPurchaseForm'
import {
  computeDetectionPurchaseProgress,
  formatDisplayWfTitle
} from '../composables/bidBailProgress'

const route = useRoute()
const {
  form,
  osList,
  totalMoney,
  opinion,
  switchType,
  flowState,
  isFormEdit,
  flowActions,
  actionController,
  handleFormUpdate,
  handleItemConfirm,
  handleItemRemove,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useDetectionPurchaseForm()

/** 右侧填写导航分节 */
const sections: FlowSectionItem[] = [
  { id: 'section-base', number: '01', title: '申请信息', subtitle: '流程标题、申请人与采购项目' },
  { id: 'section-reason', number: '02', title: '采购原因', subtitle: '采购事由说明' },
  { id: 'section-items', number: '03', title: '采购明细', subtitle: '采购物品清单与合计金额' },
  { id: 'section-attach', number: '04', title: '附件区域', subtitle: '相关证明材料上传与查看' }
]

const baseFields = computed<FlowFieldSchema[]>(() => [
  { key: 'wfTitle', label: '流程标题', readonly: true, span: 2 },
  { key: 'applyManName', label: '申请人', readonly: true },
  { key: 'orgName', label: '申请部门', readonly: true },
  { key: 'applyDate', label: '申请日期', readonly: true },
  { key: 'projectName', label: '项目名称', span: 2 }
])

const reasonFields = computed<FlowFieldSchema[]>(() => [
  { key: 'reason', label: '采购原因', type: 'textarea', span: 2, rows: 3 }
])

const progress = computed(() =>
  computeDetectionPurchaseProgress({
    form,
    osList: osList.value,
    state: flowState.value
  })
)

defineExpose({ form, osList, totalMoney })
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    title="检测采购申请"
    eyebrow="DETECTION PURCHASE"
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
    @update:show-back-dialog="(val) => (actionController.backDirectVisible.value = val)"
    @update:show-sel-deal-man-dialog="(val) => (actionController.selDealManVisible.value = val)"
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
    <!-- 区块 01: 申请信息 -->
    <FlowSection
      id="section-base"
      number="01"
      title="申请信息"
      subtitle="流程标题、申请人与采购项目"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="baseFields"
        :is-form-edit="isFormEdit"
        @update:model-value="handleFormUpdate"
      >
        <template #field-wfTitle-readonly>
          <span>{{ formatDisplayWfTitle(form.wfTitle) }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 02: 采购原因 -->
    <FlowSection id="section-reason" number="02" title="采购原因" subtitle="采购事由说明">
      <FlowFieldGrid
        :model-value="form"
        :fields="reasonFields"
        :is-form-edit="isFormEdit"
        @update:model-value="handleFormUpdate"
      />
    </FlowSection>

    <!-- 区块 03: 采购明细 -->
    <FlowSection id="section-items" number="03" title="采购明细" subtitle="采购物品清单与合计金额">
      <div class="total-money-row">
        <label class="total-money-label">合计(元)：</label>
        <el-input :model-value="totalMoney" readonly class="total-money-input" />
      </div>
      <DetectionPurchaseItemsTable
        :items="osList"
        :is-form-edit="isFormEdit"
        @confirm="handleItemConfirm"
        @remove="handleItemRemove"
      />
    </FlowSection>

    <!-- 区块 04: 附件区域 -->
    <FlowSection id="section-attach" number="04" title="附件区域" subtitle="相关证明材料上传与查看">
      <OaAttachmentUpload v-model="form.attachs" :readonly="!isFormEdit" />
    </FlowSection>

    <!-- 侧栏填表说明 -->
    <template #instructions>
      <div class="detection-instructions">
        <ol>
          <li>采购明细需至少添加一条物品记录（拟采购物品、数量、金额为必填项）。</li>
          <li>合计金额由系统按明细自动累加，不可编辑。</li>
          <li>流程标题由系统按“申请人_检测采购申请_采购原因”自动生成。</li>
        </ol>
      </div>
    </template>
  </FlowShell>
</template>

<style scoped lang="scss">
.total-money-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 16px;

  .total-money-label {
    font-size: var(--font-size-small);
    color: var(--muted);
    flex-shrink: 0;
  }

  .total-money-input {
    width: 220px;
  }
}

.detection-instructions {
  font-size: var(--font-size-small);
  color: var(--muted);
  line-height: 1.6;

  ol {
    margin: 0;
    padding-left: 18px;

    li {
      margin-bottom: 4px;
    }
  }
}
</style>
