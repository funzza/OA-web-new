<template>
  <!--
    采购申请流程视图（任务卡 T-0050）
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
      <!-- 区块 01: 采购基础信息（旧 :35-97） -->
      <FlowSection
        id="section-base"
        number="01"
        title="采购基础信息"
        subtitle="项目关联、采购原因与申请信息"
      >
        <el-row :gutter="16" class="base-info-row">
          <el-col :xs="24" :sm="24">
            <div class="field-cell">
              <label class="field-label">流程标题</label>
              <el-input :model-value="form.wfTitle" readonly />
            </div>
          </el-col>
          <el-col :xs="24" :sm="8">
            <div class="field-cell">
              <label class="field-label">申请人</label>
              <el-input :model-value="form.applyManName" readonly />
            </div>
          </el-col>
          <el-col :xs="24" :sm="8">
            <div class="field-cell">
              <label class="field-label">申请部门</label>
              <el-input :model-value="form.orgName" readonly />
            </div>
          </el-col>
          <el-col :xs="24" :sm="8">
            <div class="field-cell">
              <label class="field-label">申请日期</label>
              <el-input :model-value="form.applyDate" readonly />
            </div>
          </el-col>
          <!-- 是否与项目关联：编辑态下拉，其余态只读回显（旧 :65-76） -->
          <el-col :xs="24" :sm="8">
            <div class="field-cell">
              <label class="field-label">是否与项目关联</label>
              <el-select v-if="isFormEdit" v-model="form.isProject" placeholder="请选择">
                <el-option
                  v-for="opt in yesNoOptions"
                  :key="String(opt.value)"
                  :label="opt.label"
                  :value="opt.value"
                />
              </el-select>
              <el-input v-else :model-value="isProjectName" readonly />
            </div>
          </el-col>
          <!-- 关联项目名称：仅 isProject==1 展示（旧 :78-89） -->
          <el-col v-if="String(form.isProject) === '1'" :xs="24" :sm="16">
            <div class="field-cell">
              <label class="field-label">关联项目名称</label>
              <div v-if="isFormEdit" class="project-select-trigger" @click="openProjectDialog">
                <el-input :model-value="form.projectName" readonly placeholder="点击选择项目" />
              </div>
              <el-input v-else :model-value="form.projectName" readonly />
            </div>
          </el-col>
          <el-col :xs="24" :sm="24">
            <div class="field-cell">
              <label class="field-label">采购原因</label>
              <el-input v-model="form.reason" type="textarea" :rows="3" :readonly="!isFormEdit" />
            </div>
          </el-col>
        </el-row>
      </FlowSection>

      <!-- 区块 02: 附件区域（旧 :98-118） -->
      <FlowSection id="section-attach" number="02" title="附件区域" subtitle="相关材料上传与查看">
        <OaAttachmentUpload v-model="attachs" :readonly="!isFormEdit" class="purchase-attaches" />
      </FlowSection>

      <!-- 区块 03: 采购明细（旧 :119-148，含合计金额） -->
      <FlowSection
        id="section-items"
        number="03"
        title="采购明细"
        subtitle="添加拟采购物品并汇总金额"
      >
        <el-row :gutter="16" class="total-row">
          <el-col :xs="24" :sm="8">
            <div class="field-cell">
              <label class="field-label">合计(元)</label>
              <el-input :model-value="String(form.totalMoney)" readonly />
            </div>
          </el-col>
        </el-row>
        <PurchaseItemsTable
          :items="osList"
          :is-form-edit="isFormEdit"
          @add="openItemDialog"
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
 * 采购申请流程视图组件（任务卡 T-0050）
 * 对照旧前端：PurchaseApply.vue:29-149（表单区）、:151-177（明细弹窗）、:194（项目弹窗）
 * 依据：D11、D15、D18；单份定义驱动 6 状态多态
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import ProjectSelectDialog from '../components/ProjectSelectDialog.vue'
import PurchaseItemsTable from './PurchaseItemsTable.vue'
import PurchaseItemEditDialog from './PurchaseItemEditDialog.vue'
import { usePurchaseApplyForm } from '../composables/usePurchaseApplyForm'
import { resolveIsProjectName } from '../composables/toolPurchasePure'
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
</script>

<style scoped lang="scss">
.purchase-apply-view {
  width: 100%;
}

.base-info-row {
  margin-bottom: 8px;
}

.field-cell {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 8px;

  .field-label {
    font-size: var(--font-size-small);
    color: var(--text);
    font-weight: 500;
  }
}

.project-select-trigger {
  cursor: pointer;
}

.total-row {
  margin-bottom: 12px;
}

.purchase-attaches {
  display: block;
}
</style>
