<script setup lang="ts">
/**
 * 标准列表筛选栏组件（D28 / T-0102 升级）
 * 约束：
 * - 100% 向后兼容既有调用方（collapsible 默认 false，#extra 保持在操作区渲染）；
 * - collapsible=true 时支持通过 #advanced 或 #extra 传入折叠筛选区，亦支持单行默认插槽超出折叠；
 * - 间距与按钮层次全量对齐 tokens.scss，严禁硬编码色值。
 */
import { computed, ref, useSlots } from 'vue'
import { ArrowDown, Refresh, Search } from '@element-plus/icons-vue'

const props = withDefaults(
  defineProps<{
    showReset?: boolean
    searchLoading?: boolean
    searchText?: string
    resetText?: string
    /** 是否启用筛选折叠（默认 false，100% 兼容既有调用方） */
    collapsible?: boolean
    /** 启用折叠时的初始展开态（默认收起） */
    defaultExpanded?: boolean
    /** 折叠按钮展开态文案 */
    collapseText?: string
    /** 折叠按钮收起态文案 */
    expandText?: string
  }>(),
  {
    showReset: true,
    searchLoading: false,
    searchText: '查询',
    resetText: '重置',
    collapsible: false,
    defaultExpanded: false,
    collapseText: '收起',
    expandText: '展开筛选'
  }
)

const emit = defineEmits<{
  (e: 'search'): void
  (e: 'reset'): void
  (e: 'toggle-expand', expanded: boolean): void
}>()

const slots = useSlots()
const expanded = ref<boolean>(props.defaultExpanded)

const hasAdvancedSlot = computed<boolean>(() => Boolean(slots.advanced))
const hasExtraSlot = computed<boolean>(() => Boolean(slots.extra))

/** collapsible=true 且未单独传 #advanced 时，将 #extra 作为可折叠筛选区 */
const useExtraAsCollapsible = computed<boolean>(
  () => props.collapsible && !hasAdvancedSlot.value && hasExtraSlot.value
)

/** collapsible=true 且无 #advanced/#extra 折叠区时，折叠默认筛选字段超出首行部分 */
const useInlineCollapse = computed<boolean>(
  () => props.collapsible && !hasAdvancedSlot.value && !hasExtraSlot.value
)

const hasCollapsiblePanel = computed<boolean>(
  () => props.collapsible && (hasAdvancedSlot.value || useExtraAsCollapsible.value)
)

function onKeyup(event: KeyboardEvent): void {
  if (event.key === 'Enter') {
    emit('search')
  }
}

function toggleExpand(): void {
  expanded.value = !expanded.value
  emit('toggle-expand', expanded.value)
}
</script>

<template>
  <div class="oa-search-bar card" :class="{ 'is-expanded': expanded }" @keyup="onKeyup">
    <div class="search-body">
      <div class="search-fields" :class="{ 'is-collapsed': useInlineCollapse && !expanded }">
        <slot />
      </div>
      <div class="search-actions">
        <el-button
          type="primary"
          :loading="props.searchLoading"
          class="action-btn"
          @click="emit('search')"
        >
          <el-icon><Search /></el-icon>
          <span>{{ props.searchText }}</span>
        </el-button>
        <el-button v-if="props.showReset" class="action-btn reset-btn" @click="emit('reset')">
          <el-icon><Refresh /></el-icon>
          <span>{{ props.resetText }}</span>
        </el-button>
        <el-button
          v-if="props.collapsible"
          link
          type="primary"
          class="collapse-toggle-btn"
          :aria-expanded="expanded"
          @click="toggleExpand"
        >
          <span>{{ expanded ? props.collapseText : props.expandText }}</span>
          <el-icon class="collapse-arrow" :class="{ 'is-rotated': expanded }">
            <ArrowDown />
          </el-icon>
        </el-button>
        <slot v-if="!useExtraAsCollapsible" name="extra" />
      </div>
    </div>

    <div v-if="hasCollapsiblePanel && expanded" class="search-collapsible">
      <slot v-if="hasAdvancedSlot" name="advanced" />
      <slot v-else name="extra" />
    </div>
  </div>
</template>

<style scoped lang="scss">
.oa-search-bar {
  margin-bottom: 16px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-base);
  padding: 16px 20px;
}

.search-body {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 16px;
}

.search-fields {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 16px;
  flex: 1 1 500px;
  min-width: 0;

  &.is-collapsed {
    max-height: 44px;
    overflow: hidden;
  }

  :deep(.el-form-item) {
    margin-bottom: 0;
    margin-right: 0;
  }
}

.search-collapsible {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 16px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px dashed var(--line-soft);

  :deep(.el-form-item) {
    margin-bottom: 0;
    margin-right: 0;
  }
}

.search-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 10px;
  flex-shrink: 0;
  margin-left: auto;
}

.action-btn {
  min-height: 36px;
  font-size: var(--font-size-small);
  border-radius: var(--radius-button);
}

.reset-btn {
  border-color: var(--input-border);
  color: var(--text-2);

  &:hover {
    border-color: var(--input-border-hover);
    color: var(--blue);
    background-color: var(--blue-pale);
  }
}

.collapse-toggle-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 6px;
  font-size: var(--font-size-caption);
  font-weight: 500;
  color: var(--muted);

  &:hover {
    color: var(--blue);
  }
}

.collapse-arrow {
  transition: transform var(--motion-fast) var(--ease-standard);

  &.is-rotated {
    transform: rotate(180deg);
  }
}
</style>
