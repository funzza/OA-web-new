<script setup lang="ts">
/**
 * 项目进度登记流程视图组件
 * 对照旧前端：ProjectProgressRegistration.vue（759 行，基准 commit
 * 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 路由：/flow/ProjectProgressRegistration（无 skipMenuAuth，标题「项目进度登记」）
 * 接口：/busi/projectProgress/{info,submit,save}；业务体键名 stmProjectProgressExtend，
 * 附件键名 attachList（旧 initformInfo:583-588）
 * 说明：旧页面表单标题为「项目计量进度款申报」（旧 :33），按任务卡 §3 路由标题统一为
 * 「项目进度登记」；旧模板已注释隐藏的填报月度/总成本/业主计量款/业主拨款等字段不再渲染，
 * 相关表单键仍随载荷透传（契约零改动），差异详见任务汇报第四节
 */

import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import BuildProjectSelectModal from '../components/shared/BuildProjectSelectModal.vue'
import { useProjectProgressForm } from '../composables/useProjectProgressForm'
import type { FlowFieldSchema } from '@/flow/types'

const route = useRoute()
const {
  form,
  attachs,
  opinion,
  switchType,
  defaultWfTitle,
  sections,
  flowState,
  isFormEdit,
  flowActions,
  actionController,
  projectSelectVisible,
  openProjectSelect,
  handleProjectConfirm,
  handleProjectCancel,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useProjectProgressForm()

/** 字段回写：合并进响应式表单，保持表单对象引用不变（FlowFieldGrid 回传全新扁平对象） */
function onFieldUpdate(key: string, value: unknown) {
  ;(form as Record<string, unknown>)[key] = value
}

/** 上报计量产值输入（旧 :98 数字输入，maxlength 19） */
function onCompleteProducationChange(val: string | number) {
  ;(form as Record<string, unknown>).completeProducation = val
}

/** 流程标题恒只读（旧 :41 defWfTitle 只读文本域） */
const baseFields = computed<FlowFieldSchema[]>(() => [
  { key: 'wfTitle', label: '流程标题', readonly: true, span: 2 }
])

/** 登记信息字段（旧 :45-131 表单区实际渲染部分） */
const progressFields = computed<FlowFieldSchema[]>(() => [
  { key: 'applyManName', label: '登记人', readonly: true },
  { key: 'applyDate', label: '申请登记日期', readonly: true },
  { key: 'projectName', label: '项目名称', span: 2, slotName: 'field-projectName' },
  {
    key: 'completeProducation',
    label: '上报计量产值(元)',
    type: 'number',
    required: true,
    maxlength: 19,
    slotName: 'field-completeProducation',
    placeholder: '请输入上报计量产值'
  },
  {
    key: 'remark',
    label: '备注说明',
    type: 'textarea',
    span: 2,
    required: true,
    rows: 3,
    placeholder: '请输入备注说明..'
  }
])
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    title="项目进度登记"
    eyebrow="PROJECT MANAGEMENT"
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
    <!-- 区块 01: 流程基础信息 -->
    <FlowSection
      id="section-base"
      number="01"
      title="流程基础信息"
      subtitle="流程标题由系统按规则自动生成"
    >
      <FlowFieldGrid
        :model-value="form as Record<string, unknown>"
        :fields="baseFields"
        :is-form-edit="isFormEdit"
      >
        <template #field-wfTitle-readonly>
          <span>{{ defaultWfTitle }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 02: 进度登记信息 -->
    <FlowSection
      id="section-progress"
      number="02"
      title="进度登记信息"
      subtitle="选择在建项目并填写上报计量产值与进度说明"
    >
      <FlowFieldGrid
        :model-value="form as Record<string, unknown>"
        :fields="progressFields"
        :is-form-edit="isFormEdit"
        @change="onFieldUpdate"
      >
        <!-- 项目名称：编辑态点击弹窗选择，只读态纯文本 -->
        <template #field-projectName>
          <div class="sel-input" @click="openProjectSelect">
            <el-input :model-value="form.projectName" placeholder="点击选择项目" readonly />
          </div>
        </template>
        <template #field-projectName-readonly>
          <span>{{ form.projectName || '—' }}</span>
        </template>

        <!-- 上报计量产值可编辑态（数字输入，maxlength 19） -->
        <template #field-completeProducation>
          <el-input
            :model-value="String(form.completeProducation ?? '')"
            type="number"
            maxlength="19"
            placeholder="请输入上报计量产值"
            @update:model-value="onCompleteProducationChange"
          />
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 03: 附件区域 -->
    <FlowSection id="section-attach" number="03" title="附件区域" subtitle="相关证明材料上传与查看">
      <OaAttachmentUpload v-model="attachs" :readonly="!isFormEdit" />
    </FlowSection>

    <!-- 在建项目选单（旧 build-modal flag=2） -->
    <BuildProjectSelectModal
      v-model:visible="projectSelectVisible"
      :flag="2"
      @confirm="handleProjectConfirm"
      @cancel="handleProjectCancel"
    />
  </FlowShell>
</template>

<style scoped lang="scss">
.sel-input {
  width: 100%;
  cursor: pointer;

  :deep(.el-input__wrapper) {
    cursor: pointer;
  }
}
</style>
