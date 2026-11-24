<template>
  <!--
    采购申请流程视图（任务卡 T-0050 / W3-02 P1-2 & P1-3）
    对照旧前端：PurchaseApply.vue（834 行，基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
  -->
  <div class="purchase-apply-view">
    <FlowShell
      v-model:opinion="opinion"
      v-model:switch-type="switchType"
      title="采购申请"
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
      <!-- 区块 01: 采购基础信息（旧 :35-97，迁入 FlowFieldGrid 单份定义多态） -->
      <FlowSection
        id="section-base"
        number="01"
        title="采购基础信息"
        subtitle="项目关联、采购原因与申请信息"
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
          <!-- 是否与项目关联：编辑态下拉，只读态回显“是/否”（旧 :65-76） -->
          <template #field-isProject>
            <el-select v-model="form.isProject" placeholder="请选择" style="width: 100%">
              <el-option
                v-for="opt in yesNoOptions"
                :key="String(opt.value)"
                :label="opt.label"
                :value="opt.value"
              />
            </el-select>
          </template>
          <template #field-isProject-readonly>
            <span>{{ isProjectName }}</span>
          </template>
          <!-- 关联项目名称：isProject==1 展示，flex 组合选单控件 -->
          <template #field-projectName>
            <div class="project-picker-row">
              <el-input
                :model-value="form.projectName"
                readonly
                placeholder="点击选择项目"
                class="project-picker-input"
                @click="openProjectDialog"
              >
                <template #suffix>
                  <el-icon><Search /></el-icon>
                </template>
              </el-input>
              <el-button type="primary" plain @click="openProjectDialog">
                <el-icon><Search /></el-icon>
                <span>选择项目</span>
              </el-button>
            </div>
          </template>
          <template #field-projectName-readonly>
            <span>{{ form.projectName || '—' }}</span>
          </template>
        </FlowFieldGrid>
      </FlowSection>

      <!-- 区块 02: 附件区域（旧 :98-118） -->
      <FlowSection
        id="section-attach"
        number="02"
        title="附件区域"
        subtitle="相关材料上传与查看"
        :status="sectionStatus['section-attach']"
      >
        <OaAttachmentUpload v-model="attachs" :readonly="!isFormEdit" class="purchase-attaches" />
      </FlowSection>

      <!-- 区块 03: 采购明细（旧 :119-148，含合计金额汇总条与 #extra 主按钮） -->
      <FlowSection
        id="section-items"
        number="03"
        title="采购明细"
        subtitle="添加拟采购物品并汇总金额"
        :status="sectionStatus['section-items']"
        :status-text="itemsStatusText"
      >
        <template v-if="isFormEdit" #extra>
          <el-button type="primary" plain size="small" @click="openItemDialog">
            <el-icon><Plus /></el-icon>
            <span>添加物品</span>
          </el-button>
        </template>

        <div class="purchase-total-bar">
          <span class="total-label">合计金额</span>
          <strong class="total-value oa-num">¥ {{ form.totalMoney }}</strong>
          <span class="total-unit">元</span>
        </div>
        <PurchaseItemsTable
          :items="osList"
          :is-form-edit="isFormEdit"
          @edit="openItemEditDialog"
          @delete="handleDeleteItem"
        />
      </FlowSection>
    </FlowShell>

    <!-- 采购明细新增/修改弹窗（旧 :151-177） -->
    <PurchaseItemEditDialog
      v-model:visible="itemDialogVisible"
      :row="editingRow"
      @confirm="handleItemConfirm"
      @cancel="handleItemDialogCancel"
    />

    <!-- 在建项目选择弹窗（旧 :194，flag=2 BuildModal 形态） -->
    <ProjectSelectDialog
      v-model:visible="projectDialogVisible"
      :flag="2"
      @confirm="handleProjectConfirm"
      @cancel="handleProjectDialogCancel"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * 采购申请流程视图组件（任务卡 T-0050 / W3-02）
 * 对照旧前端：PurchaseApply.vue:29-149（表单区）、:151-177（明细弹窗）、:194（项目弹窗）
 * 依据：D11、D15、D18；单份定义驱动 6 状态多态
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { Plus, Search } from '@element-plus/icons-vue'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import type { FlowFieldSchema } from '@/flow/types'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import ProjectSelectDialog from '../components/ProjectSelectDialog.vue'
import PurchaseItemsTable from './PurchaseItemsTable.vue'
import PurchaseItemEditDialog from './PurchaseItemEditDialog.vue'
import { usePurchaseApplyForm } from '../composables/usePurchaseApplyForm'
import { resolveIsProjectName } from '../composables/toolPurchasePure'
import { assignFormField, formatWfTitleDisplay } from '../utils/adminGeneralPure'
import { YES_NO_OPTIONS } from '../types'

const route = useRoute()

const {
  form,
  attachs,
  osList,
  editingRow,
  opinion,
  switchType,
  itemDialogVisible,
  projectDialogVisible,
  sections,
  sectionStatus,
  itemsStatusText,
  saveHint,
  flowState,
  isFormEdit,
  flowActions,
  actionController,
  openItemDialog,
  openItemEditDialog,
  handleItemConfirm,
  handleItemDialogCancel,
  handleDeleteItem,
  openProjectDialog,
  handleProjectConfirm,
  handleProjectDialogCancel,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = usePurchaseApplyForm()

/** 是否选项（旧 PurchaseApply.vue:70-73） */
const yesNoOptions = YES_NO_OPTIONS

/** 是否与项目关联只读回显（旧 getDetail :499） */
const isProjectName = computed(() => resolveIsProjectName(form.isProject))

/** 展示层流程标题（收敛空段双下划线，提交载荷保留原 form.wfTitle） */
const displayWfTitle = computed(() => formatWfTitleDisplay(form.wfTitle))

/** 区块 01 采购基础信息字段定义（单份 Schema 驱动编辑/只读多态） */
const baseFields = computed<FlowFieldSchema[]>(() => {
  const fields: FlowFieldSchema[] = [
    { key: 'wfTitle', label: '流程标题', readonly: true, span: 2 },
    { key: 'applyManName', label: '申请人', readonly: true },
    { key: 'orgName', label: '申请部门', readonly: true },
    { key: 'applyDate', label: '申请日期', readonly: true },
    { key: 'isProject', label: '是否与项目关联', slotName: 'field-isProject' }
  ]
  if (String(form.isProject) === '1') {
    fields.push({
      key: 'projectName',
      label: '关联项目名称',
      span: 2,
      slotName: 'field-projectName'
    })
  }
  fields.push({
    key: 'reason',
    label: '采购原因',
    type: 'textarea',
    rows: 3,
    span: 2,
    placeholder: '请输入采购原因'
  })
  return fields
})

/** FlowFieldGrid 单键原地写回（遵循 T-0053 契约） */
function onFieldChange(key: string, value: unknown) {
  assignFormField(form, key, value)
}

defineExpose({
  form,
  osList,
  actionController,
  switchType,
  handleItemConfirm,
  openItemEditDialog,
  handleDeleteItem
})
</script>

<style scoped lang="scss">
.purchase-apply-view {
  width: 100%;
}

.project-picker-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}

.project-picker-input {
  flex: 1;
  min-width: 0;
  cursor: pointer;

  :deep(.el-input__wrapper),
  :deep(.el-input__inner) {
    cursor: pointer;
  }
}

.purchase-total-bar {
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
  padding: 8px 14px;
  margin-bottom: 14px;
  border-radius: var(--radius-input);
  background: var(--surface-2);
  border: 1px solid var(--line-soft);

  .total-label {
    font-size: var(--font-size-caption);
    color: var(--muted);
    font-weight: 500;
  }

  .total-value {
    font-size: var(--font-size-medium);
    font-weight: 700;
    color: var(--blue);
  }

  .total-unit {
    font-size: var(--font-size-caption);
    color: var(--muted);
  }
}

.purchase-attaches {
  display: block;
}
</style>
