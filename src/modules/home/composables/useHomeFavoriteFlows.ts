/**
 * 首页第 4 卡「我的常用」本地标星流程读取与直达导航（D28 / T-0105）
 * - 复用新建流程大厅同一本机收藏持久化键（usePersonalCommonFlows）；
 * - 仅在存在本地标星收藏时懒拉取 listCateWfApi({ wfFlag: 0 }) 解析流程名称与入口路径；
 * - 严禁直调浏览器全局，暂缓旧流程统一走 @/core/platform 导航桥接。
 */

import { onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { listCateWfApi, type FlowCateWfGroup, type FlowWfInfoItem } from '@/api/flow/center'
import { openExternalUrl } from '@/core/platform/navigation'
import { usePersonalCommonFlows } from '@/modules/flow/center/composables/usePersonalCommonFlows'
import {
  buildFlowLaunchPath,
  buildLegacyOaHashUrl,
  isDeferredLegacyFlowPath
} from '@/modules/flow/center/utils/flowCenterPure'
import { useAuthStore } from '@/stores/auth'

export interface HomeFavoriteFlowItem {
  id: string
  name: string
  targetPath: string
  isDeferred: boolean
}

const MAX_HOME_FAVORITES = 3

/** 按用户标星顺序从全量流程分类中匹配前 N 个有效可发起流程 */
export function resolveHomeFavoriteFlows(
  favoriteIds: readonly string[],
  groups: readonly FlowCateWfGroup[],
  limit: number = MAX_HOME_FAVORITES
): HomeFavoriteFlowItem[] {
  if (favoriteIds.length === 0 || groups.length === 0) return []

  const flowById = new Map<string, FlowWfInfoItem>()
  for (const group of groups) {
    const items = group.wfInfos ?? []
    for (const item of items) {
      if (item.wfId === undefined || item.wfId === null || item.wfId === '') continue
      const key = String(item.wfId).trim()
      if (key && !flowById.has(key)) {
        flowById.set(key, item)
      }
    }
  }

  const matched: HomeFavoriteFlowItem[] = []
  for (const favId of favoriteIds) {
    if (matched.length >= limit) break
    const item = flowById.get(favId.trim())
    if (!item || !item.wfName) continue
    const wfId = item.wfId ?? ''
    const targetPath = buildFlowLaunchPath(item.baseUrl || '', wfId, false)
    if (!targetPath) continue
    matched.push({
      id: String(wfId),
      name: item.wfName,
      targetPath,
      isDeferred: isDeferredLegacyFlowPath(item.baseUrl)
    })
  }
  return matched
}

export function useHomeFavoriteFlows() {
  const router = useRouter()
  const authStore = useAuthStore()

  const { store: commonStore } = usePersonalCommonFlows({
    getUserId: () => authStore.userInfo?.userId ?? null,
    getIsMod: () => false
  })

  const favoriteFlows = ref<HomeFavoriteFlowItem[]>([])
  const loadingFavorites = ref<boolean>(false)

  async function loadFavoriteFlows(): Promise<void> {
    const ids = commonStore.value.favorites
    if (ids.length === 0) {
      favoriteFlows.value = []
      return
    }
    loadingFavorites.value = true
    try {
      const groups = await listCateWfApi({ wfFlag: 0 })
      favoriteFlows.value = resolveHomeFavoriteFlows(ids, Array.isArray(groups) ? groups : [])
    } catch {
      favoriteFlows.value = []
    } finally {
      loadingFavorites.value = false
    }
  }

  function launchFavoriteFlow(item: HomeFavoriteFlowItem): void {
    if (!item.targetPath) return
    if (item.isDeferred) {
      void openExternalUrl(buildLegacyOaHashUrl(item.targetPath))
      return
    }
    void router.push(item.targetPath)
  }

  watch(
    () => commonStore.value.favorites.join(','),
    () => {
      void loadFavoriteFlows()
    }
  )

  onMounted(() => {
    void loadFavoriteFlows()
  })

  return {
    favoriteFlows,
    loadingFavorites,
    loadFavoriteFlows,
    launchFavoriteFlow
  }
}
