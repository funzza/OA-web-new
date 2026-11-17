<script setup lang="ts">
/**
 * 红头文件流程表单组件
 * 对照旧前端（只读基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/publish_info/RedHeadFile.vue（1326 行）
 * 由 useRedHeadFileForm 编排，FlowShell 驱动三页签 + 动作栏；
 * 落实 LI-034：红头文件发布规范只读态纯 HTML + Quill 兼容 CSS，不复刻旧 :readonly 失效 bug。
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { Folder, User, Document } from '@element-plus/icons-vue'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import OaStaffPickerDialog from '@/components/staff/OaStaffPickerDialog.vue'
import { sanitizeHtml } from '@/core/utils/sanitizeHtml'
import type { FlowFieldSchema } from '@/flow/types'
import RedHeadFileOrgModal from './RedHeadFileOrgModal.vue'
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
  handleWordChange,
  openOrgModal,
  confirmOrgModal,
  confirmStaffPicker,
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
  { id: 'section-base', number: '01', title: '流程信息', subtitle: '流程标题与文件标题' },
  { id: 'section-scope', number: '02', title: '发布范围', subtitle: '选择发布的部门与接收人员' },
  { id: 'section-redhead', number: '03', title: '红头信息', subtitle: '机关代字与发文字号' },
  { id: 'section-attach', number: '04', title: '附件与模板', subtitle: '附件上传与标准模板下载' },
  { id: 'section-spec', number: '05', title: '红头文件发布规范', subtitle: '发布规范正文（只读）' }
]

const baseFields = computed<FlowFieldSchema[]>(() => [
  {
    key: 'wfTitle',
    label: '流程标题',
    type: 'text',
    span: 2,
    readonly: true,
    placeholder: defWfTitle.value
  },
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
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    title="红头文件"
    eyebrow="RED-HEAD DOCUMENT"
    :state="flowState"
    :actions="actions"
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
    @submit="handleSubmit"
    @finish-proc="handleFinishProc"
    @back-direct="handleBackDirect"
    @back-success="handleBackDirectSuccess"
    @recall="handleRecall"
    @cancel="handleCancel"
    @print="handlePrint"
  >
    <!-- 区块 01: 流程信息 -->
    <FlowSection id="section-base" number="01" title="流程信息" subtitle="流程标题与文件标题">
      <FlowFieldGrid :model-value="form" :fields="baseFields" :is-form-edit="isFormEdit">
        <template #field-wfTitle-readonly>
          <span>{{ defWfTitle }}</span>
        </template>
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
    >
      <!-- 编辑态：选择部门 / 选择人员（旧选部门按钮注释属死代码，新实现登记） -->
      <div v-if="isFormEdit" class="scope-actions">
        <el-button size="small" @click="openOrgModal">
          <el-icon><Folder /></el-icon><span>选择部门</span>
        </el-button>
        <el-button size="small" @click="showStaffPicker = true">
          <el-icon><User /></el-icon><span>选择人员</span>
        </el-button>
        <span class="scope-hint">
          已选 {{ (form.orgs || []).length }} 个部门 / {{ (form.receives || []).length }} 人
        </span>
      </div>
      <!-- 只读态：已选部门（旧 :85-92） -->
      <div v-else-if="form.orgs && form.orgs.length > 0" class="scope-row">
        <span class="scope-label">已选部门：</span>
        <div class="scope-orgs-box">{{ form.showSelOrgs }}</div>
      </div>
      <!-- 只读态：已选人员（旧 :96-112） -->
      <div v-if="!isFormEdit && form.receives && form.receives.length > 0" class="scope-row">
        <span class="scope-label">已选人员：</span>
        <div class="receives-box">
          <span v-for="(item, idx) in form.receives" :key="idx" class="receive-item">
            【{{ item.staffName }}】;
          </span>
        </div>
      </div>
    </FlowSection>

    <!-- 区块 03: 红头信息 -->
    <FlowSection id="section-redhead" number="03" title="红头信息" subtitle="机关代字与发文字号">
      <FlowFieldGrid :model-value="form" :fields="redHeadFields" :is-form-edit="isFormEdit">
        <template #field-wordId>
          <el-select
            v-model="form.wordId"
            placeholder="请选择机关代字"
            clearable
            style="width: 100%"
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
    >
      <div class="oa-rich-text-readonly spec-body" v-html="sanitizeHtml(form.infoDetail)" />
    </FlowSection>

    <!-- 选择部门弹窗 -->
    <RedHeadFileOrgModal
      v-model="showOrgModal"
      :tree-data="orgTreeData"
      :checked-keys="checkedOrgIds"
      @confirm="confirmOrgModal"
    />

    <!-- 选择人员弹窗（编辑态多选） -->
    <OaStaffPickerDialog
      v-model="showStaffPicker"
      :multiple="true"
      title="选择接收人员"
      @confirm="confirmStaffPicker"
    />
  </FlowShell>
</template>

<style scoped lang="scss">
.scope-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;

  .el-icon {
    margin-right: 4px;
  }

  .scope-hint {
    font-size: var(--font-size-mini);
    color: var(--muted);
  }
}

.scope-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 12px;

  .scope-label {
    flex: none;
    font-size: var(--font-size-small);
    color: var(--muted);
    line-height: 1.6;
  }
}

.scope-orgs-box {
  flex: 1;
  min-height: 29px;
  padding: 4px 10px;
  font-size: var(--font-size-base);
  color: var(--readonly-text);
  line-height: 1.6;
  word-break: break-word;
  white-space: pre-wrap;
  background-color: var(--pale);
  border: 1px solid var(--table-border);
  border-radius: var(--radius-input);
}

.receives-box {
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 4px;

  .receive-item {
    font-size: var(--font-size-small);
    color: var(--text);
    line-height: 1.6;
  }
}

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
