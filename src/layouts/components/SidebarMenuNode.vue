<template>
  <el-sub-menu
    v-if="item.children && item.children.length > 0"
    :index="item.path || String(item.id)"
    class="sidebar-sub-menu"
  >
    <template #title>
      <span class="menu-title">{{ item.name }}</span>
    </template>
    <SidebarMenuNode
      v-for="child in item.children"
      :key="String(child.id)"
      :item="child"
      @navigate="onNavigate"
    />
  </el-sub-menu>

  <el-menu-item
    v-else
    :index="item.path || String(item.id)"
    class="sidebar-menu-item"
    @click="handleClick"
  >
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
import type { NavMenuItem } from '../composables/useNavTree'

const props = defineProps<{
  item: NavMenuItem
}>()

const emit = defineEmits<{
  (e: 'navigate', path: string): void
}>()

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

.menu-link {
  display: flex;
  align-items: center;
  width: 100%;
  height: 100%;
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
