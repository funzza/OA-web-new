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
        <span class="menu-title">
          <template v-for="(segment, index) in highlightSegments" :key="index">
            <mark v-if="segment.highlighted" class="menu-highlight">{{ segment.text }}</mark>
            <span v-else>{{ segment.text }}</span>
          </template>
        </span>
      </div>
    </template>
    <SidebarMenuNode
      v-for="child in item.children"
      :key="String(child.id)"
      :item="child"
      :depth="depth + 1"
      :collapsed="collapsed"
      :favorite-id-set="favoriteIdSet"
      :filter-keyword="filterKeyword"
      @navigate="onNavigate"
      @request-expand="emit('requestExpand')"
      @toggle-favorite="emit('toggleFavorite', $event)"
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
      <div class="menu-title-row">
        <a
          v-if="resolvedHref"
          :href="resolvedHref"
          :target="item.isExternal ? '_blank' : undefined"
          :rel="item.isExternal ? 'noopener noreferrer' : undefined"
          class="menu-link"
          :class="{ 'external-link': item.isExternal }"
          @click="handleAnchorClick"
        >
          <span class="menu-title">
            <template v-for="(segment, index) in highlightSegments" :key="index">
              <mark v-if="segment.highlighted" class="menu-highlight">{{ segment.text }}</mark>
              <span v-else>{{ segment.text }}</span>
            </template>
          </span>
        </a>
        <span v-else class="menu-title">
          <template v-for="(segment, index) in highlightSegments" :key="index">
            <mark v-if="segment.highlighted" class="menu-highlight">{{ segment.text }}</mark>
            <span v-else>{{ segment.text }}</span>
          </template>
        </span>
        <button
          v-if="canFavorite"
          type="button"
          class="sidebar-favorite-star"
          :class="{ 'is-favorite': isFavorite }"
          :aria-label="isFavorite ? `取消置顶 ${item.name}` : `置顶 ${item.name}`"
          :aria-pressed="isFavorite"
          @click.stop.prevent="handleFavoriteClick"
        >
          <el-icon><component :is="isFavorite ? StarFilled : Star" /></el-icon>
        </button>
      </div>
    </template>
  </el-menu-item>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance } from 'vue'
import { Star, StarFilled } from '@element-plus/icons-vue'
import { resolveMenuIcon } from '../composables/menuIcon'
import { SIDEBAR_FLOW_CONFIG_NODE_ID } from '../composables/sidebarDomains'
import { splitHighlightSegments } from '../composables/sidebarFilter'
import type { NavMenuItem } from '../composables/useNavTree'
import { isSidebarFavoriteEligible } from '../composables/useSidebarPrefs'

const props = withDefaults(
  defineProps<{
    item: NavMenuItem
    /** 层级深度：0 为一级菜单；仅一级菜单显示图标，二、三级不显示 */
    depth?: number
    /** 侧栏是否处于桌面折叠态 */
    collapsed?: boolean
    /** 当前账号已收藏的菜单 ID，递归透传以保持整棵菜单树星标状态一致 */
    favoriteIdSet?: ReadonlySet<string>
    /** 安全文本高亮关键词，禁止拼接 HTML */
    filterKeyword?: string
  }>(),
  {
    depth: 0,
    collapsed: false,
    favoriteIdSet: () => new Set<string>(),
    filterKeyword: ''
  }
)

const emit = defineEmits<{
  (e: 'navigate', item: NavMenuItem): void
  (e: 'requestExpand'): void
  (e: 'toggleFavorite', item: NavMenuItem): void
}>()

const instance = getCurrentInstance()

// 不渲染后端 menuIcon 旧类名，按一级菜单名称映射到 Element Plus 图标
const topIcon = computed(() => resolveMenuIcon(props.item.name))
const highlightSegments = computed(() =>
  splitHighlightSegments(props.item.name, props.filterKeyword)
)
const isFavorite = computed(() => props.favoriteIdSet.has(String(props.item.id).trim()))
const canFavorite = computed(
  () =>
    (!props.item.children || props.item.children.length === 0) &&
    isSidebarFavoriteEligible(props.item)
)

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
  // 合成的「系统 › 流程配置」配置目录不挂 flow-menu 锚点，避免 D34 导览两步指到配置目录上
  if (
    props.depth === 0 &&
    props.item.id !== SIDEBAR_FLOW_CONFIG_NODE_ID &&
    props.item.name.includes('流程')
  ) {
    return 'flow-menu'
  }
  return undefined
})

/** D29 #3 流程核心 4 步导览锚点：精准标注新建流程 / 待办事宜及一级流程入口 */
const leafTourTarget = computed<string | undefined>(() => {
  const lower = props.item.path.toLowerCase()
  // Owner 第二批裁定：/flow/newmod 是配置项，随抽取归入「系统 › 流程配置」，不再挂 flow-new 锚点
  if (lower === '/flow/new') {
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

function handleFavoriteClick(): void {
  emit('toggleFavorite', props.item)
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

.submenu-title-trigger,
.menu-title-row {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
  overflow: hidden;
}

.menu-icon {
  flex-shrink: 0;
  margin-right: var(--nav-item-pad-x);
  font-size: var(--font-size-section);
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

.sidebar-favorite-star {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: var(--ui-comp-size-small);
  height: var(--ui-comp-size-small);
  margin-left: calc(var(--nav-item-pad-x) / 2);
  padding: 0;
  border: 0;
  border-radius: var(--nav-item-radius);
  background: transparent;
  color: var(--nav-star);
  opacity: 0;
  cursor: pointer;
  transition:
    opacity var(--motion-fast) var(--ease-standard),
    background var(--motion-fast) var(--ease-standard);

  &.is-favorite {
    color: var(--nav-star);
  }
}

.sidebar-menu-item:hover .sidebar-favorite-star,
.sidebar-menu-item:focus-within .sidebar-favorite-star,
.sidebar-favorite-star:focus-visible {
  opacity: 1;
}

.sidebar-favorite-star:hover,
.sidebar-favorite-star:focus-visible {
  background: var(--nav-star-hover-bg);
}
</style>
