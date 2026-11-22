<script setup lang="ts">
/**
 * 流程表单统一三页签外壳容器
 * 对齐样板：docs/visual-baseline/controller-prototype/index.html:95-126
 * 样式对齐：styles.css:12,47-59,69-75
 * 职责：三页签外壳、吸底操作栏、自动挂载回退/选人/关联流程三大公共弹窗
 */

import { computed, ref, watch } from 'vue'
import FlowActionBar from './FlowActionBar.vue'
import FlowLogPanel from './FlowLogPanel.vue'
import FlowNavRail from './FlowNavRail.vue'
import FlowInstructions from './FlowInstructions.vue'
import BackDirectDialog from './BackDirectDialog.vue'
import SelDealManDialog from './SelDealManDialog.vue'
import RelaProcDialog from './RelaProcDialog.vue'
import WfInstShow from './WfInstShow.vue'
import WfModShow from './WfModShow.vue'
import FeedbackDialog from '@/components/FeedbackDialog/FeedbackDialog.vue'
import type { FeedbackFlowContext } from '@/core/feedback'
import type { FlowState, FlowActionVisibility, FlowSectionItem } from '../types'
import type { StaffItem } from '@/api/staff'

const props = withDefaults(
  defineProps<{
    title: string
    eyebrow?: string
    state?: FlowState
    actions?: FlowActionVisibility
    procInstId?: number | string | null
    wfInstId?: number | string | null
    wfId?: number | string | null
    modId?: number | string | null
    taskId?: number | string | null
    bidId?: number | string | null
    projectId?: number | string | null
    relaTitle?: string
    sections?: FlowSectionItem[]
    opinion?: string
    switchType?: number
    showActionBar?: boolean
    submitting?: boolean
    saveHint?: string
    showBackDialog?: boolean
    showSelDealManDialog?: boolean
    showRelaProcDialog?: boolean
  }>(),
  {
    eyebrow: undefined,
    state: undefined,
    actions: undefined,
    procInstId: undefined,
    wfInstId: undefined,
    wfId: undefined,
    modId: undefined,
    taskId: undefined,
    bidId: undefined,
    projectId: undefined,
    relaTitle: '项目',
    sections: () => [],
    opinion: '',
    switchType: 1,
    showActionBar: true,
    submitting: false,
    saveHint: '填写完成后，可保存或提交申请。',
    showBackDialog: false,
    showSelDealManDialog: false,
    showRelaProcDialog: false
  }
)

const emit = defineEmits<{
  (e: 'update:opinion', val: string): void
  (e: 'update:switchType', val: number): void
  (e: 'update:showBackDialog', val: boolean): void
  (e: 'update:showSelDealManDialog', val: boolean): void
  (e: 'update:showRelaProcDialog', val: boolean): void
  (e: 'backSuccess'): void
  (e: 'confirmDealMan', staff: StaffItem): void
  (e: 'cancelDealMan'): void
  (e: 'save'): void
  (e: 'submit'): void
  (e: 'finishProc'): void
  (e: 'backDirect'): void
  (e: 'recall'): void
  (e: 'cancel'): void
  (e: 'print'): void
}>()

const innerSwitchType = ref(props.switchType || 1)
watch(
  () => props.switchType,
  (val) => {
    if (val && val !== innerSwitchType.value) {
      innerSwitchType.value = val
    }
  }
)

function setTab(tab: number) {
  innerSwitchType.value = tab
  emit('update:switchType', tab)
}

const activeSectionId = ref(props.sections[0]?.id || '')
const feedbackDialogVisible = ref<boolean>(false)

const feedbackFlowContext = computed<FeedbackFlowContext>(() => ({
  flowTitle: props.title,
  wfId: props.wfId,
  wfInstId: props.wfInstId,
  procInstId: props.procInstId,
  taskId: props.taskId
}))

const showOpinionBox = computed(() => {
  return Boolean(props.state?.showOpinionBox)
})

const opinionSectionNumber = computed(() => {
  const count = (props.sections?.length || 0) + 1
  return String(count).padStart(2, '0')
})

const allSections = computed<FlowSectionItem[]>(() => {
  const base = props.sections ? [...props.sections] : []
  if (showOpinionBox.value) {
    base.push({
      id: 'section-opinion',
      number: opinionSectionNumber.value,
      title: '您的意见'
    })
  }
  return base
})

const opinionModel = computed({
  get: () => props.opinion,
  set: (val: string) => emit('update:opinion', val)
})

const resolvedActions = computed<FlowActionVisibility>(() => {
  return (
    props.actions ?? {
      showSave: false,
      showSubmit: false,
      showFinishProc: false,
      showBackDirect: false,
      showRecall: false,
      showCancel: false,
      showPrint: false
    }
  )
})

function scrollToSection(id: string) {
  activeSectionId.value = id
  if (typeof document !== 'undefined') {
    const el = document.getElementById(id)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }
}
</script>

<template>
  <div class="flow-shell">
    <!-- 页头标题与状态徽标 -->
    <div class="form-heading">
      <div class="heading-left">
        <p v-if="props.eyebrow" class="eyebrow">{{ props.eyebrow }}</p>
        <h1>
          {{ props.title }}
          <span class="status-badge">
            {{ props.state?.statusBadgeText || '查看中' }}
          </span>
        </h1>
      </div>
      <div class="heading-right">
        <slot name="header-extra" />
        <el-button
          size="small"
          plain
          class="flow-feedback-btn no-print"
          aria-label="流程问题报错或优化建议"
          @click="feedbackDialogVisible = true"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            class="flow-feedback-icon"
          >
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="15" x2="12.01" y2="15" />
          </svg>
          <span>反馈 / 报错</span>
        </el-button>
      </div>
    </div>

    <!-- 三页签切换栏 -->
    <div class="form-tabbar" role="tablist" aria-label="流程内容">
      <button type="button" role="tab" :aria-selected="innerSwitchType === 1" @click="setTab(1)">
        <el-icon
          ><svg viewBox="0 0 1024 1024">
            <path
              fill="currentColor"
              d="m199.04 672.64 193.984 112 224-387.968-193.92-112-224 388z"
            /></svg
        ></el-icon>
        <span>流程表单</span>
      </button>
      <button type="button" role="tab" :aria-selected="innerSwitchType === 2" @click="setTab(2)">
        <el-icon
          ><svg viewBox="0 0 1024 1024">
            <path
              fill="currentColor"
              d="M128 128h256v256H128zm0 512h256v256H128zm512-512h256v256H640z"
            /></svg
        ></el-icon>
        <span>流程图</span>
      </button>
      <button type="button" role="tab" :aria-selected="innerSwitchType === 3" @click="setTab(3)">
        <el-icon
          ><svg viewBox="0 0 1024 1024"><path fill="currentColor" d="M160 160h704v704H160z" /></svg
        ></el-icon>
        <span>流程日志</span>
      </button>
    </div>

    <!-- 页签 1: 流程表单 -->
    <div v-show="innerSwitchType === 1" class="form-tabpanel">
      <div class="form-layout">
        <!-- 左侧主表单卡片 -->
        <div class="card leave-form">
          <slot />

          <!-- 内置“您的意见”分节 -->
          <section v-show="showOpinionBox" id="section-opinion" class="form-section no-print">
            <header class="section-heading">
              <span class="section-number">{{ opinionSectionNumber }}</span>
              <div class="heading-content">
                <h2>您的意见</h2>
                <p>补充本次流程操作的相关说明。</p>
              </div>
            </header>
            <div class="field">
              <el-input
                id="flow-opinion-input"
                v-model="opinionModel"
                type="textarea"
                :rows="3"
                maxlength="256"
                show-word-limit
                placeholder="请输入您的意见.."
              />
            </div>
          </section>

          <!-- 填表说明区 -->
          <FlowInstructions v-if="$slots.instructions">
            <slot name="instructions" />
          </FlowInstructions>
        </div>

        <!-- 右侧粘性填写导航（FlowNavRail 内置 <=760px 自动隐藏） -->
        <FlowNavRail
          :sections="allSections"
          :active-id="activeSectionId"
          @select="scrollToSection"
        />
      </div>
    </div>

    <!-- 页签 2: 流程图 -->
    <div v-show="innerSwitchType === 2" class="card process-panel">
      <h2>{{ props.title }} 流程图</h2>
      <slot name="diagram">
        <template v-if="innerSwitchType === 2">
          <WfInstShow
            v-if="Number(props.wfInstId) > 0"
            :wf-inst-id="props.wfInstId!"
            :wf-name="props.title"
          />
          <WfModShow
            v-else-if="Number(props.modId) > 0 || Number(props.wfId) > 0"
            :mod-id="props.modId ?? undefined"
            :wf-id="props.wfId ?? undefined"
            :wf-name="props.title"
          />
          <div v-else class="panel-empty">
            <el-icon class="empty-icon"
              ><svg viewBox="0 0 1024 1024">
                <path
                  fill="currentColor"
                  d="M128 128h256v256H128zm0 512h256v256H128zm512-512h256v256H640z"
                /></svg
            ></el-icon>
            <strong>未配置流程图关联 ID</strong>
          </div>
        </template>
      </slot>
    </div>

    <!-- 页签 3: 流程日志 -->
    <div v-show="innerSwitchType === 3" class="card process-panel">
      <h2>流程日志</h2>
      <slot name="logs">
        <FlowLogPanel :proc-inst-id="props.procInstId" />
      </slot>
    </div>

    <!-- 底部统一审批动作栏 -->
    <FlowActionBar
      v-if="props.showActionBar"
      :actions="resolvedActions"
      :submitting="props.submitting"
      :save-hint="props.saveHint"
      @save="$emit('save')"
      @submit="$emit('submit')"
      @finish-proc="$emit('finishProc')"
      @back-direct="$emit('backDirect')"
      @recall="$emit('recall')"
      @cancel="$emit('cancel')"
      @print="$emit('print')"
    >
      <template #extra-actions-left>
        <slot name="action-extra-left" />
      </template>
      <template #extra-actions>
        <slot name="action-extra" />
      </template>
    </FlowActionBar>

    <!-- 流程回退公共弹窗 -->
    <BackDirectDialog
      :model-value="props.showBackDialog ?? false"
      :task-id="props.taskId"
      @update:model-value="(val) => emit('update:showBackDialog', val)"
      @success="emit('backSuccess')"
      @cancel="emit('update:showBackDialog', false)"
    />

    <!-- 选下一环节处理人公共弹窗 -->
    <SelDealManDialog
      :model-value="props.showSelDealManDialog ?? false"
      @update:model-value="(val) => emit('update:showSelDealManDialog', val)"
      @confirm="(staff) => emit('confirmDealMan', staff)"
      @cancel="emit('cancelDealMan')"
    />

    <!-- 关联流程公共弹窗 -->
    <RelaProcDialog
      :model-value="props.showRelaProcDialog ?? false"
      :bid-id="props.bidId"
      :project-id="props.projectId"
      :title="props.relaTitle"
      @update:model-value="(val) => emit('update:showRelaProcDialog', val)"
    />

    <!-- 流程双模式问题报错 / 优化建议弹窗（一次接入覆盖全部流程表单） -->
    <FeedbackDialog v-model="feedbackDialogVisible" :flow-context="feedbackFlowContext" />
  </div>
</template>

<style scoped lang="scss" src="./flow-shell.scss"></style>
