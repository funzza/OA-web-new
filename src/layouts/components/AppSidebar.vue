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
      <!-- 品牌 Logo 区域 -->
      <div class="sidebar-brand">
        <BrandMark :logo-url="logoUrl" :size="isDesktopCollapsed ? 'sm' : 'md'" />
        <div class="brand-info">
          <strong class="brand-name">{{ entName }}</strong>
          <small class="brand-slogan">OA 协同办公平台</small>
        </div>
      </div>

      <!-- 动态菜单滚动区域（T-0103 移除重复用户卡与底部灰度卡，净腾出 ~120px 菜单高度） -->
      <div class="sidebar-menu-wrapper">
        <el-scrollbar>
          <div class="nav-caption">工作空间</div>
          <el-menu
            ref="elMenuRef"
            :default-active="menuDefaultActive"
            :collapse="isDesktopCollapsed"
            :collapse-transition="false"
            class="sidebar-nav-menu"
            background-color="transparent"
            text-color="var(--nav-text)"
            active-text-color="var(--nav-active-text)"
            unique-opened
          >
            <SidebarMenuNode
              v-for="item in navTree"
              :key="String(item.id)"
              :item="item"
              :collapsed="isDesktopCollapsed"
              @navigate="handleNavigate"
              @request-expand="emit('requestExpand')"
            />
          </el-menu>
        </el-scrollbar>
      </div>
    </aside>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { openExternalUrl } from '@/core/platform/navigation'
import { useProtectedFileObjectUrl } from '@/core/platform/protectedMedia'
import BrandMark from '@/components/BrandMark.vue'
import { useAuthStore } from '@/stores/auth'
import { useNavTree, type NavMenuItem } from '../composables/useNavTree'
import SidebarMenuNode from './SidebarMenuNode.vue'

interface ElMenuExpose {
  updateActiveIndex?: (index: string) => void
}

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
const { navTree, activeMenuPath } = useNavTree()

const elMenuRef = ref<ElMenuExpose | null>(null)
const menuDefaultActive = ref<string>(activeMenuPath.value)

watch(activeMenuPath, (next) => {
  menuDefaultActive.value = next
})

/** 移动端抽屉打开时强制展开完整菜单，仅桌面端响应折叠态 */
const isDesktopCollapsed = computed(() => Boolean(props.collapsed && !props.drawerOpen))

const entName = computed(() => {
  return authStore.userInfo?.entShortName || '宏发路桥'
})

// 企业 Logo：经受保护媒体 Blob 桥拉取（Header 带 token，DOM 零 ?token= 暴露）
const { url: logoUrl } = useProtectedFileObjectUrl(() => authStore.userInfo?.logoId)

function hasLeafMenuIndex(items: NavMenuItem[], targetIndex: string): boolean {
  if (!targetIndex) return false
  for (const item of items) {
    if (item.children && item.children.length > 0) {
      if (hasLeafMenuIndex(item.children, targetIndex)) return true
    } else if ((item.path || String(item.id)) === targetIndex) {
      return true
    }
  }
  return false
}

/**
 * 强同步 el-menu 激活项回真实路由，彻底根治点击无目标项、外链或被守卫拦截时的“假高亮死锁”：
 * - 当前激活路由存在于菜单树内：同步调用 updateActiveIndex 即时复位（零闪烁）；
 * - 当前路由不在菜单树内：短暂切空 :default-active 触发 ElMenu 内置清零分支后再恢复，防止回落残留刚点击项。
 */
async function syncMenuActiveIndex(): Promise<void> {
  const expected = activeMenuPath.value
  if (hasLeafMenuIndex(navTree.value, expected)) {
    elMenuRef.value?.updateActiveIndex?.(expected)
    return
  }
  menuDefaultActive.value = ''
  await nextTick()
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
    if (props.drawerOpen) {
      closeDrawer()
    }
    void openExternalUrl(target)
    await syncMenuActiveIndex()
    return
  }

  if (props.drawerOpen) {
    closeDrawer()
  }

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

function handleKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape' && props.drawerOpen) {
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
</style>
