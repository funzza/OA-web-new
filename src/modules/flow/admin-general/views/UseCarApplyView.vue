<script setup lang="ts">
/**
 * 用车申请流程视图组件
 * 对照旧前端：UseCarApply.vue（754 行，基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 依据：T-0050 分片 A、src/flow/ 流程表单公共框架（单份字段定义驱动编辑/只读多态）
 * 说明：importance 旧单选被注释（旧 :45-55）不展示；实际返回时间（endTime）旧代码无必填规则；
 * 车牌号只读态无车时展示“不限”（旧 :89-92）。
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import type { FlowFieldSchema } from '@/flow/types'
import type { UseCarFormModel } from '../types'
import { formatWfTitleDisplay } from '../utils/adminGeneralPure'
import { useUseCarForm } from '../composables/useUseCarForm'

const route = useRoute()
const {
  form,
  useTypeList,
  carList,
  opinion,
  switchType,
  sections,
  sectionStatus,
  carPendingCount,
  saveHint,
  flowState,
  isFormEdit,
  flowActions,
  actionController,
  handleUseTypeChange,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useUseCarForm()

/** 展示层流程标题（收敛新建空段双下划线，提交载荷仍保留原 form.wfTitle） */
const displayWfTitle = computed(() => formatWfTitleDisplay(form.wfTitle))

/** 流程基础信息（旧 UseCarApply.vue:36-69） */
const baseFields = computed<FlowFieldSchema[]>(() => [
  { key: 'wfTitle', label: '流程标题', type: 'text', span: 2, readonly: true },
  { key: 'applyManName', label: '申请人', readonly: true },
  { key: 'applyDate', label: '申请日期', readonly: true }
])

/** 用车信息（旧 UseCarApply.vue:70-162） */
const carFields = computed<FlowFieldSchema[]>(() => [
  { key: 'useType', label: '申请用途', required: true, slotName: 'field-useType' },
  { key: 'carId', label: '车牌号', slotName: 'field-carId' },
  { key: 'destination', label: '目的地', required: true, maxlength: 30 },
  { key: 'beginTime', label: '出发时间', required: true, slotName: 'field-beginTime' },
  {
    key: 'expectBackTime',
    label: '预计返回时间',
    required: true,
    slotName: 'field-expectBackTime'
  },
  { key: 'endTime', label: '实际返回时间', slotName: 'field-endTime' },
  { key: 'beginMiles', label: '外出公里数', type: 'number' },
  { key: 'endMiles', label: '返回公里数', type: 'number' },
  { key: 'miles', label: '实际用车公里数', type: 'number' },
  { key: 'useReason', label: '用车事由', type: 'textarea', span: 2, required: true, rows: 3 }
])

/** FlowFieldGrid 回传整份表单副本，合并回响应式 form（保持原对象引用不更换） */
function handleFieldUpdate(next: Partial<UseCarFormModel>) {
  Object.assign(form, next)
}

defineExpose({ form, useTypeList, carList, actionController })
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    v-model:show-back-dialog="actionController.backDirectVisible.value"
    v-model:show-sel-deal-man-dialog="actionController.selDealManVisible.value"
    v-model:show-rela-proc-dialog="actionController.relaProcVisible.value"
    title="用车申请"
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
        <template #field-wfTitle-readonly>
          <span>{{ displayWfTitle }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 02: 用车信息 -->
    <FlowSection
      id="section-car"
      number="02"
      title="用车信息"
      subtitle="用途、车辆、路线与里程"
      :status="sectionStatus['section-car']"
      :status-text="carPendingCount > 0 ? `待填 ${carPendingCount} 项` : '已完成'"
    >
      <FlowFieldGrid
        :fields="carFields"
        :model-value="form"
        :is-form-edit="isFormEdit"
        @update:model-value="handleFieldUpdate"
      >
        <!-- 申请用途：编辑态字典下拉，只读态回显用途名称 -->
        <template #field-useType>
          <el-select
            v-model="form.useType"
            placeholder="请选择申请用途"
            clearable
            style="width: 100%"
            @change="handleUseTypeChange"
          >
            <el-option
              v-for="item in useTypeList"
              :key="item.keyValue"
              :label="item.valueName"
              :value="item.keyValue"
            />
          </el-select>
        </template>
        <template #field-useType-readonly>
          <span>{{ form.useTypeName || '—' }}</span>
        </template>

        <!-- 车牌号：编辑态可用车辆下拉，只读态回显车牌（无车展示“不限”） -->
        <template #field-carId>
          <el-select v-model="form.carId" placeholder="请选择车牌号" clearable style="width: 100%">
            <el-option
              v-for="item in carList"
              :key="item.carId"
              :label="item.carNo"
              :value="item.carId ?? ''"
            />
          </el-select>
        </template>
        <template #field-carId-readonly>
          <span>{{ form.carNo || '不限' }}</span>
        </template>

        <!-- 出发时间（联动 watch 见 useUseCarForm） -->
        <template #field-beginTime>
          <el-date-picker
            v-model="form.beginTime"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择出发时间"
            style="width: 100%"
          />
        </template>

        <!-- 预计返回时间 -->
        <template #field-expectBackTime>
          <el-date-picker
            v-model="form.expectBackTime"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="预计返回时间"
            style="width: 100%"
          />
        </template>

        <!-- 实际返回时间（选填） -->
        <template #field-endTime>
          <el-date-picker
            v-model="form.endTime"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择实际返回时间"
            style="width: 100%"
          />
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 侧栏填表说明（旧 UseCarApply.vue:168-175 逐字） -->
    <template #instructions>
      <div class="usecar-instructions">
        <h4>用表说明：</h4>
        <ol>
          <li>同行3人以上方可申请用车；</li>
          <li>享受燃油补贴的员工，用车范围在南昌市周边（包括南昌市）不可申请用车。</li>
        </ol>
      </div>
    </template>
  </FlowShell>
</template>

<style scoped lang="scss">
.usecar-instructions {
  font-size: var(--font-size-small);
  color: var(--muted);
  line-height: 1.6;

  h4 {
    margin: 0 0 6px 0;
    font-size: var(--font-size-base);
    color: var(--text);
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
</style>
