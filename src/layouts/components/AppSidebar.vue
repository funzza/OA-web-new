<template>
  <div>
    <!-- 移动端/平板抽屉遮罩 -->
    <Transition name="oa-drawer-fade">
      <div v-if="drawerOpen" class="sidebar-backdrop" @click="closeDrawer" />
    </Transition>

    <aside
      class="app-sidebar no-print"
      :class="{ 'drawer-open': drawerOpen, 'is-collapsed': isDesktopCollapsed }"
    >
      <!-- 品牌区同时是可访问的回工作台按钮，Logo 仍经受保护媒体桥加载 -->
      <div
        class="sidebar-brand"
        role="button"
        tabindex="0"
        aria-label="返回工作台"
        @click="navigateHome"
        @keydown="handleBrandKeydown"
      >
        <BrandMark :logo-url="logoUrl" :size="isDesktopCollapsed ? 'sm' : 'md'" />
        <div class="brand-info">
          <strong class="brand-name">{{ entName }}</strong>
          <small class="brand-slogan">OA 协同办公平台</small>
        </div>
      </div>

      <div class="sidebar-menu-wrapper">
        <!-- 72px 桌面折叠态独立分支：不注册文字菜单，直接展示全部已授权一级图标 -->
        <el-scrollbar v-if="isDesktopCollapsed" class="sidebar-collapsed-scroll">
          <nav class="sidebar-collapsed-menu" aria-label="折叠导航">
            <template v-for="(group, groupIndex) in domainGroups" :key="group.id">
              <div v-if="groupIndex > 0" class="sidebar-domain-divider" />
              <button
                v-for="item in group.railItems"
                :key="String(item.id)"
                type="button"
                class="sidebar-collapsed-item"
                :class="{ 'is-active': isCollapsedItemActive(item) }"
                :data-tour-target="collapsedTourTarget(item)"
                :aria-label="item.name"
                @click="handleCollapsedItemClick(item)"
              >
                <el-icon><component :is="resolveMenuIcon(item.name)" /></el-icon>
              </button>
            </template>
          </nav>
        </el-scrollbar>

        <template v-else>
          <div class="sidebar-filter">
            <div class="sidebar-filter-field">
              <input
                v-model="filterKeyword"
                type="search"
                class="sidebar-filter-input"
                placeholder="筛选菜单"
                aria-label="筛选菜单"
                @keydown.esc="clearFilter"
              />
              <button
                v-if="isFiltering"
                type="button"
                class="sidebar-filter-clear sidebar-filter-clear--inline"
                aria-label="清空筛选"
                @click="clearFilter"
              >
                <span aria-hidden="true">×</span>
              </button>
            </div>
            <div v-if="isFiltering" class="sidebar-filter-meta">
              匹配 {{ matchedLeafCount }} 个页面
            </div>
          </div>

          <SidebarFavoritesSection
            v-if="visibleFavoriteItems.length > 0"
            :items="visibleFavoriteItems"
            :active-menu-path="activeMenuPath"
            :filter-keyword="filterKeyword"
            :collapsed="isDesktopCollapsed"
            @navigate="handleNavigate"
            @toggle-favorite="handleToggleFavorite"
          />

          <el-scrollbar class="sidebar-domain-scroll">
            <el-menu
              ref="elMenuRef"
              :key="menuKey"
              :default-active="menuDefaultActive"
              :default-openeds="menuDefaultOpeneds"
              :collapse="false"
              :collapse-transition="false"
              :unique-opened="!isFiltering"
              class="sidebar-nav-menu"
              background-color="transparent"
              text-color="var(--nav-text)"
              active-text-color="var(--nav-active-text)"
            >
              <template v-for="(group, groupIndex) in visibleGroups" :key="group.id">
                <li v-if="groupIndex > 0" class="sidebar-domain-divider" />
                <li class="sidebar-domain-group">
                  <button
                    type="button"
                    class="sidebar-domain-head"
                    :class="{ 'is-open': isDomainOpen(group.id) }"
                    :data-tour-target="domainTourTarget(group.id, group.items)"
                    :aria-expanded="isDomainOpen(group.id)"
                    :disabled="isFiltering"
                    @click="handleDomainToggle(group.id)"
                  >
                    <span class="sidebar-domain-title">{{ group.label }}</span>
                    <span v-show="!isDomainOpen(group.id)" class="sidebar-domain-count">
                      ({{ group.moduleCount }})
                    </span>
                    <el-icon class="sidebar-domain-arrow">
                      <ArrowRight />
                    </el-icon>
                  </button>
                  <div v-show="isDomainOpen(group.id)" class="sidebar-domain-list">
                    <SidebarMenuNode
                      v-for="item in group.items"
                      :key="String(item.id)"
                      :item="item"
                      :collapsed="isDesktopCollapsed"
                      :favorite-id-set="favoriteIdSet"
                      :filter-keyword="filterKeyword"
                      @navigate="handleNavigate"
                      @request-expand="emit('requestExpand')"
                      @toggle-favorite="handleToggleFavorite"
                    />
                  </div>
                </li>
              </template>
            </el-menu>

            <div v-if="isFiltering && visibleGroups.length === 0" class="sidebar-filter-empty">
              <p>没有匹配的菜单</p>
              <button type="button" class="sidebar-filter-clear" @click="clearFilter">
                清空筛选
              </button>
            </div>
          </el-scrollbar>

          <footer class="sidebar-footer">
            <span class="sidebar-stats">
              {{ domainGroups.length }} 个分域 · {{ totalModuleCount }} 模块
            </span>
            <button
              type="button"
              class="sidebar-toggle-all"
              :disabled="isFiltering"
              @click="handleToggleAll"
            >
              {{ allDomainsCollapsed ? '展开全部组' : '收起全部组' }}
            </button>
          </footer>
        </template>
      </div>
    </aside>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ArrowRight } from '@element-plus/icons-vue'
import { openExternalUrl } from '@/core/platform/navigation'
import { useProtectedFileObjectUrl } from '@/core/platform/protectedMedia'
import BrandMark from '@/components/BrandMark.vue'
import { useAuthStore } from '@/stores/auth'
import { resolveMenuIcon } from '../composables/menuIcon'
import {
  collectSidebarDirectoryIndexes,
  containsSidebarPath,
  filterSidebarDomainGroups,
  filterSidebarMenuTree,
  hasSidebarLeafMenuIndex
} from '../composables/sidebarFilter'
import { groupSidebarMenus, type SidebarDomainId } from '../composables/sidebarDomains'
import { useNavTree, type NavMenuItem } from '../composables/useNavTree'
import { useSidebarPrefs } from '../composables/useSidebarPrefs'
import SidebarFavoritesSection from './SidebarFavoritesSection.vue'
import SidebarMenuNode from './SidebarMenuNode.vue'

interface ElMenuExpose {
  updateActiveIndex?: (index: string) => void
  open?: (index: string) => void
}

// Owner 第二批裁定：/flow/newmod 是配置项（归「系统 › 流程配置」），不再是「新建流程」应用入口
const FLOW_MENU_LEAF_PATHS = new Set(['/flow/new', '/flow/waitdeal'])

const props = withDefaults(
  defineProps<{
    drawerOpen?: boolean
    collapsed?: boolean
  }>(),
  {
    drawerOpen: false,
    collapsed: false
  }
)

const emit = defineEmits<{
  (e: 'update:drawerOpen', val: boolean): void
  (e: 'requestExpand'): void
}>()

const router = useRouter()
const authStore = useAuthStore()
const { navTree, flattenedMenus, activeMenuPath } = useNavTree()
const {
  favoriteItems,
  favoriteIdSet,
  toggleFavorite: toggleSidebarFavorite,
  isDomainCollapsed,
  toggleDomain,
  setAllDomainsCollapsed
} = useSidebarPrefs({
  getUserId: () => authStore.userInfo?.userId,
  getFlattenedMenus: () => flattenedMenus.value
})

const elMenuRef = ref<ElMenuExpose | null>(null)
const menuDefaultActive = ref<string>(activeMenuPath.value)
const filterKeyword = ref('')
const pendingExpandedMenu = ref<{ domainId: SidebarDomainId; index: string } | null>(null)

watch(activeMenuPath, (next) => {
  menuDefaultActive.value = next
})

/** 移动端抽屉打开时强制展开完整菜单，仅桌面端响应折叠态 */
const isDesktopCollapsed = computed(() => Boolean(props.collapsed && !props.drawerOpen))
const isFiltering = computed(() => filterKeyword.value.trim().length > 0)
const domainGroups = computed(() => groupSidebarMenus(navTree.value))
const filteredGroups = computed(() =>
  filterSidebarDomainGroups(domainGroups.value, filterKeyword.value)
)
const visibleGroups = computed(() =>
  isFiltering.value ? filteredGroups.value : domainGroups.value
)
const visibleMenuTree = computed(() => visibleGroups.value.flatMap((group) => group.items))

watch(
  isDesktopCollapsed,
  async (collapsed) => {
    const pending = pendingExpandedMenu.value
    if (collapsed || !pending) return
    if (isDomainCollapsed(pending.domainId)) toggleDomain(pending.domainId)
    await nextTick()
    elMenuRef.value?.open?.(pending.index)
    pendingExpandedMenu.value = null
  },
  { flush: 'post' }
)

const visibleFavoriteItems = computed(
  () => filterSidebarMenuTree(favoriteItems.value, filterKeyword.value).tree
)
const matchedLeafCount = computed(() =>
  isFiltering.value
    ? filteredGroups.value.reduce((total, group) => total + group.matchedLeafCount, 0)
    : 0
)
const totalModuleCount = computed(() =>
  domainGroups.value.reduce((total, group) => total + group.moduleCount, 0)
)
const allDomainsCollapsed = computed(
  () =>
    domainGroups.value.length > 0 &&
    domainGroups.value.every((group) => isDomainCollapsed(group.id))
)
const menuDefaultOpeneds = computed(() =>
  isFiltering.value
    ? collectSidebarDirectoryIndexes(visibleGroups.value.flatMap((group) => group.items))
    : []
)
const menuKey = computed(() =>
  isFiltering.value
    ? `filter:${filterKeyword.value.trim().toLowerCase()}:${menuDefaultOpeneds.value.join('|')}`
    : 'all'
)

const entName = computed(() => authStore.userInfo?.entShortName || '宏发路桥')

// 企业 Logo：经受保护媒体 Blob 桥拉取（Header 带 token，DOM 零 ?token= 暴露）
const { url: logoUrl } = useProtectedFileObjectUrl(() => authStore.userInfo?.logoId)

function isDomainOpen(id: SidebarDomainId): boolean {
  return isFiltering.value || !isDomainCollapsed(id)
}

function handleDomainToggle(id: SidebarDomainId): void {
  if (isFiltering.value) return
  toggleDomain(id)
}

function handleToggleAll(): void {
  if (isFiltering.value) return
  setAllDomainsCollapsed(!allDomainsCollapsed.value)
}

function clearFilter(): void {
  filterKeyword.value = ''
}

function handleToggleFavorite(item: NavMenuItem): void {
  const result = toggleSidebarFavorite(item)
  if (result === 'limit') {
    ElMessage.info('最多可置顶 8 个常用菜单')
  }
}

function hasFlowMenuEntry(items: NavMenuItem[]): boolean {
  return items.some(
    (item) =>
      FLOW_MENU_LEAF_PATHS.has(item.path.toLowerCase()) ||
      Boolean(item.children?.length && hasFlowMenuEntry(item.children))
  )
}

function domainTourTarget(id: SidebarDomainId, items: NavMenuItem[]): string | undefined {
  return id === 'daily' && hasFlowMenuEntry(items) ? 'flow-menu' : undefined
}

function collapsedTourTarget(item: NavMenuItem): string | undefined {
  const path = item.path.toLowerCase()
  // Owner 第二批裁定：/flow/newmod 是配置项，折叠栏不再为它挂 flow-new 导览锚点
  if (path === '/flow/new') return 'flow-new'
  if (path === '/flow/waitdeal') return 'flow-waitdeal'
  if (item.children?.length && hasFlowMenuEntry([item])) return 'flow-menu'
  return undefined
}

function isCollapsedItemActive(item: NavMenuItem): boolean {
  return containsSidebarPath([item], activeMenuPath.value)
}

function handleCollapsedItemClick(item: NavMenuItem): void {
  if (item.children && item.children.length > 0) {
    filterKeyword.value = ''
    // 折叠栏遍历 railItems：单模块拍平分域的目录只在 railItems 里，查找需同时覆盖 items 与 railItems
    const domain = domainGroups.value.find((group) => {
      const clickedId = String(item.id)
      return (
        group.items.some((entry) => String(entry.id) === clickedId) ||
        group.railItems.some((entry) => String(entry.id) === clickedId)
      )
    })
    if (domain) {
      pendingExpandedMenu.value = { domainId: domain.id, index: item.path || String(item.id) }
    }
    emit('requestExpand')
    return
  }
  void handleNavigate(item)
}

/**
 * 强同步 el-menu 激活项回真实路由，彻底根治点击无目标项、外链或被守卫拦截时的“假高亮死锁”。
 */
async function syncMenuActiveIndex(): Promise<void> {
  const expected = activeMenuPath.value
  if (hasSidebarLeafMenuIndex(visibleMenuTree.value, expected)) {
    elMenuRef.value?.updateActiveIndex?.(expected)
    return
  }
  menuDefaultActive.value = ''
  await nextTick()
  elMenuRef.value?.updateActiveIndex?.('')
  menuDefaultActive.value = activeMenuPath.value
}

function closeDrawer(): void {
  emit('update:drawerOpen', false)
}

async function handleNavigate(item: NavMenuItem): Promise<void> {
  const target = (item.target || item.path || '').trim()
  if (!target) {
    await syncMenuActiveIndex()
    return
  }

  if (item.isExternal) {
    if (props.drawerOpen) closeDrawer()
    void openExternalUrl(target)
    await syncMenuActiveIndex()
    return
  }

  if (props.drawerOpen) closeDrawer()

  const clickedIndex = item.path || String(item.id)
  try {
    const failure = await router.push(target)
    if (failure || activeMenuPath.value !== clickedIndex) {
      await syncMenuActiveIndex()
    }
  } catch {
    await syncMenuActiveIndex()
  }
}

async function navigateHome(): Promise<void> {
  if (props.drawerOpen) closeDrawer()
  try {
    const failure = await router.push('/index/mfindex')
    if (failure) await syncMenuActiveIndex()
  } catch {
    await syncMenuActiveIndex()
  }
}

function handleBrandKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    void navigateHome()
  }
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && props.drawerOpen) {
    closeDrawer()
  }
}

onMounted(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', handleKeydown)
  }
})

onUnmounted(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', handleKeydown)
  }
})
</script>

<style lang="scss">
@use './sidebar-menu';
@use './sidebar-extras';
</style>
