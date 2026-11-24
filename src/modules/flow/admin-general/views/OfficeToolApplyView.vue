<template>
  <!--
    办公用品领取流程视图（任务卡 T-0050 / W3-02 P1-2 & P1-3）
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
      <!-- 区块 01: 流程基础信息（旧 :36-66 标题/领用人/领用部门/领取日期均只读，迁入 FlowFieldGrid） -->
      <FlowSection
        id="section-base"
        number="01"
        title="流程基础信息"
        subtitle="流程标题、领用人与领取日期"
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
        </FlowFieldGrid>
      </FlowSection>

      <!-- 区块 02: 领用明细（旧 :67-95，编辑态可增删行，添加按钮提升至 FlowSection #extra） -->
      <FlowSection
        id="section-items"
        number="02"
        title="领用明细"
        subtitle="添加物资并填写领用数量与备注"
        :status="sectionStatus['section-items']"
        :status-text="itemsStatusText"
      >
        <template v-if="isFormEdit" #extra>
          <el-button type="primary" plain size="small" @click="openGoodsDialog">
            <el-icon><Plus /></el-icon>
            <span>添加物资</span>
          </el-button>
        </template>

        <OfficeToolGoodsTable
          :items="saveGoodsList"
          :is-form-edit="isFormEdit"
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
 * 办公用品领取流程视图组件（任务卡 T-0050 / W3-02）
 * 对照旧前端：OfficeToolApply.vue:30-96（表单区）、:126-128（物资选择弹窗）
 * 依据：D11、D15、D18；单份定义驱动 6 状态多态
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { Plus } from '@element-plus/icons-vue'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import type { FlowFieldSchema } from '@/flow/types'
import OfficeToolGoodsTable from './OfficeToolGoodsTable.vue'
import OfficeToolGoodsSelectDialog from './OfficeToolGoodsSelectDialog.vue'
import { assignFormField, formatWfTitleDisplay } from '../utils/adminGeneralPure'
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
  sectionStatus,
  itemsStatusText,
  saveHint,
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

/** 区块 01 基础信息字段定义（全部系统只读，空值优雅回显 —） */
const baseFields = computed<FlowFieldSchema[]>(() => [
  { key: 'wfTitle', label: '流程标题', readonly: true, span: 2 },
  { key: 'applyManName', label: '领用人', readonly: true },
  { key: 'orgName', label: '领用部门', readonly: true },
  { key: 'applyDate', label: '领取日期', readonly: true }
])

const displayWfTitle = computed(() => formatWfTitleDisplay(form.wfTitle))

/** FlowFieldGrid 单键原地写回（遵循 T-0053 契约） */
function onFieldChange(key: string, value: unknown) {
  assignFormField(form, key, value)
}

defineExpose({ form, saveGoodsList, actionController, switchType })
</script>

<style scoped lang="scss">
.office-tool-apply-view {
  width: 100%;
}
</style>
