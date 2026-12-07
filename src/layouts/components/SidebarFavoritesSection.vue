<template>
  <section
    v-if="items.length > 0"
    class="sidebar-favorites-section"
    :class="{ 'is-collapsed': collapsed }"
  >
    <button
      type="button"
      class="sidebar-favorites-title"
      :aria-expanded="!sectionCollapsed"
      @click="toggleSection"
    >
      <el-icon class="sidebar-favorites-title-icon"><StarFilled /></el-icon>
      <span class="sidebar-favorites-title-text">我的常用</span>
      <span class="sidebar-favorites-title-count">{{ items.length }}</span>
      <el-icon class="sidebar-favorites-chevron" :class="{ 'is-open': !sectionCollapsed }">
        <ArrowRight />
      </el-icon>
    </button>

    <div v-show="!sectionCollapsed" ref="favoritesListRef" class="sidebar-favorites-list">
      <div
        v-for="item in items"
        :key="favoriteId(item)"
        class="sidebar-favorite-item"
        :class="{ 'is-active': isItemActive(item) }"
        :data-favorite-id="favoriteId(item)"
        :data-tour-target="visibleTourTarget(item)"
        @click="handleItemActivate(item)"
      >
        <a
          v-if="resolvedHref(item)"
          :href="resolvedHref(item)"
          :target="item.isExternal ? '_blank' : undefined"
          :rel="item.isExternal ? 'noopener noreferrer' : undefined"
          class="sidebar-favorite-link"
          :class="{ 'external-link': item.isExternal }"
          @click="handleAnchorClick($event)"
        >
          <span class="sidebar-favorite-name">
            <template v-for="(segment, index) in highlightSegments(item.name)" :key="index">
              <mark v-if="segment.highlighted" class="menu-highlight">{{ segment.text }}</mark>
              <span v-else>{{ segment.text }}</span>
            </template>
          </span>
        </a>
        <span v-else class="sidebar-favorite-name">
          <template v-for="(segment, index) in highlightSegments(item.name)" :key="index">
            <mark v-if="segment.highlighted" class="menu-highlight">{{ segment.text }}</mark>
            <span v-else>{{ segment.text }}</span>
          </template>
        </span>
        <button
          type="button"
          class="sidebar-favorite-star"
          :aria-label="`取消置顶 ${item.name}`"
          @click.stop.prevent="handleFavorite(item)"
        >
          <el-icon><StarFilled /></el-icon>
        </button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { getCurrentInstance, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { ArrowRight, StarFilled } from '@element-plus/icons-vue'
import { normalizeAllowedExternalUrl } from '@/core/platform/navigation'
import { splitHighlightSegments } from '../composables/sidebarFilter'
import type { NavMenuItem } from '../composables/useNavTree'

const props = withDefaults(
  defineProps<{
    items: NavMenuItem[]
    activeMenuPath?: string
    filterKeyword?: string
    collapsed?: boolean
  }>(),
  {
    activeMenuPath: '',
    filterKeyword: '',
    collapsed: false
  }
)

const emit = defineEmits<{
  (e: 'navigate', item: NavMenuItem): void
  (e: 'toggleFavorite', item: NavMenuItem): void
  (e: 'toggleCollapse'): void
}>()

const instance = getCurrentInstance()
const sectionCollapsed = ref(false)
const favoritesListRef = ref<HTMLElement | null>(null)
const visibleFavoriteIds = ref<Set<string>>(new Set())
const supportsIntersectionObserver = typeof IntersectionObserver !== 'undefined'
let favoritesObserver: IntersectionObserver | null = null

function favoriteId(item: NavMenuItem): string {
  return String(item.id)
}

function isFavoriteVisible(item: NavMenuItem): boolean {
  return !supportsIntersectionObserver || visibleFavoriteIds.value.has(favoriteId(item))
}

function visibleTourTarget(item: NavMenuItem): string | undefined {
  return isFavoriteVisible(item) ? tourTarget(item) : undefined
}

function observeFavorites(): void {
  favoritesObserver?.disconnect()
  favoritesObserver = null
  visibleFavoriteIds.value = new Set()

  const root = favoritesListRef.value
  if (!supportsIntersectionObserver || !root) return

  favoritesObserver = new IntersectionObserver(
    (entries) => {
      const nextVisibleIds = new Set(visibleFavoriteIds.value)
      for (const entry of entries) {
        const id = entry.target.getAttribute('data-favorite-id')
        if (!id) continue
        if (entry.isIntersecting && entry.intersectionRatio >= 0.99) {
          nextVisibleIds.add(id)
        } else {
          nextVisibleIds.delete(id)
        }
      }
      visibleFavoriteIds.value = nextVisibleIds
    },
    { root, threshold: 1 }
  )

  root.querySelectorAll<HTMLElement>('[data-favorite-id]').forEach((element) => {
    favoritesObserver?.observe(element)
  })
}

watch(
  () => props.items.map(favoriteId),
  async () => {
    await nextTick()
    observeFavorites()
  }
)

onMounted(observeFavorites)
onUnmounted(() => {
  favoritesObserver?.disconnect()
  favoritesObserver = null
})

function toggleSection(): void {
  sectionCollapsed.value = !sectionCollapsed.value
  emit('toggleCollapse')
}

function isItemActive(item: NavMenuItem): boolean {
  return !item.isExternal && Boolean(props.activeMenuPath) && item.path === props.activeMenuPath
}

function tourTarget(item: NavMenuItem): string | undefined {
  const path = item.path.toLowerCase()
  // Owner 第二批裁定：/flow/newmod 是配置项，不再挂 flow-new 导览锚点
  if (path === '/flow/new') return 'flow-new'
  if (path === '/flow/waitdeal') return 'flow-waitdeal'
  return undefined
}

function highlightSegments(text: string) {
  return splitHighlightSegments(text, props.filterKeyword)
}

/** 常用区独立于 el-menu，语义 href 仍保留右键、中键与修饰键原生新标签能力。 */
function resolvedHref(item: NavMenuItem): string {
  const target = (item.target || item.path || '').trim()
  if (!target) return ''
  if (item.isExternal) return normalizeAllowedExternalUrl(target) ?? ''

  const globalRouter = instance?.appContext.config.globalProperties.$router
  if (globalRouter && typeof globalRouter.resolve === 'function') {
    try {
      return globalRouter.resolve(target).href
    } catch {
      return `#${target}`
    }
  }
  return `#${target}`
}

function handleItemActivate(item: NavMenuItem): void {
  emit('navigate', item)
}

function handleFavorite(item: NavMenuItem): void {
  emit('toggleFavorite', item)
}

function handleAnchorClick(event: MouseEvent): void {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) {
    event.stopPropagation()
    return
  }
  event.preventDefault()
}
</script>

<style scoped lang="scss">
.sidebar-favorites-section {
  display: flex;
  flex-direction: column;
  flex-shrink: 1;
  min-height: 0;
  max-height: 40vh;
  margin: var(--nav-item-pad-x);
  border: 1px solid var(--nav-favorite-border);
  border-radius: var(--nav-item-radius);
  background: var(--nav-favorite-bg);
  overflow: hidden;
}

.sidebar-favorites-title {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  gap: calc(var(--nav-item-pad-x) / 2);
  width: 100%;
  min-height: var(--ui-comp-size);
  padding: 0 var(--nav-item-pad-x);
  border: 0;
  background: transparent;
  color: var(--nav-group-text);
  font: inherit;
  cursor: pointer;

  &:hover {
    color: var(--nav-group-hover-text);
  }
}

.sidebar-favorites-title-icon {
  color: var(--nav-star);
  font-size: var(--font-size-caption);
}

.sidebar-favorites-title-text {
  flex: 1;
  min-width: 0;
  text-align: left;
  font-size: var(--font-size-caption);
  font-weight: 600;
}

.sidebar-favorites-title-count,
.sidebar-favorites-chevron {
  color: var(--nav-group-count-text);
  font-size: var(--font-size-mini);
}

.sidebar-favorites-chevron {
  transition: transform var(--motion-fast) var(--ease-standard);

  &.is-open {
    transform: rotate(90deg);
  }
}

.sidebar-favorites-list {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  gap: calc(var(--nav-item-pad-x) / 6);
  padding: 0 calc(var(--nav-item-pad-x) / 2) calc(var(--nav-item-pad-x) / 2);
}

.sidebar-favorite-item {
  display: flex;
  align-items: center;
  min-height: var(--ui-comp-size);
  border: 1px solid transparent;
  border-radius: var(--nav-item-radius);
  color: var(--nav-text);
  cursor: pointer;
  transition:
    background var(--motion-fast) var(--ease-standard),
    color var(--motion-fast) var(--ease-standard);

  &:hover,
  &:focus-within {
    background: var(--nav-hover-bg);
    color: var(--nav-strong);
  }

  &.is-active {
    border-color: var(--nav-favorite-border);
    background: var(--nav-favorite-bg);
    color: var(--nav-active-text);
    font-weight: 600;
  }
}

.sidebar-favorite-link,
.sidebar-favorite-name {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
  min-height: var(--ui-comp-size);
  padding: 0 var(--nav-item-pad-x);
  color: inherit;
  text-decoration: none;
}

.sidebar-favorite-name {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: var(--font-size-caption);
}

.sidebar-favorite-star {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: var(--ui-comp-size-small);
  height: var(--ui-comp-size-small);
  margin-right: calc(var(--nav-item-pad-x) / 2);
  padding: 0;
  border: 0;
  border-radius: var(--nav-item-radius);
  background: transparent;
  color: var(--nav-star);
  cursor: pointer;

  &:hover,
  &:focus-visible {
    background: var(--nav-star-hover-bg);
  }
}
</style>
