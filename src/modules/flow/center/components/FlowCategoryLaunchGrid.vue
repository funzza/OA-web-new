<script setup lang="ts">
/**
 * 新建流程大厅组件（Wave 2 · G-003，方向 ① 澄空重设计）
 * 依据：opus-design-system-spec.md §5.2
 * 兼容：
 * - 对外 props（activeType / categoryList / loading / isMod）与 emits（select-type / launch）零破坏
 * - 保留 .launch-toolbar 内「全部流程 / 常用流程」双按钮与 .workflow-item 发起节点
 */

import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type {
  FlowCateWfGroup,
  FlowModCateWfGroup,
  FlowWfInfoItem,
  FlowModWfInfoItem
} from '@/api/flow/center'
import FlowCategoryIcon from './FlowCategoryIcon.vue'
import FlowHallFilterBar from './FlowHallFilterBar.vue'
import FlowHallPinnedSection from './FlowHallPinnedSection.vue'
import FlowHallRail from './FlowHallRail.vue'
import {
  ALL_CATEGORY_KEY,
  countHallWorkflows,
  extractCommonWorkflows,
  filterHallGroups,
  flattenHallWorkflows,
  isEditableTarget,
  normalizeHallGroups,
  splitHighlightSegments
} from '../utils/flowHallPure'

const props = withDefaults(
  defineProps<{
    activeType?: number
    categoryList?: (FlowCateWfGroup | FlowModCateWfGroup)[]
    loading?: boolean
    isMod?: boolean
    initialKeyword?: string
    autoFocus?: boolean
  }>(),
  {
    activeType: 0,
    categoryList: () => [],
    loading: false,
    isMod: false,
    initialKeyword: '',
    autoFocus: false
  }
)

const emit = defineEmits<{
  (e: 'select-type', typeNum: number): void
  (e: 'launch', item: FlowWfInfoItem | FlowModWfInfoItem): void
}>()

const searchInputRef = ref<HTMLInputElement | null>(null)
const keyword = ref<string>(props.initialKeyword || '')
const selectedCategoryKey = ref<string>(ALL_CATEGORY_KEY)
const viewDensity = ref<'tile' | 'compact'>('tile')

const normalizedGroups = computed(() => normalizeHallGroups(props.categoryList))
const totalWorkflowCount = computed(() => countHallWorkflows(normalizedGroups.value))
const commonWorkflows = computed(() => extractCommonWorkflows(normalizedGroups.value))

const filteredGroups = computed(() =>
  filterHallGroups(normalizedGroups.value, selectedCategoryKey.value, keyword.value)
)
const filteredWorkflows = computed(() => flattenHallWorkflows(filteredGroups.value))

const trimmedKeyword = computed(() => keyword.value.trim())
const isFiltered = computed(
  () => trimmedKeyword.value.length > 0 || selectedCategoryKey.value !== ALL_CATEGORY_KEY
)
const isSingleMatch = computed(
  () => trimmedKeyword.value.length > 0 && filteredWorkflows.value.length === 1
)

/** 全部流程视图下未筛选时，置顶展示后端已标记的常用流程（isCommon === 1，零造假接口） */
const showPinnedCommon = computed(
  () => props.activeType === 0 && !isFiltered.value && commonWorkflows.value.length > 0
)

function onSelectType(typeNum: number) {
  selectedCategoryKey.value = ALL_CATEGORY_KEY
  emit('select-type', typeNum)
}

function onLaunch(item: FlowWfInfoItem | FlowModWfInfoItem) {
  emit('launch', item)
}

function selectCategory(cateKey: string) {
  selectedCategoryKey.value = cateKey
}

function clearSearch() {
  keyword.value = ''
}

function resetAllFilters() {
  keyword.value = ''
  selectedCategoryKey.value = ALL_CATEGORY_KEY
}

function focusSearch() {
  void nextTick(() => {
    const input = searchInputRef.value
    if (input) {
      input.focus()
      if (input.value) {
        input.select()
      }
    }
  })
}

function handleSearchEnter() {
  if (filteredWorkflows.value.length === 1) {
    onLaunch(filteredWorkflows.value[0].wf)
  }
}

function handleWindowKeydown(e: KeyboardEvent) {
  if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    if (isEditableTarget(e.target)) return
    e.preventDefault()
    focusSearch()
  }
}

function handleFocusEvent() {
  focusSearch()
}

watch(
  () => props.initialKeyword,
  (next) => {
    if (typeof next === 'string' && next !== keyword.value) {
      keyword.value = next
    }
  }
)

watch(
  () => props.autoFocus,
  (shouldFocus) => {
    if (shouldFocus) {
      focusSearch()
    }
  }
)

watch(
  () => props.activeType,
  () => {
    selectedCategoryKey.value = ALL_CATEGORY_KEY
  }
)

watch(
  () => normalizedGroups.value.map((g) => g.key).join('|'),
  () => {
    if (
      selectedCategoryKey.value !== ALL_CATEGORY_KEY &&
      !normalizedGroups.value.some((g) => g.key === selectedCategoryKey.value)
    ) {
      selectedCategoryKey.value = ALL_CATEGORY_KEY
    }
  }
)

onMounted(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', handleWindowKeydown)
    window.addEventListener('oa:focus-flow-search', handleFocusEvent)
  }
  if (props.autoFocus) {
    focusSearch()
  }
})

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', handleWindowKeydown)
    window.removeEventListener('oa:focus-flow-search', handleFocusEvent)
  }
})

defineExpose({
  focusSearch
})
</script>

<template>
  <div class="flow-category-launch-grid">
    <!-- 1. 顶部大厅头 -->
    <section class="hall-header">
      <svg class="hall-header-deco" viewBox="0 0 260 180" fill="none" aria-hidden="true">
        <path
          d="M20 150 Q 95 40, 175 95 T 255 30"
          stroke="currentColor"
          stroke-width="2"
          stroke-dasharray="5 6"
        />
        <circle cx="95" cy="82" r="24" stroke="currentColor" stroke-width="1.5" />
        <circle cx="195" cy="70" r="40" stroke="currentColor" stroke-width="1.2" />
      </svg>

      <div class="hall-header-top">
        <div class="hall-title-block">
          <p class="hall-eyebrow">
            {{ props.isMod ? 'TEMPLATE LAUNCH HALL' : 'FLOW LAUNCH HALL' }}
          </p>
          <h1 class="hall-title">{{ props.isMod ? '新建流程模板' : '新建流程' }}</h1>
          <p class="hall-stats">
            <template v-if="isFiltered">
              已筛选匹配 <strong class="oa-num">{{ filteredWorkflows.length }}</strong> /
              <strong class="oa-num">{{ totalWorkflowCount }}</strong> 项{{
                props.isMod ? '流程模板' : '流程'
              }}
            </template>
            <template v-else>
              共 <strong class="oa-num">{{ totalWorkflowCount }}</strong> 项可发起{{
                props.isMod ? '模板' : '流程'
              }}
              · <strong class="oa-num">{{ normalizedGroups.length }}</strong> 个业务分类
            </template>
          </p>
        </div>

        <!-- 保留 .launch-toolbar 含全部/常用双按钮（与单测和后端 wfFlag=0/1 契约完全一致） -->
        <div class="launch-toolbar" role="group" aria-label="流程范围切换">
          <button
            type="button"
            class="scope-btn"
            :class="{ 'is-active': props.activeType === 0 }"
            :aria-pressed="props.activeType === 0"
            @click="onSelectType(0)"
          >
            全部流程
          </button>
          <button
            type="button"
            class="scope-btn"
            :class="{ 'is-active': props.activeType === 1 }"
            :aria-pressed="props.activeType === 1"
            @click="onSelectType(1)"
          >
            常用流程
          </button>
        </div>
      </div>

      <!-- 52px 大搜索框 -->
      <div class="hall-search-row">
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

        <span v-if="isSingleMatch" class="search-quick-hint">
          已锁定唯一流程「{{ filteredWorkflows[0].wfName }}」，按回车立即发起
        </span>
      </div>
    </section>

    <!-- 2. 吸顶分类胶囊栏 + 磁贴/紧凑视图切换 -->
    <FlowHallFilterBar
      v-model:view-density="viewDensity"
      :groups="normalizedGroups"
      :selected-category-key="selectedCategoryKey"
      :total-workflow-count="totalWorkflowCount"
      @select-category="selectCategory"
    />

    <!-- 3. 主内容区 + 宽屏右侧辅助栏 -->
    <div class="hall-body">
      <div v-loading="props.loading" class="hall-main">
        <!-- 常用流程置顶区（复用后端 isCommon=1 字段，零造假接口） -->
        <FlowHallPinnedSection
          v-if="showPinnedCommon"
          :workflows="commonWorkflows"
          @launch="onLaunch"
          @view-all-common="onSelectType(1)"
        />

        <!-- 按业务分类独占整行的横向流体磁贴网格 -->
        <template v-if="filteredGroups.length > 0">
          <section
            v-for="group in filteredGroups"
            :key="group.key"
            class="category-section"
            :aria-label="group.cateName"
          >
            <header class="category-section-hd">
              <span class="category-hd-ic" :class="group.visual.toneClass" aria-hidden="true">
                <FlowCategoryIcon :icon="group.visual.icon" />
              </span>
              <h3 class="category-hd-title">
                <template
                  v-for="(seg, sIdx) in splitHighlightSegments(group.cateName, trimmedKeyword)"
                  :key="sIdx"
                >
                  <mark v-if="seg.match" class="hall-mark">{{ seg.text }}</mark>
                  <template v-else>{{ seg.text }}</template>
                </template>
              </h3>
              <span class="category-hd-count oa-num">{{ group.items.length }} 项</span>
              <span class="category-hd-line" aria-hidden="true" />
            </header>

            <div class="tiles-grid" :class="{ 'is-compact': viewDensity === 'compact' }">
              <button
                v-for="entry in group.items"
                :key="entry.key"
                type="button"
                class="workflow-item flow-tile"
                :class="group.visual.toneClass"
                @click="onLaunch(entry.wf)"
              >
                <span class="tile-icon" aria-hidden="true">
                  <FlowCategoryIcon :icon="group.visual.icon" />
                </span>
                <span class="tile-text">
                  <span class="workflow-name" :title="entry.wfName">
                    <template
                      v-for="(seg, sIdx) in splitHighlightSegments(entry.wfName, trimmedKeyword)"
                      :key="sIdx"
                    >
                      <mark v-if="seg.match" class="hall-mark">{{ seg.text }}</mark>
                      <template v-else>{{ seg.text }}</template>
                    </template>
                  </span>
                  <span class="tile-meta" :title="entry.wfDesc || entry.cateName">
                    {{ entry.wfDesc || entry.cateName }}
                  </span>
                </span>
                <span class="tile-arrow" aria-hidden="true">
                  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2">
                    <path
                      d="M3.5 8h9M9 4.5 12.5 8 9 11.5"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                  </svg>
                </span>
              </button>
            </div>
          </section>
        </template>

        <!-- 检索无命中空态 -->
        <div
          v-else-if="!props.loading && normalizedGroups.length > 0"
          class="hall-empty-card"
          role="status"
        >
          <span class="hall-empty-icon" aria-hidden="true">
            <FlowCategoryIcon icon="grid" />
          </span>
          <strong>未找到匹配的{{ props.isMod ? '流程模板' : '流程' }}</strong>
          <p v-if="trimmedKeyword">没有与「{{ trimmedKeyword }}」相关的流程，请尝试换个关键词</p>
          <p v-else>当前分类下暂无可发起项</p>
          <button type="button" class="hall-reset-btn" @click="resetAllFilters">
            清空筛选条件
          </button>
        </div>

        <!-- 后端返回空数据空态 -->
        <div v-else-if="!props.loading" class="hall-empty-card" role="status">
          <span class="hall-empty-icon" aria-hidden="true">
            <FlowCategoryIcon icon="file" />
          </span>
          <strong>没有数据</strong>
          <p>
            {{
              props.activeType === 1
                ? '暂未配置常用流程，可切换至「全部流程」查看'
                : '当前暂无可发起流程'
            }}
          </p>
        </div>
      </div>

      <!-- 宽屏（>= 1360px）右侧 300px 辅助栏 -->
      <FlowHallRail
        v-if="normalizedGroups.length > 0"
        :groups="normalizedGroups"
        :selected-category-key="selectedCategoryKey"
        :total-workflows="totalWorkflowCount"
        :common-count="commonWorkflows.length"
        :is-mod="props.isMod"
        @select-category="selectCategory"
        @focus-search="focusSearch"
      />
    </div>
  </div>
</template>

<style scoped lang="scss" src="./flow-category-launch-grid.scss"></style>
