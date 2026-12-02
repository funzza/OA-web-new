<script setup lang="ts">
/**
 * 新建流程大厅组件（方案 A：左轻分类导航 + 右侧无外框分组与 2~3 列舒展独立宽卡工作台）
 * 职责：双栏工作台、跨分类聚焦检索与 Esc 恢复、去外框分组与零缩略独立宽卡
 */
import { computed, h } from 'vue'
import FlowCategoryHoverPopover from './FlowCategoryHoverPopover.vue'
import FlowCategoryIcon from './FlowCategoryIcon.vue'
import FlowCategorySideNav from './FlowCategorySideNav.vue'
import FlowHallFilterBar from './FlowHallFilterBar.vue'
import FlowHallPinnedSection from './FlowHallPinnedSection.vue'
import FlowStarButton from './FlowStarButton.vue'
import {
  splitHighlightSegments,
  type HallGroupRaw,
  type HallWorkflowEntry,
  type HallWorkflowRaw
} from '../utils/flowHallPure'
import { useCategoryHoverPopover } from '../composables/useCategoryHoverPopover'
import { useFlowLaunchFilter } from '../composables/useFlowLaunchFilter'
import { useFlowHallStarTip } from '../composables/useFlowHallStarTip'

const props = withDefaults(
  defineProps<{
    activeType?: number
    categoryList?: HallGroupRaw[]
    loading?: boolean
    isMod?: boolean
    initialKeyword?: string
    autoFocus?: boolean
    userId?: number | string | null
  }>(),
  {
    activeType: 0,
    categoryList: () => [],
    loading: false,
    isMod: false,
    initialKeyword: '',
    autoFocus: false,
    userId: null
  }
)

const emit = defineEmits<{
  (e: 'select-type', typeNum: number): void
  (e: 'launch', item: HallWorkflowRaw): void
}>()

const filter = useFlowLaunchFilter({
  getCategoryList: () => props.categoryList,
  getActiveType: () => props.activeType,
  getInitialKeyword: () => props.initialKeyword,
  getAutoFocus: () => props.autoFocus,
  getUserId: () => props.userId,
  getIsMod: () => props.isMod,
  onSelectType: (typeNum) => emit('select-type', typeNum),
  onLaunch: (item) => emit('launch', item)
})

const { searchInputRef, keyword, scope, trimmedKeyword } = filter
const itemNoun = computed(() => (props.isMod ? '流程模板' : '流程'))

const navProps = computed(() => ({
  groups: filter.normalizedGroups.value,
  scope: scope.value,
  selectedCategoryKey: filter.selectedCategoryKey.value,
  totalWorkflowCount: filter.totalWorkflowCount.value,
  personalCommonCount: filter.personalCommonWorkflows.value.length
}))

const singleMatchEntry = computed(() =>
  scope.value === 'common'
    ? (filter.filteredPersonalCommonWorkflows.value[0] ?? null)
    : (filter.filteredWorkflows.value[0] ?? null)
)

const favCount = computed(
  () => filter.personalCommonWorkflows.value.filter((i) => i.isFavorite).length
)
const recentOnlyCount = computed(
  () =>
    filter.personalCommonWorkflows.value.filter((i) => !i.isFavorite && i.recentCount > 0).length
)

const starTip = useFlowHallStarTip({
  getUserId: () => props.userId,
  getIsMod: () => props.isMod,
  getLoading: () => props.loading,
  getHasWorkflows: () => filter.totalWorkflowCount.value > 0,
  getHasFavorites: () => favCount.value > 0,
  getIsAllScope: () => scope.value === 'all'
})

const hoverPopover = useCategoryHoverPopover({
  getGroups: () => filter.normalizedGroups.value,
  getScope: () => scope.value,
  getSelectedCategoryKey: () => filter.selectedCategoryKey.value,
  getIsCrossCategorySearching: () => filter.isCrossCategorySearching.value
})

function handleToggleFavorite(flowId: string) {
  const starred = filter.toggleFavorite(flowId)
  if (starred) {
    starTip.dismiss()
  }
}

/** 仅当后端返回非空且不重复流程名/分类名的真实简述时才展示副标题 */
function getDistinctWfDesc(entry: HallWorkflowEntry): string {
  const desc = entry.wfDesc.trim()
  if (!desc || desc === entry.wfName.trim() || desc === entry.cateName.trim()) return ''
  return desc
}

const displaySections = computed(() => {
  const mapItems = (list: HallWorkflowEntry[]) =>
    list.map((entry) => ({ ...entry, distinctDesc: getDistinctWfDesc(entry) }))
  if (scope.value === 'common') {
    if (filter.personalCommonWorkflows.value.length === 0) return []
    return [
      {
        key: 'common-panel',
        isCommonPanel: true,
        ariaLabel: '我的常用流程列表',
        toneClass: '',
        cateName: '',
        items: mapItems(filter.filteredPersonalCommonWorkflows.value)
      }
    ]
  }
  return filter.filteredGroups.value.map((group) => ({
    key: group.key,
    isCommonPanel: false,
    ariaLabel: group.cateName,
    toneClass: group.visual.toneClass,
    cateName: group.cateName,
    items: mapItems(group.items)
  }))
})

const HighlightText = (p: { text: string }) =>
  splitHighlightSegments(p.text, trimmedKeyword.value).map((seg, idx) =>
    seg.match ? h('mark', { key: idx, class: 'hall-mark' }, seg.text) : seg.text
  )

defineExpose({ focusSearch: filter.focusSearch })
</script>

<template>
  <div class="flow-category-launch-grid">
    <FlowHallFilterBar
      v-bind="navProps"
      @select-category="filter.selectCategory"
      @select-type="filter.onSelectType"
    />

    <div class="hall-workbench">
      <FlowCategorySideNav
        v-bind="navProps"
        :is-cross-category-searching="filter.isCrossCategorySearching.value"
        :active-hover-category-key="hoverPopover.activeCategoryKey.value"
        @select-type="(n) => (hoverPopover.closeImmediately(), filter.onSelectType(n))"
        @select-category="(k) => (hoverPopover.closeImmediately(), filter.selectCategory(k))"
        @hover-category="hoverPopover.handleCategoryEnter"
        @leave-category="hoverPopover.handleCategoryLeave"
      />

      <div v-loading="props.loading" class="hall-main">
        <header class="hall-top-bar">
          <div class="hall-title-block">
            <h1 class="hall-title">新建{{ itemNoun }}</h1>
            <span class="hall-stats">
              <template v-if="scope === 'common' && trimmedKeyword">
                匹配
                <strong class="oa-num">{{
                  filter.filteredPersonalCommonWorkflows.value.length
                }}</strong>
                /
                <strong class="oa-num">{{ filter.personalCommonWorkflows.value.length }}</strong>
                项常用
              </template>
              <template v-else-if="scope === 'common'">
                共
                <strong class="oa-num">{{ filter.personalCommonWorkflows.value.length }}</strong>
                项常用
              </template>
              <template v-else-if="filter.isFiltered.value">
                匹配 <strong class="oa-num">{{ filter.filteredWorkflows.value.length }}</strong> /
                <strong class="oa-num">{{ filter.totalWorkflowCount.value }}</strong> 项
              </template>
              <template v-else>
                共 <strong class="oa-num">{{ filter.totalWorkflowCount.value }}</strong> 项 ·
                <strong class="oa-num">{{ filter.normalizedGroups.value.length }}</strong> 类
              </template>
            </span>
          </div>

          <div class="hall-search">
            <svg
              class="search-leading-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.9"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <line x1="20" y1="20" x2="16.2" y2="16.2" />
            </svg>
            <input
              id="flow-hall-search"
              ref="searchInputRef"
              v-model="keyword"
              data-flow-search="true"
              type="text"
              class="hall-search-input"
              autocomplete="off"
              :placeholder="
                props.isMod
                  ? '输入模板名称或分类关键词快速检索…'
                  : '输入流程名称或分类关键词快速检索（如：公章、请假、报销）…'
              "
              aria-label="检索可发起流程"
              @keydown.esc.stop.prevent="filter.clearSearch"
              @keydown.enter.prevent="filter.handleSearchEnter"
            />
            <span class="search-trailing">
              <button
                v-if="trimmedKeyword"
                type="button"
                class="search-clear-btn"
                aria-label="清空搜索关键词"
                @click="filter.clearSearch"
              >
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2">
                  <line x1="4" y1="4" x2="12" y2="12" stroke-linecap="round" />
                  <line x1="12" y1="4" x2="4" y2="12" stroke-linecap="round" />
                </svg>
              </button>
              <kbd v-if="filter.isSingleMatch.value" class="search-kbd is-launch-ready">↵ 直达</kbd>
              <kbd v-else-if="trimmedKeyword" class="search-kbd">Esc</kbd>
            </span>
          </div>
        </header>

        <div v-if="starTip.visible.value" class="hall-star-tip" role="note" aria-label="收藏提示">
          <svg class="star-tip-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path
              d="m12 3.2 2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 17.1 6.6 20l1-6.1-4.4-4.3 6.1-.9L12 3.2Z"
            />
          </svg>
          <span class="star-tip-text">
            点击流程卡片右侧星标，即可收藏到「我的常用」与工作台快捷入口
          </span>
          <button
            type="button"
            class="star-tip-close-btn"
            aria-label="关闭收藏提示"
            @click="starTip.dismiss"
          >
            知道了
          </button>
        </div>

        <div
          v-if="
            filter.isCrossCategorySearching.value ||
            (filter.isSingleMatch.value && singleMatchEntry)
          "
          class="hall-search-hints"
        >
          <p v-if="filter.isCrossCategorySearching.value" class="cross-search-hint" role="status">
            全部分类检索结果 · 匹配
            <strong class="oa-num">{{ filter.filteredWorkflows.value.length }}</strong> 项
          </p>
          <p v-if="filter.isSingleMatch.value && singleMatchEntry" class="search-quick-hint">
            已锁定唯一{{ props.isMod ? '模板' : '流程' }}「{{
              singleMatchEntry.wfName
            }}」，按回车立即发起
          </p>
        </div>

        <FlowHallPinnedSection
          v-if="filter.showPinnedCommon.value"
          :workflows="filter.personalCommonWorkflows.value"
          @launch="filter.onLaunch"
          @toggle-favorite="handleToggleFavorite"
          @view-all-common="filter.onSelectType(1)"
        />

        <div
          v-if="displaySections.length > 0"
          :class="scope === 'all' ? 'category-groups' : 'common-panel-host'"
        >
          <section
            v-for="section in displaySections"
            :key="section.key"
            :class="
              section.isCommonPanel ? 'common-panel' : ['category-section', section.toneClass]
            "
            :aria-label="section.ariaLabel"
          >
            <header v-if="section.isCommonPanel" class="common-panel-hd">
              <span class="common-panel-summary">
                已收藏 <strong class="oa-num">{{ favCount }}</strong> 项
                <template v-if="recentOnlyCount > 0">
                  · 最近发起 <strong class="oa-num">{{ recentOnlyCount }}</strong> 项
                </template>
              </span>
              <button
                v-if="filter.hasRecentRecords.value"
                type="button"
                class="clear-recents-btn"
                @click="filter.clearRecents"
              >
                清空最近记录
              </button>
            </header>

            <header v-else class="category-group-hd">
              <h3 class="category-hd-title"><HighlightText :text="section.cateName" /></h3>
              <span class="category-hd-count oa-num">{{ section.items.length }}</span>
            </header>

            <div
              v-if="section.items.length > 0"
              :class="
                section.isCommonPanel ? 'common-list category-card-grid' : 'category-card-grid'
              "
            >
              <div
                v-for="entry in section.items"
                :key="section.isCommonPanel ? `common-${entry.key}` : entry.key"
                role="button"
                tabindex="0"
                class="workflow-item flow-wide-card"
                :class="entry.visual.toneClass"
                @click="filter.onLaunch(entry.wf)"
                @keydown.enter.self.prevent="filter.onLaunch(entry.wf)"
                @keydown.space.self.prevent="filter.onLaunch(entry.wf)"
              >
                <span class="card-cat-icon" aria-hidden="true">
                  <FlowCategoryIcon :icon="entry.visual.icon" />
                </span>
                <span class="card-body">
                  <span class="workflow-name"><HighlightText :text="entry.wfName" /></span>
                  <span v-if="entry.distinctDesc" class="workflow-desc">
                    <HighlightText :text="entry.distinctDesc" />
                  </span>
                </span>
                <span class="card-actions">
                  <span v-if="entry.isDeferredLegacy" class="legacy-badge">旧版办理 ↗</span>
                  <FlowStarButton
                    :starred="filter.isFavorite(entry.flowId)"
                    size="card"
                    @toggle="handleToggleFavorite(entry.flowId)"
                  />
                </span>
              </div>
            </div>

            <div v-else-if="!props.loading" class="hall-empty-card" role="status">
              <strong>未找到匹配的常用{{ itemNoun }}</strong>
              <p>没有与「{{ trimmedKeyword }}」相关的常用项，请尝试换个关键词</p>
              <button type="button" class="hall-reset-btn" @click="filter.resetAllFilters">
                清空筛选条件
              </button>
            </div>
          </section>
        </div>

        <div v-else-if="!props.loading && scope === 'common'" class="hall-empty-card" role="status">
          <strong>暂无常用{{ itemNoun }}</strong>
          <p>点击任意流程右侧 ☆ 收藏为个人常用，发起过的流程也会自动记入本机</p>
          <button type="button" class="hall-view-all-btn" @click="filter.onSelectType(0)">
            查看全部流程
          </button>
        </div>

        <div
          v-else-if="!props.loading && filter.normalizedGroups.value.length > 0"
          class="hall-empty-card"
          role="status"
        >
          <strong>未找到匹配的{{ itemNoun }}</strong>
          <p v-if="trimmedKeyword">没有与「{{ trimmedKeyword }}」相关的流程，请尝试换个关键词</p>
          <p v-else>当前分类下暂无可发起项</p>
          <button type="button" class="hall-reset-btn" @click="filter.resetAllFilters">
            清空筛选条件
          </button>
        </div>

        <div v-else-if="!props.loading" class="hall-empty-card" role="status">
          <strong>没有数据</strong>
          <p>当前暂无可发起{{ itemNoun }}</p>
        </div>
      </div>
    </div>

    <FlowCategoryHoverPopover
      v-bind="hoverPopover.popoverProps.value"
      :is-favorite="filter.isFavorite"
      @launch="(item) => (hoverPopover.closeImmediately(), filter.onLaunch(item))"
      @toggle-favorite="handleToggleFavorite"
      @popover-enter="hoverPopover.handlePopoverEnter"
      @popover-leave="hoverPopover.handlePopoverLeave"
      @panel-el-change="hoverPopover.setPopoverEl"
    />
  </div>
</template>

<style scoped lang="scss" src="./flow-category-launch-grid.scss"></style>
