<script setup lang="ts">
/**
 * 通用信息发布流程表单组件（任务卡 T-0046 分片 A：NewsContent 体系 8 路由共用）
 * 对照旧 src/views/flow/form/publish_info/NewsContent.vue（1277 行，
 * 只读基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - 表单区 :60-215（流程标题/标题/新闻类型/推广平台/已选部门/已选人员/备注/模板/附件/信息内容）
 * - 存为模板入口 :69-71、打印按钮（旧 :34 已注释，新实现经框架动作栏提供）
 * 由 FlowShell 驱动三页签与动作栏，单份定义驱动 D15 六状态多态；
 * 富文本只读态按 LI-034 以纯 HTML + Quill 兼容样式展示，不复刻旧 :readonly 失效缺陷
 */
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import RichEditorWidget from '@/flow/dynamic-form/widgets/RichEditorWidget.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import { useProtectedRichHtmlHydrator } from '@/components/rich-text/useProtectedRichHtmlHydrator'
import { sanitizeHtml } from '@/core/utils/sanitizeHtml'
import type { FlowFieldSchema } from '@/flow/types'
import { formatDisplayWfTitle } from '@/flow/utils/flowProgress'
import '@/modules/info/components/quill-compat.css'
import PublishInfoScopeSection from './PublishInfoScopeSection.vue'
import PublishInfoModDialog from './PublishInfoModDialog.vue'
import { usePublishInfoForm } from '../composables/usePublishInfoForm'

const props = defineProps<{ title: string }>()

const route = useRoute()

const {
  form,
  opinion,
  switchType,
  sections,
  sectionStatus,
  basePendingCount,
  saveHint,
  flowState,
  isFormEdit,
  flowActions,
  actionController,
  defWfTitle,
  isNewsRoute,
  showModRow,
  dictNewsTypeList,
  platformOptions,
  selPlatforms,
  selPlatformValues,
  modList,
  infoModId,
  taskId,
  showTplModal,
  orgTreeData,
  checkedOrgIds,
  changeMod,
  doSaveTpl,
  onTplOk,
  handleOrgsConfirmed,
  handleReceivesConfirmed,
  handleDeleteReceive,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleBackSuccess,
  handleRecall,
  handleCancel,
  handlePrint
} = usePublishInfoForm(props.title)

/** FlowFieldGrid 内置控件变更回写（插槽字段由插槽自行绑定） */
function onFieldChange(key: string, value: unknown) {
  if (key === 'infoTitle') {
    form.infoTitle = value as string
    return
  }
  if (key === 'remark') {
    form.remark = value as string
  }
}

/** 基本信息字段（旧 :74-163 的顺序与显隐口径） */
const baseFields = computed<FlowFieldSchema[]>(() => {
  const fields: FlowFieldSchema[] = [
    { key: 'wfTitle', label: '流程标题', readonly: true, span: 2 },
    { key: 'infoTitle', label: '标题', required: true, span: 2, placeholder: '请输入标题' }
  ]
  // 新闻类型与推广平台仅公司新闻渲染
  if (isNewsRoute.value) {
    fields.push(
      { key: 'newsType', label: '新闻类型', slotName: 'field-newsType' },
      { key: 'promPlatform', label: '推广平台', slotName: 'field-promPlatform' }
    )
  }
  fields.push({ key: 'remark', label: '备注说明', placeholder: '请输入备注说明' })
  // 选择模板行：无流程实例且存在模板时渲染
  if (showModRow.value) {
    fields.push({ key: 'infoModId', label: '选择模板', slotName: 'field-infoModId' })
  }
  return fields
})

/** 已选模板名称（只读态展示） */
const selectedModName = computed(() => {
  const hit = modList.value.find((item) => String(item.infoModId) === String(infoModId.value))
  return hit?.modName || ''
})

const readonlyBodyRef = ref<HTMLElement | null>(null)
// T-0083（SEC-002）：只读态正文内历史 /dlid/{id}/1 图片经 Header 鉴权水合为会话内 blob: URL
useProtectedRichHtmlHydrator(readonlyBodyRef, [() => form.infoDetail, isFormEdit])

defineExpose({ form, defWfTitle, selPlatforms, showTplModal, sectionStatus, changeMod })
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    :title="title"
    :eyebrow="`信息发布 · ${title}`"
    :state="flowState"
    :actions="flowActions"
    :sections="sections"
    :section-status="sectionStatus"
    :wf-inst-id="form.wfInstId"
    :wf-id="form.wfId"
    :proc-inst-id="route.query.procInstId as string"
    :task-id="taskId"
    :submitting="actionController.submitting.value"
    :show-back-dialog="actionController.backDirectVisible.value"
    :show-sel-deal-man-dialog="actionController.selDealManVisible.value"
    :show-rela-proc-dialog="actionController.relaProcVisible.value"
    :save-hint="saveHint"
    @update:show-back-dialog="(val) => (actionController.backDirectVisible.value = val)"
    @update:show-sel-deal-man-dialog="(val) => (actionController.selDealManVisible.value = val)"
    @update:show-rela-proc-dialog="(val) => (actionController.relaProcVisible.value = val)"
    @confirm-deal-man="actionController.handleStaffConfirmed"
    @cancel-deal-man="actionController.handleStaffCancelled"
    @back-success="handleBackSuccess"
    @submit="handleSubmit"
    @finish-proc="handleFinishProc"
    @back-direct="handleBackDirect"
    @recall="handleRecall"
    @cancel="handleCancel"
    @print="handlePrint"
  >
    <!-- 区块 01: 基本信息 -->
    <FlowSection
      id="section-base"
      number="01"
      title="基本信息"
      subtitle="流程标题、信息标题与备注说明"
      :status="sectionStatus['section-base']"
      :status-text="basePendingCount > 0 ? '待填 1 项' : undefined"
    >
      <template #extra>
        <el-button v-if="isFormEdit" type="primary" plain size="small" @click="doSaveTpl">
          存为模板
        </el-button>
      </template>
      <FlowFieldGrid
        :model-value="form"
        :fields="baseFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      >
        <template #field-wfTitle-readonly>
          <span>{{
            formatDisplayWfTitle(isFormEdit ? defWfTitle : form.wfTitle || defWfTitle, '—')
          }}</span>
        </template>
        <template #field-newsType>
          <el-select v-model="form.newsType" placeholder="请选择" clearable class="oa-w-full">
            <el-option
              v-for="(item, index) in dictNewsTypeList"
              :key="index"
              :label="item.valueName"
              :value="String(item.keyValue ?? '')"
            />
          </el-select>
        </template>
        <template #field-newsType-readonly>
          <span>{{ form.newsTypeName || '—' }}</span>
        </template>
        <template #field-promPlatform>
          <el-select v-model="selPlatformValues" multiple placeholder="请选择..." class="oa-w-full">
            <el-option
              v-for="opt in platformOptions"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </el-select>
        </template>
        <template #field-promPlatform-readonly>
          <span>{{ selPlatforms.map((item) => item.label).join(',') || '—' }}</span>
        </template>
        <template #field-infoModId>
          <el-select
            :model-value="infoModId"
            placeholder="请选择..."
            class="oa-w-full"
            @change="changeMod"
          >
            <el-option
              v-for="(item, index) in modList"
              :key="index"
              :label="item.modName"
              :value="item.infoModId ?? ''"
            />
          </el-select>
        </template>
        <template #field-infoModId-readonly>
          <span>{{ selectedModName || '—' }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 02: 发布范围 -->
    <FlowSection
      id="section-scope"
      number="02"
      title="发布范围"
      subtitle="发布部门与接收人员"
      :status="sectionStatus['section-scope']"
    >
      <PublishInfoScopeSection
        :orgs="form.orgs || []"
        :show-sel-orgs="form.showSelOrgs || ''"
        :receives="form.receives || []"
        :org-tree-data="orgTreeData"
        :checked-org-ids="checkedOrgIds"
        :is-form-edit="isFormEdit"
        @confirm-orgs="handleOrgsConfirmed"
        @confirm-receives="handleReceivesConfirmed"
        @delete-receive="handleDeleteReceive"
      />
    </FlowSection>

    <!-- 区块 03: 信息内容 -->
    <FlowSection
      id="section-content"
      number="03"
      title="信息内容"
      subtitle="信息正文，支持富文本编辑"
      :status="sectionStatus['section-content']"
    >
      <RichEditorWidget
        v-if="isFormEdit"
        v-model="form.infoDetail"
        :height="500"
        placeholder="请输入您的内容..."
      />
      <div
        v-else
        ref="readonlyBodyRef"
        class="oa-rich-text-readonly publish-rich-body"
        v-html="sanitizeHtml(form.infoDetail)"
      />
    </FlowSection>

    <!-- 区块 04: 附件区域 -->
    <FlowSection
      id="section-attach"
      number="04"
      title="附件区域"
      subtitle="相关附件上传与查看"
      :status="sectionStatus['section-attach']"
    >
      <OaAttachmentUpload v-model="form.fileInfos" :readonly="!isFormEdit" />
    </FlowSection>

    <!-- 存为模板弹窗 -->
    <PublishInfoModDialog v-model="showTplModal" @ok="onTplOk" />
  </FlowShell>
</template>

<style scoped lang="scss">
.publish-rich-body {
  min-height: 120px;
  padding: 12px 14px;
  border: 1px solid var(--table-border);
  border-radius: var(--radius-card);
  background-color: var(--card);
  font-size: var(--font-size-medium);
  color: var(--text);
}
</style>
