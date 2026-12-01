/**
 * 新建流程大厅首次进入星标收藏轻提示状态管理
 * 约束：
 * - 统一经 @/core/storage 的 swStorage 按 userId 持久化已读状态，严禁业务层直调 localStorage；
 * - 仅在新建流程页（非模板页）且当前用户未读、列表就绪且尚未收藏时展示；
 * - 点击关闭或首次标星收藏后永久记已读并隐藏。
 */

import { computed, ref, watch, type ComputedRef } from 'vue'
import { swStorage } from '@/core/storage'

export const FLOW_HALL_STAR_TIP_STORAGE_PREFIX = 'flow_hall_star_tip_seen:'

export function buildFlowHallStarTipKey(userId: number | string | null | undefined): string {
  const uid =
    userId !== null && userId !== undefined && String(userId).trim() !== ''
      ? String(userId).trim()
      : 'guest'
  return `${FLOW_HALL_STAR_TIP_STORAGE_PREFIX}${uid}`
}

export interface UseFlowHallStarTipOptions {
  getUserId: () => number | string | null | undefined
  getIsMod: () => boolean
  getLoading: () => boolean
  getHasWorkflows: () => boolean
  getHasFavorites: () => boolean
  getIsAllScope: () => boolean
}

export interface UseFlowHallStarTipReturn {
  storageKey: ComputedRef<string>
  visible: ComputedRef<boolean>
  dismiss: () => void
}

function readSeenFlag(key: string): boolean {
  try {
    return swStorage.get<boolean>(key) === true
  } catch {
    return false
  }
}

export function useFlowHallStarTip(options: UseFlowHallStarTipOptions): UseFlowHallStarTipReturn {
  const storageKey = computed(() => buildFlowHallStarTipKey(options.getUserId()))
  const seen = ref<boolean>(readSeenFlag(storageKey.value))

  watch(
    storageKey,
    (nextKey) => {
      seen.value = readSeenFlag(nextKey)
    },
    { flush: 'sync' }
  )

  function dismiss(): void {
    if (seen.value) return
    seen.value = true
    try {
      swStorage.set<boolean>(storageKey.value, true)
    } catch {
      // 存储不可用时仅保持内存已关闭，不阻塞主交互
    }
  }

  const visible = computed<boolean>(() => {
    if (options.getIsMod()) return false
    if (options.getLoading()) return false
    if (!options.getHasWorkflows()) return false
    if (!options.getIsAllScope()) return false
    if (options.getHasFavorites()) return false
    return !seen.value
  })

  return {
    storageKey,
    visible,
    dismiss
  }
}
