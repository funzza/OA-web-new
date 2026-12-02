<template>
  <el-sub-menu
    v-if="item.children && item.children.length > 0"
    :index="item.path || String(item.id)"
    class="sidebar-sub-menu"
    :class="{ 'is-top-level': depth === 0 }"
  >
    <template #title>
      <div
        class="submenu-title-trigger"
        :data-tour-target="subMenuTourTarget"
        @click="handleSubMenuTitleClick"
      >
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
    :data-tour-target="leafTourTarget"
    @click="handleItemActivate"
  >
    <el-icon v-if="depth === 0" class="menu-icon"><component :is="topIcon" /></el-icon>
    <template #title>
      <a
        v-if="resolvedHref"
        :href="resolvedHref"
        :target="item.isExternal ? '_blank' : undefined"
        :rel="item.isExternal ? 'noopener noreferrer' : undefined"
        class="menu-link"
        :class="{ 'external-link': item.isExternal }"
        @click="handleAnchorClick"
      >
        <span class="menu-title">{{ item.name }}</span>
      </a>
      <span v-else class="menu-title">{{ item.name }}</span>
    </template>
  </el-menu-item>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance } from 'vue'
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
  (e: 'navigate', item: NavMenuItem): void
  (e: 'requestExpand'): void
}>()

const instance = getCurrentInstance()

// 不渲染后端 menuIcon 旧类名，按一级菜单名称映射到 Element Plus 图标
const topIcon = computed(() => resolveMenuIcon(props.item.name))

const menuTarget = computed<string>(() => (props.item.target || props.item.path || '').trim())

/** 解析语义 href（保留右键/中键/Ctrl+左键新标签页打开能力，同时兼容无 router 注入的单测环境） */
const resolvedHref = computed<string>(() => {
  const target = menuTarget.value
  if (!target) return ''
  if (props.item.isExternal) return target
  const globalRouter = instance?.appContext.config.globalProperties.$router
  if (globalRouter && typeof globalRouter.resolve === 'function') {
    try {
      return globalRouter.resolve(target).href
    } catch {
      return `#${target}`
    }
  }
  return `#${target}`
})

/** D29 #3 流程核心 4 步导览锚点：一级「流程」目录提供折叠/展开双态稳定挂载点 */
const subMenuTourTarget = computed<string | undefined>(() => {
  if (props.depth === 0 && props.item.name.includes('流程')) {
    return 'flow-menu'
  }
  return undefined
})

/** D29 #3 流程核心 4 步导览锚点：精准标注新建流程 / 待办事宜及一级流程入口 */
const leafTourTarget = computed<string | undefined>(() => {
  const lower = props.item.path.toLowerCase()
  if (lower === '/flow/new' || lower === '/flow/newmod') {
    return 'flow-new'
  }
  if (lower === '/flow/waitdeal') {
    return 'flow-waitdeal'
  }
  if (props.depth === 0 && (props.item.name.includes('流程') || lower.startsWith('/flow'))) {
    return 'flow-menu'
  }
  return undefined
})

function handleSubMenuTitleClick(): void {
  if (props.collapsed && props.depth === 0) {
    emit('requestExpand')
  }
}

/** 整行热区单点承接普通左键点击（含上下 padding、左缩进、图标区与折叠态图标） */
function handleItemActivate(): void {
  emit('navigate', props.item)
}

function handleAnchorClick(event: MouseEvent): void {
  if (props.item.isExternal) {
    // 外链拦截原生跳转并冒泡至外层 el-menu-item 单点派发 @navigate，经协议白名单打开
    event.preventDefault()
    return
  }
  // 修饰键（Ctrl/Cmd/Shift/Alt）或非左键：放行浏览器原生新标签页打开，阻断外层重复导航与假高亮
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) {
    event.stopPropagation()
    return
  }
  // 普通左键：仅阻止原生跳链，由外层 el-menu-item @click 单点派发 @navigate 避免重复触发
  event.preventDefault()
}

function onNavigate(item: NavMenuItem): void {
  emit('navigate', item)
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
