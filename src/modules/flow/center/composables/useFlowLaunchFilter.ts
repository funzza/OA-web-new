/**
 * 新建流程大厅检索过滤、本机个人常用编排、分类切换与快捷键聚焦状态管理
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
  filterHallGroups,
  filterPersonalCommonWorkflows,
  flattenHallWorkflows,
  isEditableTarget,
  normalizeHallGroups,
  resolvePersonalCommonWorkflows,
  resolvePersonalFlowId,
  type HallWorkflowEntry
} from '../utils/flowHallPure'
import { usePersonalCommonFlows } from './usePersonalCommonFlows'

export type FlowLaunchScope = 'all' | 'common'

export interface UseFlowLaunchFilterOptions {
  getCategoryList: () => (FlowCateWfGroup | FlowModCateWfGroup)[]
  getActiveType: () => number
  getInitialKeyword: () => string
  getAutoFocus: () => boolean
  getUserId?: () => number | string | null | undefined
  getIsMod?: () => boolean
  onSelectType: (typeNum: number) => void
  onLaunch: (item: FlowWfInfoItem | FlowModWfInfoItem) => void
}

export function useFlowLaunchFilter(options: UseFlowLaunchFilterOptions) {
  const searchInputRef = ref<HTMLInputElement | null>(null)
  const keyword = ref<string>(options.getInitialKeyword() || '')
  const selectedCategoryKey = ref<string>(ALL_CATEGORY_KEY)
  const scope = ref<FlowLaunchScope>(options.getActiveType() === 1 ? 'common' : 'all')

  const {
    store: personalStore,
    favoriteIdSet,
    hasRecentRecords,
    isFavorite,
    toggleFavorite,
    recordLaunch,
    clearRecents
  } = usePersonalCommonFlows({
    getUserId: () => options.getUserId?.() ?? null,
    getIsMod: () => Boolean(options.getIsMod?.())
  })

  const normalizedGroups = computed(() => normalizeHallGroups(options.getCategoryList()))
  const totalWorkflowCount = computed(() => countHallWorkflows(normalizedGroups.value))

  const personalCommonWorkflows = computed(() =>
    resolvePersonalCommonWorkflows(normalizedGroups.value, personalStore.value)
  )
  const filteredPersonalCommonWorkflows = computed(() =>
    filterPersonalCommonWorkflows(personalCommonWorkflows.value, keyword.value)
  )

  const trimmedKeyword = computed(() => keyword.value.trim())
  const isCrossCategorySearching = computed<boolean>(
    () => scope.value === 'all' && trimmedKeyword.value.length > 0
  )

  const filteredGroups = computed(() =>
    filterHallGroups(
      normalizedGroups.value,
      trimmedKeyword.value.length > 0 ? ALL_CATEGORY_KEY : selectedCategoryKey.value,
      keyword.value
    )
  )
  const filteredWorkflows = computed<HallWorkflowEntry[]>(() =>
    scope.value === 'common'
      ? filteredPersonalCommonWorkflows.value
      : flattenHallWorkflows(filteredGroups.value)
  )

  const isFiltered = computed(
    () => trimmedKeyword.value.length > 0 || selectedCategoryKey.value !== ALL_CATEGORY_KEY
  )
  const isSingleMatch = computed(
    () => trimmedKeyword.value.length > 0 && filteredWorkflows.value.length === 1
  )

  /** 全部流程视图下未筛选且本机存在个人常用记录时，展示置顶个人常用区 */
  const showPinnedCommon = computed(
    () => scope.value === 'all' && !isFiltered.value && personalCommonWorkflows.value.length > 0
  )

  function onSelectType(typeNum: number) {
    scope.value = typeNum === 1 ? 'common' : 'all'
    selectedCategoryKey.value = ALL_CATEGORY_KEY
    options.onSelectType(typeNum)
  }

  function onLaunch(item: FlowWfInfoItem | FlowModWfInfoItem) {
    const flowId = resolvePersonalFlowId(item)
    if (flowId) {
      recordLaunch(flowId)
    }
    options.onLaunch(item)
  }

  function selectCategory(cateKey: string) {
    selectedCategoryKey.value = cateKey
    if (trimmedKeyword.value.length > 0) {
      keyword.value = ''
    }
    if (scope.value !== 'all') {
      scope.value = 'all'
      options.onSelectType(0)
    }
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

  watch(options.getActiveType, (next) => {
    const nextScope: FlowLaunchScope = next === 1 ? 'common' : 'all'
    if (scope.value !== nextScope) {
      scope.value = nextScope
      selectedCategoryKey.value = ALL_CATEGORY_KEY
    }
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
    scope,
    normalizedGroups,
    totalWorkflowCount,
    filteredGroups,
    filteredWorkflows,
    personalCommonWorkflows,
    filteredPersonalCommonWorkflows,
    favoriteIdSet,
    hasRecentRecords,
    trimmedKeyword,
    isCrossCategorySearching,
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
  }
}
