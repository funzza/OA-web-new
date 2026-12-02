<script setup lang="ts">
/**
 * 流程表单统一三页签外壳容器（T-0104 / T-0112 升级）
 * 职责：
 * - 标题区 + 紧凑单行元信息头条 + 三页签与「速览 / 标准」双场景独立偏好切换（4A）；
 * - 单次共享流程日志源（useFlowLogs）：供给右栏审批日志卡、页签 3 完整日志、底部打印审批表；
 * - 右侧必填计数导航与 Scrollspy 联动、吸底玻璃操作栏及自动顶栏反馈上下文上报。
 */

import { computed, getCurrentInstance, provide, ref, watch } from 'vue'
import FlowActionBar from './FlowActionBar.vue'
import FlowLogPanel from './FlowLogPanel.vue'
import FlowMetaStrip from './FlowMetaStrip.vue'
import FlowNavRail from './FlowNavRail.vue'
import FlowPrintLogSection from './FlowPrintLogSection.vue'
import FlowRailLogCard from './FlowRailLogCard.vue'
import FlowTabBar from './FlowTabBar.vue'
import FlowInstructions from './FlowInstructions.vue'
import BackDirectDialog from './BackDirectDialog.vue'
import SelDealManDialog from './SelDealManDialog.vue'
import RelaProcDialog from './RelaProcDialog.vue'
import WfInstShow from './WfInstShow.vue'
import WfModShow from './WfModShow.vue'
import { FLOW_READONLY_KEY } from './flowReadonlyContext'
import { useFlowFeedbackContext } from '../composables/useFlowFeedbackContext'
import { useFlowLogs } from '../composables/useFlowLogs'
import { useFlowViewMode } from '../composables/useFlowViewMode'
import {
  DEFAULT_FLOW_ACTIONS,
  buildFlowSectionsWithOpinion,
  computeFlowMobileProgress,
  scrollToFlowSection
} from '../utils/flowShellPure'
import type {
  FlowActionVisibility,
  FlowMetaStripItem,
  FlowSectionItem,
  FlowSectionPendingMap,
  FlowSectionStatusMap,
  FlowState
} from '../types'
import type { StaffItem } from '@/api/staff'

const props = withDefaults(
  defineProps<{
    title: string
    eyebrow?: string
    /** 可选页头元信息头条项（40px 单行只读信息条，也可通过 #meta-strip 插槽定制） */
    metaItems?: FlowMetaStripItem[]
    /** 可选当前审批节点名称（自动上报至全局反馈上下文 nodeName） */
    currentNodeName?: string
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
    /** 可选分节填写状态映射；不传时右侧导航自动退化为纯锚点高亮 */
    sectionStatus?: FlowSectionStatusMap
    /** 可选分节待填数量映射（供右侧导航展示「待填 n」微标） */
    sectionPendingCounts?: FlowSectionPendingMap
    /** 可选已填必填字段数（与 totalRequired 配合展示「已填 / 总必填」） */
    filledRequired?: number
    /** 可选总必填字段数 */
    totalRequired?: number
    opinion?: string
    switchType?: number
    showActionBar?: boolean
    showLocateRequired?: boolean
    submitting?: boolean
    saveHint?: string
    showBackDialog?: boolean
    showSelDealManDialog?: boolean
    showRelaProcDialog?: boolean
  }>(),
  {
    eyebrow: undefined,
    metaItems: undefined,
    currentNodeName: undefined,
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
    sectionStatus: undefined,
    sectionPendingCounts: undefined,
    filledRequired: undefined,
    totalRequired: undefined,
    opinion: '',
    switchType: 1,
    showActionBar: true,
    showLocateRequired: undefined,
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
  (e: 'locateNextRequired'): void
}>()

const instance = getCurrentInstance()
const innerSwitchType = ref(props.switchType || 1)

watch(
  () => props.switchType,
  (val) => {
    if (val && val !== innerSwitchType.value) {
      innerSwitchType.value = val
    }
  }
)

function setTab(tab: number): void {
  innerSwitchType.value = tab
  emit('update:switchType', tab)
}

const activeSectionId = ref(props.sections[0]?.id || '')
const statusBadgeText = computed(() => props.state?.statusBadgeText || '查看中')
const isProcessingBadge = computed(
  () => statusBadgeText.value === '待办理' || statusBadgeText.value === '审批中'
)

const { openGlobalFeedback } = useFlowFeedbackContext(() => ({
  title: props.title,
  wfId: props.wfId,
  wfInstId: props.wfInstId,
  procInstId: props.procInstId,
  taskId: props.taskId,
  nodeName: props.currentNodeName || props.state?.statusBadgeText
}))

/** 单次共享流程日志源：同时供给右栏审批日志卡、页签 3 与打印审批表 */
const flowLogs = useFlowLogs(() => props.procInstId)
const hasRailLogs = computed(() => flowLogs.hasValidProcInstId.value)

/** 非编辑态（isFormEdit === false）统一切换为清爽的「章节导航」模式，不展示假填写进度 */
const isReadonlyMode = computed(() => props.state?.isFormEdit === false)
provide(FLOW_READONLY_KEY, isReadonlyMode)

/** 4A 双场景独立记忆：填报态默认标准模式，审阅态默认速览模式 */
const { viewMode, isGlance, setViewMode } = useFlowViewMode(() => props.state?.isFormEdit)

const showOpinionBox = computed(() => Boolean(props.state?.showOpinionBox))
const sectionMeta = computed(() =>
  buildFlowSectionsWithOpinion(props.sections, showOpinionBox.value)
)
const allSections = computed(() => sectionMeta.value.allSections)
const opinionSectionNumber = computed(() => sectionMeta.value.opinionSectionNumber)

const effectiveSectionStatus = computed<FlowSectionStatusMap | undefined>(() =>
  isReadonlyMode.value ? undefined : props.sectionStatus
)
const effectivePendingCounts = computed<FlowSectionPendingMap | undefined>(() =>
  isReadonlyMode.value ? undefined : props.sectionPendingCounts
)

const mobileProgress = computed(() =>
  computeFlowMobileProgress({
    isReadonlyMode: isReadonlyMode.value,
    filledRequired: props.filledRequired,
    totalRequired: props.totalRequired,
    sectionStatus: effectiveSectionStatus.value,
    allSections: allSections.value
  })
)

const opinionModel = computed({
  get: () => props.opinion,
  set: (val: string) => emit('update:opinion', val)
})

const resolvedActions = computed<FlowActionVisibility>(() => props.actions ?? DEFAULT_FLOW_ACTIONS)

const locateNextRequiredListener = computed<(() => void) | undefined>(() => {
  const vnodeProps = instance?.vnode.props
  const hasExternal = Boolean(
    vnodeProps &&
    (typeof vnodeProps.onLocateNextRequired === 'function' ||
      typeof vnodeProps['onLocate-next-required'] === 'function')
  )
  return hasExternal ? () => emit('locateNextRequired') : undefined
})

function scrollToSection(id: string): void {
  activeSectionId.value = id
  scrollToFlowSection(id)
}

defineExpose({
  viewMode,
  isGlance,
  setViewMode,
  refreshLogs: flowLogs.refresh
})
</script>

<template>
  <div class="flow-shell" :class="{ 'is-glance': isGlance }">
    <!-- 页头标题与状态徽标 -->
    <div class="form-heading">
      <div class="heading-left">
        <p v-if="props.eyebrow" class="eyebrow">{{ props.eyebrow }}</p>
        <h1>
          {{ props.title }}
          <span class="status-badge" :class="{ 'is-processing': isProcessingBadge }">
            <i class="status-dot" aria-hidden="true" />
            {{ statusBadgeText }}
          </span>
        </h1>
      </div>
      <div v-if="$slots['header-extra']" class="heading-right">
        <slot name="header-extra" />
      </div>
    </div>

    <!-- 紧凑单行元信息头条（可选 #meta-strip 插槽或 metaItems prop） -->
    <div
      v-if="$slots['meta-strip'] || (props.metaItems && props.metaItems.length > 0)"
      class="flow-meta-strip-wrap"
    >
      <slot name="meta-strip">
        <FlowMetaStrip :items="props.metaItems!" />
      </slot>
    </div>

    <!-- 三页签切换栏 + 右侧 [速览 | 标准] 切换胶囊 -->
    <FlowTabBar
      :active-tab="innerSwitchType"
      :view-mode="viewMode"
      @select="setTab"
      @update:view-mode="setViewMode"
    />

    <!-- 页签 1: 流程表单 -->
    <div v-show="innerSwitchType === 1" class="form-tabpanel">
      <div v-if="mobileProgress !== null" class="card form-mobile-progress no-print">
        <span class="mobile-progress-label">填写进度</span>
        <div class="mobile-progress-track">
          <i class="mobile-progress-fill" :style="{ width: `${mobileProgress.percent}%` }" />
        </div>
        <strong class="mobile-progress-val oa-num">{{ mobileProgress.label }}</strong>
      </div>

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

          <!-- 打印专用底部审批记录表（屏幕态隐藏，@media print 展示） -->
          <FlowPrintLogSection :logs="flowLogs.sortedLogs.value" />
        </div>

        <!-- 右侧粘性栏：上章节导航 + 下内嵌审批日志（新建草稿无 procInstId 不渲染日志卡） -->
        <div
          v-if="allSections.length > 0 || hasRailLogs"
          class="form-rail-stack no-print"
          :class="{ 'has-rail-logs': hasRailLogs }"
        >
          <FlowNavRail
            :sections="allSections"
            :active-id="activeSectionId"
            :section-status="effectiveSectionStatus"
            :section-pending-counts="effectivePendingCounts"
            :filled-required="props.filledRequired"
            :total-required="props.totalRequired"
            :readonly="isReadonlyMode"
            @select="scrollToSection"
            @active-change="(id) => (activeSectionId = id)"
          />
          <FlowRailLogCard
            v-if="hasRailLogs"
            :logs="flowLogs.sortedLogs.value"
            :loading="flowLogs.loading.value"
            :total="flowLogs.total.value"
            @open-full-logs="setTab(3)"
          />
        </div>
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
            <svg
              class="empty-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.6"
            >
              <rect x="3" y="4" width="6" height="6" rx="1.5" />
              <rect x="15" y="4" width="6" height="6" rx="1.5" />
              <rect x="9" y="14" width="6" height="6" rx="1.5" />
              <path d="M9 7h6M12 7v7" />
            </svg>
            <strong>未配置流程图关联 ID</strong>
          </div>
        </template>
      </slot>
    </div>

    <!-- 页签 3: 流程日志（自动消费 FlowShell 共享日志源，零重复请求） -->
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
      :show-locate-required="props.showLocateRequired"
      :show-mobile-feedback="true"
      :on-locate-next-required="locateNextRequiredListener"
      @save="$emit('save')"
      @submit="$emit('submit')"
      @finish-proc="$emit('finishProc')"
      @back-direct="$emit('backDirect')"
      @recall="$emit('recall')"
      @cancel="$emit('cancel')"
      @print="$emit('print')"
      @open-feedback="openGlobalFeedback()"
    >
      <template #extra-actions-left>
        <slot name="action-extra-left" />
      </template>
      <template #extra-actions>
        <slot name="action-extra" />
      </template>
    </FlowActionBar>

    <!-- 流程三大公共弹窗 -->
    <BackDirectDialog
      :model-value="props.showBackDialog ?? false"
      :task-id="props.taskId"
      @update:model-value="(val) => emit('update:showBackDialog', val)"
      @success="emit('backSuccess')"
      @cancel="emit('update:showBackDialog', false)"
    />
    <SelDealManDialog
      :model-value="props.showSelDealManDialog ?? false"
      @update:model-value="(val) => emit('update:showSelDealManDialog', val)"
      @confirm="(staff) => emit('confirmDealMan', staff)"
      @cancel="emit('cancelDealMan')"
    />
    <RelaProcDialog
      :model-value="props.showRelaProcDialog ?? false"
      :bid-id="props.bidId"
      :project-id="props.projectId"
      :title="props.relaTitle"
      @update:model-value="(val) => emit('update:showRelaProcDialog', val)"
    />
  </div>
</template>

<style scoped lang="scss" src="./flow-shell.scss"></style>
