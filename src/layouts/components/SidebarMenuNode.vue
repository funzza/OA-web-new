<template>
  <el-sub-menu
    v-if="item.children && item.children.length > 0"
    :index="item.path || String(item.id)"
    class="sidebar-sub-menu"
    :class="{ 'is-top-level': depth === 0 }"
  >
    <template #title>
      <el-icon v-if="depth === 0" class="menu-icon"><component :is="topIcon" /></el-icon>
      <span class="menu-title">{{ item.name }}</span>
    </template>
    <SidebarMenuNode
      v-for="child in item.children"
      :key="String(child.id)"
      :item="child"
      :depth="depth + 1"
      @navigate="onNavigate"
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
    <a
      v-if="item.isExternal"
      :href="item.path"
      target="_blank"
      rel="noopener noreferrer"
      class="menu-link external-link"
    >
      <span class="menu-title">{{ item.name }}</span>
    </a>
    <router-link v-else-if="item.path" :to="item.path" class="menu-link">
      <span class="menu-title">{{ item.name }}</span>
    </router-link>
    <span v-else class="menu-title">{{ item.name }}</span>
  </el-menu-item>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { NavMenuItem } from '../composables/useNavTree'
import { resolveMenuIcon } from '../composables/menuIcon'

const props = withDefaults(
  defineProps<{
    item: NavMenuItem
    /** 层级深度：0 为一级菜单；仅一级菜单显示图标，二、三级不显示 */
    depth?: number
  }>(),
  {
    depth: 0
  }
)

const emit = defineEmits<{
  (e: 'navigate', path: string): void
}>()

// 不渲染后端 menuIcon 旧类名，按一级菜单名称映射到 Element Plus 图标
const topIcon = computed(() => resolveMenuIcon(props.item.name))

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

.menu-icon {
  flex-shrink: 0;
  margin-right: 12px;
  font-size: 17px;
  color: var(--nav-icon);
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
