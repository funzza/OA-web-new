<template>
  <el-sub-menu
    v-if="item.children && item.children.length > 0"
    :index="item.path || String(item.id)"
    class="sidebar-sub-menu"
    :class="{ 'is-top-level': depth === 0 }"
  >
    <template #title>
      <div class="submenu-title-trigger" @click="handleSubMenuTitleClick">
        <el-icon v-if="depth === 0" class="menu-icon"><component :is="topIcon" /></el-icon>
        <span class="menu-title">{{ item.name }}</span>
      </div>
    </template>
    <SidebarMenuNode
      v-for="child in item.children"
      :key="String(child.id)"
      :item="child"
      :depth="depth + 1"
      :collapsed="collapsed"
      @navigate="onNavigate"
      @request-expand="emit('requestExpand')"
    />
  </el-sub-menu>

  <el-menu-item
    v-else
    :index="item.path || String(item.id)"
    class="sidebar-menu-item"
    :class="{ 'is-top-level': depth === 0 }"
    @click="handleClick"
  >
    <el-icon v-if="depth === 0" class="menu-icon"><component :is="topIcon" /></el-icon>
    <template #title>
      <a
        v-if="item.isExternal"
        :href="item.path"
        target="_blank"
        rel="noopener noreferrer"
        class="menu-link external-link"
        @click.prevent="openExternalUrl(item.path)"
      >
        <span class="menu-title">{{ item.name }}</span>
      </a>
      <router-link v-else-if="item.path" :to="item.path" class="menu-link">
        <span class="menu-title">{{ item.name }}</span>
      </router-link>
      <span v-else class="menu-title">{{ item.name }}</span>
    </template>
  </el-menu-item>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { openExternalUrl } from '@/core/platform/navigation'
import type { NavMenuItem } from '../composables/useNavTree'
import { resolveMenuIcon } from '../composables/menuIcon'

const props = withDefaults(
  defineProps<{
    item: NavMenuItem
    /** 层级深度：0 为一级菜单；仅一级菜单显示图标，二、三级不显示 */
    depth?: number
    /** 侧栏是否处于桌面折叠态 */
    collapsed?: boolean
  }>(),
  {
    depth: 0,
    collapsed: false
  }
)

const emit = defineEmits<{
  (e: 'navigate', path: string): void
  (e: 'requestExpand'): void
}>()

// 不渲染后端 menuIcon 旧类名，按一级菜单名称映射到 Element Plus 图标
const topIcon = computed(() => resolveMenuIcon(props.item.name))

function handleSubMenuTitleClick(): void {
  if (props.collapsed && props.depth === 0) {
    emit('requestExpand')
  }
}

function handleClick(): void {
  if (props.item.path && !props.item.isExternal) {
    emit('navigate', props.item.path)
  }
}

function onNavigate(path: string): void {
  emit('navigate', path)
}
</script>

<style scoped lang="scss">
.sidebar-menu-item,
.sidebar-sub-menu {
  user-select: none;
}

.submenu-title-trigger {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
  overflow: hidden;
}

.menu-icon {
  flex-shrink: 0;
  margin-right: 12px;
  font-size: 18px;
  color: var(--nav-icon);
  transition: color var(--motion-fast) var(--ease-standard);
}

.menu-link {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
  height: 100%;
  overflow: hidden;
  color: inherit;
  text-decoration: none;
}

.external-link {
  position: relative;
}

.menu-title {
  font-size: var(--font-size-small);
  line-height: 1.4;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
