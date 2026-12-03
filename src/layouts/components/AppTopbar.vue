<template>
  <header class="app-topbar no-print">
    <!-- 顶部 2px 品牌蓝路由加载进度条（耗时超 80ms 展示） -->
    <TopbarRouteProgress />

    <div class="topbar-left">
      <!-- 桌面端侧栏折叠/展开按钮 -->
      <el-tooltip :content="props.collapsed ? '展开侧边栏' : '收起侧边栏'" placement="bottom">
        <button
          type="button"
          class="topbar-icon-btn sidebar-collapse-btn"
          :aria-label="props.collapsed ? '展开侧边栏' : '收起侧边栏'"
          :aria-expanded="!props.collapsed"
          @click="emit('toggleCollapse')"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="topbar-svg"
          >
            <rect x="3" y="4" width="18" height="16" rx="2.5" />
            <line x1="9" y1="4" x2="9" y2="20" />
            <path v-if="props.collapsed" d="M13 10l2 2-2 2" />
            <path v-else d="M15 10l-2 2 2 2" />
          </svg>
        </button>
      </el-tooltip>

      <!-- 移动端/平板侧栏抽屉触发按钮 -->
      <el-button
        class="mobile-menu-btn"
        circle
        size="small"
        aria-label="打开导航菜单"
        @click="emit('toggleDrawer')"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          class="menu-svg"
        >
          <line x1="3" y1="12" x2="21" y2="12" />
          <line x1="3" y1="6" x2="21" y2="6" />
          <line x1="3" y1="18" x2="21" y2="18" />
        </svg>
      </el-button>

      <!-- 动态面包屑（根项统一「工作台」，自动过滤 /index/mfindex 消除 首页/主页 重复） -->
      <el-breadcrumb separator="/" class="topbar-breadcrumb">
        <el-breadcrumb-item :to="{ path: '/index/mfindex' }">工作台</el-breadcrumb-item>
        <template v-if="breadcrumbs.length > 0">
          <el-breadcrumb-item
            v-for="(item, idx) in breadcrumbs"
            :key="`${idx}-${item.name}`"
            :to="item.path ? { path: item.path } : undefined"
          >
            <span :class="{ 'crumb-leaf': idx === breadcrumbs.length - 1 }">{{ item.name }}</span>
          </el-breadcrumb-item>
        </template>
        <el-breadcrumb-item v-else-if="showFallbackTitle">
          <span :key="currentTitle" class="crumb-leaf">{{ currentTitle }}</span>
        </el-breadcrumb-item>
      </el-breadcrumb>
    </div>

    <div class="topbar-right">
      <!-- 全局命令面板入口（点击或 Ctrl+K 唤起） -->
      <button
        type="button"
        class="topbar-search-btn"
        data-tour-target="command-palette"
        aria-label="打开命令面板，快捷键 Ctrl K"
        @click="openPalette"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.9"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="search-svg"
        >
          <circle cx="11" cy="11" r="7" />
          <line x1="20" y1="20" x2="16.2" y2="16.2" />
        </svg>
        <span class="search-placeholder">搜索流程、菜单、功能</span>
        <kbd class="search-kbd">Ctrl K</kbd>
      </button>

      <!-- 显眼「切回旧版」柔和描边轻胶囊（Owner 拍板 2A：当前标签页直接切回；<=640px 收拢至头像下拉） -->
      <el-tooltip v-if="showReturnLegacy" content="当前标签页切回旧版 OA" placement="bottom">
        <button
          type="button"
          class="legacy-return-btn"
          data-tour-target="return-legacy"
          aria-label="切回旧版 OA"
          @click="handleReturnLegacy"
        >
          <span class="legacy-return-arrow" aria-hidden="true">↩</span>
          <span class="legacy-return-label">切回旧版</span>
        </button>
      </el-tooltip>

      <!-- 醒目「问题反馈」轻胶囊（28px 高、品牌浅底、无呼吸灯、灰度 14 天一次性小点、<=540px 纯图标态） -->
      <el-tooltip content="问题报错 / 优化建议" placement="bottom">
        <button
          type="button"
          class="feedback-trigger-btn"
          data-tour-target="feedback"
          aria-label="问题报错 / 优化建议"
          @click="handleTopbarFeedbackClick"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.9"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="feedback-icon"
          >
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="15" x2="12.01" y2="15" />
          </svg>
          <span class="feedback-pill-label">问题反馈</span>
          <span v-if="showFeedbackNewDot" class="feedback-new-dot" aria-hidden="true" />
        </button>
      </el-tooltip>

      <div class="topbar-divider" />

      <!-- 7 套浅/深纸墨与经典主题一键调色盘（32px，支持 View Transitions 240ms 平滑淡化） -->
      <TopbarThemePicker />

      <!-- 未读站内消息下拉（32px） -->
      <TopbarMessagePopover ref="messagePopoverRef" />

      <!-- 右上角用户头像与兼职切岗/导览/返回旧版菜单 -->
      <TopbarUserDropdown @start-tour="handleReplayTour" />
    </div>

    <!-- 全局双模式问题报错 / 优化建议弹窗（接管 oa:open-feedback 与流程上下文） -->
    <FeedbackDialog
      v-model="feedbackDialogVisible"
      :initial-mode="feedbackInitialMode"
      :route-path="feedbackRoutePath || route.path"
      :context-hint="feedbackContextHint"
      :flow-context="feedbackFlowContext"
    />

    <!-- 全局 Ctrl+K 命令面板 -->
    <CommandPaletteDialog
      :visible="paletteVisible"
      :query="paletteQuery"
      :active-index="paletteActiveIndex"
      :groups="paletteGroups"
      :flat-items="paletteFlatItems"
      @close="closePalette"
      @update:query="(val) => (paletteQuery = val)"
      @update:active-index="(val) => (paletteActiveIndex = val)"
      @select="executePaletteItem"
    />

    <!-- 全新页面 6 步聚光灯导览 -->
    <OnboardingTour
      :visible="tourVisible"
      :step="tourStep"
      :step-index="tourStepIndex"
      :total-steps="tourSteps.length"
      :is-last-step="tourIsLastStep"
      :can-defer="tourCanDefer"
      :can-prev="tourCanGoPrev"
      @prev="prevTourStep"
      @next="nextTourStep"
      @complete="completeTour"
      @skip="skipTour"
      @defer="deferTour"
    />
  </header>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { applyThemeWithTransition } from '@/core/utils/themeTransition'
import { useSettingStore, type ThemePresetId } from '@/stores/setting'
import FeedbackDialog from '@/components/FeedbackDialog/FeedbackDialog.vue'
import { useCommandPalette } from '../composables/useCommandPalette'
import { useFeedbackBridge } from '../composables/useFeedbackBridge'
import { navigateToLegacyWeb, shouldShowReturnLegacy } from '../composables/useGrayNavigation'
import { useNavTree } from '../composables/useNavTree'
import { useOnboardingTour } from '../composables/useOnboardingTour'
import CommandPaletteDialog from './CommandPaletteDialog.vue'
import OnboardingTour from './OnboardingTour.vue'
import TopbarMessagePopover from './TopbarMessagePopover.vue'
import TopbarRouteProgress from './TopbarRouteProgress.vue'
import TopbarThemePicker from './TopbarThemePicker.vue'
import TopbarUserDropdown from './TopbarUserDropdown.vue'

const ROOT_BREADCRUMB_TITLES: ReadonlySet<string> = new Set(['首页', '主页', '工作台'])

const props = withDefaults(
  defineProps<{
    collapsed?: boolean
  }>(),
  {
    collapsed: false
  }
)

const emit = defineEmits<{
  (e: 'toggleDrawer'): void
  (e: 'toggleCollapse'): void
}>()

const route = useRoute()
const settingStore = useSettingStore()
const { currentAncestors } = useNavTree()

const messagePopoverRef = ref<InstanceType<typeof TopbarMessagePopover>>()

const {
  feedbackDialogVisible,
  feedbackInitialMode,
  feedbackContextHint,
  feedbackRoutePath,
  feedbackFlowContext,
  showFeedbackNewDot,
  openFeedbackDialog
} = useFeedbackBridge()

const {
  steps: tourSteps,
  visible: tourVisible,
  currentStepIndex: tourStepIndex,
  currentStep: tourStep,
  canGoPrev: tourCanGoPrev,
  isLastStep: tourIsLastStep,
  canDefer: tourCanDefer,
  startTour,
  prevStep: prevTourStep,
  nextStep: nextTourStep,
  completeTour,
  skipTour,
  deferTour,
  dismissTour
} = useOnboardingTour()

/** 快捷深浅切换（供 Ctrl+K 命令面板调用） */
function handleToggleTheme(): void {
  applyThemeWithTransition(() => {
    settingStore.toggleTheme()
  })
}

/** 切换指定受控主题（供 Ctrl+K 命令面板调用） */
function handleSelectTheme(themeId: ThemePresetId): void {
  if (settingStore.theme === themeId) return
  applyThemeWithTransition(() => {
    settingStore.setTheme(themeId)
  })
}

const showReturnLegacy = computed<boolean>(() => shouldShowReturnLegacy())

async function handleReturnLegacy(): Promise<void> {
  await navigateToLegacyWeb()
}

function handleTopbarFeedbackClick(): void {
  openFeedbackDialog()
}

function handleReplayTour(): void {
  startTour({ manual: true })
}

const {
  visible: paletteVisible,
  query: paletteQuery,
  activeIndex: paletteActiveIndex,
  groupedResults: paletteGroups,
  flatResults: paletteFlatItems,
  openPalette,
  closePalette,
  executeItem: executePaletteItem
} = useCommandPalette({
  onToggleTheme: handleToggleTheme,
  onSelectTheme: handleSelectTheme,
  onOpenFeedback: handleTopbarFeedbackClick,
  onStartTour: handleReplayTour
})

// 浮层互斥：打开命令面板或反馈弹窗时立即收起导览，防止双层遮罩叠压
watch([paletteVisible, feedbackDialogVisible], ([paletteOpen, feedbackOpen]) => {
  if ((paletteOpen || feedbackOpen) && tourVisible.value) {
    dismissTour()
  }
})

const breadcrumbs = computed(() => {
  return currentAncestors.value
    .filter((item) => item.path.toLowerCase() !== '/index/mfindex')
    .map((item) => ({
      name: item.name,
      path: item.isExternal ? '' : item.path
    }))
})

const currentTitle = computed<string>(() => {
  return typeof route.meta?.title === 'string' ? route.meta.title.trim() : ''
})

const showFallbackTitle = computed<boolean>(() => {
  return Boolean(currentTitle.value && !ROOT_BREADCRUMB_TITLES.has(currentTitle.value))
})
</script>

<style scoped lang="scss" src="./app-topbar.scss"></style>

<style lang="scss">
::view-transition-old(root),
::view-transition-new(root) {
  animation-duration: var(--motion-slow);
  animation-timing-function: var(--ease-standard);
}

/* 非 scoped 穿透规则：确保拆入子组件的 .theme-toggle-btn、.message-badge-btn 与 .user-trigger 在桌面壳 overlay 模式下同样免除拖拽吞噬 */
html[data-shell-titlebar='overlay'] .app-topbar {
  button,
  a,
  input,
  .theme-toggle-btn,
  .message-badge-btn,
  .user-trigger {
    -webkit-app-region: no-drag;
  }
}
</style>
