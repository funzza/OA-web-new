<template>
  <Teleport to="body">
    <Transition name="oa-cmd-fade">
      <div
        v-if="props.visible"
        class="command-palette-backdrop"
        role="dialog"
        aria-modal="true"
        aria-label="全局命令面板"
        @click.self="emit('close')"
      >
        <div class="command-palette-panel" @click.stop>
          <!-- 顶部搜索输入栏 -->
          <div class="cmd-header">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="cmd-search-icon"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <line x1="20" y1="20" x2="16.2" y2="16.2" />
            </svg>
            <input
              ref="inputRef"
              :value="props.query"
              type="text"
              class="cmd-input"
              placeholder="搜索流程、菜单、功能..."
              aria-label="搜索流程、菜单、功能"
              autocomplete="off"
              @input="handleInput"
            />
            <button
              v-if="props.query"
              type="button"
              class="cmd-clear-btn"
              aria-label="清空搜索词"
              @click="emit('update:query', '')"
            >
              清除
            </button>
            <kbd class="cmd-esc-kbd">Esc</kbd>
          </div>

          <!-- 分组检索结果 -->
          <div ref="listRef" class="cmd-body" role="listbox" aria-label="命令面板结果">
            <template v-if="props.groups.length > 0">
              <div v-for="group in props.groups" :key="group.category" class="cmd-group">
                <div class="cmd-group-label">{{ group.label }}</div>
                <button
                  v-for="item in group.items"
                  :key="item.id"
                  type="button"
                  role="option"
                  class="cmd-item"
                  :class="{ 'is-active': getFlatIndex(item.id) === props.activeIndex }"
                  :aria-selected="getFlatIndex(item.id) === props.activeIndex"
                  :data-cmd-index="getFlatIndex(item.id)"
                  @mouseenter="emit('update:activeIndex', getFlatIndex(item.id))"
                  @click="emit('select', item)"
                >
                  <span class="cmd-item-badge" :class="`is-${item.category}`">
                    {{ categoryBadgeLabel(item.category) }}
                  </span>
                  <span class="cmd-item-main">
                    <span class="cmd-item-title">{{ item.title }}</span>
                    <span v-if="item.subtitle" class="cmd-item-sub">{{ item.subtitle }}</span>
                  </span>
                  <span class="cmd-item-enter" aria-hidden="true">↵</span>
                </button>
              </div>
            </template>

            <div v-else class="cmd-empty">未找到匹配的菜单或功能，换个关键词试试</div>
          </div>

          <!-- 底部快捷键提示 -->
          <div class="cmd-footer">
            <span class="cmd-hint"><kbd>↑</kbd><kbd>↓</kbd> 选择</span>
            <span class="cmd-hint"><kbd>Enter</kbd> 打开</span>
            <span class="cmd-hint"><kbd>Esc</kbd> 关闭</span>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
/**
 * 全局 Ctrl+K 命令面板视图组件（T-0103）
 * - 纯色海军蓝遮罩（var(--dialog-backdrop)），严禁 backdrop-filter；
 * - 全部颜色严格引用 tokens.scss 令牌，兼容澄空浅色与星夜深色主题。
 */

import { computed, nextTick, ref, watch } from 'vue'
import type {
  CommandItemCategory,
  CommandPaletteGroup,
  CommandPaletteItem
} from '../composables/useCommandPalette'

const props = defineProps<{
  visible: boolean
  query: string
  activeIndex: number
  groups: CommandPaletteGroup[]
  flatItems: CommandPaletteItem[]
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'update:query', val: string): void
  (e: 'update:activeIndex', val: number): void
  (e: 'select', item: CommandPaletteItem): void
}>()

const inputRef = ref<HTMLInputElement | null>(null)
const listRef = ref<HTMLElement | null>(null)

const flatIndexMap = computed<Map<string, number>>(() => {
  const map = new Map<string, number>()
  props.flatItems.forEach((item, index) => {
    map.set(item.id, index)
  })
  return map
})

function getFlatIndex(id: string): number {
  return flatIndexMap.value.get(id) ?? -1
}

function categoryBadgeLabel(category: CommandItemCategory): string {
  if (category === 'recent') return '最近'
  if (category === 'action') return '快捷'
  return '菜单'
}

function handleInput(event: Event): void {
  const target = event.target
  if (target instanceof HTMLInputElement) {
    emit('update:query', target.value)
  }
}

watch(
  () => props.visible,
  async (open) => {
    if (!open) return
    await nextTick()
    inputRef.value?.focus()
  }
)

watch(
  () => props.activeIndex,
  async (idx) => {
    if (!props.visible) return
    await nextTick()
    const el = listRef.value?.querySelector<HTMLElement>(`[data-cmd-index="${idx}"]`)
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' })
    }
  }
)
</script>

<style scoped lang="scss">
.command-palette-backdrop {
  position: fixed;
  inset: 0;
  z-index: 2100;
  background: var(--dialog-backdrop);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 12vh 16px 24px;
}

.command-palette-panel {
  width: 100%;
  max-width: 580px;
  background: var(--bg-overlay);
  border: 1px solid var(--dialog-border);
  border-radius: var(--radius-dialog);
  box-shadow: var(--shadow-3);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.cmd-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--line);
}

.cmd-search-icon {
  width: 18px;
  height: 18px;
  color: var(--muted);
  flex-shrink: 0;
}

.cmd-input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  color: var(--text);
  font-size: var(--font-size-base);
  line-height: 1.4;

  &::placeholder {
    color: var(--input-placeholder);
  }
}

.cmd-clear-btn {
  border: none;
  background: transparent;
  color: var(--muted);
  font-size: var(--font-size-mini);
  cursor: pointer;
  padding: 2px 6px;
  border-radius: var(--radius-button);

  &:hover {
    color: var(--blue);
    background: var(--blue-pale);
  }
}

.cmd-esc-kbd {
  display: inline-grid;
  place-items: center;
  height: 22px;
  padding: 0 6px;
  border-radius: 5px;
  border: 1px solid var(--line-strong);
  background: var(--surface-2);
  color: var(--muted);
  font-family: var(--font-family-num);
  font-size: 11px;
  font-weight: 600;
}

.cmd-body {
  max-height: 380px;
  overflow-y: auto;
  padding: 8px;
}

.cmd-group + .cmd-group {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--line-soft);
}

.cmd-group-label {
  padding: 4px 10px 6px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.06em;
  color: var(--muted);
}

.cmd-item {
  width: 100%;
  border: none;
  background: transparent;
  color: var(--text);
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 10px;
  border-radius: var(--radius-button);
  text-align: left;
  cursor: pointer;
  transition:
    background var(--motion-fast) var(--ease-standard),
    color var(--motion-fast) var(--ease-standard);

  &.is-active {
    background: var(--blue-pale);
    color: var(--blue);

    .cmd-item-sub {
      color: var(--text-2);
    }

    .cmd-item-enter {
      opacity: 1;
    }
  }
}

.cmd-item-badge {
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
  padding: 4px 6px;
  border-radius: 5px;
  background: var(--surface-2);
  color: var(--muted);

  &.is-action {
    background: var(--blue-pale);
    color: var(--blue);
  }

  &.is-recent {
    background: var(--accent-soft);
    color: var(--accent);
  }
}

.cmd-item-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cmd-item-title {
  font-size: var(--font-size-small);
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cmd-item-sub {
  font-size: var(--font-size-mini);
  color: var(--muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cmd-item-enter {
  font-size: var(--font-size-mini);
  color: var(--blue);
  opacity: 0;
  flex-shrink: 0;
}

.cmd-empty {
  padding: 36px 16px;
  text-align: center;
  font-size: var(--font-size-small);
  color: var(--muted);
}

.cmd-footer {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 9px 16px;
  border-top: 1px solid var(--line-soft);
  background: var(--surface-2);
  font-size: 11px;
  color: var(--muted);

  kbd {
    display: inline-block;
    padding: 1px 5px;
    margin-right: 3px;
    border-radius: 4px;
    border: 1px solid var(--line-strong);
    background: var(--card);
    color: var(--text-2);
    font-family: var(--font-family-num);
    font-size: 11px;
  }
}

.oa-cmd-fade-enter-active,
.oa-cmd-fade-leave-active {
  transition: opacity var(--motion-base) var(--ease-out);
}

.oa-cmd-fade-enter-from,
.oa-cmd-fade-leave-to {
  opacity: 0;
}
</style>
