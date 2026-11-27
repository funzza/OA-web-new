<script setup lang="ts">
/**
 * 新建流程大厅组件（清爽低密 3 列瀑布流分类目录卡 + 本机个人常用管理）
 * 职责：
 * - 顶部一体化工具栏（标题统计 + 搜索框 + 全部流程 / 我的常用 双态切换）
 * - 轻量单行分类筛选条与本机个人常用流式标签区
 * - 3 列自适应瀑布流分类目录卡，所有流程名称 100% 完整展示、严禁截断
 */

import { computed } from 'vue'
import type {
  FlowCateWfGroup,
  FlowModCateWfGroup,
  FlowWfInfoItem,
  FlowModWfInfoItem
} from '@/api/flow/center'
import FlowHallFilterBar from './FlowHallFilterBar.vue'
import FlowHallPinnedSection from './FlowHallPinnedSection.vue'
import { splitHighlightSegments } from '../utils/flowHallPure'
import { useFlowLaunchFilter } from '../composables/useFlowLaunchFilter'

const props = withDefaults(
  defineProps<{
    activeType?: number
    categoryList?: (FlowCateWfGroup | FlowModCateWfGroup)[]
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
  (e: 'launch', item: FlowWfInfoItem | FlowModWfInfoItem): void
}>()

const {
  searchInputRef,
  keyword,
  selectedCategoryKey,
  scope,
  normalizedGroups,
  totalWorkflowCount,
  filteredGroups,
  filteredWorkflows,
  personalCommonWorkflows,
  filteredPersonalCommonWorkflows,
  hasRecentRecords,
  trimmedKeyword,
  isFiltered,
  isSingleMatch,
  showPinnedCommon,
  isFavorite,
  toggleFavorite,
  clearRecents,
  onSelectType,
  onLaunch,
  selectCategory,
  clearSearch,
  resetAllFilters,
  focusSearch,
  handleSearchEnter
} = useFlowLaunchFilter({
  getCategoryList: () => props.categoryList,
  getActiveType: () => props.activeType,
  getInitialKeyword: () => props.initialKeyword,
  getAutoFocus: () => props.autoFocus,
  getUserId: () => props.userId,
  getIsMod: () => props.isMod,
  onSelectType: (typeNum) => emit('select-type', typeNum),
  onLaunch: (item) => emit('launch', item)
})

const singleMatchEntry = computed(() =>
  scope.value === 'common'
    ? (filteredPersonalCommonWorkflows.value[0] ?? null)
    : (filteredWorkflows.value[0] ?? null)
)

const favoriteCommonCount = computed(
  () => personalCommonWorkflows.value.filter((item) => item.isFavorite).length
)

const recentOnlyCommonCount = computed(
  () =>
    personalCommonWorkflows.value.filter((item) => !item.isFavorite && item.recentCount > 0).length
)

defineExpose({
  focusSearch
})
</script>

<template>
  <div class="flow-category-launch-grid">
    <!-- 1. 顶部一体化清爽工具栏 -->
    <section class="hall-toolbar">
      <div class="hall-toolbar-row">
        <div class="hall-title-block">
          <h1 class="hall-title">{{ props.isMod ? '新建流程模板' : '新建流程' }}</h1>
          <span class="hall-stats">
            <template v-if="scope === 'common'">
              <template v-if="trimmedKeyword">
                匹配 <strong class="oa-num">{{ filteredPersonalCommonWorkflows.length }}</strong> /
                <strong class="oa-num">{{ personalCommonWorkflows.length }}</strong> 项常用
              </template>
              <template v-else>
                共 <strong class="oa-num">{{ personalCommonWorkflows.length }}</strong> 项常用
              </template>
            </template>
            <template v-else-if="isFiltered">
              匹配 <strong class="oa-num">{{ filteredWorkflows.length }}</strong> /
              <strong class="oa-num">{{ totalWorkflowCount }}</strong> 项
            </template>
            <template v-else>
              共 <strong class="oa-num">{{ totalWorkflowCount }}</strong> 项 ·
              <strong class="oa-num">{{ normalizedGroups.length }}</strong> 类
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
            @keydown.esc.stop.prevent="clearSearch"
            @keydown.enter.prevent="handleSearchEnter"
          />
          <span class="search-trailing">
            <button
              v-if="trimmedKeyword"
              type="button"
              class="search-clear-btn"
              aria-label="清空搜索关键词"
              @click="clearSearch"
            >
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="4" y1="4" x2="12" y2="12" stroke-linecap="round" />
                <line x1="12" y1="4" x2="4" y2="12" stroke-linecap="round" />
              </svg>
            </button>
            <kbd v-if="isSingleMatch" class="search-kbd is-launch-ready">↵ 直达</kbd>
            <kbd v-else-if="trimmedKeyword" class="search-kbd">Esc</kbd>
            <kbd v-else class="search-kbd">/</kbd>
          </span>
        </div>

        <div class="launch-toolbar" role="group" aria-label="流程范围切换">
          <button
            type="button"
            class="scope-btn"
            :class="{ 'is-active': scope === 'all' }"
            :aria-pressed="scope === 'all'"
            @click="onSelectType(0)"
          >
            全部流程
          </button>
          <button
            type="button"
            class="scope-btn"
            :class="{ 'is-active': scope === 'common' }"
            :aria-pressed="scope === 'common'"
            @click="onSelectType(1)"
          >
            <span>我的常用</span>
            <span v-if="personalCommonWorkflows.length > 0" class="scope-badge oa-num">
              {{ personalCommonWorkflows.length }}
            </span>
          </button>
        </div>
      </div>

      <p v-if="isSingleMatch && singleMatchEntry" class="search-quick-hint">
        已锁定唯一{{ props.isMod ? '模板' : '流程' }}「{{
          singleMatchEntry.wfName
        }}」，按回车立即发起
      </p>
    </section>

    <!-- 2. 轻量单行分类筛选条（仅全部流程视图展示） -->
    <FlowHallFilterBar
      v-if="scope === 'all'"
      :groups="normalizedGroups"
      :selected-category-key="selectedCategoryKey"
      :total-workflow-count="totalWorkflowCount"
      @select-category="selectCategory"
    />

    <!-- 3. 全宽单栏主内容区 -->
    <div v-loading="props.loading" class="hall-main">
      <template v-if="scope === 'all'">
        <!-- 本机个人常用轻量化标签区 -->
        <FlowHallPinnedSection
          v-if="showPinnedCommon"
          :workflows="personalCommonWorkflows"
          @launch="onLaunch"
          @toggle-favorite="toggleFavorite"
          @view-all-common="onSelectType(1)"
        />

        <!-- 3 列自适应瀑布流分类目录卡 -->
        <div
          v-if="filteredGroups.length > 0"
          class="category-masonry"
          :class="{
            'is-cols-1': filteredGroups.length === 1,
            'is-cols-2': filteredGroups.length === 2
          }"
        >
          <section
            v-for="group in filteredGroups"
            :key="group.key"
            class="category-section category-card"
            :class="group.visual.toneClass"
            :aria-label="group.cateName"
          >
            <header class="category-card-hd">
              <span class="category-accent-bar" aria-hidden="true" />
              <h3 class="category-hd-title">
                <template
                  v-for="(seg, sIdx) in splitHighlightSegments(group.cateName, trimmedKeyword)"
                  :key="sIdx"
                >
                  <mark v-if="seg.match" class="hall-mark">{{ seg.text }}</mark>
                  <template v-else>{{ seg.text }}</template>
                </template>
              </h3>
              <span class="category-hd-count oa-num">{{ group.items.length }}</span>
            </header>

            <div class="category-flow-list">
              <div
                v-for="entry in group.items"
                :key="entry.key"
                role="button"
                tabindex="0"
                class="workflow-item flow-row"
                @click="onLaunch(entry.wf)"
                @keydown.enter.self.prevent="onLaunch(entry.wf)"
                @keydown.space.self.prevent="onLaunch(entry.wf)"
              >
                <span class="workflow-name">
                  <template
                    v-for="(seg, sIdx) in splitHighlightSegments(entry.wfName, trimmedKeyword)"
                    :key="sIdx"
                  >
                    <mark v-if="seg.match" class="hall-mark">{{ seg.text }}</mark>
                    <template v-else>{{ seg.text }}</template>
                  </template>
                </span>
                <span class="flow-row-actions">
                  <span v-if="entry.isDeferredLegacy" class="legacy-badge">旧版办理 ↗</span>
                  <button
                    type="button"
                    class="star-btn"
                    :class="{ 'is-starred': isFavorite(entry.flowId) }"
                    :aria-label="isFavorite(entry.flowId) ? '取消收藏' : '收藏为常用'"
                    :aria-pressed="isFavorite(entry.flowId)"
                    @click.stop="toggleFavorite(entry.flowId)"
                  >
                    {{ isFavorite(entry.flowId) ? '★' : '☆' }}
                  </button>
                </span>
              </div>
            </div>
          </section>
        </div>

        <!-- 全部视图检索无命中空态 -->
        <div
          v-else-if="!props.loading && normalizedGroups.length > 0"
          class="hall-empty-card"
          role="status"
        >
          <strong>未找到匹配的{{ props.isMod ? '流程模板' : '流程' }}</strong>
          <p v-if="trimmedKeyword">没有与「{{ trimmedKeyword }}」相关的流程，请尝试换个关键词</p>
          <p v-else>当前分类下暂无可发起项</p>
          <button type="button" class="hall-reset-btn" @click="resetAllFilters">
            清空筛选条件
          </button>
        </div>

        <!-- 后端返回空数据空态 -->
        <div v-else-if="!props.loading" class="hall-empty-card" role="status">
          <strong>没有数据</strong>
          <p>当前暂无可发起{{ props.isMod ? '流程模板' : '流程' }}</p>
        </div>
      </template>

      <!-- 我的常用视图 -->
      <template v-else>
        <div
          v-if="!props.loading && personalCommonWorkflows.length === 0"
          class="hall-empty-card"
          role="status"
        >
          <strong>{{ props.isMod ? '暂无常用流程模板' : '暂无常用流程' }}</strong>
          <p>点击任意流程右侧 ☆ 收藏为个人常用，发起过的流程也会自动记入本机</p>
          <button type="button" class="hall-view-all-btn" @click="onSelectType(0)">
            查看全部流程
          </button>
        </div>

        <section
          v-else-if="personalCommonWorkflows.length > 0"
          class="common-panel"
          aria-label="我的常用流程列表"
        >
          <header class="common-panel-hd">
            <span class="common-panel-summary">
              已收藏 <strong class="oa-num">{{ favoriteCommonCount }}</strong> 项
              <template v-if="recentOnlyCommonCount > 0">
                · 最近发起 <strong class="oa-num">{{ recentOnlyCommonCount }}</strong> 项
              </template>
            </span>
            <button
              v-if="hasRecentRecords"
              type="button"
              class="clear-recents-btn"
              @click="clearRecents"
            >
              清空最近记录
            </button>
          </header>

          <div v-if="filteredPersonalCommonWorkflows.length > 0" class="common-list">
            <div
              v-for="entry in filteredPersonalCommonWorkflows"
              :key="`common-${entry.key}`"
              role="button"
              tabindex="0"
              class="workflow-item flow-row"
              @click="onLaunch(entry.wf)"
              @keydown.enter.self.prevent="onLaunch(entry.wf)"
              @keydown.space.self.prevent="onLaunch(entry.wf)"
            >
              <span class="workflow-name">
                <template
                  v-for="(seg, sIdx) in splitHighlightSegments(entry.wfName, trimmedKeyword)"
                  :key="sIdx"
                >
                  <mark v-if="seg.match" class="hall-mark">{{ seg.text }}</mark>
                  <template v-else>{{ seg.text }}</template>
                </template>
              </span>
              <span class="flow-row-actions">
                <span class="common-cate-tag">{{ entry.cateName }}</span>
                <span v-if="entry.isDeferredLegacy" class="legacy-badge">旧版办理 ↗</span>
                <button
                  type="button"
                  class="star-btn"
                  :class="{ 'is-starred': isFavorite(entry.flowId) }"
                  :aria-label="isFavorite(entry.flowId) ? '取消收藏' : '收藏为常用'"
                  :aria-pressed="isFavorite(entry.flowId)"
                  @click.stop="toggleFavorite(entry.flowId)"
                >
                  {{ isFavorite(entry.flowId) ? '★' : '☆' }}
                </button>
              </span>
            </div>
          </div>

          <div v-else-if="!props.loading" class="hall-empty-card is-embedded" role="status">
            <strong>未找到匹配的常用{{ props.isMod ? '流程模板' : '流程' }}</strong>
            <p>没有与「{{ trimmedKeyword }}」相关的常用项，请尝试换个关键词</p>
            <button type="button" class="hall-reset-btn" @click="resetAllFilters">
              清空筛选条件
            </button>
          </div>
        </section>
      </template>
    </div>
  </div>
</template>

<style scoped lang="scss" src="./flow-category-launch-grid.scss"></style>
