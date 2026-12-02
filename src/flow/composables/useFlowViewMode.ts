/**
 * 流程表单「速览 / 标准」双模式与 4A 双场景独立记忆 Composable（T-0112 / D29 #6）
 * 规则（拍板 4A）：
 * - 填报态（isFormEdit === true）：默认 'standard'（标准模式），独立记忆键 flowViewModeEdit；
 * - 审阅态（isFormEdit === false）：默认 'glance'（速览模式），独立记忆键 flowViewModeReview；
 * - 两个场景的手动切换严格互不污染，随 settingStore.resetToDefault() 安全复位；
 * - 容错无 Pinia 挂载的隔离单测环境（自动降级直读 swStorage + 本地双场景 ref）。
 */

import { computed, ref, toValue, type ComputedRef, type MaybeRefOrGetter } from 'vue'
import { swStorage } from '@/core/storage'
import {
  DEFAULT_FLOW_VIEW_MODE_EDIT,
  DEFAULT_FLOW_VIEW_MODE_REVIEW,
  FLOW_VIEW_MODE_EDIT_KEY,
  FLOW_VIEW_MODE_REVIEW_KEY,
  normalizeFlowViewMode,
  useSettingStore,
  type FlowViewMode,
  type FlowViewScene
} from '@/stores/setting'

export type { FlowViewMode, FlowViewScene }

export interface UseFlowViewModeReturn {
  /** 当前流程场景：edit 填报态 | review 审阅态 */
  scene: ComputedRef<FlowViewScene>
  /** 当前生效的阅读密度模式 */
  viewMode: ComputedRef<FlowViewMode>
  /** 当前是否为速览模式 */
  isGlance: ComputedRef<boolean>
  /** 切换当前场景的阅读密度模式（仅更新当前场景独立记忆） */
  setViewMode: (next: FlowViewMode) => FlowViewMode
  /** 在速览与标准模式之间切换 */
  toggleViewMode: () => FlowViewMode
}

function tryResolveSettingStore(): ReturnType<typeof useSettingStore> | null {
  try {
    return useSettingStore()
  } catch {
    return null
  }
}

export function useFlowViewMode(
  isFormEditSource: MaybeRefOrGetter<boolean | undefined>
): UseFlowViewModeReturn {
  const settingStore = tryResolveSettingStore()

  // 无 Pinia 隔离单测环境下的本地双场景回退态
  const fallbackEditMode = ref<FlowViewMode>(
    normalizeFlowViewMode(
      swStorage.get<string>(FLOW_VIEW_MODE_EDIT_KEY),
      DEFAULT_FLOW_VIEW_MODE_EDIT
    )
  )
  const fallbackReviewMode = ref<FlowViewMode>(
    normalizeFlowViewMode(
      swStorage.get<string>(FLOW_VIEW_MODE_REVIEW_KEY),
      DEFAULT_FLOW_VIEW_MODE_REVIEW
    )
  )

  const scene = computed<FlowViewScene>(() =>
    toValue(isFormEditSource) === false ? 'review' : 'edit'
  )

  const viewMode = computed<FlowViewMode>(() => {
    if (settingStore) {
      return settingStore.getFlowViewMode(scene.value)
    }
    return scene.value === 'edit' ? fallbackEditMode.value : fallbackReviewMode.value
  })

  const isGlance = computed<boolean>(() => viewMode.value === 'glance')

  function setViewMode(next: FlowViewMode): FlowViewMode {
    const currentScene = scene.value
    if (settingStore) {
      return settingStore.setFlowViewMode(currentScene, next)
    }
    if (currentScene === 'edit') {
      const normalized = normalizeFlowViewMode(next, DEFAULT_FLOW_VIEW_MODE_EDIT)
      fallbackEditMode.value = normalized
      swStorage.set(FLOW_VIEW_MODE_EDIT_KEY, normalized)
      return normalized
    }
    const normalized = normalizeFlowViewMode(next, DEFAULT_FLOW_VIEW_MODE_REVIEW)
    fallbackReviewMode.value = normalized
    swStorage.set(FLOW_VIEW_MODE_REVIEW_KEY, normalized)
    return normalized
  }

  function toggleViewMode(): FlowViewMode {
    const next: FlowViewMode = viewMode.value === 'glance' ? 'standard' : 'glance'
    return setViewMode(next)
  }

  return {
    scene,
    viewMode,
    isGlance,
    setViewMode,
    toggleViewMode
  }
}
