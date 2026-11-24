<script setup lang="ts">
/**
 * 公章使用申请流程视图（任务卡 T-0049 · Subagent B 分片）
 * 对照旧前端：UseCachetApply.vue（796 行）
 * - :30-145 表单页签内容、:146-148 意见框、:150-157 流程图 / 日志页签
 * - :162 BuildModal flag=6 项目选单、:454-472 打印
 * 框架：FlowShell 三页签 + FlowSection 分节 + FlowFieldGrid 单份定义多态
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import OaCheckCardGroup from '@/components/form/OaCheckCardGroup.vue'
import type { CheckCardOption } from '@/components/form/sealShape'
import type { FlowFieldSchema } from '@/flow/types'
import type { SealUseFormData } from '../types'
import BuildProjectSelectDialog from '../components/seal-common/BuildProjectSelectDialog.vue'
import PickerTriggerInput from '../components/seal-common/PickerTriggerInput.vue'
import { useUseCachetForm } from '../composables/useUseCachetForm'
import { formatDisplayWfTitle } from '../composables/formProgress'

const route = useRoute()
const {
  form,
  attachs,
  opinion,
  switchType,
  sealDescList,
  showProjectModal,
  sections,
  sectionStatus,
  applyPendingCount,
  sealPendingCount,
  saveHint,
  formTitle,
  defaultWfTitle,
  showProjectArea,
  flowState,
  isFormEdit,
  flowActions,
  actionController,
  openProjectModal,
  handleProjectSelected,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useUseCachetForm()

const baseFields = computed<FlowFieldSchema[]>(() => [
  {
    key: 'wfTitle',
    label: '流程标题',
    type: 'textarea',
    span: 2,
    readonly: true,
    rows: 1,
    placeholder: formatDisplayWfTitle(defaultWfTitle.value)
  },
  { key: 'isHide', label: '隐私程度', slotName: 'field-isHide' }
])

// 申请信息区：关联项目两行仅在项目类分支或已回填项目编号时渲染（旧 :80、:92）
const applyFields = computed<FlowFieldSchema[]>(() => {
  const fields: FlowFieldSchema[] = [
    { key: 'applyManName', label: '申请人', readonly: true },
    { key: 'orgName', label: '申请部门', readonly: true },
    { key: 'applyDate', label: '申请日期', readonly: true }
  ]
  if (showProjectArea.value) {
    fields.push(
      {
        key: 'projectName',
        label: '关联项目名称',
        span: 2,
        slotName: 'field-projectName',
        placeholder: '点击选择项目'
      },
      { key: 'projectCode', label: '关联项目编号', span: 2, readonly: true }
    )
  }
  return fields
})

const sealFields = computed<FlowFieldSchema[]>(() => [
  {
    key: 'sealDescs',
    label: '公章名称',
    span: 2,
    required: true,
    hint: '支持多选，选中后实时汇总于下方',
    slotName: 'field-sealDescs'
  },
  {
    key: 'useDesc',
    label: '用途说明',
    type: 'textarea',
    span: 2,
    required: true,
    rows: 3,
    maxlength: 500,
    placeholder: '请输入用途说明..'
  },
  { key: 'practiceSeal', label: '执业印鉴名称', maxlength: 30 }
])

/** 印章卡片组选项（映射字典 sealDesc 的 keyValue / valueName，防御 Jackson null -> ""） */
const sealCardOptions = computed<CheckCardOption[]>(() => {
  const options: CheckCardOption[] = []
  for (const item of sealDescList.value) {
    const val = item.keyValue
    if (val !== '' && val !== null && val !== undefined) {
      options.push({
        value: val,
        label: item.valueName || String(val)
      })
    }
  }
  return options
})

const selectedSealCount = computed(() =>
  Array.isArray(form.sealDescs) ? form.sealDescs.length : 0
)

/** 公章名称只读展示：keyValue 映射字典 valueName */
const sealDescsText = computed(() => {
  const selected = form.sealDescs || []
  return selected
    .map((value) => {
      const match = sealDescList.value.find((item) => String(item.keyValue) === String(value))
      return match?.valueName || String(value)
    })
    .join('、')
})

/** FlowFieldGrid 回写：合并到响应式表单对象 */
function handleFormUpdate(next: Partial<SealUseFormData>) {
  Object.assign(form, next)
}

/** 隐私程度回写（分段单选：'0' 公开 / '1' 隐私） */
function onIsHideChange(val: string) {
  form.isHide = val
}

/** 公章名称多选回写（OaCheckCardGroup 契约：(string | number)[]） */
function onSealDescsChange(val: Array<string | number>) {
  form.sealDescs = Array.isArray(val) ? val : []
}

defineExpose({ form })
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    v-model:show-back-dialog="actionController.backDirectVisible.value"
    v-model:show-sel-deal-man-dialog="actionController.selDealManVisible.value"
    v-model:show-rela-proc-dialog="actionController.relaProcVisible.value"
    :title="formTitle"
    eyebrow="ADMIN SEAL & LICENCE"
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
      subtitle="流程标题与隐私程度"
      :status="sectionStatus['section-base']"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="baseFields"
        :is-form-edit="isFormEdit"
        @update:model-value="handleFormUpdate"
      >
        <template #field-wfTitle-readonly>
          <span>{{ formatDisplayWfTitle(form.wfTitle || defaultWfTitle) }}</span>
        </template>
        <!-- 隐私程度可编辑态：清爽分段单选（旧 :45-55 radio 公开/隐私） -->
        <template #field-isHide>
          <div class="hide-segmented" role="radiogroup" aria-label="隐私程度">
            <button
              type="button"
              role="radio"
              class="seg-option"
              :class="{ 'is-active': String(form.isHide) !== '1' }"
              :aria-checked="String(form.isHide) !== '1'"
              @click="onIsHideChange('0')"
            >
              公开
            </button>
            <button
              type="button"
              role="radio"
              class="seg-option"
              :class="{ 'is-active': String(form.isHide) === '1' }"
              :aria-checked="String(form.isHide) === '1'"
              @click="onIsHideChange('1')"
            >
              隐私
            </button>
          </div>
        </template>
        <template #field-isHide-readonly>
          <span>{{ form.isHide === '1' ? '隐私' : '公开' }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 02: 申请信息 -->
    <FlowSection
      id="section-apply"
      number="02"
      title="申请信息"
      subtitle="申请人、部门与关联项目"
      :status="sectionStatus['section-apply']"
      :status-text="applyPendingCount > 0 ? '待选项目' : '已完成'"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="applyFields"
        :is-form-edit="isFormEdit"
        @update:model-value="handleFormUpdate"
      >
        <!-- 关联项目名称可编辑态：统一 flex 选择器（旧 :85-87 sel-input） -->
        <template #field-projectName>
          <PickerTriggerInput
            :model-value="form.projectName"
            placeholder="点击选择项目"
            button-text="选择项目"
            @pick="openProjectModal"
          />
        </template>
        <template #field-projectName-readonly>
          <span>{{ form.projectName || '—' }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 03: 用印信息 -->
    <FlowSection
      id="section-seal"
      number="03"
      title="用印信息"
      subtitle="公章名称与用途说明"
      :status="sectionStatus['section-seal']"
      :status-text="sealPendingCount > 0 ? `待填 ${sealPendingCount} 项` : '已完成'"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="sealFields"
        :is-form-edit="isFormEdit"
        @update:model-value="handleFormUpdate"
      >
        <!-- 公章名称芯片多选（规范 §5.4，字典 sealDesc） -->
        <template #field-sealDescs>
          <div class="seal-chips-field">
            <OaCheckCardGroup
              :model-value="form.sealDescs || []"
              :options="sealCardOptions"
              empty-text="字典 sealDesc 未返回可选公章，请联系管理员"
              aria-label="公章名称"
              @update:model-value="onSealDescsChange"
            />
            <div
              v-if="sealCardOptions.length > 0"
              class="seal-selected-summary"
              :class="{ 'is-has-selection': selectedSealCount > 0 }"
            >
              <template v-if="selectedSealCount > 0">
                <span class="summary-dot" aria-hidden="true" />
                <span>
                  已选 <strong class="oa-num">{{ selectedSealCount }}</strong> 枚：{{
                    sealDescsText
                  }}
                </span>
              </template>
              <template v-else>
                <span>请点选本次需要使用的公章（支持多选）</span>
              </template>
            </div>
          </div>
        </template>
        <template #field-sealDescs-readonly>
          <span>{{ sealDescsText || '—' }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 04: 附件区域 -->
    <FlowSection
      id="section-attach"
      number="04"
      title="附件区域"
      subtitle="相关附件上传与查看"
      :status="sectionStatus['section-attach']"
    >
      <OaAttachmentUpload v-model="attachs" :readonly="!isFormEdit" />
    </FlowSection>
  </FlowShell>

  <!-- 在建项目选单（旧 BuildModal flag=6） -->
  <BuildProjectSelectDialog
    v-model:visible="showProjectModal"
    :flag="6"
    @confirm="handleProjectSelected"
    @cancel="showProjectModal = false"
  />
</template>

<style scoped lang="scss">
.hide-segmented {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  width: fit-content;
  border-radius: var(--radius-input);
  background: var(--seg-bg);
  border: 1px solid var(--line);
}

.seg-option {
  min-width: 72px;
  height: 30px;
  padding: 0 14px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--muted);
  font-size: var(--font-size-caption);
  font-weight: 500;
  cursor: pointer;
  transition:
    background-color var(--motion-base) var(--ease-standard),
    color var(--motion-base) var(--ease-standard),
    box-shadow var(--motion-base) var(--ease-standard);

  &:hover {
    color: var(--text);
  }

  &.is-active {
    background: var(--seg-active);
    color: var(--blue);
    font-weight: 600;
    box-shadow: var(--segmented-active-shadow);
  }
}

.seal-chips-field {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.seal-selected-summary {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 8px 12px;
  border-radius: var(--radius-button);
  background: var(--surface-2);
  border: 1px solid var(--line-soft);
  font-size: var(--font-size-caption);
  color: var(--muted);
  line-height: 1.5;
  transition:
    background-color var(--motion-base) var(--ease-standard),
    border-color var(--motion-base) var(--ease-standard),
    color var(--motion-base) var(--ease-standard);

  &.is-has-selection {
    background: var(--seal-soft);
    border-color: var(--seal-line);
    color: var(--text);

    strong {
      color: var(--seal);
      font-weight: 700;
    }
  }
}

.summary-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--seal);
  flex: none;
}
</style>
