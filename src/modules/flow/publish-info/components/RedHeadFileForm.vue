<script setup lang="ts">
/**
 * 红头文件流程表单组件
 * 对照旧前端（只读基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * 由 useRedHeadFileForm 编排，FlowShell 驱动三页签 + 动作栏；
 * 落实 LI-034：红头文件发布规范只读态纯 HTML + Quill 兼容 CSS，不复刻旧 :readonly 失效 bug。
 */
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { Document } from '@element-plus/icons-vue'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import OaStaffPickerDialog from '@/components/staff/OaStaffPickerDialog.vue'
import { useProtectedRichHtmlHydrator } from '@/components/rich-text/useProtectedRichHtmlHydrator'
import { sanitizeHtml } from '@/core/utils/sanitizeHtml'
import type { FlowFieldSchema, FlowMetaStripItem } from '@/flow/types'
import { formatDisplayWfTitle } from '@/flow/utils/flowProgress'
import RedHeadFileOrgModal from './RedHeadFileOrgModal.vue'
import RedHeadFileScopeSection from './RedHeadFileScopeSection.vue'
import { useRedHeadFileForm } from '../composables/useRedHeadFileForm'
import '@/modules/info/components/quill-compat.css'

const route = useRoute()
const {
  form,
  wordList,
  templateFiles,
  orgTreeData,
  checkedOrgIds,
  showOrgModal,
  showStaffPicker,
  opinion,
  switchType,
  actionController,
  flowState,
  isReOperation,
  actions,
  defWfTitle,
  sectionStatus,
  basePendingCount,
  saveHint,
  handleWordChange,
  openOrgModal,
  confirmOrgModal,
  confirmStaffPicker,
  handleDeleteReceive,
  downloadTemplateFile,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleBackDirectSuccess,
  handleRecall,
  handleCancel,
  handlePrint
} = useRedHeadFileForm()

const isFormEdit = computed(() => flowState.value.isFormEdit)

const sections = [
  { id: 'section-base', number: '01', title: '文件标题', subtitle: '红头文件名称与主题' },
  { id: 'section-scope', number: '02', title: '发布范围', subtitle: '选择发布的部门与接收人员' },
  { id: 'section-redhead', number: '03', title: '红头信息', subtitle: '机关代字与发文字号' },
  { id: 'section-attach', number: '04', title: '附件与模板', subtitle: '附件上传与标准模板下载' },
  { id: 'section-spec', number: '05', title: '红头文件发布规范', subtitle: '发布规范正文（只读）' }
]

const metaItems = computed<FlowMetaStripItem[]>(() => [
  {
    label: '流程标题',
    value: formatDisplayWfTitle(
      isFormEdit.value ? defWfTitle.value : form.wfTitle || defWfTitle.value,
      ''
    )
  },
  { label: '申请人', value: form.applyManName },
  { label: '申请日期', value: form.applyDate }
])

const baseFields = computed<FlowFieldSchema[]>(() => [
  {
    key: 'infoTitle',
    label: '文件标题',
    type: 'text',
    span: 2,
    required: true,
    placeholder: '请输入标题'
  }
])

const redHeadFields = computed<FlowFieldSchema[]>(() => [
  { key: 'wordId', label: '选择机关代字', type: 'select' },
  { key: 'fullWord', label: '发文字号', type: 'text', readonly: true }
])

const specBodyRef = ref<HTMLElement | null>(null)
// T-0083（SEC-002）：红头文件发布规范只读正文内历史 /dlid/{id}/1 图片经 Header 鉴权水合为会话内 blob: URL
useProtectedRichHtmlHydrator(specBodyRef, () => form.infoDetail)

defineExpose({
  form,
  defWfTitle,
  sectionStatus,
  wordList,
  templateFiles,
  opinion,
  switchType,
  actionController
})
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    title="红头文件"
    eyebrow="行政办公 · 红头文件"
    :meta-items="metaItems"
    :state="flowState"
    :actions="actions"
    :sections="sections"
    :section-status="sectionStatus"
    :section-pending-counts="{ 'section-base': basePendingCount }"
    :filled-required="basePendingCount > 0 ? 0 : 1"
    :total-required="1"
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
    @submit="handleSubmit"
    @finish-proc="handleFinishProc"
    @back-direct="handleBackDirect"
    @back-success="handleBackDirectSuccess"
    @recall="handleRecall"
    @cancel="handleCancel"
    @print="handlePrint"
  >
    <!-- 区块 01: 文件标题 -->
    <FlowSection
      id="section-base"
      number="01"
      title="文件标题"
      subtitle="红头文件名称与主题"
      :status="sectionStatus['section-base']"
      :pending-count="basePendingCount"
    >
      <FlowFieldGrid :model-value="form" :fields="baseFields" :is-form-edit="isFormEdit">
        <template #field-infoTitle>
          <el-input v-model="form.infoTitle" placeholder="请输入标题" maxlength="256" clearable />
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 02: 发布范围 -->
    <FlowSection
      id="section-scope"
      number="02"
      title="发布范围"
      subtitle="选择发布的部门与接收人员"
      :status="sectionStatus['section-scope']"
    >
      <RedHeadFileScopeSection
        :orgs="form.orgs || []"
        :show-sel-orgs="form.showSelOrgs || ''"
        :receives="form.receives || []"
        :is-form-edit="isFormEdit"
        @open-org="openOrgModal"
        @open-staff="showStaffPicker = true"
        @delete-receive="handleDeleteReceive"
      />
    </FlowSection>

    <!-- 区块 03: 红头信息 -->
    <FlowSection
      id="section-redhead"
      number="03"
      title="红头信息"
      subtitle="机关代字与发文字号"
      :status="sectionStatus['section-redhead']"
    >
      <FlowFieldGrid :model-value="form" :fields="redHeadFields" :is-form-edit="isFormEdit">
        <template #field-wordId>
          <el-select
            v-model="form.wordId"
            placeholder="请选择机关代字"
            clearable
            class="oa-w-full"
            @change="handleWordChange"
          >
            <el-option
              v-for="item in wordList"
              :key="item.value"
              :label="item.text"
              :value="item.value"
            />
          </el-select>
        </template>
        <template #field-wordId-readonly>
          <span>{{ form.word || '—' }}</span>
        </template>
        <template #field-fullWord-readonly>
          <span v-if="!form.fullWord" class="fullword-empty">
            暂无发文字号（董事长审批通过后生成）
          </span>
          <span v-else>{{ form.fullWord }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 04: 附件与模板 -->
    <FlowSection
      id="section-attach"
      number="04"
      title="附件与模板"
      subtitle="附件上传与标准模板下载"
      :status="sectionStatus['section-attach']"
    >
      <p class="sub-label">附件区域：</p>
      <OaAttachmentUpload v-model="form.fileInfos" :readonly="!(isFormEdit || isReOperation)" />
      <p class="sub-label">模板文件：</p>
      <div v-if="templateFiles.length > 0" class="template-list">
        <div v-for="(item, idx) in templateFiles" :key="idx" class="template-item">
          <el-icon class="template-icon"><Document /></el-icon>
          <span class="template-name" :title="item.fileName">{{ item.fileName }}</span>
          <el-button link type="primary" size="small" @click="downloadTemplateFile(item)">
            下载
          </el-button>
        </div>
      </div>
      <div v-else class="template-empty">暂无模板文件</div>
    </FlowSection>

    <!-- 区块 05: 红头文件发布规范（只读纯 HTML，落实 LI-034） -->
    <FlowSection
      id="section-spec"
      number="05"
      title="红头文件发布规范"
      subtitle="发布规范正文（只读）"
      :status="sectionStatus['section-spec']"
      status-text="只读规范"
    >
      <div
        ref="specBodyRef"
        class="oa-rich-text-readonly spec-body"
        v-html="sanitizeHtml(form.infoDetail)"
      />
    </FlowSection>

    <!-- 选择部门弹窗 -->
    <RedHeadFileOrgModal
      v-model="showOrgModal"
      :tree-data="orgTreeData"
      :checked-keys="checkedOrgIds"
      @confirm="confirmOrgModal"
    />

    <!-- 选择人员弹窗（编辑态按需挂载，避免初始无条件拉取人员列表） -->
    <OaStaffPickerDialog
      v-if="showStaffPicker"
      v-model="showStaffPicker"
      :multiple="true"
      title="选择接收人员"
      @confirm="confirmStaffPicker"
    />
  </FlowShell>
</template>

<style scoped lang="scss">
.fullword-empty {
  font-style: italic;
  color: var(--muted);
}

.sub-label {
  margin: 4px 0 8px;
  font-size: var(--font-size-small);
  color: var(--muted);
}

.template-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.template-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  font-size: var(--font-size-small);
  border-bottom: 1px solid var(--line);
  border-radius: 4px;

  .template-icon {
    color: var(--attachment-item-icon);
    flex: none;
  }

  .template-name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--text);
  }
}

.template-empty {
  font-size: var(--font-size-small);
  color: var(--muted);
  padding: 4px 0;
}

.spec-body {
  min-height: 120px;
  padding: 12px 14px;
  font-size: var(--font-size-base);
  color: var(--text);
  background-color: var(--pale);
  border: 1px solid var(--table-border);
  border-radius: var(--radius-input);
}
</style>
