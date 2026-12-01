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
        <BrandMark :logo-url="logoUrl" />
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
            :default-active="activeMenuPath"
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
import { computed, onMounted, onUnmounted } from 'vue'
import { useProtectedFileObjectUrl } from '@/core/platform/protectedMedia'
import BrandMark from '@/components/BrandMark.vue'
import { useAuthStore } from '@/stores/auth'
import { useNavTree } from '../composables/useNavTree'
import SidebarMenuNode from './SidebarMenuNode.vue'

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

const authStore = useAuthStore()
const { navTree, activeMenuPath } = useNavTree()

/** 移动端抽屉打开时强制展开完整菜单，仅桌面端响应折叠态 */
const isDesktopCollapsed = computed(() => Boolean(props.collapsed && !props.drawerOpen))

const entName = computed(() => {
  return authStore.userInfo?.entShortName || '宏发路桥'
})

// 企业 Logo：经受保护媒体 Blob 桥拉取（Header 带 token，DOM 零 ?token= 暴露）
const { url: logoUrl } = useProtectedFileObjectUrl(() => authStore.userInfo?.logoId)

function closeDrawer(): void {
  emit('update:drawerOpen', false)
}

function handleNavigate(): void {
  if (props.drawerOpen) {
    closeDrawer()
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
