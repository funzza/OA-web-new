<template>
  <!--
    办公用品领取流程视图（任务卡 T-0050）
    对照旧前端：OfficeToolApply.vue（730 行，基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
  -->
  <div class="office-tool-apply-view">
    <FlowShell
      v-model:opinion="opinion"
      v-model:switch-type="switchType"
      title="办公用品领用登记"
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
      <!-- 区块 01: 流程基础信息（旧 :36-66 标题/领用人/领用部门/领取日期均只读） -->
      <FlowSection
        id="section-base"
        number="01"
        title="流程基础信息"
        subtitle="流程标题、领用人与领取日期"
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
              <label class="field-label">领用人</label>
              <el-input :model-value="form.applyManName" readonly />
            </div>
          </el-col>
          <el-col :xs="24" :sm="8">
            <div class="field-cell">
              <label class="field-label">领用部门</label>
              <el-input :model-value="form.orgName" readonly />
            </div>
          </el-col>
          <el-col :xs="24" :sm="8">
            <div class="field-cell">
              <label class="field-label">领取日期</label>
              <el-input :model-value="form.applyDate" readonly />
            </div>
          </el-col>
        </el-row>
      </FlowSection>

      <!-- 区块 02: 领用明细（旧 :67-95，编辑态可增删行） -->
      <FlowSection
        id="section-items"
        number="02"
        title="领用明细"
        subtitle="添加物资并填写领用数量与备注"
      >
        <OfficeToolGoodsTable
          :items="saveGoodsList"
          :is-form-edit="isFormEdit"
          @add="openGoodsDialog"
          @delete="handleDeleteGoods"
        />
      </FlowSection>
    </FlowShell>

    <!-- 物资选择弹窗（旧 :126-128 GoodsInfoGrid） -->
    <OfficeToolGoodsSelectDialog
      v-model:visible="goodsDialogVisible"
      :removed-goods-id="removedGoodsId"
      @confirm="handleGoodsConfirm"
      @cancel="handleGoodsDialogCancel"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * 办公用品领取流程视图组件（任务卡 T-0050）
 * 对照旧前端：OfficeToolApply.vue:30-96（表单区）、:126-128（物资选择弹窗）
 * 依据：D11、D15、D18；单份定义驱动 6 状态多态
 */
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import OfficeToolGoodsTable from './OfficeToolGoodsTable.vue'
import OfficeToolGoodsSelectDialog from './OfficeToolGoodsSelectDialog.vue'
import { useOfficeToolForm } from '../composables/useOfficeToolForm'

const route = useRoute()

const {
  form,
  saveGoodsList,
  opinion,
  switchType,
  goodsDialogVisible,
  removedGoodsId,
  sections,
  flowState,
  isFormEdit,
  flowActions,
  actionController,
  openGoodsDialog,
  handleGoodsConfirm,
  handleGoodsDialogCancel,
  handleDeleteGoods,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useOfficeToolForm()
</script>

<style scoped lang="scss">
.office-tool-apply-view {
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
</style>
