/**
 * 新建流程大厅检索过滤、分类切换与快捷键聚焦状态编排
 */

import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type {
  FlowCateWfGroup,
  FlowModCateWfGroup,
  FlowModWfInfoItem,
  FlowWfInfoItem
} from '@/api/flow/center'
import {
  ALL_CATEGORY_KEY,
  countHallWorkflows,
  extractCommonWorkflows,
  filterHallGroups,
  flattenHallWorkflows,
  isEditableTarget,
  normalizeHallGroups
} from '../utils/flowHallPure'

export interface UseFlowLaunchFilterOptions {
  getCategoryList: () => (FlowCateWfGroup | FlowModCateWfGroup)[]
  getActiveType: () => number
  getInitialKeyword: () => string
  getAutoFocus: () => boolean
  onSelectType: (typeNum: number) => void
  onLaunch: (item: FlowWfInfoItem | FlowModWfInfoItem) => void
}

export function useFlowLaunchFilter(options: UseFlowLaunchFilterOptions) {
  const searchInputRef = ref<HTMLInputElement | null>(null)
  const keyword = ref<string>(options.getInitialKeyword() || '')
  const selectedCategoryKey = ref<string>(ALL_CATEGORY_KEY)
  const viewDensity = ref<'tile' | 'compact'>('tile')

  const normalizedGroups = computed(() => normalizeHallGroups(options.getCategoryList()))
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
    () => options.getActiveType() === 0 && !isFiltered.value && commonWorkflows.value.length > 0
  )

  function onSelectType(typeNum: number) {
    selectedCategoryKey.value = ALL_CATEGORY_KEY
    options.onSelectType(typeNum)
  }

  function onLaunch(item: FlowWfInfoItem | FlowModWfInfoItem) {
    options.onLaunch(item)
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

  watch(options.getInitialKeyword, (next) => {
    if (typeof next === 'string' && next !== keyword.value) {
      keyword.value = next
    }
  })

  watch(options.getAutoFocus, (shouldFocus) => {
    if (shouldFocus) {
      focusSearch()
    }
  })

  watch(options.getActiveType, () => {
    selectedCategoryKey.value = ALL_CATEGORY_KEY
  })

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
    if (options.getAutoFocus()) {
      focusSearch()
    }
  })

  onBeforeUnmount(() => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', handleWindowKeydown)
      window.removeEventListener('oa:focus-flow-search', handleFocusEvent)
    }
  })

  return {
    searchInputRef,
    keyword,
    selectedCategoryKey,
    viewDensity,
    normalizedGroups,
    totalWorkflowCount,
    commonWorkflows,
    filteredGroups,
    filteredWorkflows,
    trimmedKeyword,
    isFiltered,
    isSingleMatch,
    showPinnedCommon,
    onSelectType,
    onLaunch,
    selectCategory,
    clearSearch,
    resetAllFilters,
    focusSearch,
    handleSearchEnter
  }
}
